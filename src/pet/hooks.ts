import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/db';
import type { PetState } from '@/db/types';
import { useHealthContext, useProfile } from '@/hooks/useHealth';
import { valueOn } from '@/health/merge';
import { dayKey, parseDay } from '@/lib/day';
import { dayTotals, useDayEntries, useTargets } from '@/components/nutrition/shared';
import { challengeStatus, levelInfo, moodOf, questStatus, stageOf, type ChallengeStats, type PlanToday, type QuestId } from './model';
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
  const stats = useLiveQuery(async (): Promise<Omit<ChallengeStats, 'bestStreak'>> => {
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
    const full: ChallengeStats = { ...stats, bestStreak: Math.max(pet.bestStreak ?? 0, pet.streak) };
    return { stats: full, list: challengeStatus(full, pet.challenges, pet.challengeTiers) };
  }, [stats, pet]);
}
