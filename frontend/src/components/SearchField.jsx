import { Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { RollingHint } from './RollingHint.jsx';

/**
 * Reports on Enter. With `live`, also reports after a short pause in typing. With `rolling`, the
 * hint changes its food word every 2 seconds while the box is empty.
 */
export function SearchField({ value, onSearch, live = false, rolling = false, className = '', ...props }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (!live || text.trim() === value) return undefined;
    const timer = setTimeout(() => onSearch(text.trim()), 400);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <form role="search" className={`search-glow relative rounded-2xl ${className}`}
      onSubmit={(event) => { event.preventDefault(); onSearch(text.trim()); }}>
      <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input type="text" inputMode="search" enterKeyHint="search" aria-label="Search food or kitchens"
        placeholder={rolling ? '' : 'Search dosa, biryani, a kitchen…'} value={text} onChange={(event) => setText(event.target.value)}
        className="h-13 w-full rounded-2xl border-2 border-transparent bg-white pl-12 pr-12 text-lg text-ink outline-none placeholder:text-muted/80 focus:border-gold-400"
        {...props} />
      {rolling && !text && <RollingHint className="absolute inset-y-0 left-12 right-4" />}
      {text && (
        <button type="button" aria-label="Clear search" onClick={() => { setText(''); onSearch(''); }}
          className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-muted">
          <X className="size-5" aria-hidden="true" />
        </button>
      )}
    </form>
  );
}
