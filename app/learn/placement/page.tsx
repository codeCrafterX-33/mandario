import Link from 'next/link';
import { placementStages } from '@/lib/course-practice';
import { PlacementCheck } from './placement-check';
import '@/components/study/practice-session.css';
import './placement.css';

export const metadata = { title: 'Find my HSK level' };

export default function PlacementPage() {
  return <main className="placement-page">
    <div className="placement-spread">
      <header className="placement-cover">
        <Link href="/learn?track=hsk">← HSK levels</Link>
        <div>
          <h1>Find my HSK level</h1>
          <p>Answer two or three questions per level to find your starting lesson.</p>
        </div>
      </header>
      <section className="practice-sheet" aria-label="Placement check">
        <PlacementCheck stages={placementStages()} />
      </section>
    </div>
  </main>;
}
