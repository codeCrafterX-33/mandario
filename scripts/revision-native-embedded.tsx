// Bundled for a standalone WebView, never served remotely. All auth and
// navigation stay native; only a single lesson or saved note comes in.
import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { RevisionBook } from "../components/study/RevisionBook";
import { RevisionBookLayout } from "../components/study/RevisionBookLayout";
import {
  nativeRevisionSections, publicImageOrigin, revisionBookmarkOffset, type RevisionSheetData,
} from "../components/study/revision-native";

type Payload = RevisionSheetData & {
  label: string;
  backLabel: string;
  bookmark: string | null;
  assetOrigin: string;
};
type NotePayload = {
  note: { title: string; pages: { id: string; text: string }[] };
  bookmark: string | null;
};
type Event = { type: "ready" | "error" | "back" | "practice" | "notes" }
  | { type: "bookmark"; value: string | null }
  | { type: "speak"; text: string }
  | { type: "reading"; active: boolean };
const bridge = window as Window & {
  MandarioRevision?: { mount: (payload: Payload | NotePayload) => void };
  ReactNativeWebView?: { postMessage: (message: string) => void };
};
const send = (event: Event) => bridge.ReactNativeWebView?.postMessage(JSON.stringify(event));
const error = () => send({ type: "error" });

function Ready() {
  useEffect(() => send({ type: "ready" }), []);
  return null;
}

let mounted = false;
function mount(payload: Payload | NotePayload) {
  if (mounted) return;
  mounted = true;
  try {
    const { bookmark } = payload;
    let position: number | null = null;
    const bookmarkStore = {
      getItem: () => position === null ? null : String(position),
      setItem: (_key: string, value: string) => send({ type: "bookmark", value: "web:" + value }),
      removeItem: () => send({ type: "bookmark", value: null }),
    };
    const root = createRoot(document.getElementById("revision-root")!, { onUncaughtError: error });
    if ("note" in payload) {
      const { pages, title } = payload.note;
      // Older native bookmarks store character offsets, one per chunk.
      const legacy = pages.findIndex(page => page.id === bookmark);
      position = bookmark?.startsWith("web:") ? Number(bookmark.slice(4)) : legacy >= 0 ? legacy : null;
      const sections = pages.map(({ id, text }, index) => ({
        id, title: pages.length === 1 ? "Study note" : `Part ${index + 1}`,
        blocks: [{ id, content: <p className="leading-7" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{text}</p> }],
      }));
      root.render(<main className="min-h-screen bg-paper px-5 pb-12 text-ink" style={{ overflowWrap: "anywhere" }}>
        <RevisionBook lessonSlug="note" title={title} label="Study note" sections={sections} bookmarkStore={bookmarkStore}
          keepBookmarkInReadingMode onReadingChange={active => send({ type: "reading", active })} />
        <Ready />
      </main>);
      return;
    }
    const { lesson, label, backLabel, supplement, assetOrigin } = payload;
    const imageOrigin = publicImageOrigin(assetOrigin);
    const sections = nativeRevisionSections(payload, { imageOrigin, toneColors: true, speak: text => send({ type: "speak", text }) });
    position = revisionBookmarkOffset(bookmark, sections, [...lesson.words, ...(supplement ?? [])]);
    // The fixed native header already owns Back, outside the scrolling book.
    root.render(<RevisionBookLayout lesson={lesson} backLabel={backLabel} imageOrigin={imageOrigin}
      link={(type, className, text) => type === "back" ? null :
        <button type="button" className={className} onClick={() => send({ type })}>{text}</button>}>
      <RevisionBook lessonSlug={lesson.slug} title={lesson.title} label={label} sections={sections} bookmarkStore={bookmarkStore}
        keepBookmarkInReadingMode onReadingChange={active => send({ type: "reading", active })} />
      <Ready />
    </RevisionBookLayout>);
  } catch {
    error();
  }
}
bridge.MandarioRevision = { mount };
