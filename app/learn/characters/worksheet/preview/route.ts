import { auth } from "@clerk/nextjs/server";
import { isClerkConfigured } from "@/lib/env-flags";
import { readWorksheetPreview } from "@/lib/worksheet-preview";
import { parseWorksheetCharacters, worksheetPage, worksheetSize } from "@/lib/worksheet-input";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request) {
  if (!isClerkConfigured() || !(await auth()).userId) {
    return Response.json({status:"unavailable"},{status:401,headers});
  }
  const {searchParams} = new URL(request.url);
  const one = (name: string) => searchParams.getAll(name).length === 1 ? searchParams.get(name) : undefined;
  const {characters} = parseWorksheetCharacters(one("characters"));
  if (!characters) return Response.json({status:"unavailable"},{status:400,headers});
  const preview = await readWorksheetPreview({
    characters, size:worksheetSize(one("size")), pinyin:one("pinyin")==="1", art:one("art")==="1", day:one("day") ?? undefined, page:worksheetPage(one("page")),
  });
  return Response.json(preview,{headers});
}
