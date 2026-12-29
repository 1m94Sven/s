import { db } from '@/db/db';
import type { Med, MedLog } from '@/db/types';
import { uid } from '@/lib/id';
import { dayKey } from '@/lib/day';
import { updateSettingsWith } from '@/db/repo/settings';
import { DEFAULT_LAYOUT } from '@/components/dashboard/layout';
import { doseId, validateMed, type MedInput } from './model';

const tidy = (m: MedInput): MedInput => ({
  ...m,
  name: m.name.trim().slice(0, 60),
  dose: m.dose.trim().slice(0, 60),
  note: m.note.trim().slice(0, 200),
  times: [...m.times].sort(),
  days: [...new Set(m.days)].sort(),
});

const replan = () => void import('./notify').then((n) => n.syncMedReminders()).catch(() => {});

export async function saveMed(input: MedInput, id?: string): Promise<string> {
  const err = validateMed(input);
  if (err) throw new Error(err);
  const m = tidy(input);
  const now = Date.now();
  const medId = id ?? uid();
  const first = await db.transaction('rw', db.meds, async () => {
    const cur = id ? await db.meds.get(id) : undefined;
    if (cur) {
      // a new schedule counts from now on, so that earlier times do not turn up as missed
      const same = cur.times.join() === m.times.join() && cur.days.join() === m.days.join();
      await db.meds.put({ ...cur, ...m, since: same ? cur.since : now, updatedAt: now });
      return false;
    }
    const last = await db.meds.orderBy('order').last();
    await db.meds.add({ ...m, id: medId, since: now, order: (last?.order ?? -1) + 1, createdAt: now, updatedAt: now });
    return !last;
  });
  // the first medication brings its tile to the home screen
  if (first)
    await updateSettingsWith((s) => {
      const list = s.homeWidgets ?? DEFAULT_LAYOUT;
      if (list.includes('meds')) return {};
      const i = list.indexOf('start') + 1;
      return { homeWidgets: [...list.slice(0, i), 'meds', ...list.slice(i)] };
    });
  replan();
  return medId;
}

export async function deleteMed(id: string): Promise<{ med: Med; logs: MedLog[] } | null> {
  const old = await db.transaction('rw', db.meds, db.medLogs, async () => {
    const med = await db.meds.get(id);
    if (!med) return null;
    const logs = await db.medLogs.where('medId').equals(id).toArray();
    await db.medLogs.where('medId').equals(id).delete();
    await db.meds.delete(id);
    return { med, logs };
  });
  replan();
  return old;
}

export async function restoreMed(o: { med: Med; logs: MedLog[] }): Promise<void> {
  await db.transaction('rw', db.meds, db.medLogs, async () => {
    await db.meds.put(o.med);
    await db.medLogs.bulkPut(o.logs);
  });
  replan();
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Set or clear the state of one dose; the stock follows (also when undone). */
export async function setDose(medId: string, date: string, time: string, status: MedLog['status'] | null, now = Date.now()): Promise<void> {
  await db.transaction('rw', db.meds, db.medLogs, async () => {
    const med = await db.meds.get(medId);
    if (!med) return;
    const id = doseId(medId, date, time);
    const old = await db.medLogs.get(id);
    if ((old?.status ?? null) === status) return;
    let stock = med.stock;
    if (stock != null && old?.used) stock = round(stock + old.used);
    const used = status === 'taken' && stock != null ? Math.min(stock, med.perDose) : 0;
    if (stock != null) stock = round(stock - used);
    if (status) await db.medLogs.put({ id, medId, date, time, status, used, at: now });
    else await db.medLogs.delete(id);
    if (stock !== med.stock) await db.meds.update(medId, { stock, updatedAt: now });
  });
  replan();
}

/** As needed: taken right now. Returns the time it was stored under. */
export async function takeNow(medId: string, now = new Date()): Promise<{ date: string; time: string }> {
  const p = (n: number) => String(n).padStart(2, '0');
  const date = dayKey(now);
  const time = `${p(now.getHours())}:${p(now.getMinutes())}:${p(now.getSeconds())}`;
  await setDose(medId, date, time, 'taken', now.getTime());
  return { date, time };
}

export const refill = (medId: string, stock: number) => db.meds.update(medId, { stock: round(stock), updatedAt: Date.now() });
