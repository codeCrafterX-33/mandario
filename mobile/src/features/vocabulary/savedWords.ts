import type { QueryClient } from "@tanstack/react-query";
import type { apiFetch } from "@/api/client";
import type { MobileVocabularyResponse } from "@/api/types";

type Word = MobileVocabularyResponse["savedWords"][number];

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
