'use client';

export default function GlobalError({ reset }: { error: Error & {digest?: string}; reset: () => void }) {
  return <html lang="en"><body><main style={{maxWidth: 560, margin: '80px auto', padding: 24, fontFamily: 'system-ui'}}>
    <h1>Mandario could not load</h1><p>Please try again in a moment.</p>
    <button onClick={reset}>Try again</button>
  </main></body></html>;
}
