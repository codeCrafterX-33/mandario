'use client';

export default function ErrorPage({ reset }: { error: Error & {digest?: string}; reset: () => void }) {
  return <main className="mx-auto max-w-xl px-6 py-20 text-center">
    <h1 className="text-3xl font-bold">This page could not load</h1>
    <p className="mt-4">Please try again. Your saved progress is still available in your account.</p>
    <button className="mt-6 rounded-full bg-ink px-6 py-3 text-white" onClick={reset}>Try again</button>
  </main>;
}
