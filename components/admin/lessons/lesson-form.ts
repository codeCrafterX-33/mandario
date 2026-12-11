import { courseTrackIds, type ChineseLesson, type CourseTrackId } from "@/lib/chinese-course-types";

export const tracks = courseTrackIds;
export const trackName = (id: string) => id === "elementary-1" ? "Elementary 1" : /^hsk-[1-6]$/.test(id) ? `HSK ${id.at(-1)}` : id;
export const sections = [
  ["steps", "Activity sequence", "An ordered list of activities. Each needs a stable id, kind, eyebrow, title, and intro.", "array"],
  ["words", "Vocabulary", "Hanzi, pinyin, meaning, and a hint for each word. Optional examples and registered illustrations belong with the word.", "array"],
  ["dialogue", "Dialogue", "Speaking turns with speaker, chinese, pinyin, and english. A reading-based lesson may use Texts instead.", "array"],
  ["texts", "Reading texts", "Named scenes with a title, optional setting, and dialogue lines.", "array"],
  ["grammar", "Grammar", "Grammar notes, formulas, summaries, and worked examples.", "array"],
  ["phonetics", "Phonetics", "Sound contrasts or tones, their items, and the learner tip.", "object"],
  ["pattern", "Sentence pattern", "Template strings, selectable slots, and the pattern note.", "object"],
  ["characters", "Characters", "Character meanings, pronunciation, stroke guidance, and authored outline paths.", "array"],
  ["builders", "Sentence builders", "Token sets, expected order, alternate answers, and explanations.", "array"],
  ["exercises", "Practice exercises", "Exercise kinds, prompts, answer choices, and zero-based answer indexes.", "array"],
  ["writing", "Writing task", "Prompt, expectations, model, checklist, and optional time limits.", "object"],
  ["phrases", "Everyday phrases", "Chinese phrases, pinyin, translations, and usage context.", "array"],
  ["questions", "Challenge questions", "Question prompts, answer choices with feedback, and zero-based answer indexes.", "array"],
  ["listening", "Listening episode", "The lesson’s registered audio episode. Keep its media references intact; preview does not request audio.", "object"],
  ["listeningEpisodes", "Listening playlist", "Registered listening episodes attached to this lesson. No new media is uploaded here.", "array"],
] as const;
export type SectionKey = typeof sections[number][0];
const basics = ["trackId", "slug", "number", "unitNumber", "title", "chinese", "pinyin", "subtitle", "minutes", "color", "defaultPinyin", "goals"] as const;
const requiredArrays = new Set<SectionKey>(["steps", "words", "dialogue", "questions"]);
export const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const fieldText = (v: unknown) => typeof v === "string" || typeof v === "number" ? String(v) : "";
const pretty = (v: unknown) => v === undefined ? "" : JSON.stringify(v, null, 2);
export type LessonForm = {
  trackId: string; slug: string; number: string; unitNumber: string; title: string;
  chinese: string; pinyin: string; subtitle: string; minutes: string; color: string;
  defaultPinyin: string; goals: string; content: Record<SectionKey, string>; extra: Record<string, unknown>;
};

export function lessonToForm(lesson?: ChineseLesson | null): LessonForm {
  const v: Record<string, unknown> = lesson ? { ...lesson } : {};
  const content = Object.fromEntries(sections.map(([key]) => [key, pretty(v[key] ?? (requiredArrays.has(key) ? [] : undefined))])) as LessonForm["content"];
  const keys = new Set<string>([...basics, ...sections.map(s => s[0])]);
  return {
    trackId: fieldText(v.trackId) || "hsk-1", slug: fieldText(v.slug),
    number: fieldText(v.number), unitNumber: fieldText(v.unitNumber) || "1", title: fieldText(v.title),
    chinese: fieldText(v.chinese), pinyin: fieldText(v.pinyin), subtitle: fieldText(v.subtitle),
    minutes: fieldText(v.minutes) || "15", color: fieldText(v.color) || "jade",
    defaultPinyin: typeof v.defaultPinyin === "boolean" ? String(v.defaultPinyin) : "",
    goals: Array.isArray(v.goals) ? v.goals.map(fieldText).join("\n") : "",
    content, extra: Object.fromEntries(Object.entries(v).filter(([key]) => !keys.has(key))),
  };
}

export function formToLesson(form: LessonForm): { lesson: Record<string, unknown>; errors: string[] } {
  const errors: string[] = [];
  const result: Record<string, unknown> = { ...form.extra };
  for (const key of ["slug", "title", "chinese", "pinyin", "subtitle"] as const) result[key] = form[key].trim();
  for (const key of ["number", "unitNumber", "minutes"] as const) {
    const n = Number(form[key]);
    if (!Number.isSafeInteger(n) || n < 1) errors.push(`${key}: enter a whole number of at least 1.`);
    else result[key] = n;
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug.trim())) errors.push("slug: use lowercase letters, numbers, and single hyphens.");
  if (!form.title.trim()) errors.push("title: enter a lesson title.");
  result.trackId = form.trackId;
  result.color = form.color;
  if (form.defaultPinyin !== "") result.defaultPinyin = form.defaultPinyin === "true";
  result.goals = form.goals.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  for (const [key, label, , shape] of sections) {
    const raw = form.content[key].trim();
    if (!raw) { if (requiredArrays.has(key)) result[key] = []; continue; }
    try {
      const value: unknown = JSON.parse(raw);
      if (shape === "array" ? !Array.isArray(value) : !isObject(value)) errors.push(`${key} (${label}): expected a JSON ${shape === "array" ? "list [ … ]" : "object { … }"}.`);
      else result[key] = value;
    } catch (error) {
      errors.push(`${key} (${label}): ${error instanceof Error ? error.message : "invalid JSON"}`);
    }
  }
  return { lesson: result, errors };
}

export const sectionTemplates: Partial<Record<SectionKey, unknown>> = {
  steps: [{ id: "greeting-words", kind: "words", eyebrow: "Word practice", title: "Say hello", intro: "Read the greeting aloud." }],
  words: [{ hanzi: "你好", pinyin: "nǐ hǎo", meaning: "hello", hint: "Use this when greeting someone." }],
  dialogue: [{ speaker: "Lin", chinese: "你好！", pinyin: "Nǐ hǎo!", english: "Hello!" }],
  texts: [{ title: "Meeting a classmate", setting: "At school", lines: [{ speaker: "Lin", chinese: "你好！", pinyin: "Nǐ hǎo!", english: "Hello!" }] }],
  questions: [{ id: "greeting-check", prompt: "What does 你好 mean?", options: [{ text: "Hello", explanation: "It is a greeting." }, { text: "Goodbye", explanation: "再见 means goodbye." }], answer: 0 }],
  grammar: [{ id: "hello-note", title: "A simple greeting", summary: "Use 你好 to greet someone.", examples: [{ zh: "你好！", pinyin: "Nǐ hǎo!", en: "Hello!" }] }],
  phrases: [{ chinese: "你好！", pinyin: "Nǐ hǎo!", english: "Hello!", context: "Greeting a classmate" }],
  writing: { prompt: "Write a greeting.", expectation: "Use a complete phrase.", model: "你好！", checklist: ["Use an appropriate greeting."] },
};
export const safeTrack = (value: string | undefined): CourseTrackId => tracks.find(track => track === value) ?? "hsk-1";
