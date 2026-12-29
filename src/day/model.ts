/**
 * The day in three goals: Bewegen (active kcal), Schritte, Training (minutes of workouts and cardio).
 * Pure logic – loading is in useDays.ts.
 */
import type { CardioSession, Workout } from '@/db/types';
import { cardioKcal } from '@/cardio/model';
import { addDays, dayRange, parseDay } from '@/lib/day';

export type GoalKey = 'kcal' | 'steps' | 'train';
export const GOAL_KEYS: GoalKey[] = ['kcal', 'steps', 'train'];

export interface DayGoals {
  kcal: number;
  steps: number;
  train: number;
}

export const DEFAULT_KCAL_GOAL = 500;
export const DEFAULT_TRAIN_GOAL = 45;

export interface DayStat {
  date: string;
  steps: number | null;
  /** active energy; null = nothing known */
  kcal: number | null;
  /** kcal were calculated from steps and training because no device measured them */
  kcalEst: boolean;
  trainMin: number;
  workouts: Workout[];
  cardio: CardioSession[];
  volume: number;
  /** rest day of the coach programme without training: the training ring does not count */
  rest: boolean;
}

/** Net MET of strength training (moderate, without the resting part). */
const STRENGTH_MET = 4;
const ON_FOOT = new Set(['walk', 'hike', 'run']);

/**
 * Estimated active energy from steps and training. Sessions on foot are already in the steps, so only the larger of the
 * two counts. Null without a weight or without any activity.
 */
export function estimateKcal(o: {
  steps: number | null;
  workouts: Pick<Workout, 'durationSec'>[];
  cardio: Pick<CardioSession, 'kind' | 'minutes' | 'kcal'>[];
  weightKg: number | null;
}): number | null {
  const kg = o.weightKg;
  if (!kg || (!o.steps && !o.workouts.length && !o.cardio.length)) return null;
  const energy = (c: (typeof o.cardio)[number]) => c.kcal ?? cardioKcal(c.kind, c.minutes, kg) ?? 0;
  const foot = o.cardio.filter((c) => ON_FOOT.has(c.kind)).reduce((a, c) => a + energy(c), 0);
  const other = o.cardio.filter((c) => !ON_FOOT.has(c.kind)).reduce((a, c) => a + energy(c), 0);
  const strength = o.workouts.reduce((a, w) => a + (w.durationSec / 3600) * STRENGTH_MET * kg, 0);
  return Math.round(Math.max((o.steps ?? 0) * kg * 0.0005, foot) + other + strength);
}

export function buildDay(o: {
  date: string;
  steps: number | null;
  kcal: number | null;
  workouts: Workout[];
  cardio: CardioSession[];
  weightKg: number | null;
  /** weekdays (0 = Monday) with training in the coach programme, and since when */
  program: { weekdays: Set<number>; since: string } | null;
}): DayStat {
  const trainMin = Math.round(o.workouts.reduce((a, w) => a + w.durationSec / 60, 0) + o.cardio.reduce((a, c) => a + c.minutes, 0));
  const kcalEst = o.kcal == null;
  return {
    date: o.date,
    steps: o.steps,
    kcal: o.kcal ?? estimateKcal(o),
    kcalEst,
    trainMin,
    workouts: o.workouts,
    cardio: o.cardio,
    volume: o.workouts.reduce((a, w) => a + w.totalVolume, 0),
    rest: trainMin === 0 && !!o.program && o.date >= o.program.since && !o.program.weekdays.has((parseDay(o.date).getDay() + 6) % 7),
  };
}

export const valueOf = (d: DayStat, k: GoalKey): number | null => (k === 'kcal' ? d.kcal : k === 'steps' ? d.steps : d.trainMin);

/** 0 … (can be above 1); null = this goal does not count today */
export function goalPct(d: DayStat, k: GoalKey, g: DayGoals): number | null {
  if (k === 'train' && d.rest) return null;
  return g[k] > 0 ? (valueOf(d, k) ?? 0) / g[k] : 0;
}

/** Result of the day, 0–100: average of the counting goals, each at most full. */
export function dayScore(d: DayStat, g: DayGoals): number {
  const ps = GOAL_KEYS.map((k) => goalPct(d, k, g)).filter((p): p is number => p != null);
  return Math.floor((ps.reduce((a, p) => a + Math.min(1, p), 0) / ps.length) * 100 + 1e-9);
}

export const isPerfect = (d: DayStat, g: DayGoals): boolean => GOAL_KEYS.every((k) => (goalPct(d, k, g) ?? 1) >= 1);
export const isTrained = (d: DayStat): boolean => d.workouts.length + d.cardio.length > 0;

/** One helpful sentence: what reaches the goal that is nearest. */
export function hint(d: DayStat, g: DayGoals): string {
  if (isPerfect(d, g)) return d.rest ? 'Beide Ziele erreicht – am Ruhetag alles richtig gemacht.' : 'Gipfel erreicht. Starker Tag!';
  const open = GOAL_KEYS.map((k) => ({ k, p: goalPct(d, k, g) })).filter((x): x is { k: GoalKey; p: number } => x.p != null && x.p < 1);
  const { k } = open.sort((a, b) => b.p - a.p)[0];
  const left = Math.ceil(g[k] - (valueOf(d, k) ?? 0));
  const n = left.toLocaleString('de-DE');
  if (k === 'steps') return left <= 6000 ? `Noch ${n} Schritte – etwa ${Math.max(5, Math.ceil(left / 100 / 5) * 5)} Min. gehen.` : `Noch ${n} Schritte bis zum Tagesziel.`;
  if (k === 'train') return d.trainMin ? `Noch ${n} Min. Training bis zum Gipfel.` : `${n} Min. Training lassen den grünen Berg wachsen.`;
  return `Noch ${n} kcal Bewegung bis zum Tagesziel.`;
}

/* ---------------- month ---------------- */

/** Days of the month of `date` with leading empty cells, so that the first column is Monday. */
export function monthGrid(date: string): (string | null)[] {
  const first = `${date.slice(0, 7)}-01`;
  const lead = (parseDay(first).getDay() + 6) % 7;
  return [...Array<null>(lead).fill(null), ...dayRange(first, monthEnd(first))];
}

export function monthEnd(date: string): string {
  const d = parseDay(`${date.slice(0, 7)}-01`);
  return addDays(`${date.slice(0, 7)}-01`, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - 1);
}

export function shiftMonth(date: string, n: number): string {
  const [y, m] = date.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

export interface MonthSum {
  trained: number;
  perfect: number;
  kcal: number;
  steps: number;
  trainMin: number;
  volume: number;
  /** training days that belong to the weekly goal in a month of this length */
  goal: number;
}

export function monthSum(days: DayStat[], g: DayGoals, weeklyGoal: number, daysInMonth: number): MonthSum {
  const sum = (f: (d: DayStat) => number | null) => days.reduce((a, d) => a + (f(d) ?? 0), 0);
  return {
    trained: days.filter(isTrained).length,
    perfect: days.filter((d) => isPerfect(d, g)).length,
    kcal: sum((d) => d.kcal),
    steps: sum((d) => d.steps),
    trainMin: sum((d) => d.trainMin),
    volume: sum((d) => d.volume),
    goal: Math.min(daysInMonth, Math.max(1, Math.round((weeklyGoal * daysInMonth) / 7))),
  };
}
