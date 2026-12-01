import Link from "next/link";
import { auth, currentUser } from "@clerk/nextjs/server";
import { UserButton } from "@clerk/nextjs";
import { isClerkConfigured } from "@/lib/env-flags";

export async function SiteHeader() {
  const clerkEnabled = isClerkConfigured();
  const { userId } = clerkEnabled ? await auth() : { userId: null };
  const user = clerkEnabled && userId ? await currentUser() : null;
  const isAdmin = user?.publicMetadata.role === "admin";

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <Link className="flex items-center gap-2.5 font-black tracking-tight text-ink" href="/" prefetch={false}>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-vermilion-500 text-base font-bold text-white shadow-sm">
            汉
          </span>
          <span className="text-xl tracking-tight">Mandario</span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-6 text-sm font-semibold text-zinc-700 md:flex">
          <Link className="transition hover:text-vermilion-600" href="/hsk-exams" prefetch={false}>
            HSK Exams
          </Link>
          <Link className="transition hover:text-vermilion-600" href="/quizzes" prefetch={false}>
            Quizzes
          </Link>
          <Link className="transition hover:text-vermilion-600" href="/vocabulary" prefetch={false}>
            Vocabulary
          </Link>
          {userId ? (
            <Link className="transition hover:text-vermilion-600" href="/profile" prefetch={false}>
              Profile
            </Link>
          ) : null}
          {isAdmin ? (
            <Link
              className="rounded-full bg-zinc-900 px-3 py-1 text-xs font-bold text-white transition hover:bg-zinc-700"
              href="/admin"
              prefetch={false}
            >
              Admin
            </Link>
          ) : null}
        </nav>

        <div className="flex items-center gap-3">
          {clerkEnabled ? (
            <>
              {!userId ? <>
                <Link
                  className="rounded-full px-4 py-2 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100"
                  href="/sign-in"
                  prefetch={false}
                >
                  Sign in
                </Link>
                <Link
                  className="rounded-full bg-vermilion-500 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-vermilion-600"
                  href="/sign-up"
                  prefetch={false}
                >
                  Start free
                </Link>
              </> : <UserButton />}
            </>
          ) : (
            <>
              <Link
                className="rounded-full px-4 py-2 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100"
                href="/hsk-exams"
                prefetch={false}
              >
                Explore HSK
              </Link>
              <Link
                className="rounded-full bg-vermilion-500 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-vermilion-600"
                href="/vocabulary"
                prefetch={false}
              >
                Start free
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
