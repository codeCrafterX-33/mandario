import { listeningEpisodes, listeningEpisodeHref } from './listening-curriculum';
import { listeningContentVersion } from './listening-progress';
import { prismadb } from './prismadb';
import type { CourseTrackId } from './chinese-course';

const episodes = listeningEpisodes.map(episode => ({
  episode,
  key: { episodeId: episode.id, contentVersion: listeningContentVersion(episode) },
}));

export async function loadStudyNextProgress(userId: string, tracks?: CourseTrackId[]) {
  const eligibleEpisodes = tracks ? episodes.filter(({ episode }) => tracks.includes(episode.trackId)) : episodes;
  const [lessons, attempts, dueWord] = await Promise.all([
    prismadb.courseLessonProgress.findMany({
      where: { userId },
      select: { lessonSlug: true, completedSteps: true, updatedAt: true },
      orderBy: [{ updatedAt: 'desc' }, { lessonSlug: 'asc' }],
    }),
    eligibleEpisodes.length ? prismadb.listeningAttempt.findMany({
      where: { userId, OR: eligibleEpisodes.map(({ key }) => key) },
      distinct: ['episodeId'],
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { episodeId: true, completedAt: true, firstAnswers: true, listeningMeta: true, updatedAt: true },
    }) : [],
    prismadb.vocabularyProgress.findFirst({
      where: { userId, nextReviewAt: { lte: new Date() }, vocabulary: { archivedAt:null, ...(tracks && {trackId:{in:tracks}}) } },
      orderBy: [{ updatedAt: 'desc' }, { vocabularyId: 'asc' }],
      select: { updatedAt: true, vocabulary: { select: { trackId: true } } },
    }),
  ]);

  const attempt = attempts.filter(attempt => !attempt.completedAt && (
    attempt.firstAnswers.length > 0 || (attempt.listeningMeta && typeof attempt.listeningMeta === 'object'
      && !Array.isArray(attempt.listeningMeta)
      && (attempt.listeningMeta.checkStarted === true || Number(attempt.listeningMeta.playedRatio) > 0))
  )).sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0];
  const episode = attempt && eligibleEpisodes.find(({ key }) => key.episodeId === attempt.episodeId)?.episode;
  const vocabularyTrack = tracks && dueWord?.vocabulary.trackId;

  return {
    lessons,
    listening: attempt && episode ? {
      updatedAt: attempt.updatedAt,
      title: episode.title,
      detail: `HSK ${episode.trackId.slice(-1)} · Listening Lab`,
      href: listeningEpisodeHref(episode.trackId, episode.id),
      action: 'Continue listening',
    } : null,
    vocabulary: dueWord ? {
      updatedAt: dueWord.updatedAt,
      title: 'Vocabulary due for review',
      detail: 'Refresh your recall with the words scheduled for today.',
      href: vocabularyTrack ? `/vocabulary?due=1&track=${vocabularyTrack}` : '/vocabulary?due=1',
      action: 'Review vocabulary',
    } : null,
  };
}
