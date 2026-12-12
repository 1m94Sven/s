import { registerPlugin } from '@capacitor/core';
import type { BackgroundGeolocationPlugin, Location } from '@capacitor-community/background-geolocation';
import { db } from '@/db/db';
import type { CardioKind, CardioSession, TrackRecord } from '@/db/types';
import { dayKey } from '@/lib/day';
import { addCardio } from './repo';
import { guessKind, thinTrack, trackStats, type TrackPoint } from './track';

/**
 * GPS recording. In the app it runs as an Android foreground service / iOS background location, so it keeps
 * recording with the screen off; in the browser only while the page is open. The live route is written to
 * IndexedDB point by point (survives the app being closed). Nothing leaves the device.
 */

const BG = registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation');
const isNative = () => !!(globalThis as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();

export type RecorderStatus = { state: 'idle' } | { state: 'waiting' } | { state: 'ok'; accuracy: number } | { state: 'error'; message: string };

let stopWatch: (() => Promise<void>) | null = null;
let status: RecorderStatus = { state: 'idle' };
const listeners = new Set<(s: RecorderStatus) => void>();
const setStatus = (s: RecorderStatus) => {
  status = s;
  listeners.forEach((l) => l(s));
};
export const getStatus = () => status;
export function onStatus(l: (s: RecorderStatus) => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

let queue: Promise<unknown> = Promise.resolve();
/** Appends one point to the live track (serialised so fast updates never overwrite each other). */
export function addPoint(p: TrackPoint) {
  queue = queue.then(() =>
    db.transaction('rw', db.tracks, async () => {
      const live = await db.tracks.get('live');
      if (!live || live.pausedAt) return;
      await db.tracks.put({ ...live, points: [...live.points, p], updatedAt: Date.now() });
    }),
  );
  return queue;
}

const fromLocation = (l: Location): TrackPoint => [l.latitude, l.longitude, l.time ?? Date.now(), l.altitude ?? null, l.accuracy ?? 999];

const MESSAGES: Record<string, string> = {
  NOT_AUTHORIZED: 'Kein Zugriff auf den Standort. Bitte in den Einstellungen erlauben.',
};

async function watch() {
  if (stopWatch) return;
  setStatus({ state: 'waiting' });
  const onPoint = (p: TrackPoint) => {
    setStatus({ state: 'ok', accuracy: Math.round(p[4]) });
    void addPoint(p);
  };
  if (isNative()) {
    const id = await BG.addWatcher(
      {
        backgroundTitle: 'heben zeichnet deine Strecke auf',
        backgroundMessage: 'Die Route bleibt nur auf deinem Gerät. Tippe, um zur App zu wechseln.',
        requestPermissions: true,
        stale: false,
        distanceFilter: 5,
      },
      (loc, err) => {
        if (err) return setStatus({ state: 'error', message: MESSAGES[err.code ?? ''] ?? err.message });
        if (loc) onPoint(fromLocation(loc));
      },
    );
    stopWatch = () => BG.removeWatcher({ id });
    return;
  }
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    setStatus({ state: 'error', message: 'Dieses Gerät oder dieser Browser bietet keinen Standort an.' });
    return;
  }
  const id = navigator.geolocation.watchPosition(
    (pos) => onPoint([pos.coords.latitude, pos.coords.longitude, pos.timestamp || Date.now(), pos.coords.altitude ?? null, pos.coords.accuracy ?? 999]),
    (e) =>
      setStatus({
        state: 'error',
        message: e.code === 1 ? 'Kein Zugriff auf den Standort. Bitte im Browser erlauben.' : 'Kein GPS-Signal – geh am besten ins Freie.',
      }),
    { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 },
  );
  stopWatch = async () => navigator.geolocation.clearWatch(id);
}

async function unwatch() {
  const s = stopWatch;
  stopWatch = null;
  setStatus({ state: 'idle' });
  if (s) await s().catch(() => {});
}

export async function startRecording(kind: CardioKind | 'auto' = 'auto'): Promise<void> {
  const live = await db.tracks.get('live');
  if (!live) {
    const rec: TrackRecord = { id: 'live', points: [], startedAt: Date.now(), kind, pausedAt: null, pausedMs: 0, updatedAt: Date.now() };
    await db.tracks.put(rec);
  }
  await watch();
}

/** After the app was closed during a recording: pick it up again. */
export async function resumeIfRecording(): Promise<void> {
  const live = await db.tracks.get('live');
  if (live && !live.pausedAt) await watch();
}

export async function pauseRecording(): Promise<void> {
  await queue;
  const live = await db.tracks.get('live');
  if (!live || live.pausedAt) return;
  await db.tracks.put({ ...live, pausedAt: Date.now(), updatedAt: Date.now() });
  await unwatch();
}

export async function continueRecording(): Promise<void> {
  const live = await db.tracks.get('live');
  if (!live?.pausedAt) return;
  await db.tracks.put({ ...live, pausedMs: live.pausedMs + (Date.now() - live.pausedAt), pausedAt: null, updatedAt: Date.now() });
  await watch();
}

/** Elapsed recording time without pauses. */
export const elapsedMs = (t: Pick<TrackRecord, 'startedAt' | 'pausedAt' | 'pausedMs'>, now = Date.now()) => Math.max(0, (t.pausedAt ?? now) - t.startedAt - t.pausedMs);

export interface RecordingSummary {
  stats: ReturnType<typeof trackStats>;
  guess: ReturnType<typeof guessKind>;
  minutes: number;
  points: TrackPoint[];
  startedAt: number;
}

export function summarize(live: TrackRecord, now = Date.now()): RecordingSummary {
  const points = live.points as TrackPoint[];
  const stats = trackStats(points);
  return { stats, guess: guessKind(stats), minutes: Math.max(1, Math.round(elapsedMs(live, now) / 60_000)), points, startedAt: live.startedAt };
}

/** Stop and save as a cardio session with its route. `kind` overrides the automatic guess. */
export async function finishRecording(o: { kind?: CardioKind; weightKg: number | null }): Promise<CardioSession | null> {
  await queue;
  await unwatch();
  const live = await db.tracks.get('live');
  if (!live) return null;
  const sum = summarize(live);
  const kind = o.kind ?? (live.kind !== 'auto' ? live.kind : sum.guess.kind);
  const thin = thinTrack(sum.points);
  const start = thin[0];
  const session = await addCardio({
    date: dayKey(live.startedAt),
    kind,
    minutes: sum.minutes,
    km: sum.stats.distanceM >= 50 ? sum.stats.distanceM / 1000 : null,
    weightKg: o.weightKg,
    gps: start
      ? { ascentM: sum.stats.ascentM, avgKmh: Math.round(sum.stats.avgMs * 36) / 10, maxKmh: Math.round(sum.stats.maxMs * 36) / 10, guessed: sum.guess.kind, startLat: start[0], startLon: start[1] }
      : null,
  });
  await db.transaction('rw', db.tracks, async () => {
    if (thin.length) await db.tracks.put({ ...live, id: session.id, points: thin, pausedAt: null, kind, updatedAt: Date.now() });
    await db.tracks.delete('live');
  });
  return session;
}

export async function discardRecording(): Promise<void> {
  await queue;
  await unwatch();
  await db.tracks.delete('live');
}
