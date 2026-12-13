import clsx from 'clsx';
import { Check, Flame } from 'lucide-react';
import type { Habit } from '@/db/types';
import { vibrate } from '@/services/feedback';
import { useFeedback } from '@/components/ui/Feedback';
import { addDays } from '@/lib/day';
import { AUTO_INFO, countOn, doneOn, isDue, WEEKDAYS_SHORT, weekday, type Ctx } from './model';
import { tickHabit } from './repo';
import { HabitGlyph } from './icons';

/** Round check button; for habits with a target > 1 a ring fills up with each tap. */
export function HabitCheck({ h, date, ctx, size = 44, showIcon = false }: { h: Habit; date: string; ctx: Ctx; size?: number; showIcon?: boolean }) {
  const { toast } = useFeedback();
  const count = countOn(h, date, ctx);
  const done = count >= h.target;
  const r = size / 2 - 3;
  const C = 2 * Math.PI * r;
  const onTap = async () => {
    if (h.auto) {
      toast(AUTO_INFO[h.auto].hint, 'info');
      return;
    }
    const next = await tickHabit(h, date);
    vibrate(next >= h.target ? [12, 40, 18] : 8);
  };
  return (
    <button
      type="button"
      onClick={() => void onTap()}
      aria-label={`${h.name}${h.target > 1 ? ` (${count} von ${h.target})` : ''}${done ? ' – erledigt' : ''}`}
      aria-pressed={done}
      data-testid="habit-check"
      className={clsx(`chip-${h.color} relative grid shrink-0 place-items-center rounded-full transition active:scale-90`)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill={done ? 'rgb(var(--chip))' : 'rgb(var(--chip) / 0.12)'} stroke="rgb(var(--chip) / 0.4)" strokeWidth={done ? 0 : 1.75} strokeDasharray={h.auto && !done ? '2.5 3.5' : undefined} />
        {!done && h.target > 1 && count > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="rgb(var(--chip))"
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={`${(count / h.target) * C} ${C}`}
          />
        )}
      </svg>
      {done ? (
        <Check key="done" size={size * 0.46} strokeWidth={3} className="habit-check relative text-white dark:text-[#0E0F11]" />
      ) : h.target > 1 ? (
        <span className="num relative text-[12px] font-bold" style={{ color: 'rgb(var(--chip))' }}>
          {count}/{h.target}
        </span>
      ) : showIcon ? (
        <span className="relative" style={{ color: 'rgb(var(--chip))' }}>
          <HabitGlyph value={h.emoji} size={size * 0.4} />
        </span>
      ) : null}
    </button>
  );
}

/** Last 7 days as little dots (today on the right). */
export function WeekDots({ h, today, ctx }: { h: Habit; today: string; ctx: Ctx }) {
  return (
    <div className={`chip-${h.color} flex gap-[5px]`} aria-hidden>
      {Array.from({ length: 7 }, (_, i) => {
        const d = addDays(today, i - 6);
        const due = isDue(h, d);
        const done = due && doneOn(h, d, ctx);
        return (
          <span key={d} className="flex flex-col items-center gap-[3px]">
            <span
              className={clsx('h-[9px] w-[9px] rounded-full', !due && 'opacity-30')}
              style={{ background: done ? 'rgb(var(--chip))' : due ? 'rgb(var(--chip) / 0.16)' : 'rgb(var(--fg) / 0.12)' }}
            />
            <span className="text-[8.5px] font-medium leading-none text-subtle">{WEEKDAYS_SHORT[weekday(d)].slice(0, 1)}</span>
          </span>
        );
      })}
    </div>
  );
}

export function StreakBadge({ n }: { n: number }) {
  if (n < 2) return null;
  return (
    <span
      className="num inline-flex items-center gap-0.5 rounded-full bg-orange-500/12 px-1.5 py-[1px] text-[11px] font-semibold text-orange-600 dark:text-orange-400"
      title={`${n} Tage in Folge`}
    >
      <Flame size={11} /> {n}
    </span>
  );
}


/** Progress ring for today's tally. */
export function Ring({ pct, size = 56 }: { pct: number; size?: number }) {
  const r = size / 2 - 5;
  const C = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} className="chip-lime shrink-0 -rotate-90" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--chip) / 0.15)" strokeWidth={7} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="rgb(var(--chip))"
        strokeWidth={7}
        strokeLinecap="round"
        strokeDasharray={`${pct * C} ${C}`}
        style={{ transition: 'stroke-dasharray .5s var(--ease-out)' }}
      />
    </svg>
  );
}
