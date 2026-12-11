import Link from 'next/link';
import { ExamType } from '@/generated/prisma/enums';
import { prismadb } from '@/lib/prismadb';
import { getPublishedCourseCatalog } from '@/lib/published-course-reader';
import { summarizeCourseLearningProgress } from '@/lib/learning-progress-summary';
import { listeningEpisodes } from '@/lib/listening-curriculum';
import type { SpeakingMeta } from '@/lib/listening-measurement';
import { listeningContentVersion } from '@/lib/listening-progress';
import styles from './learning-progress-summary.module.css';

export async function LearningProgressSummary({ userId, compact = false }: {
  userId: string;
  compact?: boolean;
}) {
  const now = new Date();
  const [lessonRows, practised, mastered, due, quizzes, completedListening, latestListening, latestPractice, mockExams, catalog] = await Promise.all([
    prismadb.courseLessonProgress.findMany({
      where: { userId },
      select: { lessonSlug: true, completedSteps: true },
    }),
    prismadb.vocabularyProgress.count({ where: { userId } }),
    prismadb.vocabularyProgress.count({ where: { userId, masteryLevel: 5 } }),
    prismadb.vocabularyProgress.count({ where: { userId, nextReviewAt: { lte: now } } }),
    prismadb.examAttempt.count({
      where: {
        userId,
        status: { in: ['SUBMITTED', 'AUTO_SUBMITTED'] },
        exam: { examType: { in: [ExamType.LISTENING_QUIZ, ExamType.READING_QUIZ, ExamType.VOCABULARY_QUIZ] } },
      },
    }),
    prismadb.listeningAttempt.groupBy({
      by: ['episodeId'],
      where: { userId, completedAt: { not: null }, OR: listeningEpisodes.map(episode => ({
        episodeId: episode.id, contentVersion: listeningContentVersion(episode),
      })) },
    }),
    prismadb.listeningAttempt.findFirst({
      where: { userId, completedAt: { not: null } }, orderBy: { updatedAt: 'desc' },
      select: { correctCount: true, questionCount: true, measurementVersion: true, independentScore: true, speakingMeta: true },
    }),
    prismadb.listeningAttempt.findFirst({
      where: { userId, measurementVersion: 1 }, orderBy: { updatedAt: 'desc' },
      select: { speakingMeta: true },
    }),
    prismadb.examAttempt.count({
      where: {
        userId,
        status: { in: ['SUBMITTED', 'AUTO_SUBMITTED'] },
        exam: { examType: ExamType.HSK_MOCK },
      },
    }),
    getPublishedCourseCatalog(),
  ]);
  const progress = summarizeCourseLearningProgress(lessonRows, catalog.trackList);

  return (
    <section className={`${styles.summary}${compact ? ` ${styles.compact}` : ''}`} aria-label="Your learning progress">
      <header className={styles.heading}>
        <div>
          <h2>Your learning progress</h2>
          <p>{progress.completedLessons} of {progress.totalLessons} lessons completed · {progress.completedSteps} learning steps finished</p>
        </div>
        {compact && <Link href="/profile/progress" prefetch={false}>View your progress →</Link>}
      </header>

      <div className={styles.tracks}>
        {progress.tracks.map(track => (
          <article className={styles.track} key={track.id}>
            <h3>{track.title}</h3>
            <p className={styles.completion}><strong>{track.completedLessons}</strong> / {track.totalLessons} lessons</p>
            <progress value={track.completedLessons} max={Math.max(1, track.totalLessons)} aria-label={`${track.title} completed lessons`} />
            <p>{track.completedSteps} of {track.totalSteps} steps completed</p>
            <Link href={track.resumeLesson ? `/learn/${track.resumeLesson.slug}` : `/learn?track=${track.id}`} prefetch={false}>
              {track.resumeLesson ? `${track.inProgress ? 'Continue' : 'Start'} · ${track.resumeLesson.title}` : 'Revisit this course'} →
            </Link>
          </article>
        ))}
      </div>

      <div className={styles.practice}>
        <article>
          <h3>Vocabulary</h3>
          <dl className={styles.vocabulary}>
            <div><dt>Words practised</dt><dd>{practised}</dd></div>
            <div><dt>Mastered</dt><dd>{mastered}</dd></div>
            <div><dt>Due for review</dt><dd>{due}</dd></div>
          </dl>
          <p><Link href="/vocabulary/progress" prefetch={false}>View vocabulary progress →</Link></p>
          <Link href={due > 0 ? "/vocabulary?due=1" : "/vocabulary"} prefetch={false}>{due > 0 ? "Review due words →" : "Practise vocabulary →"}</Link>
        </article>
        <article>
          <h3>Quizzes &amp; checkpoints</h3>
          <p><strong className={styles.value}>{quizzes}</strong> completed attempts</p>
          <Link href="/quizzes" prefetch={false}>Choose a quiz →</Link>
        </article>
        <article>
          <h3>HSK mock exams</h3>
          <p><strong className={styles.value}>{mockExams}</strong> completed attempts</p>
          <Link href="/hsk-exams" prefetch={false}>Explore exam papers →</Link>
        </article>
        <article>
          <h3>Listening Lab</h3>
          <p><strong className={styles.value}>{completedListening.length}</strong> of {listeningEpisodes.length} episodes completed</p>
          {latestListening && <p>{latestListening.measurementVersion !== 1 ? 'Earlier check (unclassified)' : latestListening.independentScore !== null ? 'Independent listening' : 'Assisted or repeat check'}: {latestListening.correctCount} / {latestListening.questionCount}</p>}
          {latestPractice?.speakingMeta && <p>Latest speaking practice: {(latestPractice.speakingMeta as SpeakingMeta).recordedLines.length} lines recorded · {(latestPractice.speakingMeta as SpeakingMeta).completedRoles.length} roles practised. Participation, not pronunciation scoring.</p>}
          <Link href="/learn/hsk/listening" prefetch={false}>Continue listening →</Link>
        </article>
      </div>
    </section>
  );
}
