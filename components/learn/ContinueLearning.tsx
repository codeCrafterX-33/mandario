import Link from 'next/link';
import type { CourseResume } from '@/lib/course-resume';

export function ContinueLearning({ resume, dark = false }: { resume: CourseResume | null; dark?: boolean }) {
  if (!resume) return <aside className={`learn-resume${dark ? ' learn-resume-dark' : ''}`} aria-label="Continue learning">
    <div>
      <p className="learn-resume-label">Your study bookmark</p>
      <h2>Your next chapter starts here</h2>
      <p>Open a lesson to save your place. Return here to continue, even before collecting your first stamp.</p>
    </div>
  </aside>;
  return <aside className={`learn-resume${dark ? ' learn-resume-dark' : ''}`} aria-label="Continue learning">
    <div>
      <p className="learn-resume-label">Pick up where you left off</p>
      <p>{resume.trackTitle} · Lesson {resume.lessonNumber}</p>
      <h2>{resume.lessonTitle}</h2>
      <p>{resume.completed} of {resume.total} activities completed</p>
    </div>
    <Link href={resume.href} prefetch={false}>{resume.action} →</Link>
  </aside>;
}
