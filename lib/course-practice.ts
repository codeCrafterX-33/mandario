import { courseTracks, hskTrackIds } from './chinese-course';
import type { ChineseLesson } from './chinese-course-types';

// Use self-contained prompts: a placement learner has never read the lesson's story.
export function grammarPractice(lesson: ChineseLesson, offset = 0) {
  const exercises = lesson.exercises?.filter(item => item.kind === 'fill-blank' &&
    (item.sentenceBefore || item.sentenceAfter));
  if (!exercises?.length) return null;
  const exercise = exercises[offset % exercises.length];
  const choices = exercise.options.map((option, index) => ({
    ...option,
    pinyin: lesson.words.find(word => word.hanzi === option.text)?.pinyin,
    correct: index === exercise.answer,
  }));
  const split = (lesson.number + offset) % choices.length;
  return {
    prompt: exercise.prompt,
    sentence: `${exercise.sentenceBefore ?? ''}＿＿${exercise.sentenceAfter ?? ''}`,
    choices: [...choices.slice(split), ...choices.slice(0, split)],
    lessonTitle: lesson.title, slug: lesson.slug,
  };
}

export function placementStages() {
  return hskTrackIds.map(trackId => {
    const lessons = courseTracks[trackId].lessons;
    const items = [lessons[0], lessons[Math.floor(lessons.length / 2)], lessons[lessons.length - 1]]
      .map(lesson => grammarPractice(lesson));
    if (items.some(item => !item)) throw new Error(`Missing placement exercise for ${trackId}`);
    return { trackId, items: items.filter(item => item !== null) };
  });
}
