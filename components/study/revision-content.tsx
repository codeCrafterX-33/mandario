import React, { type ReactNode } from "react";
import type { ChineseLesson } from "@/lib/chinese-course-types";

export type RevisionSection = { id: string; title: string; blocks: { id: string; content: ReactNode }[] };

function Example({ zh, pinyin, en }: { zh: string; pinyin: string; en: string }) {
  return <div className="border-l-2 border-emerald-800/40 pl-4 leading-[var(--revision-example-leading,1.75rem)]">
    <p lang="zh-Hans" className="text-lg leading-[var(--revision-example-leading,1.75rem)] text-emerald-950">{zh}</p>
    <p className="text-sm text-zinc-500">{pinyin}</p>
    <p className="mt-1">{en}</p>
  </div>;
}

export function revisionSections(lesson: ChineseLesson): RevisionSection[] {
  const sections: RevisionSection[] = [
    { id: "goals", title: "What to remember", blocks: lesson.goals.map((goal, index) => ({ id: `goal-${index}`, content: <p className="border-l-2 border-emerald-800/40 pl-4 leading-7">{goal}</p> })) },
    { id: "vocabulary", title: "Key vocabulary", blocks: lesson.words.map((word, index) => ({ id: `word-${index}`, content: <div className="rounded-lg border border-[#ded4bf] bg-white/40 p-[var(--revision-card-padding,1rem)]">
      <div className="flex-wrap items-baseline gap-x-3 [display:var(--revision-word-heading-display,block)]">
        <h3 lang="zh-Hans" className="text-3xl leading-[var(--revision-word-heading-leading,2.25rem)] text-emerald-950">{word.hanzi}</h3>
        <p className="mt-1 text-sm text-emerald-900">{word.pinyin}</p>
      </div>
      <p className="mt-[var(--revision-word-spacing,.5rem)]">{word.meaning}</p>
      {word.example && <div className="mt-[var(--revision-example-spacing,.75rem)] border-t border-[#ded4bf] pt-[var(--revision-example-spacing,.75rem)]"><Example {...word.example} /></div>}
    </div> })) },
  ];
  if (lesson.grammar?.length) sections.push({ id: "grammar", title: "Grammar at a glance", blocks: lesson.grammar.flatMap(point => [
    { id: `grammar-${point.id}`, content: <div><h3 className="text-lg font-bold">{point.title}</h3>{point.formula && <p className="mt-2 font-semibold text-emerald-900">{point.formula}</p>}<p className="mt-2 leading-7">{point.summary}</p>{point.watchOut && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm leading-6 text-amber-950">Remember: {point.watchOut}</p>}</div> },
    ...point.examples.map((example, index) => ({ id: `grammar-${point.id}-example-${index}`, content: <div><h3 className="mb-3 text-sm font-bold text-emerald-900">{point.title} · Example {index + 1}</h3><Example {...example} /></div> })),
  ]) });
  if (lesson.phonetics) sections.push({ id: "pronunciation", title: "Pronunciation reminder", blocks: [{ id: "pronunciation-tip", content: <div><h3 className="font-bold">{lesson.phonetics.tipTitle}</h3><p className="mt-3 leading-7">{lesson.phonetics.tipBody}</p></div> }] });
  if (lesson.pattern) sections.push({ id: "pattern", title: "Sentence pattern", blocks: [{ id: "sentence-pattern", content: <div><p className="font-semibold text-emerald-900">{lesson.pattern.formula}</p><p className="mt-3 leading-7">{lesson.pattern.noteBody}</p></div> }] });
  if (lesson.phrases?.length) sections.push({ id: "phrases", title: "Useful phrases", blocks: lesson.phrases.map((phrase, index) => ({ id: `phrase-${index}`, content: <div><Example zh={phrase.chinese} pinyin={phrase.pinyin} en={phrase.english} /><p className="mt-3 text-sm leading-6 text-zinc-600">{phrase.context}</p></div> })) });
  sections.push({ id: "recap", title: "Your lesson recap", blocks: [
    { id: "recap-intro", content: <p className="leading-7">Close the book for a moment. Can you explain these ideas and use them in a sentence of your own?</p> },
    ...lesson.goals.map((goal, index) => ({ id: `recap-goal-${index}`, content: <p className="border-l-2 border-emerald-800/40 pl-4 leading-7">{goal}</p> })),
  ] });
  return sections.filter(section => section.blocks.length);
}
