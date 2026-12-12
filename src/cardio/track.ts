import type { CardioKind } from '@/db/types';

/**
 * GPS tracks – pure maths (no DB, no sensors): cleaning, distance, moving time, elevation and
 * a guess of the activity from the speed. Everything stays on the device.
 */

/** [latitude, longitude, time (ms), altitude (m) | null, accuracy (m)] */
export type TrackPoint = [number, number, number, number | null, number];

/** Points worse than this are dropped (indoor / first fix). */
export const MAX_ACCURACY_M = 35;
/** Below this speed you are standing (pauses do not count as moving time). */
export const MOVING_MS = 0.6;

const R = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in metres. */
export function haversine(a: [number, number], b: [number, number]): number {
  const dLat = rad(b[0] - a[0]);
  const dLon = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Drops inaccurate points, duplicates and GPS jumps that would need > 30 m/s (108 km/h). */
export function cleanTrack(points: TrackPoint[]): TrackPoint[] {
  const out: TrackPoint[] = [];
  for (const p of points) {
    if (!(p[4] <= MAX_ACCURACY_M) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
    const last = out[out.length - 1];
    if (last) {
      if (p[2] <= last[2]) continue;
      const d = haversine([last[0], last[1]], [p[0], p[1]]);
      if (d / ((p[2] - last[2]) / 1000) > 30) continue;
    }
    out.push(p);
  }
  return out;
}

export interface TrackStats {
  distanceM: number;
  /** from the first to the last point */
  totalSec: number;
  /** time spent faster than walking-still */
  movingSec: number;
  /** average speed while moving, m/s */
  avgMs: number;
  /** fastest sustained speed (over ~30 s), m/s */
  maxMs: number;
  /** metres climbed (smoothed, ignores < 3 m noise) */
  ascentM: number | null;
  points: number;
}

export function trackStats(raw: TrackPoint[]): TrackStats {
  const pts = cleanTrack(raw);
  let distanceM = 0;
  let movingSec = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = haversine([pts[i - 1][0], pts[i - 1][1]], [pts[i][0], pts[i][1]]);
    const dt = (pts[i][2] - pts[i - 1][2]) / 1000;
    distanceM += d;
    if (dt > 0 && d / dt >= MOVING_MS) movingSec += dt;
  }
  // fastest ~30 s window
  let maxMs = 0;
  for (let i = 0, j = 0, d = 0; i < pts.length; i++) {
    if (i > 0) d += haversine([pts[i - 1][0], pts[i - 1][1]], [pts[i][0], pts[i][1]]);
    while (j < i && pts[i][2] - pts[j][2] > 30_000) {
      d -= haversine([pts[j][0], pts[j][1]], [pts[j + 1][0], pts[j + 1][1]]);
      j++;
    }
    const dt = (pts[i][2] - pts[j][2]) / 1000;
    if (dt >= 20) maxMs = Math.max(maxMs, d / dt);
  }
  // ascent with a 3 m hysteresis against altitude noise
  const alts = pts.map((p) => p[3]).filter((a): a is number => a != null);
  let ascentM: number | null = null;
  if (alts.length >= 2) {
    ascentM = 0;
    let ref = alts[0];
    for (const a of alts) {
      if (a - ref >= 3) {
        ascentM += a - ref;
        ref = a;
      } else if (ref - a >= 3) ref = a;
    }
    ascentM = Math.round(ascentM);
  }
  const totalSec = pts.length > 1 ? (pts[pts.length - 1][2] - pts[0][2]) / 1000 : 0;
  return { distanceM, totalSec, movingSec, avgMs: movingSec > 0 ? distanceM / movingSec : 0, maxMs, ascentM, points: pts.length };
}

/**
 * Guess the activity from the moving speed (and climb): walking/hiking up to ~7 km/h,
 * running up to ~15 km/h, cycling above. A walk becomes a hike from 8 km or 150 m climbed.
 */
export function guessKind(s: Pick<TrackStats, 'avgMs' | 'maxMs' | 'distanceM' | 'ascentM'>): { kind: CardioKind; why: string } {
  const kmh = s.avgMs * 3.6;
  const f = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
  if (kmh >= 15 || s.maxMs * 3.6 >= 28) return { kind: 'bike', why: `Ø ${f(kmh)} km/h – so schnell ist man meist auf dem Rad` };
  if (kmh >= 7) return { kind: 'run', why: `Ø ${f(kmh)} km/h – typisches Lauftempo` };
  if (s.distanceM >= 8000 || (s.ascentM ?? 0) >= 150) return { kind: 'hike', why: `Ø ${f(kmh)} km/h, ${f(s.distanceM / 1000)} km${s.ascentM ? `, ${s.ascentM} Hm` : ''} – das ist eine Wanderung` };
  return { kind: 'walk', why: `Ø ${f(kmh)} km/h – Gehtempo` };
}

/** Bounding box + start, for the route drawing and a "show on the map" link. */
export function trackBounds(raw: TrackPoint[]) {
  const pts = cleanTrack(raw);
  if (!pts.length) return null;
  let minLat = Infinity,
    maxLat = -Infinity,
    minLon = Infinity,
    maxLon = -Infinity;
  for (const p of pts) {
    minLat = Math.min(minLat, p[0]);
    maxLat = Math.max(maxLat, p[0]);
    minLon = Math.min(minLon, p[1]);
    maxLon = Math.max(maxLon, p[1]);
  }
  return { minLat, maxLat, minLon, maxLon, start: pts[0], end: pts[pts.length - 1] };
}

/** SVG path of the route in a w×h box (equirectangular, aspect kept, padding). */
export function routePath(raw: TrackPoint[], w: number, h: number, pad = 10): { d: string; start: [number, number]; end: [number, number] } | null {
  const pts = cleanTrack(raw);
  const b = trackBounds(pts);
  if (!b || pts.length < 2) return null;
  const k = Math.cos(rad((b.minLat + b.maxLat) / 2));
  const spanX = Math.max(1e-9, (b.maxLon - b.minLon) * k);
  const spanY = Math.max(1e-9, b.maxLat - b.minLat);
  const s = Math.min((w - 2 * pad) / spanX, (h - 2 * pad) / spanY);
  const ox = (w - spanX * s) / 2;
  const oy = (h - spanY * s) / 2;
  const xy = (p: TrackPoint): [number, number] => [ox + (p[1] - b.minLon) * k * s, h - (oy + (p[0] - b.minLat) * s)];
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${xy(p)[0].toFixed(1)} ${xy(p)[1].toFixed(1)}`).join(' ');
  return { d, start: xy(pts[0]), end: xy(pts[pts.length - 1]) };
}

/** Only on the user's tap: opens OpenStreetMap at the start point (nothing is sent before that). */
export const mapLink = (lat: number, lon: number) => `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lon.toFixed(5)}#map=14/${lat.toFixed(5)}/${lon.toFixed(5)}`;

/** Reduce a long track for storage: keep a point at least every `minM` metres or `maxSec` seconds. */
export function thinTrack(raw: TrackPoint[], minM = 8, maxSec = 30): TrackPoint[] {
  const pts = cleanTrack(raw);
  const out: TrackPoint[] = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (!last || haversine([last[0], last[1]], [p[0], p[1]]) >= minM || p[2] - last[2] >= maxSec * 1000) out.push(p);
  }
  if (pts.length && out[out.length - 1] !== pts[pts.length - 1]) out.push(pts[pts.length - 1]);
  return out;
}
