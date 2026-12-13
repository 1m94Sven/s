import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/db';
import { getProfile } from '@/health/repo';
import { mergeDaily } from '@/health/merge';
import { parseDay } from '@/lib/day';
import { useExerciseName, useSettings } from '@/hooks/useData';
import { buildRecap, recapRange, type Recap, type RecapPeriod } from './model';

/** Loads everything the story needs (only local data) and builds the slides. undefined while loading. */
export function useRecap(period: RecapPeriod, end: string): Recap | undefined {
  const name = useExerciseName();
  const { exerciseLang } = useSettings();
  return useLiveQuery(async () => {
    const { from, to, prevFrom } = recapRange(end, period);
    const startMs = parseDay(prevFrom).getTime();
    const endMs = parseDay(to).getTime() + 86_400_000;
    const workouts = await db.workouts.where('startedAt').between(startMs, endMs, true, false).toArray();
    const curStart = parseDay(from).getTime();
    const ids = workouts.filter((w) => w.startedAt >= curStart).map((w) => w.id);
    const [sets, records, profile, metrics, cardio, exercises] = await Promise.all([
      ids.length ? db.sets.where('workoutId').anyOf(ids).toArray() : [],
      db.records.where('achievedAt').between(curStart, endMs, true, false).toArray(),
      getProfile(),
      db.healthMetrics.where('date').between(from, to, true, true).filter((m) => m.metric === 'steps' || m.metric === 'distance_m').toArray(),
      db.cardio.where('date').between(from, to, true, true).toArray(),
      db.exercises.toArray(),
    ]);
    const merged = mergeDaily(metrics, profile.sourcePriority);
    const steps = new Map<string, number>();
    const distanceM = new Map<string, number>();
    for (const m of merged.values()) {
      if (m.metric === 'steps') steps.set(m.date, m.value);
      if (m.metric === 'distance_m') distanceM.set(m.date, m.value);
    }
    const exMap = new Map(exercises.map((e) => [e.id, e]));
    return buildRecap({ end, period, workouts, sets, records, steps, distanceM, cardio, exerciseName: (id) => name(exMap.get(id)) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, end, exerciseLang]);
}
