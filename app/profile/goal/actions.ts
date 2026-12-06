'use server';

import { revalidatePath } from 'next/cache';
import { syncCurrentClerkUser } from '@/lib/clerk-user-sync';
import { parseLearningGoal } from '@/lib/learning-goal';
import { prismadb } from '@/lib/prismadb';

export async function saveLearningGoal(
  _previous: { message: string; ok: boolean }, form: FormData,
): Promise<{ message: string; ok: boolean }> {
  const userId = await syncCurrentClerkUser();
  if (!userId) return { message: 'Sign in to save your goal.', ok: false };
  let goal;
  try {
    goal = parseLearningGoal(form.get('trackId'), form.get('targetDate'));
  } catch (error) {
    return { message: error instanceof Error ? error.message : 'Check your goal.', ok: false };
  }
  try {
    await prismadb.learningGoal.upsert({
      where: { userId }, create: { userId, ...goal }, update: goal,
    });
  } catch {
    return { message: 'Your goal could not be saved. Please try again.', ok: false };
  }
  revalidatePath('/profile');
  revalidatePath('/profile/progress');
  return { message: 'Your learning goal is saved.', ok: true };
}
