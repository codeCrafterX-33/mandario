import meanings from "./mini-course-quiz-english.json";

export function quizEnglish(text: string): string | undefined {
  const key = text.replace(/[？。！?!]+$/u, "");
  return (meanings as Record<string, string>)[key];
}

/** A glossary for words introduced in the explanations but not in the example grid. */
export function guideVocabulary(guide: readonly string[], examples: readonly string[][]) {
  const displayed = new Set(examples.map(([, text]) => text));
  const words = new Set(guide.flatMap(line => line.match(/\p{Script=Han}+/gu) ?? []));
  return [...words].filter(word => !displayed.has(word)).map(word => ({
    word, meaning: quizEnglish(word),
  })).filter((item): item is { word: string; meaning: string } => Boolean(item.meaning));
}
