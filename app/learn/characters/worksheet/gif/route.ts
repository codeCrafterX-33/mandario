import { auth } from "@clerk/nextjs/server";
import { parseGifRequest, renderStrokeGif } from "@/lib/character-stroke-gif";
import { isClerkConfigured } from "@/lib/env-flags";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const failure = (status: number) => new Response("Stroke animation unavailable.", {status, headers});
let active = 0;

export async function GET(request: Request) {
  if (!isClerkConfigured() || !(await auth()).userId) return failure(401);
  const options = parseGifRequest(new URL(request.url).searchParams);
  if (!options) return failure(400);
  // Rasterisation is bounded per GIF and per process; don't let concurrent
  // downloads consume all the memory available to the teaching app.
  if (active >= 2) return failure(503);
  active++;
  try {
    const file = await renderStrokeGif(options, request.signal);
    if (!file) return failure(404);
    return new Response(new Uint8Array(file), {headers:{
      ...headers,
      "Content-Type":"image/gif",
      "Content-Disposition":'attachment; filename="Mandario-strokes.gif"',
    }});
  } catch {
    return failure(503);
  } finally {
    active--;
  }
}
