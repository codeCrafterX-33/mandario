import { findChineseLesson, hskTrackIds } from './chinese-course';
import type { ScoredQuestion } from './exam-scoring';
import { listeningEpisodeHref, listeningEpisodes } from './listening-curriculum';
import type { StudyAction } from './study-next-action';

// These published questions have a verified match in the lesson's grammar activity.
const grammarTargets = new Map([
  ['怎么说 “2:00”？', { slug: 'hsk1-dates-and-time', title: 'Telling time with 两点' }],
  ['哪句问句语序最自然？', { slug: 'hsk1-first-connections', title: 'Word order in questions' }],
  ['否定 “我有猫”，应该怎么说？', { slug: 'hsk1-family-and-age', title: 'Negating 有 with 没有' }],
  ['表示通过学习掌握的技能（比如说汉语），用哪个词？', { slug: 'hsk1-skills-and-languages', title: 'Talking about skills with 会' }],
  ['否定过去发生的动作（“昨天我……去学校”），哪句正确？', { slug: 'hsk1-completed-days', title: 'Negating past actions with 没' }],
  ['表示“动作正在进行”，哪句用得最对？', { slug: 'hsk1-daily-routine', title: 'Actions in progress with 在…呢' }],
  ['选择最合适的词：他跑得（  ）我快。', { slug: 'hsk2-choosing-at-the-market', title: 'Making comparisons with 比' }],
  ['请把桌子上（  ）杯子拿过来。', { slug: 'hsk2-choosing-at-the-market', title: 'Describing a noun with 的' }],
]);

type PracticeQuestion = Pick<ScoredQuestion, 'section' | 'status' | 'question'>;

export function examPracticeAction(level: number | null, questions: PracticeQuestion[]): StudyAction | null {
  const trackId = hskTrackIds.find(track => track === `hsk-${level}`);
  if (!trackId) return null;

  const answered = questions.filter(q => q.status === 'correct' || q.status === 'incorrect');
  const missedListening = answered.filter(q => q.section === 'LISTENING' && q.status === 'incorrect');
  const missedGrammar = answered.filter(q => q.section === 'GRAMMAR' && q.status === 'incorrect');
  const listeningErrors = missedListening.length / (answered.filter(q => q.section === 'LISTENING').length || 1);
  const grammarErrors = missedGrammar.length / (answered.filter(q => q.section === 'GRAMMAR').length || 1);

  if (missedListening.length && listeningErrors >= grammarErrors && listeningEpisodes.some(episode => episode.trackId === trackId)) {
    return {
      title: `HSK ${level} listening practice`,
      detail: 'Build on this exam with a conversation and comprehension questions at the same level.',
      href: listeningEpisodeHref(trackId),
      action: 'Open Listening Lab',
    };
  }

  if (!missedGrammar.length) return null;
  for (const question of missedGrammar) {
    const target = grammarTargets.get(question.question);
    if (!target) continue;
    const lesson = findChineseLesson(target.slug);
    const activity = lesson?.steps.find(step => step.kind === 'grammar');
    if (lesson && activity) {
      return {
        title: target.title,
        detail: `${lesson.title} · Grammar practice`,
        href: `/learn/${lesson.slug}?activity=${encodeURIComponent(activity.id)}`,
        action: 'Practise this pattern',
      };
    }
  }

  return {
    title: `Review HSK ${level} grammar`,
    detail: 'Revisit sentence patterns and worked examples in your level’s revision notebooks.',
    href: `/learn/revision/mandario/${trackId}`,
    action: 'Browse revision notebooks',
  };
}
