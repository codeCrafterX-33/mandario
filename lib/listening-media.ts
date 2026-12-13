import { allCourseLessons, findChineseLesson } from "./chinese-course";
import hsk1AudioManifest from '@/content/course/hsk-1/audio-manifest.json';
import hsk2AudioManifest from '@/content/course/hsk-2/audio-manifest.json';
import hsk4AudioManifest from '@/content/course/hsk-4/audio-manifest.json';
import hsk5AudioManifest from '@/content/course/hsk-5/audio-manifest.json';
import hsk6AudioManifest from '@/content/course/hsk-6/audio-manifest.json';
import hsk3AudioManifest from '@/content/course/hsk-3/audio-manifest.json';
import type { ListeningEpisode } from "./listening-curriculum";

const manifests: Record<ListeningEpisode["trackId"], Record<string, string>> = {
  "hsk-1": hsk1AudioManifest, "hsk-2": hsk2AudioManifest, "hsk-3": hsk3AudioManifest,
  "hsk-4": hsk4AudioManifest, "hsk-5": hsk5AudioManifest, "hsk-6": hsk6AudioManifest,
};

export function listeningMedia(episode: ListeningEpisode) {
  const manifest = manifests[episode.trackId];
  return {
    audioUrl: manifest[episode.audioKey],
    lineAudioUrls: episode.lineAudioKeys.map((key) => manifest[key]),
  };
}

export function listeningVocabulary(
  episode: ListeningEpisode,
  catalog = { lessons: allCourseLessons, findLesson: findChineseLesson },
) {
  const through = episode.vocabularyThrough || episode.prerequisite;
  const vocabularyLesson = through ? catalog.findLesson(through) : undefined;
  const level = Number(episode.trackId.slice(-1));
  const cumulative = catalog.lessons.filter(item => {
    if (!item.trackId?.startsWith('hsk-')) return false;
    const itemLevel = Number(item.trackId.slice(-1));
    return itemLevel < level || (itemLevel === level && item.number <= (vocabularyLesson?.number ?? 0));
  });
  const text = episode.lines.map(line => line[1]).join('');
  return Array.from(new Map(cumulative.flatMap(item => item.words).filter(word => text.includes(word.hanzi)).map(word => [word.hanzi, word])).values());
}
