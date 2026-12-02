"use client";

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AudioPromptPlayer } from '@/components/exam/AudioPromptPlayer';
import { ChineseLesson, gradeLessonAnswer } from '@/lib/chinese-course';
import { COURSE_PROGRESS_KEY, CourseProgress, completeLessonStep, completedLessonSteps, readCourseProgress } from '@/lib/chinese-course-progress';

function Voice({ text }: { text: string }) {
  return <div className="learn-voice"><AudioPromptPlayer audioUrl={null} speechText={text} label="Hear it in Chinese" /><small>Browser practice voice · listen, then say it yourself</small></div>;
}

const tones = [
  { syllable: 'mā', word: '妈', meaning: 'mother', shape: 'M20 25 L180 25', hint: 'First tone · high and level. Imagine holding one steady musical note.' },
  { syllable: 'má', word: '麻', meaning: 'hemp', shape: 'M20 80 L180 20', hint: 'Second tone · rise upward, like a curious “Really?”' },
  { syllable: 'mǎ', word: '马', meaning: 'horse', shape: 'M20 45 Q95 125 180 30', hint: 'Third tone · go low. In careful practice it dips and rises; in conversation it often stays low.' },
  { syllable: 'mà', word: '骂', meaning: 'scold', shape: 'M20 20 L180 90', hint: 'Fourth tone · fall sharply, like a firm “Stop!”' },
];
function TonePlayground() {
  const [selected, select] = useState(0);
  const tone = tones[selected];
  return <><div className="learn-tones">{tones.map((item, i) => <button key={item.syllable} aria-pressed={i === selected} onClick={() => select(i)}><svg viewBox="0 0 200 120" aria-hidden="true"><path d={item.shape} fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" /></svg><strong>{item.syllable}</strong><span>{i + 1} · {item.meaning}</span></button>)}</div><div className="learn-note"><strong>Same syllable, a different meaning.</strong><p>{tone.hint}</p></div><Voice text={tone.word} /><p className="learn-note">Hello has a little sound trick: we write <b>nǐ hǎo</b>, but before another third tone, the first one sounds more like <b>ní</b>. Listen to 你好 as a whole phrase.</p></>;
}
function WordPocket({ lesson }: { lesson: ChineseLesson }) {
  const [open, setOpen] = useState<string[]>([]);
  const [selected, select] = useState(lesson.words[0].hanzi);
  return <><div className="learn-words">{lesson.words.map(word => <button key={word.hanzi} aria-pressed={open.includes(word.hanzi)} onClick={() => { select(word.hanzi); setOpen(old => old.includes(word.hanzi) ? old.filter(x => x !== word.hanzi) : [...old, word.hanzi]); }}><span lang="zh-CN" className="learn-hanzi">{word.hanzi}</span><span>{word.pinyin}</span>{open.includes(word.hanzi) ? <><strong>{word.meaning}</strong><small>{word.hint}</small></> : <small>Tap to discover ↗</small>}</button>)}</div><Voice text={selected} /></>;
}
function Conversation({ lesson }: { lesson: ChineseLesson }) {
  const [english, showEnglish] = useState(true);
  const [pinyin, showPinyin] = useState(true);
  const [line, select] = useState(0);
  return <><div className="learn-controls"><label><input type="checkbox" checked={english} onChange={e => showEnglish(e.target.checked)} /> English hints</label><label><input type="checkbox" checked={pinyin} onChange={e => showPinyin(e.target.checked)} /> Pinyin</label></div><div className="learn-dialogue">{lesson.dialogue.map((item, i) => <button key={i} aria-pressed={line === i} onClick={() => select(i)}><small>{item.speaker}</small><strong lang="zh-CN">{item.chinese}</strong>{pinyin && <span>{item.pinyin}</span>}{english && <span>{item.english}</span>}</button>)}</div><Voice text={lesson.dialogue[line].chinese} /><p className="learn-note">Your turn: hide the hints and act out both parts. A small conversation counts!</p></>;
}
const characters = [
  { hanzi: '一', meaning: 'one · yī', paths: ['M35 100 L165 100'] },
  { hanzi: '二', meaning: 'two · èr', paths: ['M55 65 L145 65', 'M30 135 L170 135'] },
  { hanzi: '十', meaning: 'ten · shí', paths: ['M30 85 L170 85', 'M100 30 L100 170'] },
];
function CharacterLab() {
  const [selected, select] = useState(0);
  const [strokes, setStrokes] = useState(0);
  const character = characters[selected];
  return <><div className="learn-controls">{characters.map((item, i) => <button aria-pressed={i === selected} key={item.hanzi} onClick={() => { select(i); setStrokes(0); }}>{item.hanzi}</button>)}</div><div className="learn-character"><svg viewBox="0 0 200 200" role="img" aria-label={`${character.hanzi}: ${strokes} of ${character.paths.length} strokes shown`}><path d="M0 100H200 M100 0V200 M0 0L200 200 M200 0L0 200" stroke="#d8cec0" strokeDasharray="5 5" fill="none" />{character.paths.slice(0, strokes).map((path, i) => <path className="learn-stroke" key={`${selected}-${i}`} d={path} stroke="#bd4938" strokeWidth="12" strokeLinecap="round" fill="none" />)}</svg><div><h3>{character.meaning}</h3><p>Horizontal strokes travel left → right. In 二, write the top line first. In 十, write the horizontal before the vertical.</p><button className="learn-action" onClick={() => setStrokes(strokes === character.paths.length ? 0 : strokes + 1)}>{strokes === character.paths.length ? 'Replay from the beginning' : `Draw stroke ${strokes + 1}`}</button><p>Trace the strokes with your finger or try them on paper.</p></div></div></>;
}
const months = [{n:1,zh:'一',py:'yī'},{n:5,zh:'五',py:'wǔ'},{n:8,zh:'八',py:'bā'},{n:12,zh:'十二',py:'shí èr'}];
const days = [{n:3,zh:'三',py:'sān'},{n:8,zh:'八',py:'bā'},{n:15,zh:'十五',py:'shí wǔ'},{n:21,zh:'二十一',py:'èr shí yī'}];
function DateBuilder() {
  const [month, setMonth] = useState(1);
  const [day, setDay] = useState(1);
  const text = `今天${months[month].zh}月${days[day].zh}号。`;
  return <><div className="learn-date"><label>Month<select value={month} onChange={e => setMonth(Number(e.target.value))}>{months.map((m,i) => <option key={m.n} value={i}>{m.n}</option>)}</select></label><span>月 →</span><label>Day<select value={day} onChange={e => setDay(Number(e.target.value))}>{days.map((d,i) => <option key={d.n} value={i}>{d.n}</option>)}</select></label><span>号</span></div><div className="learn-date-result"><strong lang="zh-CN">{text}</strong><p>jīn tiān {months[month].py} yuè {days[day].py} hào</p><small>Today is {['January','May','August','December'][month]} {days[day].n}.</small></div><Voice text={text} /><div className="learn-note"><b>Think big → small.</b><p>Month + 月, then day + 号. Chinese dates do not need an English-style “of”. To ask for the missing day, swap its number for 几: 今天几号？</p></div></>;
}
function Challenge({ lesson, onPass }: { lesson: ChineseLesson; onPass: () => void }) {
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<number | null>(null);
  const [finished, finish] = useState(false);
  const question = lesson.questions[index];
  const correct = answer !== null && gradeLessonAnswer(question, answer);
  if (finished) return <div className="learn-celebrate"><span aria-hidden="true">✦</span><h3>Mission accomplished!</h3><p>You worked through every situation. Take your new Chinese into the world.</p><button className="learn-action" onClick={() => {setIndex(0);setAnswer(null);finish(false);}}>Play the mission again</button></div>;
  return <div className="learn-challenge"><small>Situation {index + 1} / {lesson.questions.length}</small><h3>{question.prompt}</h3>{question.chinese && <p lang="zh-CN" className="learn-hanzi">{question.chinese}</p>}<div className="learn-answers">{question.options.map((option, i) => <button key={i} aria-pressed={answer === i} disabled={correct} onClick={() => setAnswer(i)}><span>{String.fromCharCode(65+i)}</span>{option.text}</button>)}</div><div aria-live="polite">{answer !== null && <p className="learn-note">{correct ? '✦ ' : 'Try another: '}{question.options[answer].explanation}</p>}</div>{correct && <button className="learn-action" onClick={() => {if(index === lesson.questions.length-1){finish(true);onPass();}else{setIndex(index+1);setAnswer(null);}}}>{index === lesson.questions.length-1 ? 'Collect your mission stamp' : 'Next situation →'}</button>}</div>;
}

export function LessonStudio({ lesson }: { lesson: ChineseLesson }) {
  const [progress, setProgress] = useState<CourseProgress>({});
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousIndex = useRef(0);
  const [index, setIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {let saved: CourseProgress = {};try {saved=readCourseProgress(localStorage.getItem(COURSE_PROGRESS_KEY));}catch{setStorageError(true);}setProgress(saved);const done=completedLessonSteps(lesson,saved);const next=lesson.steps.findIndex(s=>!done.includes(s.id));setIndex(next<0?0:next);setReady(true);}, [lesson]);
  useEffect(() => {
    if (previousIndex.current !== index) {
      headingRef.current?.focus({ preventScroll: true });
      headingRef.current?.scrollIntoView({ block: "start" });
      previousIndex.current = index;
    }
  }, [index]);
  const done = completedLessonSteps(lesson, progress);
  const step = lesson.steps[index];
  function markComplete() {const next=completeLessonStep(lesson,progress,step.id);setProgress(next);try{localStorage.setItem(COURSE_PROGRESS_KEY,JSON.stringify(next));}catch{setStorageError(true);}}
  return <main className={`learn-shell learn-${lesson.color}`}><div className="learn-wrap"><Link href="/learn" className="learn-back">← All adventures</Link><header className="learn-lesson-header"><div><p className="learn-eyebrow">BEGINNER CHINESE · LESSON {lesson.number}</p><h1>{lesson.title}<span lang="zh-CN">{lesson.chinese}</span></h1><p>{lesson.subtitle}</p></div><div className="learn-stamp">{done.length}<span>of {lesson.steps.length} stamps</span></div></header><p className="learn-storage" role="status">{storageError ? 'Storage unavailable: progress lasts for this visit only.' : ready ? 'Progress saved on this device' : 'Loading your trail…'}</p><nav className="learn-trail" aria-label="Lesson activities">{lesson.steps.map((item,i)=><button key={item.id} aria-current={i===index?'step':undefined} onClick={()=>setIndex(i)}><span>{done.includes(item.id)?'✓':i+1}</span>{item.title}</button>)}</nav>{done.length===lesson.steps.length && <div className="learn-note" role="status">✦ Lesson complete! All {lesson.steps.length} stamps collected. You can revisit any activity.</div>}<section className="learn-panel" key={step.id}><p className="learn-eyebrow">{step.eyebrow}</p><h2 ref={headingRef} tabIndex={-1}>{step.title}</h2><p className="learn-intro">{step.intro}</p>{step.kind==='tones' && <TonePlayground />}{step.kind==='words' && <WordPocket lesson={lesson} />}{step.kind==='dialogue' && <Conversation lesson={lesson} />}{step.kind==='characters' && <CharacterLab />}{step.kind==='pattern' && <DateBuilder />}{step.kind==='challenge' && <Challenge lesson={lesson} onPass={markComplete} />}<div className="learn-bottom"><button disabled={index===0} onClick={()=>setIndex(index-1)}>← Previous</button>{step.kind!=='challenge' && <button className="learn-action" disabled={!ready} onClick={()=>{markComplete();setIndex(Math.min(index+1,lesson.steps.length-1));}}>I practised this · collect stamp →</button>}{step.kind==='challenge' && done.includes(step.id) && <Link href="/learn" className="learn-action">Back to adventures →</Link>}</div></section></div></main>;
}
