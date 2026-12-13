import type { ChineseLesson } from "@/lib/chinese-course-types";
import type { LessonIllustration } from "./revision-illustrated-examples";
import type { revisionMaterials } from "./revision-materials";
import { revisionSectionsFromMaterials, type RevisionSection } from "./revision-sections";

type Vocabulary = ReturnType<typeof revisionMaterials>["vocabulary"];
export type RevisionSheetData = {
  lesson: ChineseLesson;
  illustration?: LessonIllustration | null;
  grammarIllustrations?: { detail?: LessonIllustration; example?: LessonIllustration }[];
  glossary?: Record<string, string> | null;
  supplement?: Vocabulary;
};

// Recreate the server materials from the authenticated mobile revision response.
export function nativeRevisionSections(
  { lesson, illustration, grammarIllustrations, glossary, supplement }: RevisionSheetData,
  options?: Parameters<typeof revisionSectionsFromMaterials>[2],
) {
  return revisionSectionsFromMaterials(lesson, {
    illustration: illustration ?? undefined,
    grammarIllustrations: (lesson.grammar ?? []).map((_, index) => ({
      detail: grammarIllustrations?.[index]?.detail,
      example: grammarIllustrations?.[index]?.example,
    })),
    vocabulary: [...lesson.words, ...supplement ?? []],
    glossary: glossary ? new Map(Object.entries(glossary)) : null,
  }, options);
}

// Web offsets are block-based, so a mark survives reflow and reading-mode changes.
// Older RN readers stored section IDs or the first word/phrase in a page group.
export function revisionBookmarkOffset(mark: string | null, sections: RevisionSection[], vocabulary: Vocabulary) {
  if (!mark) return null;
  if (mark === "intro") return 0;
  if (/^web:\d+(?:\.\d+)?$/.test(mark)) {
    const offset = Number(mark.slice(4));
    return offset < sections.reduce((total, section) => total + section.blocks.length, 0) ? offset : null;
  }
  const id = mark.startsWith("words-")
    ? `word-${vocabulary.findIndex(word => word.hanzi === mark.slice(6))}`
    : mark.replace(/^phrases-/, "phrase-");
  let start = 0;
  for (const section of sections) {
    if (section.id === mark) return start;
    const index = section.blocks.findIndex(block => block.id === id);
    if (index !== -1) return start + index;
    start += section.blocks.length;
  }
  return null;
}

export function publicImageOrigin(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash
      ? url.origin : null;
  } catch {
    return null;
  }
}
