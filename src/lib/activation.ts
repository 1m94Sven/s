import type { MuscleGroup } from '@/db/types';
import { STANDARD_EXERCISES } from '@/db/seed';
import { LIBRARY_MUSCLES } from '@/db/library';
import { DETAIL, GROUP, parseMuscles, type Activation, type Level, type Muscle } from './muscles';

type Trains = { id?: string; muscleGroup: MuscleGroup; secondaryMuscles?: MuscleGroup[] };
const same = (a: MuscleGroup[], b: MuscleGroup[]) => a.length === b.length && a.every((x) => b.includes(x));
const SEEDS = new Map(STANDARD_EXERCISES.map((e) => [e.id, e]));

/** Single muscles of a standard exercise; undefined for own ones. */
export function detailOf(id: string): Activation | undefined {
  const text = DETAIL[id.replace(/^ex-/, '')];
  return text ? parseMuscles(text) : LIBRARY_MUSCLES.get(id);
}

/** The muscles of any exercise; own exercises only know their muscle groups. */
export function musclesOf(ex: Trains): Activation {
  const second = ex.secondaryMuscles ?? [];
  const seed = ex.id ? SEEDS.get(ex.id) : undefined;
  // somebody changed the muscles of a standard exercise: their choice counts
  if (seed && seed.muscleGroup === ex.muscleGroup && (!ex.secondaryMuscles || same(seed.secondaryMuscles, second))) return detailOf(seed.id)!;
  const out: Activation = {};
  for (const g of second) for (const m of GROUP[g]) out[m] = 1;
  for (const m of GROUP[ex.muscleGroup]) out[m] = 3;
  return out;
}

/** Strongest first, otherwise in the order of the definition. */
export const ranked = (a: Activation): [Muscle, Level][] => (Object.entries(a) as [Muscle, Level][]).sort((x, y) => y[1] - x[1]);

/** How alike two exercises load the body, 0 … 1 (cosine of the levels). */
export function similarity(a: Activation, b: Activation): number {
  const len = (x: Activation) => Math.sqrt(Object.values(x).reduce((s, v) => s + v * v, 0));
  let dot = 0;
  for (const [m, v] of ranked(a)) dot += v * (b[m] ?? 0);
  return dot / (len(a) * len(b) || 1);
}
