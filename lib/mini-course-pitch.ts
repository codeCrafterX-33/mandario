import { detectPinyinTone, mandarinToneColors } from "./pinyin-typing";

// Illustrative contours for the authored spoken readings, independent of the voice.
export function pitchPaths(reading: string) {
  const syllables = reading.split(" ");
  return syllables.map((s, i) => {
    const tone = detectPinyinTone(s);
    const paths = {
      1: "M4 4H40",
      2: "M4 13Q18 16 40 4",
      3: i + 1 < syllables.length ? "M4 13Q17 21 40 20" : "M4 13Q18 30 40 7",
      4: "M4 4L40 20",
      5: "M20 12h3",
    };
    return { path: paths[tone], color: mandarinToneColors[tone] };
  });
}
