"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SavedWordsDeck } from "./SavedWordsDeck";
import styles from "./word-bank.module.css";
import { useCourseSave } from "./useCourseSave";
import { readSavedWords, savedWordsStorageKey, type SavedWordEntry } from "@/lib/chinese-tones";

export function WordBank({ initialWords, userId }: { initialWords: SavedWordEntry[] | null; userId: string | null }) {
  const [words, setWords] = useState(initialWords ?? []);
  const [ready, setReady] = useState(initialWords !== null);
  const { save, saveState, retrySave } = useCourseSave();
  useEffect(() => {
    try {
      if (initialWords === null) setWords(readSavedWords(localStorage.getItem(savedWordsStorageKey())));
      else localStorage.setItem(savedWordsStorageKey(userId), JSON.stringify(initialWords));
    } catch { /* Storage may be unavailable; account words remain usable. */ }
    setReady(true);
  }, [initialWords, userId]);
  function remove(word: SavedWordEntry) {
    const next = words.filter(item => item.hanzi !== word.hanzi);
    setWords(next);
    try { localStorage.setItem(savedWordsStorageKey(userId), JSON.stringify(next)); } catch { /* Keep the deck usable without local storage. */ }
    if (userId) save({ type: "word", action: "remove", word });
  }
  return <>
    {saveState === "error" && <p role="alert">Your changes could not be saved. Keep this page open. <button type="button" onClick={retrySave}>Retry saving</button></p>}
    {saveState === "saving" && <p role="status">Saving changes…</p>}
    {ready ? <div className={styles.book}><SavedWordsDeck words={words} trackId="elementary-1" onRemove={remove} /></div> : <p role="status">Loading your word bank…</p>}
    {ready && words.length === 0 && <Link href="/vocabulary" className="mt-4 inline-flex min-h-11 items-center font-bold underline underline-offset-4">Find words to save →</Link>}
  </>;
}
