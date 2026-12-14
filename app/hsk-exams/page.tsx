import { HskNovuExperience } from "@/components/hsk/HskNovuExperience";
import { isDatabaseConfigured } from "@/lib/env-flags";
import { previewCategories } from "@/lib/preview-data";
import { elementaryCategory } from "@/lib/unit-checkpoints";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

export default async function HskExamsPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string }>;
}) {
  const { level: requestedLevel } = await searchParams;
  const parsedLevel = requestedLevel ? Number.parseInt(requestedLevel, 10) : Number.NaN;
  const initialLevel =
    Number.isInteger(parsedLevel) && parsedLevel >= 1 && parsedLevel <= 6
      ? parsedLevel
      : undefined;
  const categories = isDatabaseConfigured()
    ? await prismadb.examCategory.findMany({
        where: { slug: { not: elementaryCategory.slug } },
        orderBy: [{ hskLevel: "asc" }, { name: "asc" }],
        include: {
          exams: {
            orderBy: [{ hskLevel: "asc" }, { title: "asc" }],
            select: {
              id: true,
              title: true,
              slug: true,
              price: true,
              duration: true,
              questionCount: true,
              hskLevel: true,
              subjects: true,
            },
          },
        },
      })
    : previewCategories;

  const serialized = categories.map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    exams: category.exams.map((exam) => ({
      id: exam.id,
      title: exam.title,
      slug: exam.slug,
      price: Number(exam.price),
      duration: exam.duration,
      questionCount: exam.questionCount,
      hskLevel: exam.hskLevel,
      subjects: exam.subjects,
    })),
  }));

  const allCategories = serialized.map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    examCount: category.exams.length,
  }));

  return (
    <HskNovuExperience
      allCategories={allCategories}
      categories={serialized}
      initialLevel={initialLevel}
      mode="index"
    />
  );
}
