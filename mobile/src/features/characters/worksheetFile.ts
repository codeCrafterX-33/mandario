import { randomUUID } from "expo-crypto";
import * as Files from "expo-file-system";
import { Share } from "react-native";
import { assetUrl } from "@/api/client";
import { parseWorksheetCharacters, strokeGifLimit, strokeGifSpeeds } from "../../../../lib/worksheet-input";
import { worksheetApiPath, type WorksheetRequest } from "../../../../lib/worksheet-request";

const maxBytes = 16 * 1024 * 1024;
const timeoutMs = 30_000;
type GetToken = () => Promise<string | null>;
type Kind = "pdf" | "gif";
const unavailable = (kind: Kind) => new Error(kind === "gif"
  ? "Couldn’t prepare this animation. Try again." : "Couldn’t prepare the PDF. Try again.");

export async function shareWorksheetPdf(path: string, size: WorksheetRequest["size"], getToken: GetToken,
  signal: AbortSignal, anchor?: number) {
  const file = await download("pdf", path, "mandario-handwriting-" + size + ".pdf", getToken, signal);
  try {
    if (!signal.aborted) await file.share(anchor);
  } finally {
    await file.discard();
  }
}

/** The displayed file and the one passed to iOS are always the same bytes. */
export async function prepareStrokeGif(glyphs: string, speed: string, grid: boolean, getToken: GetToken, signal: AbortSignal) {
  const { characters } = parseWorksheetCharacters(glyphs);
  if (!characters || characters.length > strokeGifLimit || !strokeGifSpeeds.includes(speed)) throw unavailable("gif");
  const text = characters.join("");
  const query = new URLSearchParams({characters:text, speed, grid:grid ? "1" : "0"});
  return download("gif", worksheetApiPath + "/gif?" + query, "Mandario-" + encodeURIComponent(text) + ".gif", getToken, signal);
}

export type StrokeGifFile = Awaited<ReturnType<typeof prepareStrokeGif>>;

async function download(kind: Kind, path: string, name: string, getToken: GetToken, signal: AbortSignal) {
  const gif = kind === "gif";
  const accept = gif ? "image/gif" : "application/pdf";
  if (signal.aborted || !Files.cacheDirectory || !path.startsWith(worksheetApiPath + "/" + kind + "?")) throw unavailable(kind);
  const folder = Files.cacheDirectory + "mandario-worksheet-" + randomUUID() + "/";
  const uri = folder + name;
  const remove = () => Files.deleteAsync(folder, { idempotent:true }).catch(()=>{});
  await Files.makeDirectoryAsync(folder, { intermediates:true });

  let interrupted = false;
  let interrupt: () => void;
  const cancellation = new Promise<never>((_, reject) => {
    interrupt = () => { interrupted = true; reject(unavailable(kind)); };
  });
  signal.addEventListener("abort", interrupt!);
  const timer = setTimeout(interrupt!,timeoutMs);
  let task: ReturnType<typeof Files.createDownloadResumable> | undefined;
  try {
    if (signal.aborted) throw unavailable(kind);
    const token = await Promise.race([getToken(),cancellation]);
    task = Files.createDownloadResumable(assetUrl(path), uri, {
      headers: { Accept:accept, ...(token ? { Authorization:`Bearer ${token}` } : {}) },
      sessionType: Files.FileSystemSessionType.FOREGROUND,
    }, progress => {
      if (progress.totalBytesExpectedToWrite > maxBytes || progress.totalBytesWritten > maxBytes) interrupt!();
    });
    const transfer = task.downloadAsync().finally(async () => {
      // A native transfer can finish after cancel and write a partial file.
      if (interrupted) await remove();
    });
    const received = await Promise.race([transfer,cancellation]);
    if (received?.status === 401 || received?.status === 403) {
      throw new Error(gif ? "Sign in to download this GIF." : "Sign in to share this worksheet.");
    }
    if (received?.status !== 200 || signal.aborted || interrupted) throw unavailable(kind);
    const mime = received.mimeType || Object.entries(received.headers).find(([key]) => key.toLowerCase()==="content-type")?.[1];
    if (mime?.split(";")[0].trim().toLowerCase() !== accept) throw unavailable(kind);
    const file = await Promise.race([Files.getInfoAsync(uri),cancellation]);
    if (!file.exists || file.isDirectory || file.size < (gif ? 14 : 8) || file.size > maxBytes) throw unavailable(kind);
    const read = (position:number, length:number) => Promise.race([Files.readAsStringAsync(uri, {
      encoding:Files.EncodingType.Base64, position, length,
    }),cancellation]);
    // The renderer writes GIF89a through the final GIF trailer, or %PDF-.
    const valid = gif
      ? await read(0,6) === "R0lGODlh" && await read(file.size-1,1) === "Ow=="
      : await read(0,5) === "JVBERi0=";
    if (!valid || signal.aborted || interrupted) throw unavailable(kind);

    // The preview can unmount while a share extension is reading its file.
    // Defer removal in that case, even when the share sheet is cancelled.
    let sharing = false, discarded = false;
    return {
      uri, size:file.size,
      async share(anchor?: number) {
        if (discarded || sharing || signal.aborted) throw unavailable(kind);
        sharing = true;
        try {
          await Share.share({url:uri},{subject:gif ? "Mandario stroke order" : "Mandario handwriting worksheet",anchor});
        } finally {
          sharing = false;
          if (discarded) await remove();
        }
      },
      async discard() {
        if (discarded) return;
        discarded = true;
        if (!sharing) await remove();
      },
    };
  } catch (error) {
    if (task) void task.cancelAsync().catch(()=>{});
    await remove();
    throw error;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort",interrupt!);
  }
}
