import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { test } from 'node:test';
import esmock from 'esmock';
import * as React from 'react';
import { renderToReadableStream, renderToStaticMarkup } from 'react-dom/server';
import { courseTracks } from '../lib/chinese-course';
import { placementStages } from '../lib/course-practice';

Object.assign(globalThis, { React });
const hsk = courseTracks['hsk-1'].lessons;
const noAccount = { getLearningProgressUserId: async () => null };

test('the homepage free mock and six pathway choices keep their exact destinations', async () => {
  const { MandarioLithoLanding } = await esmock.strict(resolve('components/home/MandarioLithoLanding.tsx'), {
    gsap: {}, 'gsap/ScrollTrigger': { ScrollTrigger: {} }, 'gsap/SplitText': { SplitText: {} },
    [resolve('components/litho/LithoParticleCanvas.tsx')]: { LithoParticleCanvas: () => null },
    [resolve('components/litho/useFitHeroTitle.ts')]: { useFitHeroTitle() {} },
  });
  const html = renderToStaticMarkup(React.createElement(MandarioLithoLanding));
  assert.ok(html.includes('href="/exam/free-hsk-1-mock"><span>Take a Free HSK Mock'));
  for (let level = 1; level <= 6; level++) {
    const item = html.split('>HSK ' + level + '</span>')[1]?.split('</a>')[0];
    assert.ok(item?.includes('href="/hsk-exams/level-' + level + '"'), 'HSK ' + level);
  }
});

async function trackPage(checkPending?: (html: string) => void) {
  const progress = Promise.withResolvers<void>();
  const { BookShelfHero } = await esmock.strict(resolve('components/learn/BookShelfHero.tsx'), {
    'next/navigation': { useRouter: () => ({}) },
    [resolve('components/learn/book-shelf.css')]: {},
  });
  const { CourseRoadmap } = await esmock.strict(resolve('components/learn/CourseRoadmap.tsx'), {
    [resolve('components/learn/SavedWordsDeck.tsx')]: { SavedWordsDeck: () => null },
  });
  let lessons: { lessonSlug: string; updatedAt: Date; completedSteps: string[] }[] = [];
  const { default: LearnPage } = await esmock.strict(resolve('app/learn/page.tsx'), {
    [resolve('lib/clerk-user-sync.ts')]: { getLearningProgressUserId: async () => 'fixture' },
    [resolve('lib/study-next-progress.ts')]: {
      loadStudyNextProgress: async () => {
        if (checkPending) await progress.promise;
        return { lessons, listening: null, vocabulary: null };
      },
    },
    [resolve('components/learn/BookShelfHero.tsx')]: { BookShelfHero },
    [resolve('components/learn/CourseRoadmap.tsx')]: { CourseRoadmap },
    [resolve('components/learn/CourseLibraryLanding.tsx')]: { CourseLibraryLanding: () => null },
    [resolve('components/learn/HskLevelsLanding.tsx')]: { HskLevelsLanding: () => null },
    [resolve('components/learn/learn.css')]: {}, [resolve('components/learn/course-library.css')]: {},
  });
  return async (lesson: typeof hsk[number], done = lesson.steps) => {
    lessons = [{ lessonSlug: lesson.slug, updatedAt: new Date(), completedSteps: done.map(step => step.id) }];
    const element = await LearnPage({ searchParams: Promise.resolve({ track: 'hsk-1' }) });
    const stream = await renderToReadableStream(React.createElement('html', null, React.createElement('body', null, element)));
    const reader = stream.getReader();
    const decoder = new TextDecoder();
    let html = '';
    try {
      const shell = await reader.read();
      html = decoder.decode(shell.value, { stream: true });
      checkPending?.(html);
    } finally {
      progress.resolve();
    }
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      html += decoder.decode(value, { stream: true });
    }
    // Ignore React's hydration separators between adjacent text nodes.
    return (html + decoder.decode()).replaceAll('<!-- -->', '');
  };
}

test('the signed-in shelf exposes Back before account progress and then restores the real stamps', async () => {
  const render = await trackPage(shell => {
    assert.ok(shell.includes('href="/learn?track=hsk"'));
    assert.ok(shell.includes('data-skeleton="shelf"'));
    assert.equal(shell.match(/role="status"/g)?.length, 1);
    assert.doesNotMatch(shell, /START LESSON|REVIEW LESSON|0 saved words/);
  });
  const ready = await render(hsk[1], hsk[1].steps.slice(0, 3));
  assert.ok(ready.includes('3/9 STAMPS'));
  assert.ok(ready.includes('data-skeleton="cards"'));
  assert.ok(!ready.includes('0 saved words'));
});

test('the resume card, shelf, preview and study trail agree after placement and part-way through a lesson', async () => {
  const render = await trackPage();
  const placed = placementStages()[0].items[1];
  assert.equal(placed.slug, hsk[6].slug);
  const target = hsk[7];
  for (const [step, html] of [[0, await render(hsk[6])], [2, await render(target, target.steps.slice(0, 2))]] as const) {
    const href = '/learn/' + target.slug + '?activity=' + target.steps[step].id;
    for (const section of ['learn-resume', 'bs-quick-actions', 'bs-detail', 'learn-resume-bar']) {
      const body = html.split('class="' + section + '"')[1]?.split('</a>')[section === 'learn-resume' ? 1 : 0];
      assert.ok(body?.includes('href="' + href + '"'), section + ' should link to ' + href);
    }
  }
});

test('a completed final book is labelled for review on both shelf actions', async () => {
  const render = await trackPage();
  const html = await render(hsk.at(-1)!);
  assert.ok(html.includes('REVIEW LESSON 12'));
  assert.ok(html.includes('REVIEW LESSON /'));
  assert.ok(!html.includes('START LESSON 12'));
});

test('a first five-minute review uses the same starter as the library and respects explicit HSK tracks', async () => {
  const { default: QuickReviewPage } = await esmock.strict(resolve('app/learn/quick-review/page.tsx'), {
    [resolve('lib/clerk-user-sync.ts')]: noAccount,
    [resolve('lib/prismadb.ts')]: { prismadb: {} },
    [resolve('lib/course-vocabulary.ts')]: { getCourseVocabularyGlosses: () => new Map() },
    [resolve('components/study/PracticePage.tsx')]: { PracticePage: () => null },
    [resolve('app/learn/quick-review/quick-review.tsx')]: { QuickReview: () => null },
  });
  for (const [track, expected] of [[undefined, courseTracks['elementary-1']], ['hsk', courseTracks['hsk-1']], ['hsk-2', courseTracks['hsk-2']]] as const) {
    const tree = await QuickReviewPage({ searchParams: Promise.resolve({ track }) });
    assert.equal(tree.props.children.props.lessonTitle, expected.lessons[0].title);
  }
});

test('the lesson page sends only navigation details for the following lesson', async () => {
  const { default: LessonPage } = await esmock.strict(resolve('app/learn/[slug]/page.tsx'), {
    '@clerk/nextjs/server': { auth: async () => ({ userId: 'fixture' }) },
    [resolve('lib/env-flags.ts')]: { isClerkConfigured: () => true },
    [resolve('components/learn/LessonStudio.tsx')]: { LessonStudio: () => null },
    [resolve('components/learn/learn.css')]: {},
  });
  const page = async (slug: string) => (await LessonPage({ params: Promise.resolve({ slug }) })).props.children.props;
  const { slug, title, number } = hsk[1];
  const props = await page(hsk[0].slug);
  assert.deepEqual(Object.keys(props.nextLesson).sort(), ['number', 'slug', 'title']);
  assert.deepEqual(props.nextLesson, { slug, title, number });
  assert.equal((await page(hsk.at(-1)!.slug)).nextLesson, null);
});

test('passing the checkpoint alone points to the first missing activity, not the next lesson', async () => {
  const state: unknown[] = [];
  let cursor = 0;
  const { Challenge } = await esmock.strict(resolve('components/learn/steps/Challenge.tsx'), {
    react: { useState(initial: unknown) {
      const slot = cursor++;
      if (!(slot in state)) state[slot] = initial;
      return [state[slot], (value: unknown) => { state[slot] = typeof value === 'function' ? value(state[slot]) : value; }];
    } },
    [resolve('components/mascot/LaoshiMascot.tsx')]: { LaoshiMascot: () => null },
    [resolve('components/learn/steps/shared.tsx')]: { RubyText: () => null },
  });
  const lesson = hsk[0];
  const completedSteps: string[] = [];
  let resumed = -1;
  const render = () => {
    cursor = 0;
    return Challenge({ lesson, nextLesson: hsk[1], completedSteps,
      onPass: () => completedSteps.push(lesson.steps.at(-1)!.id),
      onContinue: (index: number) => { resumed = index; } });
  };
  for (const question of lesson.questions) {
    const choices = render().props.children.find((el: React.ReactElement<{ className?: string }>) => el?.props?.className === 'learn-answers');
    choices.props.children[question.answer].props.onClick();
    render().props.children.at(-1).props.onClick();
  }
  const result = render();
  const html = renderToStaticMarkup(result);
  assert.ok(html.includes('Checkpoint passed'));
  assert.ok(!html.includes('Mission accomplished') && !html.includes('/learn/' + hsk[1].slug));
  assert.deepEqual(completedSteps, [lesson.steps.at(-1)!.id]);
  assert.ok(html.includes(lesson.steps[0].title));
  result.props.children.find((el: React.ReactElement) => el?.type === 'button').props.onClick();
  assert.equal(resumed, 0);
  completedSteps.push(lesson.steps[0].id);
  const partial = render();
  assert.ok(renderToStaticMarkup(partial).includes(lesson.steps[1].title));
  partial.props.children.find((el: React.ReactElement) => el?.type === 'button').props.onClick();
  assert.equal(resumed, 1);
  completedSteps.push(...lesson.steps.slice(1, -1).map(step => step.id));
  const complete = renderToStaticMarkup(render());
  assert.ok(complete.includes('/learn/' + hsk[1].slug));
});
