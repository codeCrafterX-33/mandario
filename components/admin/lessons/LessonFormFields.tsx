"use client";
import { useState } from "react";
import { sections, sectionTemplates, tracks, trackName, type LessonForm, type SectionKey } from "./lesson-form";

type BasicKey = Exclude<keyof LessonForm, "content" | "extra">;
export function LessonBasics({ form, set, locked }: { form: LessonForm; set: (key: BasicKey, value: string) => void; locked: boolean }) {
  function input(key: BasicKey, label: string, type: "text" | "number" = "text", readOnly = false) {
    return <label className="la-field" key={key}>{label}
      <input id={`la-${key}`} type={type} min={type === "number" ? 1 : undefined} step={type === "number" ? 1 : undefined}
        readOnly={readOnly} value={String(form[key])} onChange={e => set(key, e.target.value)} /></label>;
  }
  return <div className="la-basics">
    <header><p className="la-kicker">Lesson details</p><h2>Basics</h2><p>These details identify the lesson on the course shelf and roadmap.</p></header>
    <div className="la-form-grid">
      {input("title", "Lesson title")}
      {input("slug", "URL slug", "text", locked)}
      <label className="la-field">Course<select id="la-trackId" value={form.trackId} disabled={locked} onChange={e => set("trackId", e.target.value)}>
        {tracks.map(id => <option key={id} value={id}>{trackName(id)}</option>)}</select></label>
      <div className="la-pair">{input("unitNumber", "Unit number", "number", locked)}{input("number", "Lesson number", "number", locked)}</div>
    </div>
    <p className="la-help">{locked ? "The URL and course placement are fixed so existing learner links and progress keep working." : "Use an existing unit and an unused lesson number in that course. The URL and placement are fixed after the first save."}</p>
    <div className="la-form-grid">
      {input("chinese", "Chinese title")}{input("pinyin", "Title pinyin")}
      <label className="la-field la-wide">Subtitle<textarea id="la-subtitle" rows={2} value={form.subtitle} onChange={e => set("subtitle", e.target.value)} /></label>
      {input("minutes", "Estimated minutes", "number")}
      <div className="la-pair">
        <label className="la-field">Course color<select id="la-color" value={form.color} onChange={e => set("color", e.target.value)}>
          {["coral", "blue", "jade", "amber"].map(c => <option key={c} value={c}>{c[0].toUpperCase()+c.slice(1)}</option>)}</select></label>
        <label className="la-field">Pinyin by default<select id="la-defaultPinyin" value={form.defaultPinyin} onChange={e => set("defaultPinyin", e.target.value)}>
          <option value="">Course default</option><option value="true">Shown</option><option value="false">Hidden</option></select></label>
      </div>
      <label className="la-field la-wide">Learning goals <small>One per line.</small><textarea id="la-goals" rows={4} value={form.goals} onChange={e => set("goals", e.target.value)} /></label>
    </div>
  </div>;
}

export function LessonContent({ form, section, onSection, onContent }: { form: LessonForm; section: SectionKey; onSection: (v: SectionKey) => void; onContent: (v: string) => void }) {
  const [formatError, setFormatError] = useState("");
  const [, label, help, shape] = sections.find(s => s[0] === section)!;
  const text = form.content[section];
  const empty = !text.trim() || /^\[\s*\]$/.test(text.trim()) || /^\{\s*\}$/.test(text.trim());
  return <div><header><p className="la-kicker">Lesson material</p><h2>Content sections</h2><p>Edit one section at a time. Switching sections keeps your changes in this worksheet.</p></header>
    <div className="la-section-toolbar">
      <label className="la-field">Content section<select value={section} onChange={e => { setFormatError(""); onSection(e.target.value as SectionKey); }}>
        {sections.map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
      <button type="button" className="la-btn" disabled={!text.trim()} onClick={() => {
        try { onContent(JSON.stringify(JSON.parse(text), null, 2)); setFormatError(""); }
        catch { setFormatError("This section is not valid JSON yet. Check the commas, brackets, and quotation marks."); }
      }}>Format JSON</button>
      {empty && sectionTemplates[section] !== undefined && <button type="button" className="la-btn" onClick={() => onContent(JSON.stringify(sectionTemplates[section], null, 2))}>Insert editable example</button>}
    </div>
    <label className="la-field"><span>{label} <small>JSON {shape === "array" ? "list" : "object"} · <code>{section}</code></small></span>
      <span id="la-section-help" className="la-help">{help}</span>
      <textarea id={`la-section-${section}`} aria-describedby="la-section-help" className="la-json" rows={17}
        spellCheck={false} autoCapitalize="off" autoCorrect="off" value={text}
        placeholder={shape === "array" ? "[]" : "{}"} onChange={e => { setFormatError(""); onContent(e.target.value); }} />
    </label>
    {formatError && <p className="la-alert" role="alert">{formatError}</p>}
    <p className="la-help">Optional sections may be left blank. Keep existing activity IDs and registered media references. Saving checks the complete lesson, including sections you have not opened.</p>
  </div>;
}
