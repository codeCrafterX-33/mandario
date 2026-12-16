import hskRows from '../content/character-lab/hsk-2012.json' with { type: 'json' };
import type { CharacterLabCardExample } from './character-lab-card-examples';
import type { CharacterLabLevel } from './character-lab-levels';
export type { CharacterLabLevel } from './character-lab-levels';

/** Learning metadata only: each outline file is loaded on demand, never in the catalogue bundle. */
export type CharacterLabLesson = {
  readonly level: CharacterLabLevel;
  readonly number: number;
  readonly slug: string;
  readonly title: string;
};
export type CharacterLessonSense = {
  readonly pinyin: string;
  readonly meaning: string;
  readonly cardExample: CharacterLabCardExample | null;
};
export type CharacterLabEntry = {
  readonly lessonSenses?: Readonly<Record<string,CharacterLessonSense>>;
  readonly id: string;
  readonly syllabusLevel?: CharacterLabLevel;
  readonly hanzi: string;
  readonly pinyin: string;
  readonly meaning: string;
  /** Earliest taught level; progress and outlines belong to the glyph, not the course. */
  readonly level: CharacterLabLevel;
  readonly levels: readonly CharacterLabLevel[];
  readonly lessons: readonly CharacterLabLesson[];
  readonly lessonSlugs: readonly string[];
  readonly radical?: string;
  readonly vocabularyExample?: CharacterLabCardExample;
  readonly strokeCount: number;
  readonly strokeDataUrl: string;
};

// Ship the small summaries rather than the full lesson and audio datasets.
const hsk1Lessons = {
  1: { level: 1, number: 1, slug: "hsk1-first-connections", title: "First connections" },
  2: { level: 1, number: 2, slug: "hsk1-people-and-places", title: "People, places & belonging" },
  3: { level: 1, number: 3, slug: "hsk1-cafe-and-numbers", title: "Café orders & daily numbers" },
  4: { level: 1, number: 4, slug: "hsk1-dates-and-time", title: "Clock times & meetup days" },
  5: { level: 1, number: 5, slug: "hsk1-family-and-age", title: "Family & ages" },
  6: { level: 1, number: 6, slug: "hsk1-around-the-neighborhood", title: "Around the neighborhood" },
  7: { level: 1, number: 7, slug: "hsk1-shopping-and-fruit", title: "Market & fruit shopping" },
  8: { level: 1, number: 8, slug: "hsk1-skills-and-languages", title: "Languages & everyday skills" },
  9: { level: 1, number: 9, slug: "hsk1-daily-routine", title: "Right now & daily routines" },
  10: { level: 1, number: 10, slug: "hsk1-weather-and-seasons", title: "Weather & comfort" },
  11: { level: 1, number: 11, slug: "hsk1-getting-around", title: "Getting across town" },
  12: { level: 1, number: 12, slug: "hsk1-completed-days", title: "Completed actions & calls" },
} as const satisfies Record<number, CharacterLabLesson>;
const hsk2Lessons = {
  1: { level: 2, number: 1, slug: "hsk2-routines-and-rest", title: "A day with room to breathe" },
  2: { level: 2, number: 2, slug: "hsk2-hobbies-together", title: "Find your shared rhythm" },
  3: { level: 2, number: 3, slug: "hsk2-people-in-our-lives", title: "People in our lives" },
  4: { level: 2, number: 4, slug: "hsk2-ready-for-class", title: "A plan for the next class" },
  5: { level: 2, number: 5, slug: "hsk2-across-town", title: "Find the way together" },
  6: { level: 2, number: 6, slug: "hsk2-a-weekend-away", title: "A weekend away" },
  7: { level: 2, number: 7, slug: "hsk2-choosing-at-the-market", title: "Choose what suits you" },
  8: { level: 2, number: 8, slug: "hsk2-a-table-for-friends", title: "A table for friends" },
  9: { level: 2, number: 9, slug: "hsk2-feeling-better", title: "Look after yourself" },
  10: { level: 2, number: 10, slug: "hsk2-changing-skies", title: "When plans change" },
  11: { level: 2, number: 11, slug: "hsk2-gifts-and-messages", title: "Gifts & small surprises" },
  12: { level: 2, number: 12, slug: "hsk2-tell-your-story", title: "Tell your own story" },
} as const satisfies Record<keyof typeof hsk1Lessons, CharacterLabLesson>;

type LessonNumber = keyof typeof hsk1Lessons;
type LessonReferences = readonly [firstTaught: LessonNumber, ...otherUses: LessonNumber[]];
type CharacterRow = readonly [hanzi: string, pinyin: string, meaning: string, strokes: number, lessons: LessonReferences];

// Authored target order within each course. References start with the first teaching
// lesson, then list other lessons that include this glyph in their targets or vocabulary.
const hsk1Rows = [
  ["人", "rén", "person", 2, [1, 2]],
  ["你", "nǐ", "you", 7, [1]],
  ["好", "hǎo", "good, well", 6, [1]],
  ["我", "wǒ", "I, me", 7, [1, 2]],
  ["不", "bù", "not, no", 4, [2, 1]],
  ["口", "kǒu", "mouth", 3, [2, 5]],
  ["国", "guó", "country, nation", 8, [2]],
  ["们", "men", "plural marker (people)", 5, [2]],
  ["十", "shí", "ten", 2, [3]],
  ["四", "sì", "four", 5, [3]],
  ["水", "shuǐ", "water", 4, [3, 7]],
  ["茶", "chá", "tea", 9, [3]],
  ["年", "nián", "year", 6, [4]],
  ["月", "yuè", "month, moon", 4, [4]],
  ["六", "liù", "six", 4, [4]],
  ["去", "qù", "to go", 5, [4]],
  ["家", "jiā", "home, family", 10, [5]],
  ["有", "yǒu", "to have", 6, [5]],
  ["大", "dà", "big, old", 3, [5]],
  ["小", "xiǎo", "small", 3, [5, 2, 11]],
  ["上", "shàng", "on, up", 3, [6, 9]],
  ["下", "xià", "under, down", 3, [6, 9, 10]],
  ["里", "lǐ", "inside", 7, [6]],
  ["书", "shū", "book", 4, [6]],
  ["买", "mǎi", "to buy", 6, [7]],
  ["果", "guǒ", "fruit", 8, [7]],
  ["太", "tài", "too, extremely", 4, [7]],
  ["了", "le", "particle", 2, [7]],
  ["会", "huì", "can (skill)", 6, [8]],
  ["说", "shuō", "to speak", 9, [8]],
  ["写", "xiě", "to write", 5, [8]],
  ["看", "kàn", "to look, read, watch", 9, [8, 12]],
  ["午", "wǔ", "noon", 4, [9]],
  ["回", "huí", "to return", 6, [9, 12]],
  ["住", "zhù", "to live, reside", 7, [9]],
  ["电", "diàn", "electricity", 5, [9, 6, 8]],
  ["天", "tiān", "sky, day", 4, [10, 3, 4]],
  ["气", "qì", "air, breath", 4, [10, 1]],
  ["雨", "yǔ", "rain", 8, [10]],
  ["冷", "lěng", "cold", 7, [10]],
  ["车", "chē", "car, vehicle", 4, [11]],
  ["开", "kāi", "to open, drive", 4, [11]],
  ["走", "zǒu", "to walk", 7, [11]],
  ["到", "dào", "to arrive", 8, [11]],
  ["见", "jiàn", "to see, meet", 4, [12, 1, 4]],
  ["问", "wèn", "to ask", 6, [12, 3]],
  ["没", "méi", "not (past / have)", 7, [12, 1, 5]],
  ["完", "wán", "to finish", 7, [12]],
] as const satisfies readonly CharacterRow[];

// A two-field row links an existing HSK 1 glyph to its HSK 2 lessons without
// repeating (or replacing) its reading, progress identity, or stroke file.
type SharedRow = readonly [hanzi: (typeof hsk1Rows)[number][0], lessons: LessonReferences];
const hsk2Rows = [
  ["早", "zǎo", "early", 6, [1]],
  ["上", [1, 2]],
  ["午", [1]],
  ["休", "xiū", "rest", 6, [1, 2]],
  ["大", [2, 3]],
  ["人", [2, 3]],
  ["女", "nǚ", "woman; female", 3, [3]],
  ["子", "zǐ", "child", 3, [3]],
  ["开", [4, 10]],
  ["习", "xí", "practise", 3, [4]],
  ["天", [4]],
  ["了", [4, 8]],
  ["从", "cóng", "from", 4, [5]],
  ["工", "gōng", "work", 3, [5]],
  ["车", [5]],
  ["右", "yòu", "right", 5, [5]],
  ["门", "mén", "door", 3, [6]],
  ["出", "chū", "go out", 5, [6]],
  ["入", "rù", "enter", 2, [6]],
  ["外", "wài", "outside", 5, [6, 8]],
  ["比", "bǐ", "compare", 4, [7]],
  ["斤", "jīn", "half-kilogram unit", 4, [7]],
  ["千", "qiān", "thousand", 3, [7]],
  ["百", "bǎi", "hundred", 6, [7]],
  ["羊", "yáng", "sheep", 6, [8]],
  ["牛", "niú", "cow", 4, [8]],
  ["再", "zài", "again", 6, [8, 4]],
  ["瓜", "guā", "melon", 5, [8]],
  ["生", "shēng", "life", 5, [9, 11]],
  ["目", "mù", "eye", 5, [9]],
  ["水", [9]],
  ["手", "shǒu", "hand", 4, [9, 11]],
  ["白", "bái", "white", 5, [10]],
  ["日", "rì", "sun; day", 4, [10, 11, 12]],
  ["衣", "yī", "clothes", 6, [10]],
  ["见", [11]],
  ["它", "tā", "it", 5, [11]],
  ["新", "xīn", "new", 13, [11]],
  ["笑", "xiào", "smile", 10, [11]],
  ["也", "yě", "also", 3, [12]],
  // Use the authored vocabulary sense for zhǐ. The animal classifier has a different reading (zhī).
  ["只", "zhǐ", "only", 5, [12]],
  ["知", "zhī", "know", 8, [12]],
  ["完", [12]],
] as const satisfies readonly (CharacterRow | SharedRow)[];

const rowsByLevel = { 1: hsk1Rows, 2: hsk2Rows } as const;
const lessonsByLevel = { 1: hsk1Lessons, 2: hsk2Lessons } as const;
const entries = new Map<string, CharacterLabEntry>();
for (const level of [1, 2] as const) {
  for (const row of rowsByLevel[level]) {
    const hanzi = row[0];
    const existing = entries.get(hanzi);
    if (row.length === 2) {
      if (!existing || existing.levels.includes(level)) throw new Error(`Invalid shared Character Lab glyph: ${hanzi}`);
      const lessons = [...existing.lessons, ...row[1].map(n => lessonsByLevel[level][n])];
      entries.set(hanzi, { ...existing, levels: [...existing.levels, level], lessons, lessonSlugs: lessons.map(l => l.slug) });
    } else {
      if (existing) throw new Error(`Duplicate Character Lab glyph: ${hanzi}`);
      const [, pinyin, meaning, strokeCount, lessonNumbers] = row;
      const lessons = lessonNumbers.map(n => lessonsByLevel[level][n]);
      entries.set(hanzi, {
        id: hanzi, hanzi, pinyin, meaning, level, levels: [level], lessons,
        lessonSlugs: lessons.map(l => l.slug), strokeCount,
        strokeDataUrl: `/character-lab/strokes/${hanzi.codePointAt(0)!.toString(16)}.json`,
      });
    }
  }
}

type SyllabusRow = [hanzi: string, level: CharacterLabLevel, pinyin: string, meaning: string, strokeCount: number, radical: string, example: [string, string, string]];
const syllabusEntries = (hskRows as SyllabusRow[]).map(([hanzi, level, pinyin, meaning, strokeCount, radical, [exampleHanzi, examplePinyin, exampleMeaning]]) => {
  const authored = entries.get(hanzi);
  return {
    id: hanzi, hanzi, level, levels: [level], pinyin, meaning, strokeCount,
    lessons: [], lessonSlugs: [],
    strokeDataUrl: `/character-lab/strokes/${hanzi.codePointAt(0)!.toString(16)}.json`,
    ...authored,
    syllabusLevel: level, radical,
    vocabularyExample: { hanzi: exampleHanzi, pinyin: examplePinyin, meaning: exampleMeaning },
  } satisfies CharacterLabEntry;
});
const syllabusById = new Map(syllabusEntries.map(entry => [entry.id, entry]));
const authoredIds = new Set(entries.keys());

export const characterLabCatalogue: readonly CharacterLabEntry[] = [
  ...[...entries.keys()].map(id => syllabusById.get(id)!),
  ...syllabusEntries.filter(entry => !authoredIds.has(entry.id)),
];

export const characterLabLevelOrder: Record<CharacterLabLevel, string[]> = {
  1: [], 2: [], 3: [], 4: [], 5: [], 6: [],
};
for (const entry of syllabusEntries) characterLabLevelOrder[entry.syllabusLevel].push(entry.id);

// Keep each course's own teaching order, even for glyphs first seen in another course.
export const characterLabCatalogueByLevel: Readonly<Record<1 | 2, readonly CharacterLabEntry[]>> = {
  1: hsk1Rows.map(([hanzi]) => syllabusById.get(hanzi)!),
  2: hsk2Rows.map(([hanzi]) => syllabusById.get(hanzi)!),
};
