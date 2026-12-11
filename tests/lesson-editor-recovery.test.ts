import assert from "node:assert/strict";
import { test } from "node:test";
import { lessonToForm } from "../components/admin/lessons/lesson-form";
import { editorDraftKey, readEditorDraft, writeEditorDraft, shouldGuardEditorLink } from "../components/admin/lessons/lesson-recovery";

test("editor drafts survive internal navigation or reload, preserving raw incomplete content and the revision they started on", () => {
  const store = new Map<string,string>();
  const storage = {getItem:(k:string)=>store.get(k)??null, setItem:(k:string,v:string)=>{store.set(k,v);}, removeItem:(k:string)=>{store.delete(k);}};
  const key = editorDraftKey("admin-1","lesson-one","hsk-1");
  const form = lessonToForm(); form.content.words = '[{"hanzi":';
  writeEditorDraft(storage,key,{form,baseVersion:7});
  assert.deepEqual(readEditorDraft(storage,key),{form,baseVersion:7});
  assert.equal(readEditorDraft(storage,editorDraftKey("admin-2","lesson-one","hsk-1")),null);
  assert.equal(readEditorDraft(storage,editorDraftKey("admin-1","lesson-two","hsk-1")),null);
  assert.notEqual(editorDraftKey("admin-1",undefined,"hsk-1"),editorDraftKey("admin-1",undefined,"hsk-2"));
  assert.notEqual(editorDraftKey("admin-1","new","hsk-1"),editorDraftKey("admin-1",undefined,"hsk-1"));
  storage.setItem(key,JSON.stringify({form:{},baseVersion:7})); assert.equal(readEditorDraft(storage,key),null);
  writeEditorDraft(storage,key,null); assert.equal(storage.getItem(key),null);
});
test("all same-tab dashboard links guard unsaved edits; opening a separate preview does not", () => {
  const here="https://test.invalid/admin/lessons/edit/demo";
  assert.ok(shouldGuardEditorLink(here,"/admin/users",""));
  assert.ok(shouldGuardEditorLink(here,"/admin/lessons","_self"));
  assert.equal(shouldGuardEditorLink(here,"/admin/lessons/preview/demo","_blank"),false);
  assert.equal(shouldGuardEditorLink(here,"#details",""),false);
});
