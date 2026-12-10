import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { BookShelfHero, type RevisionShelfBook, type ShelfVolumeMeta } from "@/components/learn/BookShelfHero";
import type { CourseTrack } from "@/lib/chinese-course";
import { revisionLibraryPath, revisionTrackPath } from "@/lib/revision-library";

export function RevisionLibraryPage({
  backHref,
  backLabel,
  title,
  description,
  style,
  children,
}: {
  backHref: string;
  backLabel: string;
  title: string;
  description: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-paper px-4 pb-14 pt-5 text-ink sm:px-8 sm:pt-8" style={style}>
      <div className="mx-auto max-w-6xl">
        <header className="mb-6">
          <Link href={backHref} className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-950 underline underline-offset-4">
            ← {backLabel}
          </Link>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <div>
              <h1 className="font-serif text-5xl leading-none sm:text-6xl">{title}</h1>
              <p className="mt-3 text-zinc-600">{description}</p>
            </div>
            <Link href="/profile/notes" className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-950 underline underline-offset-4">
              My Study Notes →
            </Link>
          </div>
        </header>
        {children}
      </div>
    </main>
  );
}

export function RevisionLevelShelf({ tracks }: { tracks: CourseTrack[] }) {
  const books = tracks.map((track, index): RevisionShelfBook => ({
    slug: track.id,
    number: index + 1,
    unitNumber: index + 1,
    title: track.id === "elementary-1" ? track.title : track.title.replace("Mandario ", ""),
    chinese: track.chineseTitle,
    pinyin: "",
    color: track.lessons[0].color,
  }));
  const volumeMeta: Record<string, ShelfVolumeMeta> = Object.fromEntries(tracks.map(track => {
    const count = `${track.lessons.length} LESSONS`;
    return [track.id, {
      href: revisionTrackPath(track.id),
      ctaLabel: track.id === "elementary-1" ? "Open volume" : `Open ${track.title.replace("Mandario ", "")}`,
      badgeText: count,
      spineTag: track.id === "elementary-1" ? "I" : "HSK",
      captionMeta: count,
    }];
  }));

  return <BookShelfHero lessons={books} volumeMeta={volumeMeta} revisionShelf="levels" />;
}

export function RevisionNotebookShelf({ track }: { track: CourseTrack }) {
  const books = track.lessons.map(({ slug, number, unitNumber, title, chinese, pinyin, color }): RevisionShelfBook => ({
    slug, number, unitNumber, title, chinese, pinyin, color,
  }));
  const volumeMeta: Record<string, ShelfVolumeMeta> = Object.fromEntries(books.map(book => [
    book.slug,
    {
      href: `${revisionLibraryPath}/${book.slug}`,
      ctaLabel: `Open lesson ${book.number}`,
      badgeText: "",
      spineTag: `U${book.unitNumber}`,
      captionMeta: `UNIT ${book.unitNumber} · LESSON ${book.number}`,
    },
  ]));

  return <BookShelfHero lessons={books} volumeMeta={volumeMeta} revisionShelf="notebooks" />;
}
