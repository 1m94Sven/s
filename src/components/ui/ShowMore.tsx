import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

/** Long lists start short: the first `initial` rows, the rest after a tap. */
export function useShowMore<T>(items: T[] | undefined, initial: number) {
  const [all, setAll] = useState(false);
  const list = items ?? [];
  return { rows: all ? list : list.slice(0, initial), rest: all ? 0 : Math.max(0, list.length - initial), showAll: () => setAll(true) };
}

export function ShowMore({ rest, onClick, className = '' }: { rest: number; onClick: () => void; className?: string }) {
  if (rest <= 0) return null;
  return (
    <button onClick={onClick} className={`flex h-11 w-full items-center justify-center gap-1.5 text-[12.5px] font-semibold text-muted transition hover:text-fg ${className}`}>
      {rest} weitere anzeigen <ChevronDown size={15} />
    </button>
  );
}
