import meanings from "./mini-course-quiz-english.json";

export function quizEnglish(text: string): string | undefined {
  const key = text.replace(/[？。！?!]+$/u, "");
  return (meanings as Record<string, string>)[key];
}
