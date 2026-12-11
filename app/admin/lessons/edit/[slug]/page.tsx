import { requireAdmin } from "@/lib/admin-auth";
import { LessonEditor } from "@/components/admin/lessons/LessonEditor";

export const dynamic = "force-dynamic";
export default async function EditLessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const {userId}=await requireAdmin();
  const { slug } = await params;
  return <LessonEditor key={JSON.stringify([userId,slug])} account={userId} slug={slug} />;
}
