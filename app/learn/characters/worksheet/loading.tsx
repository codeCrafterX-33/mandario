import Link from "next/link";
import "@/components/character-lab/character-lab.css";
import "./worksheet.css";

export default function LoadingWorksheet() {
  return (
    <main className="character-lab-page worksheet-desk" aria-busy="true" aria-label="Loading handwriting worksheet">
      <div className="character-lab-backdrop" aria-hidden="true" />
      <div className="character-lab-shell">
        <Link className="character-lab-back" href="/learn/characters" prefetch={false}>← Character Lab</Link>
        <div className="worksheet-layout worksheet-generator worksheet-pending">
          <div className="worksheet-controls">
            <h1>Handwriting worksheets</h1>
            <div className="worksheet-form" aria-hidden="true"><span /><span /><span /><span /><span /></div>
          </div>
          <section className="worksheet-preview">
            <h2>Print preview</h2>
            <div className="worksheet-paper" aria-hidden="true"><span /><span /><span /><span /></div>
          </section>
        </div>
      </div>
    </main>
  );
}
