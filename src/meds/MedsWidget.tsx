import { Link } from 'react-router-dom';
import { Check, ChevronRight, Pill, Plus } from 'lucide-react';
import { useNow } from '@/hooks/useData';
import { dayKey } from '@/lib/day';
import { countdown, dosesOn, openDoses, slots, upcoming } from './model';
import { DoseCheck } from './parts';
import { useMeds } from './useMeds';

/** Home screen: the next dose with its countdown, open ones can be ticked off right here. */
export function MedsWidget({ compact }: { compact?: boolean }) {
  const data = useMeds();
  const now = useNow(true, 1000);
  if (!data) return null;
  const { meds, logs } = data;
  const head = (
    <span className="flex items-center gap-2 text-[13px] font-semibold">
      <span className="chip chip-coral h-7 w-7 rounded-[9px]">
        <Pill size={15} />
      </span>
      Medikamente
    </span>
  );
  if (!meds.length)
    return (
      <Link to="/meds" className="card flex h-full items-center justify-between gap-3 p-3.5" data-testid="meds-widget">
        <div className="min-w-0">
          {head}
          <p className="mt-2 text-[12px] text-muted">Erinnerungen für Tabletten und Vitamine</p>
        </div>
        <span className="chip chip-coral h-9 w-9 shrink-0 rounded-full">
          <Plus size={17} />
        </span>
      </Link>
    );
  const open = openDoses(meds, logs, now);
  const today = dosesOn(meds, logs, dayKey(now), now).filter((d) => !d.extra);
  const taken = today.filter((d) => d.status === 'taken').length;
  const next = slots(upcoming(meds, logs, 8, now))[0];
  const big = open.length ? 'Jetzt fällig' : next ? `in ${countdown(next.at - now)}` : today.length ? 'Heute fertig' : 'Bei Bedarf';
  const names = (open.length ? open : (next?.doses ?? [])).map((d) => d.med.name).join(', ');

  if (compact)
    return (
      <Link to="/meds" className="card block h-full p-3.5" data-testid="meds-widget">
        {head}
        <div className={`num mt-2.5 text-[17px] font-bold leading-tight tracking-[-0.02em] ${open.length ? 'text-area-train' : ''}`}>{big}</div>
        <div className="mt-1 truncate text-[11.5px] text-muted">{names || `${meds.length} angelegt`}</div>
      </Link>
    );
  return (
    <section className="card p-3.5" data-testid="meds-widget">
      <Link to="/meds" className="flex items-center justify-between">
        {head}
        <span className="flex items-center gap-1 text-[12px] text-muted">
          {today.length > 0 && (
            <span className="num">
              {taken}/{today.length}
            </span>
          )}
          <ChevronRight size={16} className="text-subtle" />
        </span>
      </Link>
      {open.length ? (
        <div className="mt-2.5 space-y-2">
          {open.slice(0, 4).map((d) => (
            <div key={d.id} className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14px] font-semibold">{d.med.name}</div>
                <div className="num text-[12px] leading-snug text-muted">{[`${d.time} Uhr`, d.med.dose, d.med.note].filter(Boolean).join(' · ')}</div>
              </div>
              <DoseCheck dose={d} size={42} />
            </div>
          ))}
        </div>
      ) : (
        <Link to="/meds" className="mt-2.5 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="num text-[19px] font-bold leading-tight tracking-[-0.02em]">{big}</div>
            <div className="truncate text-[12px] text-muted">{next ? `${names} · ${next.time} Uhr` : `${meds.length} angelegt`}</div>
          </div>
          {today.length > 0 && taken === today.length && <Check size={22} strokeWidth={2.6} className="text-good" aria-label="alles genommen" />}
        </Link>
      )}
    </section>
  );
}
