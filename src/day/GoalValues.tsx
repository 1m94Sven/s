import { Flame, Footprints, Dumbbell, Moon } from 'lucide-react';
import clsx from 'clsx';
import { fmtNumber } from '@/lib/units';
import { GOAL_KEYS, goalPct, valueOf, type DayStat, type DayGoals } from './model';
import { GOAL_NAME, GOAL_UNIT } from './Mountains';

const ICON = { kcal: Flame, steps: Footprints, train: Dumbbell };

/** The numbers next to the mountains, in the same colours. */
export function GoalValues({ day, goals, big }: { day: DayStat; goals: DayGoals; big?: boolean }) {
  return (
    <ul className={clsx('min-w-0', big ? 'space-y-3.5' : 'space-y-2.5')}>
      {GOAL_KEYS.map((k) => {
        const I = k === 'train' && day.rest ? Moon : ICON[k];
        const v = valueOf(day, k);
        const p = goalPct(day, k, goals);
        const color = `rgb(var(--goal-${k}-ink))`;
        return (
          <li key={k} data-goal={k}>
            <div className="flex items-center gap-1.5 text-[12px] font-semibold" style={{ color }}>
              <I size={13} strokeWidth={2.6} />
              {GOAL_NAME[k]}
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
                    / {fmtNumber(goals[k])} {GOAL_UNIT[k]}
                  </span>
                </>
              )}
            </div>
            {big && p != null && (
              <div className="mt-1 h-1.5 overflow-hidden rounded-full" style={{ background: `rgb(var(--goal-${k}-a) / 0.17)` }}>
                <div
                  className="h-full rounded-full transition-[width] duration-700"
                  style={{ width: `${Math.min(100, p * 100)}%`, background: `linear-gradient(90deg, rgb(var(--goal-${k}-a)), rgb(var(--goal-${k}-b)))` }}
                />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
