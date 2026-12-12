import type { CardioKind } from '@/db/types';

/** Cardio types with MET values (Compendium of Physical Activities, moderate pace). */
export const CARDIO_KINDS: { id: CardioKind; label: string; met: number; emoji: string }[] = [
  { id: 'walk', label: 'Spaziergang', met: 3.5, emoji: '🚶' },
  { id: 'hike', label: 'Wandern', met: 6, emoji: '🥾' },
  { id: 'run', label: 'Laufen', met: 9.8, emoji: '🏃' },
  { id: 'bike', label: 'Radfahren', met: 7.5, emoji: '🚴' },
  { id: 'swim', label: 'Schwimmen', met: 8, emoji: '🏊' },
  { id: 'other', label: 'Sonstiges', met: 5, emoji: '⚡' },
];
export const cardioKind = (id: CardioKind) => CARDIO_KINDS.find((k) => k.id === id) ?? CARDIO_KINDS[CARDIO_KINDS.length - 1];

/** Estimated energy: MET × body weight × hours. Null without a weight. */
export function cardioKcal(kind: CardioKind, minutes: number, weightKg: number | null): number | null {
  if (!weightKg || minutes <= 0) return null;
  return Math.round(cardioKind(kind).met * weightKg * (minutes / 60));
}

/** "5:30 min/km" – only for running/walking/hiking with a distance. */
export function pace(minutes: number, km: number | null): string | null {
  if (!km || km <= 0 || minutes <= 0) return null;
  const p = minutes / km;
  const m = Math.floor(p);
  const s = Math.round((p - m) * 60);
  return s === 60 ? `${m + 1}:00 min/km` : `${m}:${String(s).padStart(2, '0')} min/km`;
}

/* ---------------- water ---------------- */

export const GLASS_ML = 250;

/** Daily water goal in ml: the coach programme's value if there is one, else 35 ml per kg (2–4 l), else 2.5 l. */
export function waterGoalMl(o: { programL?: number | null; weightKg?: number | null }): number {
  if (o.programL && o.programL > 0) return Math.round((o.programL * 1000) / GLASS_ML) * GLASS_ML;
  if (o.weightKg && o.weightKg > 0) return Math.min(4000, Math.max(2000, Math.round((o.weightKg * 35) / GLASS_ML) * GLASS_ML));
  return 2500;
}
