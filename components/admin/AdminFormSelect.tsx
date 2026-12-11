"use client";

import { useEffect, useRef, useState } from "react";
import { SelectField } from "@/components/ui/SelectField";

type Props = {
  name: string;
  label: string;
  options: Array<{ value: string; label: string }>;
  defaultValue?: string;
  required?: boolean;
  emptyLabel?: string;
};

/** A shared Mandario menu that submits and resets like an uncontrolled form field. */
export function AdminFormSelect({ name, label, options, defaultValue, required, emptyLabel = "No options available" }: Props) {
  const field = useRef<HTMLDivElement>(null);
  const first = options.find(option => option.value === defaultValue)?.value ?? options[0]?.value ?? "";
  const [chosen, setChosen] = useState(first);
  const value = options.some(option => option.value === chosen) ? chosen : first;

  useEffect(() => {
    const form = field.current?.closest("form");
    if (!form) return;
    const reset = () => setChosen(first);
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [first]);

  return <div className="admin-form-select" ref={field}>
    {options.length
      ? <SelectField name={name} label={label} value={value} options={options} onValueChange={setChosen} required={required} />
      : <label className="admin-form-select__empty">{label}<input name={name} type="text" value={emptyLabel} disabled readOnly /></label>}
  </div>;
}
