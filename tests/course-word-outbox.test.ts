import test from 'node:test';
import assert from 'node:assert/strict';
import { CourseWordOutbox, applyCourseWordWrites, type CourseWordWrite } from '../lib/course-word-outbox';

function memoryStorage() {
  const entries = new Map<string, string>();
  return {
    get length() { return entries.size; },
    key: (i: number) => [...entries.keys()][i] ?? null,
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => { entries.set(key, value); },
    removeItem: (key: string) => { entries.delete(key); },
  };
}
const word = { hanzi: '你好', pinyin: 'nǐ hǎo', meaning: 'hello' };
const save = { type: 'word', action: 'save', word } as const;
const remove = { ...save, action: 'remove' } as const;

test('Word Bank pending changes survive remount, never cross accounts, and clear after acknowledgement', async () => {
  const storage = memoryStorage();
  const first = new CourseWordOutbox('learner-a', () => storage);
  first.enqueue(save);
  await assert.rejects(() => first.flush(async () => { throw new Error('offline'); }), /offline/);
  assert.deepEqual(new CourseWordOutbox('learner-b', () => storage).pending(), []);
  const fresh = new CourseWordOutbox('learner-a', () => storage);
  assert.deepEqual(applyCourseWordWrites([], fresh.pending()), [word]);
  const sent: unknown[] = [];
  await fresh.flush(async write => { sent.push(write); });
  assert.deepEqual(sent, [save]);
  assert.deepEqual(fresh.pending(), []);
});

test('an in-flight acknowledgement does not discard a newer removable edit', async () => {
  const outbox = new CourseWordOutbox('learner-a', () => memoryStorageRef);
  const memoryStorageRef = memoryStorage();
  outbox.enqueue(save);
  const sent: unknown[] = [];
  await outbox.flush(async write => {
    sent.push(write);
    if (write.action === 'save') {
      outbox.enqueue(remove);
      assert.deepEqual(applyCourseWordWrites([word], outbox.pending()), []);
    }
  });
  assert.deepEqual(sent, [save, remove]);
  assert.deepEqual(outbox.pending(), []);
});

test('disabled storage keeps a retryable pending edit in memory', async () => {
  const outbox = new CourseWordOutbox('learner-a', () => { throw new Error('blocked'); });
  outbox.enqueue(save);
  assert.deepEqual(outbox.pending(), [save]);
  await outbox.flush(async () => {});
  assert.deepEqual(outbox.pending(), []);
});

test('remounts share a drain even when the browser does not provide Web Locks', async () => {
  const storage = memoryStorage();
  const old = new CourseWordOutbox('learner-a', () => storage);
  const fresh = new CourseWordOutbox('learner-a', () => storage);
  const sent: string[] = [];
  let finishSave!: () => void;
  const send = async (write: Parameters<typeof old.enqueue>[0]) => {
    if (write.action === 'save') await new Promise<void>(resolve => { finishSave = resolve; });
    sent.push(write.action);
  };
  old.enqueue(save);
  const firstDrain = old.flush(send);
  fresh.enqueue(remove);
  const secondDrain = fresh.flush(send);
  await new Promise(resolve => setImmediate(resolve));
  const beforeSaveSettled = [...sent];
  finishSave();
  await Promise.all([firstDrain, secondDrain]);
  assert.deepEqual(beforeSaveSettled, []);
  assert.deepEqual(sent, ['save', 'remove']);
  assert.deepEqual(fresh.pending(), []);
});

test('a queued removal frees capacity even after an earlier add was refused; same-word toggles still coalesce', async () => {
  const storage = memoryStorage();
  const outbox = new CourseWordOutbox('learner', () => storage);
  const words = new Set(['茶']);
  const send = async (w: CourseWordWrite) => {
    if (w.action === 'remove') { words.delete(w.word.hanzi); return; }
    if (words.size >= 1 && !words.has(w.word.hanzi)) throw new Error('Word Bank full');
    words.add(w.word.hanzi);
  };
  outbox.enqueue(save);
  await assert.rejects(outbox.flush(send), /full/);
  outbox.enqueue({ ...remove, word: { ...word, hanzi: '茶' } });
  await outbox.flush(send);
  assert.deepEqual([...words], [word.hanzi]);
  assert.deepEqual(outbox.pending(), []);
});

test('a removal queued while a full-bank add is in flight still gets drained',async()=>{
  const local=memoryStorage(), q=new CourseWordOutbox('A',()=>local);
  const tea={...remove,word:{...word,hanzi:'茶'}};
  q.enqueue(save);
  let occupied=true, first=true;
  const sent:string[]=[];
  await q.flush(async action=>{
    sent.push(action.action);
    if(action.action==='remove'){occupied=false;return}
    if(first){first=false;q.enqueue(tea)}
    if(occupied)throw Error('full');
  });
  assert.deepEqual(sent,['save','remove','save']);
  assert.deepEqual(q.pending(),[]);
});
