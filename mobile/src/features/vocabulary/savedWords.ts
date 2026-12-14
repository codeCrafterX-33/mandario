import { useMutationState, type QueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import type { apiFetch } from "@/api/client";
import type { MobileVocabularyResponse } from "@/api/types";

type Word = MobileVocabularyResponse["savedWords"][number];
export type BookmarkIntent = { word: Word; remove: boolean };
export const bookmarkKey = ["studio-bookmark"] as const;

// AccountQueries creates a separate client per user. The intent lives only for
// the request, so a failed write never restores a stale snapshot over other edits.
export function useStudioBookmarks(confirmed?: Word[]) {
  const pending = useMutationState({
    filters: { mutationKey: bookmarkKey, status: "pending" },
    select: mutation => mutation.state.variables as BookmarkIntent,
  });
  return useMemo(() => {
    const busy = new Set(pending.map(({ word }) => word.hanzi));
    const words = !pending.length ? confirmed ?? [] : [
      ...pending.filter(intent => !intent.remove).map(intent => intent.word).reverse(),
      ...(confirmed ?? []).filter(word => !busy.has(word.hanzi)),
    ];
    return { words, busy };
  }, [confirmed, pending]);
}

export function bookmarkInFlight(client: QueryClient, hanzi: string) {
  return client.isMutating({ mutationKey: bookmarkKey, predicate: mutation =>
    (mutation.state.variables as BookmarkIntent).word.hanzi === hanzi }) > 0;
}

export async function updateSavedWord(
  client: QueryClient,
  request: typeof apiFetch,
  token: string | null,
  action: "save" | "remove",
  word: Word,
) {
  if (!token) throw new Error("Sign in again to update your Word Bank.");
  const receipt = await request<{ synced: boolean }>("/api/learn/progress", {
    method: "POST", token, body: { type: "word", action, word },
  });
  if (receipt?.synced !== true) throw new Error("Couldn’t confirm the change. Try again.");

  // Both the deck and the Word Bank embed the same saved-word collection.
  for (const key of ["mobile-vocabulary", "mobile-word-bank"]) {
    client.setQueriesData<MobileVocabularyResponse>({ queryKey: [key] }, data => {
      if (!data || data.previewMode) return data;
      const others = data.savedWords.filter(item => item.hanzi !== word.hanzi);
      return { ...data, savedWords: action === "save" ? [word, ...others] : others };
    });
  }
  for (const key of ["mobile-word-bank", "mobile-vocabulary", "mobile-lesson", "mobile-courses", "mobile-bootstrap"]) {
    void client.invalidateQueries({ queryKey: [key] });
  }
}
