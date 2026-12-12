import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db/db';
import { initDatabase } from '@/db/init';
import { applyReading, disableStepSensor, distributeSteps, enableStepSensor, sampleStepsForTest, setStepPlugin, strideM, type StepSensorPlugin } from '@/health/stepSensor';
import { mergeDaily, normalizePriority } from '@/health/merge';
import { getProfile, getSource, updateProfile, upsertMetrics } from '@/health/repo';

const at = (d: string, h: number, m = 0) => new Date(`${d}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`).getTime();
const BOOT = at('2026-12-01', 6);

describe('distributeSteps', () => {
  it('puts the steps of one hour into that hour', () => {
    const r = distributeSteps({ total: 1000, at: at('2026-12-10', 9, 0), bootAt: BOOT }, { total: 1600, at: at('2026-12-10', 9, 40), bootAt: BOOT });
    expect(r).toEqual([{ date: '2026-12-10', hour: 9, steps: 600 }]);
  });

  it('spreads over hours and across midnight, adding up exactly', () => {
    const r = distributeSteps({ total: 0, at: at('2026-12-10', 23, 0), bootAt: BOOT }, { total: 3001, at: at('2026-12-11', 2, 0), bootAt: BOOT });
    expect(r.map((x) => `${x.date}/${x.hour}`)).toEqual(['2026-12-10/23', '2026-12-11/0', '2026-12-11/1']);
    expect(r.reduce((s, x) => s + x.steps, 0)).toBe(3001);
  });

  it('after a reboot the new total counts from the boot time', () => {
    const newBoot = at('2026-12-10', 12);
    const r = distributeSteps({ total: 50_000, at: at('2026-12-10', 10), bootAt: BOOT }, { total: 800, at: at('2026-12-10', 12, 30), bootAt: newBoot });
    expect(r).toEqual([{ date: '2026-12-10', hour: 12, steps: 800 }]);
  });

  it('ignores no change and impossible jumps', () => {
    expect(distributeSteps({ total: 10, at: at('2026-12-10', 9), bootAt: BOOT }, { total: 10, at: at('2026-12-10', 10), bootAt: BOOT })).toEqual([]);
    expect(distributeSteps({ total: 10, at: at('2026-12-10', 9), bootAt: BOOT }, { total: 90_000, at: at('2026-12-10', 9, 5), bootAt: BOOT })).toEqual([]);
  });

  it('stride from height', () => {
    expect(strideM(180)).toBeCloseTo(0.747, 2);
    expect(strideM(null)).toBe(0.75);
  });
});

describe('source priority', () => {
  it('adds the phone sensor to old stored lists, before manual', () => {
    expect(normalizePriority(['google', 'bridge', 'apple', 'manual'])).toEqual(['google', 'bridge', 'apple', 'phone', 'manual']);
    expect(normalizePriority(['manual', 'apple'])).toEqual(['google', 'bridge', 'phone', 'manual', 'apple']);
    expect(normalizePriority(undefined)).toEqual(['google', 'bridge', 'apple', 'phone', 'manual']);
  });
});

describe('own step counter', () => {
  let reading: { steps: number | null; at: number; bootAt: number };
  let granted = true;
  const fake: StepSensorPlugin = {
    available: async () => ({ available: true }),
    requestActivity: async () => ({ granted }),
    read: async () => reading,
  };

  beforeEach(async () => {
    await db.delete();
    await db.open();
    await initDatabase();
    setStepPlugin(fake);
    granted = true;
  });

  it('counts from switching on, adds up readings, fills the hourly chart and estimates distance', async () => {
    await updateProfile({ heightCm: 180 });
    reading = { steps: 5000, at: at('2026-12-10', 8), bootAt: BOOT };
    await enableStepSensor();
    expect((await getSource('phone')).connected).toBe(true);
    expect(await db.healthMetrics.count()).toBe(0); // steps before switching on are not counted

    reading = { steps: 6200, at: at('2026-12-10', 8, 30), bootAt: BOOT };
    expect(await sampleStepsForTest()).toBe(1200);
    reading = { steps: 7000, at: at('2026-12-10', 9, 30), bootAt: BOOT };
    expect(await sampleStepsForTest()).toBe(800);

    const steps = await db.healthMetrics.get('phone:steps:2026-12-10');
    expect(steps?.value).toBe(2000);
    expect((await db.healthMetrics.get('phone:distance_m:2026-12-10'))?.value).toBe(Math.round(2000 * strideM(180)));
    const hourly = await db.healthHourly.get('phone:2026-12-10');
    expect(hourly?.steps[8]).toBe(1600);
    expect(hourly?.steps[9]).toBe(400);
    expect((await getSource('phone')).lastSummary).toContain('2.000');
  });

  it('Health Connect wins over the phone sensor (no double counting)', async () => {
    reading = { steps: 0, at: at('2026-12-10', 8), bootAt: BOOT };
    await enableStepSensor();
    await applyReading({ total: 3000, at: at('2026-12-10', 10), bootAt: BOOT });
    await upsertMetrics('bridge', [{ metric: 'steps', date: '2026-12-10', value: 3500 }]);
    const merged = mergeDaily(await db.healthMetrics.toArray(), (await getProfile()).sourcePriority);
    expect(merged.get('steps:2026-12-10')?.source).toBe('bridge');
    expect(merged.get('steps:2026-12-10')?.value).toBe(3500);
  });

  it('refused permission → clear message; switched off → no more counting', async () => {
    granted = false;
    reading = { steps: 0, at: at('2026-12-10', 8), bootAt: BOOT };
    await expect(enableStepSensor()).rejects.toThrow(/Körperliche Aktivität/);
    granted = true;
    await enableStepSensor();
    await disableStepSensor();
    expect(await applyReading({ total: 999, at: at('2026-12-10', 9), bootAt: BOOT })).toBe(0);
    expect(await db.healthMetrics.count()).toBe(0);
  });
});
