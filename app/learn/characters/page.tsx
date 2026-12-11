import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { CharacterLabExperience } from "@/components/character-lab/CharacterLabExperience";
import { characterLabCatalogue, characterLabCatalogueByLevel } from "@/lib/character-lab-corpus";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import "@/components/character-lab/character-lab.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Character Lab",
  description: "Practise characters from Mandario’s HSK 1 and HSK 2 lessons. Watch the stroke order, trace the shape, then write it from memory.",
};

// Send the shared metadata once, plus the authored character order for each course.
const levelOrder = {
  1: characterLabCatalogueByLevel[1].map(character => character.id),
  2: characterLabCatalogueByLevel[2].map(character => character.id),
};

type PageProps = { searchParams: Promise<{ level?: string | string[]; lesson?: string | string[] }> };

export default async function CharacterLabPage({ searchParams }: PageProps) {
  const { lesson, level } = await searchParams;
  const requestedLesson = typeof lesson === "string" && /^[a-z0-9-]{1,80}$/.test(lesson) ? lesson : null;
  const linkedLesson = requestedLesson
    ? characterLabCatalogue.flatMap(entry => entry.lessons).find(item => item.slug === requestedLesson)
    : undefined;
  const initialLesson = linkedLesson?.slug ?? null;
  const initialLevel = linkedLesson?.level ?? (level === "2" ? 2 : 1);
  let userId: string | null = null;
  if (isClerkConfigured()) {
    const identity = await auth();
    if (!identity.userId) {
      const query = initialLesson ? `?lesson=${encodeURIComponent(initialLesson)}` : initialLevel === 2 ? "?level=2" : "";
      const target = `/learn/characters${query}`;
      redirect(`/sign-in?redirect_url=${encodeURIComponent(target)}`);
    }
    userId = isDatabaseConfigured() ? await syncCurrentClerkUser() : identity.userId;
    if (!userId) redirect("/profile");
  }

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
          catalogue={characterLabCatalogue} levelOrder={levelOrder} initialLevel={initialLevel} initialLesson={initialLesson} userId={userId}
          syncEnabled={Boolean(userId) && isDatabaseConfigured()} />
        <footer className="character-lab-attribution">
          <a href="/character-lab/strokes/NOTICE.txt" target="_blank" rel="noreferrer">Stroke data and license</a>
        </footer>
      </div>
    </main>
  );
}
