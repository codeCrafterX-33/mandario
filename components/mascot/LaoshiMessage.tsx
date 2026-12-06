import type { ReactNode } from 'react';
import { LaoshiMascot, type LaoshiMascotMood } from './LaoshiMascot';
import './laoshi-message.css';

export function LaoshiMessage({ children, mood = 'tip' }: { children: ReactNode; mood?: LaoshiMascotMood }) {
  return (
    <div className="laoshi-message">
      <LaoshiMascot mood={mood} size="xs" />
      <div className="laoshi-message-bubble">
        <strong className="laoshi-message-name">Logan Laoshi</strong>
        <div className="laoshi-message-copy">{children}</div>
      </div>
    </div>
  );
}
