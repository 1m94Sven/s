import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db/db';
import { initDatabase } from '@/db/init';
import { adviseNext, incrementFor, parseRange } from '@/coach/progression';
import { epley, generateProgram, recoveryFactor, weekdaysFor } from '@/coach/generator';
import { CATALOG } from '@/coach/catalog';
import type { CoachAnswers } from '@/coach/types';
import { INVITE_GIFT, REDEEM_GIFT, canBuy, isValidInviteCode, itemById, makeInviteCode, questStatus } from '@/pet/model';
import { claimQuest, getInviteCode, getPet, redeemInviteCode, rewardInvite } from '@/pet/repo';
import { dayIndexOf, quoteFor, QUOTES } from '@/motivation/quotes';
import { stepErrors, type OnboardingDraft } from '@/onboarding/model';

const w = (weight: number | null, reps: number | null, kind: 'normal' | 'warmup' = 'normal') => ({ kind, weight, reps, holdSec: null });

describe('progression advice (double progression)', () => {
  it('parses target ranges', () => {
    expect(parseRange('8-12')).toEqual([8, 12]);
    expect(parseRange('6–10')).toEqual([6, 10]);
    expect(parseRange('45 s')).toEqual([45, 45]);
    expect(parseRange('max')).toBeNull();
  });
  it('increments: big lower-body lifts more than isolation work', () => {
    expect(incrementFor('ex-squat')).toBe(5);
    expect(incrementFor('ex-bench-press')).toBe(2.5);
    expect(incrementFor('ex-db-row')).toBe(2);
    expect(incrementFor('ex-lateral-raise')).toBe(1);
  });
  it('all sets at the top of the range → more weight, back to the bottom', () => {
    const a = adviseNext({ exerciseId: 'ex-bench-press', target: '8-12', tracking: 'weight_reps', last: [w(40, 10, 'warmup'), w(60, 12), w(60, 12), w(60, 13)] })!;
    expect(a).toMatchObject({ kind: 'increase', weight: 62.5, reps: 8, delta: 2.5 });
    expect(a.title).toContain('62,5 kg');
  });
  it('inside the range → same weight, one rep more', () => {
    const a = adviseNext({ exerciseId: 'ex-squat', target: '6-10', tracking: 'weight_reps', last: [w(100, 8), w(100, 7), w(100, 7)] })!;
    expect(a).toMatchObject({ kind: 'reps', weight: 100, reps: 8 });
    expect(a.text).toContain('105 kg');
  });
  it('clearly below the range → 10 % lighter', () => {
    const a = adviseNext({ exerciseId: 'ex-squat', target: '8-12', tracking: 'weight_reps', last: [w(120, 5), w(120, 4)] })!;
    expect(a).toMatchObject({ kind: 'decrease', weight: 108 });
  });
  it('first time, bodyweight and holds', () => {
    expect(adviseNext({ exerciseId: 'ex-squat', target: '8-12', tracking: 'weight_reps', last: null })!.kind).toBe('first');
    expect(adviseNext({ exerciseId: 'ex-push-up', target: '8-12', tracking: 'bodyweight_reps', last: [w(null, 12), w(null, 13)] })).toMatchObject({ kind: 'increase', weight: 2.5 });
    expect(adviseNext({ exerciseId: 'ex-plank', target: '30 s', tracking: 'duration', last: [{ kind: 'normal', weight: null, reps: null, holdSec: 30 }] })).toMatchObject({ kind: 'increase', reps: 35 });
  });
  it('uses the display unit when given', () => {
    const a = adviseNext({ exerciseId: 'ex-bench-press', target: '8-12', tracking: 'weight_reps', last: [w(60, 12)], fmt: (kg) => `${Math.round(kg * 2.2046)} lb` })!;
    expect(a.title).toContain('lb');
  });
});

const base: CoachAnswers = { goal: 'muscle', experience: 'intermediate', days: 3, minutes: 60, equipment: 'gym', focus: [], limits: [], cardio: 'run', intensity: 3, sex: 'male', age: 30, heightCm: 180, weightKg: 80 };

describe('coach: more complaints and detail mode', () => {
  it('every new joint excludes stressful exercises', () => {
    for (const j of ['hip', 'wrist', 'elbow', 'neck', 'ankle'] as const) {
      const r = generateProgram({ ...base, limits: [j] });
      const ids = r.days.flatMap((d) => d.exercises.map((e) => e.exerciseId));
      for (const id of ids) expect(CATALOG.find((c) => c.id === id)!.stress).not.toContain(j);
      expect(r.days.every((d) => d.exercises.length >= 3)).toBe(true);
    }
  });
  it('ankle problems: bike instead of running', () => {
    expect(generateProgram({ ...base, limits: ['ankle'] }).cardio.type).toBe('bike');
  });
  it('own weekdays are used only when the count matches', () => {
    expect(weekdaysFor({ ...base, weekdays: [5, 1, 3] })).toEqual([1, 3, 5]);
    expect(weekdaysFor({ ...base, weekdays: [1, 3] })).toEqual([0, 2, 4]);
    expect(generateProgram({ ...base, weekdays: [1, 3, 5] }).days.map((d) => d.weekday)).toEqual([1, 3, 5]);
  });
  it('known best sets give start weights', () => {
    const r = generateProgram({ ...base, bests: { 'ex-bench-press': { kg: 100, reps: 5 } } });
    const bench = r.days.flatMap((d) => d.exercises).find((e) => e.exerciseId === 'ex-bench-press');
    expect(bench?.suggestedKg).toBeGreaterThan(70);
    expect(bench!.suggestedKg!).toBeLessThan(epley(100, 5));
  });
  it('poor sleep / high stress → less volume; physical job → more calories; disliked exercises excluded', () => {
    expect(recoveryFactor({ ...base, sleepH: 5, stress: 'high' })).toBeCloseTo(0.8);
    const sets = (a: CoachAnswers) => generateProgram(a).days.reduce((t, d) => t + d.exercises.reduce((u, e) => u + e.sets, 0), 0);
    expect(sets({ ...base, sleepH: 5, stress: 'high' })).toBeLessThan(sets(base));
    expect(generateProgram({ ...base, job: 'physical' }).nutrition.kcal).toBeGreaterThan(generateProgram(base).nutrition.kcal);
    const r = generateProgram({ ...base, avoid: ['ex-bench-press', 'ex-squat'] });
    const ids = r.days.flatMap((d) => d.exercises.map((e) => e.exerciseId));
    expect(ids).not.toContain('ex-bench-press');
    expect(ids).not.toContain('ex-squat');
  });
});

const q = { steps: 3000, stepGoal: 10000, workoutsToday: 0, kcal: 0, kcalTarget: 2000, claimed: [] as never[] };

describe('Kettli: plan-based quests and "alles gegeben"', () => {
  it('workout quest follows the plan', () => {
    expect(questStatus({ ...q, plan: { kind: 'train', name: 'Oberkörper A' } })[1].title).toBe('Plan: Oberkörper A');
    const rest = questStatus({ ...q, steps: 6500, plan: { kind: 'rest' } })[1];
    expect(rest).toMatchObject({ title: 'Ruhetag: aktiv erholen', done: true });
    expect(questStatus({ ...q, plan: null })[1].title).toBe('Ein Workout absolvieren');
  });
  it('give-all is offered only for open main quests; bonus needs full completions', () => {
    const s = questStatus({ ...q, claimed: ['steps', 'workout', 'kcal'], partial: ['kcal'] });
    expect(s.find((x) => x.id === 'bonus')!.done).toBe(false);
    expect(questStatus(q)[0].canGiveAll).toBe(true);
    expect(questStatus(q)[3].canGiveAll).toBe(false);
  });
});

describe('DB: partial claims and invites', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-12T12:00:00'));
    await db.delete();
    await db.open();
    await initDatabase();
  });
  it('"alles gegeben" pays half, once; bonus refuses partial days', async () => {
    const r = await claimQuest('steps', '2026-12-12', { partial: true });
    expect(r).toMatchObject({ xp: 10 });
    expect(await claimQuest('steps', '2026-12-12')).toBeNull();
    await claimQuest('workout', '2026-12-12');
    await claimQuest('kcal', '2026-12-12');
    expect(await claimQuest('bonus', '2026-12-12')).toBeNull();
  });
  it('invite: own code is stable, gift once, friend code once and not your own', async () => {
    const code = await getInviteCode();
    expect(await getInviteCode()).toBe(code);
    expect(isValidInviteCode(code)).toBe(true);
    expect(await rewardInvite()).toBe(true);
    expect(await rewardInvite()).toBe(false);
    let pet = await getPet();
    expect(pet.coins).toBe(INVITE_GIFT);
    expect(pet.owned).toContain('acc-friends');
    await expect(redeemInviteCode(code)).rejects.toThrow(/eigener Code/);
    await expect(redeemInviteCode('ABCDEF')).rejects.toThrow(/ungültig/);
    let other = makeInviteCode();
    while (other === code) other = makeInviteCode();
    expect(await redeemInviteCode(other.toLowerCase())).toBe(REDEEM_GIFT);
    await expect(redeemInviteCode(other)).rejects.toThrow(/schon/);
    pet = await getPet();
    expect(pet.coins).toBe(INVITE_GIFT + REDEEM_GIFT);
  });
  it('the invite accessory cannot be bought', () => {
    expect(canBuy(itemById('acc-friends')!, 9999, 50, [])).toMatchObject({ ok: false });
  });
});

describe('motivation lines and onboarding weight', () => {
  it('a stable line per day, personal sometimes', () => {
    const d = dayIndexOf(new Date('2026-12-12T08:00:00'));
    expect(quoteFor(d)).toBe(quoteFor(d));
    expect(new Set(Array.from({ length: 30 }, (_, i) => quoteFor(d + i))).size).toBeGreaterThan(15);
    expect(quoteFor(9, { plan: { kind: 'train', name: 'Beine' } })).toContain('„Beine“');
    expect(QUOTES.length).toBeGreaterThanOrEqual(30);
  });
  it('weight is required in onboarding', () => {
    const d = { step: 1, name: '', unit: 'kg', sex: 'male', age: '30', heightCm: '180', weight: '', goalWeight: '', goal: 'muscle', trainingDays: 3, activityLevel: 'moderate', restSec: 90, stepGoal: 8000, theme: 'light', updatedAt: 0 } as unknown as OnboardingDraft;
    expect(stepErrors('body', d).weight).toBe('Bitte angeben');
    expect(stepErrors('body', { ...d, weight: '80' }).weight).toBeUndefined();
  });
});
