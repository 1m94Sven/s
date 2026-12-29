import { db } from '../db';
import type { Exercise, ExerciseCategory, ExerciseSnapshot, MuscleGroup } from '../types';
import { LIBRARY_WORDS } from '../library';
import { MUSCLES } from '@/lib/muscles';
import { musclesOf, ranked } from '@/lib/activation';
import { CATEGORY_LABELS, MUSCLE_LABELS } from '@/lib/labels';
import { uid } from '@/lib/id';

export type ExerciseInput = Pick<
  Exercise,
  'nameDe' | 'nameEn' | 'muscleGroup' | 'secondaryMuscles' | 'category' | 'trackingType' | 'description'
>;

export function validateExercise(input: ExerciseInput): string | null {
  if (!input.nameDe.trim()) return 'Bitte einen Namen eingeben.';
  if (input.nameDe.trim().length > 60) return 'Der Name darf höchstens 60 Zeichen lang sein.';
  return null;
}

export async function createExercise(input: ExerciseInput): Promise<Exercise> {
  const err = validateExercise(input);
  if (err) throw new Error(err);
  const name = input.nameDe.trim();
  const dupe = await db.exercises
    .filter((e) => e.deletedAt == null && e.nameDe.toLowerCase() === name.toLowerCase())
    .first();
  if (dupe) throw new Error(`Eine Übung „${name}“ existiert bereits.`);
  const now = Date.now();
  const ex: Exercise = {
    id: uid(),
    ...input,
    nameDe: name,
    nameEn: input.nameEn.trim() || name,
    description: input.description.trim(),
    isCustom: 1,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await db.exercises.add(ex);
  return ex;
}

export async function updateExercise(id: string, input: ExerciseInput): Promise<void> {
  const err = validateExercise(input);
  if (err) throw new Error(err);
  await db.exercises.update(id, {
    ...input,
    nameDe: input.nameDe.trim(),
    nameEn: input.nameEn.trim() || input.nameDe.trim(),
    description: input.description.trim(),
    updatedAt: Date.now(),
  });
}

/**
 * Soft delete: the exercise vanishes from the library and from plans, but all
 * historical workouts keep their data (workout exercises carry a snapshot).
 */
export async function deleteExercise(id: string): Promise<{ removedFromPlans: number }> {
  let removedFromPlans = 0;
  await db.transaction('rw', db.exercises, db.plans, async () => {
    await db.exercises.update(id, { deletedAt: Date.now(), updatedAt: Date.now() });
    const plans = await db.plans.toArray();
    for (const p of plans) {
      if (p.exercises.some((pe) => pe.exerciseId === id)) {
        removedFromPlans++;
        await db.plans.update(p.id, {
          exercises: p.exercises.filter((pe) => pe.exerciseId !== id),
          updatedAt: Date.now(),
        });
      }
    }
  });
  return { removedFromPlans };
}

export async function restoreExercise(id: string): Promise<void> {
  await db.exercises.update(id, { deletedAt: null, updatedAt: Date.now() });
}

export function snapshotOf(e: Exercise): ExerciseSnapshot {
  return {
    nameDe: e.nameDe,
    nameEn: e.nameEn,
    muscleGroup: e.muscleGroup,
    category: e.category,
    trackingType: e.trackingType,
  };
}

export async function saveExerciseNote(exerciseId: string, text: string): Promise<void> {
  if (!text.trim()) {
    await db.exerciseNotes.delete(exerciseId);
    return;
  }
  await db.exerciseNotes.put({ exerciseId, text, updatedAt: Date.now() });
}

export function exerciseName(e: { nameDe: string; nameEn: string }, lang: 'de' | 'en'): string {
  return lang === 'en' ? e.nameEn || e.nameDe : e.nameDe;
}

type Searchable = { id?: string; nameDe: string; nameEn: string; muscleGroup?: MuscleGroup; category?: ExerciseCategory; secondaryMuscles?: MuscleGroup[] };

/** lower case, no accents, "ue" = "ü", every other character is a gap */
const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/([aou])e/g, '$1')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const texts = new Map<string, { name: string; all: string }>();
function textOf(e: Searchable) {
  const key = `${e.id}|${e.nameDe}|${e.nameEn}|${e.muscleGroup}|${e.category}`;
  let t = texts.get(key);
  if (!t) {
    const names = `${plain(e.nameDe)} ${plain(e.nameEn)}`;
    const main = e.muscleGroup
      ? ranked(musclesOf(e as Searchable & { muscleGroup: MuscleGroup }))
          .filter(([, level]) => level === 3)
          .map(([m]) => MUSCLES[m].name)
      : [];
    const more = [(e.id && WORDS[e.id]) || '', (e.id && LIBRARY_WORDS.get(e.id)) || '', e.muscleGroup ? MUSCLE_LABELS[e.muscleGroup] : '', e.category ? CATEGORY_LABELS[e.category] : '', ...main];
    // the version without gaps finds "bank drücken" and "sit ups" however they are written
    t = { name: `${names} ${names.replace(/ /g, '')}`, all: `${names} ${names.replace(/ /g, '')} ${plain(more.join(' '))}` };
    texts.set(key, t);
  }
  return t;
}

/** other names of the first 51 exercises */
const WORDS: Record<string, string> = {
  'ex-bench-press': 'flachbank langhantel',
  'ex-incline-bench-press': 'schrägbank langhantel',
  'ex-incline-db-press': 'schrägbank',
  'ex-overhead-press': 'military press langhantel überkopfdrücken',
  'ex-db-shoulder-press': 'überkopfdrücken',
  'ex-db-fly': 'flys butterfly',
  'ex-cable-fly': 'crossover kabelkreuzen kabelzug flys butterfly',
  'ex-dips': 'barrenstütz',
  'ex-lat-pulldown': 'latziehen',
  'ex-seated-cable-row': 'kabelrudern rudern sitzend',
  'ex-barbell-row': 'vorgebeugtes rudern',
  'ex-inverted-row': 'australian pull ups tischrudern',
  'ex-back-extension': 'rückenstrecker superman',
  'ex-lateral-raise': 'seitheben kurzhantel',
  'ex-reverse-fly': 'reverse butterfly hintere schulter vorgebeugtes seitheben',
  'ex-triceps-pushdown': 'pushdown',
  'ex-overhead-triceps': 'french press trizepsstrecken',
  'ex-squat': 'kniebeuge langhantel back squat',
  'ex-leg-extension': 'quadrizeps',
  'ex-leg-curl': 'leg curl liegend',
  'ex-lunge': 'lunges',
  'ex-split-squat': 'bulgarian split squat bulgarische',
  'ex-step-up': 'aufsteigen',
  'ex-romanian-deadlift': 'rdl',
  'ex-db-romanian-deadlift': 'rdl',
  'ex-hip-thrust': 'hüftheben beckenheben',
  'ex-glute-bridge': 'brücke beckenheben',
  'ex-crunch': 'bauchpressen',
  'ex-plank': 'unterarmstütz',
  'ex-side-plank': 'seitstütz',
  'ex-hanging-leg-raise': 'unterer bauch',
  'ex-calf-raise': 'stehend',
};

/** Every word of the search has to occur in the names, other names, main muscles or equipment. */
export function matchesSearch(e: Searchable, q: string): boolean {
  const words = plain(q).split(' ').filter(Boolean);
  if (!words.length) return true;
  const { all } = textOf(e);
  return words.every((w) => all.includes(w)) || all.includes(words.join(''));
}

const pairs = (s: string) => {
  const out = new Set<string>();
  for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2));
  return out;
};

/** Matches with the word in the name first; if nothing fits, the closest names (typing mistakes). */
export function searchExercises<T extends Searchable>(list: T[], q: string): T[] {
  const words = plain(q).split(' ').filter(Boolean);
  if (!words.length) return list;
  const hits = list.filter((e) => matchesSearch(e, q));
  if (hits.length) {
    const want = words.join(' ');
    const rank = (e: T) => {
      const names = [plain(e.nameDe), plain(e.nameEn)];
      if (names.includes(want)) return 0;
      if (names.some((n) => n.startsWith(want))) return 1;
      return words.every((w) => textOf(e).name.includes(w)) ? 2 : 3;
    };
    return hits.map((e) => ({ e, r: rank(e) })).sort((a, b) => a.r - b.r).map((x) => x.e); // stable: keeps the given order
  }
  const want = pairs(words.join(''));
  if (want.size < 3) return [];
  const close = (name: string) => {
    const has = pairs(plain(name).replace(/ /g, ''));
    let n = 0;
    for (const p of want) if (has.has(p)) n++;
    return (2 * n) / (want.size + has.size);
  };
  return list
    .map((e) => ({ e, s: Math.max(close(e.nameDe), close(e.nameEn)) }))
    .filter((x) => x.s >= 0.5)
    .sort((a, b) => b.s - a.s)
    .slice(0, 8)
    .map((x) => x.e);
}
