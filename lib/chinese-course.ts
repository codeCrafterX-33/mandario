import manifestData from '@/content/course/elementary-1/manifest.json';
import hsk1ManifestData from '@/content/course/hsk-1/manifest.json';
import lesson01 from '@/content/course/elementary-1/lessons/lesson-01.json';
import lesson02 from '@/content/course/elementary-1/lessons/lesson-02.json';
import lesson03 from '@/content/course/elementary-1/lessons/lesson-03.json';
import lesson04 from '@/content/course/elementary-1/lessons/lesson-04.json';
import lesson05 from '@/content/course/elementary-1/lessons/lesson-05.json';
import lesson06 from '@/content/course/elementary-1/lessons/lesson-06.json';
import lesson07 from '@/content/course/elementary-1/lessons/lesson-07.json';
import lesson08 from '@/content/course/elementary-1/lessons/lesson-08.json';
import lesson09 from '@/content/course/elementary-1/lessons/lesson-09.json';
import lesson10 from '@/content/course/elementary-1/lessons/lesson-10.json';
import lesson11 from '@/content/course/elementary-1/lessons/lesson-11.json';
import lesson12 from '@/content/course/elementary-1/lessons/lesson-12.json';
import lesson13 from '@/content/course/elementary-1/lessons/lesson-13.json';
import lesson14 from '@/content/course/elementary-1/lessons/lesson-14.json';
import lesson15 from '@/content/course/elementary-1/lessons/lesson-15.json';
import lesson16 from '@/content/course/elementary-1/lessons/lesson-16.json';
import lesson17 from '@/content/course/elementary-1/lessons/lesson-17.json';
import lesson18 from '@/content/course/elementary-1/lessons/lesson-18.json';
import lesson19 from '@/content/course/elementary-1/lessons/lesson-19.json';
import lesson20 from '@/content/course/elementary-1/lessons/lesson-20.json';
import lesson21 from '@/content/course/elementary-1/lessons/lesson-21.json';
import lesson22 from '@/content/course/elementary-1/lessons/lesson-22.json';
import lesson23 from '@/content/course/elementary-1/lessons/lesson-23.json';
import lesson24 from '@/content/course/elementary-1/lessons/lesson-24.json';
import lesson25 from '@/content/course/elementary-1/lessons/lesson-25.json';
import lesson26 from '@/content/course/elementary-1/lessons/lesson-26.json';
import lesson27 from '@/content/course/elementary-1/lessons/lesson-27.json';
import lesson28 from '@/content/course/elementary-1/lessons/lesson-28.json';
import lesson29 from '@/content/course/elementary-1/lessons/lesson-29.json';
import lesson30 from '@/content/course/elementary-1/lessons/lesson-30.json';
import hsk1Lesson01 from '@/content/course/hsk-1/lessons/lesson-01.json';
import hsk1Lesson02 from '@/content/course/hsk-1/lessons/lesson-02.json';
import { listeningEpisodes as readyListeningEpisodes } from '@/lib/listening-curriculum';
import hsk1Lesson03 from '@/content/course/hsk-1/lessons/lesson-03.json';
import hsk1Lesson04 from '@/content/course/hsk-1/lessons/lesson-04.json';
import hsk1Lesson05 from '@/content/course/hsk-1/lessons/lesson-05.json';
import hsk1Lesson06 from '@/content/course/hsk-1/lessons/lesson-06.json';
import hsk1Lesson07 from '@/content/course/hsk-1/lessons/lesson-07.json';
import hsk1Lesson08 from '@/content/course/hsk-1/lessons/lesson-08.json';
import hsk1Lesson09 from '@/content/course/hsk-1/lessons/lesson-09.json';
import hsk1Lesson10 from '@/content/course/hsk-1/lessons/lesson-10.json';
import hsk1Lesson11 from '@/content/course/hsk-1/lessons/lesson-11.json';
import hsk1Lesson12 from '@/content/course/hsk-1/lessons/lesson-12.json';

import hsk2ManifestData from '@/content/course/hsk-2/manifest.json';
import hsk2Lesson01 from '@/content/course/hsk-2/lessons/lesson-01.json';
import hsk2Lesson02 from '@/content/course/hsk-2/lessons/lesson-02.json';
import hsk2Lesson03 from '@/content/course/hsk-2/lessons/lesson-03.json';
import hsk2Lesson04 from '@/content/course/hsk-2/lessons/lesson-04.json';
import hsk2Lesson05 from '@/content/course/hsk-2/lessons/lesson-05.json';
import hsk2Lesson06 from '@/content/course/hsk-2/lessons/lesson-06.json';
import hsk2Lesson07 from '@/content/course/hsk-2/lessons/lesson-07.json';
import hsk2Lesson08 from '@/content/course/hsk-2/lessons/lesson-08.json';
import hsk2Lesson09 from '@/content/course/hsk-2/lessons/lesson-09.json';
import hsk2Lesson10 from '@/content/course/hsk-2/lessons/lesson-10.json';
import hsk2Lesson11 from '@/content/course/hsk-2/lessons/lesson-11.json';
import hsk2Lesson12 from '@/content/course/hsk-2/lessons/lesson-12.json';

import hsk3ManifestData from '@/content/course/hsk-3/manifest.json';
import hsk3Lesson01 from '@/content/course/hsk-3/lessons/lesson-01.json';
import hsk3Lesson02 from '@/content/course/hsk-3/lessons/lesson-02.json';
import hsk3Lesson03 from '@/content/course/hsk-3/lessons/lesson-03.json';
import hsk3Lesson04 from '@/content/course/hsk-3/lessons/lesson-04.json';
import hsk3Lesson05 from '@/content/course/hsk-3/lessons/lesson-05.json';
import hsk3Lesson06 from '@/content/course/hsk-3/lessons/lesson-06.json';
import hsk3Lesson07 from '@/content/course/hsk-3/lessons/lesson-07.json';
import hsk3Lesson08 from '@/content/course/hsk-3/lessons/lesson-08.json';
import hsk3Lesson09 from '@/content/course/hsk-3/lessons/lesson-09.json';
import hsk3Lesson10 from '@/content/course/hsk-3/lessons/lesson-10.json';
import hsk3Lesson11 from '@/content/course/hsk-3/lessons/lesson-11.json';
import hsk3Lesson12 from '@/content/course/hsk-3/lessons/lesson-12.json';

import hsk4ManifestData from '@/content/course/hsk-4/manifest.json';
import hsk4Lesson01 from '@/content/course/hsk-4/lessons/lesson-01.json';
import hsk4Lesson02 from '@/content/course/hsk-4/lessons/lesson-02.json';
import hsk4Lesson03 from '@/content/course/hsk-4/lessons/lesson-03.json';
import hsk4Lesson04 from '@/content/course/hsk-4/lessons/lesson-04.json';
import hsk4Lesson05 from '@/content/course/hsk-4/lessons/lesson-05.json';
import hsk4Lesson06 from '@/content/course/hsk-4/lessons/lesson-06.json';
import hsk4Lesson07 from '@/content/course/hsk-4/lessons/lesson-07.json';
import hsk4Lesson08 from '@/content/course/hsk-4/lessons/lesson-08.json';
import hsk4Lesson09 from '@/content/course/hsk-4/lessons/lesson-09.json';
import hsk4Lesson10 from '@/content/course/hsk-4/lessons/lesson-10.json';
import hsk4Lesson11 from '@/content/course/hsk-4/lessons/lesson-11.json';
import hsk4Lesson12 from '@/content/course/hsk-4/lessons/lesson-12.json';
import hsk4Lesson13 from '@/content/course/hsk-4/lessons/lesson-13.json';
import hsk4Lesson14 from '@/content/course/hsk-4/lessons/lesson-14.json';
import hsk4Lesson15 from '@/content/course/hsk-4/lessons/lesson-15.json';
import hsk4Lesson16 from '@/content/course/hsk-4/lessons/lesson-16.json';
import hsk4Lesson17 from '@/content/course/hsk-4/lessons/lesson-17.json';
import hsk4Lesson18 from '@/content/course/hsk-4/lessons/lesson-18.json';
import hsk4Lesson19 from '@/content/course/hsk-4/lessons/lesson-19.json';
import hsk4Lesson20 from '@/content/course/hsk-4/lessons/lesson-20.json';
import hsk5ManifestData from '@/content/course/hsk-5/manifest.json';
import hsk6ManifestData from '@/content/course/hsk-6/manifest.json';
import hsk5LessonData from '@/content/course/hsk-5/lessons';
import hsk6LessonData from '@/content/course/hsk-6/lessons';

export * from "./chinese-course-types";
import type { CourseTrackId, CourseUnit, RoadmapLessonEntry, ChineseLesson, CourseTrack } from "./chinese-course-types";
import { courseTrackIds, isCourseTrackId } from "./chinese-course-types";

export const courseUnits: CourseUnit[] = manifestData.units as CourseUnit[];

export const courseRoadmap: RoadmapLessonEntry[] = courseUnits.flatMap(
  (unit) => unit.lessons,
);

export const chineseLessons: ChineseLesson[] = (
  [
    lesson01,
    lesson02,
    lesson03,
    lesson04,
    lesson05,
    lesson06,
    lesson07,
    lesson08,
    lesson09,
    lesson10,
    lesson11,
    lesson12,
    lesson13,
    lesson14,
    lesson15,
    lesson16,
    lesson17,
    lesson18,
    lesson19,
    lesson20,
    lesson21,
    lesson22,
    lesson23,
    lesson24,
    lesson25,
    lesson26,
    lesson27,
    lesson28,
    lesson29,
    lesson30,
  ] as ChineseLesson[]
)
  .map((lesson) => ({ ...lesson, trackId: 'elementary-1' as const }))
  .sort((a, b) => a.number - b.number);

export const hsk1Units: CourseUnit[] = hsk1ManifestData.units as CourseUnit[];

export const hsk1Lessons: ChineseLesson[] = (
  [
    hsk1Lesson01,
    hsk1Lesson02,
    hsk1Lesson03,
    hsk1Lesson04,
    hsk1Lesson05,
    hsk1Lesson06,
    hsk1Lesson07,
    hsk1Lesson08,
    hsk1Lesson09,
    hsk1Lesson10,
    hsk1Lesson11,
    hsk1Lesson12,
  ] as ChineseLesson[]
)
  .map((lesson) => {
    const episodes = readyListeningEpisodes.filter(episode => episode.trackId === 'hsk-1' && episode.prerequisite === lesson.slug);
    return { ...lesson, trackId: 'hsk-1' as const, ...(episodes.length ? { listening: episodes[0], listeningEpisodes: episodes } : {}) };
  })
  .sort((a, b) => a.number - b.number);

export const hsk2Units = hsk2ManifestData.units as CourseUnit[];
export const hsk2Lessons: ChineseLesson[] = ([hsk2Lesson01, hsk2Lesson02, hsk2Lesson03, hsk2Lesson04, hsk2Lesson05, hsk2Lesson06, hsk2Lesson07, hsk2Lesson08, hsk2Lesson09, hsk2Lesson10, hsk2Lesson11, hsk2Lesson12] as ChineseLesson[])
  .map((lesson) => {
    const episodes = readyListeningEpisodes.filter(episode => episode.trackId === 'hsk-2' && episode.prerequisite === lesson.slug);
    return { ...lesson, trackId: 'hsk-2' as const, ...(episodes.length ? { listening: episodes[0], listeningEpisodes: episodes } : {}) };
  })
  .sort((a, b) => a.number - b.number);

export const hsk3Units = hsk3ManifestData.units as CourseUnit[];
export const hsk3Lessons: ChineseLesson[] = ([hsk3Lesson01, hsk3Lesson02, hsk3Lesson03, hsk3Lesson04, hsk3Lesson05, hsk3Lesson06, hsk3Lesson07, hsk3Lesson08, hsk3Lesson09, hsk3Lesson10, hsk3Lesson11, hsk3Lesson12] as ChineseLesson[])
  .map((lesson) => {
    const episodes = readyListeningEpisodes.filter(episode => episode.trackId === 'hsk-3' && episode.prerequisite === lesson.slug);
    return { ...lesson, trackId: 'hsk-3' as const, ...(episodes.length ? { listening: episodes[0], listeningEpisodes: episodes } : {}) };
  })
  .sort((a, b) => a.number - b.number);

export const hsk4Units = hsk4ManifestData.units as CourseUnit[];
export const hsk4Lessons: ChineseLesson[] = ([hsk4Lesson01, hsk4Lesson02, hsk4Lesson03, hsk4Lesson04, hsk4Lesson05, hsk4Lesson06, hsk4Lesson07, hsk4Lesson08, hsk4Lesson09, hsk4Lesson10, hsk4Lesson11, hsk4Lesson12, hsk4Lesson13, hsk4Lesson14, hsk4Lesson15, hsk4Lesson16, hsk4Lesson17, hsk4Lesson18, hsk4Lesson19, hsk4Lesson20] as ChineseLesson[])
  .map((lesson) => {
    const episodes = readyListeningEpisodes.filter(episode => episode.trackId === 'hsk-4' && episode.prerequisite === lesson.slug);
    return { ...lesson, trackId: 'hsk-4' as const, ...(episodes.length ? { listening: episodes[0], listeningEpisodes: episodes } : {}) };
  })
  .sort((a, b) => a.number - b.number);

function withAdvancedListening(lessons: ChineseLesson[], trackId: "hsk-5" | "hsk-6") {
  return lessons.map(lesson => {
    const episodes = readyListeningEpisodes.filter(episode =>
      episode.trackId === trackId && episode.prerequisite === lesson.slug,
    );
    return episodes.length ? { ...lesson, listening: episodes[0], listeningEpisodes: episodes } : lesson;
  });
}

export const hsk5Lessons = withAdvancedListening(hsk5LessonData, "hsk-5");
export const hsk6Lessons = withAdvancedListening(hsk6LessonData, "hsk-6");

export const courseTracks: Record<CourseTrackId, CourseTrack> = {
  'hsk-5': {
    id: 'hsk-5', badge: 'HSK 2.0 · LEVEL 5', title: 'Mandario HSK 5',
    chineseTitle: '实用汉语 · HSK 5 级',
    subtitle: 'Read longer texts and choose precise words for everyday and formal situations',
    syllabusEyebrow: 'HSK 5 SYLLABUS',
    syllabusHeading: 'Table of Contents',
    noteTitle: 'Find the right words for the situation.',
    noteBody: 'Read and listen for context, compare near-synonyms, and practise expressing an argument with specific evidence.',
    units: hsk5ManifestData.units as CourseUnit[], lessons: hsk5Lessons,
  },
  'hsk-6': {
    id: 'hsk-6', badge: 'HSK 2.0 · LEVEL 6', title: 'Mandario HSK 6',
    chineseTitle: '实用汉语 · HSK 6 级',
    subtitle: 'Interpret complex texts, weigh evidence, and summarize in your own words',
    syllabusEyebrow: 'HSK 6 SYLLABUS',
    syllabusHeading: 'Table of Contents',
    noteTitle: 'Carry the author’s meaning into your own words.',
    noteBody: 'Work with advanced reading and listening passages, infer what is left unsaid, and practise preserving the main ideas in a concise summary.',
    units: hsk6ManifestData.units as CourseUnit[], lessons: hsk6Lessons,
  },
  'hsk-4': {
    id: 'hsk-4', badge: 'HSK 2.0 · LEVEL 4', title: 'Mandario HSK 4',
    chineseTitle: '实用汉语 · HSK 4 级',
    subtitle: 'Express nuanced opinions, workplace ideas, and connected discourse',
    syllabusEyebrow: '20-LESSON HSK 4 SYLLABUS',
    syllabusHeading: 'Table of Contents · Five Units',
    noteTitle: 'Step into intermediate fluency.',
    noteBody: 'All 20 original lessons across Units 1–5 are live now, covering all 600 official HSK 4 headwords and 100 grammar points toward 1,200 cumulative HSK words.',
    units: hsk4Units, lessons: hsk4Lessons,
  },
  'hsk-3': {
    id: 'hsk-3', badge: 'HSK 2.0 · LEVEL 3', title: 'Mandario HSK 3',
    chineseTitle: '实用汉语 · HSK 3 级',
    subtitle: 'Connect ideas and handle everyday life with confidence',
    syllabusEyebrow: '12-LESSON HSK 3 SYLLABUS',
    syllabusHeading: 'Table of Contents · Three Units',
    noteTitle: 'Build on everything you know.',
    noteBody: 'Explore all twelve original lessons, from plans and friendships to journeys, shared experiences, and independent learning. Practise the full HSK 3 vocabulary and grammar pathway with illustrated word cards, listening, writing, and unit checkpoints.',
    units: hsk3Units, lessons: hsk3Lessons,
  },
  'hsk-2': {
    id: 'hsk-2', badge: 'HSK 2.0 · LEVEL 2', title: 'Mandario HSK 2',
    chineseTitle: '实用汉语 · HSK 2 级',
    subtitle: 'Build on HSK 1 with richer everyday conversations',
    syllabusEyebrow: '12-LESSON HSK 2 SYLLABUS',
    syllabusHeading: 'Table of Contents · Three Units',
    noteTitle: 'Your next step after HSK 1.',
    noteBody: 'Explore routines, shared plans, comparisons, and journeys through original Mandarin conversations. All 12 lessons are ready to study. The full pathway builds toward 300 cumulative HSK words.',
    units: hsk2Units, lessons: hsk2Lessons,
  },
  'elementary-1': {
    id: 'elementary-1',
    badge: 'ELEMENTARY COMPREHENSIVE I',
    title: 'Elementary Comprehensive I',
    chineseTitle: '发展汉语 · 初级综合',
    subtitle: '30-lesson structured pathway from first tones to everyday fluency',
    syllabusEyebrow: '30-LESSON ELEMENTARY SYLLABUS',
    syllabusHeading: 'Table of Contents · Six Units',
    noteTitle: 'A textbook-inspired path, made for exploring.',
    noteBody:
      'These original Mandario activities follow the topic and grammar progression of Developing Chinese, Elementary Comprehensive Course I. All 6 units (30 complete lessons) are live now with studio neural Mandarin audio on every clip, interactive chapter workbooks, and account-synced progress stamps.',
    units: courseUnits,
    lessons: chineseLessons,
  },
  'hsk-1': {
    id: 'hsk-1',
    badge: 'HSK 2.0 · LEVEL 1',
    title: 'Mandario HSK 1',
    chineseTitle: '实用汉语 · HSK 1 级',
    subtitle: '12-mission real-world pathway to HSK 1 fluency',
    syllabusEyebrow: '12-MISSION HSK 1 SYLLABUS',
    syllabusHeading: 'Table of Contents · Three Units',
    noteTitle: 'Independently authored for HSK 1 mastery.',
    noteBody:
      'Mandario HSK 1 is an original, real-world Chinese curriculum built around HSK 1 proficiency goals, vocabulary, and everyday situations. All 12 missions across Units 1–3 are live now with studio neural Mandarin audio, tone-sandhi drills, and synced progress stamps.',
    units: hsk1Units,
    lessons: hsk1Lessons,
  },
};

export const courseTrackList = courseTrackIds.map(id => courseTracks[id]);

export const allCourseLessons = courseTrackList.flatMap(track => track.lessons);

export function resolveCourseTrack(raw?: string | null): CourseTrack {
  return isCourseTrackId(raw) ? courseTracks[raw] : courseTracks['elementary-1'];
}

export function findChineseLesson(slug: string): ChineseLesson | undefined {
  return allCourseLessons.find((lesson) => lesson.slug === slug);
}

export function findNextChineseLesson(slug: string): ChineseLesson | undefined {
  const lesson = findChineseLesson(slug);
  if (!lesson) return undefined;
  const trackLessons = courseTracks[lesson.trackId ?? 'elementary-1'].lessons;
  const index = trackLessons.findIndex((item) => item.slug === slug);
  if (index < 0 || index >= trackLessons.length - 1) return undefined;
  return trackLessons[index + 1];
}

export { gradeLessonAnswer, gradeExerciseAnswer, renderPatternSentence, gradeSentenceBuilder } from "./chinese-course-exercises";
