/**
 * Medication reminders.
 * - iOS/Android app: real local notifications for the next days, planned again on every start and after every change.
 *   They come while the app is closed, with "Genommen" and "Später" right on the message, and once more after 15 minutes.
 * - Browser: cannot wake a closed page. While heben is open the watcher shows a banner with a sound (MedWatcher.tsx).
 * Nothing leaves the device.
 */
import { Capacitor } from '@capacitor/core';
import { db } from '@/db/db';
import type { Med, MedLog } from '@/db/types';
import { addDays, dayKey } from '@/lib/day';
import { dosesOn, slots, upcoming, type Slot } from './model';
import { setDose } from './repo';

const ID_BASE = 8000;
/** iOS keeps at most 64 planned messages for the whole app */
const MAX_SLOTS = 20;
const IDS = MAX_SLOTS * 2 + 10;
const SNOOZE_ID = ID_BASE + IDS - 1;
export const SNOOZE_MIN = 10;
const FOLLOW_UP_MIN = 15;

export const isNative = () => Capacitor.isNativePlatform();

export function reminderText(s: Slot, hidden: boolean): string {
  if (hidden) return 'Zeit für deine Einnahme.';
  return s.doses.map((d) => (d.med.dose ? `${d.med.name} (${d.med.dose})` : d.med.name)).join(', ');
}

export interface Planned {
  id: number;
  title: string;
  body: string;
  at: Date;
  keys: string[];
}

/** What to plan (pure, tested): one message for each time, plus a second one if it stays open. */
export function planReminders(meds: Med[], logs: MedLog[], hidden: boolean, now = Date.now()): Planned[] {
  const list = meds.filter((m) => m.remind);
  const next = slots(upcoming(list, logs, 14, now)).slice(0, MAX_SLOTS);
  // still open and the second message has not come yet
  const today = dayKey(now);
  const open = slots([...dosesOn(list, logs, addDays(today, -1), now), ...dosesOn(list, logs, today, now)].filter((d) => d.status === 'due'));
  const out: Planned[] = [];
  const add = (s: Slot, at: number, second: boolean) => {
    if (at <= now || out.length >= IDS - 1) return;
    out.push({ id: ID_BASE + out.length, title: second ? 'Schon genommen?' : 'Medikament', body: reminderText(s, hidden), at: new Date(at), keys: s.doses.map((d) => d.id) });
  };
  for (const s of open) add(s, s.at + FOLLOW_UP_MIN * 60_000, true);
  for (const s of next) {
    add(s, s.at, false);
    add(s, s.at + FOLLOW_UP_MIN * 60_000, true);
  }
  // after two weeks without opening the app nothing is planned any more – say so in time
  if (next.length === MAX_SLOTS && out.length) out[out.length - 1].body += ' – öffne heben, damit die Erinnerungen weiterlaufen.';
  return out;
}

async function plugin() {
  return (await import('@capacitor/local-notifications')).LocalNotifications;
}

let running: Promise<void> | null = null;
let again = false;

/** Plans all reminders afresh. Calls that come in meanwhile are combined into one more run. */
export function syncMedReminders(): Promise<void> {
  if (!isNative()) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await sync();
    } while (again);
  })().finally(() => (running = null));
  return running;
}

async function sync() {
  const N = await plugin();
  const meds = await db.meds.toArray();
  const logs = await db.medLogs.where('date').aboveOrEqual(addDays(dayKey(), -1)).toArray();
  const s = await db.settings.get('settings');
  await N.cancel({ notifications: Array.from({ length: IDS - 1 }, (_, i) => ({ id: ID_BASE + i })) }).catch(() => {});
  const plan = planReminders(meds, logs, !!s?.medPrivate);
  if (!plan.length || (await N.checkPermissions()).display !== 'granted') return;
  await N.createChannel({
    id: 'meds',
    name: 'Medikamente',
    description: 'Erinnerungen an deine Einnahmen',
    importance: 5,
    visibility: s?.medPrivate ? 0 : 1,
    vibration: true,
  }).catch(() => {});
  await N.schedule({
    notifications: plan.map((p) => ({
      id: p.id,
      title: p.title,
      body: p.body,
      channelId: 'meds',
      actionTypeId: 'med',
      extra: { med: true, keys: p.keys },
      schedule: { at: p.at, allowWhileIdle: true },
    })),
  });
}

export async function snoozeNative(keys: string[], body: string): Promise<void> {
  if (!isNative()) return;
  const N = await plugin();
  await N.schedule({
    notifications: [
      {
        id: SNOOZE_ID,
        title: 'Medikament',
        body,
        channelId: 'meds',
        actionTypeId: 'med',
        extra: { med: true, keys },
        schedule: { at: new Date(Date.now() + SNOOZE_MIN * 60_000), allowWhileIdle: true },
      },
    ],
  });
}

/** Buttons on the message itself. Returns a function that removes the listener. */
export async function listenForActions(open: () => void): Promise<() => void> {
  if (!isNative()) return () => {};
  const N = await plugin();
  await N.registerActionTypes({
    types: [
      {
        id: 'med',
        actions: [
          { id: 'taken', title: 'Genommen' },
          { id: 'later', title: `In ${SNOOZE_MIN} Min.` },
        ],
      },
    ],
  }).catch(() => {});
  const h = await N.addListener('localNotificationActionPerformed', (e) => {
    const x = e.notification.extra as { med?: boolean; keys?: string[] } | undefined;
    if (!x?.med) return;
    if (e.actionId === 'taken') void takeKeys(x.keys ?? []);
    else if (e.actionId === 'later') void snoozeNative(x.keys ?? [], e.notification.body);
    else open();
  });
  return () => void h.remove();
}

export async function takeKeys(keys: string[]): Promise<void> {
  for (const k of keys) {
    const [medId, date, ...time] = k.split(':');
    await setDose(medId, date, time.join(':'), 'taken');
  }
}

export type Permission = 'granted' | 'denied' | 'prompt' | 'unsupported';

export async function reminderPermission(ask = false): Promise<Permission> {
  if (isNative()) {
    const N = await plugin();
    const p = ask ? await N.requestPermissions() : await N.checkPermissions();
    if (p.display === 'granted') {
      if (ask) await syncMedReminders();
      return 'granted';
    }
    return p.display === 'denied' ? 'denied' : 'prompt';
  }
  if (!('Notification' in window)) return 'unsupported';
  const p = ask && Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
  return p === 'default' ? 'prompt' : p;
}

/** Android 12+: without this setting the system may deliver messages some minutes late. */
export async function exactAlarms(change = false): Promise<boolean> {
  if (Capacitor.getPlatform() !== 'android') return true;
  const N = await plugin();
  const r = await (change ? N.changeExactNotificationSetting() : N.checkExactNotificationSetting()).catch(() => null);
  return !r || r.exact_alarm === 'granted';
}
