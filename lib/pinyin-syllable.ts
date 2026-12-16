import type { MandarinTone } from "./pinyin-typing";

// Hanyu Pinyin spelling, not an IPA transcription or a dictionary lookup.
// The written forms are grouped by initial. Keep rare interjections separate
// so a consonant fragment cannot silently become a displayable syllable.
const finalsByInitial = Object.fromEntries(Object.entries({
  "": "a ai an ang ao e ê ei en eng er o ou",
  b: "a ai an ang ao ei en eng i ian iao ie in ing o u",
  p: "a ai an ang ao ei en eng i ian iao ie in ing o ou u",
  m: "a ai an ang ao e ei en eng i ian iao ie in ing iu o ou u",
  f: "a an ang ei en eng o ou u",
  d: "a ai an ang ao e ei en eng i ia ian iao ie ing iu ong ou u uan ui un uo",
  t: "a ai an ang ao e eng i ian iao ie ing ong ou u uan ui un uo",
  n: "a ai an ang ao e ei en eng i ian iang iao ie in ing iu ong ou u uan un uo ü üe",
  l: "a ai an ang ao e ei eng i ia ian iang iao ie in ing iu o ong ou u uan un uo ü üe",
  g: "a ai an ang ao e ei en eng ong ou u ua uai uan uang ui un uo",
  k: "a ai an ang ao e ei en eng ong ou u ua uai uan uang ui un uo",
  h: "a ai an ang ao e ei en eng ong ou u ua uai uan uang ui un uo",
  j: "i ia ian iang iao ie in ing iong iu u uan ue un ü üan üe ün",
  q: "i ia ian iang iao ie in ing iong iu u uan ue un ü üan üe ün",
  x: "i ia ian iang iao ie in ing iong iu u uan ue un ü üan üe ün",
  zh: "a ai an ang ao e ei en eng i ong ou u ua uai uan uang ui un uo",
  ch: "a ai an ang ao e en eng i ong ou u ua uai uan uang ui un uo",
  sh: "a ai an ang ao e ei en eng i ou u ua uai uan uang ui un uo",
  r: "an ang ao e en eng i ong ou u ua uan ui un uo",
  z: "a ai an ang ao e ei en eng i ong ou u uan ui un uo",
  c: "a ai an ang ao e en eng i ong ou u uan ui un uo",
  s: "a ai an ang ao e en eng i ong ou u uan ui un uo",
}).map(([initial, endings]) => [initial, new Set(endings.split(" "))]));

// i/u/ü without an initial are spelled with y or w, not an additional consonant.
const standalone: Readonly<Record<string, string>> = {
  yi: "i", ya: "ia", ye: "ie", yao: "iao", you: "iou", yan: "ian", yin: "in",
  yang: "iang", ying: "ing", yong: "iong", yo: "io",
  wu: "u", wa: "ua", wo: "uo", wai: "uai", wei: "uei", wan: "uan",
  wen: "uen", wang: "uang", weng: "ueng",
  yu: "ü", yue: "üe", yuan: "üan", yun: "ün",
};
const omittedUmlaut: Readonly<Record<string, string>> = { u: "ü", ue: "üe", uan: "üan", un: "ün" };
const compressed: Readonly<Record<string, string>> = { iu: "iou", ui: "uei", un: "uen" };
const toneMarks = ["", "\u0304", "\u0301", "\u030c", "\u0300"] as const;
const nasal = /^(h?)(m|ng?)$/;
const apicalI = /^(?:zh|ch|sh|r|z|c|s)i$/;

type Syllable = {
  syllable: string;
  initial: string;
  final: string;
  tone: MandarinTone;
  note?: string;
};
export const syllableToneLabel: Readonly<Record<MandarinTone,string>> = {
  1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "Neutral",
};

/** Decompose one authored reading, keeping the original spelling in the UI. */
export function breakDownPinyin(input: string): Syllable | null {
  const syllable = input.trim().normalize("NFC");
  const normalized = syllable.toLowerCase().replace(/u:|v/g, "ü").normalize("NFD");
  const numeric = /[0-5]$/.exec(normalized)?.[0];
  const letters = numeric == null ? normalized : normalized.slice(0, -1);
  const clusters = letters.match(/[a-z]\p{M}*/gu);
  if (!clusters || clusters.join("") !== letters) return null;
  let tone: MandarinTone = numeric && numeric !== "0" ? Number(numeric) as MandarinTone : 5;
  let marked = -1;
  const base = clusters.map((letter, index) => letter.replace(/[\u0300\u0301\u0304\u030c]/g, mark => {
    if (marked !== -1 || numeric != null) { marked = -2; return ""; }
    marked = index;
    tone = toneMarks.indexOf(mark as typeof toneMarks[number]) as MandarinTone;
    return "";
  })).join("").normalize("NFC");
  if (marked === -2) return null;
  const syllabic = nasal.exec(base);
  // Tone goes on a/e, the o in ou, otherwise the last vowel. Syllabic
  // interjections put it on m or n (not the g in ng).
  if (marked >= 0) {
    const target = syllabic ? syllabic[1].length
      : base.includes("a") ? base.indexOf("a")
      : base.search(/[eê]/) >= 0 ? base.search(/[eê]/)
      : base.includes("ou") ? base.indexOf("ou")
      : base.search(/[aiouü](?!.*[aiouü])/u);
    if (marked !== target) return null;
  }
  if (syllabic) return { syllable, initial: syllabic[1], final: syllabic[2], tone,
    note: syllabic[2] + " carries the syllable without a vowel." };

  const hasR = base !== "er" && base.endsWith("r");
  const plain = hasR ? base.slice(0,-1) : base;
  let initial = "";
  let final = Object.hasOwn(standalone, plain) ? standalone[plain] : "";
  let note: string | undefined;
  if (final) {
    note = final + " is written " + plain + " when there’s no initial.";
  } else {
    initial = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcs])/.exec(plain)?.[0] ?? "";
    const written = plain.slice(initial.length);
    if (!finalsByInitial[initial]?.has(written)) return null;
    final = written;
    if (/^[jqx]$/.test(initial) && Object.hasOwn(omittedUmlaut, written)) {
      final = omittedUmlaut[written];
      note = "The dots on ü are left off after " + initial + ".";
    } else if (Object.hasOwn(compressed, written)) {
      final = compressed[written];
      note = final + " is written " + written + " after an initial.";
    } else if (apicalI.test(plain)) {
      note = "The written i here sounds different from the i in nǐ.";
    }
  }
  if (hasR) {
    final += "+r";
    note = (note ? note + " " : "") + "The -r ending joins the same syllable.";
  }
  return {syllable, initial, final, tone, ...(note ? {note} : {})};
}

/** Respect the context's own readings. Don't split a word or guess an alternative. */
export function syllableReadings(input: string): Syllable[] {
  const exact = new Map<string, Syllable>();
  for (const alternate of input.split(/[/／]/)) {
    const reading = breakDownPinyin(alternate);
    if (reading) {
      const id = reading.initial + ":" + reading.final + ":" + reading.tone;
      if (!exact.has(id)) exact.set(id, reading);
    }
  }
  return [...exact.values()];
}
