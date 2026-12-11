import { requireAdmin } from "@/lib/admin-auth";
import { SavedLessonPreview } from "@/components/admin/lessons/SavedLessonPreview";

export const dynamic = "force-dynamic";
export default async function PreviewLessonPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ version?: string }>;
}) {
  await requireAdmin();
  const [{ slug }, { version }] = await Promise.all([params, searchParams]);
  const candidate = typeof version === "string" && /^\d+$/.test(version) ? Number(version) : undefined;
  return <SavedLessonPreview key={`${slug}:${version ?? "draft"}`} slug={slug} version={Number.isSafeInteger(candidate) ? candidate : undefined} />;
}
