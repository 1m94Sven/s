import { db } from '@/db/db';
import type { NutritionGoal, PlanExercise, ProgramRecord } from '@/db/types';
import { currentBests } from '@/db/repo/records';
import { updateSettings } from '@/db/repo/settings';
import { updateProfile } from '@/health/repo';
import { PLAN_COLORS } from '@/lib/labels';
import { uid } from '@/lib/id';
import { readDraft, writeDraft, clearDraft } from '@/lib/leave';
import type { CoachAnswers, CoachHistory, ProgramResult } from './types';

export const WEEKDAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const WEEKDAY_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

/** Best estimated 1RM per exercise and recent training frequency – personalises the programme. */
export async function loadHistory(now = Date.now()): Promise<CoachHistory> {
  const records = await db.records.where('type').equals('e1rm').toArray();
  const e1rm: Record<string, number> = {};
  for (const r of currentBests(records).values()) e1rm[r.exerciseId] = r.value;
  const since = now - 28 * 86_400_000;
  const done = await db.workouts.where('status').equals('completed').filter((w) => w.startedAt >= since).count();
  const any = await db.workouts.where('status').equals('completed').count();
  return { e1rm, workoutsPerWeek: any ? done / 4 : null };
}

const GOAL_TO_NUTRITION: Record<CoachAnswers['goal'], NutritionGoal> = { muscle: 'muscle', fatloss: 'fatloss', strength: 'muscle', fitness: 'fitness', endurance: 'fitness' };

export interface StoredProgram extends ProgramRecord {
  answers: CoachAnswers;
  result: ProgramResult;
}

export async function getProgram(): Promise<StoredProgram | null> {
  return ((await db.programs.get('current')) as StoredProgram | undefined) ?? null;
}

function planExercises(day: ProgramResult['days'][number]): PlanExercise[] {
  return day.exercises.map((e) => ({ id: uid(), exerciseId: e.exerciseId, targetSets: e.sets, targetReps: e.reps, restSec: e.restSec }));
}

/**
 * Applies a programme: one plan per training day (previous coach plans are replaced, own plans stay),
 * weekly goal, step goal and nutrition targets.
 */
export async function applyProgram(answers: CoachAnswers, result: ProgramResult): Promise<string[]> {
  return db.transaction('rw', [db.programs, db.plans, db.settings, db.profile], async () => {
    const old = await getProgram();
    if (old?.planIds.length) await db.plans.bulkDelete(old.planIds);
    const now = Date.now();
    const planIds: string[] = [];
    for (const [i, d] of result.days.entries()) {
      const id = uid();
      planIds.push(id);
      await db.plans.add({
        id,
        name: `Coach · ${d.name}`,
        description: `${WEEKDAY_LONG[d.weekday]} · ca. ${d.estMinutes} Min. · ${result.splitName}`,
        color: PLAN_COLORS[i % PLAN_COLORS.length],
        exercises: planExercises(d),
        lastUsedAt: null,
        createdAt: now + i, // keeps the day order in lists
        updatedAt: now + i,
      });
    }
    await db.programs.put({ id: 'current', answers, result, planIds, createdAt: old?.createdAt ?? now, updatedAt: now });
    await updateSettings({ weeklyGoal: answers.days });
    await updateProfile({
      goal: GOAL_TO_NUTRITION[answers.goal],
      trainingDaysPerWeek: answers.days,
      stepGoal: result.cardio.stepGoal,
      kcalTarget: result.nutrition.kcal,
      proteinTarget: result.nutrition.protein,
      carbsTarget: result.nutrition.carbs,
      fatTarget: result.nutrition.fat,
      fiberTarget: result.nutrition.fiber,
      sex: answers.sex,
      age: answers.age,
      heightCm: answers.heightCm,
      weightKg: answers.weightKg,
    });
    clearDraft(DRAFT_KEY);
    return planIds;
  });
}

/** "Übung tauschen" inside the programme – also updates the matching plan. */
export async function swapProgramExercise(dayIndex: number, exIndex: number, newExerciseId: string): Promise<void> {
  await db.transaction('rw', db.programs, db.plans, async () => {
    const p = await getProgram();
    if (!p) throw new Error('Kein Programm vorhanden');
    const day = p.result.days[dayIndex];
    const ex = day?.exercises[exIndex];
    if (!ex) throw new Error('Übung nicht gefunden');
    const oldId = ex.exerciseId;
    ex.exerciseId = newExerciseId;
    ex.suggestedKg = null; // the old weight does not apply to the new exercise
    await db.programs.put({ ...p, updatedAt: Date.now() });
    const plan = await db.plans.get(p.planIds[dayIndex]);
    if (plan) {
      let done = false;
      const exercises = plan.exercises.map((pe) => (!done && pe.exerciseId === oldId ? ((done = true), { ...pe, exerciseId: newExerciseId }) : pe));
      await db.plans.put({ ...plan, exercises, updatedAt: Date.now() });
    }
  });
}

/* ---------------- questionnaire draft (saved on every answer and when the app is left) ---------------- */

export const DRAFT_KEY = 'heben-coach-draft';
export type CoachDraft = Partial<CoachAnswers> & { step: number; /** detail mode with extra questions */ detail?: boolean };
export const loadCoachDraft = () => readDraft<CoachDraft>(DRAFT_KEY);
export const saveCoachDraft = (d: CoachDraft) => writeDraft(DRAFT_KEY, d);
