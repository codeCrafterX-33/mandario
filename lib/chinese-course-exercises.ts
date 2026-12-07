import type { LessonQuestion, LessonExerciseItem, LessonPattern, LessonBuilderItem } from "./chinese-course-types";

export function gradeLessonAnswer(question: LessonQuestion, answer: number): boolean {
  return Number.isInteger(answer) && answer === question.answer;
}

export function gradeExerciseAnswer(
  exercise: LessonExerciseItem,
  answer: number,
): boolean {
  return Number.isInteger(answer) && answer === exercise.answer;
}

export function renderPatternSentence(
  pattern: LessonPattern,
  selections: Record<string, number>,
): { chinese: string; pinyin: string; english: string } {
  let chinese = pattern.zhTemplate;
  let pinyin = pattern.pinyinTemplate;
  let english = pattern.enTemplate;

  for (const slot of pattern.slots) {
    const rawIndex = selections[slot.id] ?? 0;
    const index =
      Number.isInteger(rawIndex) && rawIndex >= 0 && rawIndex < slot.options.length
        ? rawIndex
        : 0;
    const option = slot.options[index];
    const token = `{${slot.id}}`;
    chinese = chinese.replaceAll(token, option.zh);
    pinyin = pinyin.replaceAll(token, option.pinyin);
    english = english.replaceAll(token, option.en);
  }

  return {
    chinese: chinese.trim(),
    pinyin: pinyin.replace(/\s+([.?])/g, '$1').trim(),
    english: english.replace(/\s+/g, ' ').replace(/\s+([.?])/g, '$1').trim(),
  };
}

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
