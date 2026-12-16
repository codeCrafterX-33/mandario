import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isClerkConfigured } from "@/lib/env-flags";
import "@/components/character-lab/character-lab.css";
import { ToneContrast } from "./ToneContrast";
import "./tones.css";

export const metadata = { title: "Tone contrast · Character Lab" };

export default async function ToneContrastPage() {
  const account = isClerkConfigured() ? await auth() : null;
  if (!account?.userId) redirect("/sign-in?redirect_url=%2Flearn%2Fcharacters%2Ftones");
  return (
    <main className="character-lab-page">
      <div aria-hidden="true" className="character-lab-backdrop" />
      <div className="character-lab-shell tone-desk">
        <Link prefetch={false} className="character-lab-back" href="/learn/characters">← Character Lab</Link>
        <h1>Tone contrast</h1>
        <ToneContrast key={account.userId} accountId={account.userId} />
      </div>
    </main>
  );
}
