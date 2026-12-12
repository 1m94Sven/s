import type { Sex } from '@/db/types';
import type { Equipment, Joint, Pattern } from './catalog';

export type CoachGoal = 'muscle' | 'fatloss' | 'strength' | 'fitness' | 'endurance';
export type Experience = 'beginner' | 'intermediate' | 'advanced';
export type Focus = 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'glutes' | 'core';
export type CardioType = 'walk' | 'run' | 'bike' | 'row' | 'elliptical';
export type Intensity = 1 | 2 | 3 | 4 | 5;

export interface CoachAnswers {
  goal: CoachGoal;
  experience: Experience;
  days: 2 | 3 | 4 | 5 | 6;
  minutes: 30 | 45 | 60 | 75 | 90;
  equipment: Equipment;
  focus: Focus[];
  limits: Joint[];
  cardio: CardioType;
  intensity: Intensity;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  /* ---- detail mode (all optional – older answers stay valid) ---- */
  /** own training days, 0 = Monday … 6 = Sunday */
  weekdays?: number[];
  /** known best sets per exercise id, e.g. bench press 80 kg × 5 */
  bests?: Record<string, { kg: number; reps: number }>;
  /** average hours of sleep */
  sleepH?: number;
  stress?: 'low' | 'mid' | 'high';
  /** activity at work → calorie need */
  job?: 'sitting' | 'standing' | 'physical';
  /** exercise ids the user does not want */
  avoid?: string[];
}

/** What the app knows from the training history – makes the plan personal. */
export interface CoachHistory {
  /** best estimated 1RM per exercise id (kg) */
  e1rm: Record<string, number>;
  /** average completed workouts per week over the last 4 weeks (null = no data) */
  workoutsPerWeek: number | null;
}

export interface ProgramExercise {
  exerciseId: string;
  pattern: Pattern;
  sets: number;
  /** e.g. "8-12" or "30 s" */
  reps: string;
  /** reps in reserve, e.g. "1–2" */
  rir: string;
  restSec: number;
  /** working weight from the history (kg) or null */
  suggestedKg: number | null;
  note: string | null;
}

export interface ProgramDay {
  key: string;
  name: string;
  /** 0 = Monday … 6 = Sunday */
  weekday: number;
  estMinutes: number;
  exercises: ProgramExercise[];
}

export interface ProgramResult {
  version: 1;
  title: string;
  splitName: string;
  effectiveIntensity: Intensity;
  intensityCapped: boolean;
  days: ProgramDay[];
  /** hard sets per muscle and week (primary = 1, secondary = 0.5) */
  weeklySets: { muscle: string; sets: number }[];
  progression: string[];
  deloadEvery: number;
  cardio: {
    sessionsPerWeek: number;
    minutesPerSession: number;
    type: CardioType;
    typeLabel: string;
    hrMax: number;
    zone2: [number, number];
    intervals: string | null;
    stepGoal: number;
    notes: string[];
  };
  nutrition: {
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    waterL: number;
    waterTrainingL: number;
    bmr: number;
    tdee: number;
    adjustment: number;
    explanation: string[];
  };
  recovery: { sleep: string; restDays: number; notes: string[] };
  why: string[];
}
