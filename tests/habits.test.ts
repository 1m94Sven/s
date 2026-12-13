import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db/db';
import { initDatabase } from '@/db/init';
import { exportJSON, importJSON } from '@/db/repo/backup';
import type { Habit } from '@/db/types';
import { addDays } from '@/lib/day';
import { autoDone, bestStreak, countOn, isDue, logId, rate, scheduleLabel, streak, tallyLine, todayTally, validateHabit, type Ctx, type DayFacts } from '@/habits/model';
import { addHabit, deleteHabit, moveHabit, tickHabit, updateHabit } from '@/habits/repo';

const TODAY = '2026-12-13'; // a Sunday
const at = (day: string) => new Date(`${day}T08:00:00`).getTime();
const habit = (o: Partial<Habit> = {}): Habit => ({
  id: 'h', name: 'Dehnen', emoji: '🧘', color: 'lime', days: [0, 1, 2, 3, 4, 5, 6], target: 1, auto: null, order: 0, archivedAt: null,
  createdAt: at('2026-11-01'), updatedAt: 0, ...o,
});
const goals = { steps: 8000, waterMl: 2500, sleepMin: 420 };
const ctx = (logs: Record<string, number> = {}, facts: Record<string, Partial<DayFacts>> = {}): Ctx => ({
  logs: new Map(Object.entries(logs)),
  facts: new Map(Object.entries(facts).map(([d, f]) => [d, { steps: null, waterMl: 0, workouts: 0, cardio: 0, sleepMin: null, ...f }])),
  goals,
});
const days = (n: number, from = TODAY) => Array.from({ length: n }, (_, i) => addDays(from, -i));

describe('habits model', () => {
  it('knows due days and readable schedules', () => {
    expect(isDue(habit({ days: [1, 2, 3, 4, 5] }), TODAY)).toBe(false);
    expect(isDue(habit({ days: [0, 6] }), TODAY)).toBe(true);
    expect(scheduleLabel([0, 1, 2, 3, 4, 5, 6])).toBe('Täglich');
    expect(scheduleLabel([1, 2, 3, 4, 5])).toBe('Mo–Fr');
    expect(scheduleLabel([6, 0])).toBe('Wochenende');
    expect(scheduleLabel([5, 1, 3])).toBe('Mo, Mi, Fr');
  });

  it('ticks themselves from data for auto habits', () => {
    const f = (x: Partial<DayFacts>) => ({ steps: null, waterMl: 0, workouts: 0, cardio: 0, sleepMin: null, ...x });
    expect(autoDone('steps', f({ steps: 8000 }), goals)).toBe(true);
    expect(autoDone('steps', f({ steps: 7999 }), goals)).toBe(false);
    expect(autoDone('water', f({ waterMl: 2500 }), goals)).toBe(true);
    expect(autoDone('workout', f({ cardio: 1 }), goals)).toBe(false);
    expect(autoDone('move', f({ cardio: 1 }), goals)).toBe(true);
    expect(autoDone('sleep', f({ sleepMin: 400 }), goals)).toBe(false);
    expect(autoDone('sleep', undefined, goals)).toBe(false);
    // auto habits ignore stray manual logs
    const h = habit({ auto: 'water' });
    expect(countOn(h, TODAY, ctx({ [logId('h', TODAY)]: 1 }))).toBe(0);
  });

  it('counts streaks honestly: open today keeps it, a missed due day breaks it, off days are skipped', () => {
    const h = habit({ days: [1, 2, 3, 4, 5] }); // Mo–Fr, today is Sunday
    const logs = Object.fromEntries(['2026-12-11', '2026-12-10', '2026-12-09', '2026-12-07'].map((d) => [logId('h', d), 1]));
    expect(streak(h, TODAY, ctx(logs))).toBe(3); // Fr, Do, Mi – Di missing
    expect(bestStreak(h, TODAY, ctx(logs))).toBe(3);
    const daily = habit();
    const dl = Object.fromEntries(days(4, '2026-12-12').map((d) => [logId('h', d), 1]));
    expect(streak(daily, TODAY, ctx(dl))).toBe(4); // today not yet ticked
    expect(streak(daily, TODAY, ctx({ ...dl, [logId('h', TODAY)]: 1 }))).toBe(5);
    // target 3: two ticks are not enough
    const t3 = habit({ target: 3 });
    expect(streak(t3, TODAY, ctx({ [logId('h', '2026-12-12')]: 2 }))).toBe(0);
  });

  it('never counts days before a manual habit existed, rates since creation', () => {
    const h = habit({ createdAt: at('2026-12-10') });
    const logs = Object.fromEntries(days(10).map((d) => [logId('h', d), 1]));
    expect(streak(h, TODAY, ctx(logs))).toBe(4);
    expect(rate(h, TODAY, ctx(logs))).toBe(1);
    expect(rate(h, TODAY, ctx({ [logId('h', '2026-12-12')]: 1 }))).toBeCloseTo(1 / 3); // 10., 11., 12. – today open isn't counted
    expect(rate(habit({ createdAt: at(TODAY) }), TODAY, ctx())).toBeNull();
    // auto habits: the data was already there
    const auto = habit({ auto: 'steps', createdAt: at(TODAY) });
    const facts = Object.fromEntries(days(3, '2026-12-12').map((d) => [d, { steps: 9000 }]));
    expect(streak(auto, TODAY, ctx({}, facts))).toBe(3);
  });

  it('sums up today', () => {
    const hs = [habit({ id: 'a' }), habit({ id: 'b' }), habit({ id: 'c', days: [1] })];
    const t = todayTally(hs, TODAY, ctx({ [logId('a', TODAY)]: 1 }));
    expect(t).toEqual({ done: 1, total: 2 });
    expect(tallyLine(t)).toBe('Noch 1 für heute');
    expect(tallyLine({ done: 2, total: 2 })).toMatch(/Alles geschafft/);
    expect(tallyLine({ done: 0, total: 0 })).toBe('Heute ist nichts fällig');
    expect(validateHabit({ name: ' ', days: [1], target: 1 })).toMatch(/Namen/);
    expect(validateHabit({ name: 'X', days: [], target: 1 })).toMatch(/Wochentag/);
    expect(validateHabit({ name: 'X', days: [1], target: 21 })).toMatch(/zwischen 1 und 20/);
  });
});

describe('habits storage', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await initDatabase();
  });

  it('adds, ticks (wrapping back to 0), reorders, edits and deletes', async () => {
    const a = await addHabit({ name: ' Obst ', emoji: '🍎', color: 'lime', target: 2 });
    const b = await addHabit({ name: 'Wasser', emoji: '💧', color: 'blue', auto: 'water', target: 5 });
    expect(a.name).toBe('Obst');
    expect(b.target).toBe(1); // auto habits are a single check
    expect([a.order, b.order]).toEqual([0, 1]);
    expect(await tickHabit(a, TODAY)).toBe(1);
    expect(await tickHabit(a, TODAY)).toBe(2);
    expect(await tickHabit(a, TODAY)).toBe(0); // tap again = undo
    expect(await db.habitLogs.count()).toBe(0);
    expect(await tickHabit(b, TODAY)).toBe(0); // auto: no manual ticks
    await moveHabit(await db.habits.orderBy('order').toArray(), b.id, -1);
    expect((await db.habits.orderBy('order').toArray()).map((h) => h.name)).toEqual(['Wasser', 'Obst']);
    await updateHabit(a.id, { name: 'Obst & Gemüse', days: [1, 1, 3] });
    expect(await db.habits.get(a.id)).toMatchObject({ name: 'Obst & Gemüse', days: [1, 3] });
    await expect(updateHabit(a.id, { days: [] })).rejects.toThrow(/Wochentag/);
    await tickHabit(a, TODAY);
    await deleteHabit(a.id);
    expect(await db.habitLogs.count()).toBe(0);
  });

  it('keeps habits in the backup', async () => {
    const a = await addHabit({ name: 'Lesen', emoji: '📖', color: 'amber' });
    await tickHabit(a, TODAY);
    const json = await exportJSON();
    await db.habits.clear();
    await db.habitLogs.clear();
    await importJSON(json);
    expect((await db.habits.toArray()).map((h) => h.name)).toEqual(['Lesen']);
    expect(await db.habitLogs.get(logId(a.id, TODAY))).toMatchObject({ count: 1 });
  });
});
