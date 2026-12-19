"use client";

import { chineseNumbersAudioUrl } from "@/lib/chinese-numbers-audio";

import { useCallback, useState } from "react";
import { AudioPromptPlayer } from "@/components/exam/AudioPromptPlayer";
import { RubyText } from "@/components/learn/steps/shared";

// Example start times in seconds for the bundled chapter MP3s.
// Update these boundaries when replacing a chapter recording.
const exampleStarts: Record<string, readonly number[]> = {
  digits: [0, 1.64, 3.23, 4.78, 6.5, 8.26, 9.91, 11.41, 13.18, 14.63, 16.09],
  tens: [0, 1.73, 3.21, 5.39, 7.65],
  hundreds: [0, 1.74, 4.2, 6.64, 8.86],
  thousands: [0, 2.26, 5.18, 8.4],
  everyday: [0, 2.23, 4.72, 6.46, 8.49],
};

export function ChapterExamples({ chapterId, examples }: {
  chapterId: string;
  examples: string[][];
}) {
  const [current, setCurrent] = useState(-1);
  const starts = exampleStarts[chapterId];
  const updateCurrent = useCallback((seconds: number | null) => {
    if (seconds == null || starts?.length !== examples.length) {
      setCurrent(-1);
      return;
    }
    const next = starts.findIndex((start) => start > seconds);
    setCurrent((next === -1 ? starts.length : next) - 1);
  }, [starts, examples.length]);

  return (
    <>
      <h3 className="mt-6 font-serif text-2xl text-ink">Read and listen</h3>
      <p className="mt-1 text-sm">Select a Chinese example to hear it on its own.</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-3">
        {examples.map(([meaning, hanzi, pinyin], index) => (
          <div key={hanzi} aria-current={current === index ? "true" : undefined}
            className="rounded-t-lg border-b border-ink/15 p-2 aria-[current=true]:border-vermilion-500 aria-[current=true]:bg-vermilion-100">
            <dt className="text-sm">{meaning}</dt>
            <dd>
              <AudioPromptPlayer
                audioUrl={chineseNumbersAudioUrl(`entries/${chapterId}-${String(index + 1).padStart(2, "0")}.mp3`)}
                speechText={hanzi}
                label={`Hear ${hanzi}`}
                compactContent={<span lang="zh-Hans" className="text-xl font-medium"><RubyText text={hanzi} pinyin={pinyin} /></span>}
                playbackGroup="chinese-numbers"
                preload="none"
              />
            </dd>
          </div>
        ))}
      </dl>
      <AudioPromptPlayer
        audioUrl={chineseNumbersAudioUrl(`${chapterId}-examples.mp3`)}
        speechText={examples.map(([, hanzi]) => hanzi).join("。")}
        label="Hear the examples"
        playbackGroup="chinese-numbers"
        preload="none"
        onRecordingTime={updateCurrent}
      />
    </>
  );
}
