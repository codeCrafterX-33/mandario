import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PinyinProvider, RubyText } from '../components/learn/steps/shared';
import { TranscriptLine } from '../app/learn/hsk/listening/transcript';
// tsx's test transform uses the classic JSX runtime for the Next.js preserve setting.
Object.assign(globalThis, { React });
test('explicit transcript layers override the global pinyin preference', () => {
  const hidden = renderToStaticMarkup(React.createElement(PinyinProvider, {showPinyin:true} as React.ComponentProps<typeof PinyinProvider>, React.createElement(RubyText,{text:'你好',pinyin:'nǐ hǎo',showPinyin:false})));
  assert.equal(hidden, '你好');
  const props = {zh:'你好',pinyin:'nǐ hǎo',english:'Hello',toneColors:true,words:[],onInspect:()=>{}};
  assert.equal(renderToStaticMarkup(React.createElement(TranscriptLine,{...props,layer:0})), '');
  const chinese = renderToStaticMarkup(React.createElement(TranscriptLine,{...props,layer:1}));
  assert.ok(!chinese.includes('<ruby>')); assert.ok(!chinese.includes('Hello'));
  const pinyin = renderToStaticMarkup(React.createElement(TranscriptLine,{...props,layer:2}));
  assert.ok(pinyin.includes('<ruby>')); assert.ok(!pinyin.includes('Hello'));
  assert.ok(renderToStaticMarkup(React.createElement(TranscriptLine,{...props,layer:3})).includes('Hello'));
});
