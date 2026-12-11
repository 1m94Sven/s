import { db } from '@/db/db';
import type { SleepEntry } from '@/db/types';
import { uid } from '@/lib/id';
import { analyzeSleep, type SleepValues } from './parse';

export function validateSleep(v: SleepValues): string | null {
  if (!v.totalMin || v.totalMin < 30 || v.totalMin > 18 * 60) return 'Bitte eine Schlafdauer zwischen 0:30 und 18:00 Std. angeben.';
  for (const [k, label] of [
    ['remMin', 'REM'],
    ['coreMin', 'Kern'],
    ['deepMin', 'Tief'],
    ['awakeMin', 'Wach'],
  ] as const)
    if (v[k] != null && (v[k]! < 0 || v[k]! > v.totalMin + (v.awakeMin ?? 0))) return `${label}: Wert ist unplausibel.`;
  if (v.inBedMin != null && v.inBedMin < v.totalMin) return 'Die Zeit im Bett kann nicht kürzer sein als der Schlaf.';
  return null;
}

/** One entry per night (wake-up day) – saving the same day again replaces it. */
export async function saveSleep(date: string, v: SleepValues, source: SleepEntry['source']): Promise<SleepEntry> {
  const err = validateSleep(v);
  if (err) throw new Error(err);
  const now = Date.now();
  return db.transaction('rw', db.sleepEntries, async () => {
    const existing = await db.sleepEntries.where('date').equals(date).first();
    const entry: SleepEntry = { id: existing?.id ?? uid(), date, ...v, score: analyzeSleep(v).score, source, createdAt: existing?.createdAt ?? now, updatedAt: now };
    await db.sleepEntries.put(entry);
    return entry;
  });
}

export async function deleteSleep(id: string): Promise<void> {
  await db.sleepEntries.delete(id);
}
