import type { ExamScore } from './exam-scoring';

type Mock = {
  id: string; title: string; review: ExamScore;
  practice: ReadonlyMap<string, { nextReviewAt: Date | null }>;
};

export function hskReadiness(mocks: Mock[]) {
  const skills = (['LISTENING', 'READING'] as const).map(skill => {
    let correct = 0, total = 0;
    const history = mocks.flatMap(mock => {
      const section = mock.review.sections.find(s => s.section === skill);
      const count = section ? section.total - (section.reviewCount ?? 0) : 0;
      if (!section || !count) return [];
      correct += section.correct; total += count;
      return [{ id: mock.id, title: mock.title, percent: section.percentage }];
    });
    return { skill, correct, total, history };
  });
  let reviewed = 0, pending = 0, unanswered = 0;
  let nextWriting: string | null = null;
  for (const mock of mocks) {
    for (const question of mock.review.questions) {
      if (question.section !== 'WRITING' || question.presentation?.responseMode !== 'TEXT_REVIEW') continue;
      if (question.status === 'unanswered') unanswered++;
      else if (mock.practice.has(question.databaseId)) reviewed++;
      else {
        pending++;
        nextWriting ??= `/results/${mock.id}?question=${question.id}#question-${question.id}`;
      }
    }
  }
  return { skills, writing: { reviewed, pending, unanswered, nextWriting } };
}
