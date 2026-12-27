import { describe, expect, it } from 'vitest';
import type { Plan, Workout } from '@/db/types';
import { nextPlan } from '@/lib/rotation';
import { volumeTrend } from '@/lib/stats';
import { formatDuration, relativeDayInline } from '@/lib/time';
import { relativeDayShort } from '@/lib/day';
import { daysForAverage } from '@/nutrition/days';
import { adviseNext, targetReps } from '@/coach/progression';

const now = new Date(2026, 11, 27, 18).getTime();
const DAY = 86_400_000;
const plan = (id: string, n = 3) => ({ id, name: id, exercises: Array.from({ length: n }, (_, i) => ({ id: `${id}${i}` })) }) as unknown as Plan;
const wo = (planId: string | null, daysAgo: number, totalSets = 12) => ({ planId, status: 'completed', totalSets, startedAt: now - daysAgo * DAY }) as unknown as Workout;

describe('next plan', () => {
  it('suggests the used plan whose turn was longest ago', () => {
    const r = nextPlan([plan('push'), plan('pull'), plan('legs')], [wo('push', 2), wo('pull', 6), wo('legs', 4), wo('pull', 20)], now);
    expect(r).toMatchObject({ plan: { id: 'pull' }, lastAt: now - 6 * DAY });
  });
  it('ignores never used, long abandoned and empty plans and workouts without sets', () => {
    expect(nextPlan([plan('new'), plan('old'), plan('empty', 0), plan('aborted')], [wo('old', 80), wo('empty', 2), wo('aborted', 1, 0), wo(null, 1)], now)).toBeNull();
  });
});

describe('volume trend', () => {
  it('does not count weeks before the first workout or the running week', () => {
    expect(volumeTrend([0, 0, 0, 0, 100, 100, 100, 100, 5])).toBe(0);
    expect(volumeTrend([100, 100, 120, 120, 0])).toBe(20);
  });
  it('needs enough finished weeks', () => {
    expect(volumeTrend([0, 0, 100, 200, 300])).toBeNull();
    expect(volumeTrend([])).toBeNull();
  });
});

describe('texts', () => {
  it('rounds durations without "60 Min"', () => {
    expect(formatDuration(3590)).toBe('1 Std');
    expect(formatDuration(7190)).toBe('2 Std');
    expect(formatDuration(45 * 60)).toBe('45 Min');
    expect(formatDuration(3600 + 12 * 60)).toBe('1 Std 12 Min');
  });
  it('writes days correctly inside a sentence', () => {
    expect(relativeDayInline(now, now)).toBe('heute');
    expect(relativeDayInline(now - 3 * DAY, now)).toBe('vor 3 Tagen');
  });
  it('short list dates name the year only when it differs', () => {
    expect(relativeDayShort('2026-12-27', '2026-12-27')).toBe('Heute');
    expect(relativeDayShort('2026-12-07', '2026-12-27')).not.toContain('2026');
    expect(relativeDayShort('2025-12-07', '2026-12-27')).toContain('2025');
  });
});

describe('nutrition averages', () => {
  it('leave the running day out unless it is the only one', () => {
    const has = (d: string) => d !== 'b';
    expect(daysForAverage(['a', 'b', 'c', 'today'], has, 'today')).toEqual(['a', 'c']);
    expect(daysForAverage(['today'], has, 'today')).toEqual(['today']);
  });
});

describe('target reps per set', () => {
  const last = [10, 11, 9, 8].map((reps) => ({ kind: 'normal' as const, weight: 60, reps, holdSec: null }));
  it('every set gets one more, never a step back, up to the top of the range', () => {
    const a = adviseNext({ exerciseId: 'ex-bench-press', target: '6-10', tracking: 'weight_reps', last })!;
    expect(last.map((s) => targetReps(a, '6-10', s))).toEqual([10, 10, 10, 9]);
  });
  it('a lighter set is not comparable; more weight starts at the bottom of the range', () => {
    const a = adviseNext({ exerciseId: 'ex-bench-press', target: '6-10', tracking: 'weight_reps', last })!;
    expect(targetReps(a, '6-10', { weight: 40, reps: 12 })).toBe(9);
    const up = adviseNext({ exerciseId: 'ex-bench-press', target: '6-10', tracking: 'weight_reps', last: last.map((s) => ({ ...s, reps: 10 })) })!;
    expect(targetReps(up, '6-10', { weight: 60, reps: 10 })).toBe(6);
  });
});
