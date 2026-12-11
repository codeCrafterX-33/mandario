import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCourseVocabularyEntries } from '../lib/course-vocabulary';
import { vocabularyDeckWhere, vocabularyDeckHref } from '../lib/vocabulary-deck-scope';
test('a lesson request fetches only its deck and preserves review mode when changing decks',()=>{
  const scope={track:'hsk-1' as const, lesson:1};
  const now=new Date();
  assert.deepEqual(vocabularyDeckWhere(scope,'me',now),{archivedAt:null,trackId:'hsk-1',lessonNumber:1});
  const due={...scope,due:true};
  assert.deepEqual(vocabularyDeckWhere(due,'me',now),{archivedAt:null,trackId:'hsk-1',lessonNumber:1,progress:{some:{userId:'me',nextReviewAt:{lte:now}}}});
  assert.deepEqual(vocabularyDeckWhere({...scope,saved:true},null,now),{id:{in:[]}});
  assert.equal(vocabularyDeckHref({...due,lesson:2,saved:true}),'/vocabulary?track=hsk-1&lesson=2&due=1&saved=1');
  const rows=buildCourseVocabularyEntries('hsk-1',1);
  assert.equal(rows.length,16);assert.ok(rows.every(row=>row.lessonNumber===1));
});

test('the signed-in lesson route sends only the requested lesson and scopes mastery and Word Bank reads',async()=>{
  const { resolve }=await import('node:path');
  const React=await import('react');
  const {default:esmock}=await import('esmock');
  const old=Object.getOwnPropertyDescriptor(globalThis,'React');
  Object.assign(globalThis,{React});
  try {
    const vocabulary=buildCourseVocabularyEntries('hsk-1',1);
    let savedQuery:unknown,itemQuery:unknown;
    const route=await esmock.strict(resolve('app/vocabulary/page.tsx'),{
      [resolve('lib/env-flags.ts')]:{isClerkConfigured:()=>true,isDatabaseConfigured:()=>true},
      [resolve('lib/clerk-user-sync.ts')]:{syncCurrentClerkUser:async()=>'learner'},
      [resolve('lib/course-membership.ts')]:{canAccessLearningLibrary:async()=>true},
      [resolve('lib/prismadb.ts')]:{prismadb:{
        vocabularyItem:{findMany:async(q:unknown)=>{itemQuery=q;return vocabulary.map((w,i)=>({...w,progress:i===0?[{masteryLevel:4}]:[]}))}},
        savedCourseWord:{findMany:async(q:unknown)=>{savedQuery=q;return [{hanzi:vocabulary[0].hanzi}]},count:async()=>210},
      }},
      [resolve('components/vocabulary/VocabularyStudio.tsx')]:{VocabularyStudio:()=>null},
    });
    const tree=await route.default({searchParams:Promise.resolve({track:'hsk-1',lesson:'1'})});
    const props=tree.props.children.props.children.at(-1).props;
    assert.deepEqual((itemQuery as {where:unknown}).where,{archivedAt:null,trackId:'hsk-1',lessonNumber:1});
    assert.deepEqual((itemQuery as {include:unknown}).include,{progress:{where:{userId:'learner'},select:{masteryLevel:true,nextReviewAt:true}}});
    assert.deepEqual(savedQuery,{where:{userId:'learner',hanzi:{in:vocabulary.map(w=>w.hanzi)}},select:{hanzi:true}});
    assert.equal(props.items.length,16);
    assert.equal(props.userId,'learner');assert.equal(props.savedCount,210);
    assert.deepEqual(props.initialMastery,{[vocabulary[0].id]:4});
  } finally {if(old)Object.defineProperty(globalThis,'React',old);else Reflect.deleteProperty(globalThis,'React')}
});
