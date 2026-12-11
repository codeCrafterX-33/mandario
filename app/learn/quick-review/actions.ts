'use server';
import { revalidatePath } from 'next/cache';
import { getLearningProgressUserId } from '@/lib/clerk-user-sync';
import { getCourseVocabularyGlosses } from '@/lib/course-vocabulary';
import { prismadb } from '@/lib/prismadb';
import { recordVocabularyProgressAtomic } from '@/lib/vocabulary-progress';

export async function saveDueWord(id: string, dueAt: string, selected: string) {
  if (typeof id !== 'string' || id.length > 200 || typeof selected !== 'string' || selected.length > 1000 ||
      typeof dueAt !== 'string' || dueAt.length > 30) return false;
  const due = new Date(dueAt);
  if (!Number.isFinite(due.getTime()) || due > new Date()) return false;
  const userId = await getLearningProgressUserId();
  if (!userId) return false;
  const progress = await prismadb.vocabularyProgress.findUnique({
    where: { userId_vocabularyId: { userId, vocabularyId: id } },
    select: { vocabulary: { select: { english: true } } },
  });
  if (!progress) return false;
  const correct = selected === (getCourseVocabularyGlosses().get(id) ?? progress.vocabulary.english);
  await prismadb.$transaction(async tx => {
    // Claim the due date once, even if a response is lost or another tab practises this word.
    const claimed = await tx.vocabularyProgress.updateMany({
      where: { userId, vocabularyId: id, nextReviewAt: due }, data: { nextReviewAt: null },
    });
    if (claimed.count) await recordVocabularyProgressAtomic(tx, { userId, vocabularyId: id, correct });
  });
  for (const path of ['/learn', '/vocabulary', '/vocabulary/progress']) revalidatePath(path);
  return true;
}
