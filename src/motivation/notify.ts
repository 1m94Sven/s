/**
 * Daily motivational push message.
 * - In the iOS/Android app: real local notifications, scheduled for the next 14 days at the chosen time
 *   (re-planned on every app start, so it keeps rolling).
 * - In the browser: browsers cannot schedule messages while the app is closed. When the app is opened
 *   after the chosen time, a system notification is shown once per day (if allowed); the home screen
 *   always shows the line of the day.
 */
import { Capacitor } from '@capacitor/core';
import { db } from '@/db/db';
import type { ProgramResult } from '@/coach/types';
import { dayIndexOf, quoteFor } from './quotes';

export interface MotivationSettings {
  enabled: boolean;
  /** minutes after midnight */
  time: number;
}

const KEY = 'heben-motivation';
const SHOWN_KEY = 'heben-motivation-shown';
const ID_BASE = 7000;
const DAYS_AHEAD = 14;
export const DEFAULT_MOTIVATION: MotivationSettings = { enabled: false, time: 8 * 60 };

export function getMotivation(): MotivationSettings {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (v && typeof v.enabled === 'boolean' && typeof v.time === 'number') return v;
  } catch {
    /* ignore */
  }
  return DEFAULT_MOTIVATION;
}

function store(m: MotivationSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    /* ignore */
  }
}

const isNative = () => Capacitor.isNativePlatform();

export type PushPermission = 'granted' | 'denied' | 'prompt' | 'unsupported';

export async function permission(): Promise<PushPermission> {
  if (isNative()) {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const p = await LocalNotifications.checkPermissions();
    return p.display === 'granted' ? 'granted' : p.display === 'denied' ? 'denied' : 'prompt';
  }
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission === 'default' ? 'prompt' : Notification.permission;
}

async function request(): Promise<PushPermission> {
  if (isNative()) {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const p = await LocalNotifications.requestPermissions();
    return p.display === 'granted' ? 'granted' : 'denied';
  }
  if (!('Notification' in window)) return 'unsupported';
  const r = await Notification.requestPermission();
  return r === 'default' ? 'prompt' : r;
}

/** name + programme for personal lines */
async function context(): Promise<{ name: string; plans: Map<number, string> | null }> {
  const s = await db.settings.get('settings');
  const p = await db.programs.get('current');
  const plans = p ? new Map((p.result as ProgramResult).days.map((d) => [d.weekday, d.name])) : null;
  return { name: s?.userName ?? '', plans };
}

const planOn = (plans: Map<number, string> | null, d: Date) => {
  if (!plans) return null;
  const name = plans.get((d.getDay() + 6) % 7);
  return name ? { kind: 'train' as const, name } : { kind: 'rest' as const };
};

/** The line for a given day (same text in the app and in the push message). */
export async function lineFor(d = new Date()): Promise<string> {
  const c = await context();
  return quoteFor(dayIndexOf(d), { name: c.name, plan: planOn(c.plans, d) });
}

/** Turn on/off or change the time. Returns the permission state after asking. */
export async function setMotivation(m: MotivationSettings): Promise<PushPermission> {
  let perm: PushPermission = await permission();
  if (m.enabled && perm === 'prompt') perm = await request();
  store(m);
  await syncMotivation();
  return perm;
}

/** Plans the upcoming messages (native) – call on every app start and after changes. */
export async function syncMotivation(): Promise<void> {
  const m = getMotivation();
  if (!isNative()) return;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const ids = Array.from({ length: DAYS_AHEAD }, (_, i) => ({ id: ID_BASE + i }));
  await LocalNotifications.cancel({ notifications: ids }).catch(() => {});
  if (!m.enabled || (await permission()) !== 'granted') return;
  const c = await context();
  const now = new Date();
  const notifications = [];
  for (let i = 0; i < DAYS_AHEAD + 1 && notifications.length < DAYS_AHEAD; i++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, Math.floor(m.time / 60), m.time % 60);
    if (at.getTime() <= now.getTime() + 30_000) continue;
    notifications.push({
      id: ID_BASE + notifications.length,
      title: 'heben',
      body: quoteFor(dayIndexOf(at), { name: c.name, plan: planOn(c.plans, at) }),
      schedule: { at, allowWhileIdle: true },
    });
  }
  await LocalNotifications.schedule({ notifications });
}

/** Browser: show today's message once, if the time has passed and notifications are allowed. */
export async function maybeShowWebMotivation(now = new Date()): Promise<boolean> {
  const m = getMotivation();
  if (isNative() || !m.enabled || !('Notification' in window) || Notification.permission !== 'granted') return false;
  if (now.getHours() * 60 + now.getMinutes() < m.time) return false;
  const today = String(dayIndexOf(now));
  try {
    if (localStorage.getItem(SHOWN_KEY) === today) return false;
    localStorage.setItem(SHOWN_KEY, today);
  } catch {
    return false;
  }
  await showNow(await lineFor(now));
  return true;
}

/** Test message / immediate message. */
export async function showNow(body?: string): Promise<boolean> {
  const text = body ?? (await lineFor());
  if (isNative()) {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    if ((await permission()) !== 'granted' && (await request()) !== 'granted') return false;
    await LocalNotifications.schedule({ notifications: [{ id: ID_BASE + 99, title: 'heben', body: text, schedule: { at: new Date(Date.now() + 1500) } }] });
    return true;
  }
  if (!('Notification' in window)) return false;
  if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const icon = `${import.meta.env.BASE_URL}pwa-192.png`;
    if (reg) await reg.showNotification('heben', { body: text, icon, badge: icon, tag: 'heben-motivation' });
    else new Notification('heben', { body: text, icon });
    return true;
  } catch {
    return false;
  }
}
