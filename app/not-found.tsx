import Link from 'next/link';

export default function NotFound() {
  return <main className="mx-auto max-w-xl px-6 py-20 text-center">
    <h1 className="text-3xl font-bold">Page not found</h1>
    <p className="mt-4">This page may have moved or is no longer available.</p>
    <Link href="/" className="mt-6 inline-block font-bold underline">Back to Mandario</Link>
  </main>;
}
