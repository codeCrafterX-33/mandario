import Link from "next/link";

export function AuthUnavailable() {
  return (
    <main className="flex min-h-[80vh] items-center justify-center bg-paper px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-black text-ink">Account access is unavailable</h1>
        <p className="mt-3 text-sm leading-6 text-zinc-600">
          This Mandario instance needs Clerk configuration before you can sign in,
          create an account, or open pages that require an account.
        </p>
        <Link className="mt-5 inline-block text-sm font-bold text-vermilion-600" href="/" prefetch={false}>
          Back to Mandario
        </Link>
      </div>
    </main>
  );
}
