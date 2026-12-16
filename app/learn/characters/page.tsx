import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { BookOpen } from "lucide-react";
import { CHARACTER_LAB_GUIDE_PATH, CHARACTER_LAB_GUIDE_TITLE } from "@/lib/character-lab-guide";
import { redirect } from "next/navigation";
import { CharacterLabExperience } from "@/components/character-lab/CharacterLabExperience";
import { getPublishedCourseCatalog } from "@/lib/published-course-reader";
import { parseCharacterLabLevel } from "@/lib/character-lab-levels";
import { projectPublishedCharacterLab } from "@/lib/published-character-lab";
import { drillHref, lessonReturnHref, parseDrill, resolveDrill } from "@/lib/character-drill";
import { lessonCharacterDrills } from "@/lib/lesson-character-drills";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import "@/components/character-lab/character-lab.css";
import "@/components/character-lab/character-script-comparison.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Character Lab",
  description: "Practise characters from HSK 1–6. Watch the stroke order, trace the shape, then write it from memory.",
};

type PageProps = { searchParams: Promise<{ level?: string | string[]; lesson?: string | string[]; drill?: string | string[] }> };

export default async function CharacterLabPage({ searchParams }: PageProps) {
  const { lesson, level, drill } = await searchParams;
  const requestedDrill = parseDrill({ lesson, drill });
  const requestedLesson = typeof lesson === "string" && /^[a-z0-9-]{1,96}$/.test(lesson) ? lesson : null;
  const requestedLevel = parseCharacterLabLevel(level) ?? 1;
  let userId: string | null = null;
  if (isClerkConfigured()) {
    const identity = await auth();
    if (!identity.userId) {
      const query = requestedLesson ? `?lesson=${encodeURIComponent(requestedLesson)}` : requestedLevel !== 1 ? `?level=${requestedLevel}` : "";
      const target = requestedDrill ? drillHref(requestedDrill) : `/learn/characters${query}`;
      redirect(`/sign-in?redirect_url=${encodeURIComponent(target)}`);
    }
    userId = isDatabaseConfigured() ? await syncCurrentClerkUser() : identity.userId;
    if (!userId) redirect("/profile");
  }

  const course = await getPublishedCourseCatalog();
  const {catalogue,levelOrder} = projectPublishedCharacterLab([course]);
  const source = requestedDrill && course.findLesson(requestedDrill.lesson);
  const exercise = source && requestedDrill ? resolveDrill(requestedDrill, source, lessonCharacterDrills(source)) : null;
  const linked = requestedLesson
    ? catalogue.flatMap(entry => entry.lessons).find(item => item.slug === requestedLesson)
    : undefined;
  const initialLesson = linked?.slug ?? null;
  const initialLevel = linked?.level ?? requestedLevel;

  return (
    <main className="character-lab-page">
      <div className="character-lab-backdrop" aria-hidden="true" />
      <div className="character-lab-shell">
        <Link className="character-lab-back" href={exercise ? lessonReturnHref(exercise) : "/learn"} prefetch={false}>
          {exercise ? "← Back to lesson" : "← Learn Chinese"}
        </Link>
        <header className="character-lab-hero">
          <div className="character-lab-copy">
            <p className="character-lab-kicker">Mandario · Writing practice</p>
            <h1>{exercise?.title ?? "Character Lab"}</h1>
            <p>Watch the stroke order, trace the shape, then write it without looking.</p>
            {!exercise && <Link className="character-lab-text-button character-lab-guide-link" href={CHARACTER_LAB_GUIDE_PATH} prefetch={false}>
              <BookOpen aria-hidden="true" size={16} /> {CHARACTER_LAB_GUIDE_TITLE}
            </Link>}
          </div>
          <div className="character-lab-hero-mark" aria-hidden="true"><span>字</span></div>
        </header>
        {drill !== undefined && !exercise && <p role="status" className="character-lab-notice">
          This drill is unavailable. Choose a character below or reopen the lesson for a fresh link.
        </p>}
        <CharacterLabExperience key={`${userId ?? "preview"}:${initialLevel}:${initialLesson ?? "all"}:${exercise ? drillHref(exercise.params) : ""}`}
          drill={exercise}
          catalogue={catalogue} levelOrder={levelOrder} initialLevel={initialLevel} initialLesson={initialLesson} userId={userId}
          syncEnabled={Boolean(userId) && isDatabaseConfigured()} />
        <footer className="character-lab-attribution">
          <a href="/character-lab/strokes/NOTICE.txt" target="_blank" rel="noreferrer">Stroke data and license</a>
        </footer>
      </div>
    </main>
  );
}
