import { isObject, lessonToForm, sections, type LessonForm } from "./lesson-form";

type TabStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type EditorDraft = { form:LessonForm; baseVersion:number };

// Session storage separates different tabs. The key also separates admins, worksheets,
// and new-lesson course choices inside that same tab. Never treat this as a publication.
export function editorDraftKey(account:string, slug:string|undefined, track:string) {
  return "mandario:editor-draft:v1:" + JSON.stringify([account,slug ? ["edit",slug] : ["new",track]]);
}
export function readEditorDraft(storage:TabStorage, key:string):EditorDraft|null {
  const raw = storage.getItem(key);
  if (!raw || raw.length>2_000_000) return null;
  let item:unknown;
  try { item=JSON.parse(raw); } catch { return null; }
  if (!isObject(item) || !Number.isSafeInteger(item.baseVersion) || Number(item.baseVersion)<0 || !isObject(item.form)) return null;
  const form=item.form;
  if (!isObject(form.content) || !isObject(form.extra)) return null;
  const content=form.content;
  if (sections.some(([name])=>typeof content[name]!=="string")) return null;
  if (Object.keys(lessonToForm()).some(name=>name!=="content" && name!=="extra" && typeof form[name]!=="string")) return null;
  return {form:form as LessonForm, baseVersion:Number(item.baseVersion)};
}
export function writeEditorDraft(storage:TabStorage, key:string, draft:EditorDraft|null) {
  if (draft) {
    const text=JSON.stringify(draft);
    if(text.length>2_000_000) throw new Error("Worksheet is too large to recover in this tab.");
    storage.setItem(key,text);
  } else storage.removeItem(key);
}
export function shouldGuardEditorLink(current:string, href:string, target:string) {
  if (target && target!=="_self") return false;
  const from=new URL(current), to=new URL(href,from);
  return !["javascript:","mailto:","tel:"].includes(to.protocol)
    && (to.origin!==from.origin || to.pathname!==from.pathname || to.search!==from.search);
}
