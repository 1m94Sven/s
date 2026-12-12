import { useLiveQuery } from 'dexie-react-hooks';
import { Droplet, Minus, Plus } from 'lucide-react';
import { db } from '@/db/db';
import { useLatestWeight } from '@/components/nutrition/shared';
import { fmtNumber } from '@/lib/units';
import type { ProgramResult } from '@/coach/types';
import { GLASS_ML, waterGoalMl } from './model';
import { addWater } from './repo';

/** Water for one day: glasses to tap, goal from the coach programme or the body weight. */
export function WaterCard({ date }: { date: string }) {
  const ml = useLiveQuery(async () => (await db.water.get(date))?.ml ?? 0, [date]);
  const programL = useLiveQuery(async () => ((await db.programs.get('current'))?.result as ProgramResult | undefined)?.nutrition?.waterL ?? null, []);
  const weight = useLatestWeight();
  if (ml === undefined || programL === undefined) return null;
  const goal = waterGoalMl({ programL, weightKg: weight.kg });
  const glasses = Math.round(goal / GLASS_ML);
  const full = Math.floor(ml / GLASS_ML);
  const reached = ml >= goal;
  return (
    <section className="card mt-3 p-3.5" data-testid="water-card">
      <div className="flex items-center gap-2.5">
        <span className="chip h-9 w-9 shrink-0 rounded-xl bg-sky-500/15 text-sky-500">
          <Droplet size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[13.5px] font-semibold">Wasser</div>
          <div className="num text-[11.5px] text-muted" data-testid="water-amount">
            {fmtNumber(ml / 1000, 2)} / {fmtNumber(goal / 1000, 1)} l{reached ? ' – Ziel erreicht 💧' : ''}
          </div>
        </div>
        <button className="grid h-9 w-9 place-items-center rounded-full bg-elevated text-muted hover:text-fg disabled:opacity-40" disabled={ml <= 0} onClick={() => void addWater(-GLASS_ML, date)} aria-label="Ein Glas weniger">
          <Minus size={16} />
        </button>
        <button className="grid h-9 w-9 place-items-center rounded-full bg-sky-500 text-white active:scale-95" onClick={() => void addWater(GLASS_ML, date)} aria-label="Ein Glas Wasser (250 ml)">
          <Plus size={16} />
        </button>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1" aria-hidden>
        {Array.from({ length: Math.max(glasses, full) }, (_, i) => (
          <span key={i} className={`h-5 w-3.5 rounded-b-md rounded-t-sm border-2 transition-colors ${i < full ? 'border-sky-500 bg-sky-400/80' : 'border-line bg-transparent'}`} />
        ))}
      </div>
      <p className="mt-1.5 text-[10.5px] text-subtle">1 Glas = 250 ml · Ziel {programL ? 'aus deinem Programm' : 'ca. 35 ml pro kg Körpergewicht'}</p>
    </section>
  );
}
