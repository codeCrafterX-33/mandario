import { parsePage } from "@/lib/pagination";
import { PaginationLinks } from "@/components/ui/PaginationLinks";
import { requireAdmin } from "@/lib/admin-auth";
import { createVocabularyItemAction, deleteVocabularyItemAction } from "@/app/admin/actions";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

export default async function AdminVocabularyPage({ searchParams }: { searchParams: Promise<{ page?: string; notice?:string }> }) {
  const {page:pageParam,notice}=await searchParams;
  const page = parsePage(pageParam);
  await requireAdmin();
  const rows = await prismadb.vocabularyItem.findMany({
    take: 51,
    include:{_count:{select:{progress:true}}},
    skip: (page - 1) * 50,
    orderBy: [{ hskLevel: "asc" }, { createdAt: "desc" }, { id: "asc" }],
  });
  const hasNext = rows.length > 50;
  const items = rows.slice(0, 50);

  return (
    <main className="mx-auto max-w-7xl space-y-10 px-5 py-12 sm:px-8">
      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-black text-ink">Add Vocabulary Word</h1>
        <form action={createVocabularyItemAction} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" defaultValue={1} max={6} min={1} name="hskLevel" placeholder="HSK Level (1-6)" required type="number" />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="hanzi" placeholder="Hanzi (e.g. 学习)" required />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="pinyin" placeholder="Pinyin (e.g. xuéxí)" required />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="english" placeholder="English meaning" required />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="partOfSpeech" placeholder="Part of speech (e.g. verb)" />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="exampleHanzi" placeholder="Example Hanzi" />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="examplePinyin" placeholder="Example Pinyin" />
          <input className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" name="exampleEnglish" placeholder="Example English" />
          <button className="rounded-full bg-vermilion-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-vermilion-600" type="submit">
            Add Word
          </button>
        </form>
      </section>

      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-black text-ink">Vocabulary Bank · Page {page}</h2>
        {notice==="protected" && <p role="status">This word was not deleted. Course words and learner review history are protected.</p>}
        <div className="mt-4 divide-y divide-zinc-100">
          {items.map((item) => (
            <div className="flex flex-wrap items-center justify-between gap-4 py-3" key={item.id}>
              <div>
                <p className="font-bold text-ink">
                  <span className="mr-2 rounded bg-zinc-100 px-2 py-0.5 text-xs">HSK {item.hskLevel}</span>
                  {item.hanzi} ({item.pinyin}) — {item.english}
                </p>
              </div>
              {item.trackId || item._count.progress>0 ? <small>{item.archivedAt ? "Retired course word" : item.trackId ? "Course word" : "Has learner reviews"}</small> :
                <details><summary className="cursor-pointer">Delete…</summary>
                  <form className="mt-2" action={deleteVocabularyItemAction.bind(null, item.id)}>
                    <button className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-bold text-vermilion-700" type="submit">
                      Delete {item.hanzi} permanently
                    </button>
                  </form>
                </details>}
            </div>
          ))}
        </div>
      </section>
      <PaginationLinks page={page} hasNext={hasNext} href="/admin/vocabulary" />
    </main>
  );
}
