import { db } from '@/db/db';
import type { ProgressEntry, ProgressPhoto } from '@/db/types';
import { saveManualMetric } from '@/health/repo';
import { addDays, dayKey, parseDay } from '@/lib/day';
import { uid } from '@/lib/id';
import { readDraft, writeDraft } from '@/lib/leave';

export type PhotoView = ProgressPhoto['view'];
export const VIEW_LABEL: Record<PhotoView, string> = { front: 'Vorne', side: 'Seite', back: 'Hinten' };

export interface ProcessedPhoto {
  view: PhotoView;
  type: string;
  full: ArrayBuffer;
  thumb: ArrayBuffer;
  width: number;
  height: number;
}

/** Resize on the device (browser only): max 1600 px JPEG + 360 px preview. */
export async function processPhoto(file: Blob, view: PhotoView): Promise<ProcessedPhoto> {
  const bmp = await createImageBitmap(file);
  const encode = async (max: number, q: number) => {
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s);
    c.height = Math.round(bmp.height * s);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Bild konnte nicht verarbeitet werden'))), 'image/jpeg', q));
    return { buf: await blob.arrayBuffer(), w: c.width, h: c.height };
  };
  const full = await encode(1600, 0.82);
  const thumb = await encode(360, 0.75);
  bmp.close?.();
  return { view, type: 'image/jpeg', full: full.buf, thumb: thumb.buf, width: full.w, height: full.h };
}

export interface EntryInput {
  date: string;
  note: string;
  mood: number | null;
  weightKg: number | null;
  isStart: boolean;
  photos: ProcessedPhoto[];
}

export function validateEntry(e: EntryInput): string | null {
  if (!e.photos.length && !e.note.trim() && e.weightKg == null) return 'Füge ein Foto, eine Notiz oder dein Gewicht hinzu.';
  if (e.weightKg != null && (e.weightKg < 20 || e.weightKg > 400)) return 'Gewicht unplausibel.';
  if (e.mood != null && (e.mood < 1 || e.mood > 5)) return 'Stimmung 1–5.';
  if (e.photos.length > 3) return 'Höchstens 3 Fotos pro Eintrag.';
  return null;
}

/** Saves an entry with its photos; the weight also goes into the weight history. Only one "Startform". */
export async function saveEntry(input: EntryInput): Promise<string> {
  const err = validateEntry(input);
  if (err) throw new Error(err);
  const now = Date.now();
  const id = uid();
  await db.transaction('rw', [db.progressEntries, db.progressPhotos, db.healthMetrics], async () => {
    if (input.isStart) await db.progressEntries.toCollection().modify({ isStart: false });
    const photoIds: string[] = [];
    for (const p of input.photos) {
      const pid = uid();
      photoIds.push(pid);
      await db.progressPhotos.add({ id: pid, entryId: id, view: p.view, type: p.type, full: p.full, thumb: p.thumb, width: p.width, height: p.height, createdAt: now });
    }
    await db.progressEntries.add({ id, date: input.date, note: input.note.trim(), mood: input.mood, weightKg: input.weightKg, photoIds, isStart: input.isStart, createdAt: now, updatedAt: now });
    if (input.weightKg != null) await saveManualMetric('weight_kg', input.date, input.weightKg);
  });
  return id;
}

export async function setStartEntry(id: string | null): Promise<void> {
  await db.transaction('rw', db.progressEntries, async () => {
    await db.progressEntries.toCollection().modify((e: ProgressEntry) => {
      e.isStart = e.id === id;
    });
  });
}

export async function updateNote(id: string, note: string): Promise<void> {
  await db.progressEntries.update(id, { note: note.trim(), updatedAt: Date.now() });
}

export async function deleteEntry(id: string): Promise<void> {
  await db.transaction('rw', db.progressEntries, db.progressPhotos, async () => {
    await db.progressPhotos.where('entryId').equals(id).delete();
    await db.progressEntries.delete(id);
  });
}

/* ---------------- photo reminder ---------------- */

const REMINDER_KEY = 'heben-progress-reminder';
export const getReminderDays = (): number => {
  const v = readDraft<number>(REMINDER_KEY);
  return v === 7 || v === 14 || v === 30 || v === 0 ? v : 14;
};
export const setReminderDays = (d: number) => writeDraft(REMINDER_KEY, d);

/** Days until the next progress photo is due (≤ 0 = due now); null when reminders are off. */
export function daysUntilDue(lastPhotoDate: string | null, everyDays: number, today = dayKey()): number | null {
  if (!everyDays) return null;
  if (!lastPhotoDate) return 0;
  const due = addDays(lastPhotoDate, everyDays);
  return Math.round((parseDay(due).getTime() - parseDay(today).getTime()) / 86_400_000);
}
