import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { CharacterLabExperience } from "@/components/character-lab/CharacterLabExperience";
import { getPublishedCourseCatalog } from "@/lib/published-course-reader";
import { projectPublishedCharacterLab } from "@/lib/published-character-lab";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import "@/components/character-lab/character-lab.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Character Lab",
  description: "Practise characters from Mandario’s HSK 1 and HSK 2 lessons. Watch the stroke order, trace the shape, then write it from memory.",
};

type PageProps = { searchParams: Promise<{ level?: string | string[]; lesson?: string | string[] }> };

export default async function CharacterLabPage({ searchParams }: PageProps) {
  const { lesson, level } = await searchParams;
  const requestedLesson = typeof lesson === "string" && /^[a-z0-9-]{1,96}$/.test(lesson) ? lesson : null;
  const requestedLevel = level === "2" ? 2 : 1;
  let userId: string | null = null;
  if (isClerkConfigured()) {
    const identity = await auth();
    if (!identity.userId) {
      const query = requestedLesson ? `?lesson=${encodeURIComponent(requestedLesson)}` : requestedLevel === 2 ? "?level=2" : "";
      const target = `/learn/characters${query}`;
      redirect(`/sign-in?redirect_url=${encodeURIComponent(target)}`);
    }
    userId = isDatabaseConfigured() ? await syncCurrentClerkUser() : identity.userId;
    if (!userId) redirect("/profile");
  }

  const {catalogue,levelOrder} = projectPublishedCharacterLab(await Promise.all([
    getPublishedCourseCatalog("hsk-1"), getPublishedCourseCatalog("hsk-2"),
  ]));
  const linked = requestedLesson
    ? catalogue.flatMap(entry => entry.lessons).find(item => item.slug === requestedLesson)
    : undefined;
  const initialLesson = linked?.slug ?? null;
  const initialLevel = linked?.level ?? requestedLevel;

  return (
    <main className="character-lab-page">
      <div className="character-lab-backdrop" aria-hidden="true" />
      <div className="character-lab-shell">
        <Link className="character-lab-back" href="/learn" prefetch={false}>← Learn Chinese</Link>
        <header className="character-lab-hero">
          <div className="character-lab-copy">
            <p className="character-lab-kicker">Mandario · Writing practice</p>
            <h1>Character Lab</h1>
            <p>Watch the stroke order, trace the shape, then write it without looking.</p>
          </div>
          <div className="character-lab-hero-mark" aria-hidden="true"><span>字</span></div>
        </header>
        <CharacterLabExperience key={`${userId ?? "preview"}:${initialLevel}:${initialLesson ?? "all"}`}
          catalogue={catalogue} levelOrder={levelOrder} initialLevel={initialLevel} initialLesson={initialLesson} userId={userId}
          syncEnabled={Boolean(userId) && isDatabaseConfigured()} />
        <footer className="character-lab-attribution">
          <a href="/character-lab/strokes/NOTICE.txt" target="_blank" rel="noreferrer">Stroke data and license</a>
        </footer>
      </div>
    </main>
  );
}
