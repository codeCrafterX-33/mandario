"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SavedWordsDeck } from "./SavedWordsDeck";
import { WebScreenSkeleton } from "@/components/ui/WebScreenSkeleton";
import styles from "./word-bank.module.css";
import { useCourseSave } from "./useCourseSave";
import { applyCourseWordWrites } from "@/lib/course-word-outbox";
import { readSavedWords, savedWordsStorageKey, type SavedWordEntry } from "@/lib/chinese-tones";

export function WordBank({ initialWords, userId }: { initialWords: SavedWordEntry[] | null; userId: string | null }) {
  const [words, setWords] = useState(initialWords ?? []);
  const [ready, setReady] = useState(initialWords !== null);
  const { save, saveState, retrySave, pendingWords, wordStorageError } = useCourseSave(userId);
  useEffect(() => {
    let accountWords = initialWords ?? [];
    try {
      const key = savedWordsStorageKey(userId);
      accountWords = applyCourseWordWrites(initialWords ?? readSavedWords(localStorage.getItem(key)), pendingWords());
      localStorage.setItem(key, JSON.stringify(accountWords));
    } catch { /* Storage may be unavailable; account words remain usable. */ }
    setWords(accountWords);
    setReady(true);
  }, [initialWords, userId, pendingWords]);
  function remove(word: SavedWordEntry) {
    const next = words.filter(item => item.hanzi !== word.hanzi);
    if (userId) save({ type: "word", action: "remove", word });
    setWords(next);
    try { localStorage.setItem(savedWordsStorageKey(userId), JSON.stringify(next)); } catch { /* Keep the deck usable without local storage. */ }
  }
  return <>
    {wordStorageError && <p role="alert">This browser could not keep your unsynced changes. Keep this page open until they save.</p>}
    {saveState === "error" && <p role="alert">Your changes could not be saved. Keep this page open. <button type="button" onClick={retrySave}>Retry saving</button></p>}
    {saveState === "saving" && <p role="status">Saving changes…</p>}
    {ready ? <div className={styles.book}><SavedWordsDeck words={words} trackId="elementary-1" onRemove={remove} /></div>
      : <WebScreenSkeleton variant="cards" label="Loading your word bank…" />}
    {ready && words.length === 0 && <Link href="/vocabulary" className="mt-4 inline-flex min-h-11 items-center font-bold underline underline-offset-4">Find words to save →</Link>}
  </>;
}
