import { Flame, Footprints, Dumbbell, Moon } from 'lucide-react';
import clsx from 'clsx';
import { fmtNumber } from '@/lib/units';
import { RING_KEYS, ringPct, valueOf, type DayStat, type RingGoals } from './model';
import { RING_NAME, RING_UNIT } from './Rings';

const ICON = { kcal: Flame, steps: Footprints, train: Dumbbell };

/** The numbers next to the rings, in the colour of their ring. */
export function RingValues({ day, goals, big }: { day: DayStat; goals: RingGoals; big?: boolean }) {
  return (
    <ul className={clsx('min-w-0', big ? 'space-y-3.5' : 'space-y-2.5')}>
      {RING_KEYS.map((k) => {
        const I = k === 'train' && day.rest ? Moon : ICON[k];
        const v = valueOf(day, k);
        const p = ringPct(day, k, goals);
        const color = `rgb(var(--ring-${k}-ink))`;
        return (
          <li key={k} data-ring={k}>
            <div className="flex items-center gap-1.5 text-[12px] font-semibold" style={{ color }}>
              <I size={13} strokeWidth={2.6} />
              {RING_NAME[k]}
              {k === 'kcal' && day.kcalEst && v != null && <span className="font-medium text-subtle">geschätzt</span>}
            </div>
            <div className={clsx('num font-bold leading-tight tracking-[-0.02em]', big ? 'text-[22px]' : 'text-[18px]')}>
              {p == null ? (
                'Ruhetag'
              ) : (
                <>
                  {v == null ? '–' : fmtNumber(v)}
                  <span className="text-[12px] font-medium tracking-normal text-subtle">
                    {' '}
                    / {fmtNumber(goals[k])} {RING_UNIT[k]}
                  </span>
                </>
              )}
            </div>
            {big && p != null && (
              <div className="mt-1 h-1.5 overflow-hidden rounded-full" style={{ background: `rgb(var(--ring-${k}-a) / 0.17)` }}>
                <div
                  className="h-full rounded-full transition-[width] duration-700"
                  style={{ width: `${Math.min(100, p * 100)}%`, background: `linear-gradient(90deg, rgb(var(--ring-${k}-a)), rgb(var(--ring-${k}-b)))` }}
                />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
