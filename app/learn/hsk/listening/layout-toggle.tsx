'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';

export function ListeningLayout({ episodes, children }: { episodes: ReactNode; children: ReactNode }) {
  const [expanded, setExpanded] = useState(true);
  const [floating, setFloating] = useState(false);
  const controlsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const observer = new IntersectionObserver(([entry]) => {
      setFloating(!entry.isIntersecting && entry.boundingClientRect.bottom < 0);
    });
    observer.observe(controls);
    return () => observer.disconnect();
  }, []);
  const Icon = expanded ? PanelLeftClose : PanelLeftOpen;

  return (
    <div className={`listening-layout${expanded ? '' : ' listening-layout-collapsed'}`}>
      <div className="listening-layout-controls" ref={controlsRef}>
        <button type="button" aria-expanded={expanded} aria-controls="listening-episodes" onClick={() => setExpanded(value => !value)}>
          <Icon size={17} aria-hidden="true" />
          {expanded ? 'Hide episodes' : 'Show episodes'}
        </button>
      </div>
      {floating && <button className="listening-floating-toggle" type="button" aria-expanded={expanded} aria-controls="listening-episodes" onClick={() => {
        setExpanded(value => !value);
        if (!expanded) {
          controlsRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
          controlsRef.current?.querySelector('button')?.focus({ preventScroll: true });
        }
      }}>
        <Icon size={18} aria-hidden="true" />
        {expanded ? 'Hide episodes' : 'Show episodes'}
      </button>}
      <div id="listening-episodes" className="listening-episodes-panel" inert={!expanded} aria-hidden={!expanded}><div className="listening-episodes-inner">{episodes}</div></div>
      {children}
    </div>
  );
}
