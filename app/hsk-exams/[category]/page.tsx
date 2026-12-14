import { HskLevelPage } from "@/components/hsk/HskLevelPage";
import { notFound } from "next/navigation";
import { HskNovuExperience } from "@/components/hsk/HskNovuExperience";
import { isDatabaseConfigured } from "@/lib/env-flags";
import { previewCategories } from "@/lib/preview-data";
import { elementaryCategory } from "@/lib/unit-checkpoints";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

export default async function HskCategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category: slug } = await params;
  if (slug === elementaryCategory.slug) notFound();

  const levelMatch = /^level-([1-6])$/.exec(slug);
  if (levelMatch) return <HskLevelPage level={Number(levelMatch[1])} />;

  const dbEnabled = isDatabaseConfigured();
  const [category, categoryList] = dbEnabled
    ? await Promise.all([
        prismadb.examCategory.findUnique({
          where: { slug },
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
        }),
        prismadb.examCategory.findMany({
          where: { slug: { not: elementaryCategory.slug } },
          orderBy: [{ hskLevel: "asc" }, { name: "asc" }],
          select: {
            id: true,
            name: true,
            slug: true,
            _count: { select: { exams: true } },
          },
        }),
      ])
    : [
        previewCategories.find((item) => item.slug === slug) ?? null,
        previewCategories.map((item) => ({
          id: item.id,
          name: item.name,
          slug: item.slug,
          _count: { exams: item.exams.length },
        })),
      ];

  if (!category) {
    notFound();
  }

  const serializedCategory = {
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
  };

  const allCategories = categoryList.map((item) => ({
    id: item.id,
    name: item.name,
    slug: item.slug,
    examCount: item._count.exams,
  }));

  return (
    <HskNovuExperience
      activeCategorySlug={category.slug}
      allCategories={allCategories}
      categories={[serializedCategory]}
      mode="category"
    />
  );
}
