/**
 * Supersets: exercises that follow each other and share a `superset` id are done in turns (A1, A2, rest, A1 …).
 * Pure list logic, used for running workouts and plans alike.
 */
import type { SetKind } from '@/db/types';
import { isInstantKind } from './setKinds';

export interface Groupable {
  id: string;
  superset?: string | null;
}

/** Splits the list into blocks: a superset, or a single exercise. */
export function blocks<T extends Groupable>(list: T[]): T[][] {
  const out: T[][] = [];
  for (const x of list) {
    const last = out[out.length - 1];
    if (last && x.superset && last[0].superset === x.superset) last.push(x);
    else out.push([x]);
  }
  return out;
}

/** Removes ids that do not form a superset (any more): singles, and a second run of an id that was already used. */
export function normalizeSupersets<T extends Groupable>(list: T[]): T[] {
  const seen = new Set<string>();
  return blocks(list).flatMap((b) => {
    const id = b[0].superset;
    if (!id) return b;
    if (b.length < 2 || seen.has(id)) return b.map((x) => ({ ...x, superset: null }));
    seen.add(id);
    return b;
  });
}

export interface SupersetLabel {
  /** "A1" */
  tag: string;
  letter: string;
  size: number;
}

/** A1, A2 | B1, B2, B3 … for every exercise in a superset. */
export function supersetLabels(list: Groupable[]): Map<string, SupersetLabel> {
  const out = new Map<string, SupersetLabel>();
  let n = 0;
  for (const b of blocks(list)) {
    if (b.length < 2) continue;
    const letter = String.fromCharCode(65 + (n++ % 26));
    b.forEach((x, i) => out.set(x.id, { tag: `${letter}${i + 1}`, letter, size: b.length }));
  }
  return out;
}

/** Members of the superset of `id` (without itself). */
export const partnersOf = <T extends Groupable>(list: T[], id: string): T[] => (blocks(list).find((b) => b.some((x) => x.id === id)) ?? []).filter((x) => x.id !== id);

/**
 * Makes `id` and `partnerIds` one superset: they are placed next to each other where the first of them is now.
 * Without partners the superset of `id` is dissolved.
 */
export function setSuperset<T extends Groupable>(list: T[], id: string, partnerIds: string[], newId: string): T[] {
  const old = list.find((x) => x.id === id)?.superset ?? null;
  const members = new Set([id, ...partnerIds]);
  const freed = list.map((x) => (members.has(x.id) || (old && x.superset === old) ? { ...x, superset: null } : x));
  if (!partnerIds.length) return normalizeSupersets(freed);
  const group = freed.filter((x) => members.has(x.id)).map((x) => ({ ...x, superset: newId }));
  const at = freed.findIndex((x) => members.has(x.id));
  // never land in the middle of another superset
  const before = freed.slice(0, at);
  const after = freed.slice(at).filter((x) => !members.has(x.id));
  while (after.length && after[0].superset && after[0].superset === before[before.length - 1]?.superset) before.push(after.shift()!);
  return normalizeSupersets([...before, ...group, ...after]);
}

/** Up/down: inside a superset it changes the order there, at its edge the whole superset moves. Never splits one. */
export function moveBy<T extends Groupable>(list: T[], id: string, dir: -1 | 1): T[] {
  const bs = blocks(list);
  const bi = bs.findIndex((b) => b.some((x) => x.id === id));
  if (bi < 0) return list;
  const b = bs[bi];
  const i = b.findIndex((x) => x.id === id);
  if (b[i + dir]) {
    const nb = [...b];
    [nb[i], nb[i + dir]] = [nb[i + dir], nb[i]];
    bs[bi] = nb;
  } else {
    if (!bs[bi + dir]) return list;
    [bs[bi], bs[bi + dir]] = [bs[bi + dir], bs[bi]];
  }
  return bs.flat();
}

/** After dragging `id` to a new place: between two partners it joins them, away from its superset it leaves it. */
export function afterDrag<T extends Groupable>(list: T[], id: string): T[] {
  const i = list.findIndex((x) => x.id === id);
  const [up, down] = [list[i - 1]?.superset ?? null, list[i + 1]?.superset ?? null];
  const own = list[i]?.superset ?? null;
  const superset = up && up === down ? up : own && (own === up || own === down) ? own : null;
  return normalizeSupersets(list.map((x, k) => (k === i ? { ...x, superset } : x)));
}

export interface FlowSet {
  id: string;
  workoutExerciseId: string;
  order: number;
  kind?: SetKind;
  completed: 0 | 1;
}

export interface Flow {
  /** start the rest timer now? */
  rest: boolean;
  /** what comes next inside this exercise / superset (null = all done) */
  next: FlowSet | null;
}

/**
 * What happens after `setId` was completed: a drop or strip set follows at once; in a superset the partner is next and
 * the rest only starts when the round is over.
 */
export function flowAfter(exercises: Groupable[], sets: FlowSet[], setId: string): Flow {
  const cur = sets.find((s) => s.id === setId);
  if (!cur) return { rest: true, next: null };
  const openOf = (weId: string) => sets.filter((s) => s.workoutExerciseId === weId && !s.completed && s.id !== setId).sort((a, b) => a.order - b.order);
  const own = openOf(cur.workoutExerciseId);
  const direct = own.find((s) => s.order > cur.order);
  if (direct && direct.order === cur.order + 1 && isInstantKind(direct.kind)) return { rest: false, next: direct };
  const block = blocks(exercises).find((b) => b.some((x) => x.id === cur.workoutExerciseId)) ?? [];
  if (block.length < 2) return { rest: true, next: own[0] ?? null };
  const i = block.findIndex((x) => x.id === cur.workoutExerciseId);
  for (let k = 1; k < block.length; k++) {
    const partner = openOf(block[(i + k) % block.length].id)[0];
    if (partner && partner.order <= cur.order) return { rest: false, next: partner };
  }
  const rest = block.map((x) => openOf(x.id)[0]).filter(Boolean);
  const round = Math.min(...rest.map((s) => s.order));
  return { rest: true, next: rest.find((s) => s.order === round) ?? null };
}
