import { describe, expect, it } from 'vitest';
import { CATALOG, catalogEntry } from '@/coach/catalog';
import { chooseSplit, generateProgram, nutritionPlan } from '@/coach/generator';
import type { CoachAnswers } from '@/coach/types';
import { bmrMifflin } from '@/nutrition/calc';

const base: CoachAnswers = {
  goal: 'muscle',
  experience: 'intermediate',
  days: 4,
  minutes: 60,
  equipment: 'gym',
  focus: [],
  limits: [],
  cardio: 'bike',
  intensity: 3,
  sex: 'male',
  age: 30,
  heightCm: 180,
  weightKg: 80,
};
const totalSets = (r: ReturnType<typeof generateProgram>) => r.days.reduce((t, d) => t + d.exercises.reduce((u, e) => u + e.sets, 0), 0);
const allEx = (r: ReturnType<typeof generateProgram>) => r.days.flatMap((d) => d.exercises);

describe('coach: plan generator', () => {
  it('chooses splits by days and experience', () => {
    expect(chooseSplit(2, 'beginner', 'muscle').keys).toEqual(['fbA', 'fbB']);
    expect(chooseSplit(3, 'beginner', 'muscle').name).toBe('Ganzkörper');
    expect(chooseSplit(3, 'advanced', 'muscle').name).toBe('Push / Pull / Beine');
    expect(chooseSplit(4, 'beginner', 'fitness').name).toBe('Oberkörper / Unterkörper');
    expect(chooseSplit(6, 'advanced', 'strength').keys).toHaveLength(6);
  });

  it('is deterministic and gives one day per training day on distinct weekdays', () => {
    const a = generateProgram(base);
    expect(generateProgram(base)).toEqual(a);
    expect(a.days).toHaveLength(4);
    expect(new Set(a.days.map((d) => d.weekday)).size).toBe(4);
    for (const d of a.days) {
      expect(d.exercises.length).toBeGreaterThanOrEqual(3);
      expect(new Set(d.exercises.map((e) => e.exerciseId)).size).toBe(d.exercises.length); // no duplicates in a session
    }
  });

  it('fits every session into the time budget', () => {
    for (const minutes of [30, 45, 60, 90] as const)
      for (const days of [2, 3, 4, 5, 6] as const) {
        const r = generateProgram({ ...base, minutes, days, intensity: 5, experience: 'advanced' });
        for (const d of r.days) expect(d.estMinutes).toBeLessThanOrEqual(minutes + 2);
      }
  });

  it('respects equipment: bodyweight-only plans use only bodyweight exercises', () => {
    for (const days of [2, 3, 4, 5, 6] as const) {
      const r = generateProgram({ ...base, equipment: 'bodyweight', days });
      for (const e of allEx(r)) expect(catalogEntry(e.exerciseId)!.env).toContain('bodyweight');
      expect(allEx(r).length).toBeGreaterThan(days * 3 - 1);
    }
    const home = generateProgram({ ...base, equipment: 'home' });
    for (const e of allEx(home)) expect(catalogEntry(e.exerciseId)!.env).toContain('home');
  });

  it('excludes exercises that load painful joints', () => {
    const r = generateProgram({ ...base, limits: ['knee', 'lowback'] });
    for (const e of allEx(r)) {
      const stress = catalogEntry(e.exerciseId)!.stress;
      expect(stress).not.toContain('knee');
      expect(stress).not.toContain('lowback');
    }
    expect(r.recovery.notes.join(' ')).toMatch(/Knie/);
  });

  it('beginners: no demanding techniques, intensity capped at 3', () => {
    const r = generateProgram({ ...base, experience: 'beginner', intensity: 5 });
    expect(r.intensityCapped).toBe(true);
    expect(r.effectiveIntensity).toBe(3);
    for (const e of allEx(r)) expect(catalogEntry(e.exerciseId)!.level).toBeLessThan(3);
    for (const e of allEx(r)) expect(e.sets).toBeLessThanOrEqual(4);
  });

  it('the strain slider changes volume, proximity to failure, deload and cardio', () => {
    const soft = generateProgram({ ...base, intensity: 1, minutes: 90 });
    const hard = generateProgram({ ...base, intensity: 5, minutes: 90 });
    expect(totalSets(hard)).toBeGreaterThan(totalSets(soft));
    expect(soft.days[0].exercises[0].rir).toBe('3–4');
    expect(hard.days[0].exercises[0].rir).toBe('0–1');
    expect(hard.deloadEvery).toBeLessThan(soft.deloadEvery);
    expect(hard.cardio.minutesPerSession * hard.cardio.sessionsPerWeek).toBeGreaterThan(soft.cardio.minutesPerSession * soft.cardio.sessionsPerWeek);
    expect(hard.cardio.intervals).not.toBeNull();
    expect(soft.cardio.intervals).toBeNull();
  });

  it('goal changes reps and rest', () => {
    const strength = generateProgram({ ...base, goal: 'strength' });
    const endurance = generateProgram({ ...base, goal: 'endurance' });
    const firstCompound = (r: typeof strength) => allEx(r).find((e) => catalogEntry(e.exerciseId)!.compound)!;
    expect(firstCompound(strength).reps).toBe('3-6');
    expect(firstCompound(strength).restSec).toBeGreaterThanOrEqual(150);
    expect(firstCompound(endurance).reps).toBe('12-15');
    expect(firstCompound(endurance).restSec).toBeLessThanOrEqual(60);
  });

  it('focus muscles get more sets', () => {
    const plain = generateProgram({ ...base, minutes: 90 });
    const chest = generateProgram({ ...base, minutes: 90, focus: ['chest'] });
    const chestSets = (r: typeof plain) => r.weeklySets.find((w) => w.muscle === 'Brust')!.sets;
    expect(chestSets(chest)).toBeGreaterThan(chestSets(plain));
  });

  it('suggests start weights from the history (inverse Epley, rounded)', () => {
    const r = generateProgram(base, { e1rm: { 'ex-bench-press': 100 }, workoutsPerWeek: 1 });
    const bench = allEx(r).find((e) => e.exerciseId === 'ex-bench-press');
    expect(bench).toBeTruthy();
    // 6–10 reps, RIR 1–2 → ~8+1 = 9 reps to failure → 100 / (1 + 9/30) ≈ 76.9 → 77.5
    expect(bench!.suggestedKg).toBe(77.5);
    expect(r.why.join(' ')).toMatch(/1×|1,0×/);
  });

  it('cardio: HRmax by Tanaka, knee problems switch running to cycling', () => {
    const r = generateProgram({ ...base, age: 40, cardio: 'run', limits: ['knee'] });
    expect(r.cardio.hrMax).toBe(180);
    expect(r.cardio.zone2).toEqual([108, 126]);
    expect(r.cardio.type).toBe('bike');
  });
});

describe('coach: nutrition safety', () => {
  it('fat loss never drops below BMR × 1.1 or the absolute minimum', () => {
    const small: CoachAnswers = { ...base, goal: 'fatloss', sex: 'female', weightKg: 48, heightCm: 155, age: 62, days: 2, intensity: 5 };
    const n = nutritionPlan(small, 5);
    const bmr = bmrMifflin('female', 48, 155, 62);
    expect(n.kcal).toBeGreaterThanOrEqual(Math.max(bmr * 1.1, 1200) - 10);
  });

  it('protein: 1.8–2.2 g/kg for muscle gain, reference weight for high BMI', () => {
    const n = nutritionPlan(base, 3);
    expect(n.protein).toBe(Math.round(80 * 2.0));
    const heavy = nutritionPlan({ ...base, weightKg: 140, heightCm: 175 }, 3);
    expect(heavy.protein).toBeLessThan(140 * 2.0);
    expect(heavy.explanation.join(' ')).toMatch(/BMI 25/);
  });

  it('macros add up to the calorie target (±1 %)', () => {
    for (const goal of ['muscle', 'fatloss', 'strength', 'fitness', 'endurance'] as const) {
      const n = nutritionPlan({ ...base, goal }, 3);
      const sum = n.protein * 4 + n.carbs * 4 + n.fat * 9;
      expect(Math.abs(sum - n.kcal) / n.kcal).toBeLessThan(0.01);
    }
  });

  it('catalog covers every pattern in every environment', () => {
    for (const env of ['gym', 'home', 'bodyweight'] as const) {
      const patterns = new Set(CATALOG.filter((c) => c.env.includes(env)).map((c) => c.pattern));
      for (const p of ['squat', 'hinge', 'h_push', 'h_pull', 'core_stab'] as const) expect(patterns.has(p) || (env === 'bodyweight' && p === 'hinge')).toBe(true);
    }
  });
});

describe('coach: sensible volume and exercise choice', () => {
  it('weekly sets per muscle stay within the cap even at maximum strain', () => {
    for (const experience of ['beginner', 'intermediate', 'advanced'] as const) {
      const r = generateProgram({ ...base, days: 6, intensity: 5, minutes: 90, experience });
      const cap = { beginner: 14, intermediate: 20, advanced: 24 }[experience];
      for (const w of r.weeklySets) expect(w.sets).toBeLessThanOrEqual(cap + 1);
    }
  });

  it('gym strength plans start with the barbell lifts and avoid easy bodyweight moves', () => {
    const r = generateProgram({ ...base, goal: 'strength', experience: 'advanced', days: 6, intensity: 5, minutes: 90 });
    const push = r.days.find((d) => d.name.startsWith('Push'))!;
    expect(push.exercises[0].exerciseId).toBe('ex-bench-press');
    expect(allEx(r).some((e) => e.exerciseId === 'ex-inverted-row')).toBe(false);
  });
});

describe('coach: apply, swap, history', async () => {
  const { db } = await import('@/db/db');
  const { initDatabase } = await import('@/db/init');
  const { applyProgram, getProgram, loadHistory, swapProgramExercise } = await import('@/coach/repo');
  const { alternativesFor, swapMeta } = await import('@/coach/swap');
  const { getProfile } = await import('@/health/repo');
  const { getSettings } = await import('@/db/repo/settings');

  it('applying creates one plan per day, sets goals and replaces only previous coach plans', async () => {
    await db.delete();
    await db.open();
    await initDatabase();
    const own = await db.plans.count(); // starter plans
    const r = generateProgram(base);
    const ids = await applyProgram(base, r);
    expect(ids).toHaveLength(4);
    expect(await db.plans.count()).toBe(own + 4);
    const plan = (await db.plans.get(ids[0]))!;
    expect(plan.name).toBe('Coach · Oberkörper A');
    expect(plan.exercises.map((e) => e.exerciseId)).toEqual(r.days[0].exercises.map((e) => e.exerciseId));
    expect(plan.exercises[0]).toMatchObject({ targetSets: r.days[0].exercises[0].sets, targetReps: '6-10', restSec: 120 });
    expect((await getSettings()).weeklyGoal).toBe(4);
    expect(await getProfile()).toMatchObject({ kcalTarget: r.nutrition.kcal, proteinTarget: r.nutrition.protein, stepGoal: r.cardio.stepGoal, trainingDaysPerWeek: 4 });
    // a new programme replaces the coach plans, the starter plans stay
    const r2 = generateProgram({ ...base, days: 3 });
    await applyProgram({ ...base, days: 3 }, r2);
    expect(await db.plans.count()).toBe(own + 3);
    expect(await db.plans.get(ids[0])).toBeUndefined();
  });

  it('swapping an exercise updates programme and plan', async () => {
    const p = (await getProgram())!;
    const first = p.result.days[0].exercises[0].exerciseId;
    const all = await db.exercises.toArray();
    const alt = alternativesFor(first, all, { equipment: 'gym' });
    expect(alt.same.length).toBeGreaterThan(0);
    expect(alt.same.every((e) => swapMeta(e.id)!.pattern === swapMeta(first)!.pattern)).toBe(true);
    await swapProgramExercise(0, 0, alt.same[0].id);
    expect((await getProgram())!.result.days[0].exercises[0].exerciseId).toBe(alt.same[0].id);
    expect((await db.plans.get(p.planIds[0]))!.exercises[0].exerciseId).toBe(alt.same[0].id);
  });

  it('alternatives respect equipment and joints; custom exercises appear by muscle group', async () => {
    const all = await db.exercises.toArray();
    const home = alternativesFor('ex-bench-press', all, { equipment: 'bodyweight' });
    expect(home.same.map((e) => e.id)).toContain('ex-push-up');
    expect([...home.same, ...home.muscle].every((e) => e.category === 'bodyweight')).toBe(true);
    const knee = alternativesFor('ex-leg-press', all, { limits: ['knee'] });
    expect(knee.same.every((e) => !swapMeta(e.id)!.stress.includes('knee'))).toBe(true);
    await db.exercises.add({ ...all[0], id: 'custom-1', nameDe: 'Mein Brustdrücken', muscleGroup: 'chest', isCustom: 1 });
    const mine = alternativesFor('ex-bench-press', await db.exercises.toArray());
    expect(mine.muscle.some((e) => e.id === 'custom-1')).toBe(true);
  });

  it('history: frequency over the last 4 weeks', async () => {
    const h = await loadHistory();
    expect(h.workoutsPerWeek).toBeNull(); // no workouts yet
  });
});

describe('swap during a workout', async () => {
  const { db } = await import('@/db/db');
  const { startWorkout, swapWorkoutExercise, completeSet } = await import('@/db/repo/workouts');
  it('replaces exercise, snapshot and open sets; blocked once a set is completed', async () => {
    const plan = (await db.plans.toArray()).find((p) => p.name === 'Push Day')!;
    const wid = await startWorkout({ planId: plan.id });
    const [we, we2] = await db.workoutExercises.where('workoutId').equals(wid).sortBy('order');
    await swapWorkoutExercise(we.id, 'ex-db-bench-press');
    const after = (await db.workoutExercises.get(we.id))!;
    expect(after.exerciseId).toBe('ex-db-bench-press');
    expect(after.snapshot.nameDe).toBe('Kurzhantel-Bankdrücken');
    const sets = await db.sets.where('workoutExerciseId').equals(we.id).toArray();
    expect(sets.every((x) => x.exerciseId === 'ex-db-bench-press' && x.weight === null)).toBe(true);
    // complete one set of the second exercise → swapping it is refused
    const s2 = (await db.sets.where('workoutExerciseId').equals(we2.id).sortBy('order'))[0];
    await db.sets.update(s2.id, { weight: 40, reps: 10 });
    await completeSet(s2.id);
    await expect(swapWorkoutExercise(we2.id, 'ex-push-up')).rejects.toThrow(/abgeschlossen/);
  });
});
