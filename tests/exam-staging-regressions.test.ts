import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import esmock from "esmock";
import { createQuestionSnapshot } from "../lib/exam-question-snapshot";
import type { StoredQuestion } from "../lib/exam-questions";
import type { PaperConfig } from "../lib/hsk-paper";

const questions: StoredQuestion[] = ["LISTENING", "READING"].map((section, i) => ({
  id: `test-q0${i+1}`, section: section as StoredQuestion["section"], questionText: "Choose", pinyin: null, englishTranslation: null,
  audioUrl: null, optionA: "A", optionB: "B", optionC: "", optionD: "", optionE: "", correctAnswer: "B", explanation: "B",
}));
const paper: PaperConfig = { code:"test", audioUrl:"/api/exam-media/test/listening.mp3", listeningSeconds:5, transferSeconds:5, readingSeconds:300 };
async function examFixture(pastListening = false) {
  const startedAt = new Date(Date.now() - (pastListening ? 15_000 : 0));
  const expiresAt = new Date(startedAt.getTime() + 310_000);
  const row = { id:"practice", userId:"learner", exam:{id:"exam"}, status:"IN_PROGRESS", progressRevision:0,
    currentQuestionIndex:0, reviewQuestionIds:[] as number[], answers:{} as Record<number,number>,
    durationSeconds:310, startedAt, expiresAt, questionSnapshot:createQuestionSnapshot(questions,paper) };
  const actions = await esmock.strict(resolve("app/exam/[slug]/attempt/actions.ts"), {
    "@clerk/nextjs/server":{auth:async()=>({userId:row.userId})},
    [resolve("lib/course-membership.ts")]:{canAccessLearningLibrary:async()=>true},
    [resolve("lib/exam-finalization.ts")]:{finalizeExpiredAttempt:async()=>{throw Error("unexpected expiry")}},
    [resolve("lib/prismadb.ts")]:{prismadb:{examAttempt:{
      findFirst:async()=>structuredClone(row),
      updateMany:async({where,data}:{where:Partial<typeof row>;data:Partial<typeof row>})=>{
        if (where.id!==row.id || where.userId!==row.userId || where.status!==row.status || where.progressRevision!==row.progressRevision) return {count:0};
        Object.assign(row,data); return {count:1};
      },
    }}},
  });
  return {actions, row, input:(baseRevision:number, progressRevision:number, selectedAnswers:Record<number,number>)=>({
    id:row.id, expiresAt:expiresAt.toISOString(), currentQuestionIndex:0, reviewQuestionIds:[], selectedAnswers, baseRevision, progressRevision,
  })};
}
test("stale tabs cannot replace or submit newer answers; unrelated answers survive deliberate reconciliation", async () => {
  const {actions,row,input} = await examFixture();
  assert.equal((await actions.saveAttemptProgress(input(0,1,{1:1}))).accepted,true);
  for (const [method,nonce] of [["saveAttemptProgress",1],["saveAttemptProgress",2],["submitAttempt",3]] as const) {
    const response = await actions[method](input(0,nonce,{2:0}));
    assert.equal(response.accepted,false);
    assert.deepEqual(response.savedState?.selectedAnswers,{1:1});
    assert.equal(row.progressRevision,1);
    assert.equal(row.status,"IN_PROGRESS");
  }
  // A retry is permitted only after reconciling with the authoritative revision.
  assert.equal((await actions.submitAttempt(input(1,2,{1:1,2:0}))).accepted,true);
  assert.deepEqual(row.answers,{1:1,2:0});
});
test("a save after listening closes names rejected answers and returns the exact saved values", async () => {
  const {actions,row,input} = await examFixture(true);
  row.answers={1:1};
  const response=await actions.saveAttemptProgress(input(0,1,{1:0,2:1}));
  assert.equal(response.accepted,true);
  assert.deepEqual(response.rejectedQuestionIds,[1]);
  assert.deepEqual(response.savedState.selectedAnswers,{1:1,2:1});
  assert.deepEqual(row.answers,response.savedState.selectedAnswers);
});
test("final submit with a changed locked answer allows review before finalizing the corrected sheet", async () => {
  const {actions,row,input} = await examFixture(true);
  row.answers={1:0};
  const response=await actions.submitAttempt(input(0,1,{1:1,2:1}));
  assert.equal(response.status,"IN_PROGRESS");
  assert.deepEqual(response.rejectedQuestionIds,[1]);
  assert.deepEqual(row.answers,{1:0,2:1});
  const done=await actions.submitAttempt(input(1,2,row.answers));
  assert.equal(done.status,"SUBMITTED");
});
test("paper briefing names the actual sections in all 37 bundled HSK 5/6 papers", async () => {
  const { paperSectionLabel } = await import("../lib/hsk-paper");
  let count=0;
  for (const dir of readdirSync("content/exams")) {
    let data;
    try { data=JSON.parse(readFileSync(resolve("content/exams",dir,"paper.json"),"utf8")); } catch { continue; }
    if (!/^hsk-[56]-/.test(data.slug)) continue;
    assert.equal(paperSectionLabel(data.questions.map((q:{section:string})=>q.section)), "Listening and reading practice");
    count++;
  }
  assert.equal(count,37);
  assert.equal(paperSectionLabel(["LISTENING","READING","WRITING"]), "Listening, reading and writing practice");
  assert.equal(paperSectionLabel(["READING"]), "Reading practice");
});
test("after a conflict, adding local answers fills blanks without replacing already saved answers",async()=>{
  const { reconcileExamAnswers } = await import("../lib/exam-attempt-storage");
  const saved={currentQuestionIndex:1,reviewQuestionIds:[2],selectedAnswers:{1:0,2:1}};
  const local={currentQuestionIndex:0,reviewQuestionIds:[2,3],selectedAnswers:{1:1,3:"text"}};
  assert.deepEqual(reconcileExamAnswers(saved,local,[3]),{currentQuestionIndex:0,reviewQuestionIds:[2,3],selectedAnswers:{1:0,2:1,3:"text"}});
});
test("reconciliation reapplies only explicitly selected device answers over the latest saved sheet",async()=>{
  const { reconcileExamAnswers } = await import("../lib/exam-attempt-storage");
  const saved={currentQuestionIndex:0,reviewQuestionIds:[2],selectedAnswers:{1:1,3:1}};
  const local={currentQuestionIndex:1,reviewQuestionIds:[1],selectedAnswers:{1:0,2:"字",3:0}};
  assert.deepEqual(reconcileExamAnswers(saved,local,[1,2]),
    {currentQuestionIndex:1,reviewQuestionIds:[1,2],selectedAnswers:{1:0,2:"字",3:1}});
});
