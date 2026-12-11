import Link from 'next/link';
import type { ReactNode } from 'react';
import './practice-session.css';

export function PracticePage({ title, backHref, backLabel, children }: {
  title: string; backHref: string; backLabel: string; children: ReactNode;
}) {
  return <main className="practice-page"><div className="practice-wrap">
    <Link className="practice-back" href={backHref}>← {backLabel}</Link>
    <h1>{title}</h1>
    <div className="practice-sheet">{children}</div>
  </div></main>;
}
