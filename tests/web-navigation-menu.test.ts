import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";
import esmock from "esmock";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

Object.assign(globalThis, { React });

async function menu(pathname: string, state: "signed-out" | "student" | "admin" | "loading") {
  const user = state === "student" || state === "admin" ? {
    fullName: "Test learner", primaryEmailAddress: { emailAddress: "test@example.com" },
    publicMetadata: { role: state },
  } : null;
  const { LithoHeader } = await esmock.strict(resolve("components/litho/LithoHeader.tsx"), {
    "next/navigation": { usePathname: () => pathname },
    "@clerk/nextjs": {
      useUser: () => ({ user, isLoaded: state !== "loading" }),
      useClerk: () => ({ signOut: assert.fail }),
    },
    gsap: {},
    [resolve("components/litho/litho-header.css")]: {},
  });
  const header = renderToStaticMarkup(React.createElement(LithoHeader, { clerkEnabled: true }));
  const dropdown = header.split('class="litho-dropdown"')[1].split('class="litho-close"')[0];
  const groups = new Map<string, [string, string][]>();
  for (const [, id, name, contents] of dropdown.matchAll(/<h2[^>]* id="([^"]+)">([^<]+)<\/h2>(.*?)<\/ul>/g)) {
    assert.ok(contents.includes('aria-labelledby="' + id + '"'));
    groups.set(name, Array.from(contents.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g),
      ([, href, label]) => [label.replace(/<[^>]+>/g, ""), href]));
  }
  return { dropdown, groups };
}

const practice = [
  ["HSK Exams", "/hsk-exams"], ["Quizzes", "/quizzes"],
  ["Quick Review", "/learn/quick-review"], ["Lesson Revision", "/learn/revision"],
];

test("the signed-in menu exposes the full practice and personal study sections in app order", async () => {
  const { dropdown, groups } = await menu("/learn/revision", "student");
  assert.deepEqual([...groups.keys()], ["Learn", "Practice", "Your learning", "Account"]);
  assert.deepEqual(groups.get("Learn"), [
    ["Home", "/"], ["Learn Chinese", "/learn"], ["Mini-courses", "/learn/mini-courses"], ["Listening Lab", "/learn/hsk/listening"],
    ["Character Lab", "/learn/characters"], ["Vocabulary", "/vocabulary"],
  ]);
  assert.deepEqual(groups.get("Practice"), practice);
  assert.deepEqual(groups.get("Your learning"), [
    ["Your progress", "/profile/progress"], ["Learning goal", "/profile#learning-goal-heading"],
    ["Review queue", "/profile/review"], ["Study notes", "/profile/notes"],
  ]);
  assert.deepEqual(groups.get("Account"), [["Account settings", "/profile/settings"]]);
  assert.match(dropdown, /aria-current="page"[^>]*href="\/learn\/revision"/);
  assert.equal(dropdown.match(/href="\/profile"/g)?.length, 1);
  assert.match(dropdown, /Learning Dashboard/);
  assert.match(dropdown, /Log out/);
  assert.doesNotMatch(dropdown, /\/admin|\/sign-in|\/sign-up/);
});

test("signed-out learners retain home sections and public auth links but no private tools", async () => {
  const { dropdown, groups } = await menu("/", "signed-out");
  assert.deepEqual([...groups.keys()], ["Learn", "Practice", "Account"]);
  assert.deepEqual(groups.get("Practice"), practice);
  assert.deepEqual(groups.get("Learn")?.slice(-2), [["Curriculum", "#craft"], ["HSK Pathway", "#guild"]]);
  assert.deepEqual(groups.get("Account"), [["Sign in", "/sign-in"], ["Join", "/sign-up"]]);
  assert.doesNotMatch(dropdown, /\/profile|\/admin|Log out/);
});

test("auth loading does not expose private or signed-out actions, and only admins see Admin dashboard", async () => {
  const loading = await menu("/hsk-exams", "loading");
  assert.match(loading.dropdown, /Loading account/);
  assert.doesNotMatch(loading.dropdown, /\/sign-in|\/sign-up|\/profile|\/admin|Log out/);
  const admin = await menu("/hsk-exams", "admin");
  assert.deepEqual(admin.groups.get("Account"), [["Account settings", "/profile/settings"], ["Admin dashboard", "/admin"]]);
});
