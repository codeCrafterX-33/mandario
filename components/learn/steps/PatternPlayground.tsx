"use client";

import { useState } from "react";
import { SelectField } from "@/components/ui/SelectField";

import type { LessonPattern } from "@/lib/chinese-course-types";
import { renderPatternSentence } from "@/lib/chinese-course-exercises";

import { Voice, TonePinyin, RubyText } from "./shared";

export function PatternPlayground({ pattern }: { pattern: LessonPattern }) {
  const [selections, setSelections] = useState<Record<string, number>>(() =>
    Object.fromEntries(pattern.slots.map((slot) => [slot.id, 0])),
  );

  const output = renderPatternSentence(pattern, selections);

  return (
    <>
      <div className="learn-pattern-formula">
        <span>Pattern formula</span>
        <strong>
          <RubyText text={pattern.formula} />
        </strong>
      </div>

      <div className="learn-date">
        {pattern.slots.map((slot) => (
          <div className="learn-slot-group" key={slot.id}>
            <SelectField
              label={slot.label}
              name={slot.id}
              value={String(selections[slot.id] ?? 0)}
              onValueChange={(value) =>
                setSelections((prev) => ({ ...prev, [slot.id]: Number(value) }))
              }
              options={slot.options.map((option, index) => ({
                value: String(index),
                label: `${option.zh} (${option.pinyin})`,
              }))}
            />
            {slot.suffix && (
              <span className="learn-slot-suffix">
                <RubyText text={slot.suffix} />
              </span>
            )}
          </div>
        ))}
      </div>

      <div className="learn-date-result">
        <strong lang="zh-CN">
          <RubyText text={output.chinese} />
        </strong>
        <p>
          <TonePinyin text={output.pinyin} />
        </p>
        <small>{output.english}</small>
      </div>

      <Voice text={output.chinese} />

      <div className="learn-note">
        <strong>
          <RubyText text={pattern.noteTitle} />
        </strong>
        <p>
          <RubyText text={pattern.noteBody} />
        </p>
      </div>
    </>
  );
}

