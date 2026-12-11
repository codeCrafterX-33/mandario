import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allCourseLessons, courseTrackList } from '../lib/chinese-course';
import { findCourseResume } from '../lib/course-resume';
const first = allCourseLessons.find(l => l.trackId === 'hsk-2' && l.number === 1)!;
const second = allCourseLessons.find(l => l.trackId === 'hsk-2' && l.number === 2)!;
const row = (lesson = first, steps = [lesson.steps[0].id], date = '2026-12-08T02:00:00Z') => ({lessonSlug: lesson.slug, completedSteps: steps, updatedAt: date});

test('continue-learning picks the most recently studied lesson and first unfinished activity', () => {
  const resume = findCourseResume([row(first), row(second, [second.steps[0].id], '2026-12-08T03:00:00Z')], allCourseLessons, courseTrackList)!;
  assert.equal(resume.lastLessonSlug, second.slug);
  assert.equal(resume.completed, 1);
  assert.equal(resume.href, `/learn/${second.slug}?activity=${encodeURIComponent(second.steps[1].id)}`);
  assert.equal(resume.action, 'Continue lesson');
});

test('a finished lesson suggests the next unfinished lesson within its own track', () => {
  const resume = findCourseResume([row(first, first.steps.map(s => s.id))], allCourseLessons, courseTrackList)!;
  assert.equal(resume.lastLessonSlug, first.slug);
  assert.ok(resume.href.startsWith(`/learn/${second.slug}?activity=`));
  assert.equal(resume.action, 'Start next lesson');
});

test('completed courses offer review, and unavailable lessons or unrelated tracks never become resume links', () => {
  const lessons = [first];
  assert.equal(findCourseResume([row(first, first.steps.map(s => s.id))], lessons, courseTrackList)?.action, 'Review lesson');
  assert.equal(findCourseResume([row()], allCourseLessons, courseTrackList, ['hsk-1']), null);
  assert.equal(findCourseResume([{...row(), lessonSlug: 'removed'}], allCourseLessons, courseTrackList), null);
  assert.equal(findCourseResume([row(first, ['invalid-stamp'])], allCourseLessons, courseTrackList), null);
  assert.equal(findCourseResume([], allCourseLessons, courseTrackList), null);
});


test('opening a lesson with zero stamps still creates a direct resume link', () => {
  const resume = findCourseResume([row(first, [])], allCourseLessons, courseTrackList)!;
  assert.equal(resume.lastLessonSlug, first.slug);
  assert.equal(resume.completed, 0);
  assert.equal(resume.href, `/learn/${first.slug}?activity=${encodeURIComponent(first.steps[0].id)}`);
});

test('the bookshelf shows a single start action before any progress exists', async () => {
  const React = await import('react');
  Object.assign(globalThis, { React });
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { ContinueLearning } = await import('../components/learn/ContinueLearning');
  const nextAction = {
    title: first.title,
    detail: 'HSK 2 · Lesson 1',
    href: `/learn/${first.slug}`,
    action: 'Start lesson',
  };
  const html = renderToStaticMarkup(React.createElement(ContinueLearning, { nextAction, dark: true }));
  assert.match(html, /Continue Learning/);
  assert.match(html, /Start lesson/);
  assert.ok(html.includes(`href="${nextAction.href}"`));
  assert.equal(html.split(`href="${nextAction.href}"`).length - 1, 1);
  assert.match(html, /href="\/learn\/quick-review"/);
});
