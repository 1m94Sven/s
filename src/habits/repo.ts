import { db } from '@/db/db';
import type { Habit } from '@/db/types';
import { uid } from '@/lib/id';
import { dayKey } from '@/lib/day';
import { ALL_DAYS, logId, validateHabit } from './model';

export type HabitInput = Pick<Habit, 'name' | 'emoji' | 'color' | 'days' | 'target' | 'auto'>;

export async function addHabit(o: Partial<HabitInput> & { name: string; emoji: string; color: Habit['color'] }): Promise<Habit> {
  const days = o.days ?? ALL_DAYS;
  const target = o.auto ? 1 : (o.target ?? 1);
  const err = validateHabit({ name: o.name, days, target });
  if (err) throw new Error(err);
  const last = await db.habits.orderBy('order').last();
  const now = Date.now();
  const h: Habit = {
    id: uid(),
    name: o.name.trim(),
    emoji: o.emoji,
    color: o.color,
    days: [...new Set(days)].sort(),
    target,
    auto: o.auto ?? null,
    order: (last?.order ?? -1) + 1,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await db.habits.put(h);
  return h;
}

export async function updateHabit(id: string, patch: Partial<HabitInput>): Promise<void> {
  const cur = await db.habits.get(id);
  if (!cur) return;
  const next = { ...cur, ...patch };
  if (next.auto) next.target = 1;
  const err = validateHabit(next);
  if (err) throw new Error(err);
  await db.habits.put({ ...next, name: next.name.trim(), days: [...new Set(next.days)].sort(), updatedAt: Date.now() });
}

export const deleteHabit = (id: string) =>
  db.transaction('rw', db.habits, db.habitLogs, async () => {
    await db.habits.delete(id);
    await db.habitLogs.where('habitId').equals(id).delete();
  });

/** Change today's count by `delta` (tap = +1); wraps back to 0 after the target so a tap can undo. */
export async function tickHabit(h: Habit, date = dayKey(), delta = 1): Promise<number> {
  if (h.auto) return 0;
  return db.transaction('rw', db.habitLogs, async () => {
    const id = logId(h.id, date);
    const cur = Math.min(h.target, (await db.habitLogs.get(id))?.count ?? 0);
    let next = cur + delta;
    if (next > h.target) next = 0;
    next = Math.max(0, next);
    if (next === 0) await db.habitLogs.delete(id);
    else await db.habitLogs.put({ id, habitId: h.id, date, count: next, updatedAt: Date.now() });
    return next;
  });
}

/** Swap a habit with its neighbour in the list. */
export async function moveHabit(list: Habit[], id: string, dir: -1 | 1): Promise<void> {
  const i = list.findIndex((h) => h.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  await db.transaction('rw', db.habits, async () => {
    for (let k = 0; k < next.length; k++) if (next[k].order !== k) await db.habits.update(next[k].id, { order: k });
  });
}
