import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/db';
import type { ProgramResult } from '@/coach/types';
import { mergeDaily, valueOn } from '@/health/merge';
import { useProfile } from '@/hooks/useHealth';
import { useSettings } from '@/hooks/useData';
import { useLatestWeight } from '@/components/nutrition/shared';
import { addDays, dayKey, dayRange, parseDay } from '@/lib/day';
import type { CardioSession, Workout } from '@/db/types';
import { DEFAULT_KCAL_GOAL, DEFAULT_TRAIN_GOAL, buildDay, type DayStat, type RingGoals } from './model';

export function useRingGoals(): RingGoals {
  const s = useSettings();
  const p = useProfile();
  return useMemo(() => ({ kcal: s.ringKcal ?? DEFAULT_KCAL_GOAL, steps: p.stepGoal, train: s.ringTrainMin ?? DEFAULT_TRAIN_GOAL }), [s.ringKcal, s.ringTrainMin, p.stepGoal]);
}

function by<T>(list: T[], key: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of list) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
  return m;
}

/** Ring data for every day from `from` to `to` (inclusive, not beyond today). */
export function useDays(from: string, to: string): Map<string, DayStat> | undefined {
  const profile = useProfile();
  const weight = useLatestWeight();
  const raw = useLiveQuery(async () => {
    const [metrics, workouts, cardio, program] = await Promise.all([
      db.healthMetrics.where('date').between(from, to, true, true).toArray(),
      db.workouts
        .where('startedAt')
        .between(parseDay(from).getTime(), parseDay(addDays(to, 1)).getTime(), true, false)
        .toArray(),
      db.cardio.where('date').between(from, to, true, true).toArray(),
      db.programs.get('current'),
    ]);
    return { from, to, metrics, workouts: workouts.filter((w) => w.status === 'completed' && w.totalSets > 0), cardio, program };
  }, [from, to]);
  return useMemo(() => {
    if (!raw) return undefined;
    const merged = mergeDaily(raw.metrics, profile.sourcePriority);
    const ws = by<Workout>(raw.workouts, (w) => dayKey(w.startedAt));
    const cs = by<CardioSession>(raw.cardio, (c) => c.date);
    const program = raw.program ? { weekdays: new Set((raw.program.result as ProgramResult).days.map((d) => d.weekday)), since: dayKey(raw.program.createdAt) } : null;
    const today = dayKey();
    const out = new Map<string, DayStat>();
    for (const date of dayRange(raw.from, raw.to < today ? raw.to : today))
      out.set(
        date,
        buildDay({
          date,
          steps: valueOn(merged, 'steps', date)?.value ?? null,
          kcal: valueOn(merged, 'active_kcal', date)?.value ?? null,
          workouts: ws.get(date) ?? [],
          cardio: cs.get(date) ?? [],
          weightKg: weight.kg,
          program,
        }),
      );
    return out;
  }, [raw, profile.sourcePriority, weight.kg]);
}

export function useWaterGoalSource(): number | null | undefined {
  return useLiveQuery(async () => ((await db.programs.get('current'))?.result as ProgramResult | undefined)?.nutrition?.waterL ?? null, []);
}
