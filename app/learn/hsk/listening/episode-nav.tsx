'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

export type EpisodeNavItem = {
  id: string;
  audioKey: string;
  href: string;
  metaLabel: string;
  title: string;
  isCurrent: boolean;
};

export function EpisodeNav({
  items,
  initialCompletedIds,
}: {
  items: EpisodeNavItem[];
  initialCompletedIds: string[];
}) {
  const [completedIds, setCompletedIds] = useState<Set<string>>(() => new Set(initialCompletedIds));

  useEffect(() => {
    setCompletedIds(new Set(initialCompletedIds));
  }, [initialCompletedIds]);

  useEffect(() => {
    const handleCompleted = (event: Event) => {
      const episodeId = (event as CustomEvent<string>).detail;
      if (typeof episodeId !== 'string') return;
      setCompletedIds(prev => {
        if (prev.has(episodeId)) return prev;
        const next = new Set(prev);
        next.add(episodeId);
        return next;
      });
    };
    window.addEventListener('mandario-listening-completed', handleCompleted);
    return () => window.removeEventListener('mandario-listening-completed', handleCompleted);
  }, []);

  const completedCount = items.filter(item => completedIds.has(item.id)).length;

  return (
    <nav aria-label="Listening episodes">
      <div className="listening-nav-head">
        <h2>Episodes</h2>
        {completedCount > 0 && (
          <span className="listening-nav-count">
            {completedCount}/{items.length} done
          </span>
        )}
      </div>
      {items.map(item => {
        const isCompleted = completedIds.has(item.id);
        return (
          <Link
            key={item.audioKey}
            href={item.href}
            aria-current={item.isCurrent ? 'page' : undefined}
          >
            <span className="listening-nav-meta">{item.metaLabel}</span>
            <span className="listening-nav-title">{item.title}</span>
            {isCompleted && (
              <span className="listening-completed-sticker">
                <span aria-hidden="true">✓</span> Completed
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
