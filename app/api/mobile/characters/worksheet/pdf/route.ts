// Expo uses its current Clerk bearer session; the handler is identical to web.
import { GET as downloadWorksheet } from "@/app/learn/characters/worksheet/pdf/route";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const GET = downloadWorksheet;
