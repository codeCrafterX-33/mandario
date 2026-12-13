import { Suspense, use } from 'react';
import Link from 'next/link';
import { WebScreenSkeleton } from '@/components/ui/WebScreenSkeleton';
import { notFound } from 'next/navigation';
import { getLearningProgressUserId } from '@/lib/clerk-user-sync';
import { listeningEpisodes, listeningEpisodeHref, type ListeningEpisode } from '@/lib/listening-curriculum';
import { listeningMedia, listeningVocabulary } from '@/lib/listening-media';
import { listeningContentVersion } from '@/lib/listening-progress';
import { prismadb } from '@/lib/prismadb';
import { getPublishedCourseCatalog } from '@/lib/published-course-reader';
import type { ListeningMeta, AssistanceMeta, SpeakingMeta } from '@/lib/listening-measurement';
import { ListeningPractice } from './practice';
import { EpisodeNav } from './episode-nav';
import { ListeningLayout } from './layout-toggle';
import { LaoshiToastViewport } from '@/components/mascot/LaoshiToast';
import { listeningHeaderImage, listeningHeaderPosition } from './header-art';
import './listening.css';

export const metadata = { title: 'HSK Listening Lab' };

export default async function ListeningPage({ searchParams }: {
  searchParams: Promise<{ episode?: string; track?: string }>;
}) {
  const query = await searchParams;
  const availableTracks = Array.from(new Set(listeningEpisodes.map((episode) => episode.trackId)));
  const trackId = availableTracks.find(track => track === query.track) ?? 'hsk-1';
  const episodes = listeningEpisodes.filter(episode => episode.trackId === trackId);
  const episode = episodes[Number(query.episode ?? 1) - 1] ?? episodes[0];
  if (!episode) notFound();
  const catalog = await getPublishedCourseCatalog();
  const levelLabel = 'HSK ' + trackId.slice(-1);
  const lesson = episode.prerequisite ? catalog.findLesson(episode.prerequisite) : undefined;
  const headerImage = listeningHeaderImage(episode, lesson?.number);
  const userId = await getLearningProgressUserId();
  const progress = userId ? loadProgress(userId, episode, episodes) : null;
  return (
    <main className="listening-lab">
      <div className="listening-shell">
        <Link className="listening-back" href="/learn?track=hsk">← Mandario HSK</Link>
        <nav aria-label="Listening levels" className="listening-track-nav">
          {availableTracks.map(track => (
            <Link
              key={track}
              href={'/learn/hsk/listening?track=' + track}
              aria-current={trackId === track ? 'page' : undefined}
              className="listening-track-tab"
            >
              <span className="listening-track-prefix">HSK</span>{' '}{track.slice(-1)}
            </Link>
          ))}
        </nav>
        <header
          className="listening-scene"
        >
          {headerImage && <div className="listening-scene-art" aria-hidden="true" style={{
            backgroundImage: `url("${headerImage}")`,
            backgroundPosition: listeningHeaderPosition(episode.id),
          }} />}
          <div className="listening-scene-copy">
          <div className="listening-scene-meta">
            <p className="listening-level">{levelLabel} · Listening Lab</p>
            {progress && <Suspense fallback={null}>
              <CompletedSticker pending={progress} episodeId={episode.id} />
            </Suspense>}
          </div>
          <h1>{episode.title}</h1>
          <p className="listening-scene-lesson">{lesson ? `Lesson ${lesson.number} · ${lesson.title}` : 'Everyday conversations'}</p>
          </div>
        </header>
        <Suspense key={episode.id} fallback={
          <div className="listening-layout">
            <WebScreenSkeleton variant="list" className="p-4 max-[681px]:hidden" label="Loading episodes" decorative />
            <WebScreenSkeleton variant="practice" className="listening-workspace" label="Loading listening practice…" />
          </div>
        }>
          <EpisodeWorkspace catalog={catalog} episode={episode} episodes={episodes} userId={userId} pending={progress} />
        </Suspense>
      </div>
      <LaoshiToastViewport />
    </main>
  );
}

// One account read shared by the sticker and workspace. The level links and
// scene remain usable while the saved attempt and completion badges arrive.
async function loadProgress(userId: string, episode: ListeningEpisode, episodes: ListeningEpisode[]) {
  const contentVersion = listeningContentVersion(episode);
  const [initialAttempt, prior, completedAttempts] = await Promise.all([
    prismadb.listeningAttempt.findFirst({
      where: { userId, episodeId: episode.id, contentVersion },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true, firstAnswers: true, nextQuestion: true, measurementVersion: true, independentScore: true, listeningMeta: true, assistanceMeta: true, speakingMeta: true },
    }),
    prismadb.listeningAttempt.findFirst({ where: { userId, episodeId: episode.id }, select: { id: true } }),
    prismadb.listeningAttempt.findMany({
      where: { userId, OR: episodes.map(item => ({ episodeId: item.id, contentVersion: listeningContentVersion(item) })), completedAt: { not: null } },
      select: { episodeId: true },
      distinct: ['episodeId'],
    }),
  ]);
  const resume = initialAttempt ? { ...initialAttempt, listeningMeta: initialAttempt.listeningMeta as ListeningMeta | null, assistanceMeta: initialAttempt.assistanceMeta as AssistanceMeta | null, speakingMeta: initialAttempt.speakingMeta as SpeakingMeta | null } : null;
  return { resume, previouslyPractised: Boolean(prior), completedIds: completedAttempts.map(item => item.episodeId) };
}

type PendingProgress = ReturnType<typeof loadProgress>;

function CompletedSticker({ pending, episodeId }: { pending: PendingProgress; episodeId: string }) {
  return use(pending).completedIds.includes(episodeId)
    ? <span className="listening-scene-sticker"><span aria-hidden="true">✓</span> Completed</span>
    : null;
}

function EpisodeWorkspace({ catalog, episode, episodes, userId, pending }: {
  catalog: Awaited<ReturnType<typeof getPublishedCourseCatalog>>;
  episode: ListeningEpisode; episodes: ListeningEpisode[]; userId: string | null; pending: PendingProgress | null;
}) {
  const progress = pending ? use(pending) : null;
  const { trackId } = episode;
  const contentVersion = listeningContentVersion(episode);
  const media = listeningMedia(episode);
  const episodeNavItems = episodes.map((item, i) => {
    const prerequisite = item.prerequisite ? catalog.findLesson(item.prerequisite) : undefined;
    return {
      id: item.id,
      audioKey: item.audioKey,
      href: listeningEpisodeHref(trackId, item.id),
      metaLabel: `Episode ${i + 1} · ${prerequisite ? `Lesson ${prerequisite.number}` : 'Everyday conversation'}`,
      title: item.title,
      isCurrent: episode === item,
    };
  });
  const words = listeningVocabulary(episode, catalog);
  return (
    <ListeningLayout episodes={<EpisodeNav items={episodeNavItems} initialCompletedIds={progress?.completedIds ?? []} />}>
      <div className="listening-workspace">
        <ListeningPractice key={`${userId ?? "anon"}:${episode.id}:${contentVersion}`} recoveryScope={userId ?? "anon"} episode={episode}
          initialAttempt={progress?.resume ?? null} canSave={Boolean(userId)} contentVersion={contentVersion} words={words} previouslyPractised={progress?.previouslyPractised ?? false}
          audioUrl={media.audioUrl}
          lineAudioUrls={media.lineAudioUrls} />
        {episode.prerequisite && catalog.findLesson(episode.prerequisite) && <Link className="listening-related" href={'/learn/' + episode.prerequisite}>Practise the lesson vocabulary →</Link>}
      </div>
    </ListeningLayout>
  );
}
