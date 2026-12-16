import { auth } from "@clerk/nextjs/server";
import { isClerkConfigured } from "@/lib/env-flags";
import { searchWorksheetCharacters } from "@/lib/worksheet-character-search";
import { worksheetSearchLimit } from "@/lib/worksheet-input";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request) {
  if (!isClerkConfigured() || !(await auth()).userId) {
    return Response.json({ error: "Sign in to search characters." }, { status: 401, headers });
  }
  const queries = new URL(request.url).searchParams.getAll("q");
  if (queries.length !== 1 || queries[0].length > worksheetSearchLimit) {
    return Response.json({ error: "Enter a shorter search." }, { status: 400, headers });
  }
  return Response.json(await searchWorksheetCharacters(queries[0]), { headers });
}
