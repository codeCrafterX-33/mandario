import { vocabularyPlaybackUrl } from "./r2-vocabulary";
import { characterRecording } from "./character-audio";

// These are whole-word Mandarin readings, not a script converter. Restrict a
// word drill to its exact spelling and syllable, even if a character is familiar.
// The recording subset below keeps the full course manifests out of both apps.
type Example = readonly [simplified: string, traditional: string, pinyin: string, meaning: string];
type Entry = readonly [reading: string, traditional: string, strokes: number, words: readonly Example[]];
const pairs: Readonly<Record<string, Entry>> = {
  国: ["guó", "國", 11, [["中国", "中國", "Zhōngguó", "China"]]],
  们: ["men", "們", 10, [["我们", "我們", "wǒmen", "we, us"]]],
  里: ["lǐ", "裡", 12, [["里边", "裡邊", "lǐbian", "inside"], ["医院里", "醫院裡", "yīyuàn lǐ", "inside the hospital"]]],
  书: ["shū", "書", 10, [["书店", "書店", "shūdiàn", "bookstore"], ["一本书", "一本書", "yì běn shū", "a book"]]],
  买: ["mǎi", "買", 12, [["买苹果", "買蘋果", "mǎi píngguǒ", "buy apples"]]],
  会: ["huì", "會", 13, [["开会", "開會", "kāi huì", "have a meeting"]]],
  说: ["shuō", "說", 14, [["说话", "說話", "shuōhuà", "speak"], ["说汉语", "說漢語", "shuō Hànyǔ", "speak Chinese"]]],
  写: ["xiě", "寫", 15, [["写字", "寫字", "xiě zì", "write characters"]]],
  电: ["diàn", "電", 13, [["电脑", "電腦", "diànnǎo", "computer"], ["打电话", "打電話", "dǎ diànhuà", "make a phone call"]]],
  气: ["qì", "氣", 10, [["天气", "天氣", "tiānqì", "weather"]]],
  车: ["chē", "車", 7, [["出租车", "出租車", "chūzūchē", "taxi"], ["火车站", "火車站", "huǒchēzhàn", "train station"], ["开车", "開車", "kāi chē", "drive a car"]]],
  开: ["kāi", "開", 12, [["开车", "開車", "kāi chē", "drive a car"]]],
  见: ["jiàn", "見", 7, [["再见", "再見", "zàijiàn", "goodbye"]]],
  问: ["wèn", "問", 11, [["请问", "請問", "qǐngwèn", "may I ask"]]],
  没: ["méi", "沒", 7, [["没有", "沒有", "méiyǒu", "not have"]]],
  学: ["xué", "學", 16, [["学生", "學生", "xuésheng", "student"], ["学习", "學習", "xuéxí", "study"], ["大学", "大學", "dàxué", "university"]]],
};
const readings: readonly (readonly [string, Example])[] = [
  ["dà", ["大学", "大學", "dàxué", "university"]],
  ["dài", ["大夫", "大夫", "dàifu", "doctor"]],
  ["dà", ["大学生", "大學生", "dàxuéshēng", "university student"]],
];

// Pinned to the female:<exact word> course clips. Do not fall back to
// isolated-character speech: an unrecorded word still has its authored pinyin.
const recordings: Readonly<Partial<Record<string, string>>> = {
  "打电话": "/api/audio/vocabulary?key=course%2Fhsk-1%2F4c8ce4189c6a7a08d669bf896124d3d130728b825155335a642f74c1946161e5.mp3",
  "开车": "/api/audio/vocabulary?key=course%2Fhsk-1%2F9ea81fe34c80c13c6e35afeeaac758dc84627ec7c2096a3f32871c22c0157bd5.mp3",
  "说话": "/api/audio/vocabulary?key=course%2Fhsk-2%2F36416a788b2e004b04e5a2e9d085cb027b362bb6fa2151c9e49cd2979ba8dfb5.mp3",
  "里边": "/api/audio/vocabulary?key=course%2Felementary-1%2F168c70ca41011220cc6a567ea58c4ab86e6a0b6024331fda5c3de3e70b0301ef.mp3",
  "书店": "/api/audio/vocabulary?key=course%2Felementary-1%2F0a9a77b97f9e438b1aae34d78ca62fb574fe157144fa943603d53c5744912658.mp3",
  "开会": "/api/audio/vocabulary?key=course%2Felementary-1%2Fc6a81e21ac776a865f27377252c4ef2ca265e8a9d65604d188ed65df5f6ae85b.mp3",
  "大学生": "/api/audio/vocabulary?key=course%2Felementary-1%2Fc655e3d2d309102bb9f70286983430ea887d1ddfd99c2accd00f48bd5ace5d59.mp3",
};

function context([simplified, traditional, pinyin, meaning]: Example) {
  const fallback = recordings[simplified];
  return {
    simplified, traditional, pinyin, meaning,
    audio: characterRecording(simplified, pinyin) ?? (fallback ? vocabularyPlaybackUrl(fallback) : undefined),
  };
}

function form(hanzi: string, strokeCount: number, traditional: boolean) {
  return {
    hanzi, strokeCount, label: traditional ? "Traditional" : "Simplified",
    strokeDataUrl: "/character-lab/" + (traditional ? "traditional/" : "strokes/") + hanzi.codePointAt(0)!.toString(16) + ".json",
  };
}

export type ComparisonProps = {
  character: { hanzi: string; pinyin: string; strokeCount: number };
  word?: string;
};

export function getScriptComparison({hanzi, pinyin, strokeCount}: ComparisonProps["character"], word?: string) {
  const reading = pinyin.trim().normalize("NFC").toLowerCase();
  if (hanzi === "大") {
    const focus = readings.find(([sound, [source]]) => sound === reading && (!word || word === hanzi || word === source));
    if (!focus) return null;
    return {
      label: "Compare readings", forms: [],
      examples: [focus, ...readings.filter(row => row !== focus)].map(([, example]) => context(example)),
      note: "Read 大 as dà in 大学 and dài in 大夫 (doctor).",
    };
  }
  const pair = Object.hasOwn(pairs, hanzi) && pairs[hanzi];
  if (!pair || pair[0] !== reading || !Number.isInteger(strokeCount) || strokeCount < 1) return null;
  const [, traditional, count, words] = pair;
  const examples = words.filter(([source]) => !word || word === hanzi || word === source).map(context);
  if (!examples.length) return null;
  return {
    label: "Compare forms", forms: [form(hanzi, strokeCount, false), form(traditional, count, true)], examples,
    note: hanzi === "里" ? "For “inside”, 里 can be written 裡 or 裏. In 公里 (kilometre), it stays 里." : null,
  };
}

export type ScriptComparison = NonNullable<ReturnType<typeof getScriptComparison>>;
export type ScriptForm = ReturnType<typeof form>;

type Guide = {strokes: string[]; medians: [number, number][][]};

/** Both players must reject missing paths and malformed or wrong-length guides. */
export function checkComparisonGuide(input: unknown, count: number): Guide {
  const data = input as Partial<Guide> | null;
  if (!data || !Array.isArray(data.strokes) || data.strokes.length !== count ||
      !data.strokes.every(path => typeof path === "string" && path.trim()) ||
      !Array.isArray(data.medians) || data.medians.length !== count ||
      !data.medians.every(points => Array.isArray(points) && points.length > 1 &&
        points.every(point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)))) {
    throw new Error("Incomplete stroke guide.");
  }
  return data as Guide;
}
