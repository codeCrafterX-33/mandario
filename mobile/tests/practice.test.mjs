import assert from "node:assert/strict";
import test from "node:test";
import { loadModule } from "./study-screen-host.mjs";

test("practice stays per account, counts each item once, and handles local midnight and missed days", async () => {
  const store = new Map();
  const { practice } = loadModule("../src/features/home/practice.ts", {
    "@react-native-async-storage/async-storage": {
      getItem: async key => store.get(key), setItem: async (key, value) => store.set(key, value),
    },
  });
  const log = (day, change) => practice("a", change, new Date(2026, 0, day));
  await Promise.all([log(0, { item: "a" }), log(0, { item: "a" }), log(0, { item: "b" }), log(0, { goal: 10 })]);
  assert.equal((await log(1)).streak, 1);
  const result = await log(1, { item: "a" });
  assert.equal(result.goal, 10);
  assert.equal(result.streak, 2);
  assert.deepEqual(result.week.map(day => day.count), [0,0,0,0,0,2,1]);
  assert.equal((await log(3)).streak, 0);
  assert.equal((await log(3, { item: "a" })).streak, 1);
  const other = await practice("b", undefined, new Date(2026,0,1));
  assert.equal(other.goal, 5);
  assert.equal(other.streak, 0);
});
