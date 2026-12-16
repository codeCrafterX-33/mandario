import {characterLabCardExamples,characterLabHsk2CardExamples} from './character-lab-card-examples';
import type {CharacterLabEntry, CharacterLabLevel, CharacterLessonSense} from './character-lab-corpus';

export type CharacterLabCard = CharacterLabEntry & CharacterLessonSense;

export function characterInLesson(entry:CharacterLabEntry, slug:string, level:CharacterLabLevel): CharacterLabCard {
  const originalExample=(level===1 ? characterLabCardExamples : level===2 ? characterLabHsk2CardExamples : undefined)?.[entry.hanzi];
  const lessons=entry.lessons.filter(ref=>ref.level===level);
  // If this level's only references are publications, the level overview should
  // teach one of those senses too, not the reading of the original other course.
  const reference=slug || (lessons.length && (lessons.every(l=>entry.lessonSenses?.[l.slug]) || !originalExample) ? lessons[0].slug : '');
  const sense=entry.lessonSenses?.[reference];
  return { ...entry, ...sense, cardExample: sense?.cardExample ?? originalExample ?? entry.vocabularyExample ?? null };
}
