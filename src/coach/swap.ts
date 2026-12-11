import type { Exercise } from '@/db/types';
import { catalogEntry, type Equipment, type Joint } from './catalog';

/**
 * Alternatives for "Übung tauschen": same movement pattern first (filtered by equipment and
 * painful joints when known), then other exercises for the same muscle group. Deleted exercises never.
 */
export function alternativesFor(exerciseId: string, all: Exercise[], opts: { equipment?: Equipment; limits?: Joint[] } = {}): { same: Exercise[]; muscle: Exercise[] } {
  const self = all.find((e) => e.id === exerciseId);
  const live = all.filter((e) => !e.deletedAt && e.id !== exerciseId);
  const cat = catalogEntry(exerciseId);
  const fits = (e: Exercise) => {
    const c = catalogEntry(e.id);
    if (!c) return true; // custom exercises: no metadata, always offered
    if (opts.equipment && !c.env.includes(opts.equipment)) return false;
    if (opts.limits?.some((j) => c.stress.includes(j))) return false;
    return true;
  };
  const same = cat ? live.filter((e) => catalogEntry(e.id)?.pattern === cat.pattern && fits(e)) : [];
  const sameIds = new Set(same.map((e) => e.id));
  const muscle = self ? live.filter((e) => !sameIds.has(e.id) && e.muscleGroup === self.muscleGroup && fits(e)) : [];
  const byName = (a: Exercise, b: Exercise) => a.nameDe.localeCompare(b.nameDe, 'de');
  return { same: same.sort(byName), muscle: muscle.sort(byName) };
}
