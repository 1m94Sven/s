/**
 * "Wie steigere ich mein Gewicht?" – concrete advice for the next session from the last one
 * (double progression: first the reps up to the top of the range, then more weight).
 * Pure logic, no DB – easy to test.
 */
import type { SetKind, TrackingType } from '@/db/types';
import { isWorkKind } from '@/lib/setKinds';
import { catalogEntry } from './catalog';
import { swapMeta } from './swap';
import { STANDARD_EXERCISES } from '@/db/seed';

export interface LastSet {
  kind: SetKind;
  weight: number | null;
  reps: number | null;
  holdSec: number | null;
}

export type AdviceKind = 'first' | 'increase' | 'reps' | 'hold' | 'decrease';

export interface Advice {
  kind: AdviceKind;
  /** working weight for today in kg (null = bodyweight / no history) */
  weight: number | null;
  /** target reps per set for today (or seconds for holds) */
  reps: number | null;
  /** weight change vs. last time in kg */
  delta: number;
  /** short headline, e.g. "+2,5 kg" */
  title: string;
  /** one sentence explaining why */
  text: string;
}

/** "8-12" → [8, 12]; "5" → [5, 5]; "45 s" → [45, 45]; anything else → null */
export function parseRange(target: string): [number, number] | null {
  const m = target.replace(/–/g, '-').match(/(\d+)\s*(?:-\s*(\d+))?/);
  if (!m) return null;
  const lo = Number(m[1]);
  const hi = m[2] ? Number(m[2]) : lo;
  return lo > 0 ? [Math.min(lo, hi), Math.max(lo, hi)] : null;
}

/** Weight step per exercise: big lower-body lifts +5 kg, dumbbells/isolation +1–2 kg, rest +2,5 kg. */
export function incrementFor(exerciseId: string): number {
  const c = swapMeta(exerciseId);
  const db = /(^|-)db-|dumbbell|kurzhantel/i.test(exerciseId) || (!catalogEntry(exerciseId) && STANDARD_EXERCISES.find((e) => e.id === exerciseId)?.category === 'dumbbell');
  if (c && (c.pattern === 'squat' || c.pattern === 'hinge') && c.compound && !db) return 5;
  if (db) return 2;
  if (c && !c.compound) return c.pattern === 'calf' || c.pattern === 'quad_iso' || c.pattern === 'ham_iso' ? 2.5 : 1;
  return 2.5;
}

const fmtKg = (kg: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(kg);
const round = (kg: number, step: number) => Math.max(0, Math.round(kg / (step >= 2 ? 0.5 : 0.25)) * (step >= 2 ? 0.5 : 0.25));

export function adviseNext(o: { exerciseId: string; target: string; tracking: TrackingType; last: LastSet[] | null; fmt?: (kg: number) => string }): Advice | null {
  const W = o.fmt ?? ((kg: number) => `${fmtKg(kg)} kg`);
  const range = parseRange(o.target);
  if (!range) return null;
  const [lo, hi] = range;
  // drop, strip, partial … sets say nothing about the next working weight
  const work = (o.last ?? []).filter((s) => isWorkKind(s.kind));
  if (!work.length && (o.last ?? []).some((s) => s.kind !== 'warmup')) return null;

  if (o.tracking === 'duration') {
    const holds = work.map((s) => s.holdSec ?? 0).filter((x) => x > 0);
    if (!holds.length) return { kind: 'first', weight: null, reps: lo, delta: 0, title: `${lo} s halten`, text: 'Erstes Mal: Halte sauber, ohne Ausweichbewegung.' };
    const min = Math.min(...holds);
    if (min >= hi) return { kind: 'increase', weight: null, reps: hi + 5, delta: 0, title: `+5 s → ${hi + 5} s`, text: `Alle Sätze ${hi} s geschafft – heute 5 Sekunden länger halten.` };
    return { kind: 'reps', weight: null, reps: Math.min(hi, min + 5), delta: 0, title: `${Math.min(hi, min + 5)} s`, text: `Zuletzt mindestens ${min} s – versuche heute etwas länger, bis ${hi} s.` };
  }

  const reps = work.map((s) => s.reps ?? 0).filter((r) => r > 0);
  if (!reps.length)
    return {
      kind: 'first',
      weight: null,
      reps: lo,
      delta: 0,
      title: `${lo}–${hi} Wdh.`,
      text: o.tracking === 'bodyweight_reps' ? 'Erstes Mal: so viele saubere Wiederholungen wie im Zielbereich möglich.' : `Erstes Mal: Wähle ein Gewicht, mit dem du ${hi} Wdh. schaffst und noch 1–2 im Tank hast.`,
    };

  const top = Math.max(0, ...work.map((s) => s.weight ?? 0));
  const atTop = work.filter((s) => (s.weight ?? 0) === top && (s.reps ?? 0) > 0);
  const topReps = atTop.map((s) => s.reps ?? 0);
  const minReps = Math.min(...topReps);
  const avg = topReps.reduce((a, b) => a + b, 0) / topReps.length;
  const step = incrementFor(o.exerciseId);

  if (o.tracking === 'bodyweight_reps' && top === 0) {
    if (minReps >= hi)
      return { kind: 'increase', weight: step, reps: lo, delta: step, title: `+${W(step)} Zusatz`, text: `Alle Sätze ${hi}+ Wdh. – nimm ${W(step)} Zusatzgewicht oder eine schwerere Variante und starte wieder bei ${lo} Wdh.` };
    return { kind: 'reps', weight: null, reps: Math.min(hi, minReps + 1), delta: 0, title: `${Math.min(hi, minReps + 1)} Wdh. pro Satz`, text: `Zuletzt mindestens ${minReps} Wdh. – heute eine Wiederholung mehr pro Satz, bis ${hi}.` };
  }

  if (minReps >= hi) {
    const next = round(top + step, step);
    return { kind: 'increase', weight: next, reps: lo, delta: next - top, title: `+${W(next - top)} → ${W(next)}`, text: `Alle Sätze mit ${W(top)} ≥ ${hi} Wdh. geschafft – heute ${W(next)}, Ziel ${lo} Wdh.` };
  }
  if (avg < lo - 1) {
    const next = Math.round(top * 0.9 * 2) / 2; // a weight you can actually load
    return { kind: 'decrease', weight: next, reps: lo, delta: next - top, title: `${W(next)}`, text: `Mit ${W(top)} lagst du unter ${lo} Wdh. – heute 10 % leichter und sauber in den Zielbereich.` };
  }
  if (minReps >= lo) {
    const goal = Math.min(hi, minReps + 1);
    return { kind: 'reps', weight: top, reps: goal, delta: 0, title: `${W(top)} × ${goal}`, text: `Gleiches Gewicht, eine Wiederholung mehr pro Satz. Bei ${hi} Wdh. in allen Sätzen geht's hoch auf ${W(round(top + step, step))}.` };
  }
  return { kind: 'hold', weight: top, reps: lo, delta: 0, title: `${W(top)} × ${lo}`, text: `Bleib bei ${W(top)}, bis alle Sätze mindestens ${lo} Wdh. schaffen.` };
}

/**
 * Target reps for one set. The advice names the goal of the weakest set; a set that already managed more last time
 * gets its own goal (one more, up to the top of the range) instead of a step back.
 */
export function targetReps(advice: Advice, target: string, prev: Pick<LastSet, 'weight' | 'reps'> | undefined): number | null {
  const range = parseRange(target);
  if (!range || advice.reps == null || !prev?.reps || (advice.kind !== 'reps' && advice.kind !== 'hold')) return advice.reps;
  if ((prev.weight ?? 0) < (advice.weight ?? 0)) return advice.reps; // done with less weight – not comparable
  const own = advice.kind === 'reps' ? prev.reps + 1 : prev.reps;
  return Math.max(advice.reps, Math.min(range[1], own));
}
