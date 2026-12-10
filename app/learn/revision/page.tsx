import Link from "next/link";
import { BookOpen, LibraryBig } from "lucide-react";
import { RevisionLibraryPage } from "@/components/study/RevisionShelf";
import { requireRevisionAccess, revisionLibraryPath, revisionSeries } from "@/lib/revision-library";

export const metadata = {
  title: "Lesson Revision",
  description: "Revisit Mandarin lesson goals, vocabulary, grammar, and useful phrases.",
};

export default async function RevisionLibrary() {
  await requireRevisionAccess(revisionLibraryPath);

  return (
    <RevisionLibraryPage
      backHref="/learn"
      backLabel="Course library"
      title="Lesson Revision"
      description="Choose a course to revisit its vocabulary, grammar, and useful phrases."
      style={{
        backgroundImage: "linear-gradient(180deg, #faf7f2b8, #faf7f24d 55%, #faf7f21a), url('/images/mandario/learn-study-painting.webp')",
        backgroundPosition: "35% bottom",
        backgroundSize: "cover",
      }}
    >
      <ul className="grid gap-4 sm:grid-cols-2 sm:gap-6">
        {revisionSeries.map(series => {
          const Icon = series.id === "comprehensive" ? BookOpen : LibraryBig;
          return (
            <li key={series.id}>
              <Link
                href={`${revisionLibraryPath}/${series.id}`}
                className="group flex h-full items-start justify-between gap-4 rounded-xl border border-[#d8cbb6] bg-[#fffaf0] p-6 shadow-sm transition-colors hover:border-emerald-800 hover:bg-[#fffdf7] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-900 sm:p-8"
              >
                <div>
                  <Icon className="mb-5 text-emerald-900" aria-hidden="true" size={28} />
                  <h2 className="font-serif text-4xl leading-none">{series.title}</h2>
                  <p lang="zh-Hans" className="mt-2 text-emerald-900">{series.chineseTitle}</p>
                  <p className="mt-4 text-sm text-zinc-600">{series.description}</p>
                </div>
                <span aria-hidden="true" className="text-xl text-emerald-900">→</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </RevisionLibraryPage>
  );
}
