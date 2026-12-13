export type LessonResume = { activity?: string; stamps: string[] };

export function readLessonResume(raw: string | null, steps: string[]): LessonResume {
  if (!raw) return { stamps: [] };
  try {
    const value = JSON.parse(raw);
    return {
      activity: steps.includes(value?.activity) ? value.activity : undefined,
      stamps: steps.filter((id) => Array.isArray(value?.stamps) && value.stamps.includes(id)),
    };
  } catch {
    return { stamps: [] };
  }
}

export function resumeActivity(steps: string[], stamps: string[], requested?: string, previous?: string) {
  return steps.find((id) => id === requested) ?? steps.find((id) => id === previous)
    ?? steps.find((id) => !stamps.includes(id)) ?? steps[0];
}

// Home suggests the first missing activity. Let the lesson restore the device's
// last position first. Explicit exercise links elsewhere still take priority.
export function homeStudyPath(href: string | undefined) {
  const lesson = href?.match(/^(\/learn\/[a-z0-9_-]+)\?activity=[^&#]+$/i);
  return lesson ? lesson[1] + "?from=home" : href;
}
