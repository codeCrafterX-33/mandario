import assert from 'node:assert/strict';
import test from 'node:test';
import { courseTracks, type ChineseLesson } from '../lib/chinese-course';
import { buildPublishedCourseCatalog } from '../lib/published-course-catalog';

const track = courseTracks['hsk-1'];
const original = track.lessons[0];
const updated = {...original, title:'A published title', subtitle:'Updated lesson description.'};
function fresh(): ChineseLesson {
  const {listening, listeningEpisodes, ...lesson} = track.lessons[0];
  void listening; void listeningEpisodes;
  return {...lesson, slug:'a-new-published-lesson', number:13, unitNumber:3, title:'At the museum'};
}
const row = (content: ChineseLesson, publishedRevisionId: string | null = 'revision-id') => ({
  slug:content.slug, trackId:content.trackId!, lessonNumber:content.number, unitNumber:content.unitNumber, publishedRevisionId, content,
});

test('only a marked, complete published snapshot replaces a bundle; imported rows and drafts never surface', () => {
  const prior = buildPublishedCourseCatalog([row(updated, null)]);
  assert.equal(prior.findLesson(original.slug)?.title, original.title);
  const bad = buildPublishedCourseCatalog([{...row(updated), content:{title:'Partial imported row'}}, {...row(fresh()), trackId:'hsk-2'}]);
  assert.equal(bad.findLesson(original.slug)?.title, original.title);
  assert.equal(bad.findLesson(fresh().slug), undefined);
  const catalog = buildPublishedCourseCatalog([row(updated)]);
  assert.equal(catalog.findLesson(original.slug)?.title, updated.title);
  assert.equal(catalog.tracks['hsk-1'].units[0].lessons[0].title, updated.title);
  assert.equal(track.units[0].lessons[0].title, original.title);
});

test('newly published lessons are reachable from the same shelf, ordered next link, and step allowlist', () => {
  const extra = fresh(), catalog = buildPublishedCourseCatalog([row(extra)]);
  const last = track.lessons.at(-1)!;
  assert.equal(catalog.nextLesson(last.slug)?.slug, extra.slug);
  assert.equal(catalog.tracks['hsk-1'].units.at(-1)!.lessons.at(-1)!.slug, extra.slug);
  assert.equal(catalog.findLesson(extra.slug)?.steps[0].id, extra.steps[0].id);
  assert.equal(catalog.nextLesson(extra.slug), undefined);
  assert.equal(buildPublishedCourseCatalog([row(extra, null)]).findLesson(extra.slug), undefined);
});

test('profile progress, note lesson choices, and word-practice link agree on a newly published lesson', async () => {
  const {summarizeCourseLearningProgress} = await import('../lib/learning-progress-summary');
  const {parsePersonalNote} = await import('../lib/personal-study-note');
  const extra = fresh();
  const catalog = buildPublishedCourseCatalog([row(extra)]);
  const result = summarizeCourseLearningProgress([{lessonSlug:extra.slug,completedSteps:[extra.steps[0].id]}], catalog.trackList);
  assert.equal(result.tracks.find(t => t.id === 'hsk-1')?.resumeLesson?.slug, extra.slug);
  assert.equal(parsePersonalNote({id:'example-note',title:'A note',content:'New words',lessonSlug:extra.slug}, slug => !!catalog.findLesson(slug)).lessonSlug, extra.slug);
  assert.equal(catalog.vocabularyDeckMatches(extra.slug), false);
  assert.equal(catalog.vocabularyDeckMatches(original.slug), true);
  const revised = {...original, words:original.words.map((w,i)=>i ? w : {...w,meaning:'A newer definition'})};
  assert.equal(buildPublishedCourseCatalog([row(revised)]).vocabularyDeckMatches(original.slug), false);
});

test('adding a lesson to an earlier unit follows the same order on the roadmap, next button and resume action', async () => {
  const {findCourseResume} = await import('../lib/course-resume');
  const extra = {...fresh(),unitNumber:1}, catalog = buildPublishedCourseCatalog([row(extra)]);
  const lastOfUnit = track.lessons.filter(l => l.unitNumber === 1).at(-1)!;
  const nextUnit = track.lessons.find(l => l.unitNumber === 2)!;
  assert.equal(catalog.nextLesson(lastOfUnit.slug)?.slug, extra.slug);
  assert.equal(catalog.nextLesson(extra.slug)?.slug, nextUnit.slug);
  const finished = (l:ChineseLesson) => [{lessonSlug:l.slug,completedSteps:l.steps.map(s => s.id), updatedAt:new Date(0)}];
  assert.equal(findCourseResume(finished(lastOfUnit),catalog.lessons,catalog.trackList)?.lessonTitle, extra.title);
  assert.equal(findCourseResume(finished(extra),catalog.lessons,catalog.trackList)?.lessonTitle, nextUnit.title);
  assert.deepEqual([...catalog.publishedSlugs], [extra.slug]);
});

test('a subsequent bundle may add steps without silently replacing the approved editorial snapshot', () => {
  const approved = structuredClone(updated);
  original.steps.push({...original.steps[0], id:'activity-added-in-next-edition'});
  try {
    const catalog = buildPublishedCourseCatalog([row(approved)]);
    assert.equal(catalog.findLesson(original.slug)?.title, approved.title);
    assert.deepEqual(catalog.findLesson(original.slug)?.steps, approved.steps);
    assert.ok(catalog.publishedSlugs.has(original.slug));
  } finally { original.steps.pop(); }
});

test('a withdrawn editor-created slug stays off a later course shelf, and a deliberate republication restores it', () => {
  const withdrawn=[original.slug]; // simulate a later bundle that has since acquired the slug
  const catalog=buildPublishedCourseCatalog([], withdrawn);
  assert.equal(catalog.findLesson(original.slug),undefined);
  assert.ok(!catalog.tracks['hsk-1'].lessons.some(l=>l.slug===original.slug));
  assert.ok(!catalog.tracks['hsk-1'].units.some(u=>u.lessons.some(l=>l.slug===original.slug)));
  assert.equal(buildPublishedCourseCatalog([row(updated)],withdrawn).findLesson(original.slug)?.title,updated.title);
});
