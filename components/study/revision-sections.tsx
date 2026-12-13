import React, { type ReactNode } from "react";
import { Volume2 } from "lucide-react";
import { mandarinToneColors, splitPinyinTokens } from "@/lib/pinyin-typing";
import type { ChineseLesson } from "@/lib/chinese-course-types";
import type { LessonIllustration } from "./revision-illustrated-examples";
import type { revisionMaterials } from "./revision-materials";

export type RevisionSection = { id: string; title: string; blocks: { id: string; content: ReactNode }[] };

const pinyinColor = "text-[#175a67]";

type ReadingOptions = { speak?: (text: string) => void; imageOrigin?: string | null; toneColors?: boolean };

function Pinyin({ text, colorTones }: { text: string; colorTones?: boolean }) {
  if (!colorTones) return text;
  return splitPinyinTokens(text).map(({ text: segment, tone }, index) =>
    tone === null ? segment : <span key={index} style={{ color: mandarinToneColors[tone] }}>{segment}</span>);
}

// Retain the native row-sized tap target as well as a named keyboard button.
// A nested sentence must play only itself, never the enclosing word too.
function hear(speak: ReadingOptions["speak"], text: string) {
  if (!speak) return undefined;
  return (event: React.MouseEvent) => {
    event.stopPropagation();
    speak(text);
  };
}

function Mandarin({ text, speak, icon }: { text: string; speak?: ReadingOptions["speak"]; icon?: boolean }) {
  if (!speak) return text;
  return <button type="button" aria-label={`Hear ${text}`} className="text-left">
    {text}{icon && <Volume2 size={16} color="#1f6f5b" aria-hidden="true" className="ml-2 inline align-middle" />}
  </button>;
}

function Example({ zh, pinyin, en, speak, toneColors }: { zh: string; pinyin: string; en: string } & ReadingOptions) {
  return <div onClick={hear(speak, zh)} className="border-l-2 border-emerald-800/40 pl-4 leading-[var(--revision-example-leading,1.75rem)]">
    <p lang="zh-Hans" className="text-lg leading-[var(--revision-example-leading,1.75rem)] text-emerald-950"><Mandarin text={zh} speak={speak} icon /></p>
    <p lang="zh-Latn" className={`text-sm ${pinyinColor}`}><Pinyin text={pinyin} colorTones={toneColors} /></p>
    <p className="mt-1">{en}</p>
  </div>;
}

function RevisionIllustration({ src, alt, captions, dimensions = [960, 640], speak, imageOrigin, toneColors }: LessonIllustration & ReadingOptions) {
  const path = src.includes("/") ? src : `revision/${src}`;
  const showImage = imageOrigin === undefined || (imageOrigin && /^(?:[\w-]+\/)+[\w-]+\.webp$/i.test(path));
  return <figure className="mt-4">
    {/* The packaged WebP is already sized and compressed for the reader. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {showImage && <img
      src={`${imageOrigin ?? ""}/images/mandario/${path}`}
      alt={alt}
      width={dimensions[0]}
      height={dimensions[1]}
      draggable={false}
      className="mx-auto block h-auto w-auto max-w-full max-h-[min(12rem,28dvh)] rounded-lg object-contain"
    />}
    <figcaption className="mt-2 text-sm leading-relaxed">
      <ul className="space-y-1">
        {captions.map(({ zh, pinyin, en }) => (
          <li key={zh} onClick={hear(speak, zh)} className="break-inside-avoid">
            <strong lang="zh-Hans"><Mandarin text={zh} speak={speak} /></strong>{" "}<span lang="zh-Latn" className={pinyinColor}><Pinyin text={pinyin} colorTones={toneColors} /></span> · {en}
          </li>
        ))}
      </ul>
    </figcaption>
  </figure>;
}

// No runtime import of revision-materials: it owns the entire server-side course catalog.
export function revisionSectionsFromMaterials(
  lesson: ChineseLesson,
  { illustration, vocabulary, glossary, grammarIllustrations }: ReturnType<typeof revisionMaterials>,
  options: ReadingOptions = {},
): RevisionSection[] {
  function annotate(text: string): ReactNode {
    if (!glossary) return text;
    // Match whole Han runs so a keyword inside a longer example is never split.
    return text.split(/(\p{Script=Han}+)/u).map((part, index, parts) => {
      const pinyin = index % 2 ? glossary.get(part) : undefined;
      if (!pinyin || parts[index + 1].trimStart().startsWith(`(${pinyin}`)) return part;
      return <React.Fragment key={index}>{part}<span data-revision-pinyin="" lang="zh-Latn" className={`font-normal ${pinyinColor}`}> (<Pinyin text={pinyin} colorTones={options.toneColors} />)</span></React.Fragment>;
    });
  }
  const sections: RevisionSection[] = [
    { id: "goals", title: "What to remember", blocks: lesson.goals.map((goal, index) => ({ id: `goal-${index}`, content: <p className="border-l-2 border-emerald-800/40 pl-4 leading-7">{annotate(goal)}</p> })) },
    { id: "vocabulary", title: "Key vocabulary", blocks: vocabulary.map((word, index) => ({ id: `word-${index}`, content: <div onClick={hear(options.speak, word.hanzi)} className="rounded-lg border border-[#ded4bf] bg-white/40 p-[var(--revision-card-padding,1rem)]">
      <div className="flex-wrap items-baseline gap-x-3 [display:var(--revision-word-heading-display,block)]">
        <h3 lang="zh-Hans" className="text-3xl leading-[var(--revision-word-heading-leading,2.25rem)] text-emerald-950"><Mandarin text={word.hanzi} speak={options.speak} icon /></h3>
        <p lang="zh-Latn" className={`mt-1 text-sm ${pinyinColor}`}><Pinyin text={word.pinyin} colorTones={options.toneColors} /></p>
      </div>
      <p className="mt-[var(--revision-word-spacing,.5rem)]">{word.meaning}</p>
      {word.example && <div className="mt-[var(--revision-example-spacing,.75rem)] border-t border-[#ded4bf] pt-[var(--revision-example-spacing,.75rem)]"><Example {...word.example} {...options} /></div>}
    </div> })) },
  ];
  if (lesson.grammar?.length) sections.push({ id: "grammar", title: "Grammar at a glance", blocks: lesson.grammar.flatMap((point, pointIndex) => {
    const { detail: visual, example: exampleVisual } = grammarIllustrations[pointIndex];
    return [
      {
        id: `grammar-${point.id}`,
        content: <div>
          <h3 className="text-lg font-bold">{annotate(point.title)}</h3>
          {point.formula && <p className="mt-2 font-semibold text-emerald-900">{annotate(point.formula)}</p>}
          <p className="mt-2 leading-7">{annotate(point.summary)}</p>
          {point.watchOut && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm leading-6 text-amber-950">Remember: {annotate(point.watchOut)}</p>}
          {visual && <RevisionIllustration {...visual} {...options} />}
        </div>,
      },
      ...point.examples.map((example, index) => {
        const illustratedExample = index === 0 ? exampleVisual : undefined;
        return {
          id: `grammar-${point.id}-example-${index}`,
          content: <div>
            <h3 className="mb-3 text-sm font-bold text-emerald-900">{point.title} · Example {index + 1}</h3>
            {illustratedExample ? <RevisionIllustration {...illustratedExample} {...options} /> : <Example {...example} {...options} />}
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
        {illustration && <RevisionIllustration {...illustration} {...options} />}
      </div>,
    }],
  });
  if (lesson.phrases?.length) sections.push({ id: "phrases", title: "Useful phrases", blocks: lesson.phrases.map((phrase, index) => ({ id: `phrase-${index}`, content: <div><Example {...options} zh={phrase.chinese} pinyin={phrase.pinyin} en={phrase.english} /><p className="mt-3 text-sm leading-6 text-zinc-600">{phrase.context}</p></div> })) });
  sections.push({ id: "recap", title: "Your lesson recap", blocks: [
    { id: "recap-intro", content: <p className="leading-7">Close the book for a moment. Can you explain these ideas and use them in a sentence of your own?</p> },
    ...lesson.goals.map((goal, index) => ({ id: `recap-goal-${index}`, content: <p className="border-l-2 border-emerald-800/40 pl-4 leading-7">{annotate(goal)}</p> })),
  ] });
  return sections.filter(section => section.blocks.length);
}
