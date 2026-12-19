import { isPublishedCourseAudio } from "./course-audio-assertions";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  allCourseLessons,
  chineseLessons,
  courseTracks,
  courseTrackList,
  findChineseLesson,
  findNextChineseLesson,
  gradeExerciseAnswer,
  gradeLessonAnswer,
  gradeSentenceBuilder,
  hsk1Lessons,
  hsk2Lessons,
  hsk2Units,
  hsk1Units,
  resolveCourseTrack,
} from "../lib/chinese-course";
import { annotateChineseWithPinyin, checkPinyinTyping, splitPinyinTokens } from "../lib/chinese-tones";
import { resolveCourseAudioUrl } from "../lib/course-audio";

const ROOT = path.resolve(import.meta.dirname, "..");

function extractCjkChars(text: string): string[] {
  return text.match(/[\u4e00-\u9fff]/g) ?? [];
}

test("Mandario HSK 1 track defines 3 units, 12 syllabus lessons, and 12 complete live lessons", () => {
  assert.equal(hsk1Units.length, 3);
  assert.equal(hsk1Units.reduce((sum, u) => sum + u.lessons.length, 0), 12);
  assert.equal(hsk1Lessons.length, 12);
  assert.deepEqual(
    hsk1Lessons.map((l) => l.slug),
    [
      "hsk1-first-connections",
      "hsk1-people-and-places",
      "hsk1-cafe-and-numbers",
      "hsk1-dates-and-time",
      "hsk1-family-and-age",
      "hsk1-around-the-neighborhood",
      "hsk1-shopping-and-fruit",
      "hsk1-skills-and-languages",
      "hsk1-daily-routine",
      "hsk1-weather-and-seasons",
      "hsk1-getting-around",
      "hsk1-completed-days",
    ],
  );
  assert.equal(resolveCourseTrack("hsk-1").id, "hsk-1");
  assert.equal(resolveCourseTrack(undefined).id, "elementary-1");
});

test("Elementary track stays intact and tracks remain isolated for next-lesson navigation", () => {
  assert.ok(chineseLessons.length >= 15);
  assert.deepEqual(allCourseLessons.map(lesson => lesson.slug), courseTrackList.flatMap(track => track.lessons.map(lesson => lesson.slug)));
  assert.equal(courseTracks["elementary-1"].lessons.length, chineseLessons.length);
  assert.equal(findChineseLesson("your-first-hello")?.trackId, "elementary-1");
  assert.equal(findChineseLesson("hsk1-first-connections")?.trackId, "hsk-1");
  assert.equal(findNextChineseLesson("hsk1-first-connections")?.slug, "hsk1-people-and-places");
  assert.equal(findNextChineseLesson("hsk1-cafe-and-numbers")?.slug, "hsk1-dates-and-time");
  assert.equal(findNextChineseLesson("hsk1-around-the-neighborhood")?.slug, "hsk1-shopping-and-fruit");
  assert.equal(findNextChineseLesson("hsk1-daily-routine")?.slug, "hsk1-weather-and-seasons");
  assert.equal(findNextChineseLesson("hsk1-completed-days"), undefined);
});

test("Every HSK 1 lesson has complete 9-step structure and reviewed explanations on all options", () => {
  for (const lesson of hsk1Lessons) {
    assert.equal(lesson.steps.length, 9);
    assert.ok(lesson.goals.length >= 3);
    assert.ok(lesson.words.length >= 15);
    assert.ok((lesson.grammar?.length ?? 0) >= 3);
    assert.ok(lesson.pattern);
    assert.ok((lesson.texts?.length ?? 0) >= 2);
    assert.ok((lesson.characters?.length ?? 0) >= 4);
    assert.ok((lesson.builders?.length ?? 0) >= 4);
    assert.ok((lesson.exercises?.length ?? 0) >= 6);
    assert.equal(lesson.questions.length, 6);

    for (const ex of lesson.exercises ?? []) {
      assert.ok(ex.answer >= 0 && ex.answer < ex.options.length);
      assert.equal(gradeExerciseAnswer(ex, ex.answer), true);
      for (const opt of ex.options) {
        assert.ok(opt.explanation.trim().length > 5, `Missing explanation in ${ex.id}`);
      }
    }

    for (const q of lesson.questions) {
      assert.ok(q.answer >= 0 && q.answer < q.options.length);
      assert.equal(gradeLessonAnswer(q, q.answer), true);
      for (const opt of q.options) {
        assert.ok(opt.explanation.trim().length > 5, `Missing explanation in ${q.id}`);
      }
    }
  }
});

test("HSK 1 builders, exercises, and checkpoints only use cumulative taught characters", () => {
  const taughtChars = new Set<string>(["林", "安", "高", "明"]);

  for (const lesson of hsk1Lessons) {
    for (const word of lesson.words) {
      extractCjkChars(word.hanzi).forEach((ch) => taughtChars.add(ch));
    }
    for (const ch of lesson.characters ?? []) {
      extractCjkChars(ch.hanzi).forEach((c) => taughtChars.add(c));
    }

    const checkText = (label: string, text?: string) => {
      if (!text) return;
      for (const ch of extractCjkChars(text)) {
        assert.ok(
          taughtChars.has(ch),
          `Untaught character "${ch}" found in ${lesson.slug} (${label}): ${text}`,
        );
      }
    };

    for (const b of lesson.builders ?? []) {
      b.tokens.forEach((t) => checkText(`builder:${b.id}`, t.zh));
      b.acceptedTexts?.forEach((t) => checkText(`builder-alt:${b.id}`, t));
    }
    for (const ex of lesson.exercises ?? []) {
      checkText(`ex:${ex.id}:before`, ex.sentenceBefore);
      checkText(`ex:${ex.id}:after`, ex.sentenceAfter);
      checkText(`ex:${ex.id}:audio`, ex.audioText);
      checkText(`ex:${ex.id}:speaker`, ex.speakerLine);
      ex.options.forEach((o) => checkText(`ex:${ex.id}:opt`, o.text));
    }
    for (const q of lesson.questions) {
      checkText(`q:${q.id}:chinese`, q.chinese);
      q.options.forEach((o) => checkText(`q:${q.id}:opt`, o.text));
    }
  }
});

test("Tone marks, Pinyin typing alternatives, and Sentence Builder alternatives work accurately", () => {
  // Tone placement sanity on HSK 1 words
  for (const lesson of hsk1Lessons) {
    for (const word of lesson.words) {
      const tokens = splitPinyinTokens(word.pinyin);
      assert.ok(tokens.length > 0, `Empty pinyin tokens for ${word.hanzi}`);
    }
  }

  // Accepted Pinyin sandhi & u:/v normalization
  const nihao = hsk1Lessons[0].words.find((w) => w.hanzi === "你好")!;
  assert.deepEqual(checkPinyinTyping("ni3 hao3", nihao.pinyin, nihao.acceptedPinyin), {
    ok: true,
    exactTones: true,
  });
  assert.deepEqual(checkPinyinTyping("ni2 hao3", nihao.pinyin, nihao.acceptedPinyin), {
    ok: true,
    exactTones: true,
  });

  const bukeqi = hsk1Lessons[0].words.find((w) => w.hanzi === "不客气")!;
  assert.deepEqual(checkPinyinTyping("bu2 ke4 qi5", bukeqi.pinyin, bukeqi.acceptedPinyin), {
    ok: true,
    exactTones: true,
  });
  assert.deepEqual(checkPinyinTyping("bu4 ke4 qi4", bukeqi.pinyin, bukeqi.acceptedPinyin), {
    ok: true,
    exactTones: true,
  });
  assert.deepEqual(checkPinyinTyping("nu:3", "nǚ"), { ok: true, exactTones: true });

  // Sentence builder alternative word orders
  const niceMeet = hsk1Lessons[0].builders!.find((b) => b.id === "hsk1-l1-b-nice-meet")!;
  assert.equal(gradeSentenceBuilder(niceMeet, [0, 1, 2, 3]), true);
  assert.equal(gradeSentenceBuilder(niceMeet, [2, 3, 0, 1]), true);
  assert.equal(gradeSentenceBuilder(niceMeet, [1, 0, 2, 3]), false);

  const tomorrowPlan = hsk1Lessons[2].builders!.find((b) => b.id === "hsk1-l3-b-tomorrow-plan")!;
  assert.equal(gradeSentenceBuilder(tomorrowPlan, [0, 1, 2, 3]), true);
  assert.equal(gradeSentenceBuilder(tomorrowPlan, [1, 0, 2, 3]), true);

  // Standalone particle ruby pinyin vs. multi-character compounds
  const tipSegments = annotateChineseWithPinyin("Never keep 了 with past 没");
  const leSeg = tipSegments.find((s) => s.char === "了");
  assert.deepEqual(leSeg, { char: "了", pinyin: "le", tone: 5 });

  const liaojieSegments = annotateChineseWithPinyin("了解");
  assert.deepEqual(liaojieSegments[0], { char: "了", pinyin: "liǎo", tone: 3 });
});

test("Every HSK 1 lesson audio clip resolves to a non-empty generated MP3 file", () => {
  for (const lesson of hsk1Lessons) {
    const clips: Array<[string, "female" | "male"]> = [];
    lesson.words.forEach((w) => {
      clips.push([w.hanzi, "female"]);
      if (w.example?.zh) clips.push([w.example.zh, "female"]);
    });
    lesson.phonetics?.items.forEach((i) => clips.push([i.chinese, "female"]));
    if (lesson.phonetics?.tipAudioText) clips.push([lesson.phonetics.tipAudioText, "female"]);
    lesson.texts?.forEach((t) =>
      t.lines.forEach((line, idx) => clips.push([line.chinese, idx % 2 === 1 ? "male" : "female"])),
    );
    lesson.exercises?.forEach((ex) => {
      if (ex.audioText) clips.push([ex.audioText, "female"]);
      if (ex.speakerLine) clips.push([ex.speakerLine, "female"]);
    });

    for (const [text, role] of clips) {
      const url = resolveCourseAudioUrl(text, role, "hsk-1");
      assert.ok(url, `Missing HSK 1 audio for ${role}:${text}`);
      const filename = path.basename(url);
      const fullPath = path.join(ROOT, "public", "audio", "hsk-1", filename);
      if (isPublishedCourseAudio(url)) {
        assert.ok(url.endsWith(".mp3"), `Expected MP3 URL for ${role}:${text}, got ${url}`);
        if (fs.existsSync(fullPath)) {
          assert.ok(fs.statSync(fullPath).size > 200, `Empty MP3 file ${fullPath}`);
        }
      } else {
        assert.ok(url.startsWith("/audio/hsk-1/"), `Unexpected HSK 1 audio path for ${role}:${text}: ${url}`);
        assert.ok(fs.existsSync(fullPath) && fs.statSync(fullPath).size > 200, `Missing MP3 file ${fullPath}`);
      }
    }
  }
});

test("Mandario HSK 1 covers 100% of the official 150-word HSK 1 syllabus and core grammar", () => {
  const taughtWords = new Set<string>();
  const grammarTitles: string[] = [];
  for (const lesson of hsk1Lessons) {
    lesson.words.forEach((w) => taughtWords.add(w.hanzi));
    (lesson.grammar ?? []).forEach((g) => grammarTitles.push(g.title));
  }

  const officialHsk1Words = [
    "爱","八","爸爸","杯子","北京","本","不客气","不","菜","茶","吃","出租车","打电话","大","的","点","电脑","电视","电影","东西","都","读","对不起","多","多少","儿子","二","饭店","飞机","分钟","高兴","个","工作","汉语","好","号","喝","和","很","后面","回","会","几","家","叫","今天","九","开","看","看见","块","来","老师","了","冷","里","六","妈妈","吗","买","猫","没关系","没有","米饭","名字","明天","哪","哪儿","那","呢","能","你","年","女儿","朋友","漂亮","苹果","七","前面","钱","请","去","热","人","认识","三","商店","上","上午","少","谁","什么","十","时候","是","书","水","水果","睡觉","说","四","岁","他","她","太","天气","听","同学","喂","我","我们","五","喜欢","下","下午","下雨","先生","现在","想","小","小姐","些","写","谢谢","星期","学生","学习","学校","一","一点儿","医生","医院","衣服","椅子","有","月","再见","在","怎么","怎么样","这","中国","中午","住","桌子","字","昨天","坐","做","狗",
  ];

  const missing = officialHsk1Words.filter((w) => !taughtWords.has(w));
  assert.deepEqual(missing, [], `Missing official HSK 1 words: ${missing.join(", ")}`);
  assert.ok(
    grammarTitles.some((t) => t.includes("是……的")),
    "Missing 是……的 grammar point in Mandario HSK 1",
  );
});

test('HSK 2 has a complete 12-lesson plan, twelve ready lessons, and isolated navigation', () => {
  assert.equal(hsk2Units.length, 3);
  const roadmap = hsk2Units.flatMap(u => u.lessons);
  assert.equal(roadmap.length, 12);
  assert.deepEqual(roadmap.filter(l => l.status === 'ready').map(l => l.slug), hsk2Lessons.map(l => l.slug));
  assert.ok(roadmap.slice(12).every(l => l.status === 'coming-soon' && !findChineseLesson(l.slug)));
  assert.equal(resolveCourseTrack('hsk-2').id, 'hsk-2');
  assert.equal(resolveCourseTrack('not-a-track').id, 'elementary-1');
  for (let i = 0; i < hsk2Lessons.length; i++) {
    assert.equal(findNextChineseLesson(hsk2Lessons[i].slug)?.slug, hsk2Lessons[i + 1]?.slug);
    assert.equal(findChineseLesson(hsk2Lessons[i].slug)?.trackId, 'hsk-2');
  }
  assert.equal(findNextChineseLesson(hsk1Lessons.at(-1)!.slug), undefined);
  assert.equal(findNextChineseLesson(chineseLessons.at(-1)!.slug), undefined);
});

test('HSK 2 syllabus assigns all 150 level-specific headwords and every source grammar topic', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/course/hsk-2/manifest.json'), 'utf8'));
  const official: string[] = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/course/hsk-2/official-vocabulary.json'), 'utf8'));
  const planned = new Set<string>(manifest.units.flatMap((u: { lessons: { vocabulary: string[] }[] }) => u.lessons.flatMap(l => l.vocabulary)));
  assert.equal(official.length, 150);
  assert.equal(new Set(official).size, 150);
  assert.deepEqual(official.filter(w => !planned.has(w)), []);
  const checklist: { grammar: { topic: string; lessons: number[] }[]; vocabulary: string[] } = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/course/hsk-2/source-checklist.json'), 'utf8'));
  for (const word of checklist.vocabulary) assert.ok(planned.has(word), `Unassigned source headword: ${word}`);
  const lessons = manifest.units.flatMap((u: { lessons: { number: number; grammarFocus: string[] }[] }) => u.lessons);
  for (const { topic, lessons: numbers } of checklist.grammar) {
    assert.ok(numbers.length);
    for (const number of numbers) assert.ok(lessons.find((l: { number: number; grammarFocus: string[] }) => l.number === number)?.grammarFocus.includes(topic), `Unassigned grammar: ${topic}`);
  }
});

test('HSK 2 lessons have complete original activities, valid builders, and cumulative character support', () => {
  const taught = new Set<string>(['林', '安', '高', '明']);
  for (const lesson of hsk1Lessons) for (const word of [...lesson.words, ...(lesson.characters ?? [])]) extractCjkChars(word.hanzi).forEach(c => taught.add(c));
  for (const lesson of hsk2Lessons) {
    assert.equal(lesson.steps.length, 9);
    assert.equal(new Set(lesson.steps.map(s => s.kind)).size, 9);
    assert.ok(lesson.goals.length >= 3 && lesson.words.length >= 15);
    assert.ok(lesson.grammar!.length >= 3 && lesson.texts!.length >= 2);
    assert.ok(lesson.characters!.length >= 4 && lesson.builders!.length >= 4);
    assert.ok(lesson.exercises!.length >= 6);
    assert.equal(lesson.questions.length, 6);
    assert.equal(lesson.phonetics!.tipAudioText, lesson.phonetics!.tipBody);
    assert.ok(lesson.characters!.every(c => c.paths.length > 0));
    for (const word of [...lesson.words, ...lesson.characters!]) extractCjkChars(word.hanzi).forEach(c => taught.add(c));
    for (const field of ['builders', 'exercises', 'questions'] as const) {
      for (const c of extractCjkChars(JSON.stringify(lesson[field]))) assert.ok(taught.has(c), `${lesson.slug} ${field}: untaught ${c}`);
    }
    for (const b of lesson.builders!) {
      assert.ok(b.answerOrder.length > 1);
      assert.equal(new Set(b.answerOrder).size, b.answerOrder.length);
      assert.ok(b.answerOrder.every(i => i >= 0 && i < b.tokens.length));
      assert.equal(gradeSentenceBuilder(b, b.answerOrder), true);
      assert.equal(gradeSentenceBuilder(b, [...b.answerOrder].reverse()), false);
    }
    for (const q of [...lesson.questions, ...lesson.exercises!]) {
      assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length);
      assert.ok(q.options.every(o => o.explanation.length > 10));
      assert.equal(new Set(q.options.map(o => o.text)).size, q.options.length);
    }
  }
});

test('Every HSK 2 playback clip resolves its explicit role and full-text manifest entry', async () => {
  const { collectTrackClips } = await import('../scripts/generate-hsk-course-audio.mjs');
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/course/hsk-2/audio-manifest.json'), 'utf8'));
  const clips: {role: 'female' | 'male'; text: string}[] = collectTrackClips('hsk-2');
  assert.ok(clips.length > 150);
  for (const {role, text} of clips) {
    const url = manifest[`${role}:${text}`];
    assert.ok(isPublishedCourseAudio(url, 'hsk-2'), `Unexpected HSK 2 audio for ${role}:${text}: ${url}`);
    assert.equal(resolveCourseAudioUrl(text, role, 'hsk-2'), url);
  }
});


test('HSK 2 degree-complement pronunciation labels keep 得 neutral', () => {
  const items = hsk2Lessons[1].phonetics!.items;
  assert.equal(items.find(item => item.chinese === '跑得快')?.pinyin, 'pǎo de kuài');
  assert.equal(items.find(item => item.chinese === '跑得慢')?.pinyin, 'pǎo de màn');
});

test('Authored example pinyin preserves neutral particles and compact words without shifting punctuation', () => {
  const segments = annotateChineseWithPinyin('她唱歌唱得很好。', 'Tā chànggē chàng de hěn hǎo.');
  assert.deepEqual(segments.find(s => s.char === '得'), { char: '得', pinyin: 'de', tone: 5 });
  assert.deepEqual(segments.filter(s => s.pinyin).map(s => s.pinyin), ['Tā', 'chàng', 'gē', 'chàng', 'de', 'hěn', 'hǎo']);
  assert.equal(segments.at(-1)?.char, '。');
  assert.equal(segments.at(-1)?.pinyin, null);
  assert.deepEqual(annotateChineseWithPinyin('了解', 'le'), annotateChineseWithPinyin('了解'));
  for (const word of hsk2Lessons[1].words) {
    if (!word.example) continue;
    const ruby = annotateChineseWithPinyin(word.example.zh, word.example.pinyin);
    for (const seg of ruby.filter(s => s.char === '得')) assert.equal(seg.pinyin, 'de');
  }
});

test('Completed HSK 2 teaches all 150 official headwords and the complete source vocabulary checklist', () => {
  assert.equal(hsk2Lessons.length, 12);
  const taught = new Set(hsk2Lessons.flatMap(lesson => lesson.words.map(word => word.hanzi)));
  const official: string[] = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/course/hsk-2/official-vocabulary.json'), 'utf8'));
  const source: { vocabulary: string[] } = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/course/hsk-2/source-checklist.json'), 'utf8'));
  assert.equal(official.length, 150);
  assert.deepEqual(official.filter(word => !taught.has(word)), []);
  assert.deepEqual(source.vocabulary.filter(word => !taught.has(word)), []);
  assert.ok(hsk2Units.flatMap(unit => unit.lessons).every(lesson => lesson.status === 'ready'));
});

test('Completed HSK 2 teaches the source grammar through explanations and multiple original examples', () => {
  const patterns = [
    /要 vs 想/, /最/, /几 \/ 多/, /是不是/, /每…都…/, /多 \+ adjective/, /的 phrases/,
    /一下/, /真 emphasis/, /是……的/, /…的时候/, /已经…了/, /就 vs 才/, /Still or also: 还/,
    /有点儿/, /怎么 asking for a reason/, /repeated measure words/, /因为…所以…/, /离/,
    /Ask briefly with 呢/, /friendly suggestion/, /先…再…/, /给/, /让/, /帮/, /verb repetition/,
    /完 \/ 到 \/ 见 \/ 懂/, /从…到…/, /第 \+ number/, /别…了/, /对 \+ person/,
    /Describe a known item/, /比/, /可能/, /How you do it: 得/, /着 continuing state/,
    /不是…吗/, /往/, /verb \+ 过/, /虽然…但是…/, /Counting visits: 次/,
    /要…了 \/ 快…了/, /都…了 emphasis/, /除了…以外/, /正在…呢/, /只 limiting scope/,
  ];
  const grammar = hsk2Lessons.flatMap(lesson => lesson.grammar ?? []);
  for (const pattern of patterns) assert.ok(grammar.some(point => pattern.test(point.title) && point.summary.length > 30 && point.examples.length >= 2), `Missing taught grammar: ${pattern}`);
});

test('HSK 2 final-unit pinyin distinguishes only from animal counting and preserves neutral endings', () => {
  const final = hsk2Lessons[11];
  assert.equal(final.words.find(word => word.hanzi === '只')?.pinyin, 'zhǐ');
  assert.match(final.words.find(word => word.hanzi === '只')?.example?.pinyin ?? '', /zhǐ/);
  assert.match(final.words.find(word => word.hanzi === '狗')?.example?.pinyin ?? '', /zhī/);
  assert.equal(final.words.find(word => word.hanzi === '意思')?.pinyin, 'yì si');
  assert.equal(hsk2Lessons[8].words.find(word => word.hanzi === '眼睛')?.pinyin, 'yǎn jing');
});
