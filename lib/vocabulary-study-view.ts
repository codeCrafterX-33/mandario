import { filterVocabularyEntries } from "./course-vocabulary-filter";

export type VocabularyStudyFilter = "all" | "due" | "saved" | "new";
type StudyScope = Parameters<typeof filterVocabularyEntries>[1];
type StudyCard = Parameters<typeof filterVocabularyEntries>[0][number] & { id: string };
type StudyState = {
  mastery: Readonly<Record<string, number>>;
  dueIds: ReadonlySet<string>;
  savedWords: ReadonlySet<string>;
};

export function isVocabularyReviewDue(nextReviewAt: Date | string | null | undefined, now: number) {
  if (!nextReviewAt) return false;
  const instant = typeof nextReviewAt === "string" ? Date.parse(nextReviewAt) : nextReviewAt.getTime();
  return instant <= now;
}

export function getVocabularyReviewSchedule(reviewAtById: Readonly<Record<string, number>>, now: number) {
  const dueIds = new Set<string>();
  let nextDueAt: number | null = null;
  for (const [id, at] of Object.entries(reviewAtById)) {
    if (!Number.isFinite(at)) continue;
    if (at <= now) dueIds.add(id);
    else if (nextDueAt === null || at < nextDueAt) nextDueAt = at;
  }
  return { dueIds, nextDueAt };
}

export function vocabularyMasteryLabel(masteryLevel: number | undefined) {
  if (masteryLevel === undefined) return "New";
  if (masteryLevel >= 5) return "Mastered";
  if (masteryLevel >= 3) return "Familiar";
  return "Learning";
}

function wordBankKey(hanzi: string) {
  return hanzi.trim().slice(0, 32);
}

function uniqueSavedWords<T extends { hanzi: string }>(items: T[]) {
  const seen = new Set<string>();
  return items.filter(item => {
    const key = wordBankKey(item.hanzi);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function selectVocabularyStudyEntries<T extends { id: string; hanzi: string }>(
  items: T[], filter: VocabularyStudyFilter, state: StudyState,
): T[] {
  switch (filter) {
    case "due": return items.filter(item => state.dueIds.has(item.id));
    case "saved": return items.filter(item => state.savedWords.has(wordBankKey(item.hanzi)));
    case "new": return items.filter(item => !Object.hasOwn(state.mastery, item.id));
    case "all": return items;
  }
}

export function selectVocabularyStudyDeck<T extends StudyCard>(
  items: T[], scope: StudyScope, filter: VocabularyStudyFilter, state: StudyState,
): T[] {
  // Progress belongs to a particular lesson card, even when another card has identical hanzi.
  // Deduplicating before looking for due IDs could drop the card whose schedule needs updating.
  if (filter === "due") return filterVocabularyEntries(selectVocabularyStudyEntries(items, filter, state), scope);
  // In the unscoped catalogue, prefer the card the learner actually studied
  // over an unattempted duplicate; scoped lesson decks stay card-specific.
  const catalogue = filterVocabularyEntries(items, scope, item => Object.hasOwn(state.mastery, item.id));
  const deck = selectVocabularyStudyEntries(catalogue, filter, state);
  // A Word Bank bookmark belongs to the word, not to every deck that contains it.
  return filter === "saved" ? uniqueSavedWords(deck) : deck;
}
