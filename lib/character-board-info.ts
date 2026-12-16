import { characterRecording } from "./character-audio";

type Reading = { hanzi: string; pinyin: string };
type Context = { word?: string; prompts: readonly { id: string; pinyin: string }[] };
export type PracticeRecording = { url: string; text: string; pinyin: string; word: boolean };
const trimReading = (pinyin: string) => pinyin.trim().toLowerCase().normalize("NFC");

/** A board speaker must not substitute a different reading of a polyphone. */
export function practiceRecording({hanzi, pinyin}: Reading, context?: Context | null): PracticeRecording | undefined {
  const clip = characterRecording(hanzi, pinyin);
  if (clip) return { url: clip, text: hanzi, pinyin, word: false };

  // For a word drill only, play a labeled whole-word recording if every
  // glyph has an authored reading in place. Drills can deduplicate glyphs,
  // so never infer a missing syllable from the remaining pieces.
  if (!context?.word || !context.prompts.some(p => p.id === hanzi && trimReading(p.pinyin) === trimReading(pinyin))) return;
  const word = [...context.word];
  if (word.length < 2 || word.length !== context.prompts.length || word.some((ch,i) => context.prompts[i].id !== ch)) return;
  const reading = context.prompts.map(p => p.pinyin).join(" ");
  const url = characterRecording(context.word, reading);
  return url ? {url, text: context.word, pinyin: reading, word: true} : undefined;
}

export function verifiedRadical(radical?: string) {
  return radical && /^\p{Script=Han}$/u.test(radical) ? radical : undefined;
}
