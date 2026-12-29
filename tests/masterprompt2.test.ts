import { moonPhase, skyAt, sunTimes } from '@/day/sky';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db/db';
import type { Med, MedLog, WorkoutSet } from '@/db/types';
import { initDatabase } from '@/db/init';
import { addExerciseToWorkout, addSet, completeSet, finishWorkout, setWorkoutSuperset, startWorkout, updateSet } from '@/db/repo/workouts';
import { savePlan, newPlanExercise } from '@/db/repo/plans';
import { afterDrag, flowAfter, moveBy, normalizeSupersets, partnersOf, setSuperset, supersetLabels } from '@/lib/superset';
import { isWorkKind, setTag, toggleTag } from '@/lib/setKinds';
import { DEFAULT_KCAL_GOAL, buildDay, dayScore, estimateKcal, hint, isPerfect, monthEnd, monthGrid, monthSum, goalPct, shiftMonth } from '@/day/model';
import { adherence, countdown, daysLeft, doseId, dosesOn, isLow, openDoses, planText, upcoming, validateMed } from '@/meds/model';
import { deleteMed, restoreMed, saveMed, setDose, takeNow } from '@/meds/repo';
import { planReminders } from '@/meds/notify';
import { addDays, dayKey } from '@/lib/day';
import { DEFAULT_LAYOUT } from '@/components/dashboard/layout';

beforeEach(async () => {
  await db.delete();
  await db.open();
  await initDatabase();
});

describe('set kinds and notes', () => {
  it('tags, work sets, note chips', () => {
    expect(setTag('normal', 2)).toBe('3');
    expect(setTag('drop', 2)).toBe('D');
    expect([isWorkKind('normal'), isWorkKind(undefined), isWorkKind('failure'), isWorkKind('drop'), isWorkKind('warmup')]).toEqual([true, true, true, false, false]);
    const a = toggleTag('Ellbogen enger', 'Zu schwer');
    expect(a).toBe('Ellbogen enger · Zu schwer');
    expect(toggleTag(a, 'Zu schwer')).toBe('Ellbogen enger');
  });

  it('kind and note come back in the next workout; drop sets need no rest', async () => {
    const [ex] = await db.exercises.toArray();
    const w = await startWorkout();
    const we = await addExerciseToWorkout(w, ex.id);
    const list = async (id: string) => (await db.sets.where('workoutExerciseId').equals(id).toArray()).sort((a, b) => a.order - b.order);
    while ((await list(we)).length < 2) await addSet(we);
    const [s1, s2] = await list(we);
    await updateSet(s2.id, { kind: 'drop', note: 'Schulter tief lassen' });
    const done = async (s: WorkoutSet, weight: number) => {
      await updateSet(s.id, { weight, reps: 10, holdSec: 30 });
      return completeSet(s.id);
    };
    const r = await done(s1, 80);
    expect(r.flow?.rest).toBe(false); // straight into the drop set
    await done(s2, 60);
    for (const s of (await list(we)).slice(2)) await db.sets.delete(s.id);
    await finishWorkout(w);

    const w2 = await startWorkout();
    const we2 = await addExerciseToWorkout(w2, ex.id);
    expect((await list(we2)).map((s) => s.kind)).toContain('drop');
  });
});

describe('supersets', () => {
  const L = (s: string) => s.split(' ').map((x) => ({ id: x[0], superset: x[1] ?? null }));
  const ids = (l: { id: string }[]) => l.map((x) => x.id).join('');
  it('connect, label, move, drag, dissolve', () => {
    const l = setSuperset(L('a b c d'), 'a', ['c'], 'S');
    expect(ids(l)).toBe('acbd');
    expect(supersetLabels(l).get('c')!.tag).toBe('A2');
    expect(partnersOf(l, 'a').map((x) => x.id)).toEqual(['c']);
    expect(ids(moveBy(l, 'b', -1))).toBe('bacd'); // jumps over the whole superset
    expect(normalizeSupersets(L('aS b cS')).every((x) => !x.superset)).toBe(true);
    expect(afterDrag([l[0], l[2], l[1], l[3]], 'b').filter((x) => x.superset).length).not.toBe(1);
    expect(setSuperset(l, 'a', [], 'T').some((x) => x.superset)).toBe(false);
  });
  it('alternates and rests after the round', () => {
    const ex = L('aS bS');
    const s = (id: string, w: string, order: number, completed: 0 | 1) => ({ id, workoutExerciseId: w, order, completed, kind: 'normal' as const });
    const f1 = flowAfter(ex, [s('a1', 'a', 0, 1), s('a2', 'a', 1, 0), s('b1', 'b', 0, 0), s('b2', 'b', 1, 0)], 'a1');
    expect([f1.rest, f1.next?.id]).toEqual([false, 'b1']);
    const f2 = flowAfter(ex, [s('a1', 'a', 0, 1), s('a2', 'a', 1, 0), s('b1', 'b', 0, 1), s('b2', 'b', 1, 0)], 'b1');
    expect([f2.rest, f2.next?.id]).toEqual([true, 'a2']);
  });
  it('is kept in plan and workout', async () => {
    const [a, b, c] = await db.exercises.toArray();
    const x = [a, b, c].map((e, i) => ({ ...newPlanExercise(e.id), superset: i < 2 ? 'S' : null }));
    const id = await savePlan({ name: 'Test', description: '', color: '#000', exercises: x });
    const w = await startWorkout({ planId: id });
    const wes = (await db.workoutExercises.where('workoutId').equals(w).toArray()).sort((p, q) => p.order - q.order);
    expect(wes.map((e) => !!e.superset)).toEqual([true, true, false]);
    await setWorkoutSuperset(w, wes[0].id, []);
    expect((await db.workoutExercises.where('workoutId').equals(w).toArray()).some((e) => e.superset)).toBe(false);
  });
});

describe('sky', () => {
  const H = 3_600_000;
  const len = (d: Date) => (sunTimes(d).set - sunTimes(d).rise) / H;
  it('days are long in summer and short in winter', () => {
    expect(len(new Date(2026, 5, 21))).toBeCloseTo(16.6, 0);
    expect(len(new Date(2026, 11, 21))).toBeCloseTo(7.9, 0);
    const { rise, set } = sunTimes(new Date(2026, 2, 20));
    expect(Math.abs(new Date(rise).getHours() - 6)).toBeLessThanOrEqual(1);
    expect(Math.abs(new Date(set).getHours() - 18)).toBeLessThanOrEqual(1);
  });
  it('sun by day, moon by night, both travel from left to right without a jump', () => {
    const { rise, set } = sunTimes(new Date(2026, 11, 29));
    const next = sunTimes(new Date(2026, 11, 30)).rise;
    const at = (ms: number) => skyAt(new Date(ms));
    expect(at((rise + set) / 2)).toMatchObject({ body: 'sun', light: 1, glow: 0 });
    expect(at((rise + set) / 2).t).toBeCloseTo(0.5, 5);
    expect(at(set - 60_000).body).toBe('sun');
    expect(at(set + 60_000).body).toBe('moon');
    expect(at(set - 60_000).glow).toBeGreaterThan(0.8);
    // over midnight the moon simply goes on
    const night = Array.from({ length: 50 }, (_, i) => at(set + 60_000 + ((next - set - 120_000) * i) / 49));
    expect(night.every((s, i) => s.body === 'moon' && (!i || s.t > night[i - 1].t))).toBe(true);
    expect([night[0].t < 0.01, night[49].t > 0.99, night[25].light]).toEqual([true, true, 0]);
    // brightness changes smoothly
    let last = at(rise - 2 * H).light;
    for (let m = rise - 2 * H; m < rise + 2 * H; m += 60_000) {
      const l = at(m).light;
      expect(l - last).toBeLessThan(0.02);
      last = l;
    }
  });
  it('knows the phase of the moon', () => {
    expect(moonPhase(Date.UTC(2024, 3, 8, 18, 21))).toSatisfy((p: number) => p < 0.03 || p > 0.97); // solar eclipse = new moon
    expect(moonPhase(Date.UTC(2025, 2, 14, 6, 55))).toBeCloseTo(0.5, 1); // lunar eclipse = full moon
  });
});

describe('daily goals', () => {
  const goals = { kcal: DEFAULT_KCAL_GOAL, steps: 10000, train: 45 };
  const w = (min: number) => ({ durationSec: min * 60, totalVolume: 1000 }) as never;
  const day = (o: object) => buildDay({ date: '2026-12-15', steps: null, kcal: null, workouts: [], cardio: [], weightKg: 80, program: null, ...o });
  it('estimates only without a measurement and never invents values', () => {
    expect(day({ weightKg: null, steps: 5000 }).kcal).toBeNull();
    expect(day({}).kcal).toBeNull();
    expect(day({ steps: 10000 })).toMatchObject({ kcal: 400, kcalEst: true });
    expect(day({ steps: 10000, kcal: 610 })).toMatchObject({ kcal: 610, kcalEst: false });
    // a run is already part of the steps
    expect(estimateKcal({ steps: 10000, workouts: [], cardio: [{ kind: 'run', minutes: 30, kcal: 380 }], weightKg: 80 })).toBe(400);
  });
  it('score, perfect day, rest day', () => {
    const d = day({ steps: 5000, kcal: 1000, workouts: [w(45)] });
    expect(dayScore(d, goals)).toBe(83);
    expect(isPerfect(d, goals)).toBe(false);
    expect(hint(d, goals)).toMatch(/5\.000 Schritte/);
    const program = { weekdays: new Set([0]), since: '2026-12-01' }; // Monday only, the 15th is a Tuesday
    const rest = day({ steps: 10000, kcal: 500, program });
    expect(goalPct(rest, 'train', goals)).toBeNull();
    expect(isPerfect(rest, goals)).toBe(true);
    expect(day({ program: { ...program, since: '2026-12-20' } }).rest).toBe(false);
    expect(day({ program, workouts: [w(20)] }).rest).toBe(false);
  });
  it('month grid and sums', () => {
    const g = monthGrid('2026-12-15');
    expect(g.slice(0, 2)).toEqual([null, '2026-12-01']); // 1 December 2026 is a Tuesday
    expect(g.filter(Boolean)).toHaveLength(31);
    expect(monthEnd('2028-02-10')).toBe('2028-02-29');
    expect([shiftMonth('2026-12-01', 1), shiftMonth('2026-01-01', -1)]).toEqual(['2027-01-01', '2025-12-01']);
    expect(monthSum([day({ steps: 10000, kcal: 500, workouts: [w(50)] }), day({ steps: 100 })], goals, 3, 31)).toMatchObject({ trained: 1, perfect: 1, goal: 13, trainMin: 50, steps: 10100 });
  });
});

describe('medications', () => {
  const at = (d: string, t: string) => new Date(`${d}T${t}:00`).getTime();
  const med = (o: Partial<Med> = {}): Med => ({ id: 'm', name: 'Vitamin D', dose: '1 Tablette', form: 'tablet', color: 'rose', times: ['08:00', '20:00'], days: [0, 1, 2, 3, 4, 5, 6], note: '', stock: null, perDose: 1, remind: true, since: at('2026-12-01', '00:00'), order: 0, createdAt: 0, updatedAt: 0, ...o });
  const logOf = (date: string, time: string, status: MedLog['status'] = 'taken'): MedLog => ({ id: doseId('m', date, time), medId: 'm', date, time, status, used: 0, at: 0 });
  const D = '2026-12-15';

  it('status of a dose over the day', () => {
    const st = (t: string, logs: MedLog[] = []) => dosesOn([med()], logs, D, at(D, t)).map((d) => d.status);
    expect(st('07:59')).toEqual(['upcoming', 'upcoming']);
    expect(st('08:00')).toEqual(['due', 'upcoming']);
    expect(st('12:00')).toEqual(['missed', 'upcoming']);
    expect(st('12:00', [logOf(D, '08:00')])).toEqual(['taken', 'upcoming']);
    // created at noon: the morning dose is not "missed"
    expect(dosesOn([med({ since: at(D, '12:00') })], [], D, at(D, '13:00')).map((d) => d.time)).toEqual(['20:00']);
    // only on Mondays
    expect(dosesOn([med({ days: [1] })], [], D, at(D, '09:00'))).toEqual([]);
  });
  it('late dose stays open past midnight', () => {
    const open = openDoses([med({ times: ['23:30'] })], [], at('2026-12-16', '00:30'));
    expect(open.map((d) => d.date)).toEqual([D]);
  });
  it('countdown, next dose, stock, adherence, text', () => {
    expect([countdown(14 * 60_000 + 32_000), countdown(134 * 60_000), countdown(2 * 3600_000)]).toEqual(['14:32', '2 Std. 14 Min.', '2 Std.']);
    expect(upcoming([med()], [], 3, at(D, '21:00'))[0]).toMatchObject({ date: '2026-12-16', time: '08:00' });
    expect(daysLeft(med({ stock: 14 }))).toBe(7);
    expect([isLow(med({ stock: 14 })), isLow(med({ stock: 30 })), isLow(med())]).toEqual([true, false, false]);
    const m = med({ since: at('2026-12-14', '00:00') });
    expect(adherence([m], [logOf('2026-12-14', '08:00'), logOf('2026-12-14', '20:00'), logOf(D, '08:00', 'skipped')], at(D, '10:00'))).toEqual({ taken: 2, total: 3 });
    expect(planText(med({ days: [0, 1], times: ['08:00'] }))).toBe('Mo, So · 08:00 Uhr');
  });
  it('reminders: grouped, with a second one, silent once taken, name hidden', () => {
    const b = med({ id: 'b', name: 'Zink', times: ['08:00'], order: 1 });
    const p = planReminders([med(), b], [], false, at(D, '07:00'));
    expect(p[0]).toMatchObject({ body: 'Vitamin D (1 Tablette), Zink (1 Tablette)', keys: ['m:2026-12-15:08:00', 'b:2026-12-15:08:00'] });
    expect(p[1].at.getTime() - p[0].at.getTime()).toBe(15 * 60_000);
    expect(p.length).toBeLessThanOrEqual(49);
    expect(new Set(p.map((x) => x.id)).size).toBe(p.length);
    const after = planReminders([med()], [logOf(D, '08:00')], false, at(D, '07:00'));
    expect(after[0].at.getHours()).toBe(20);
    expect(planReminders([med()], [], true, at(D, '07:00')).every((x) => !/Vitamin/.test(x.body))).toBe(true);
    expect(planReminders([med({ remind: false })], [], false)).toEqual([]);
    // open for 5 minutes: only the second message is left
    expect(planReminders([med()], [], false, at(D, '08:05'))[0].at.getMinutes()).toBe(15);
  });
  it('repo: stock follows taking, skipping and undoing; first one brings the tile', async () => {
    const input = { name: ' Ibu ', dose: '400 mg', form: 'tablet' as const, color: 'rose' as const, times: ['20:00', '08:00'], days: [0, 1, 2, 3, 4, 5, 6], note: '', stock: 10, perDose: 2, remind: true };
    expect(validateMed({ ...input, name: '' })).toMatch(/Namen/);
    expect(validateMed({ ...input, times: ['08:00', '08:00'] })).toMatch(/doppelt/);
    const id = await saveMed(input);
    const stock = async () => (await db.meds.get(id))!.stock;
    expect(await db.meds.get(id)).toMatchObject({ name: 'Ibu', times: ['08:00', '20:00'] });
    expect((await db.settings.get('settings'))!.homeWidgets).toEqual(['start', 'meds', ...DEFAULT_LAYOUT.slice(1)]);
    const d = dayKey();
    await setDose(id, d, '08:00', 'taken');
    await setDose(id, d, '08:00', 'taken'); // double tap
    expect(await stock()).toBe(8);
    await setDose(id, d, '08:00', 'skipped');
    expect(await stock()).toBe(10);
    await takeNow(id);
    expect(await stock()).toBe(8);
    await setDose(id, addDays(d, -1), '08:00', 'taken');
    expect(await stock()).toBe(6);
    const old = await deleteMed(id);
    expect([await db.meds.count(), await db.medLogs.count()]).toEqual([0, 0]);
    await restoreMed(old!);
    expect([await db.meds.count(), await db.medLogs.count()]).toEqual([1, 3]);
  });
});
