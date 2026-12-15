import { GlowingExamCard } from "@/components/exam/GlowingExamCard";
import { LaoshiMessage } from "@/components/mascot/LaoshiMessage";
import { ExamType } from "@/generated/prisma/enums";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { prismadb } from "@/lib/prismadb";
import { auth } from "@clerk/nextjs/server";
import { orderUnitBooklets } from "@/lib/quiz-booklet-order";
import { getExamCardProgress } from "@/lib/exam-card-progress";
import { isHsk20Paper } from "@/lib/exam-media";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import { previewCategories } from "@/lib/preview-data";
import type { HskExamSummary } from "./HskNovuExperience";
import { HskStudyScene } from "./HskStudyScene";
import { HskExamCatalog } from "./HskExamCatalog";
import { HskExamDeckCard } from "./HskExamDeckCard";
import "./hsk-novu.css";
import "./hsk-level-page.css";

const tiers = ["Foundation", "Elementary", "Intermediate", "Upper intermediate", "Advanced", "Mastery"];

export async function HskLevelPage({ level }: { level: number }) {
  const exams = isDatabaseConfigured()
    ? await prismadb.exam.findMany({
        where: { hskLevel: level },
        orderBy: [{ price: "asc" }, { title: "asc" }],
        select: { id: true, title: true, slug: true, price: true, duration: true, questionCount: true, hskLevel: true, subjects: true, examType: true },
      })
    : previewCategories.flatMap<HskExamSummary & { examType: ExamType }>(category => category.exams.map(exam => ({ id: exam.id, title: exam.title, slug: exam.slug, price: exam.price, duration: exam.duration, questionCount: exam.questionCount, hskLevel: exam.hskLevel, subjects: exam.subjects, examType: exam.examType }))).filter(exam => exam.hskLevel === level);

  const userId = isClerkConfigured() ? (await auth()).userId : null;
  const attempts = userId && isDatabaseConfigured() ? await prismadb.examAttempt.findMany({
    where: { userId, examId: { in: exams.map(exam => exam.id) } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, examId: true, status: true, score: true, expiresAt: true },
  }) : [];
  const now = new Date();
  const cards = exams.map(exam => ({ ...exam, price: Number(exam.price),
    progress: getExamCardProgress(attempts.filter(attempt => attempt.examId === exam.id), now),
  }));

  const hasStudyScene = level >= 1 && level <= 6;
  const papers = cards.filter(exam => exam.examType === ExamType.HSK_MOCK);
  const archiveOnly = papers.length > 0 && papers.every(paper => isHsk20Paper(paper.slug));
  const listeningReadingOnly = level >= 3 && papers.length > 0 && papers.every(({ subjects }) =>
    subjects.length === 2 && subjects.includes("Listening") && subjects.includes("Reading"),
  );
  const quizzes = orderUnitBooklets(cards.filter(exam => exam.examType !== ExamType.HSK_MOCK));

  return <main className={`novu-page hsk-level-page${level === 6 ? " has-listening-header" : ""}${hasStudyScene ? " has-study-header" : ""}${level === 1 || level === 3 || level === 6 ? " has-video-header" : ""}${level === 4 ? " has-portrait-header" : ""}${level === 5 ? " has-calligraphy-header" : ""}`}>
    {!hasStudyScene ? <Link className="hsk-level-back" href="/hsk-exams#partners" prefetch={false}><ArrowLeft size={16} /> All HSK levels</Link> : null}
    <header className={`hsk-level-heading${hasStudyScene ? " has-study-scene" : ""}`}>
      {hasStudyScene ? <><HskStudyScene level={level === 1 ? 1 : level === 3 ? 3 : level === 4 ? 4 : level === 5 ? 5 : level === 6 ? 6 : 2} /><Link className="hsk-level-back" href="/hsk-exams#partners" prefetch={false}><ArrowLeft size={16} /> All HSK levels</Link></> : null}
      <div className="hsk-level-hero-copy">
        <p className="hsk-level-eyebrow">MANDARIO / {archiveOnly ? "HSK 2.0" : "EXAM STUDIO"} / {level}</p>
        <h1>HSK {level}<span>{tiers[level - 1]}</span></h1>
        {hasStudyScene ? <p className="hsk-level-hero-description">{level === 6 ? "Practice HSK 6 listening and reading with past exam papers." : <>A little practice. A little progress.<br />Find your next Mandarin challenge below.</>}</p> : null}
      </div>
      {!hasStudyScene ? <p>Choose your next exam.<br />Practice with a timer, save your progress, and review your results.</p> : null}
    </header>

    <div className={`hsk-level-catalog hsk-level-catalog-painted hsk-level-catalog-${level}`}>
      <div className="hsk-level-catalog-painting" aria-hidden="true" />
    <section aria-labelledby="level-exams-title" className="hsk-level-directory">
      <div className="hsk-level-directory-head"><h2 id="level-exams-title">{listeningReadingOnly ? "Listening and reading practice" : "HSK practice papers"} <span>({papers.length})</span></h2></div>
      {papers.length ? <HskExamCatalog key={level} exams={papers} /> : (
        <LaoshiMessage>
          <p>There are no HSK {level} practice papers available yet. Try a paper from another level.</p>
          <Link className="inline-flex min-h-11 items-center gap-2 font-bold underline underline-offset-4" href="/hsk-exams#partners" prefetch={false}>
            Explore levels <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </LaoshiMessage>
      )}
    </section>
    <section className="hsk-level-directory" aria-labelledby="level-quizzes-title">
      <div className="hsk-level-directory-head"><h2 id="level-quizzes-title">Skill quizzes <span>({quizzes.length})</span></h2></div>
      {quizzes.length ? <div className="novu-exam-grid">{quizzes.map(quiz => <HskExamDeckCard key={quiz.id} kind="quiz" paper exam={{ ...quiz, price: Number(quiz.price) }} />)}</div> : (
        <LaoshiMessage>There are no HSK {level} skill quizzes yet. Try the flashcards below to practise vocabulary for this level.</LaoshiMessage>
      )}
    </section>
    <section className="hsk-level-directory" aria-labelledby="level-flashcards-title">
      <div className="hsk-level-directory-head"><h2 id="level-flashcards-title">Flashcards</h2></div>
      <GlowingExamCard><Link className="hsk-level-flashcard hsk-level-flashcard-glowing" href={`/vocabulary?level=${level}`} prefetch={false}><div><span>HSK {level} / VOCABULARY</span><h3>Build your word memory.</h3><p>Hanzi, pinyin, pronunciation and recall practice for this level.</p></div><span>Study flashcards <ArrowRight size={18} /></span></Link></GlowingExamCard>
    </section>
    </div>
    <footer className="hsk-level-footer"><Link href="/hsk-exams#partners" prefetch={false}>MANDARIO / HSK EXAM STUDIO</Link><Link href="/profile" prefetch={false}>Your exam progress <ArrowRight size={16} /></Link></footer>
  </main>;
}
