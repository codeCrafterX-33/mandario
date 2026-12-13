import Link from 'next/link';
import { readLearningProgress } from '@/lib/read-learning-progress';
import styles from './learning-progress-summary.module.css';

export async function LearningProgressSummary({ userId, compact = false }: {
  userId: string;
  compact?: boolean;
}) {
  const { progress, practised, mastered, due, quizzes, mockExams, completedEpisodes, totalEpisodes, latestListening, speaking } = await readLearningProgress(userId);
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
          <p><strong className={styles.value}>{completedEpisodes}</strong> of {totalEpisodes} episodes completed</p>
          {latestListening && <p>{latestListening.kind}: {latestListening.correctCount} / {latestListening.questionCount}</p>}
          {speaking && <p>Latest speaking practice: {speaking.recorded} lines recorded · {speaking.roles} roles practised. Participation, not pronunciation scoring.</p>}
          <Link href="/learn/hsk/listening" prefetch={false}>Continue listening →</Link>
        </article>
      </div>
    </section>
  );
}
