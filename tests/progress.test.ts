import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db/db';
import { initDatabase } from '@/db/init';
import { daysUntilDue, deleteEntry, saveEntry, setStartEntry, validateEntry, type ProcessedPhoto } from '@/progress/repo';
import { saveSleep, validateSleep } from '@/sleep/repo';
import { exportJSON } from '@/db/repo/backup';

const photo = (view: ProcessedPhoto['view']): ProcessedPhoto => ({ view, type: 'image/jpeg', full: new Uint8Array([1, 2, 3]).buffer, thumb: new Uint8Array([4]).buffer, width: 3, height: 4 });

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-11T12:00:00'));
  await db.delete();
  await db.open();
  await initDatabase();
});

describe('progress folder', () => {
  it('saves photos separately, weight goes into the weight history', async () => {
    const id = await saveEntry({ date: '2026-12-11', note: ' Erster Tag ', mood: 4, weightKg: 82.4, isStart: true, photos: [photo('front'), photo('side')] });
    const e = (await db.progressEntries.get(id))!;
    expect(e).toMatchObject({ note: 'Erster Tag', mood: 4, isStart: true });
    expect(e.photoIds).toHaveLength(2);
    const p = (await db.progressPhotos.get(e.photoIds[0]))!;
    expect(new Uint8Array(p.full)).toEqual(new Uint8Array([1, 2, 3]));
    expect(await db.healthMetrics.get('manual:weight_kg:2026-12-11')).toMatchObject({ value: 82.4 });
  });

  it('only one start form; can be moved and removed', async () => {
    const a = await saveEntry({ date: '2026-11-01', note: '', mood: null, weightKg: null, isStart: true, photos: [photo('front')] });
    const b = await saveEntry({ date: '2026-12-01', note: '', mood: null, weightKg: null, isStart: true, photos: [photo('front')] });
    expect((await db.progressEntries.get(a))!.isStart).toBe(false);
    expect((await db.progressEntries.get(b))!.isStart).toBe(true);
    await setStartEntry(a);
    expect((await db.progressEntries.filter((e) => e.isStart).toArray()).map((e) => e.id)).toEqual([a]);
    await setStartEntry(null);
    expect(await db.progressEntries.filter((e) => e.isStart).count()).toBe(0);
  });

  it('delete removes the photos too; validation', async () => {
    const id = await saveEntry({ date: '2026-12-11', note: 'x', mood: null, weightKg: null, isStart: false, photos: [photo('front')] });
    await deleteEntry(id);
    expect(await db.progressPhotos.count()).toBe(0);
    expect(validateEntry({ date: '2026-12-11', note: ' ', mood: null, weightKg: null, isStart: false, photos: [] })).toMatch(/Foto, eine Notiz/);
    await expect(saveEntry({ date: '2026-12-11', note: '', mood: null, weightKg: 5, isStart: false, photos: [] })).rejects.toThrow(/unplausibel/);
  });

  it('reminder: due after the chosen interval', () => {
    expect(daysUntilDue(null, 14, '2026-12-11')).toBe(0);
    expect(daysUntilDue('2026-12-01', 14, '2026-12-11')).toBe(4);
    expect(daysUntilDue('2026-11-20', 14, '2026-12-11')).toBe(-7);
    expect(daysUntilDue('2026-12-01', 0, '2026-12-11')).toBeNull();
  });

  it('backup contains notes, sleep and programme – not the photos', async () => {
    await saveEntry({ date: '2026-12-11', note: 'Notiz', mood: null, weightKg: null, isStart: false, photos: [photo('front')] });
    await saveSleep('2026-12-11', { totalMin: 450, inBedMin: 480, awakeMin: 30, remMin: 100, coreMin: 260, deepMin: 90, bedtime: '23:00', waketime: '07:00' }, 'screenshot');
    const data = JSON.parse(await exportJSON());
    expect(data.progressEntries[0]).toMatchObject({ note: 'Notiz', photoIds: [] });
    expect(data.progressPhotos).toBeUndefined();
    expect(data.sleepEntries).toHaveLength(1);
  });
});

describe('sleep entries', () => {
  it('one entry per night (same date replaces), score stored, validation', async () => {
    const v = { totalMin: 420, inBedMin: 450, awakeMin: 30, remMin: 90, coreMin: 250, deepMin: 80, bedtime: '23:30', waketime: '07:00' };
    await saveSleep('2026-12-10', v, 'screenshot');
    await saveSleep('2026-12-10', { ...v, totalMin: 440, inBedMin: 470 }, 'manual');
    const all = await db.sleepEntries.toArray();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ totalMin: 440, source: 'manual' });
    expect(all[0].score).toBeGreaterThan(70);
    expect(validateSleep({ ...v, inBedMin: 300 })).toMatch(/kürzer/);
    expect(validateSleep({ ...v, totalMin: 10 })).toMatch(/Schlafdauer/);
  });
});
