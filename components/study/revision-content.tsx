import type { ChineseLesson } from "@/lib/chinese-course-types";
import { revisionMaterials } from "./revision-materials";
import { revisionSectionsFromMaterials, type RevisionSection } from "./revision-sections";

export type { RevisionSection } from "./revision-sections";

export function revisionSections(lesson: ChineseLesson): RevisionSection[] {
  return revisionSectionsFromMaterials(lesson, revisionMaterials(lesson));
}
