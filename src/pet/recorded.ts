import type { CardioKind, CardioSession, HealthMetric, Workout } from '@/db/types';
import { addDays, dayKey } from '@/lib/day';
import type { ChallengeStats } from './model';

/**
 * Challenges only count what the app recorded itself – nothing typed in by hand:
 * - distances: GPS-recorded sessions whose average speed fits the sport
 *   (a car or bike ride relabelled as a run does not count)
 * - steps: from the step counter or a health app, never the manual source
 * - workouts: finished live workouts with sets, at least 10 minutes long
 * - streak: consecutive days with one of the above (steps: the daily goal reached)
 */

/** Plausible average speed (km/h) of a recorded session per sport. */
export const SPEED_RANGE: Partial<Record<CardioKind, [number, number]>> = {
  walk: [1.5, 9],
  hike: [1.5, 9],
  run: [5, 25],
  bike: [5, 50],
  swim: [0.5, 6],
};

export const MIN_WORKOUT_SEC = 10 * 60;

export function isRecordedCardio(c: Pick<CardioSession, 'kind' | 'km' | 'gps'>): boolean {
  if (!c.gps || c.km == null || c.km <= 0) return false;
  const range = SPEED_RANGE[c.kind];
  return !!range && c.gps.avgKmh >= range[0] && c.gps.avgKmh <= range[1];
}

export function isRecordedWorkout(w: Pick<Workout, 'status' | 'totalSets' | 'durationSec'>): boolean {
  return w.status === 'completed' && w.totalSets > 0 && w.durationSec >= MIN_WORKOUT_SEC;
}

export function isRecordedSteps(m: Pick<HealthMetric, 'source' | 'metric'>): boolean {
  return m.metric === 'steps' && m.source !== 'manual';
}

/** Longest run of consecutive days in the set. */
export function longestRun(days: Iterable<string>): number {
  const set = new Set(days);
  let best = 0;
  for (const d of set) {
    if (set.has(addDays(d, -1))) continue; // not the start of a run
    let n = 1;
    while (set.has(addDays(d, n))) n++;
    best = Math.max(best, n);
  }
  return best;
}

export function recordedStats(input: {
  cardio: Pick<CardioSession, 'date' | 'kind' | 'km' | 'gps'>[];
  steps: Pick<HealthMetric, 'source' | 'metric' | 'date' | 'value'>[];
  workouts: Pick<Workout, 'status' | 'totalSets' | 'durationSec' | 'startedAt' | 'totalVolume'>[];
  stepGoal: number;
}): ChallengeStats {
  const active = new Set<string>();
  const longestKm: ChallengeStats['longestKm'] = {};
  for (const c of input.cardio) {
    if (!isRecordedCardio(c)) continue;
    longestKm[c.kind] = Math.max(longestKm[c.kind] ?? 0, c.km!);
    active.add(c.date);
  }
  const stepsByDay = new Map<string, number>();
  for (const m of input.steps) if (isRecordedSteps(m)) stepsByDay.set(m.date, Math.max(stepsByDay.get(m.date) ?? 0, m.value));
  let bestSteps = 0;
  for (const [d, v] of stepsByDay) {
    bestSteps = Math.max(bestSteps, v);
    if (input.stepGoal > 0 && v >= input.stepGoal) active.add(d);
  }
  const done = input.workouts.filter(isRecordedWorkout);
  for (const w of done) active.add(dayKey(w.startedAt));
  return {
    longestKm,
    bestSteps,
    bestStreak: longestRun(active),
    workouts: done.length,
    earlyWorkouts: done.filter((w) => new Date(w.startedAt).getHours() < 7).length,
    bestVolumeKg: done.reduce((m, w) => Math.max(m, w.totalVolume), 0),
  };
}
