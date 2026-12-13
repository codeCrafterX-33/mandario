import type { LessonQuestion, LessonExerciseItem, LessonBuilderItem } from "./chinese-course-types";

export function gradeLessonAnswer(question: LessonQuestion, answer: number): boolean {
  return Number.isInteger(answer) && answer === question.answer;
}

export function gradeExerciseAnswer(
  exercise: LessonExerciseItem,
  answer: number,
): boolean {
  return Number.isInteger(answer) && answer === exercise.answer;
}

export { renderPatternSentence } from "./lesson-pattern";

export function gradeSentenceBuilder(
  item: LessonBuilderItem,
  chosenIndices: number[],
): boolean {
  const candidateOrders = [item.answerOrder, ...(item.acceptedOrders ?? [])];
  for (const order of candidateOrders) {
    if (
      chosenIndices.length === order.length &&
      chosenIndices.every((value, idx) => value === order[idx])
    ) {
      return true;
    }
  }
  const chosenText = chosenIndices.map((idx) => item.tokens[idx]?.zh ?? '').join('');
  if (!chosenText) return false;
  const expectedText = item.answerOrder.map((idx) => item.tokens[idx]?.zh ?? '').join('');
  if (chosenText === expectedText) return true;
  return (item.acceptedTexts ?? []).some((alt) => chosenText === alt);
}
