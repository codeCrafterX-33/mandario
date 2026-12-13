import {
  mobileErrorResponse,
  mobileJson,
  requireMobileUserId,
} from "@/lib/mobile-api";
import { prismadb } from "@/lib/prismadb";
import { parsePage } from "@/lib/pagination";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const userId = await requireMobileUserId();
    const params = request && new URL(request.url).searchParams;
    const id = params?.get("noteId") ?? null;
    if (id !== null && !/^[a-zA-Z0-9-]{1,80}$/.test(id)) {
      return mobileJson({ error: "Invalid study note." }, 400);
    }
    // Old clients read the whole notebook. Only opt-in list queries are paged;
    // a detail fetch must never mistake a note on another page for a deletion.
    const pageSize = 6;
    const paged = id === null && params?.has("page");
    const count = paged ? await prismadb.personalStudyNote.count({ where: { userId } }) : 0;
    const pages = Math.max(1, Math.ceil(count / pageSize));
    const page = Math.min(pages, parsePage(params?.get("page") ?? undefined));
    const notes = await prismadb.personalStudyNote.findMany({
      where: { userId, ...(id !== null && { id }) },
      orderBy: [{ updatedAt: "desc" }, { id: paged ? "asc" : "desc" }],
      ...(paged && { skip: (page - 1) * pageSize, take: pageSize }),
      select: {
        id: true,
        title: true,
        content: true,
        lessonSlug: true,
        revision: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return mobileJson({
      ...(paged && { count, page, pages }),
      notes: notes.map((n) => ({
        ...n,
        content: paged ? n.content.slice(0, 300) : n.content,
        createdAt: n.createdAt.toISOString(),
        updatedAt: n.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load study notes.");
  }
}
