import { describe, expect, it } from 'vitest';
import { isRecordedCardio, longestRun, recordedStats } from '@/pet/recorded';

const gps = (avgKmh: number) => ({ ascentM: null, avgKmh, maxKmh: avgKmh * 1.5, guessed: 'walk' as const, startLat: 0, startLon: 0 });
const w = (startedAt: number, o: Partial<{ durationSec: number; totalSets: number; totalVolume: number; status: 'completed' | 'active' }> = {}) => ({
  status: 'completed' as const, totalSets: 5, durationSec: 1800, totalVolume: 1000, startedAt, ...o,
});
const empty = { cardio: [], steps: [], workouts: [], stepGoal: 10000 };

describe('challenges count only recorded data', () => {
  it('ignores manual cardio entries and implausible GPS speeds', () => {
    expect(isRecordedCardio({ kind: 'hike', km: 25, gps: null })).toBe(false);
    expect(isRecordedCardio({ kind: 'hike', km: 25, gps: undefined })).toBe(false);
    expect(isRecordedCardio({ kind: 'hike', km: 25, gps: gps(4.5) })).toBe(true);
    expect(isRecordedCardio({ kind: 'run', km: 10, gps: gps(60) })).toBe(false); // car ride relabelled as a run
    expect(isRecordedCardio({ kind: 'hike', km: 30, gps: gps(22) })).toBe(false); // bike ride relabelled as a hike
    expect(isRecordedCardio({ kind: 'bike', km: 40, gps: gps(24) })).toBe(true);
    const st = recordedStats({
      ...empty,
      cardio: [
        { date: '2026-12-01', kind: 'hike', km: 42, gps: null },
        { date: '2026-12-02', kind: 'hike', km: 12, gps: gps(4) },
        { date: '2026-12-03', kind: 'run', km: 30, gps: gps(80) },
      ],
    });
    expect(st.longestKm).toEqual({ hike: 12 });
  });

  it('counts steps from the step counter, not typed-in steps', () => {
    const st = recordedStats({
      ...empty,
      steps: [
        { source: 'manual', metric: 'steps', date: '2026-12-01', value: 50000 },
        { source: 'phone', metric: 'steps', date: '2026-12-02', value: 16000 },
        { source: 'google', metric: 'steps', date: '2026-12-03', value: 9000 },
      ],
    });
    expect(st.bestSteps).toBe(16000);
  });

  it('counts finished workouts of at least 10 minutes', () => {
    const t = new Date(2026, 11, 1, 6, 30).getTime();
    const st = recordedStats({
      ...empty,
      workouts: [w(t), w(t + 86400000, { durationSec: 120, totalVolume: 99999 }), w(t, { totalSets: 0 }), w(t, { status: 'active' })],
    });
    expect(st.workouts).toBe(1);
    expect(st.earlyWorkouts).toBe(1);
    expect(st.bestVolumeKg).toBe(1000);
  });

  it('streak = longest run of days with recorded activity', () => {
    expect(longestRun(['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05', '2026-12-06'])).toBe(3);
    expect(longestRun([])).toBe(0);
    const st = recordedStats({
      stepGoal: 8000,
      cardio: [{ date: '2026-12-02', kind: 'walk', km: 3, gps: gps(5) }],
      steps: [
        { source: 'phone', metric: 'steps', date: '2026-12-03', value: 9000 },
        { source: 'manual', metric: 'steps', date: '2026-12-04', value: 20000 }, // does not keep the streak
        { source: 'phone', metric: 'steps', date: '2026-12-05', value: 3000 },
      ],
      workouts: [w(new Date(2026, 11, 1, 18).getTime()), w(new Date(2026, 11, 5, 18).getTime())],
    });
    expect(st.bestStreak).toBe(3); // 1., 2., 3.
  });
});
