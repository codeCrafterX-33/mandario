import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import * as React from "react";
import esmock from "esmock";
import { studyNoteDraftKey } from "../lib/study-note-draft";

type Props = {
  children?: React.ReactNode; onClick?: () => void;
  onSubmit?: (event: { preventDefault(): void; nativeEvent: { submitter: { getAttribute(): string } } }) => void;
};
function nodes(node: React.ReactNode): React.ReactElement<Props>[] {
  if (Array.isArray(node)) return node.flatMap(nodes);
  return React.isValidElement<Props>(node) ? [node, ...nodes(node.props.children)] : [];
}
function labels(node: React.ReactNode): string {
  if (Array.isArray(node)) return node.map(labels).join("");
  return React.isValidElement<Props>(node) ? labels(node.props.children) : typeof node === "string" ? node : "";
}

test("a stale save-as-copy retains the author's draft, hides private content and can retry only for that account", async () => {
  const owner = "learner-a", other = "learner-b";
  const saved = { id: "note-1", title: "Original private title", content: "Original private body", lessonSlug: null, revision: 2 };
  const draft = { id: "", title: "Private draft title", content: "Private draft body", lesson: "", editing: { ...saved, revision: 1 } };
  const draftKey = studyNoteDraftKey(owner, saved.id, "")!;
  const storage = new Map([[draftKey, JSON.stringify(draft)]]);
  const globals = new Map(["React", "sessionStorage", "window", "fetch"].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  let active = owner, serverAccount = other;
  const writes: { accountId: string; note: { content: string; id: string } }[] = [];
  const slots = new Map<number, unknown>();
  let cursor = 0;
  const effects: (() => void)[] = [];
  Object.assign(globalThis, {
    React,
    sessionStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v), removeItem: (k: string) => storage.delete(k) },
    window: { addEventListener() {}, removeEventListener() {} },
    fetch: async (_url: string, request: RequestInit) => {
      assert.equal(request.method, "POST");
      const output = JSON.parse(String(request.body)); writes.push(output);
      return output.accountId === serverAccount ? Response.json({ saved: true }) : Response.json({ code: "ACCOUNT_CHANGED", error: "Your account changed." }, { status: 403 });
    },
  });
  try {
    const { StudyNotes } = await esmock.strict(path.resolve("components/study/StudyNotes.tsx"), {
      react: {
        useId: () => `test-${cursor++}`,
        useState(initial: unknown) {
          const slot = cursor++;
          if (!slots.has(slot)) slots.set(slot, typeof initial === "function" ? initial() : initial);
          return [slots.get(slot), (v: unknown) => slots.set(slot, typeof v === "function" ? v(slots.get(slot)) : v)];
        },
        useEffect(fn: () => void, deps: unknown[]) {
          const slot = cursor++, prev = slots.get(slot) as unknown[] | undefined;
          if (!prev || !deps.every((d, i) => d === prev[i])) { slots.set(slot, deps); effects.push(fn); }
        },
      },
      "@clerk/nextjs": { useAuth: () => ({ isLoaded: true, userId: active }) },
      "next/navigation": { useRouter: () => ({ refresh() {}, push() {} }) },
      "next/link": { default: () => null },
      [path.resolve("components/ui/SelectField.tsx")]: { SelectField: () => null },
      [path.resolve("components/study/StudyBook.tsx")]: { StudyBook: () => null },
      [path.resolve("components/study/NoteReader.tsx")]: { NoteReader: () => null },
    });
    function render() {
      cursor = 0;
      let tree: React.ReactNode = StudyNotes({ userId: owner, detail: true, enabled: true, notes: [saved], lessons: [], initialLesson: "", page: 1, pageCount: 1, totalNotes: 1 });
      while (React.isValidElement(tree) && typeof tree.type === "function") tree = (tree.type as (props: unknown) => React.ReactNode)(tree.props);
      effects.splice(0).forEach(fn => fn());
      return tree;
    }
    render(); render();
    const form = nodes(render()).find(n => n.type === "form");
    assert.ok(form?.props.onSubmit);
    form.props.onSubmit({ preventDefault() {}, nativeEvent: { submitter: { getAttribute: () => "copy" } } });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(writes.length, 1);
    assert.equal(writes[0].accountId, owner);
    assert.equal(writes[0].note.content, draft.content);
    assert.notEqual(writes[0].note.id, saved.id);
    assert.equal("content" in writes[0], false, "a previous server should see no unbound note payload");

    active = other;
    const masked = render();
    assert.match(labels(masked), /account changed/i);
    assert.doesNotMatch(labels(masked), /private/i);
    assert.equal(nodes(masked).some(n => n.type === "form" || n.type === "button"), false);
    assert.equal(JSON.parse(storage.get(draftKey)!).content, draft.content);
    assert.equal(storage.has(studyNoteDraftKey(other, saved.id, "")!), false);

    active = serverAccount = owner;
    const retry = nodes(render()).find(n => n.type === "button" && labels(n) === "Retry save");
    assert.ok(retry?.props.onClick);
    retry.props.onClick();
    await new Promise(resolve => setImmediate(resolve));
    render(); render();
    assert.deepEqual(writes[1], writes[0]);
    assert.equal(storage.has(draftKey), false);
  } finally {
    for (const [key, descriptor] of globals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
