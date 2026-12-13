import { describe, expect, it } from 'vitest';
import { buildRecap, compareDistance, compareWeight, recapRange } from '@/recap/model';
import type { CardioSession, PersonalRecord, Workout, WorkoutSet } from '@/db/types';

const at = (day: string, h = 18) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, h).getTime();
};
const workout = (id: string, day: string, volume: number): Workout => ({
  id, name: 'W', planId: null, status: 'completed', startedAt: at(day), endedAt: at(day, 19), pausedAt: null, pausedMs: 0, note: '',
  durationSec: 3600, totalVolume: volume, totalSets: 3, totalReps: 30, prCount: 0, createdAt: 0, updatedAt: 0,
});
const set = (id: string, workoutId: string, exerciseId: string, weight: number, reps: number): WorkoutSet => ({
  id, workoutId, workoutExerciseId: 'we', exerciseId, order: 0, kind: 'normal' as WorkoutSet['kind'], weight, reps, holdSec: null,
  completed: 1, completedAt: 1, timerStartedAt: null, timerPausedMs: 0, durationSec: null, createdAt: 0, updatedAt: 0,
});

describe('recap', () => {
  it('compares weight and distance with everyday things', () => {
    expect(compareWeight(10)).toBeNull();
    expect(compareWeight(12_000)).toEqual({ count: 1, label: 'Linienbus' });
    expect(compareWeight(18_000)?.label).toBe('Linienbusse');
    expect(compareWeight(6_100)?.label).toBe('Elefant');
    expect(compareDistance(43)?.label).toBe('Marathon');
    expect(compareDistance(300)?.label).toBe('Marathons');
    expect(compareDistance(12)?.label).toBe('Parkruns');
  });

  it('uses the last 7 / 30 days and the period before', () => {
    expect(recapRange('2026-12-13', 'week')).toEqual({ from: '2026-12-07', to: '2026-12-13', prevFrom: '2026-11-30', prevTo: '2026-12-06' });
    expect(recapRange('2026-12-13', 'month').from).toBe('2026-11-14');
  });

  it('builds slides only for data that exists', () => {
    const r = buildRecap({
      end: '2026-12-13', period: 'week', workouts: [], sets: [], records: [], steps: new Map(), distanceM: new Map(), cardio: [],
      exerciseName: () => 'X',
    });
    expect(r.slides.map((s) => s.kind)).toEqual(['intro', 'empty']);
  });

  it('summarises training, records, steps and cardio', () => {
    const workouts = [workout('a', '2026-12-08', 8_000), workout('b', '2026-12-10', 6_000), workout('old', '2026-12-01', 7_000), workout('older', '2026-11-01', 99_000)];
    const sets = [set('1', 'a', 'squat', 100, 5), set('2', 'a', 'squat', 110, 3), set('3', 'b', 'squat', 105, 5), set('4', 'b', 'bench', 80, 8), set('5', 'old', 'bench', 200, 1)];
    const records: PersonalRecord[] = [
      { id: 'r1', exerciseId: 'squat', type: 'weight', value: 110, weight: 110, reps: 3, prevValue: 100, prevWeight: 100, prevReps: 5, workoutId: 'a', setId: '2', achievedAt: at('2026-12-08') },
      { id: 'r2', exerciseId: '__workout__', type: 'workoutVolume', value: 8000, weight: null, reps: null, prevValue: null, prevWeight: null, prevReps: null, workoutId: 'a', setId: null, achievedAt: at('2026-12-08') },
      { id: 'r3', exerciseId: 'bench', type: 'reps', value: 8, weight: 80, reps: 8, prevValue: 6, prevWeight: 80, prevReps: 6, workoutId: 'old', setId: '5', achievedAt: at('2026-12-01') },
    ];
    const cardio: CardioSession[] = [
      { id: 'c', date: '2026-12-12', kind: 'run', minutes: 30, km: 5.2, kcal: null, note: '', createdAt: 0 },
      { id: 'c0', date: '2026-12-02', kind: 'bike', minutes: 90, km: 30, kcal: null, note: '', createdAt: 0 },
    ];
    const steps = new Map([['2026-12-08', 8000], ['2026-12-09', 12000], ['2026-12-05', 50000]]);
    const r = buildRecap({ end: '2026-12-13', period: 'week', workouts, sets, records, steps, distanceM: new Map(), cardio, exerciseName: (id) => (id === 'squat' ? 'Kniebeuge' : 'Bankdrücken') });
    const by = Object.fromEntries(r.slides.map((s) => [s.kind, s]));
    expect(r.slides.map((s) => s.kind)).toEqual(['intro', 'training', 'volume', 'top', 'records', 'steps', 'cardio', 'outro']);
    expect(by.intro).toMatchObject({ activeDays: 3, days: 7 });
    expect(by.training).toMatchObject({ workouts: 2, minutes: 120, sets: 4, reps: 21, prevWorkouts: 1 });
    expect(by.volume).toMatchObject({ kg: 14_000, prevKg: 7_000, thing: { label: 'Linienbusse' } });
    expect(by.top).toMatchObject({ name: 'Kniebeuge', sets: 3, bestKg: 110, bestReps: 3 });
    // the workout volume record and the one from last week are not counted
    expect(by.records).toMatchObject({ count: 1, list: [{ name: 'Kniebeuge', type: 'weight' }] });
    expect(by.steps).toMatchObject({ total: 20_000, perDay: 10_000, best: 12_000, km: 15 });
    expect(by.cardio).toMatchObject({ sessions: 1, minutes: 30, km: 5.2, topKind: 'run' });
    const outro = by.outro as Extract<(typeof r.slides)[number], { kind: 'outro' }>;
    expect(outro.lines.map((l) => l.label)).toEqual(['Aktive Tage', 'Workouts', 'Bewegtes Gewicht', 'Rekorde', 'Schritte', 'Ausdauer']);
    expect(outro.lines[2].value).toBe('14 t');
  });
});
