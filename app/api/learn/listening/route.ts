import { assertSameOrigin } from "@/lib/request-safety";
import { NextResponse } from 'next/server';
import { syncCurrentClerkUser } from '@/lib/clerk-user-sync';
import { isClerkConfigured, isDatabaseConfigured } from '@/lib/env-flags';
import { ListeningProgressError, mergeListeningMeasurement, mergeListeningProgress, parseListeningSubmission } from '@/lib/listening-progress';
import { prismadb } from '@/lib/prismadb';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try { assertSameOrigin(request); } catch {
    return Response.json({ error: "Cross-site requests are not allowed." }, { status: 403 });
  }
  if (!isClerkConfigured() || !isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Progress saving is unavailable.' }, { status: 503 });
  }
  try {
    const userId = await syncCurrentClerkUser();
    if (!userId) return NextResponse.json({ error: 'Sign in to save listening progress.' }, { status: 401 });
    const raw = await request.text();
    if (raw.length > 64000) return NextResponse.json({ error: 'Practice update is too large.' }, { status: 413 });
    let body: unknown;
    try { body = JSON.parse(raw); } catch { body = null; }
    const submission = parseListeningSubmission(body);
    const attempt = await prismadb.$transaction(async tx => {
      // Serialize all attempts for this learner/episode as well as retries.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId + ':' + submission.episodeId}))`;
      // Serialize retries for this attempt so an early guess cannot overwrite a saved first answer.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${submission.attemptId}))`;
      const existing = await tx.listeningAttempt.findUnique({ where: { id: submission.attemptId } });
      if (existing && (existing.userId !== userId || existing.episodeId !== submission.episodeId ||
          existing.contentVersion !== submission.contentVersion)) {
        throw new ListeningProgressError('This attempt is unavailable. Reload to continue.', 409);
      }
      const merged = mergeListeningProgress(existing, submission);
      const priorAttempt = !existing && submission.measurementVersion === 1
        ? Boolean(await tx.listeningAttempt.findFirst({ where: { userId, episodeId: submission.episodeId }, select: { id: true } })) : false;
      const metrics = mergeListeningMeasurement(existing, submission, merged.correctCount, merged.nextQuestion === merged.questionCount, priorAttempt);
      const data = {
        ...merged, ...metrics,
        completedAt: existing?.completedAt ?? (merged.nextQuestion === merged.questionCount ? new Date() : null),
      };
      return existing
        ? tx.listeningAttempt.update({ where: { id: existing.id, userId }, data })
        : tx.listeningAttempt.create({ data: {
          id: submission.attemptId, userId, episodeId: submission.episodeId,
          contentVersion: submission.contentVersion, ...data,
        } });
    });
    return NextResponse.json({ saved: true, attempt: {
      id: attempt.id, firstAnswers: attempt.firstAnswers, nextQuestion: attempt.nextQuestion,
      correctCount: attempt.correctCount, questionCount: attempt.questionCount,
      completedAt: attempt.completedAt, measurementVersion: attempt.measurementVersion, independentScore: attempt.independentScore,
      listeningMeta: attempt.listeningMeta, assistanceMeta: attempt.assistanceMeta, speakingMeta: attempt.speakingMeta,
    } });
  } catch (error) {
    if (error instanceof ListeningProgressError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: 'Your listening progress could not be saved. Please try again.' }, { status: 503 });
  }
}
