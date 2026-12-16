import { characterLabCatalogue } from "./character-lab-corpus";
import type { DrillPrompt, LessonCharacterDrills } from "./character-drill";
import type { ChineseLesson, LessonWord } from "./chinese-course-types";
import { pinyin } from "pinyin-pro";

// Server projection: keep outlines and grading in the original glyph registry.
// The client only receives the small exercises authored for this lesson.
const registered = new Set(characterLabCatalogue.map(entry => entry.id));
const limit = 5;

function wordPrompts(word: LessonWord) {
  const ids = [...word.hanzi];
  if (!ids.length || ids.length > limit || ids.some(id => !registered.has(id))) return [];
  const reading = word.pinyin.normalize("NFC").trim();
  if (!/^[\p{Script=Latin}]+(?:[\s'’-]+[\p{Script=Latin}]+)*$/u.test(reading)) return [];
  let syllables = reading.split(/[\s'’-]+/);
  if (syllables.length !== ids.length) {
    // In joined pinyin the boundary is ambiguous (饭馆: fàn·guǎn, not fàng·uǎn).
    // Use the dictionary for boundaries only; keep the lesson's own tones.
    const joined = syllables.join("");
    const boundaries = pinyin(word.hanzi, {type: "array"});
    const base = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300\u0301\u0304\u030c]/g, "");
    if (boundaries.length !== ids.length || base(boundaries.join("")) !== base(joined)) return [];
    let offset = 0;
    syllables = boundaries.map(part => {
      const start = offset;
      offset += part.length;
      return joined.slice(start, offset);
    });
  }
  return ids.flatMap((id, i) => ids.indexOf(id) === i ? [{
    id, pinyin: syllables[i],
    meaning: ids.length === 1 ? word.meaning : word.meaning + " (character " + (i + 1) + ")",
  }] : []);
}

export function lessonCharacterDrills(lesson: ChineseLesson): LessonCharacterDrills {
  const words: LessonCharacterDrills["words"] = {};
  const wordStep = lesson.steps.find(step => step.kind === "words");
  const charStep = lesson.steps.find(step => step.kind === "characters");
  if (wordStep) {
    const seen = new Set<string>();
    for (const word of lesson.words) {
      // Two lesson entries with the same spelling could teach different readings.
      if (seen.has(word.hanzi)) { delete words[word.hanzi]; continue; }
      seen.add(word.hanzi);
      const prompts = wordPrompts(word);
      if (prompts.length) words[word.hanzi] = { activity: wordStep.id, prompts };
    }
  }
  const prompts = new Map<string, DrillPrompt>();
  if (charStep) {
    for (const {hanzi: id, pinyin, meaning} of lesson.characters ?? []) {
      if (registered.has(id) && !prompts.has(id)) prompts.set(id, {id, pinyin, meaning});
      if (prompts.size === limit) break;
    }
  }
  // Advanced lessons teach vocabulary and timed composition rather than
  // individual targets. Use complete words, never text from the timed passage.
  const step = prompts.size ? charStep : wordStep;
  if (!prompts.size) {
    for (const word of Object.values(words)) {
      const fresh = word.prompts.filter(p => !prompts.has(p.id));
      if (prompts.size + fresh.length > limit) break;
      for (const p of fresh) prompts.set(p.id, p);
    }
  }
  return {
    words,
    ...(step && prompts.size ? { set: {activity: step.id, prompts: [...prompts.values()]} } : {}),
  };
}
