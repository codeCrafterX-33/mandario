import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import { QuestionBody } from '../components/exam/QuestionBody';
import { QuestionOptionText } from '../components/exam/QuestionOptionText';
Object.assign(globalThis, {React});

test('exam pinyin toggle applies to prompt, statement and option ruby without removing Chinese', () => {
  for (const showPinyin of [true, false]) {
    const elements = [
      React.createElement(QuestionBody, {showPinyin, presentation: {number: 1, part: 'Reading', body: [{text: '你好', pinyin: 'nǐ hǎo'}], statement: [{text: '你好', pinyin: 'nǐ hǎo'}]}}),
      React.createElement(QuestionOptionText, {text: '你好', pinyin: 'nǐ hǎo', showPinyin}),
      React.createElement(QuestionOptionText, {text: '你好', segments: [{text: '你好', pinyin: 'nǐ hǎo'}], showPinyin}),
    ];
    for (const element of elements) {
      const html = renderToStaticMarkup(element);
      assert.ok(html.includes('你好'));
      assert.equal(html.includes('<ruby'), showPinyin);
      assert.equal(html.includes('nǐ hǎo'), showPinyin);
    }
  }
});
