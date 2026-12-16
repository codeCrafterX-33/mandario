import { auth } from "@clerk/nextjs/server";
import sharp from "sharp";
import { renderWorksheet } from "@/lib/character-worksheet";
import { isClerkConfigured } from "@/lib/env-flags";
import { getPublishedLessonsBySlug } from "@/lib/published-course-reader";
import { readWorksheetDocument } from "@/lib/worksheet-document";
import { parseWorksheetRequest, type NativeWorksheetReady } from "@/lib/worksheet-request";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const respond = (body: object, status = 200) => Response.json(body, { status, headers });

// Expo renders a native image of the same drawing that will be printed.
// A single bounded page, not a PDF render or a page with browser scripts.
export async function GET(request: Request) {
  if (!isClerkConfigured() || !(await auth()).userId) {
    return respond({ error: "Sign in to make a worksheet.", status:"unavailable" }, 401);
  }
  const query = parseWorksheetRequest(new URL(request.url).searchParams);
  if (!query) return respond({ error:"Enter one to twelve Chinese characters.",status:"invalid" }, 400);
  try {
    const result = await readWorksheetDocument(query, async slug =>
      (await getPublishedLessonsBySlug([slug])).findLesson(slug));
    if (result.status === "stale") {
      return respond({status:"stale",error:"This lesson’s worksheet changed. Reopen it from the lesson or edit the characters."},404);
    }
    if (result.status === "unsupported") {
      return respond({...result,error:`No stroke model for ${result.characters.join("、")}. Edit the characters to continue.`},422);
    }
    if (result.status === "art-unavailable") return respond({status:result.status,error:"The artwork didn’t load. Try a plain sheet."},503);
    const { pages, artwork } = result;
    const page = Math.min(pages.length,query.page);
    const sheet = pages[page-1];
    const print = renderWorksheet(sheet, query.size, undefined, artwork, query.day);
    const { data, info } = await sharp(Buffer.from(print.svg), {density:108})
      .resize({width:840}).flatten({background:"white"}).png().toBuffer({resolveWithObject:true});
    const preview: NativeWorksheetReady = {
      status:"ready", source:query.source.kind, title:sheet.title, page, pages:pages.length,
      image:"data:image/png;base64,"+data.toString("base64"), width:info.width, height:info.height,
      rows:sheet.rows.map(row=>({hanzi:row.id,pinyin:row.pinyin,traditional:!!row.traditional})),
    };
    return respond(preview);
  } catch {
    return respond({status:"unavailable",error:"Couldn’t prepare the preview. Try again."},503);
  }
}
