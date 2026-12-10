import React, { type ReactNode } from "react";
import { allCourseLessons } from "@/lib/chinese-course";
import type { ChineseLesson, LessonWord } from "@/lib/chinese-course-types";
import { elementaryIllustrations, hsk1GrammarIllustrations, hsk2Illustrations, hsk3Illustrations, type LessonIllustration } from "./revision-illustrated-examples";

import { upperLevelGrammarIllustration, upperLevelPatternIllustration } from "./revision-upper-level-illustrations";

export type RevisionSection = { id: string; title: string; blocks: { id: string; content: ReactNode }[] };

const pinyinColor = "text-[#175a67]";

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

function Example({ zh, pinyin, en }: { zh: string; pinyin: string; en: string }) {
  return <div className="border-l-2 border-emerald-800/40 pl-4 leading-[var(--revision-example-leading,1.75rem)]">
    <p lang="zh-Hans" className="text-lg leading-[var(--revision-example-leading,1.75rem)] text-emerald-950">{zh}</p>
    <p lang="zh-Latn" className={`text-sm ${pinyinColor}`}>{pinyin}</p>
    <p className="mt-1">{en}</p>
  </div>;
}

const lessonIllustrations: Partial<Record<string, LessonIllustration>> = {
  "hsk1-first-connections": {
    src: "first-greeting.webp",
    alt: "Two people meeting outside a classroom smile and wave to each other.",
    captions: [
      { zh: "你好！认识你很高兴。", pinyin: "Nǐ hǎo! Rènshi nǐ hěn gāoxìng.", en: "Hello! Nice to meet you." },
    ],
  },
  "hsk1-people-and-places": {
    src: "teacher-and-student.webp",
    alt: "A teacher with an open book stands at the front of a classroom while a student listens from his desk.",
    captions: [
      { zh: "他是老师，我是学生。", pinyin: "Tā shì lǎoshī, wǒ shì xuésheng.", en: "He’s the teacher, and I’m a student." },
    ],
  },
  "hsk1-cafe-and-numbers": {
    src: "cafe-measure-words.webp",
    alt: "A cup of tea on the left and a bowl of cooked rice on the right.",
    captions: [
      { zh: "一杯茶", pinyin: "yì bēi chá", en: "a cup of tea" },
      { zh: "一碗米饭", pinyin: "yì wǎn mǐfàn", en: "a bowl of rice" },
    ],
  },
  "hsk1-dates-and-time": {
    src: "meetup-time.webp",
    alt: "A desk calendar sits beside an analog clock showing two o’clock.",
    captions: [
      { zh: "明天两点见。", pinyin: "Míngtiān liǎng diǎn jiàn.", en: "See you tomorrow at two." },
    ],
  },
  "hsk1-family-and-age": {
    src: "family-of-four.webp",
    alt: "Two parents sit together with their two children.",
    captions: [
      { zh: "我家有四口人。", pinyin: "Wǒ jiā yǒu sì kǒu rén.", en: "There are four people in my family." },
    ],
  },
  "hsk1-around-the-neighborhood": {
    src: "desk-position-words.webp",
    alt: "A red book on a wooden desk, a teal backpack under the desk, and a pencil inside the backpack.",
    captions: [
      { zh: "书在桌子上。", pinyin: "Shū zài zhuōzi shàng.", en: "The book is on the desk." },
      { zh: "书包在桌子下。", pinyin: "Shūbāo zài zhuōzi xià.", en: "The backpack is under the desk." },
      { zh: "铅笔在书包里。", pinyin: "Qiānbǐ zài shūbāo lǐ.", en: "The pencil is inside the backpack." },
    ],
  },
  "hsk1-shopping-and-fruit": {
    src: "near-and-far-apples.webp",
    alt: "A shopper points to one apple nearby. A basket of apples sits farther away.",
    captions: [
      { zh: "这个苹果", pinyin: "zhège píngguǒ", en: "this apple" },
      { zh: "那些苹果", pinyin: "nàxiē píngguǒ", en: "those apples" },
    ],
  },
  "hsk1-skills-and-languages": {
    src: "writing-characters.webp",
    alt: "A learner practices writing characters in a grid notebook.",
    captions: [
      { zh: "我会写汉字。", pinyin: "Wǒ huì xiě Hànzì.", en: "I can write Chinese characters." },
    ],
  },
  "hsk1-daily-routine": {
    src: "phone-call.webp",
    alt: "A man is talking on the phone while sitting by a window.",
    captions: [
      { zh: "他正在打电话。", pinyin: "Tā zhèngzài dǎ diànhuà.", en: "He’s on the phone right now." },
    ],
  },
  "hsk1-weather-and-seasons": {
    src: "rainy-day.webp",
    alt: "A person in a warm coat and scarf walks through the rain under an umbrella.",
    captions: [
      { zh: "今天下雨，多穿一点儿。", pinyin: "Jīntiān xiàyǔ, duō chuān yìdiǎnr.", en: "It’s raining today. Wear an extra layer." },
    ],
  },
  "hsk1-getting-around": {
    src: "taxi-to-the-station.webp",
    alt: "A yellow taxi arrives at a station with a passenger train behind it.",
    captions: [
      { zh: "我坐出租车去火车站。", pinyin: "Wǒ zuò chūzūchē qù huǒchēzhàn.", en: "I’m taking a taxi to the train station." },
    ],
  },
  "hsk1-completed-days": {
    src: "finished-work.webp",
    alt: "A learner closes his book after putting down his pen. His worksheet is complete.",
    captions: [
      { zh: "我做完了。", pinyin: "Wǒ zuò wán le.", en: "I’ve finished." },
    ],
  },
};

function RevisionIllustration({ src, alt, captions, dimensions = [960, 640] }: LessonIllustration) {
  return <figure className="mt-4">
    {/* The packaged WebP is already sized and compressed for the reader. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img
      src={`/images/mandario/${src.includes("/") ? src : `revision/${src}`}`}
      alt={alt}
      width={dimensions[0]}
      height={dimensions[1]}
      draggable={false}
      className="mx-auto block h-auto w-auto max-w-full max-h-[min(12rem,28dvh)] rounded-lg object-contain"
    />
    <figcaption className="mt-2 text-sm leading-relaxed">
      <ul className="space-y-1">
        {captions.map(({ zh, pinyin, en }) => (
          <li key={zh} className="break-inside-avoid">
            <strong lang="zh-Hans">{zh}</strong>{" "}<span lang="zh-Latn" className={pinyinColor}>{pinyin}</span> · {en}
          </li>
        ))}
      </ul>
    </figcaption>
  </figure>;
}

export function revisionSections(lesson: ChineseLesson): RevisionSection[] {
  const illustration = lessonIllustrations[lesson.slug]
    ?? elementaryIllustrations[lesson.slug]
    ?? hsk2Illustrations[lesson.slug]
    ?? hsk3Illustrations[lesson.slug]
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
  function annotate(text: string): ReactNode {
    if (!glossary) return text;
    // Match whole Han runs so a keyword inside a longer example is never split.
    return text.split(/(\p{Script=Han}+)/u).map((part, index, parts) => {
      const pinyin = index % 2 ? glossary.get(part) : undefined;
      if (!pinyin || parts[index + 1].trimStart().startsWith(`(${pinyin}`)) return part;
      return <React.Fragment key={index}>{part}<span data-revision-pinyin="" lang="zh-Latn" className={`font-normal ${pinyinColor}`}> ({pinyin})</span></React.Fragment>;
    });
  }
  const sections: RevisionSection[] = [
    { id: "goals", title: "What to remember", blocks: lesson.goals.map((goal, index) => ({ id: `goal-${index}`, content: <p className="border-l-2 border-emerald-800/40 pl-4 leading-7">{annotate(goal)}</p> })) },
    { id: "vocabulary", title: "Key vocabulary", blocks: vocabulary.map((word, index) => ({ id: `word-${index}`, content: <div className="rounded-lg border border-[#ded4bf] bg-white/40 p-[var(--revision-card-padding,1rem)]">
      <div className="flex-wrap items-baseline gap-x-3 [display:var(--revision-word-heading-display,block)]">
        <h3 lang="zh-Hans" className="text-3xl leading-[var(--revision-word-heading-leading,2.25rem)] text-emerald-950">{word.hanzi}</h3>
        <p lang="zh-Latn" className={`mt-1 text-sm ${pinyinColor}`}>{word.pinyin}</p>
      </div>
      <p className="mt-[var(--revision-word-spacing,.5rem)]">{word.meaning}</p>
      {word.example && <div className="mt-[var(--revision-example-spacing,.75rem)] border-t border-[#ded4bf] pt-[var(--revision-example-spacing,.75rem)]"><Example {...word.example} /></div>}
    </div> })) },
  ];
  if (lesson.grammar?.length) sections.push({ id: "grammar", title: "Grammar at a glance", blocks: lesson.grammar.flatMap((point, pointIndex) => {
    const firstExample = point.examples[0];
    const grammarVisual = pointIndex === 0 && firstExample
      ? upperLevelGrammarIllustration(lesson, firstExample)
      : undefined;
    const exampleVisual = grammarVisual?.captions[0] === firstExample ? grammarVisual : undefined;
    const visual = lesson.slug === "your-first-hello" && point.id === "g1-greetings"
      ? illustration
      : hsk1GrammarIllustrations[point.id] ?? (exampleVisual ? undefined : grammarVisual);
    return [
      {
        id: `grammar-${point.id}`,
        content: <div>
          <h3 className="text-lg font-bold">{annotate(point.title)}</h3>
          {point.formula && <p className="mt-2 font-semibold text-emerald-900">{annotate(point.formula)}</p>}
          <p className="mt-2 leading-7">{annotate(point.summary)}</p>
          {point.watchOut && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm leading-6 text-amber-950">Remember: {annotate(point.watchOut)}</p>}
          {visual && <RevisionIllustration {...visual} />}
        </div>,
      },
      ...point.examples.map((example, index) => {
        const illustratedExample = index === 0 ? exampleVisual : undefined;
        return {
          id: `grammar-${point.id}-example-${index}`,
          content: <div>
            <h3 className="mb-3 text-sm font-bold text-emerald-900">{point.title} · Example {index + 1}</h3>
            {illustratedExample ? <RevisionIllustration {...illustratedExample} /> : <Example {...example} />}
          </div>,
        };
      }),
    ];
  }) });
  if (lesson.phonetics) sections.push({ id: "pronunciation", title: "Pronunciation reminder", blocks: [{ id: "pronunciation-tip", content: <div><h3 className="font-bold">{lesson.phonetics.tipTitle}</h3><p className="mt-3 leading-7">{lesson.phonetics.tipBody}</p></div> }] });
  if (lesson.pattern) sections.push({
    id: "pattern",
    title: "Sentence pattern",
    blocks: [{
      id: "sentence-pattern",
      content: <div>
        <p className="font-semibold text-emerald-900">{annotate(lesson.pattern.formula)}</p>
        <p className="mt-3 leading-7">{annotate(lesson.pattern.noteBody)}</p>
        {illustration && <RevisionIllustration {...illustration} />}
      </div>,
    }],
  });
  if (lesson.phrases?.length) sections.push({ id: "phrases", title: "Useful phrases", blocks: lesson.phrases.map((phrase, index) => ({ id: `phrase-${index}`, content: <div><Example zh={phrase.chinese} pinyin={phrase.pinyin} en={phrase.english} /><p className="mt-3 text-sm leading-6 text-zinc-600">{phrase.context}</p></div> })) });
  sections.push({ id: "recap", title: "Your lesson recap", blocks: [
    { id: "recap-intro", content: <p className="leading-7">Close the book for a moment. Can you explain these ideas and use them in a sentence of your own?</p> },
    ...lesson.goals.map((goal, index) => ({ id: `recap-goal-${index}`, content: <p className="border-l-2 border-emerald-800/40 pl-4 leading-7">{annotate(goal)}</p> })),
  ] });
  return sections.filter(section => section.blocks.length);
}
