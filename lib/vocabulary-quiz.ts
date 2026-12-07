export type QuizVocabItem = {
  id: string;
  hskLevel: number;
  english: string;
};

export type VocabularyQuizOptionsResult = {
  options: string[];
  canScore: boolean;
};

export type QuizAnswerSelection = {
  promptId: string;
  option: string;
};

export function resolveSelectedQuizAnswer(
  selection: QuizAnswerSelection | null,
  currentPromptId: string | null | undefined,
): string | null {
  if (!selection || !currentPromptId) return null;
  return selection.promptId === currentPromptId ? selection.option : null;
}

function hashPromptId(promptId: string): number {
  let seed = 0;
  for (let i = 0; i < promptId.length; i += 1) {
    seed = (seed * 31 + promptId.charCodeAt(i)) >>> 0;
  }
  return seed;
}

function pickDistinctDistractors(
  pool: QuizVocabItem[],
  prompt: QuizVocabItem,
  seed: number,
  seen: Set<string>,
  needed: number,
): string[] {
  if (needed <= 0) return [];

  const candidates = pool
    .filter((item) => item.id !== prompt.id && !seen.has(item.english))
    .map((item, idx) => ({
      english: item.english,
      sameLevel: item.hskLevel === prompt.hskLevel ? 0 : 1,
      score: ((seed + idx * 2654435761) >>> 0) % 100003,
    }))
    .sort((a, b) => a.sameLevel - b.sameLevel || a.score - b.score);

  const picked: string[] = [];
  for (const candidate of candidates) {
    if (seen.has(candidate.english)) continue;
    seen.add(candidate.english);
    picked.push(candidate.english);
    if (picked.length === needed) break;
  }
  return picked;
}

export function buildVocabularyQuizOptions(
  prompt: QuizVocabItem | null,
  filteredItems: QuizVocabItem[],
  allItems: QuizVocabItem[],
  round = 0,
): VocabularyQuizOptionsResult {
  if (!prompt) {
    return { options: [], canScore: false };
  }

  const seed = hashPromptId(`${prompt.id}:${round}`);
  const seen = new Set<string>([prompt.english]);

  const distractors = pickDistinctDistractors(filteredItems, prompt, seed, seen, 3);
  if (distractors.length < 3) {
    distractors.push(
      ...pickDistinctDistractors(
        allItems,
        prompt,
        seed ^ 0x9e3779b9,
        seen,
        3 - distractors.length,
      ),
    );
  }

  const options = [prompt.english, ...distractors];
  let shuffleSeed = seed;
  for (let i = options.length - 1; i > 0; i--) {
    shuffleSeed = (Math.imul(shuffleSeed, 1664525) + 1013904223) >>> 0;
    const j = shuffleSeed % (i + 1);
    [options[i], options[j]] = [options[j], options[i]];
  }
  return {
    options,
    canScore: options.length >= 2,
  };
}
