import { beforeAll, describe, expect, it } from 'vitest';
import { STANDARD_EXERCISES, buildSeedExercises } from '@/db/seed';
import { MUSCLES, type Muscle } from '@/lib/muscles';
import { detailOf, musclesOf, ranked } from '@/lib/activation';
import { BOXES, PARTS } from '@/components/exercises/bodyPaths';
import { searchExercises } from '@/db/repo/exercises';
import { CATEGORY_LABELS, MUSCLE_LABELS } from '@/lib/labels';
import { db } from '@/db/db';
import { addMissingExercises, initDatabase } from '@/db/init';

describe('exercise library', () => {
  it('is big, complete and without doubles', () => {
    expect(STANDARD_EXERCISES.length).toBeGreaterThan(340);
    expect(new Set(STANDARD_EXERCISES.map((e) => e.id)).size).toBe(STANDARD_EXERCISES.length);
    for (const key of ['nameDe', 'nameEn'] as const) {
      const names = STANDARD_EXERCISES.map((e) => e[key].toLowerCase());
      expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
    }
    for (const e of STANDARD_EXERCISES) {
      expect(e.nameDe.length, e.id).toBeLessThanOrEqual(60);
      expect(MUSCLE_LABELS[e.muscleGroup], e.id).toBeTruthy();
      expect(CATEGORY_LABELS[e.category], e.id).toBeTruthy();
      expect(['weight_reps', 'bodyweight_reps', 'duration'], e.id).toContain(e.trackingType);
      expect(e.description.length, e.id).toBeGreaterThan(20);
    }
  });

  it('knows the single muscles of every exercise, matching its main group', () => {
    for (const e of STANDARD_EXERCISES) {
      const list = ranked(detailOf(e.id)!);
      for (const [m, level] of list) {
        expect(MUSCLES[m], `${e.id} ${m}`).toBeTruthy();
        expect([1, 2, 3], `${e.id} ${m}`).toContain(level);
      }
      const main = list.filter(([, l]) => l === 3).flatMap(([m]) => (m === 'scapula' ? ['back', 'shoulders'] : [MUSCLES[m].group])); // the rotator cuff belongs to both
      expect(main.length, e.id).toBeGreaterThan(0);
      if (e.muscleGroup !== 'fullbody' && e.muscleGroup !== 'cardio' && e.id !== 'ex-tibialis-raise') expect(main, e.id).toContain(e.muscleGroup);
    }
  });

  it('every muscle is in the drawing', () => {
    const drawn = new Set([...PARTS.front, ...PARTS.back].map(([m]) => m));
    for (const m of Object.keys(MUSCLES) as Muscle[]) {
      expect(drawn.has(m), m).toBe(true);
      expect(Object.keys(BOXES[m]).length, m).toBeGreaterThan(0);
    }
  });

  it('own and changed exercises fall back to their muscle groups', () => {
    expect(musclesOf({ muscleGroup: 'biceps', secondaryMuscles: ['forearms'] })).toEqual({ biceps: 3, forearms: 1 });
    expect(musclesOf({ id: 'ex-bench-press', muscleGroup: 'triceps', secondaryMuscles: [] })).toEqual({ triceps: 3 });
    expect(musclesOf({ id: 'ex-bench-press', muscleGroup: 'chest' }).chestLow).toBe(3); // snapshot without secondary muscles
  });

  it('search finds other names, muscles, equipment and typing mistakes', () => {
    const all = buildSeedExercises();
    const ids = (q: string) => searchExercises(all, q).items.map((e) => e.id);
    expect(ids('Latziehen')).toContain('ex-lat-pulldown');
    expect(ids('bank drücken')).toContain('ex-bench-press');
    expect(ids('Bankdruecken')).toContain('ex-bench-press');
    expect(ids('butterfly')).toContain('ex-pec-deck');
    expect(ids('situps')).toContain('ex-sit-up');
    expect(ids('rdl')).toContain('ex-romanian-deadlift');
    expect(ids('seitliche schulter kabel')).toContain('ex-cable-lateral-raise');
    expect(ids('kniebeuge kettlebell')).toContain('ex-kettlebell-front-squat');
    expect(ids('Kreutzheben')).toContain('ex-deadlift');
    expect(ids('Bizebscurls')).toContain('ex-biceps-curl');
    expect(ids('xyzqwv')).toEqual([]);
    expect(ids('plank')[0]).toBe('ex-plank');
    expect(ids('kreuzheben')[0]).toBe('ex-deadlift');
    for (const [typed, id] of [['Bankdrüken', 'bench-press'], ['Klimmzuge', 'pull-up'], ['Kreuzhbeen', 'deadlift'], ['kniebeugn', 'squat'], ['Beinprese', 'leg-press'], ['Seitehben', 'lateral-raise'], ['liegestüze', 'push-up'], ['Latzgu', 'lat-pulldown'], ['schulterdrüken kurzhantl', 'db-shoulder-press'], ['Hip Trust', 'hip-thrust']])
      expect(ids(typed), typed).toContain('ex-' + id);
    expect(ids('Kreutzheben')[0]).toBe('ex-deadlift');
    expect(searchExercises(all, 'Kreutzheben').guess).toBe(true);
    expect(searchExercises(all, 'Kreuzheben').guess).toBe(false);
    expect(searchExercises(all, 'Kreutzheben', false).items).toEqual([]); // switched off in the settings
    expect(ids('')).toHaveLength(all.length);
  });
});

describe('library on a device with an older version', () => {
  beforeAll(async () => {
    await db.delete();
    await db.open();
    await initDatabase();
  });
  it('adds what is missing, keeps deleted ones deleted and does not double own names', async () => {
    await db.exercises.update('ex-squat', { deletedAt: 1 });
    await db.exercises.bulkDelete(['ex-hack-squat', 'ex-pec-deck']);
    await db.exercises.add({ ...buildSeedExercises()[0], id: 'mine', nameDe: 'Butterfly (Maschine)', isCustom: 1 });
    expect(await addMissingExercises()).toBe(1);
    expect(await db.exercises.get('ex-hack-squat')).toBeTruthy();
    expect(await db.exercises.get('ex-pec-deck')).toBeUndefined();
    expect((await db.exercises.get('ex-squat'))!.deletedAt).toBe(1);
    expect(await addMissingExercises()).toBe(0);
  });
});
