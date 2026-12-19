"use client";

import { useCallback, useState } from "react";
import { AudioPromptPlayer } from "@/components/exam/AudioPromptPlayer";
import { RubyText } from "@/components/learn/steps/shared";

import type { chapterAudio } from "@/lib/mini-course-catalog";
import { pitchPaths } from "@/lib/mini-course-pitch";
import { miniCourseExampleAt } from "@/lib/chinese-number-audio-cues";

export function ChapterExamples({ chapterId, examples, audio, tones }: {
  audio: ReturnType<typeof chapterAudio>;
  tones: boolean;
  chapterId: string;
  examples: string[][];
}) {
  const [current, setCurrent] = useState(-1);
  const updateCurrent = useCallback((seconds: number | null) => {
    setCurrent(miniCourseExampleAt(chapterId, examples.length, seconds));
  }, [chapterId, examples.length]);

  return (
    <>
      <h3 className="mt-6 font-serif text-2xl text-ink">Read and listen</h3>
      <p className="mt-1 text-sm">{audio.entries.some(Boolean) ? "Select an example with a speaker to hear it on its own." : "Recordings are coming soon. For now, use the written prompts in Practice."}</p>
      <dl className={`mini-course-examples mt-3 grid grid-cols-2 gap-x-5 gap-y-3 ${tones && examples.length === 4 ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}>
        {examples.map(([meaning, hanzi, pinyin], index) => (
          <div key={hanzi} data-phrase={hanzi.length > 2 || undefined} aria-current={current === index ? "true" : undefined}
            className="rounded-t-lg border-b border-ink/15 p-2 aria-[current=true]:border-vermilion-500 aria-[current=true]:bg-vermilion-100">
            <dt data-english-gloss className="text-sm">{meaning}</dt>
            <dd>
              {tones && <span className="mt-2 flex gap-1" aria-hidden="true">
                {pitchPaths(pinyin).map(({ path, color }, i) => (
                  <svg key={i} width="44" height="24" viewBox="0 0 44 24" fill="none" stroke={color} strokeLinecap="round">
                    <path d="M2 4H42 M2 12H42 M2 20H42" opacity=".16" />
                    <path d={path} strokeWidth="3" />
                  </svg>
                ))}
              </span>}
              {audio.entries[index] ? <AudioPromptPlayer recordingOnly
                audioUrl={audio.entries[index]}
                speechText={hanzi}
                label={`Hear ${hanzi}`}
                compactContent={<span lang="zh-Hans" className="text-xl font-medium"><RubyText text={hanzi} pinyin={pinyin} /></span>}
                playbackGroup="mini-course"
                preload="none"
              /> : <span lang="zh-Hans" className="inline-flex min-h-11 items-center text-xl font-medium"><RubyText text={hanzi} pinyin={pinyin} /></span>}
              {!audio.entries[index] && audio.entries.some(Boolean) && <span className="block text-xs text-ink/70">Audio coming soon</span>}
            </dd>
          </div>
        ))}
      </dl>
      {audio.sequence && <AudioPromptPlayer recordingOnly
        audioUrl={audio.sequence}
        speechText={examples.map(([, hanzi]) => hanzi).join("。")}
        label="Hear the examples"
        playbackGroup="mini-course"
        preload="none"
        onRecordingTime={updateCurrent}
      />}
    </>
  );
}
