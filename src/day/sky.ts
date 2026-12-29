/**
 * Where sun and moon stand at a moment. Pure logic, no location needed: the times are calculated for the middle of
 * Germany (51° north) and the clock of the device, so they are right to within about half an hour.
 */
const DAY = 86_400_000;
const LAT = (51 * Math.PI) / 180;
const LON = 10;

export interface Sky {
  body: 'sun' | 'moon';
  /** way across the sky: 0 = just risen on the left, 1 = setting on the right */
  t: number;
  /** 0 = deep night … 1 = full daylight */
  light: number;
  /** 0 … 1: how warm the sky glows around sunrise and sunset */
  glow: number;
  /** 0 = new moon, 0.5 = full moon, just below 1 = last sliver */
  moon: number;
}

const midnight = (d: Date, add = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + add);

/** Sunrise and sunset of the local day of `d` in ms. */
export function sunTimes(d: Date): { rise: number; set: number } {
  const noon0 = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  const n = Math.round((midnight(d).getTime() - new Date(d.getFullYear(), 0, 1).getTime()) / DAY) + 1;
  const b = (2 * Math.PI * (n - 81)) / 364;
  const eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const decl = (-23.44 * Math.PI * Math.cos((2 * Math.PI * (n + 10)) / 365)) / 180;
  const alt = (-0.833 * Math.PI) / 180;
  const cos = (Math.sin(alt) - Math.sin(LAT) * Math.sin(decl)) / (Math.cos(LAT) * Math.cos(decl));
  const half = (Math.acos(Math.max(-1, Math.min(1, cos))) / Math.PI) * 12 * 3_600_000;
  // summer time shifts the clock by one hour; outside of Germany the sun still stands highest around noon
  const winter = Math.max(new Date(d.getFullYear(), 0, 1).getTimezoneOffset(), new Date(d.getFullYear(), 6, 1).getTimezoneOffset());
  const summer = winter - noon0.getTimezoneOffset();
  const noon = noon0.getTime() + ((15 - LON) * 4 - eot + summer) * 60_000;
  return { rise: noon - half, set: noon + half };
}

/** Phase of the moon, counted from the new moon of 6 January 2000. */
export function moonPhase(ms: number): number {
  const p = ((ms - Date.UTC(2000, 0, 6, 18, 14)) / DAY / 29.530588853) % 1;
  return p < 0 ? p + 1 : p;
}

export function skyAt(now: Date): Sky {
  const ms = now.getTime();
  const { rise, set } = sunTimes(now);
  const up = ms >= rise && ms < set;
  let t: number;
  if (up) t = (ms - rise) / (set - rise);
  else {
    const from = ms < rise ? sunTimes(midnight(now, -1)).set : set;
    const to = ms < rise ? rise : sunTimes(midnight(now, 1)).rise;
    t = (ms - from) / (to - from);
  }
  // minutes from the nearest sunrise or sunset; positive = the sun is up
  const near = Math.min(Math.abs(ms - rise), Math.abs(ms - set)) / 60_000;
  const m = up ? near : -near;
  return {
    body: up ? 'sun' : 'moon',
    t: Math.max(0, Math.min(1, t)),
    light: Math.max(0, Math.min(1, (m + 62) / 82)),
    glow: Math.max(0, 1 - Math.abs(m) / 70),
    moon: moonPhase(ms),
  };
}

/** Past days are shown in calm daylight, the sun high in the sky. */
export const DAYLIGHT: Sky = { body: 'sun', t: 0.58, light: 1, glow: 0, moon: 0.5 };

/** Position in a picture of 100 × 100 (before widening): low at the edges, high in the middle. */
export function skyPos(t: number): { x: number; y: number } {
  return { x: 9 + 82 * t, y: 17 + 62 * Math.pow(Math.abs(2 * t - 1), 2.6) };
}

/** Outline of the lit part of the moon around 0/0. */
export function moonPath(phase: number, r: number): string {
  const waxing = phase < 0.5;
  const k = Math.cos(phase * 2 * Math.PI); // 1 = new, -1 = full
  const n = (v: number) => v.toFixed(2);
  // half circle on the lit side, then back along the terminator
  return `M0 ${-r}A${r} ${r} 0 0 ${waxing ? 1 : 0} 0 ${r}A${n(Math.abs(k) * r)} ${r} 0 0 ${k > 0 === waxing ? 0 : 1} 0 ${-r}Z`;
}
