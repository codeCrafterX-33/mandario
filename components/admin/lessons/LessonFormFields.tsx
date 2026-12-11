"use client";
import { useState } from "react";
import { SelectField } from "@/components/ui/SelectField";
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
      {locked
        ? <label className="la-field">Course<input id="la-trackId" value={trackName(form.trackId)} aria-describedby="la-placement-help" readOnly /></label>
        : <SelectField id="la-trackId" name="trackId" label="Course" describedBy="la-placement-help" value={form.trackId}
          options={tracks.map(id => ({ value: id, label: trackName(id) }))} onValueChange={value => set("trackId", value)} />}
      <div className="la-pair">{input("unitNumber", "Unit number", "number", locked)}{input("number", "Lesson number", "number", locked)}</div>
    </div>
    <p id="la-placement-help" className="la-help">{locked ? "The URL and course placement are fixed so existing learner links and progress keep working." : "Use an existing unit and an unused lesson number in that course. The URL and placement are fixed after the first save."}</p>
    <div className="la-form-grid">
      {input("chinese", "Chinese title")}{input("pinyin", "Title pinyin")}
      <label className="la-field la-wide">Subtitle<textarea id="la-subtitle" rows={2} value={form.subtitle} onChange={e => set("subtitle", e.target.value)} /></label>
      {input("minutes", "Estimated minutes", "number")}
      <div className="la-pair">
        <SelectField id="la-color" name="color" label="Course color" value={form.color}
          options={["coral", "blue", "jade", "amber"].map(c => ({ value: c, label: c[0].toUpperCase()+c.slice(1) }))}
          onValueChange={value => set("color", value)} />
        <SelectField id="la-defaultPinyin" name="defaultPinyin" label="Pinyin by default" value={form.defaultPinyin}
          options={[{ value: "", label: "Course default" }, { value: "true", label: "Shown" }, { value: "false", label: "Hidden" }]}
          onValueChange={value => set("defaultPinyin", value)} />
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
      <div className="la-section-select"><SelectField name="contentSection" label="Content section" value={section}
        options={sections.map(([key, name]) => ({ value: key, label: name }))}
        onValueChange={value => { setFormatError(""); onSection(value as SectionKey); }} /></div>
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
