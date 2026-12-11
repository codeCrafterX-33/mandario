import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readStudyNoteDraft, studyNoteDraftConflicts, studyNoteDraftKey } from '../lib/study-note-draft';

const original = { id: 'note-1', title: 'Old title', content: 'Old text', lessonSlug: null, revision: 3 };
const draft = { id: '', title: 'New title', content: 'Unsaved text', lesson: '', editing: original };
test('note drafts survive serialization while retaining the revision that was edited', () => {
  assert.deepEqual(readStudyNoteDraft(JSON.stringify(draft), 'note-1'), draft);
  assert.equal(readStudyNoteDraft(JSON.stringify(draft), 'note-1')?.editing?.revision, 3);
  assert.deepEqual(readStudyNoteDraft(JSON.stringify({ ...draft, editing: null, id: 'retry-id' }), null), { ...draft, editing: null, id: 'retry-id' });
});
test('draft recovery isolates accounts, notes and new-note lesson contexts', () => {
  assert.notEqual(studyNoteDraftKey('a', null, ''), studyNoteDraftKey('b', null, ''));
  assert.notEqual(studyNoteDraftKey('a', 'one', ''), studyNoteDraftKey('a', 'two', ''));
  assert.notEqual(studyNoteDraftKey('a', null, 'one'), studyNoteDraftKey('a', null, 'two'));
  assert.equal(studyNoteDraftKey(null, null, ''), null);
  assert.equal(readStudyNoteDraft(JSON.stringify(draft), 'different-note'), null);
  assert.equal(readStudyNoteDraft(JSON.stringify(draft), null), null);
});
test('corrupt or oversized note drafts are ignored', () => {
  for (const raw of ['{', 'null', JSON.stringify({ ...draft, content: 'x'.repeat(10001) }), JSON.stringify({ ...draft, editing: { ...original, revision: -1 } })]) {
    assert.equal(readStudyNoteDraft(raw, 'note-1'), null);
  }
});

test('a restored edit only saves directly when the current note revision still matches', () => {
  assert.equal(studyNoteDraftConflicts(draft.editing, original), false);
  assert.equal(studyNoteDraftConflicts(draft.editing, { ...original, revision: 4 }), true);
  assert.equal(studyNoteDraftConflicts(draft.editing, null), true);
  assert.equal(studyNoteDraftConflicts(null, original), false);
});
