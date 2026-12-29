import type { Exercise } from '@/db/types';
import { STANDARD_EXERCISES } from '@/db/seed';
import { detailOf, musclesOf, similarity } from '@/lib/activation';
import { CATALOG, catalogEntry, type CatalogEntry, type Equipment, type Joint, type Pattern } from './catalog';

type Meta = Pick<CatalogEntry, 'env' | 'stress' | 'compound'> & { pattern: Pattern | null };
const SEEDS = new Map(STANDARD_EXERCISES.map((e) => [e.id, e]));

const ENV: Record<string, Equipment[]> = {
  bodyweight: ['gym', 'home', 'bodyweight'],
  dumbbell: ['gym', 'home'],
  kettlebell: ['gym', 'home'],
  band: ['gym', 'home'],
};
/** bodyweight exercises that still need a bar or a machine */
const NEEDS_GYM = /pull-up|muscle-up|hang|toes-to-bar|captains-chair|glute-ham|hyperextension|triceps-dips|decline-sit-up|dragon-flag|l-sit|box-jump/;
/** where the most similar muscles point to another movement */
const PATTERN: Record<string, Pattern | null> = {
  'meadows-row': 'h_pull',
  'kettlebell-row': 'h_pull',
  'kettlebell-deadlift': 'hinge',
  'glute-ham-raise': 'ham_iso',
  'slider-leg-curl': 'ham_iso',
  'ball-leg-curl': 'ham_iso',
  'sit-up': 'core_flex',
  'decline-sit-up': 'core_flex',
  'reverse-crunch': 'core_flex',
  'bicycle-crunch': 'core_flex',
  'captains-chair': 'core_flex',
  'mountain-climber': 'core_stab',
  'hollow-hold': 'core_stab',
  'l-sit': 'core_stab',
  'stomach-vacuum': 'core_stab',
  'front-raise': null,
  'barbell-front-raise': null,
  'cable-front-raise': null,
};
const metas = new Map<string, Meta>();

/**
 * Pattern, places and stressed joints. The 51 coach exercises have hand-written values; the library
 * takes the pattern of the most similar one and errs on the side of excluding when a joint hurts.
 */
export function swapMeta(id: string): Meta | undefined {
  const known = catalogEntry(id);
  if (known) return known;
  const act = detailOf(id);
  const e = SEEDS.get(id);
  if (!act || !e) return undefined; // own exercise: nothing known
  let m = metas.get(e.id);
  if (!m) {
    let best: CatalogEntry | null = null;
    let top = 0.8;
    if (e.muscleGroup !== 'fullbody' && e.muscleGroup !== 'cardio')
      for (const c of CATALOG) {
        const s = similarity(act, detailOf(c.id)!);
        if (s > top) [best, top] = [c, s];
      }
    const stress = new Set<Joint>();
    const lv = (...ms: (keyof typeof act)[]) => Math.max(0, ...ms.map((x) => act[x] ?? 0));
    if (lv('quads') >= 2) stress.add('knee');
    if (lv('lowback') >= 2 || (e.category === 'barbell' && lv('quads', 'glutes', 'deltF') === 3)) stress.add('lowback');
    if (lv('deltF', 'deltS') >= 2 || (lv('chestLow', 'chestUp', 'lats') === 3 && e.category !== 'machine' && e.category !== 'cable')) stress.add('shoulder');
    if (lv('biceps', 'triceps') === 3) stress.add('elbow');
    if (lv('hipflex') >= 2 || lv('adductors') >= 2 || (lv('quads') === 3 && lv('glutes') === 3)) stress.add('hip');
    if (lv('trapUp') >= 2 || /neck|crunch|sit-up/.test(e.id)) stress.add('neck');
    if (lv('calves') >= 2 || /lunge|jump|sprint/.test(e.id)) stress.add('ankle');
    if (lv('forearms') >= 2 || /push-up|handstand|dips|plank|crawl|climber/.test(e.id)) stress.add('wrist');
    const fixed = PATTERN[id.slice(3)];
    m = {
      pattern: fixed === undefined ? (best?.pattern ?? null) : fixed,
      compound: Object.values(act).filter((l) => l >= 2).length > 2,
      env: NEEDS_GYM.test(e.id) ? ['gym'] : (ENV[e.category] ?? ['gym']),
      stress: [...stress],
    };
    metas.set(e.id, m);
  }
  return m;
}

/**
 * Alternatives for "Übung tauschen": same movement pattern first (filtered by equipment and
 * painful joints when known), then other exercises for the same muscle group, the most similar
 * muscles on top. Deleted exercises never.
 */
export function alternativesFor(exerciseId: string, all: Exercise[], opts: { equipment?: Equipment; limits?: Joint[] } = {}): { same: Exercise[]; muscle: Exercise[] } {
  const self = all.find((e) => e.id === exerciseId);
  if (!self) return { same: [], muscle: [] };
  const live = all.filter((e) => !e.deletedAt && e.id !== exerciseId);
  const cat = swapMeta(self.id);
  const fits = (e: Exercise) => {
    const c = swapMeta(e.id);
    if (!c) return true; // own exercises: no metadata, always offered
    if (opts.equipment && !c.env.includes(opts.equipment)) return false;
    return !opts.limits?.some((j) => c.stress.includes(j));
  };
  const act = musclesOf(self);
  const near = new Map(live.map((e) => [e.id, similarity(act, musclesOf(e))]));
  const byNear = (a: Exercise, b: Exercise) => near.get(b.id)! - near.get(a.id)! || a.nameDe.localeCompare(b.nameDe, 'de');
  const same = cat?.pattern ? live.filter((e) => swapMeta(e.id)?.pattern === cat.pattern && fits(e)) : [];
  const sameIds = new Set(same.map((e) => e.id));
  const muscle = live.filter((e) => !sameIds.has(e.id) && e.muscleGroup === self.muscleGroup && fits(e));
  return { same: same.sort(byNear), muscle: muscle.sort(byNear) };
}
