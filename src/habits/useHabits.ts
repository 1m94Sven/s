import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/db';
import type { Habit } from '@/db/types';
import type { ProgramResult } from '@/coach/types';
import { useHealthContext } from '@/hooks/useHealth';
import { useLatestWeight } from '@/components/nutrition/shared';
import { valueOn } from '@/health/merge';
import { waterGoalMl } from '@/cardio/model';
import { addDays, dayKey } from '@/lib/day';
import { SLEEP_GOAL_MIN, todayTally, type Ctx, type DayFacts } from './model';

export const FACT_DAYS = 120;

export interface HabitsState {
  today: string;
  habits: Habit[];
  ctx: Ctx;
  tally: { done: number; total: number };
}

/** All active habits with everything needed to know what is done (logs + facts for auto habits). */
export function useHabits(): HabitsState | null {
  const [today, from] = useMemo(() => {
    const t = dayKey();
    return [t, addDays(t, -FACT_DAYS)];
  }, []);
  const habits = useLiveQuery(async () => (await db.habits.orderBy('order').toArray()).filter((h) => !h.archivedAt), []);
  const logs = useLiveQuery(() => db.habitLogs.where('date').aboveOrEqual(from).toArray(), [from]);
  const autos = useMemo(() => new Set((habits ?? []).map((h) => h.auto).filter(Boolean)), [habits]);
  const needFacts = autos.size > 0;
  const raw = useLiveQuery(async () => {
    if (!needFacts) return null;
    const [workouts, cardio, water, sleep, program] = await Promise.all([
      db.workouts
        .where('startedAt')
        .aboveOrEqual(new Date(`${from}T00:00:00`).getTime())
        .toArray(),
      db.cardio.where('date').aboveOrEqual(from).toArray(),
      db.water.where('date').aboveOrEqual(from).toArray(),
      db.sleepEntries.where('date').aboveOrEqual(from).toArray(),
      db.programs.get('current'),
    ]);
    return {
      workouts: workouts.filter((w) => w.status === 'completed').map((w) => dayKey(w.startedAt)),
      cardio: cardio.map((c) => c.date),
      water,
      sleep,
      programL: (program?.result as ProgramResult | undefined)?.nutrition?.waterL ?? null,
    };
  }, [needFacts, from]);
  const health = useHealthContext(FACT_DAYS);
  const weight = useLatestWeight();

  return useMemo(() => {
    if (!habits || !logs || raw === undefined || !health.loaded) return null;
    const facts = new Map<string, DayFacts>();
    const fact = (d: string) => {
      let f = facts.get(d);
      if (!f) facts.set(d, (f = { steps: valueOn(health.merged, 'steps', d)?.value ?? null, waterMl: 0, workouts: 0, cardio: 0, sleepMin: null }));
      return f;
    };
    if (raw) {
      for (let d = from; d <= today; d = addDays(d, 1)) fact(d);
      for (const d of raw.workouts) fact(d).workouts++;
      for (const d of raw.cardio) fact(d).cardio++;
      for (const w of raw.water) fact(w.date).waterMl = w.ml;
      for (const s of raw.sleep) fact(s.date).sleepMin = Math.max(fact(s.date).sleepMin ?? 0, s.totalMin);
    }
    const ctx: Ctx = {
      logs: new Map(logs.map((l) => [l.id, l.count])),
      facts,
      goals: { steps: health.stepGoal, waterMl: waterGoalMl({ programL: raw?.programL ?? null, weightKg: weight.kg }), sleepMin: SLEEP_GOAL_MIN },
    };
    return { today, habits, ctx, tally: todayTally(habits, today, ctx) };
  }, [habits, logs, raw, health, weight.kg, from, today]);
}
