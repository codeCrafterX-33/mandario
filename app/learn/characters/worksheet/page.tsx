import Link from "next/link";
import Image from "next/image";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { WorksheetActions } from "@/components/character-lab/WorksheetActions";
import { drillHref, drillWorksheetHref, parseDrill } from "@/lib/character-drill";
import { buildWorksheet, renderWorksheet, worksheetSize } from "@/lib/character-worksheet";
import { getPublishedLessonsBySlug } from "@/lib/published-course-reader";
import { isClerkConfigured } from "@/lib/env-flags";
import { worksheetArtwork } from "@/lib/worksheet-artwork";
import { worksheetGenerationDay, worksheetHref } from "@/lib/worksheet-input";
import { CustomWorksheet, type CustomWorksheetQuery } from "./CustomWorksheet";
import "@/components/character-lab/character-lab.css";
import "./worksheet.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Handwriting worksheet", robots: {index: false} };

type Query = CustomWorksheetQuery & {lesson?: string | string[]; drill?: string | string[]};

export default async function WorksheetPage({searchParams}: {searchParams: Promise<Query>}) {
  const query = await searchParams;
  const custom = query.lesson === undefined && query.drill === undefined;
  const params = parseDrill(query);
  const size = worksheetSize(query.size);
  const art = query.art === "1";
  const day = worksheetGenerationDay(query.day);
  const path = params ? drillWorksheetHref(params, params.mode) : "/learn/characters";
  const option = (paper: typeof size, artwork: boolean) => (
    path + (params && paper === "letter" ? "&size=letter" : "") + (params && artwork ? "&art=1" : "") +
    (params && query.day !== undefined ? "&day="+day : "")
  );
  const target = option(size, art);
  if (!isClerkConfigured() || !(await auth()).userId) {
    redirect("/sign-in?redirect_url=" + encodeURIComponent(custom ? worksheetHref({
      characters: typeof query.characters === "string" ? query.characters : undefined,
      pinyin: query.pinyin === "1", size, art, day:query.day===undefined ? undefined : day,
    }) : target));
  }
  if (custom) {
    const generator = await CustomWorksheet({ query });
    return (
      <main className="character-lab-page worksheet-desk">
        <div className="character-lab-backdrop" aria-hidden="true" />
        <div className="character-lab-shell">{generator}</div>
      </main>
    );
  }

  let sheet = null;
  let failed = false;
  if (params) {
    try {
      const course = await getPublishedLessonsBySlug([params.lesson]);
      sheet = await buildWorksheet(params, course.findLesson(params.lesson));
    } catch {
      failed = true;
    }
  }

  const back = sheet?.returnPath ?? (params ? drillHref(params) : "/learn/characters");
  const pdfPath = target.replace("/worksheet?", "/worksheet/pdf?") + (params && query.day===undefined ? "&day="+day : "");
  const artwork = sheet && art ? await worksheetArtwork().catch(() => undefined) : undefined;
  const artMissing = Boolean(sheet && art && !artwork);
  const preview = sheet && !artMissing && renderWorksheet(sheet, size, undefined, artwork, day);
  return (
    <main className="character-lab-page worksheet-desk">
      <div className="character-lab-backdrop" aria-hidden="true" />
      <div className="character-lab-shell">
        <Link href={back} className="character-lab-back" prefetch={false}>
          {sheet || failed ? "← Back to drill" : "← Character Lab"}
        </Link>
        {sheet && preview ? (
          <div className="worksheet-layout">
            <div className="worksheet-controls">
              <h1>Handwriting worksheet</h1>
              <p>{sheet.title}</p>
              <nav aria-label="Paper size" className="worksheet-options">
                <Link href={option("a4",art)} prefetch={false} scroll={false} aria-current={size==="a4" ? "page" : undefined}>A4</Link>
                <Link href={option("letter",art)} prefetch={false} scroll={false} aria-current={size==="letter" ? "page" : undefined}>US Letter</Link>
              </nav>
              <nav aria-label="Worksheet background" className="worksheet-options worksheet-background-options">
                <Link href={option(size,false)} prefetch={false} scroll={false} aria-current={!art ? "page" : undefined}>Plain paper</Link>
                <Link href={option(size,true)} prefetch={false} scroll={false} aria-current={art ? "page" : undefined}>Mandario artwork</Link>
              </nav>
              <WorksheetActions key={pdfPath} href={pdfPath} />
              <p className="worksheet-tip">Follow the numbered strokes. Trace each character twice, then cover the examples and write from memory.</p>
            </div>
            <figure className="worksheet-paper">
              <Image unoptimized src={"data:image/svg+xml;base64," + Buffer.from(preview.svg).toString("base64")}
                width={Math.round(preview.width)} height={Math.round(preview.height)}
                alt={(size==="a4" ? "A4" : "US Letter") + " preview: stroke order, tracing guides and blank writing squares for " + sheet.rows.map(r => r.id).join("、")} />
            </figure>
            <div className="worksheet-guide">
              <h2>On this sheet</h2>
              <ul>
                {sheet.rows.map(row => <li key={row.id}>
                  <span lang="zh-Hans">{row.id}</span>
                  <div><strong lang="zh-Latn-pinyin">{row.pinyin}</strong><p>{row.meaning}</p></div>
                </li>)}
              </ul>
              <a className="character-lab-text-button" href="/character-lab/strokes/NOTICE.txt" target="_blank" rel="noreferrer">Stroke data and license</a>
            </div>
          </div>
        ) : (
          <div className="character-lab-copy">
            <h1>Worksheet unavailable</h1>
            <p role="status">{artMissing ? "The artwork didn’t load. Try a plain sheet instead." : failed ? "We couldn’t load the stroke models. Please try again." : "Open a writing drill from a lesson to get a current worksheet."}</p>
            {artMissing ? <Link className="character-lab-text-button" href={option(size,false)}>Use plain paper</Link> :
              failed ? <a className="character-lab-text-button" href={target}>Try again</a>
              : <Link href="/learn" className="character-lab-text-button">Browse lessons</Link>}
          </div>
        )}
      </div>
    </main>
  );
}
