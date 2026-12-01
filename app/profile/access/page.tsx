import Link from "next/link";
import { redirect } from "next/navigation";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { isCurrentUserAdmin } from "@/lib/admin-auth";
import { canAccessLearningLibrary } from "@/lib/course-membership";

export const dynamic = "force-dynamic";

export default async function ProfileAccessPage() {
  const userId = await syncCurrentClerkUser();
  if (!userId) redirect("/sign-in?redirect_url=/profile/access");

  const [fullAccess, isAdmin] = await Promise.all([
    canAccessLearningLibrary(userId),
    isCurrentUserAdmin(),
  ]);

  return (
    <main className="min-h-screen bg-paper px-5 py-16 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-8">
        <div>
          <Link className="text-sm font-bold text-vermilion-600" href="/profile">
            ← Back to Profile
          </Link>
          <h1 className="mt-3 text-3xl font-black text-ink">Learning Access</h1>
        </div>

        <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-ink">
            {fullAccess ? "Full learning access" : "Sign in for learning access"}
          </h2>
          <p className="mt-2 text-sm text-zinc-600">
            {fullAccess
              ? "Your account includes every exam, quiz, and vocabulary practice activity."
              : "Sign in to use every exam, quiz, and vocabulary practice activity."}
          </p>
          <div className="mt-4 flex gap-4 text-sm font-bold text-vermilion-600">
            <Link href="/hsk-exams">Browse exams</Link>
            {fullAccess && <Link href="/vocabulary">Open vocabulary</Link>}
          </div>
          {isAdmin && (
            <Link className="mt-4 inline-block text-sm font-bold text-vermilion-600" href="/admin">
              Open admin dashboard
            </Link>
          )}
        </section>
      </div>
    </main>
  );
}
