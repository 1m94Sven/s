import { describe, expect, it } from 'vitest';
import { buildRecap } from '@/recap/model';
import { availableCards, cardFileName, shareData, statLines, weekdayOf, weekHeadline, type ShareData } from '@/share/cards';
import type { CardioSession, Workout } from '@/db/types';

const at = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 18).getTime();
};
const workout = (id: string, day: string, volume: number): Workout => ({
  id, name: 'W', planId: null, status: 'completed', startedAt: at(day), endedAt: at(day) + 3600e3, pausedAt: null, pausedMs: 0, note: '',
  durationSec: 3600, totalVolume: volume, totalSets: 3, totalReps: 30, prCount: 0, createdAt: 0, updatedAt: 0,
});
const base: ShareData = { range: '7. Dez. – 13. Dez.', days: 7, activeDays: 0, active: [] };

describe('share cards', () => {
  it('marks the active days of the week in the recap', () => {
    const cardio: CardioSession[] = [{ id: 'c', date: '2026-12-12', kind: 'run', minutes: 30, km: 5, kcal: null, note: '', createdAt: 0 }];
    const r = buildRecap({
      end: '2026-12-13', period: 'week', workouts: [workout('a', '2026-12-08', 5000)], sets: [], records: [], steps: new Map(), distanceM: new Map(), cardio,
      exerciseName: () => 'X',
    });
    const d = shareData(r);
    expect(d.active).toHaveLength(7);
    expect(d.active[0].day).toBe('2026-12-07');
    expect(d.active.filter((a) => a.on).map((a) => a.day)).toEqual(['2026-12-08', '2026-12-12']);
    expect(d.activeDays).toBe(2);
    expect(weekdayOf('2026-12-07')).toBe('Mo');
  });

  it('offers only designs with data, Kettli not in clean mode', () => {
    expect(availableCards(base)).toEqual([]);
    const d: ShareData = {
      ...base,
      activeDays: 3,
      training: { kind: 'training', workouts: 3, minutes: 150, sets: 30, reps: 300, prevWorkouts: 1 } as ShareData['training'],
      volume: { kind: 'volume', kg: 15_600, prevKg: 0, thing: null } as unknown as ShareData['volume'],
    };
    expect(availableCards(d).map((c) => c.id)).toEqual(['week', 'volume', 'stats', 'kettli']);
    expect(availableCards(d, { clean: true }).map((c) => c.id)).toEqual(['week', 'volume', 'stats']);
    expect(statLines(d)).toEqual([
      { value: '3', label: 'Workouts' },
      { value: '2,5 h', label: 'in Bewegung' },
      { value: '15,6 t', label: 'bewegt' },
    ]);
  });

  it('finds a short headline and a file name', () => {
    expect(weekHeadline(base)).toBe('Wir bleiben dran!');
    expect(weekHeadline({ ...base, activeDays: 6 })).toBe('Fast jeden Tag aktiv!');
    expect(weekHeadline({ ...base, records: { count: 2 } as ShareData['records'] })).toBe('2 neue Rekorde diese Woche!');
    expect(cardFileName('week', '2026-12-13')).toBe('heben-woche-2026-12-13.png');
    expect(cardFileName('steps', '2026-12-13')).toBe('heben-steps-2026-12-13.png');
  });
});
