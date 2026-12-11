import { requireAdmin } from "@/lib/admin-auth";
import { LessonEditor } from "@/components/admin/lessons/LessonEditor";
import { safeTrack } from "@/components/admin/lessons/lesson-form";

export const dynamic = "force-dynamic";
export default async function NewLessonPage({ searchParams }: { searchParams: Promise<{ track?: string }> }) {
  const {userId}=await requireAdmin();
  const track = safeTrack((await searchParams).track);
  return <LessonEditor key={JSON.stringify([userId,track])} account={userId} initialTrack={track} />;
}
