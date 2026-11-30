import { redirect } from "next/navigation";

export default async function ExamQuestionsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/exam/${slug}/attempt`);
}
