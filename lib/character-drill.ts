/** The v1 contract is shared by Next and Expo. A word is identified within
 * its lesson, not by its position in a deck or by a learner's saved-word ID.
 * Never put a return URL, account, progress, or a learner's work in a handoff. */
export type DrillPrompt = { id: string; pinyin: string; meaning: string };
type Exercise = { activity: string; prompts: DrillPrompt[] };
export type LessonCharacterDrills = { set?: Exercise; words: Record<string, Exercise> };
export type DrillParams = { lesson: string; drill: string };
export type CharacterDrill = Exercise & {
  params: DrillParams;
  title: string;
  mode: "trace" | "memory";
  word?: string;
};
type Query = { lesson?: string | string[]; drill?: string | string[] };

export function drillParams(lesson: string, exercise: Exercise, word?: string): DrillParams {
  const key = word ? "word." + word : "set." + exercise.prompts.map(p => p.id).join("");
  return { lesson, drill: "v1.trace." + key };
}

export function parseDrill({lesson, drill}: Query) {
  if (typeof lesson !== "string" || lesson.length > 96 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(lesson)
    || typeof drill !== "string" || drill.length > 40) return null;
  const parts = /^v1\.(trace|memory)\.(set|word)\.(\p{Script=Han}{1,5})$/u.exec(drill);
  if (!parts || (parts[2] === "set" && new Set(parts[3]).size !== [...parts[3]].length)) return null;
  return { lesson, drill, mode: parts[1] as CharacterDrill["mode"], word: parts[2] === "word" ? parts[3] : undefined };
}

/** Rebuild on an allowlist, including when sharing a link received from someone else. */
function drillQuery({ lesson, drill }: DrillParams, mode?: CharacterDrill["mode"]) {
  const value = mode ? drill.replace(/^v1\.(trace|memory)\./, "v1." + mode + ".") : drill;
  return new URLSearchParams({ lesson, drill: value }).toString();
}

export function drillHref(params: DrillParams, mode?: CharacterDrill["mode"]) {
  return "/learn/characters?" + drillQuery(params, mode);
}

export function drillWorksheetHref(params: DrillParams, mode: CharacterDrill["mode"]) {
  return "/learn/characters/worksheet?" + drillQuery(params, mode);
}

export function resolveDrill(query: Query, lesson?: {slug: string; title: string}, drills?: LessonCharacterDrills): CharacterDrill | null {
  const link = parseDrill(query);
  if (!link || !drills || !lesson || lesson.slug !== link.lesson) return null;
  const exercise = link.word ? drills.words[link.word] : drills.set;
  if (!exercise?.prompts.length) return null;
  const canonical = drillParams(lesson.slug, exercise, link.word);
  const params = { lesson: link.lesson, drill: link.drill };
  // A republished lesson may no longer teach these glyphs. Don't quietly
  // change the order or replace the assignment with a personalised session.
  if (drillHref(canonical, link.mode) !== drillHref(params)) return null;
  return { ...exercise, params, mode: link.mode, title: lesson.title, word: link.word };
}

export function lessonReturnHref({params, activity, word}: Pick<CharacterDrill, "params" | "activity" | "word">) {
  const query = new URLSearchParams({ activity });
  if (word) query.set("word", word);
  return "/learn/" + params.lesson + "?" + query + (word ? "#word-" + encodeURIComponent(word) : "");
}
