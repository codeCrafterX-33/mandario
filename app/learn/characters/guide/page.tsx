import { auth } from "@clerk/nextjs/server";
import { ChevronDown, ArrowLeft, ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CHARACTER_LAB_GUIDE_PATH, CHARACTER_LAB_GUIDE_TIP, CHARACTER_LAB_GUIDE_TITLE, characterLabGuideTopics,
} from "@/lib/character-lab-guide";
import { isClerkConfigured } from "@/lib/env-flags";
import "@/components/character-lab/character-lab.css";
import "./guide.css";

export const metadata = { title: CHARACTER_LAB_GUIDE_TITLE };

export default async function CharacterLabGuidePage() {
  if (isClerkConfigured() && !(await auth()).userId) {
    redirect("/sign-in?redirect_url=" + encodeURIComponent(CHARACTER_LAB_GUIDE_PATH));
  }

  return (
    <main className="character-lab-page character-guide-page">
      <div className="character-lab-backdrop" aria-hidden="true" />
      <div className="character-lab-shell character-guide">
        <Link className="character-lab-back character-guide__link" href="/learn/characters" prefetch={false}>
          <ArrowLeft aria-hidden="true" size={16} /> Character Lab
        </Link>
        <header className="character-guide__heading">
          <h1>{CHARACTER_LAB_GUIDE_TITLE}</h1>
          <div className="character-guide__coach">
            <Image src="/images/mascot/laoshi-tip.webp" alt="" width={56} height={56} />
            <p><strong>Logan Laoshi</strong>{CHARACTER_LAB_GUIDE_TIP}</p>
          </div>
        </header>
        <div className="character-guide__index">
          {characterLabGuideTopics.map(({id, title, summary, example, tips, action}) => (
            <details key={id} name="character-guide">
              <summary>
                <h2 className="character-guide__topic">
                  <span>
                    <span>{title}</span>
                    <span className="character-guide__teaser">{summary}</span>
                  </span>
                  <ChevronDown aria-hidden="true" size={19} />
                </h2>
              </summary>
              <div className="character-guide__entry">
                {example && <div className="character-guide__example">
                  <span className="character-guide__glyph" lang="zh-Hans">{example.hanzi}</span>
                  <div>
                    <p><strong lang="zh-Latn-pinyin">{example.pinyin}</strong> · {example.meaning}</p>
                    <p>{example.note}</p>
                  </div>
                </div>}
                {tips.map(tip => <p key={tip.title}><strong>{tip.title}</strong> {tip.text}</p>)}
                <Link className="character-lab-text-button character-guide__link" prefetch={false}
                  href={action.target === "level"
                    ? "/learn/characters?level=" + action.level + "#character-lab-browse-title"
                    : action.target === "lessons" ? "/learn" : "/learn/characters/" + action.target}>
                  {action.label} <ArrowRight aria-hidden="true" size={16} />
                </Link>
              </div>
            </details>
          ))}
        </div>
      </div>
    </main>
  );
}
