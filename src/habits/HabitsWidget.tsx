import { Link } from 'react-router-dom';
import { ChevronRight, CalendarCheck, Plus } from 'lucide-react';
import { isDue, tallyLine } from './model';
import { HabitCheck, Ring } from './HabitParts';
import { useHabits } from './useHabits';

/** Home screen: today's habits, ticked right here. */
export function HabitsWidget({ compact }: { compact?: boolean }) {
  const s = useHabits();
  if (!s) return null;
  const { habits, today, ctx, tally } = s;
  const head = (
    <span className="flex items-center gap-2 text-[13px] font-semibold">
      <span className="chip chip-lime h-7 w-7 rounded-[9px]">
        <CalendarCheck size={15} />
      </span>
      Gewohnheiten
    </span>
  );

  if (!habits.length)
    return (
      <Link to="/habits" className="card flex h-full items-center justify-between gap-3 p-3.5" data-testid="habits-widget">
        <div className="min-w-0">
          {head}
          <p className="mt-2 text-[12px] text-muted">Lege tägliche Routinen an – Dehnen, Lesen, Wasser …</p>
        </div>
        <span className="chip chip-lime h-9 w-9 shrink-0 rounded-full">
          <Plus size={17} />
        </span>
      </Link>
    );

  if (compact)
    return (
      <Link to="/habits" className="card block h-full p-3.5" data-testid="habits-widget">
        {head}
        <div className="mt-2.5 flex items-center gap-2.5">
          <Ring pct={tally.total ? tally.done / tally.total : 0} size={38} />
          <div className="num text-[21px] font-bold leading-tight tracking-[-0.02em]">
            {tally.done}
            <span className="text-[12px] font-semibold text-subtle"> / {tally.total}</span>
          </div>
        </div>
        <div className="mt-1 text-[10.5px] text-muted">heute erledigt</div>
      </Link>
    );

  const due = habits.filter((h) => isDue(h, today)).slice(0, 5);
  return (
    <section className="card p-3.5" data-testid="habits-widget">
      <Link to="/habits" className="flex items-center justify-between">
        {head}
        <span className="flex items-center gap-1 text-[12px] text-muted">
          <span className="num">
            {tally.done}/{tally.total}
          </span>
          <ChevronRight size={16} className="text-subtle" />
        </span>
      </Link>
      {due.length ? (
        <div className="mt-3 flex gap-3 overflow-x-auto pb-0.5" style={{ scrollbarWidth: 'none' }}>
          {due.map((h) => (
            <div key={h.id} className="flex w-[58px] shrink-0 flex-col items-center gap-1">
              <div className="relative">
                <HabitCheck h={h} date={today} ctx={ctx} size={46} />
                <span className="pointer-events-none absolute -bottom-0.5 -right-1 text-[15px] leading-none">{h.emoji}</span>
              </div>
              <span className="line-clamp-2 text-center text-[10.5px] font-medium leading-tight text-muted">{h.name}</span>
            </div>
          ))}
        </div>
      ) : null}
      <p className="mt-2 text-[11.5px] text-muted">{tallyLine(tally)}</p>
    </section>
  );
}
