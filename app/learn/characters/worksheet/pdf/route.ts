import { auth } from "@clerk/nextjs/server";
import { renderWorksheet } from "@/lib/character-worksheet";
import { worksheetPdf } from "@/lib/character-worksheet-pdf";
import { isClerkConfigured } from "@/lib/env-flags";
import { getPublishedLessonsBySlug } from "@/lib/published-course-reader";
import { readWorksheetDocument } from "@/lib/worksheet-document";
import { parseWorksheetRequest } from "@/lib/worksheet-request";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const failure = (status: number, message = "Worksheet unavailable. Return to Character Lab and try again.") =>
  new Response(message, { status, headers });

export async function GET(request: Request) {
  if (!isClerkConfigured() || !(await auth()).userId) return failure(401);
  const { searchParams } = new URL(request.url);
  const query = parseWorksheetRequest(searchParams);
  if (!query) return !searchParams.has("lesson") && !searchParams.has("drill") && searchParams.has("characters")
    ? failure(400,"Enter one to twelve Chinese characters in the worksheet generator.") : failure(404);
  try {
    const result = await readWorksheetDocument(query, async slug =>
      (await getPublishedLessonsBySlug([slug])).findLesson(slug));
    if (result.status === "stale") return failure(404);
    if (result.status === "unsupported") return failure(422, "A stroke model is missing. Edit your worksheet characters.");
    if (result.status === "art-unavailable") return failure(503, "Couldn’t load the artwork. Try a plain sheet.");
    const { source, size, day } = query;
    const pages = result.pages.map(page => renderWorksheet(page, size, undefined, result.artwork, day));
    const file = await worksheetPdf(pages);
    const name = source.kind === "lesson" ? source.lesson.lesson : "handwriting";
    return new Response(new Uint8Array(file), {headers:{
      ...headers,
      "Content-Type":"application/pdf",
      "Content-Disposition":`attachment; filename="mandario-${name}-${size}.pdf"`,
    }});
  } catch {
    return failure(503);
  }
}
