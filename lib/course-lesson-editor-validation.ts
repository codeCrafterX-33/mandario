import { isDeepStrictEqual } from 'node:util';
import { allCourseLessons, courseTracks } from './chinese-course';
import { courseTrackIds, type ChineseLesson, type LessonStepKind } from './chinese-course-types';
import { findListeningEpisode } from './listening-curriculum';

// Server-side boundary for admin input and database snapshots. Unknown keys are
// rejected, not stripped: opening and saving an old lesson must be lossless.
type Check = (v: unknown, path: string, errors: string[]) => void;
const error = (errors: string[], path: string, reason: string) => {
  if (errors.length < 30) errors.push(`${path}: ${reason}.`);
};
const object = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v)
  && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
const text = (max = 2000, allowEmpty = false): Check => (v,p,e) => {
  if (typeof v !== 'string' || v.length > max || (!allowEmpty && !v.trim()) || v.includes('\0')) {
    error(e,p,`enter ${allowEmpty ? 'up to ' : '1–'}${max} characters`);
  }
};
const oneOf = (choices: readonly string[]): Check => (v,p,e) => {
  if (typeof v !== 'string' || !choices.includes(v)) error(e,p,`choose one of ${choices.join(', ')}`);
};
const integer = (min: number, max: number): Check => (v,p,e) => {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < min || v > max) error(e,p,`use an integer from ${min} to ${max}`);
};
const bool: Check = (v,p,e) => { if (typeof v !== 'boolean') error(e,p,'choose true or false'); };
const id: Check = (v,p,e) => {
  if (typeof v !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(v) || Object.hasOwn(Object.prototype,v)) {
    error(e,p,'use a stable identifier of up to 80 letters, numbers, hyphens or underscores');
  }
};
const list = (item: Check, min = 1, max = 100): Check => (v,p,e) => {
  if (!Array.isArray(v) || v.length < min || v.length > max) return error(e,p,`provide ${min}–${max} entries`);
  v.forEach((child,i) => { if (e.length < 30) item(child,`${p}[${i}]`,e); });
};
const fields = (required: Record<string,Check>, optional: Record<string,Check> = {}): Check => (v,p,e) => {
  if (!object(v)) return error(e,p,'provide an object');
  for (const [k,check] of Object.entries(required)) check(v[k],`${p}.${k}`,e);
  for (const k of Object.keys(v)) {
    if (Object.hasOwn(required,k)) continue;
    if (Object.hasOwn(optional,k)) optional[k](v[k],`${p}.${k}`,e);
    else error(e,`${p}.${k}`,'unsupported field');
  }
};
const small = text(240);
const plain = text();
const example = fields({zh:plain, pinyin:plain, en:plain});
const option = fields({text:plain, explanation:plain}, {pinyin:plain});
const lineFields = {speaker:small, chinese:plain, pinyin:plain, english:plain};
const line = fields(lineFields, {isLearnerTurn:bool});
const textLine = fields(lineFields, {isLearnerTurn:bool, en:plain}); // legacy duplicate translation, preserved
const stepKinds = ['phonetics','words','grammar','pattern','dialogue','characters','builder','exercises','writing','phrases','challenge'] as const;
const assetImages = new Set(allCourseLessons.flatMap(l => l.words.flatMap(w => w.image ? [w.image.src] : [])));
const imageSource: Check = (v,p,e) => {
  if (typeof v !== 'string' || !assetImages.has(v)) error(e,p,'choose an image from the bundled course illustrations');
};
const episode: Check = (v,p,e) => {
  if (!object(v) || typeof v.id !== 'string' || !isDeepStrictEqual(findListeningEpisode(v.id),v)) {
    error(e,p,'choose the original episode from the listening library; its recording and transcript are managed together');
  }
};
// Only SVG path geometry is supported. Limit drawing complexity and numeric
// range; reject unknown commands, unfinished coordinates and non-path SVG.
const pathArity: Record<string,number> = {M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,A:7,Z:0};
function validStrokePath(raw: unknown): boolean {
  if (typeof raw !== 'string' || raw.length > 4096 || !/^\s*[Mm]/.test(raw)) return false;
  const parts = raw.trim().match(/[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?|[^,\s]/g) ?? [];
  if (parts.length > 900) return false;
  let drew = false;
  for (let i = 0; i < parts.length;) {
    const command = parts[i++].toUpperCase();
    if (!Object.hasOwn(pathArity,command)) return false;
    const arity = pathArity[command], start = i;
    while (i < parts.length && !Object.hasOwn(pathArity,parts[i].toUpperCase())) {
      const n = Number(parts[i]);
      if (!Number.isFinite(n) || Math.abs(n) > 100000) return false;
      if (command === 'A') {
        const j = (i-start)%7;
        if ((j < 2 && n < 0) || ((j === 3 || j === 4) && n !== 0 && n !== 1)) return false;
      }
      i++;
    }
    const count = i-start;
    if (arity ? count < arity || count % arity !== 0 : count !== 0) return false;
    if (arity && (command !== 'M' || count > 2)) drew = true;
  }
  return drew;
}
const stroke: Check = (v,p,e) => {
  if (!validStrokePath(v)) error(e,p,'use complete, bounded SVG drawing commands, not an SVG document or URL');
};

// Persisted snapshots were already approved under their original edition. Validate their
// structure and safe media references, not the contents of the currently deployed book.
const historicalImage: Check = (v,p,e) => {
  if (typeof v !== 'string' || v.length > 1600 || !/^(?:\/images\/mandario\/course\/|https:\/\/res\.cloudinary\.com\/[a-zA-Z0-9_-]+\/image\/upload\/(?:v\d+\/)?mandario\/course-images\/)(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g|avif)$/.test(v)) error(e,p,'invalid course illustration');
};
const historicalEpisode = fields({
  id,trackId:oneOf(courseTrackIds),title:small,prerequisite:small,lines:list(list(plain,4,4),1,200),
  questions:list(fields({prompt:plain, options:list(plain,2,12),answer:integer(0,11),cue:plain,line:integer(0,199)}),0,100),
  starts:list((v,p,e) => { if (typeof v!=='number' || !Number.isFinite(v) || v<0) error(e,p,'invalid start time'); },1,200),
  audioKey:plain,lineAudioKeys:list(plain,1,200),
}, {preListen:list(fields({chinese:small,pinyin:small,english:plain}),0,100),targetSeconds:integer(1,10800),intentCues:list(plain,0,100)});
const makeSchema = (imageCheck:Check, episodeCheck:Check) => fields({
  slug: (v,p,e) => {
    if (typeof v !== 'string' || v.length > 96 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v)
      || ['characters','hsk','revision','comprehensive','mandario'].includes(v) || Object.hasOwn(Object.prototype,v)) {
      error(e,p,'choose a non-reserved lowercase lesson URL using letters, digits and hyphens');
    }
  },
  trackId:oneOf(courseTrackIds), number:integer(1,9999), unitNumber:integer(1,999),
  title:small, chinese:small, pinyin:small, subtitle:plain, minutes:integer(1,600),
  color:oneOf(['coral','blue','jade','amber']), goals:list(plain,1,32),
  words:list(fields({hanzi:small,pinyin:small,meaning:plain,hint:plain},{
    pos:text(128,true), acceptedPinyin:list(small,0,32), image:fields({src:imageCheck,alt:small}), example,
  }),0,200),
  dialogue:list(line,0,150),
  steps:list(fields({id,title:small,eyebrow:small,kind:oneOf(stepKinds),intro:plain}),1,48),
  questions:list(fields({id,prompt:plain,options:list(fields({text:plain,explanation:plain}),2,12),answer:integer(0,11)},{chinese:plain}),0,80),
},{
  defaultPinyin:bool, listening:episodeCheck, listeningEpisodes:list(episodeCheck,0,48),
  texts:list(fields({title:small,lines:list(textLine,1,150)},{setting:plain}),0,20),
  grammar:list(fields({id,title:small,summary:plain,examples:list(example,1,32)},{formula:plain,watchOut:plain}),0,80),
  phonetics:fields({mode:oneOf(['tones','contrasts']),items:list(fields({
    id,label:small,badge:small,chinese:small,pinyin:small,meaning:plain,hint:plain,
  },{contourPath:stroke}),1,40),tipTitle:plain,tipBody:plain},{
    tipAudioText:plain,tipAudioPinyin:plain,tipAudioEnglish:plain,tipExamples:list(example,0,40),
  }),
  pattern:fields({formula:plain,slots:list(fields({id,label:small,options:list(fields({zh:plain,pinyin:plain,en:text(2000,true)}),1,30)},{suffix:small}),1,20),
    zhTemplate:plain,pinyinTemplate:plain,enTemplate:plain,noteTitle:plain,noteBody:plain}),
  characters:list(fields({hanzi:small,pinyin:small,meaning:plain,focus:plain,strokeNote:plain,paths:list(stroke,1,80)}),0,100),
  builders:list(fields({id,prompt:plain,english:plain,tokens:list(fields({zh:small,pinyin:text(240,true)}),1,60),
    answerOrder:list(integer(0,59),1,60),explanation:plain},{
    acceptedOrders:list(list(integer(0,59),1,60),0,48),acceptedTexts:list(plain,0,48),
  }),0,80),
  exercises:list(fields({id,kind:oneOf(['fill-blank','listening','dialogue-reply']),badge:small,prompt:plain,
    options:list(option,2,12),answer:integer(0,11)},{sentenceBefore:text(2000,true),sentenceAfter:text(2000,true),speakerLine:plain,englishHint:plain,audioText:plain}),0,100),
  writing:fields({prompt:plain,expectation:plain,model:text(16000),checklist:list(plain,1,50)},
    {source:text(16000),timeLimits:fields({readingSeconds:integer(1,10800),writingSeconds:integer(1,10800)})}),
  phrases:list(fields({chinese:plain,pinyin:plain,english:plain,context:plain}),0,100),
});

export type CourseLessonDraftResult = {ok:true;lesson:ChineseLesson} | {ok:false;errors:string[]};

export function parseCourseLessonDraft(value: unknown, options: {previous?: ChineseLesson; snapshot?: boolean} = {}): CourseLessonDraftResult {
  const errors: string[] = [];
  const previous = options.snapshot ? undefined : options.previous ?? (object(value) ? allCourseLessons.find(l => l.slug === value.slug) : undefined);
  const approvedImages = new Set(previous?.words.flatMap(w => w.image ? [w.image.src] : []));
  const approvedEpisodes = [previous?.listening,...previous?.listeningEpisodes ?? []].filter(Boolean);
  const imageCheck:Check = (v,p,e) => typeof v==='string' && approvedImages.has(v) ? historicalImage(v,p,e) : imageSource(v,p,e);
  const episodeCheck:Check = (v,p,e) => approvedEpisodes.some(old=>isDeepStrictEqual(old,v)) ? historicalEpisode(v,p,e) : episode(v,p,e);
  makeSchema(options.snapshot ? historicalImage : imageCheck, options.snapshot ? historicalEpisode : episodeCheck)(value,'lesson',errors);
  if (errors.length) return {ok:false,errors};
  // Every property has passed the full runtime schema; check relationships next.
  const lesson = value as ChineseLesson;
  const invalid = (path:string, message:string) => error(errors,`lesson.${path}`,message);
  const dedupe = (path:string,values:string[]) => {
    if (new Set(values).size !== values.length) invalid(path,'entries must have distinct identifiers');
  };
  if (!options.snapshot && !previous) {
    const track = courseTracks[lesson.trackId!];
    const unit = track.units.find(u => u.number === lesson.unitNumber);
    if (!unit) invalid('unitNumber','select an existing unit in this track');
    const placement = track.units.flatMap(u => u.lessons).find(l => l.number === lesson.number);
    if (placement && placement.slug !== lesson.slug) invalid('number','another lesson already has this number in the track');
  }
  if (previous) {
    for (const key of ['slug','number','unitNumber','trackId'] as const) {
      if (lesson[key] !== previous[key]) invalid(key,'an existing lesson must keep its URL and course placement');
    }
    for (const step of previous.steps) {
      if (!lesson.steps.some(s => s.id === step.id && s.kind === step.kind)) invalid('steps',`keep the existing "${step.id}" activity ID and type for saved learner progress`);
    }
  }
  const attached = [...(lesson.listening ? [lesson.listening] : []),...(lesson.listeningEpisodes ?? [])];
  if (attached.some(item => item.trackId !== lesson.trackId || item.prerequisite !== lesson.slug)) invalid('listening','an attached episode must belong to this lesson and track');
  if (lesson.listening && lesson.listeningEpisodes && lesson.listening.id !== lesson.listeningEpisodes[0]?.id) invalid('listening','the featured episode must match the first episode');
  dedupe('listeningEpisodes',(lesson.listeningEpisodes ?? []).map(e => e.id));
  dedupe('words',lesson.words.map(w => w.hanzi));
  for (const [key, entries] of [
    ['steps',lesson.steps],['questions',lesson.questions],['grammar',lesson.grammar],['exercises',lesson.exercises],
    ['builders',lesson.builders],['phonetics.items',lesson.phonetics?.items],['pattern.slots',lesson.pattern?.slots],
  ] as const) if (entries) dedupe(key,entries.map(i => i.id));
  const dataFor: Record<LessonStepKind,unknown> = {
    phonetics:lesson.phonetics,words:lesson.words.length,grammar:lesson.grammar?.length,pattern:lesson.pattern,
    dialogue:lesson.texts?.length || lesson.dialogue.length,characters:lesson.characters?.length,builder:lesson.builders?.length,
    exercises:lesson.exercises?.length,writing:lesson.writing,phrases:lesson.phrases?.length,challenge:lesson.questions.length,
  };
  for (const [i,step] of lesson.steps.entries()) {
    if (!dataFor[step.kind]) invalid(`steps[${i}].${step.kind}`,'this activity needs its learning content');
  }
  for (const [key,questions] of [['questions',lesson.questions],['exercises',lesson.exercises ?? []]] as const) {
    for (const [i,q] of questions.entries()) if (q.answer >= q.options.length) invalid(`${key}[${i}].answer`,'select an existing answer option');
  }
  for (const [i,x] of (lesson.exercises ?? []).entries()) {
    const ok = x.kind === 'fill-blank' ? (x.sentenceBefore?.trim() || x.sentenceAfter?.trim())
      : x.kind === 'listening' ? x.audioText : x.speakerLine;
    if (!ok) invalid(`exercises[${i}]`,`supply the text for this ${x.kind} activity`);
  }
  for (const [i,b] of (lesson.builders ?? []).entries()) {
    for (const order of [b.answerOrder,...(b.acceptedOrders ?? [])]) {
      if ((order === b.answerOrder && order.length !== b.tokens.length) || new Set(order).size !== order.length || order.some(n => n >= b.tokens.length)) {
        invalid(`builders[${i}].answerOrder`,'use all tokens in the primary order, with distinct, in-range indexes in each order'); break;
      }
    }
  }
  if (lesson.pattern) {
    const ids = new Set(lesson.pattern.slots.map(s => s.id));
    for (const key of ['zhTemplate','pinyinTemplate','enTemplate'] as const) {
      const tokens = new Set(Array.from(lesson.pattern[key].matchAll(/\{([^{}]*)\}/g),m => m[1]));
      const remainder = lesson.pattern[key].replace(/\{[^{}]*\}/g,'');
      if (/[{}]/.test(remainder) || ids.size !== tokens.size || [...tokens].some(k => !ids.has(k))) invalid(`pattern.${key}`,'use {slotId} for each declared slot, with no unknown placeholders');
    }
  }
  return errors.length ? {ok:false,errors} : {ok:true,lesson};
}
