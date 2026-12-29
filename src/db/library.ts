import type { ExerciseCategory, MuscleGroup, TrackingType } from './types';
import type { SeedExercise } from './seedExtra';
import { LIBRARY, MUSCLE_SETS } from './seedLibrary';
import { MUSCLES, parseMuscles, type Activation, type Muscle } from '@/lib/muscles';

const CATEGORY: Record<string, ExerciseCategory> = {
  b: 'barbell',
  d: 'dumbbell',
  m: 'machine',
  c: 'cable',
  w: 'bodyweight',
  k: 'kettlebell',
  g: 'band',
  o: 'other',
};
const TRACKING: Record<string, TrackingType> = { r: 'weight_reps', w: 'bodyweight_reps', t: 'duration' };

/** single muscles and extra search words of every library exercise, by id */
export const LIBRARY_MUSCLES = new Map<string, Activation>();
export const LIBRARY_WORDS = new Map<string, string>();
export const LIBRARY_EXERCISES: SeedExercise[] = [];

let group: MuscleGroup = 'chest';
for (const line of LIBRARY.split('\n')) {
  if (line.startsWith('# ')) group = line.slice(2).trim() as MuscleGroup;
  if (!line.includes('|')) continue;
  const [key, nameDe, nameEn, cat, track, muscles, description, words] = line.split('|');
  const id = `ex-${key}`;
  const act = parseMuscles(muscles.startsWith('@') ? MUSCLE_SETS[muscles.slice(1)] : muscles);
  const secondary = new Set<MuscleGroup>();
  for (const [m, level] of Object.entries(act)) {
    const g = MUSCLES[m as Muscle].group;
    if (level >= 2 && g && g !== group) secondary.add(g);
  }
  LIBRARY_MUSCLES.set(id, act);
  LIBRARY_WORDS.set(id, words ?? '');
  LIBRARY_EXERCISES.push({
    id,
    nameDe,
    nameEn,
    muscleGroup: group,
    secondaryMuscles: [...secondary],
    category: CATEGORY[cat],
    trackingType: TRACKING[track],
    description,
  });
}
