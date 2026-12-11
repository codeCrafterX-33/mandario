// Two consistent answers decide a level. A split pair gets one deciding question.
export function placementDecision(answers: boolean[]) {
  if (answers.filter(Boolean).length >= 2) return 'advance';
  if (answers.filter(answer => !answer).length >= 2) return 'start-here';
  return 'ask';
}
