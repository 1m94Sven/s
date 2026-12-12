import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/db';
import type { PetState } from '@/db/types';
import { useHealthContext, useProfile } from '@/hooks/useHealth';
import { valueOn } from '@/health/merge';
import { addDays, dayKey, parseDay } from '@/lib/day';
import { useSettings } from '@/hooks/useData';
import { dayTotals, useDayEntries, useTargets } from '@/components/nutrition/shared';
import { bossDamage, bossHp, bossOfWeek, challengeStatus, levelInfo, moodOf, questStatus, stageOf, weekStartKey, type ChallengeStats, type PlanToday, type QuestId } from './model';
import type { ProgramResult } from '@/coach/types';
import { DEFAULT_PET } from './repo';

/** Kettli's stored state (undefined while loading). */
export function usePet(): PetState | undefined {
  const p = useLiveQuery(async () => (await db.pet.get('pet')) ?? null, []);
  return useMemo(() => (p === undefined ? undefined : (p ?? DEFAULT_PET())), [p]);
}

/** Today's quests with live progress from steps, workouts and the food diary. */
export function useTodayQuests() {
  const today = dayKey();
  const profile = useProfile();
  const ctx = useHealthContext(3);
  const entries = useDayEntries(today);
  const targets = useTargets(today);
  const start = parseDay(today).getTime();
  const workoutsToday = useLiveQuery(
    () => db.workouts.where('status').equals('completed').filter((w) => (w.endedAt ?? w.startedAt) >= start && w.totalSets > 0).count(),
    [start],
  );
  const claims = useLiveQuery(() => db.questClaims.where('date').equals(today).toArray(), [today]);
  const cardioMin = useLiveQuery(async () => (await db.cardio.where('date').equals(today).toArray()).reduce((t, c) => t + c.minutes, 0), [today]);
  const plan = usePlanToday(today);
  const loaded = ctx.loaded && workoutsToday !== undefined && claims !== undefined && entries !== undefined && plan !== undefined && cardioMin !== undefined;
  const quests = useMemo(() => {
    if (!loaded) return null;
    return questStatus({
      steps: valueOn(ctx.merged, 'steps', today)?.value ?? null,
      stepGoal: profile.stepGoal,
      workoutsToday: workoutsToday ?? 0,
      cardioMinToday: cardioMin ?? 0,
      kcal: dayTotals(entries ?? []).kcal,
      kcalTarget: targets.kcal,
      claimed: (claims ?? []).map((c) => c.quest as QuestId),
      partial: (claims ?? []).filter((c) => c.partial).map((c) => c.quest as QuestId),
      plan,
    });
  }, [loaded, ctx, today, profile.stepGoal, workoutsToday, cardioMin, entries, targets.kcal, claims, plan]);
  return { quests, today };
}

/** Level, stage and mood derived from the state + today's claims. */
export function usePetView(pet: PetState | undefined, claimedToday: number) {
  return useMemo(() => {
    if (!pet) return null;
    const info = levelInfo(pet.xp);
    const today = dayKey();
    const days = pet.lastActiveDay ? Math.round((parseDay(today).getTime() - parseDay(pet.lastActiveDay).getTime()) / 86_400_000) : null;
    return { ...info, stage: stageOf(info.level), mood: moodOf({ claimedToday, daysSinceActive: days, hour: new Date().getHours() }) };
  }, [pet, claimedToday]);
}

/** Today's entry of the coach programme: a training day (with name), a rest day, or null without a programme. */
export function usePlanToday(today = dayKey()): PlanToday | undefined {
  return useLiveQuery(async () => {
    const p = await db.programs.get('current');
    if (!p) return null;
    const r = p.result as ProgramResult;
    const weekday = (parseDay(today).getDay() + 6) % 7; // 0 = Monday
    const day = r.days.find((d) => d.weekday === weekday);
    return day ? { kind: 'train' as const, name: day.name } : { kind: 'rest' as const };
  }, [today]);
}

/** Numbers for the one-off challenges (undefined while loading). */
export function useChallenges(pet: PetState | undefined) {
  const stats = useLiveQuery(async (): Promise<Omit<ChallengeStats, 'bestStreak' | 'bossWins'>> => {
    const longestKm: ChallengeStats['longestKm'] = {};
    for (const c of await db.cardio.toArray()) if (c.km != null) longestKm[c.kind] = Math.max(longestKm[c.kind] ?? 0, c.km);
    let bestSteps = 0;
    await db.healthMetrics.where('metric').equals('steps').each((m) => void (bestSteps = Math.max(bestSteps, m.value)));
    const done = await db.workouts.where('status').equals('completed').filter((w) => w.totalSets > 0).toArray();
    return {
      longestKm,
      bestSteps,
      workouts: done.length,
      earlyWorkouts: done.filter((w) => new Date(w.startedAt).getHours() < 7).length,
      bestVolumeKg: done.reduce((m, w) => Math.max(m, w.totalVolume), 0),
    };
  }, []);
  return useMemo(() => {
    if (!stats || !pet) return null;
    const full: ChallengeStats = { ...stats, bestStreak: Math.max(pet.bestStreak ?? 0, pet.streak), bossWins: pet.bossWins?.length ?? 0 };
    return { stats: full, list: challengeStatus(full, pet.challenges) };
  }, [stats, pet]);
}

/** This week's boss: hit points, damage dealt from sets, steps, cardio and quests. */
export function useBossWeek(today = dayKey()) {
  const week = weekStartKey(today);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(week, i)), [week]);
  const settings = useSettings();
  const profile = useProfile();
  const ctx = useHealthContext(8);
  const counts = useLiveQuery(async () => {
    const from = parseDay(week).getTime();
    const to = parseDay(addDays(week, 7)).getTime();
    const sets = await db.sets.where('completedAt').between(from, to, true, false).filter((x) => x.completed === 1).count();
    const cardioMin = (await db.cardio.where('date').between(week, addDays(week, 7), true, false).toArray()).reduce((t, c) => t + c.minutes, 0);
    const quests = await db.questClaims.where('date').between(week, addDays(week, 7), true, false).count();
    return { sets, cardioMin, quests };
  }, [week]);
  return useMemo(() => {
    if (!counts || !ctx.loaded) return null;
    const steps = days.reduce((t, d) => t + (valueOn(ctx.merged, 'steps', d)?.value ?? 0), 0);
    const dmg = bossDamage({ ...counts, steps });
    const hp = bossHp({ weeklyGoal: settings.weeklyGoal, stepGoal: profile.stepGoal });
    const daysLeft = 7 - days.indexOf(today);
    return { week, boss: bossOfWeek(week), hp, ...dmg, left: Math.max(0, hp - dmg.total), defeated: dmg.total >= hp, daysLeft };
  }, [counts, ctx, days, settings.weeklyGoal, profile.stepGoal, week, today]);
}
