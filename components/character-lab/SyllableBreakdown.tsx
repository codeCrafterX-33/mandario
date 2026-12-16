"use client";

import {useSyncExternalStore} from "react";
import {PINYIN_PREF_KEY} from "@/lib/pinyin-typing";
import {syllableReadings, syllableToneLabel} from "@/lib/pinyin-syllable";

function readPreference() {
  try { return window.localStorage.getItem(PINYIN_PREF_KEY) !== "0"; }
  catch { return false; }
}
function observePreference(update: () => void) {
  const storage = (event: StorageEvent) => {
    if (!event.key || event.key === PINYIN_PREF_KEY) update();
  };
  window.addEventListener("storage", storage);
  return () => window.removeEventListener("storage", storage);
}

// Wait for the browser preference rather than flashing a hint on first paint.
const beforeHydration = () => false;

export function useCharacterPinyin() {
  const visible = useSyncExternalStore(observePreference, readPreference, beforeHydration);
  return visible;
}

export function SyllableBreakdown({pinyin}: {pinyin: string}) {
  const visible = useCharacterPinyin();
  const readings = visible ? syllableReadings(pinyin) : [];
  if (!readings.length) return null;

  return <section className="character-syllable">
    <h3>Syllable breakdown</h3>
    {readings.map(({syllable, initial, final, tone, note}) => <div className="character-syllable__reading" key={syllable}>
      {readings.length > 1 && <p className="character-syllable__pinyin" lang="zh-Latn-pinyin">{syllable}</p>}
      <dl>
        <div><dt>Initial</dt><dd lang={initial ? "zh-Latn-pinyin" : undefined}>{initial || "None"}</dd></div>
        <div><dt>Final</dt><dd lang="zh-Latn-pinyin">{final}</dd></div>
        <div><dt>Tone</dt><dd>{syllableToneLabel[tone]}</dd></div>
      </dl>
      {note && <p className="character-syllable__note">{note}</p>}
    </div>)}
  </section>;
}
