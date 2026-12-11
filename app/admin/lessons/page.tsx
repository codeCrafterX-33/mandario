import { requireAdmin } from "@/lib/admin-auth";
import { LessonIndex } from "@/components/admin/lessons/LessonIndex";

export const dynamic = "force-dynamic";
export const metadata = { title: "Course lessons · Admin", robots: { index: false, follow: false } };
export default async function AdminLessonsPage() {
  await requireAdmin();
  return <LessonIndex />;
}
