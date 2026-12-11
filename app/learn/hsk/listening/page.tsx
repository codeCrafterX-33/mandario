import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLearningProgressUserId } from '@/lib/clerk-user-sync';
import { listeningEpisodes, listeningEpisodeHref } from '@/lib/listening-curriculum';
import { listeningContentVersion } from '@/lib/listening-progress';
import { prismadb } from '@/lib/prismadb';
import hsk1AudioManifest from '@/content/course/hsk-1/audio-manifest.json';
import hsk2AudioManifest from '@/content/course/hsk-2/audio-manifest.json';
import hsk4AudioManifest from '@/content/course/hsk-4/audio-manifest.json';
import hsk5AudioManifest from '@/content/course/hsk-5/audio-manifest.json';
import hsk6AudioManifest from '@/content/course/hsk-6/audio-manifest.json';
import hsk3AudioManifest from '@/content/course/hsk-3/audio-manifest.json';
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
  const manifests = { 'hsk-1': hsk1AudioManifest, 'hsk-2': hsk2AudioManifest, 'hsk-3': hsk3AudioManifest, 'hsk-4': hsk4AudioManifest, 'hsk-5': hsk5AudioManifest, 'hsk-6': hsk6AudioManifest };
  const availableTracks = (Object.keys(manifests) as Array<keyof typeof manifests>).filter(track =>
    listeningEpisodes.some(episode => episode.trackId === track),
  );
  const trackId = availableTracks.find(track => track === query.track) ?? 'hsk-1';
  const episodes = listeningEpisodes.filter(episode => episode.trackId === trackId);
  const episode = episodes[Number(query.episode ?? 1) - 1] ?? episodes[0];
  if (!episode) notFound();
  const {lessons:allCourseLessons,findLesson:findChineseLesson} = await getPublishedCourseCatalog();
  const levelLabel = 'HSK ' + trackId.slice(-1);
  const lesson = episode.prerequisite ? findChineseLesson(episode.prerequisite) : undefined;
  const headerImage = listeningHeaderImage(episode, lesson?.number);
  const manifest: Record<string, string> = manifests[trackId];
  const contentVersion = listeningContentVersion(episode);
  const userId = await getLearningProgressUserId();
  const canSave = Boolean(userId);
  const initialAttempt = userId ? await prismadb.listeningAttempt.findFirst({
    where: { userId, episodeId: episode.id, contentVersion },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { id: true, firstAnswers: true, nextQuestion: true, measurementVersion: true, independentScore: true, listeningMeta: true, assistanceMeta: true, speakingMeta: true },
  }) : null;
  const prior = userId ? await prismadb.listeningAttempt.findFirst({ where: { userId, episodeId: episode.id }, select: { id: true } }) : null;
  const completedAttempts = userId ? await prismadb.listeningAttempt.findMany({
    where: { userId, OR: episodes.map(item => ({ episodeId: item.id, contentVersion: listeningContentVersion(item) })), completedAt: { not: null } },
    select: { episodeId: true },
    distinct: ['episodeId'],
  }) : [];
  const completedIds = completedAttempts.map(item => item.episodeId);
  const episodeNavItems = episodes.map((item, i) => ({
    id: item.id,
    audioKey: item.audioKey,
    href: listeningEpisodeHref(trackId, item.id),
    metaLabel: `Episode ${i + 1} · ${item.prerequisite ? `Lesson ${findChineseLesson(item.prerequisite)?.number}` : 'Everyday conversation'}`,
    title: item.title,
    isCurrent: episode === item,
  }));
  const vocabularyLesson = episode.vocabularyThrough ? findChineseLesson(episode.vocabularyThrough) : lesson;
  const level = Number(trackId.slice(-1));
  const cumulative = allCourseLessons.filter(item => {
    if (!item.trackId?.startsWith('hsk-')) return false;
    const itemLevel = Number(item.trackId.slice(-1));
    return itemLevel < level || (itemLevel === level && item.number <= (vocabularyLesson?.number ?? 0));
  });
  const text = episode.lines.map(line => line[1]).join('');
  const words = Array.from(new Map(cumulative.flatMap(item => item.words).filter(word => text.includes(word.hanzi)).map(word => [word.hanzi, word])).values());
  const resume = initialAttempt ? { ...initialAttempt, listeningMeta: initialAttempt.listeningMeta as ListeningMeta | null, assistanceMeta: initialAttempt.assistanceMeta as AssistanceMeta | null, speakingMeta: initialAttempt.speakingMeta as SpeakingMeta | null } : null;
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
            {completedIds.includes(episode.id) && (
              <span className="listening-scene-sticker"><span aria-hidden="true">✓</span> Completed</span>
            )}
          </div>
          <h1>{episode.title}</h1>
          <p className="listening-scene-lesson">{lesson ? `Lesson ${lesson.number} · ${lesson.title}` : 'Everyday conversations'}</p>
          </div>
        </header>
        <ListeningLayout episodes={<EpisodeNav items={episodeNavItems} initialCompletedIds={completedIds} />}>
          <div className="listening-workspace">
            <ListeningPractice key={`${userId ?? "anon"}:${episode.id}:${contentVersion}`} recoveryScope={userId ?? "anon"} episode={episode}
              initialAttempt={resume} canSave={canSave} contentVersion={contentVersion} words={words} previouslyPractised={Boolean(prior)}
              audioUrl={manifest[episode.audioKey]}
              lineAudioUrls={episode.lineAudioKeys.map(key => manifest[key])} />
            {episode.prerequisite && <Link className="listening-related" href={'/learn/' + episode.prerequisite}>Practise the lesson vocabulary →</Link>}
          </div>
        </ListeningLayout>
      </div>
      <LaoshiToastViewport />
    </main>
  );
}
