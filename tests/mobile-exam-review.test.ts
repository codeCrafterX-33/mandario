import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import esmock from "esmock";

const question = {
  id: 61, databaseId: "q61", section: "READING", status: "incorrect",
  question: "Choose the answer", pinyin: "chá", options: ["coffee", "tea"], correctAnswer: 1,
  presentation: { body: [{ text: "甲" }, { text: "乙" }], statement: [{ text: "丙" }] },
  explanation: "Tea is correct.",
};
const attempt = {
  id: "paper", title: "Mock", slug: "quiz", level: 2, flags: [], percentage: 0,
  review: { questions: [question], sections: [], reviewCount: 0 },
  practice: new Map([["q61", { nextReviewAt: new Date("2027-03-04T00:00:00Z") }]]),
};
const deps = {
  [resolve("lib/mobile-api.ts")]: {
    requireMobileUserId: async () => "learner", mobileJson: (body: unknown, status = 200) => Response.json(body, { status }),
    mobileErrorResponse: (e: unknown) => { throw e; },
  },
  [resolve("lib/completed-exam-practice.ts")]: {
    completedExamPractice: async (userId: string, where: { id?: string }) => {
      assert.equal(userId, "learner");
      return where.id && where.id !== "paper" ? [] : [attempt];
    },
  },
};

test("mobile completed results attach web recommendations and only matching bilingual evidence", async () => {
  const route = await esmock.strict(resolve("app/api/mobile/results/[attemptId]/route.ts"), {
    ...deps,
    [resolve("lib/hsk-answer-review.ts")]: { answerReviewFor: (q: typeof question) => q === question ? { guide: "Guide" } : undefined },
    [resolve("lib/exam-practice.ts")]: {
      examPracticeAction: (level: number, questions: unknown[]) => {
        assert.equal(level, 2);
        assert.deepEqual(questions, [question]);
        return { href: "/learn/hsk/listening?track=hsk-2" };
      },
    },
  });
  const get = (attemptId: string) => route.GET(new Request("https://example.test"), { params: Promise.resolve({ attemptId }) });
  assert.equal((await get("other")).status, 404);
  const { result } = await (await get("paper")).json();
  assert.equal(result.nextPractice.href, "/learn/hsk/listening?track=hsk-2");
  assert.deepEqual(result.answerReviews, { q61: { guide: "Guide" } });
});

test("mobile review queue carries question identity, answer and practice schedule", async () => {
  const route = await esmock.strict(resolve("app/api/mobile/profile/review/route.ts"), deps);
  const { items } = await (await route.GET(new Request("https://example.test"))).json();
  assert.equal(items[0].id, 61);
  assert.equal(items[0].reason, "Incorrect");
  assert.equal(items[0].body, "甲乙");
  assert.equal(items[0].statement, "丙");
  assert.equal(items[0].answer, "tea");
  assert.equal(items[0].nextReviewAt, "2027-03-04T00:00:00.000Z");
});
