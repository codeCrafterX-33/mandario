import { requireAdmin } from "@/lib/admin-auth";
import { LessonEditor } from "@/components/admin/lessons/LessonEditor";
import { safeTrack } from "@/components/admin/lessons/lesson-form";

export const dynamic = "force-dynamic";
export default async function NewLessonPage({ searchParams }: { searchParams: Promise<{ track?: string }> }) {
  await requireAdmin();
  return <LessonEditor initialTrack={safeTrack((await searchParams).track)} />;
}
