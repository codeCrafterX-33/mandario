// Two consistent answers decide a level. A split pair gets one deciding question.
export const placementThreshold = 2;

export function placementDecision(answers: boolean[]) {
  if (answers.filter(Boolean).length >= placementThreshold) return 'advance';
  if (answers.filter(answer => !answer).length >= placementThreshold) return 'start-here';
  return 'ask';
}
