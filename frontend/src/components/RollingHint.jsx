import { useEffect, useState } from 'react';

const WORDS = ['dosa', 'biryani', 'idli', 'thali', 'paneer', 'a kitchen'];

/** "Search dosa…", then biryani, idli and so on, each word sliding up every 2 seconds. */
export function RollingHint({ className = '' }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setInterval(() => setIndex((i) => (i + 1) % WORDS.length), 2000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className={`pointer-events-none flex items-center overflow-hidden whitespace-nowrap text-lg leading-none text-muted ${className}`} aria-hidden="true">
      <span>Search&nbsp;</span><span key={index} className="rolling-word">{WORDS[index]}…</span>
    </span>
  );
}
