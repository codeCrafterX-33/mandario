import { parseCharacterLabLevel } from './character-lab-levels';
import { characterLabCatalogue, characterLabLevelOrder, type CharacterLabEntry, type CharacterLabLesson, type CharacterLabLevel, type CharacterLessonSense } from './character-lab-corpus';
import type { CharacterLabCardExample } from './character-lab-card-examples';
import type { ChineseLesson } from './chinese-course-types';
import type { buildPublishedCourseCatalog } from './published-course-catalog';

type Publications = Pick<ReturnType<typeof buildPublishedCourseCatalog>, 'publishedSlugs'|'lessons'>;

function levelFor(lesson: ChineseLesson): CharacterLabLevel | undefined {
  return parseCharacterLabLevel(lesson.trackId?.replace(/^hsk-/, ''));
}

// Only registered glyphs can use the graded writing pad. An explicit character
// target can add a scope; an already curated cross-reference can survive a
// lesson edit if still evidenced by one of its words. A passing mention in a
// sentence never creates a writing assignment.
export function characterLabLessonIds(lesson: ChineseLesson, published: boolean): string[] {
  const level = levelFor(lesson);
  if (!level) return [];
  if (!published && level <= 2) return characterLabCatalogue.filter(e=>e.lessonSlugs.includes(lesson.slug)).map(e=>e.id);
  const targets = new Set(lesson.characters?.map(c=>c.hanzi));
  const wordGlyphs = new Set(lesson.words.flatMap(w=>Array.from(w.hanzi)));
  return characterLabCatalogue.filter(e=>targets.has(e.hanzi) || (e.lessonSlugs.includes(lesson.slug) && wordGlyphs.has(e.hanzi))).map(e=>e.id);
}

function teachingSense(entry:CharacterLabEntry, lesson:ChineseLesson):CharacterLessonSense {
  const target=lesson.characters?.find(c=>c.hanzi===entry.hanzi);
  const word=lesson.words.find(w=>w.hanzi===entry.hanzi);
  const pinyin=target?.pinyin ?? word?.pinyin ?? entry.pinyin;
  const meaning=target?.meaning ?? word?.meaning ?? entry.meaning;
  const norm=(v:string)=>v.normalize('NFC').trim().toLowerCase();
  const reading=norm(pinyin);
  const sameReading=(example:CharacterLabCardExample) => {
    const glyphs=example.hanzi.match(/\p{Script=Han}/gu) ?? [];
    const syllables=norm(example.pinyin).match(/\p{L}+/gu) ?? [];
    return glyphs.length>1 && glyphs.length===syllables.length &&
      glyphs.some((glyph,i)=>glyph===entry.hanzi && syllables[i]===reading);
  };
  const example=word?.example;
  // A directly authored word example belongs to that word's reading. For
  // other phrases, only use aligned source pinyin; guessing at joined words
  // can pair a polyphonic glyph with the wrong example.
  let cardExample:CharacterLabCardExample|null=null;
  if (word && norm(word.pinyin)===reading && example?.zh.includes(entry.hanzi) && example.zh!==entry.hanzi) {
    cardExample={hanzi:example.zh,pinyin:example.pinyin,meaning:example.en};
  } else {
    const candidates=[
      ...lesson.words.map(w=>({hanzi:w.hanzi,pinyin:w.pinyin,meaning:w.meaning})),
      ...lesson.words.flatMap(w=>w.example?[{hanzi:w.example.zh,pinyin:w.example.pinyin,meaning:w.example.en}]:[]),
      ...[...lesson.dialogue,...(lesson.phrases??[]),...(lesson.texts??[]).flatMap(t=>t.lines)].map(l=>({hanzi:l.chinese,pinyin:l.pinyin,meaning:l.english})),
      ...(lesson.grammar??[]).flatMap(g=>g.examples.map(e=>({hanzi:e.zh,pinyin:e.pinyin,meaning:e.en}))),
    ];
    cardExample=candidates.find(sameReading) ?? null;
  }
  return {pinyin,meaning,cardExample};
}

/** Changes lesson metadata only. Even when a target is removed from a lesson,
 * its original, licensed outline and account progress ID stay in the library. */
export function projectPublishedCharacterLab(courses: readonly Publications[]): {
  catalogue: readonly CharacterLabEntry[]; levelOrder:Record<CharacterLabLevel,readonly string[]>;
} {
  const updated = new Map<string,{ref:CharacterLabLesson;ids:Set<string>;lesson:ChineseLesson}>();
  for (const course of courses) {
    for (const lesson of course.lessons) {
      const {slug} = lesson;
      const level = levelFor(lesson);
      if (!level || (level <= 2 && !course.publishedSlugs.has(slug))) continue;
      const ids = new Set(characterLabLessonIds(lesson, course.publishedSlugs.has(slug)));
      if (level > 2 && !ids.size) continue;
      updated.set(slug, { lesson, ref: { slug, level, number: lesson.number, title: lesson.title }, ids });
    }
  }
  if (!updated.size) return {catalogue:characterLabCatalogue,levelOrder:characterLabLevelOrder};

  const catalogue = characterLabCatalogue.map(entry=>{
    const lessons = entry.lessons.flatMap(ref=>{
      const change = updated.get(ref.slug);
      return !change ? [ref] : change.ids.has(entry.id) ? [change.ref] : [];
    });
    for (const [slug,change] of updated) {
      if (change.ids.has(entry.id) && !entry.lessonSlugs.includes(slug)) lessons.push(change.ref);
    }
    const lessonSenses:Record<string,CharacterLessonSense>=Object.create(null);
    for (const [slug,change] of updated) {
      if (change.ids.has(entry.id)) lessonSenses[slug]=teachingSense(entry,change.lesson);
    }
    const levels = [...new Set([...entry.levels,...lessons.map(l=>l.level)])].sort();
    return {...entry,...(Object.keys(lessonSenses).length ? {lessonSenses:{...lessonSenses}} : {}),lessons,lessonSlugs:lessons.map(l=>l.slug),levels};
  });
  return {catalogue,levelOrder:characterLabLevelOrder};
}
