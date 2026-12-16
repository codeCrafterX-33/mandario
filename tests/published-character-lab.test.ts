import assert from 'node:assert/strict';
import test from 'node:test';
import { courseTracks, type ChineseLesson } from '../lib/chinese-course';
import { characterLabCatalogue, characterLabLevelOrder } from '../lib/character-lab-corpus';
import { buildPublishedCourseCatalog, bundledCourseCatalog } from '../lib/published-course-catalog';
import { characterLabLessonIds, projectPublishedCharacterLab } from '../lib/published-character-lab';

const base = courseTracks['hsk-1'].lessons[0];
const makeRow = (lesson:ChineseLesson, marker:string|null) => ({slug:lesson.slug,trackId:lesson.trackId!,unitNumber:lesson.unitNumber,lessonNumber:lesson.number,content:lesson,publishedRevisionId:marker});
const glyph = characterLabCatalogue.find(e => e.levels.length === 1 && e.level === 2)!;
function withGlyph(target = glyph.hanzi): ChineseLesson {
  return {...base,slug:'new-hsk1-writing',number:81,title:'Writing together',characters:[{...base.characters![0],hanzi:target}]};
}

test('draft-only and imported content cannot modify Character Lab lesson links, order or grades', () => {
  const draft = withGlyph();
  const {catalogue, levelOrder} = projectPublishedCharacterLab([buildPublishedCourseCatalog([makeRow(draft,null)])]);
  assert.deepEqual(catalogue,projectPublishedCharacterLab([bundledCourseCatalog]).catalogue);
  assert.deepEqual(levelOrder[1],characterLabLevelOrder[1]);
  assert.deepEqual(characterLabLessonIds(draft,false),[]);
});

test('a new HSK lesson can attach registered glyphs across levels, never its editor-supplied geometry or unknown glyphs', () => {
  const newLesson = withGlyph();
  newLesson.characters!.push({...base.characters![0],hanzi:'龘'});
  const {catalogue, levelOrder} = projectPublishedCharacterLab([buildPublishedCourseCatalog([makeRow(newLesson,'published')])]);
  const linked = catalogue.find(e => e.id === glyph.id)!;
  assert.deepEqual(linked.lessons.find(l=>l.slug===newLesson.slug),{level:1,number:81,slug:newLesson.slug,title:'Writing together'});
  assert.equal(linked.strokeDataUrl,glyph.strokeDataUrl);
  assert.equal(linked.strokeCount,glyph.strokeCount);
  assert.equal(catalogue.length,characterLabCatalogue.length);
  assert.deepEqual(characterLabLessonIds(newLesson,true),[glyph.id]);
  assert.deepEqual(levelOrder, characterLabLevelOrder);
  assert.equal(catalogue.some(c=>c.hanzi==='龘'),false);
  assert.deepEqual(characterLabLessonIds({...newLesson,trackId:'hsk-3'},true),[glyph.id]);
});

test('a republished lesson refreshes its title and removes unsupported old links without removing a glyph or mutating the original', () => {
  const target = base.characters![0], kept = characterLabCatalogue.find(e=>e.hanzi===target.hanzi)!;
  const dropped = characterLabCatalogue.find(e=>e.hanzi !== target.hanzi && e.lessonSlugs.includes(base.slug))!;
  const updated = {...base,title:'First words together',characters:[target],words:[{...base.words[0],hanzi:target.hanzi}]};
  const {catalogue} = projectPublishedCharacterLab([buildPublishedCourseCatalog([makeRow(updated,'marker')])]);
  assert.equal(catalogue.find(e=>e.id===kept.id)?.lessons.find(l=>l.slug===base.slug)?.title,updated.title);
  assert.equal(catalogue.find(e=>e.id===dropped.id)?.lessonSlugs.includes(base.slug),false);
  assert.equal(dropped.lessonSlugs.includes(base.slug),true);
  assert.deepEqual(catalogue.filter(e=>e.lessonSlugs.includes(base.slug)).map(e=>e.id),characterLabLessonIds(updated,true));
});

test('the learner route and Character Lab resolve the same explicitly published lesson and its eligible cards', async () => {
  const {resolve} = await import('node:path');
  const React = await import('react');
  const {default:esmock} = await import('esmock');
  const originalReact = Object.getOwnPropertyDescriptor(globalThis,'React');
  Object.assign(globalThis,{React});
  try {
    const newLesson = withGlyph(), catalog = buildPublishedCourseCatalog([makeRow(newLesson,'published')]);
    const clerk = {auth:async ()=>({userId:'test-learner'})};
    const shared = {'@clerk/nextjs/server':clerk,
      [resolve('lib/env-flags.ts')]:{isClerkConfigured:()=>true,isDatabaseConfigured:()=>false}};
    const lab = await esmock.strict(resolve('app/learn/characters/page.tsx'),{
      ...shared,
      [resolve('lib/published-course-reader.ts')]:{getPublishedCourseCatalog:async ()=>catalog},
      [resolve('lib/clerk-user-sync.ts')]:{syncCurrentClerkUser:async ()=>{throw Error('unexpected account mutation');}},
      [resolve('components/character-lab/CharacterLabExperience.tsx')]:{CharacterLabExperience:()=>null},
      [resolve('components/character-lab/character-lab.css')]:{},
      [resolve('components/character-lab/character-script-comparison.css')]:{},
    });
    const tree = await lab.default({searchParams:Promise.resolve({lesson:newLesson.slug})});
    const props = tree.props.children[1].props.children.find((item:{props?:{catalogue?:unknown}})=>item?.props?.catalogue)?.props;
    assert.equal(props.initialLevel,1); assert.equal(props.initialLesson,newLesson.slug);
    assert.deepEqual(props.catalogue.filter((e:{lessonSlugs:string[]})=>e.lessonSlugs.includes(newLesson.slug)).map((e:{id:string})=>e.id),[glyph.id]);
    const detail = await esmock.strict(resolve('app/learn/[slug]/page.tsx'),{
      ...shared,
      [resolve('lib/published-course-reader.ts')]:{getPublishedLessonAndNext:async ()=>({lesson:newLesson,isPublished:true,vocabularyDeckReady:false})},
      [resolve('components/learn/LessonStudio.tsx')]:{LessonStudio:()=>null},
      [resolve('components/learn/learn.css')]:{},
    });
    const detailTree = await detail.default({params:Promise.resolve({slug:newLesson.slug})});
    assert.equal(detailTree.props.children.props.hasCharacterLabSet,true);
    assert.equal(detailTree.props.children.props.vocabularyDeckReady,false);
  } finally {
    if (originalReact) Object.defineProperty(globalThis,'React',originalReact);
    else Reflect.deleteProperty(globalThis,'React');
  }
});

test('publishing any unmodified HSK 1 or 2 lesson preserves its entire authored writing set', () => {
  for (const track of ['hsk-1','hsk-2'] as const) {
    for (const lesson of courseTracks[track].lessons) {
      assert.deepEqual(characterLabLessonIds(lesson,true),characterLabLessonIds(lesson,false),lesson.slug);
    }
  }
});

test('a lesson-scoped glyph uses the published pronunciation, meaning, and example without changing strokes or progress', async () => {
  const { characterInLesson } = await import('../lib/character-lab-presentation');
  const fresh = withGlyph('只');
  fresh.characters = [{...fresh.characters![0],pinyin:'zhī',meaning:'classifier for animals'}];
  fresh.words = [{hanzi:'只',pinyin:'zhī',meaning:'classifier for animals',hint:'Count animals.',example:{zh:'一只猫',pinyin:'yì zhī māo',en:'one cat'}}];
  const {catalogue} = projectPublishedCharacterLab([buildPublishedCourseCatalog([makeRow(fresh,'confirmed')])]);
  const canonical = catalogue.find(x=>x.id==='只')!;
  const scoped = characterInLesson(canonical,fresh.slug,1);
  assert.deepEqual([scoped.hanzi,scoped.pinyin,scoped.meaning],['只','zhī','classifier for animals']);
  assert.deepEqual(scoped.cardExample,{hanzi:'一只猫',pinyin:'yì zhī māo',meaning:'one cat'});
  assert.equal(scoped.strokeDataUrl,canonical.strokeDataUrl); assert.equal(scoped.id,canonical.id);
  assert.equal(characterInLesson(canonical,'',2).pinyin,'zhǐ');
});
