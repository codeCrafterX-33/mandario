import { requireAdmin } from "@/lib/admin-auth";
import { LessonEditor } from "@/components/admin/lessons/LessonEditor";

export const dynamic = "force-dynamic";
export default async function EditLessonPage({ params }: { params: Promise<{ slug: string }> }) {
  await requireAdmin();
  const { slug } = await params;
  return <LessonEditor key={slug} slug={slug} />;
}
