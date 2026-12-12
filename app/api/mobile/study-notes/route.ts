import {
  mobileErrorResponse,
  mobileJson,
  requireMobileUserId,
} from "@/lib/mobile-api";
import { prismadb } from "@/lib/prismadb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const userId = await requireMobileUserId();
    const notes = await prismadb.personalStudyNote.findMany({
      where: { userId },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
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
      notes: notes.map((n) => ({
        ...n,
        createdAt: n.createdAt.toISOString(),
        updatedAt: n.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load study notes.");
  }
}
