import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import esmock from "esmock";
import { characterLabCatalogue, type CharacterLabEntry } from "../lib/character-lab-corpus";

test("the twelfth authored HSK 1 lesson links to its own writing set and all lessons remain available", async () => {
  const lesson = JSON.parse(fs.readFileSync("content/course/hsk-1/lessons/lesson-12.json", "utf8")) as {
    slug: string; title: string; characters: Array<{ hanzi: string }>; steps: Array<{ id: string; kind: string }>;
  };
  const activity = lesson.steps.find(step => step.kind === "characters")!.id;
  const original = Object.getOwnPropertyDescriptor(globalThis, "React");
  Object.assign(globalThis, { React });
  try {
    const flags = { isClerkConfigured: () => true, isDatabaseConfigured: () => false };
    let identity: string | null = "character-lab-fixture";
    const clerk = { auth: async () => ({ userId: identity }) };
    const LessonProbe = () => null;
    const lessonPage = await esmock.strict(path.resolve("app/learn/[slug]/page.tsx"), {
      "@clerk/nextjs/server": clerk,
      [path.resolve("lib/env-flags.ts")]: flags,
      [path.resolve("components/learn/LessonStudio.tsx")]: { LessonStudio: LessonProbe },
      [path.resolve("components/learn/learn.css")]: {},
    });
    const lessonTree = await lessonPage.default({ params: Promise.resolve({ slug: lesson.slug }), searchParams: Promise.resolve({ activity }) });
    assert.equal(lessonTree.props.children.type, LessonProbe);
    assert.equal(lessonTree.props.children.props.hasCharacterLabSet, true);
    assert.equal(lessonTree.props.children.props.initialActivity, activity);

    let menu: { value: string; options: Array<{ value: string; label: string }> } | undefined;
    const rendered: string[] = [];
    const exp = await esmock.strict(path.resolve("components/character-lab/CharacterLabExperience.tsx"), {
      [path.resolve("components/ui/SelectField.tsx")]: { SelectField: (props: NonNullable<typeof menu>) => { if ((props as { name?: string }).name === "lesson") menu = props; return null; } },
      [path.resolve("components/character-lab/CharacterPracticePad.tsx")]: { CharacterPracticePad: () => null },
      [path.resolve("components/character-lab/CharacterBrowseCard.tsx")]: {
        CharacterBrowseCard: ({ character }: { character: CharacterLabEntry }) => { rendered.push(character.hanzi); return null; },
      },
    });
    const lab = await esmock.strict(path.resolve("app/learn/characters/page.tsx"), {
      "@clerk/nextjs/server": clerk,
      "next/navigation": { redirect: (url: string) => { throw Error(url); } },
      [path.resolve("lib/env-flags.ts")]: flags,
      [path.resolve("lib/clerk-user-sync.ts")]: { syncCurrentClerkUser: () => { throw Error("Unexpected database use"); } },
      [path.resolve("components/character-lab/CharacterLabExperience.tsx")]: { CharacterLabExperience: exp.CharacterLabExperience },
      [path.resolve("components/character-lab/character-lab.css")]: {},
      [path.resolve("components/character-lab/character-script-comparison.css")]: {},
    });
    async function open(scope?: string) {
      rendered.length = 0;
      return renderToStaticMarkup(await lab.default({ searchParams: Promise.resolve({ lesson: scope }) }));
    }
    const scope = characterLabCatalogue.filter(character => character.lessonSlugs.includes(lesson.slug));
    const scopedHtml = await open(lesson.slug);
    assert.deepEqual(rendered, scope.map(character => character.hanzi));
    assert.ok(lesson.characters.every(character => rendered.includes(character.hanzi)));
    assert.ok(scopedHtml.includes(lesson.title.replaceAll("&", "&amp;")));
    assert.equal(menu?.value, lesson.slug);
    assert.equal(menu?.options.at(-1)?.label, `12. ${lesson.title}`);

    const overview = await open();
    assert.equal(rendered.length, 48);
    assert.equal(menu?.value, "");
    assert.equal(menu?.options[0]?.label, "All HSK 1 characters");
    assert.equal(menu?.options.length, 13); // All plus each of the twelve authored lessons.
    assert.match(overview, /48 of 174 characters/);

    identity = null;
    const returnTo = `/learn/characters?lesson=${encodeURIComponent(lesson.slug)}`;
    await assert.rejects(() => open(lesson.slug), { message: `/sign-in?redirect_url=${encodeURIComponent(returnTo)}` });
  } finally {
    if (original) Object.defineProperty(globalThis, "React", original);
    else Reflect.deleteProperty(globalThis, "React");
  }
});
