import { allCourseLessons } from "@/lib/chinese-course";
import type { ChineseLesson, LessonWord } from "@/lib/chinese-course-types";
import { hsk1GrammarIllustrations, revisionLessonIllustration } from "./revision-illustrated-examples";

import { upperLevelGrammarIllustration, upperLevelPatternIllustration } from "./revision-upper-level-illustrations";

type VocabularyCard = Pick<LessonWord, "hanzi" | "pinyin" | "meaning" | "example">;

// List terms explicitly taught in the lesson's grammar or illustration.
// A string reuses a card from an earlier HSK 1 lesson.
const hsk1RevisionReview: Record<string, Array<string | VocabularyCard>> = {
  "hsk1-first-connections": [{ hanzi: "您好", pinyin: "nín hǎo", meaning: "hello (polite)" }],
  "hsk1-people-and-places": [{ hanzi: "不是", pinyin: "bú shì", meaning: "am not, is not, are not" }],
  "hsk1-cafe-and-numbers": [
    { hanzi: "多少钱", pinyin: "duōshao qián", meaning: "how much does it cost?" },
    { hanzi: "碗", pinyin: "wǎn", meaning: "bowl, measure word for a bowlful", example: { zh: "一碗米饭", pinyin: "yì wǎn mǐfàn", en: "a bowl of rice" } },
  ],
  "hsk1-dates-and-time": ["几", "明天"],
  "hsk1-family-and-age": ["几", "是", { hanzi: "没", pinyin: "méi", meaning: "not (before 有 to say “do not have” or “there is no”)" }],
  "hsk1-around-the-neighborhood": ["有",
    { hanzi: "书包", pinyin: "shūbāo", meaning: "schoolbag, backpack" },
    { hanzi: "铅笔", pinyin: "qiānbǐ", meaning: "pencil" },
  ],
  "hsk1-shopping-and-fruit": ["个", { hanzi: "不太", pinyin: "bú tài", meaning: "not very" }],
  "hsk1-daily-routine": [
    { hanzi: "在", pinyin: "zài", meaning: "marks an action in progress before a verb" },
    { hanzi: "呢", pinyin: "ne", meaning: "sentence-ending particle that can accompany an action in progress" },
    "去",
  ],
  "hsk1-weather-and-seasons": [
    { hanzi: "会", pinyin: "huì", meaning: "will, is likely to (used for predictions)" },
    { hanzi: "多", pinyin: "duō", meaning: "more (before a verb)" },
  ],
  "hsk1-getting-around": ["坐", "去", "点", "分", "个"],
  "hsk1-completed-days": [
    { hanzi: "了", pinyin: "le", meaning: "particle that can mark a completed action or a change" },
    { hanzi: "没有", pinyin: "méiyǒu", meaning: "did not (before a verb)" },
    { hanzi: "见", pinyin: "jiàn", meaning: "result ending used after 看 or 听 to show that you actually saw or heard something" },
    { hanzi: "做完", pinyin: "zuò wán", meaning: "to finish doing something" },
  ],
};

// Supplement the lesson glossary with recurring grammar terms and short examples.
const hsk1RevisionPinyin: Record<string, string> = {
  您好: "nín hǎo", 我叫: "wǒ jiào", 什么名字: "shénme míngzi", 你叫什么名字: "nǐ jiào shénme míngzi",
  不是: "bú shì", 你呢: "nǐ ne", 哪国人: "nǎ guó rén",
  一杯: "yì bēi", 一个: "yí ge", 多少钱: "duōshao qián", 两杯水: "liǎng bēi shuǐ",
  现在几点: "xiànzài jǐ diǎn", 两点: "liǎng diǎn", 二点: "èr diǎn", 明天: "míngtiān", 星期六: "xīngqīliù",
  没: "méi", 没有: "méiyǒu", 几: "jǐ", 几岁: "jǐ suì", 几口人: "jǐ kǒu rén", 多大: "duō dà",
  是: "shì", 有: "yǒu", 很: "hěn", 在: "zài", 在哪儿: "zài nǎr",
  上: "shàng", 下: "xià", 里: "lǐ", 前面: "qiánmian", 桌子上: "zhuōzi shàng", 学校前面: "xuéxiào qiánmian",
  椅子下: "yǐzi xià", 医院里: "yīyuàn lǐ",
  个: "gè", 不太: "bú tài", 太贵了: "tài guì le", 太漂亮了: "tài piàoliang le",
  不会: "bú huì", 说汉语: "shuō Hànyǔ", 写汉字: "xiě Hànzì", 做菜: "zuò cài", 书: "shū", 的: "de",
  去: "qù", 正: "zhèng", 呢: "ne", 今天: "jīntiān",
  会: "huì", 多: "duō", 太: "tài", 了: "le", 多喝水: "duō hē shuǐ", 多穿衣服: "duō chuān yīfu",
  坐出租车: "zuò chūzūchē", 坐飞机: "zuò fēijī", 点: "diǎn", 分: "fēn",
  火车站后面: "huǒchēzhàn hòumian", 商店旁边: "shāngdiàn pángbiān",
  看: "kàn", 听: "tīng", 见: "jiàn", 做完: "zuò wán",
};

// Server-side material selection shared by the web reader and the mobile JSON route.
export function revisionMaterials(lesson: ChineseLesson) {
  const illustration = revisionLessonIllustration(lesson.slug)
    ?? upperLevelPatternIllustration(lesson);
  const vocabulary: VocabularyCard[] = [...lesson.words];
  for (const entry of hsk1RevisionReview[lesson.slug] ?? []) {
    const hanzi = typeof entry === "string" ? entry : entry.hanzi;
    if (vocabulary.some(word => word.hanzi === hanzi)) continue;
    const word = typeof entry === "string" ? allCourseLessons
      .filter(other => other.trackId === lesson.trackId && other.number < lesson.number)
      .flatMap(other => other.words).find(word => word.hanzi === hanzi) : entry;
    if (!word) continue;
    // Prefer an example from this lesson when it demonstrates the same term.
    const example = lesson.grammar?.flatMap(point => point.examples).find(example => example.zh.includes(hanzi));
    vocabulary.push({ ...word, example: example ?? word.example });
  }
  const glossary = lesson.trackId === "hsk-1"
    ? new Map([...Object.entries(hsk1RevisionPinyin), ...vocabulary.map(({ hanzi, pinyin }) => [hanzi, pinyin] as const)])
    : null;
  const grammarIllustrations = (lesson.grammar ?? []).map((point, pointIndex) => {
    const firstExample = point.examples[0];
    const grammarVisual = pointIndex === 0 && firstExample
      ? upperLevelGrammarIllustration(lesson, firstExample)
      : undefined;
    const exampleVisual = grammarVisual?.captions[0] === firstExample ? grammarVisual : undefined;
    const visual = lesson.slug === "your-first-hello" && point.id === "g1-greetings"
      ? illustration
      : hsk1GrammarIllustrations[point.id] ?? (exampleVisual ? undefined : grammarVisual);
    return { detail: visual, example: exampleVisual };
  });
  return { illustration, vocabulary, glossary, grammarIllustrations };
}
