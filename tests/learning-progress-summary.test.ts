import assert from 'node:assert/strict';
import test from 'node:test';
import { allCourseLessons } from '../lib/chinese-course';
import { summarizeCourseLearningProgress } from '../lib/learning-progress-summary';

test('course summary counts canonical steps and ignores obsolete lesson data', () => {
  const lesson = allCourseLessons.find(item => item.trackId === 'hsk-1')!;
  const summary = summarizeCourseLearningProgress([
    { lessonSlug: lesson.slug, completedSteps: [...lesson.steps.map(step => step.id), lesson.steps[0].id, 'obsolete-step'] },
    { lessonSlug: 'removed-lesson', completedSteps: ['anything'] },
  ]);
  const track = summary.tracks.find(item => item.id === 'hsk-1')!;
  assert.equal(track.completedLessons, 1);
  assert.equal(track.completedSteps, lesson.steps.length);
  assert.equal(summary.completedLessons, 1);
  assert.equal(summary.completedSteps, lesson.steps.length);
  assert.equal(track.totalLessons, allCourseLessons.filter(item => item.trackId === 'hsk-1').length);
});

test('course summary resumes an unfinished lesson before suggesting an untouched lesson', () => {
  const lessons = allCourseLessons.filter(item => item.trackId === 'hsk-1');
  const started = lessons[2];
  const summary = summarizeCourseLearningProgress([
    { lessonSlug: started.slug, completedSteps: [started.steps[0].id] },
  ]);
  const track = summary.tracks.find(item => item.id === 'hsk-1')!;
  assert.equal(track.resumeLesson?.slug, started.slug);
  assert.equal(track.inProgress, true);
  assert.equal(track.completedLessons, 0);
  assert.equal(track.completedSteps, 1);
  const emptyTrack = summarizeCourseLearningProgress([]).tracks.find(item => item.id === 'hsk-1')!;
  assert.equal(emptyTrack.resumeLesson?.slug, lessons[0].slug);
  assert.equal(emptyTrack.inProgress, false);
});

test('a finished course offers review without suggesting a completed lesson as unfinished', () => {
  const lessons = allCourseLessons.filter(item => item.trackId === 'hsk-1');
  const track = summarizeCourseLearningProgress(lessons.map(lesson => ({
    lessonSlug: lesson.slug,
    completedSteps: lesson.steps.map(step => step.id),
  }))).tracks.find(item => item.id === 'hsk-1')!;
  assert.equal(track.completedLessons, track.totalLessons);
  assert.equal(track.completedSteps, track.totalSteps);
  assert.equal(track.resumeLesson, null);
});
