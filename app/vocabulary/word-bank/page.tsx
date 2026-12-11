import Link from "next/link";
import { redirect } from "next/navigation";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import { prismadb } from "@/lib/prismadb";
import { WordBank } from "@/components/learn/WordBank";
import "@/components/learn/learn.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Word Bank", description: "Review your saved Mandarin words with flip cards, pronunciation audio, and pinyin practice." };

export default async function WordBankPage() {
  const clerkEnabled = isClerkConfigured();
  const userId = clerkEnabled ? await syncCurrentClerkUser() : null;
  if (clerkEnabled && !userId) redirect("/sign-in?redirect_url=%2Fvocabulary%2Fword-bank");
  if (userId && !(await canAccessLearningLibrary(userId))) redirect("/profile");
  const accountAvailable = Boolean(userId) && isDatabaseConfigured();
  const words = accountAvailable ? await prismadb.savedCourseWord.findMany({
    where: { userId: userId! }, orderBy: { createdAt: "desc" },
    select: { hanzi: true, pinyin: true, meaning: true },
  }) : null;

  return (
    <main className="min-h-screen bg-paper px-5 py-12 sm:px-8" style={{ backgroundImage: "linear-gradient(rgba(250,247,242,.35), rgba(250,247,242,.72)), url('/images/mandario/word-bank-painting.webp')", backgroundSize: "cover", backgroundPosition: "center top", backgroundRepeat: "no-repeat" }}>
      <div className="learn-shell mx-auto max-w-6xl" style={{ background: "transparent" }}>
        <Link href="/vocabulary" className="inline-flex min-h-11 items-center font-bold text-emerald-950 underline underline-offset-4">← Vocabulary Studio</Link>
        <header className="mb-8 mt-5">
          <h1 className="text-4xl font-black tracking-tight sm:text-5xl">My Word Bank</h1>
          <p className="mt-4 max-w-2xl text-zinc-600">Your saved words, together in one place. Turn the cards, listen to each word, and practise recalling its pinyin.</p>
        </header>
        {userId && !accountAvailable ? <p role="status">Your saved words are currently unavailable. Please try again later.</p> : <WordBank key={userId ?? "guest"} initialWords={words} userId={userId} />}
      </div>
    </main>
  );
}
