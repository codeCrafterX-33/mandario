"use client";
import { useState, type ReactNode } from "react";
import { isObject, trackName } from "./lesson-form";

type Row = Record<string, unknown>;
const value = (v: unknown) => typeof v === "string" ? v : "";
const num = (v: unknown) => typeof v === "number" ? v : undefined;
const list = (v: unknown): Row[] => Array.isArray(v) ? v.filter(isObject) : [];
const strings = (v: unknown): string[] => Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
const first = (row: Row, ...keys: string[]) => keys.map(k => value(row[k])).find(Boolean) ?? "";

function TextRows({ rows, render }: { rows: Row[]; render: (r: Row, i: number) => ReactNode }) {
  return rows.length ? <ul className="la-preview-rows">{rows.map((row, i) => <li key={i}>{render(row, i)}</li>)}</ul>
    : <p className="la-empty">There’s no content for this activity in this version.</p>;
}
function Phrase({ row }: { row: Row }) {
  const zh = first(row, "chinese", "hanzi", "zh");
  const en = first(row, "meaning", "english", "en");
  return <div className="la-phrase">
    {zh && <strong lang="zh-CN">{zh}</strong>}
    {value(row.pinyin) && <span className="la-pinyin" lang="zh-Latn-pinyin">{value(row.pinyin)}</span>}
    {en && <span>{en}</span>}
  </div>;
}
function Lines({ rows }: { rows: Row[] }) {
  return <TextRows rows={rows} render={line => <><span className="la-small">{value(line.speaker)}</span><Phrase row={line} /></>} />;
}
function Questions({ rows }: { rows: Row[] }) {
  return <TextRows rows={rows} render={(question, i) => {
    const options = list(question.options);
    const answer = num(question.answer);
    return <><span className="la-small">Question {i + 1}{value(question.badge) ? ` · ${value(question.badge)}` : ""}</span>
      <h4>{value(question.prompt)}</h4>
      {(first(question, "chinese", "speakerLine", "sentenceBefore") || value(question.sentenceAfter)) && <p lang="zh-CN">{first(question, "chinese", "speakerLine", "sentenceBefore")} {value(question.sentenceAfter)}</p>}
      {value(question.englishHint) && <p>{value(question.englishHint)}</p>}
      {options.length > 0 && <ol className="la-options">{options.map((o, j) => <li key={j}>{value(o.text)}</li>)}</ol>}
      {answer !== undefined && options[answer] && <details><summary>Author’s answer key</summary><p>{value(options[answer].text)} · {value(options[answer].explanation)}</p></details>}
    </>;
  }} />;
}
function StepContents({ lesson, kind }: { lesson: Row; kind: string }) {
  switch (kind) {
    case "words": return <TextRows rows={list(lesson.words)} render={row => <><Phrase row={row} />
      {value(row.hint) && <p>{value(row.hint)}</p>}{isObject(row.example) && <div className="la-inset"><Phrase row={row.example} /></div>}
      {isObject(row.image) && <small>Illustration: {value(row.image.alt) || "attached image"}</small>}</>} />;
    case "characters": return <TextRows rows={list(lesson.characters)} render={row => <><Phrase row={row} /><p>{value(row.focus)}</p><p>{value(row.strokeNote)}</p></>} />;
    case "dialogue": {
      const texts = list(lesson.texts);
      const dialogue = list(lesson.dialogue);
      return <>{dialogue.length > 0 && <Lines rows={dialogue} />}
        {texts.map((text, i) => <section key={i} className="la-preview-part"><h4>{value(text.title) || `Reading ${i + 1}`}</h4><p>{value(text.setting)}</p><Lines rows={list(text.lines)} /></section>)}
        {!dialogue.length && !texts.length && <p className="la-empty">No dialogue or reading texts yet.</p>}</>;
    }
    case "grammar": return <TextRows rows={list(lesson.grammar)} render={row => <><h4>{value(row.title)}</h4><p>{value(row.formula)}</p><p>{value(row.summary)}</p>
      {list(row.examples).map((ex, i) => <div className="la-inset" key={i}><Phrase row={ex} /></div>)}{value(row.watchOut) && <p>{value(row.watchOut)}</p>}</>} />;
    case "phonetics": {
      const sound = isObject(lesson.phonetics) ? lesson.phonetics : {};
      return <><TextRows rows={list(sound.items)} render={row => <><span className="la-small">{first(row, "badge", "label")}</span><Phrase row={row} /><p>{value(row.hint)}</p></>} />
        {value(sound.tipTitle) && <aside className="la-inset"><strong>{value(sound.tipTitle)}</strong><p>{value(sound.tipBody)}</p></aside>}</>;
    }
    case "pattern": {
      const pattern = isObject(lesson.pattern) ? lesson.pattern : {};
      return <><p>{value(pattern.formula)}</p><TextRows rows={list(pattern.slots)} render={slot => <><h4>{value(slot.label)}</h4>
        {list(slot.options).map((opt, i) => <Phrase key={i} row={opt} />)}</>} /><p>{value(pattern.noteTitle)}</p><p>{value(pattern.noteBody)}</p></>;
    }
    case "builder": return <TextRows rows={list(lesson.builders)} render={row => <><h4>{value(row.prompt)}</h4><p>{value(row.english)}</p>
      <div className="la-tokens">{list(row.tokens).map((t, i) => <span key={i} lang="zh-CN">{value(t.zh)}</span>)}</div><p>{value(row.explanation)}</p></>} />;
    case "exercises": return <Questions rows={list(lesson.exercises)} />;
    case "challenge": return <Questions rows={list(lesson.questions)} />;
    case "phrases": return <TextRows rows={list(lesson.phrases)} render={row => <><Phrase row={row} /><p>{value(row.context)}</p></>} />;
    case "writing": {
      const task = isObject(lesson.writing) ? lesson.writing : {};
      return <><h4>{value(task.prompt) || "No writing prompt yet."}</h4><p>{value(task.expectation)}</p>
        {strings(task.checklist).length > 0 && <ul className="la-bullets">{strings(task.checklist).map((s, i) => <li key={i}>{s}</li>)}</ul>}
        {value(task.model) && <details><summary>Model response</summary><p>{value(task.model)}</p></details>}</>;
    }
    default: return <p className="la-empty">The saved activity kind is not recognized. Check its kind in Activity sequence.</p>;
  }
}

export function LessonPreview({ lesson }: { lesson: Row }) {
  const [position, setPosition] = useState(0);
  const steps = list(lesson.steps);
  const index = Math.min(position, Math.max(0, steps.length - 1));
  const step = steps[index];
  const goals = strings(lesson.goals);
  const episodes = [...(isObject(lesson.listening) ? [lesson.listening] : []), ...list(lesson.listeningEpisodes)];
  return <section className="la-preview" aria-label="Private lesson preview">
    <div className="la-preview-banner"><strong>Private preview</strong><span>No learner progress, media requests, or submissions.</span></div>
    <header className="la-preview-head"><p className="la-kicker">{trackName(value(lesson.trackId))} · Unit {num(lesson.unitNumber) ?? "—"} · Lesson {num(lesson.number) ?? "—"}</p>
      <h2>{value(lesson.title) || "Untitled lesson"}</h2><p lang="zh-CN" className="la-preview-zh">{value(lesson.chinese)}</p>
      {value(lesson.pinyin) && <p lang="zh-Latn-pinyin" className="la-pinyin">{value(lesson.pinyin)}</p>}
      <p>{value(lesson.subtitle)}</p>
      {goals.length > 0 && <details><summary>Learning goals ({goals.length})</summary><ul className="la-bullets">{goals.map((g, i) => <li key={i}>{g}</li>)}</ul></details>}
    </header>
    {step ? <div className="la-preview-layout"><nav aria-label="Preview activities" className="la-step-list">
      {steps.map((s, i) => <button type="button" key={i} aria-current={i === index ? "step" : undefined} onClick={() => setPosition(i)}><span>{i + 1}.</span>{value(s.title) || value(s.kind) || "Untitled activity"}</button>)}
    </nav><section className="la-step-panel"><p className="la-kicker">{value(step.eyebrow) || `Activity ${index + 1}`}</p><h3>{value(step.title) || "Untitled activity"}</h3>
      <p>{value(step.intro)}</p><StepContents lesson={lesson} kind={value(step.kind)} />
      <div className="la-actions"><button className="la-btn" disabled={index === 0} onClick={() => setPosition(index - 1)}>Previous activity</button>
        <button className="la-btn" disabled={index >= steps.length - 1} onClick={() => setPosition(index + 1)}>Next activity</button></div>
    </section></div> : <p className="la-empty">Add an activity in Content → Activity sequence to preview a learner step.</p>}
    {episodes.length > 0 && <details className="la-media-note"><summary>Attached listening media</summary><p>Playback is off in a private preview.</p>
      <ul>{episodes.map((ep, i) => <li key={i}>{first(ep, "title", "id") || `Episode ${i + 1}`}</li>)}</ul></details>}
  </section>;
}
