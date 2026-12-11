"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown } from "lucide-react";
import styles from "./select-field.module.css";

export function SelectField({ label, name, defaultValue, value: controlledValue, onValueChange, options, placeholder, id: providedId, describedBy, required }: {
  label: string;
  name: string;
  id?: string;
  describedBy?: string;
  required?: boolean;
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  options: Array<{ value: string; label: string }>;
}) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [localValue, setLocalValue] = useState(defaultValue ?? options[0]?.value ?? "");
  const value = controlledValue ?? localValue;
  const [open, setOpen] = useState(false);
  const selectedIndex = Math.max(0, options.findIndex(option => option.value === value));
  const [activeIndex, setActiveIndex] = useState(selectedIndex);
  const searchRef = useRef({ text: "", time: 0 });

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${id}-option-${activeIndex}`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, id, open]);

  function choose(index: number) {
    if (controlledValue === undefined) setLocalValue(options[index].value);
    onValueChange?.(options[index].value);
    setOpen(false);
    buttonRef.current?.focus({ preventScroll: true });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Escape") {
      if (open) { event.preventDefault(); event.stopPropagation(); setOpen(false); }
      return;
    }
    if (event.key === "Tab") { setOpen(false); return; }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open) choose(activeIndex);
      else { setActiveIndex(selectedIndex); setOpen(true); }
      return;
    }
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      setOpen(true);
      if (event.key === "Home") setActiveIndex(0);
      else if (event.key === "End") setActiveIndex(options.length - 1);
      else if (!open) setActiveIndex(selectedIndex);
      else setActiveIndex(index => Math.max(0, Math.min(options.length - 1, index + (event.key === "ArrowDown" ? 1 : -1))));
      return;
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      const now = Date.now();
      const text = (now - searchRef.current.time < 700 ? searchRef.current.text : "") + event.key.toLowerCase();
      searchRef.current = { text, time: now };
      const match = options.findIndex(option => option.label.toLowerCase().startsWith(text));
      if (match >= 0) { setActiveIndex(match); setOpen(true); }
    }
  }

  return (
    <div ref={rootRef} className={styles.field} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
    }}>
      <label id={`${id}-label`} htmlFor={id} className={styles.label}>{label}</label>
      <input type="hidden" name={name} value={value} />
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-describedby={describedBy}
        aria-required={required || undefined}
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-labelledby={`${id}-label ${id}-value`}
        aria-activedescendant={open ? `${id}-option-${activeIndex}` : undefined}
        className={styles.trigger}
        onClick={() => { setActiveIndex(selectedIndex); setOpen(!open); }}
        onKeyDown={handleKeyDown}
      >
        <span id={`${id}-value`}>{value === "" && placeholder ? placeholder : options[selectedIndex].label}</span>
        <ChevronDown size={15} aria-hidden="true" className={open ? styles.rotated : undefined} />
      </button>
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-labelledby={`${id}-label`} className={styles.menu}
          onPointerDown={event => event.preventDefault()}>
          {options.map((option, index) => (
            <li
              key={option.value}
              id={`${id}-option-${index}`}
              role="option"
              aria-selected={value === option.value}
              data-active={activeIndex === index}
              className={styles.option}
              onPointerMove={event => { if (event.pointerType === "mouse") setActiveIndex(index); }}
              onClick={() => choose(index)}
            >
              <span>{option.label}</span>
              {value === option.value && <Check size={14} strokeWidth={1.75} aria-hidden="true" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
