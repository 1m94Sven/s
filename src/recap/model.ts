import type { CardioSession, PersonalRecord, Workout, WorkoutSet } from '@/db/types';
import { WORKOUT_RECORD_KEY } from '@/db/types';
import { addDays, dayRange } from '@/lib/day';

export type RecapPeriod = 'week' | 'month';

export const PERIOD_DAYS: Record<RecapPeriod, number> = { week: 7, month: 30 };

/** What a lifted weight compares to – heaviest object that fits at least once is picked. */
export const WEIGHT_THINGS: { kg: number; one: string; many: string }[] = [
  { kg: 25, one: 'Getränkekiste', many: 'Getränkekisten' },
  { kg: 80, one: 'Kühlschrank', many: 'Kühlschränke' },
  { kg: 250, one: 'Konzertflügel', many: 'Konzertflügel' },
  { kg: 1_200, one: 'Kleinwagen', many: 'Kleinwagen' },
  { kg: 6_000, one: 'Elefant', many: 'Elefanten' },
  { kg: 12_000, one: 'Linienbus', many: 'Linienbusse' },
  { kg: 40_000, one: 'voller Sattelzug', many: 'volle Sattelzüge' },
  { kg: 150_000, one: 'Blauwal', many: 'Blauwale' },
];

/** Distance comparisons for walked / run kilometres. */
export const DISTANCE_THINGS: { km: number; one: string; many: string }[] = [
  { km: 0.4, one: 'Stadionrunde', many: 'Stadionrunden' },
  { km: 5, one: 'Parkrun', many: 'Parkruns' },
  { km: 42.195, one: 'Marathon', many: 'Marathons' },
];

export function compareWeight(kg: number): { count: number; label: string } | null {
  for (let i = WEIGHT_THINGS.length - 1; i >= 0; i--) {
    const t = WEIGHT_THINGS[i];
    const count = kg / t.kg;
    if (count >= 1) return { count, label: count < 1.05 ? t.one : t.many };
  }
  return null;
}

export function compareDistance(km: number): { count: number; label: string } | null {
  for (let i = DISTANCE_THINGS.length - 1; i >= 0; i--) {
    const t = DISTANCE_THINGS[i];
    const count = km / t.km;
    if (count >= 1) return { count, label: count < 1.05 ? t.one : t.many };
  }
  return null;
}

export interface RecapInput {
  /** last day of the period (YYYY-MM-DD, usually today) */
  end: string;
  period: RecapPeriod;
  /** completed workouts of this AND the previous period (for the comparison) */
  workouts: Workout[];
  /** completed sets of the workouts of this period */
  sets: WorkoutSet[];
  records: PersonalRecord[];
  /** merged daily steps / distance (one value per day) */
  steps: Map<string, number>;
  distanceM: Map<string, number>;
  cardio: CardioSession[];
  exerciseName: (id: string) => string;
}

export type RecapSlide =
  | { kind: 'intro'; title: string; range: string; activeDays: number; days: number; active: { day: string; on: boolean }[] }
  | { kind: 'training'; workouts: number; minutes: number; sets: number; reps: number; prevWorkouts: number }
  | { kind: 'volume'; kg: number; thing: { count: number; label: string } | null; prevKg: number }
  | { kind: 'top'; name: string; sets: number; bestKg: number | null; bestReps: number | null }
  | { kind: 'records'; count: number; list: { name: string; type: PersonalRecord['type']; value: number; weight: number | null; reps: number | null }[] }
  | { kind: 'steps'; total: number; perDay: number; bestDay: string | null; best: number; km: number; thing: { count: number; label: string } | null }
  | { kind: 'cardio'; sessions: number; minutes: number; km: number; topKind: CardioSession['kind'] | null }
  | { kind: 'empty' }
  | { kind: 'outro'; lines: { label: string; value: string }[] };

export interface Recap {
  from: string;
  to: string;
  slides: RecapSlide[];
}

const dateFmt = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short' });
const fmtDay = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return dateFmt.format(new Date(y, m - 1, d));
};
const n0 = (v: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(v);
const n1 = (v: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(v);

/** Inclusive day range of the period and of the one before (for comparisons). */
export function recapRange(end: string, period: RecapPeriod): { from: string; to: string; prevFrom: string; prevTo: string } {
  const days = PERIOD_DAYS[period];
  const from = addDays(end, -(days - 1));
  return { from, to: end, prevFrom: addDays(from, -days), prevTo: addDays(from, -1) };
}

/** Builds the story slides – slides without data are left out. */
export function buildRecap(i: RecapInput): Recap {
  const { from, to, prevFrom, prevTo } = recapRange(i.end, i.period);
  const inRange = (k: string) => k >= from && k <= to;
  const dayOf = (t: number) => {
    const d = new Date(t);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const done = i.workouts.filter((w) => w.status === 'completed');
  const cur = done.filter((w) => inRange(dayOf(w.startedAt)));
  const prev = done.filter((w) => {
    const k = dayOf(w.startedAt);
    return k >= prevFrom && k <= prevTo;
  });
  const curIds = new Set(cur.map((w) => w.id));
  const sets = i.sets.filter((s) => s.completed === 1 && curIds.has(s.workoutId));
  const cardio = i.cardio.filter((c) => inRange(c.date));
  const days = dayRange(from, to);

  const activeDays = new Set([...cur.map((w) => dayOf(w.startedAt)), ...cardio.map((c) => c.date)]).size;
  const slides: RecapSlide[] = [];
  slides.push({
    kind: 'intro',
    title: i.period === 'week' ? 'Deine letzten 7 Tage' : 'Deine letzten 30 Tage',
    range: `${fmtDay(from)} – ${fmtDay(to)}`,
    activeDays,
    days: days.length,
    active: (() => {
      const on = new Set([...cur.map((w) => dayOf(w.startedAt)), ...cardio.map((c) => c.date)]);
      return days.map((d) => ({ day: d, on: on.has(d) }));
    })(),
  });

  const minutes = Math.round(cur.reduce((a, w) => a + w.durationSec, 0) / 60);
  const reps = sets.reduce((a, s) => a + (s.reps ?? 0), 0);
  if (cur.length) slides.push({ kind: 'training', workouts: cur.length, minutes, sets: sets.length, reps, prevWorkouts: prev.length });

  const kg = cur.reduce((a, w) => a + w.totalVolume, 0);
  if (kg > 0) slides.push({ kind: 'volume', kg, thing: compareWeight(kg), prevKg: prev.reduce((a, w) => a + w.totalVolume, 0) });

  // favourite exercise: most completed sets, best set = heaviest (then most reps)
  const byEx = new Map<string, WorkoutSet[]>();
  for (const s of sets) byEx.set(s.exerciseId, [...(byEx.get(s.exerciseId) ?? []), s]);
  const top = [...byEx.entries()].sort((a, b) => b[1].length - a[1].length)[0];
  if (top && top[1].length >= 2) {
    const best = [...top[1]].sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0) || (b.reps ?? 0) - (a.reps ?? 0))[0];
    slides.push({ kind: 'top', name: i.exerciseName(top[0]), sets: top[1].length, bestKg: best.weight, bestReps: best.reps });
  }

  const recs = i.records.filter((r) => inRange(dayOf(r.achievedAt)) && r.exerciseId !== WORKOUT_RECORD_KEY);
  if (recs.length) {
    // one line per exercise (its best kind of record), newest first
    const seen = new Set<string>();
    const list = [...recs]
      .sort((a, b) => b.achievedAt - a.achievedAt)
      .filter((r) => (seen.has(r.exerciseId) ? false : (seen.add(r.exerciseId), true)))
      .slice(0, 3)
      .map((r) => ({ name: i.exerciseName(r.exerciseId), type: r.type, value: r.value, weight: r.weight, reps: r.reps }));
    slides.push({ kind: 'records', count: recs.length, list });
  }

  const stepDays = days.map((d) => [d, i.steps.get(d) ?? 0] as const);
  const total = stepDays.reduce((a, [, v]) => a + v, 0);
  if (total > 0) {
    const [bestDay, best] = [...stepDays].sort((a, b) => b[1] - a[1])[0];
    const counted = stepDays.filter(([, v]) => v > 0).length || 1;
    const measuredM = days.reduce((a, d) => a + (i.distanceM.get(d) ?? 0), 0);
    const km = measuredM > 0 ? measuredM / 1000 : (total * 0.75) / 1000;
    slides.push({ kind: 'steps', total, perDay: Math.round(total / counted), bestDay: fmtDay(bestDay), best, km, thing: compareDistance(km) });
  }

  if (cardio.length) {
    const kinds = new Map<string, number>();
    for (const c of cardio) kinds.set(c.kind, (kinds.get(c.kind) ?? 0) + c.minutes);
    const topKind = ([...kinds.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null) as CardioSession['kind'] | null;
    slides.push({
      kind: 'cardio',
      sessions: cardio.length,
      minutes: Math.round(cardio.reduce((a, c) => a + c.minutes, 0)),
      km: cardio.reduce((a, c) => a + (c.km ?? 0), 0),
      topKind,
    });
  }

  if (slides.length === 1) {
    slides.push({ kind: 'empty' });
    return { from, to, slides };
  }

  const lines: { label: string; value: string }[] = [];
  lines.push({ label: 'Aktive Tage', value: `${activeDays} von ${days.length}` });
  if (cur.length) lines.push({ label: 'Workouts', value: n0(cur.length) });
  if (kg > 0) lines.push({ label: 'Bewegtes Gewicht', value: kg >= 10_000 ? `${n1(kg / 1000)} t` : `${n0(kg)} kg` });
  if (recs.length) lines.push({ label: 'Rekorde', value: n0(recs.length) });
  if (total > 0) lines.push({ label: 'Schritte', value: n0(total) });
  const cardioKm = cardio.reduce((a, c) => a + (c.km ?? 0), 0);
  if (cardioKm > 0) lines.push({ label: 'Ausdauer', value: `${n1(cardioKm)} km` });
  slides.push({ kind: 'outro', lines });
  return { from, to, slides };
}
