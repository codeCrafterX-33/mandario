import { requireAdmin } from "@/lib/admin-auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AnswerOption, QuestionSection } from "@/generated/prisma/enums";
import { createQuestionAction, deleteQuestionAction } from "@/app/admin/actions";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

export default async function AdminExamQuestionsPage({
  params,
}: {
  params: Promise<{ examId: string }>;
}) {
  await requireAdmin();
  const { examId } = await params;
  const exam = await prismadb.exam.findUnique({
    where: { id: examId },
    include: {
      questions: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
    },
  });

  if (!exam) notFound();

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-5 py-12 sm:px-8">
      <div>
        <Link className="text-sm font-bold text-vermilion-600" href="/admin/exams" prefetch={false}>
          ← Back to Exams
        </Link>
        <h1 className="mt-2 text-3xl font-black text-ink">{exam.title} — Questions</h1>
      </div>

      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-ink">Add Question</h2>
        <form action={createQuestionAction.bind(null, exam.id)} className="mt-4 grid gap-3 sm:grid-cols-2">
          <select className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="section">
            {Object.values(QuestionSection).map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </select>
          <select className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="correctAnswer">
            {Object.values(AnswerOption).map((opt) => (
              <option key={opt} value={opt}>
                Correct: {opt}
              </option>
            ))}
          </select>
          <textarea className="rounded-xl border border-zinc-300 px-3 py-2 text-sm sm:col-span-2" name="questionText" placeholder="Mandarin prompt / question text" required rows={2} />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="pinyin" placeholder="Pinyin (optional)" />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="englishTranslation" placeholder="English translation (optional)" />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm sm:col-span-2" name="audioUrl" placeholder="Audio URL (optional; leave blank for zh-CN speech synthesis)" />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="optionA" placeholder="Option A" required />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="optionB" placeholder="Option B" required />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="optionC" placeholder="Option C" />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="optionD" placeholder="Option D" />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="optionE" placeholder="Option E (optional)" />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="optionF" placeholder="Option F (optional)" />
          <textarea className="rounded-xl border border-zinc-300 px-3 py-2 text-sm sm:col-span-2" name="explanation" placeholder="Grammar / vocabulary explanation" required rows={2} />
          <button className="rounded-full bg-vermilion-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-vermilion-600 sm:w-fit" type="submit">
            Add Question
          </button>
        </form>
      </section>

      <section className="space-y-4">
        {exam.questions.map((q, idx) => (
          <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm" key={q.id}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-vermilion-600">
                  #{idx + 1} · {q.section} · Answer: {q.correctAnswer}
                </p>
                <p className="mt-1 font-bold text-ink">{q.questionText}</p>
                {q.pinyin ? <p className="text-xs text-zinc-500">{q.pinyin}</p> : null}
              </div>
              <form action={deleteQuestionAction.bind(null, exam.id, q.id)}>
                <button className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-bold text-vermilion-700 hover:bg-vermilion-50" type="submit">
                  Delete
                </button>
              </form>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
