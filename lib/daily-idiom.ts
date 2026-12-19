import chapters from "../content/course/mini-courses/chinese-idioms.json";

const literalMeanings: Record<string, string> = {
  "idiom-snake": "Draw a snake and give it feet.",
  "idiom-rabbit": "Watch a stump while waiting for a rabbit.",
  "idiom-frog": "A frog at the bottom of a well.",
  "idiom-sheep": "Mend the pen after losing a sheep.",
};

export function dailyIdiom(date: Date) {
  const day = Math.floor(date.getTime() / 86_400_000);
  const index = ((day % chapters.length) + chapters.length) % chapters.length;
  const chapter = chapters[index];
  const [meaning, hanzi, pinyin] = chapter.examples[0];
  return { chapterId: chapter.id, hanzi, pinyin, meaning, literal: literalMeanings[chapter.id] };
}
