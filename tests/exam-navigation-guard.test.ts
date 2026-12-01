import assert from "node:assert/strict";
import test from "node:test";
import { guardExamBack } from "../lib/exam-navigation-guard";

function setup(active = true) {
  const navigation = new EventTarget() as EventTarget & { traverseTo(key: string): void };
  const traversals: string[] = [];
  navigation.traverseTo = key => { traversals.push(key); };
  let leave: (() => void) | undefined;
  const cleanup = guardExamBack({ navigation } as unknown as Window, () => active, callback => { leave = callback; });
  const back = () => {
    const event = new Event("navigate", { cancelable: true });
    Object.assign(event, { navigationType: "traverse", canIntercept: true, destination: { key: "previous" } });
    navigation.dispatchEvent(event);
    return event;
  };
  return { back, traversals, confirm: () => leave?.(), cleanup };
}

test("Back waits for confirmation, and staying permits another Back prompt", () => {
  const guard = setup();
  assert.equal(guard.back().defaultPrevented, true);
  assert.deepEqual(guard.traversals, []);
  assert.equal(guard.back().defaultPrevented, true);
  guard.confirm();
  assert.deepEqual(guard.traversals, ["previous"]);
  assert.equal(guard.back().defaultPrevented, false);
  guard.cleanup();
});
test("finished exams and removed guards do not block history", () => {
  const inactive = setup(false);
  assert.equal(inactive.back().defaultPrevented, false);
  inactive.cleanup();
  const removed = setup();
  removed.cleanup();
  assert.equal(removed.back().defaultPrevented, false);
});
