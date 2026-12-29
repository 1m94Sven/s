/**
 * Is the sun up? Pure logic, no location needed: the times are calculated for the middle of
 * Germany (51° north) and the clock of the device, so they are right to within about half an hour.
 */
const DAY = 86_400_000;
const LAT = (51 * Math.PI) / 180;
const LON = 10;

export interface Sky {
  /** between sunrise and sunset */
  up: boolean;
  /** 0 … 1: how close sunrise or sunset is */
  glow: number;
}

const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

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

export function skyAt(now: Date): Sky {
  const ms = now.getTime();
  const { rise, set } = sunTimes(now);
  const near = Math.min(Math.abs(ms - rise), Math.abs(ms - set)) / 60_000;
  return { up: ms >= rise && ms < set, glow: Math.max(0, 1 - near / 70) };
}
