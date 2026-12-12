import { db } from '@/db/db';
import type { CardioKind, CardioSession } from '@/db/types';
import { uid } from '@/lib/id';
import { dayKey } from '@/lib/day';
import { cardioKcal } from './model';

export async function addCardio(o: { date?: string; kind: CardioKind; minutes: number; km: number | null; note?: string; weightKg: number | null; gps?: CardioSession['gps'] }): Promise<CardioSession> {
  if (!(o.minutes > 0)) throw new Error('Bitte die Dauer in Minuten angeben.');
  if (o.km != null && !(o.km > 0 && o.km < 500)) throw new Error('Die Strecke sieht nicht richtig aus.');
  const s: CardioSession = {
    id: uid(),
    date: o.date ?? dayKey(),
    kind: o.kind,
    minutes: Math.round(o.minutes),
    km: o.km == null ? null : Math.round(o.km * 100) / 100,
    kcal: cardioKcal(o.kind, o.minutes, o.weightKg),
    note: o.note?.trim() ?? '',
    ...(o.gps ? { gps: o.gps } : {}),
    createdAt: Date.now(),
  };
  await db.cardio.put(s);
  return s;
}

export const deleteCardio = (id: string) =>
  db.transaction('rw', db.cardio, db.tracks, async () => {
    await db.cardio.delete(id);
    await db.tracks.delete(id);
  });

/** Add (or remove, with a negative amount) water for a day; never below 0. */
export async function addWater(ml: number, date = dayKey()): Promise<number> {
  return db.transaction('rw', db.water, async () => {
    const cur = (await db.water.get(date))?.ml ?? 0;
    const next = Math.max(0, Math.min(10_000, cur + ml));
    await db.water.put({ date, ml: next, updatedAt: Date.now() });
    return next;
  });
}
