/**
 * Own step counter: the phone's hardware step sensor (Android TYPE_STEP_COUNTER).
 * Works without Health Connect / Google Fit. The sensor counts in hardware all day, even while heben is closed;
 * it reports one running total since the last reboot. heben reads that total whenever it is open
 * (start, back to the foreground, every minute) and spreads the difference over the hours in between.
 * Everything stays on the device.
 *
 * iPhone: steps come from Apple Health (native bridge). Browser: no step sensor access.
 */
import { registerPlugin } from '@capacitor/core';
import { db } from '@/db/db';
import type { HealthHourly, HealthMetric } from '@/db/types';
import { dayKey } from '@/lib/day';
import { getSource, updateSource } from './repo';

export interface StepSensorPlugin {
  available(): Promise<{ available: boolean }>;
  requestActivity(): Promise<{ granted: boolean }>;
  /** steps: running total since boot (null = the sensor sent nothing within a few seconds) */
  read(): Promise<{ steps: number | null; at: number; bootAt: number }>;
}

let plugin: StepSensorPlugin | null = null;
const getPlugin = () => (plugin ??= registerPlugin<StepSensorPlugin>('StepSensor'));
/** tests inject a fake */
export const setStepPlugin = (p: StepSensorPlugin | null) => void (plugin = p);

type Cap = { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } };
export const isAndroidApp = () => {
  const c = (globalThis as unknown as Cap).Capacitor;
  return !!c?.isNativePlatform?.() && c.getPlatform?.() === 'android';
};

export interface StepSnapshot {
  /** running total since boot */
  total: number;
  at: number;
  bootAt: number;
}

/** two readings belong to the same boot if their boot times are within a minute (clock drift) */
const sameBoot = (a: StepSnapshot, b: StepSnapshot) => Math.abs(a.bootAt - b.bootAt) < 60_000 && b.total >= a.total;
/** a human cannot do more than ~ 250 steps/min; anything above is a sensor glitch */
const MAX_PER_MIN = 250;

/**
 * Steps between two readings, spread evenly over the time in between, per local hour.
 * After a reboot the counter starts at 0: the new total counts from the boot time.
 */
export function distributeSteps(prev: StepSnapshot, cur: StepSnapshot): { date: string; hour: number; steps: number }[] {
  const same = sameBoot(prev, cur);
  const delta = same ? cur.total - prev.total : cur.total;
  const start = same ? prev.at : Math.max(prev.at, cur.bootAt);
  const end = cur.at;
  if (delta <= 0 || end <= start) return [];
  if (delta > ((end - start) / 60_000) * MAX_PER_MIN + 500) return [];
  const parts: { date: string; hour: number; ms: number }[] = [];
  for (let t = start; t < end; ) {
    const d = new Date(t);
    const next = Math.min(end, new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1).getTime());
    parts.push({ date: dayKey(t), hour: d.getHours(), ms: next - t });
    t = next;
  }
  const total = end - start;
  // integer split that adds up exactly to delta
  let given = 0;
  let acc = 0;
  return parts
    .map((p) => {
      acc += p.ms;
      const upTo = Math.round((delta * acc) / total);
      const steps = upTo - given;
      given = upTo;
      return { date: p.date, hour: p.hour, steps };
    })
    .filter((p) => p.steps > 0);
}

/** Step length from body height (≈ 0.415 × height), fallback 0.75 m. */
export const strideM = (heightCm: number | null | undefined) => (heightCm && heightCm > 100 ? (heightCm * 0.415) / 100 : 0.75);

/** Adds the steps of one reading to the daily totals and the hourly chart (source 'phone'). */
export async function applyReading(cur: StepSnapshot): Promise<number> {
  return db.transaction('rw', [db.healthSources, db.healthMetrics, db.healthHourly, db.profile], async () => {
    const src = await getSource('phone');
    if (!src.connected) return 0;
    const prev = src.stepSensor ?? null;
    const parts = prev ? distributeSteps(prev, cur) : [];
    const profile = await db.profile.get('profile');
    const stride = strideM(profile?.heightCm);
    const now = Date.now();
    const byDay = new Map<string, { steps: number; hours: number[] }>();
    for (const p of parts) {
      const d = byDay.get(p.date) ?? { steps: 0, hours: Array(24).fill(0) };
      d.steps += p.steps;
      d.hours[p.hour] += p.steps;
      byDay.set(p.date, d);
    }
    for (const [date, d] of byDay) {
      const stepsId = `phone:steps:${date}`;
      const old = (await db.healthMetrics.get(stepsId))?.value ?? 0;
      const steps = old + d.steps;
      const rows: HealthMetric[] = [
        { id: stepsId, source: 'phone', metric: 'steps', date, value: steps, kind: 'measured', origin: 'Schrittsensor des Handys', importedAt: now },
        { id: `phone:distance_m:${date}`, source: 'phone', metric: 'distance_m', date, value: Math.round(steps * stride), kind: 'estimated', origin: 'aus Schritten × Schrittlänge', importedAt: now },
      ];
      await db.healthMetrics.bulkPut(rows);
      const hourlyId = `phone:${date}`;
      const oldH: HealthHourly | undefined = await db.healthHourly.get(hourlyId);
      const hours = d.hours.map((x, i) => x + (oldH?.steps[i] ?? 0));
      await db.healthHourly.put({ id: hourlyId, source: 'phone', date, steps: hours, importedAt: now });
    }
    const added = parts.reduce((s, p) => s + p.steps, 0);
    const today = (await db.healthMetrics.get(`phone:steps:${dayKey(cur.at)}`))?.value ?? 0;
    await updateSource('phone', {
      stepSensor: cur,
      lastSyncAt: now,
      lastStatus: 'ok',
      lastError: null,
      lastSummary: prev ? `Heute ${today.toLocaleString('de-DE')} Schritte gezählt` : 'Zählt ab jetzt mit',
    });
    return added;
  });
}

/** Turns the step counter on: asks for the "physical activity" permission and stores the first reading. */
export async function enableStepSensor(): Promise<void> {
  const p = getPlugin();
  const { available } = await p.available();
  if (!available) throw new Error('Dieses Handy hat keinen Schrittsensor. Nutze stattdessen Health Connect.');
  const { granted } = await p.requestActivity();
  if (!granted) throw new Error('Ohne die Berechtigung „Körperliche Aktivität“ kann heben keine Schritte zählen. Du kannst sie in den App-Einstellungen erlauben.');
  const r = await p.read();
  await updateSource('phone', {
    connected: true,
    consentAt: Date.now(),
    categories: { activity: true, body: false },
    stepSensor: r.steps != null ? { total: r.steps, at: r.at, bootAt: r.bootAt } : undefined,
    lastSyncAt: Date.now(),
    lastStatus: 'ok',
    lastError: null,
    lastSummary: 'Zählt ab jetzt mit',
  });
}

export async function disableStepSensor(): Promise<void> {
  await updateSource('phone', { connected: false, consentAt: null, categories: { activity: false, body: false }, stepSensor: undefined, lastStatus: 'idle', lastSummary: null });
}

let busy = false;
/** Reads the sensor if the counter is on. Silent – errors are stored on the source. */
export async function sampleSteps(): Promise<number> {
  if (busy || !isAndroidApp()) return 0;
  busy = true;
  try {
    const src = await getSource('phone');
    if (!src.connected) return 0;
    const r = await getPlugin().read();
    if (r.steps == null) return 0;
    return await applyReading({ total: r.steps, at: r.at, bootAt: r.bootAt });
  } catch (e) {
    await updateSource('phone', { lastStatus: 'error', lastError: (e as Error).message });
    return 0;
  } finally {
    busy = false;
  }
}

/** for tests: same as sampleSteps but without the platform check */
export async function sampleStepsForTest(): Promise<number> {
  const r = await getPlugin().read();
  return r.steps == null ? 0 : applyReading({ total: r.steps, at: r.at, bootAt: r.bootAt });
}

