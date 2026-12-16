import { readFileSync } from "node:fs";
import * as course from "../../lib/lesson-pattern.ts";
import * as dialogue from "../../lib/dialogue-words.ts";
import * as writing from "../../lib/lesson-writing-session.ts";
import * as pinyin from "../../lib/pinyin-typing.ts";
import * as resume from "../src/features/learn/lessonResume.ts";
import { screen } from "./study-screen-host.mjs";

globalThis.requestAnimationFrame = callback => callback();

export async function openLesson(t, track, number, kind = "pattern", options = {}) {
  const url = new URL("../../content/course/" + track + "/lessons/lesson-" + number + ".json", import.meta.url);
  const lesson = { ...JSON.parse(readFileSync(url, "utf8")), trackId: track, ...options.lesson };
  const activity = lesson.steps.find(s => s.kind === kind).id;
  const stampRequests = [];
  const storage = new Map();
  const ui = await screen(t, "learn/[slug]", async (path, { body }) => {
    if (path === "/api/mobile/courses/" + lesson.slug) return { lesson, completedSteps: [], savedWords: [], ...options.data };
    if (path === "/api/learn/progress") {
      if (body.type === "step") stampRequests.push(body.stepId);
      return { synced: true, completedSteps: [...stampRequests] };
    }
    if (path.startsWith("/api/learn/audio?")) return options.fetchAudio?.() ?? { url: "https://example.test/lesson.mp3" };
    throw new Error("Unexpected request: " + path);
  }, {
    "expo-router": { useLocalSearchParams: () => ({ slug: lesson.slug, activity }), useRouter: () => ({ push: options.navigate ?? (() => {}) }) },
    "react-native": { AppState: { addEventListener: () => ({ remove() {} }) } },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) },
    "@react-native-async-storage/async-storage": {
      getItem: async key => storage.get(key) ?? null,
      setItem: async (key, value) => { storage.set(key, value); },
    },
    "lucide-react-native": { Bookmark: () => null },
    "react-native-svg": { default: () => null, Path: () => null, __esModule: true },
    "@/features/learn/lessonResume": resume,
    "../../../../lib/lesson-pattern": course,
    "../../../../lib/dialogue-words": dialogue,
    "../../../../lib/lesson-writing-session": writing,
    "../../../../lib/pinyin-typing": pinyin,
    ...options.overrides,
  }, { "@/features/learn/LessonStepView": "../src/features/learn/LessonStepView.tsx" });
  return { ...ui, pattern: lesson.pattern, lesson, stampRequests, storage };
}
