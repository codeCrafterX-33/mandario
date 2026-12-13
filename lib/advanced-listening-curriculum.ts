import hsk5Lessons from "@/content/course/hsk-5/lessons";
import hsk6Lessons from "@/content/course/hsk-6/lessons";
import hsk5Timings from "@/content/listening/advanced/hsk-5-timings.json";
import hsk6Timings from "@/content/listening/advanced/hsk-6-timings.json";
import {
  hsk5ListeningChecks,
  hsk6ListeningChecks,
  type AdvancedListeningQuestion,
} from "@/content/listening/advanced/questions";
import type { ChineseLesson } from "@/lib/chinese-course-types";
import type { ListeningEpisode } from "@/lib/listening-curriculum";

type Timing = Pick<ListeningEpisode, "starts" | "targetSeconds"> & {
  lineAudioKeys?: string[];
};

function episodesFor(
  trackId: "hsk-5" | "hsk-6",
  lessons: ChineseLesson[],
  timings: Record<string, Timing>,
  checks: Record<string, AdvancedListeningQuestion[]>,
): ListeningEpisode[] {
  return lessons.flatMap(lesson => {
    const questions = checks[lesson.slug];
    if (!questions) return [];
    const timing = timings[lesson.slug];
    if (!timing || !lesson.texts?.length) throw new Error("Missing listening material for " + lesson.slug);
    const turns = lesson.texts.flatMap(block => block.lines.map((line, index) => ({
      transcript: [line.speaker === "You" ? "Chen" : line.speaker, line.chinese, line.pinyin, line.english],
      key: (index % 2 ? "male:" : "female:") + line.chinese.trim(),
    })));
    // Legacy assemblies used course lines. A recorded dialogue has its own
    // replay cuts, which must move together with its reviewed timestamps.
    const lineAudioKeys = timing.lineAudioKeys ?? turns.map(turn => turn.key);
    if (timing.starts.length !== turns.length || lineAudioKeys.length !== turns.length) {
      throw new Error("Listening audio is out of sync for " + lesson.slug);
    }
    return [{
      ...timing,
      id: lesson.slug + "-lab",
      trackId,
      prerequisite: lesson.slug,
      title: lesson.title,
      audioKey: "dialogue:" + lesson.slug + "-lab",
      lines: turns.map(turn => turn.transcript),
      lineAudioKeys,
      questions,
    }];
  });
}

export const advancedListeningEpisodes = [
  ...episodesFor("hsk-5", hsk5Lessons, hsk5Timings, hsk5ListeningChecks),
  ...episodesFor("hsk-6", hsk6Lessons, hsk6Timings, hsk6ListeningChecks),
];
