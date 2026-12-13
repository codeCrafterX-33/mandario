import { listeningHeaderImage, listeningHeaderPosition } from "@/app/learn/hsk/listening/header-art";
import { bundledCourseCatalog } from "@/lib/published-course-catalog";
import { getPublishedCourseCatalog } from "@/lib/published-course-reader";
import { listeningContentVersion } from "@/lib/listening-progress";
import { annotateChineseWithPinyin, segmentDialogueTokens } from "@/lib/chinese-tones";
import { listeningMedia, listeningVocabulary } from "@/lib/listening-media";
import { listeningEpisodes } from "@/lib/listening-curriculum";
import { speakingChallenge } from "@/lib/speaking-challenge";
import {
  requireMobileUserId,
  mobileErrorResponse,
  mobileJson,
} from "@/lib/mobile-api";
import { prismadb } from "@/lib/prismadb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const episodesFor = (catalog: typeof bundledCourseCatalog) => listeningEpisodes.map((episode) => {
  const { id, trackId, title, prerequisite, questions, lines, preListen } = episode;
  const lesson = prerequisite ? catalog.findLesson(prerequisite) : undefined;
  const { audioUrl, lineAudioUrls } = listeningMedia(episode);
  const words = listeningVocabulary(episode, catalog);
  return {
    id, trackId, title, prerequisite, questions, preListen, audioUrl,
    intentCues: episode.intentCues,
    speakingChallenge: speakingChallenge(episode),
    imageUrl: listeningHeaderImage(episode, lesson?.number),
    imagePosition: listeningHeaderPosition(id),
    lessonLabel: lesson ? `Lesson ${lesson.number} · ${lesson.title}` : "Everyday conversations",
    contentVersion: listeningContentVersion(episode),
    transcript: lines.map(([speaker, zh, pinyin, en], index) => ({
      speaker, zh, pinyin, en, audioUrl: lineAudioUrls[index],
      ruby: annotateChineseWithPinyin(zh, pinyin),
      tokens: segmentDialogueTokens(zh, words).map(({ text, word }) => ({
        text, word: word && { hanzi: word.hanzi, pinyin: word.pinyin, meaning: word.meaning },
      })),
    })),
  };
});

// Cache only the immutable edition. Published edits and withdrawals take effect on the next request.
const bundledEpisodes = episodesFor(bundledCourseCatalog);

export async function GET() {
  try {
    const userId = await requireMobileUserId();
    const [catalog, attempts] = await Promise.all([
      getPublishedCourseCatalog(),
      prismadb.listeningAttempt.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          episodeId: true,
          contentVersion: true,
          firstAnswers: true,
          nextQuestion: true,
          correctCount: true,
          questionCount: true,
          completedAt: true,
          independentScore: true,
          measurementVersion: true,
          listeningMeta: true,
          assistanceMeta: true,
          speakingMeta: true,
          updatedAt: true,
        },
      }),
    ]);

    return mobileJson({
      episodes: catalog === bundledCourseCatalog ? bundledEpisodes : episodesFor(catalog),
      attempts: attempts.map((a) => ({
        ...a,
        completedAt: a.completedAt ? a.completedAt.toISOString() : null,
      })),
      previewMode: false,
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load listening studio.");
  }
}
