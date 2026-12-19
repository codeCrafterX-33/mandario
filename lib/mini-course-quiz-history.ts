export function quizHistory(steps: readonly string[]) {
  const scores = new Map<string, number>();
  for (const step of steps) {
    const match = /^quiz:([0-9a-f-]{36}):(\d{1,2})$/.exec(step);
    if (match) scores.set(match[1], Math.max(scores.get(match[1]) ?? 0, Number(match[2])));
  }
  return { attempts: scores.size, best: Math.max(0, ...scores.values()) };
}

