import { AdminFormSelect } from "@/components/admin/AdminFormSelect";
import { requireAdmin } from "@/lib/admin-auth";
import Link from "next/link";
import { ExamType } from "@/generated/prisma/enums";
import { createExamAction } from "@/app/admin/actions";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

export default async function AdminExamsPage() {
  await requireAdmin();
  const [categories, exams] = await Promise.all([
    prismadb.examCategory.findMany({ orderBy: { name: "asc" } }),
    prismadb.exam.findMany({
      orderBy: [{ hskLevel: "asc" }, { title: "asc" }],
      include: { category: { select: { name: true } } },
    }),
  ]);

  return (
    <main className="mx-auto max-w-7xl space-y-10 px-5 py-12 sm:px-8">
      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-black text-ink">Create HSK Exam or Quiz</h1>
        <form action={createExamAction} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="title" placeholder="Title (e.g. HSK 4 Full Mock)" required />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="slug" placeholder="slug (e.g. hsk-4-full-mock)" required />
          <AdminFormSelect name="categoryId" label="Exam category" required
            options={categories.map(cat => ({ value: cat.id, label: cat.name }))} emptyLabel="No exam categories available" />
          <AdminFormSelect name="examType" label="Exam type"
            options={Object.values(ExamType).map(type => ({ value: type, label: type }))} />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" max={6} min={1} name="hskLevel" placeholder="HSK Level (1-6)" type="number" />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" defaultValue={35} min={1} name="duration" placeholder="Duration (minutes)" type="number" />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" defaultValue={0} min={0} name="price" placeholder="Price (0 for free)" type="number" />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" defaultValue="Listening, Reading" name="subjects" placeholder="Subjects (comma-separated)" />
          <label className="flex items-center gap-2 text-sm font-semibold text-zinc-700">
            <input defaultChecked name="allowPinyinToggle" type="checkbox" />
            Allow Pinyin Toggle
          </label>
          {categories.length === 0 && <p id="admin-exam-category-help" className="text-sm text-zinc-700 sm:col-span-2" role="status">An exam category is needed before an exam can be created.</p>}
          <button className="rounded-full bg-vermilion-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-vermilion-600 disabled:cursor-not-allowed disabled:opacity-60"
            type="submit" disabled={!categories.length} aria-describedby={!categories.length ? "admin-exam-category-help" : undefined}>
            Create Exam
          </button>
        </form>
      </section>

      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-black text-ink">All Exams ({exams.length})</h2>
        <div className="mt-4 divide-y divide-zinc-100">
          {exams.map((exam) => (
            <div className="flex flex-wrap items-center justify-between gap-4 py-4" key={exam.id}>
              <div>
                <p className="font-bold text-ink">{exam.title}</p>
                <p className="text-xs text-zinc-500">
                  {exam.category.name} · {exam.examType} · {exam.questionCount} questions · {exam.duration}m
                </p>
              </div>
              <Link
                className="rounded-full bg-ink px-4 py-2 text-xs font-bold text-white hover:bg-vermilion-600"
                href={`/admin/exams/${exam.id}/questions`}
              prefetch={false}>
                Manage Questions
              </Link>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
