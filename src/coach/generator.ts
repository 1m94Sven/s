/**
 * heben Coach – rule-based programme generator.
 *
 * Sources for the rules (simplified to practical defaults):
 *  - ACSM position stand "Progression models in resistance training" (reps/intensity per goal, rest periods, frequency)
 *  - Weekly hard sets per muscle ~10–20 for hypertrophy (dose–response meta-analyses), fewer for beginners
 *  - WHO: ≥150 min moderate endurance activity per week
 *  - ISSN position stand protein: 1.4–2.0 g/kg, higher in an energy deficit for trained people
 *  - Mifflin-St Jeor (BMR), Tanaka (HRmax = 208 − 0.7 × age)
 * Deterministic: the same answers and history always give the same programme.
 */
import type { MuscleGroup } from '@/db/types';
import { bmrMifflin } from '@/nutrition/calc';
import { SEED_EXERCISES } from '@/db/seed';
import { EXTRA_SEED_EXERCISES } from '@/db/seedExtra';
import { CATALOG, catalogEntry, type CatalogEntry, type Joint, type Pattern } from './catalog';
import type { CardioType, CoachAnswers, CoachGoal, CoachHistory, Experience, Focus, Intensity, ProgramDay, ProgramExercise, ProgramResult } from './types';

const EXERCISES = new Map([...SEED_EXERCISES, ...EXTRA_SEED_EXERCISES].map((e) => [e.id, e]));

/* ---------------- labels ---------------- */

export const GOAL_LABEL: Record<CoachGoal, string> = {
  muscle: 'Muskelaufbau',
  fatloss: 'Fettabbau',
  strength: 'Kraft',
  fitness: 'Fitness & Gesundheit',
  endurance: 'Ausdauer',
};
export const EXPERIENCE_LABEL: Record<Experience, string> = { beginner: 'Einsteiger', intermediate: 'Fortgeschritten', advanced: 'Erfahren' };
export const INTENSITY_LABEL: Record<Intensity, string> = { 1: 'Sanft', 2: 'Moderat', 3: 'Fordernd', 4: 'Hart', 5: 'Maximal' };
export const CARDIO_LABEL: Record<CardioType, string> = { walk: 'Gehen / Steigung', run: 'Laufen', bike: 'Radfahren', row: 'Rudern', elliptical: 'Crosstrainer' };
export const FOCUS_LABEL: Record<Focus, string> = { chest: 'Brust', back: 'Rücken', shoulders: 'Schultern', arms: 'Arme', legs: 'Beine', glutes: 'Po', core: 'Bauch' };
export const JOINT_LABEL: Record<Joint, string> = { knee: 'Knie', shoulder: 'Schulter', lowback: 'unterer Rücken', hip: 'Hüfte', wrist: 'Handgelenk', elbow: 'Ellbogen', neck: 'Nacken', ankle: 'Sprunggelenk' };
const MUSCLE_LABEL: Partial<Record<MuscleGroup, string>> = {
  chest: 'Brust',
  back: 'Rücken',
  shoulders: 'Schultern',
  biceps: 'Bizeps',
  triceps: 'Trizeps',
  quads: 'Oberschenkel vorn',
  hamstrings: 'Oberschenkel hinten',
  glutes: 'Po',
  calves: 'Waden',
  core: 'Bauch',
};
const FOCUS_MUSCLES: Record<Focus, MuscleGroup[]> = {
  chest: ['chest'],
  back: ['back'],
  shoulders: ['shoulders'],
  arms: ['biceps', 'triceps'],
  legs: ['quads', 'hamstrings', 'calves'],
  glutes: ['glutes'],
  core: ['core'],
};

/* ---------------- split templates ---------------- */

type Slot = { p: Pattern; opt?: boolean };
const s = (p: Pattern, opt = false): Slot => ({ p, opt });

const TEMPLATES: Record<string, { name: string; slots: Slot[] }> = {
  fbA: { name: 'Ganzkörper A', slots: [s('squat'), s('h_push'), s('h_pull'), s('hinge'), s('v_push', true), s('core_stab', true), s('biceps', true)] },
  fbB: { name: 'Ganzkörper B', slots: [s('hinge'), s('v_pull'), s('h_push'), s('lunge'), s('lat_raise', true), s('triceps', true), s('core_flex', true)] },
  fbC: { name: 'Ganzkörper C', slots: [s('lunge'), s('h_push'), s('h_pull'), s('glute'), s('rear_delt', true), s('calf', true), s('core_stab', true)] },
  upA: { name: 'Oberkörper A', slots: [s('h_push'), s('h_pull'), s('v_push'), s('v_pull'), s('lat_raise', true), s('biceps', true), s('triceps', true)] },
  upB: { name: 'Oberkörper B', slots: [s('v_pull'), s('h_push'), s('h_pull'), s('chest_iso', true), s('rear_delt', true), s('triceps', true), s('biceps', true)] },
  loA: { name: 'Unterkörper A', slots: [s('squat'), s('hinge'), s('lunge'), s('ham_iso', true), s('calf', true), s('core_stab', true)] },
  loB: { name: 'Unterkörper B', slots: [s('hinge'), s('squat'), s('glute'), s('quad_iso', true), s('calf', true), s('core_flex', true)] },
  push: { name: 'Push (Drücken)', slots: [s('h_push'), s('v_push'), s('h_push'), s('lat_raise'), s('chest_iso', true), s('triceps', true)] },
  pull: { name: 'Pull (Ziehen)', slots: [s('v_pull'), s('h_pull'), s('h_pull'), s('rear_delt'), s('biceps', true), s('biceps', true)] },
  legs: { name: 'Beine', slots: [s('squat'), s('hinge'), s('lunge'), s('quad_iso', true), s('ham_iso', true), s('calf', true), s('core_flex', true)] },
};

export function chooseSplit(days: number, exp: Experience, goal: CoachGoal): { name: string; keys: string[] } {
  if (days <= 2) return { name: 'Ganzkörper', keys: ['fbA', 'fbB'] };
  if (days === 3)
    return exp !== 'beginner' && (goal === 'muscle' || goal === 'strength')
      ? { name: 'Push / Pull / Beine', keys: ['push', 'pull', 'legs'] }
      : { name: 'Ganzkörper', keys: ['fbA', 'fbB', 'fbC'] };
  if (days === 4) return { name: 'Oberkörper / Unterkörper', keys: ['upA', 'loA', 'upB', 'loB'] };
  if (days === 5) return { name: 'Oberkörper / Unterkörper + Push / Pull / Beine', keys: ['upA', 'loA', 'push', 'pull', 'legs'] };
  return { name: 'Push / Pull / Beine ×2', keys: ['push', 'pull', 'legs', 'push', 'pull', 'legs'] };
}

const WEEKDAYS: Record<number, number[]> = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
/** the user's own training days (detail mode) or a well-spread default */
export function weekdaysFor(a: CoachAnswers): number[] {
  const own = [...new Set(a.weekdays ?? [])].filter((d) => d >= 0 && d <= 6).sort((x, y) => x - y);
  return own.length === a.days ? own : WEEKDAYS[a.days];
}
/** Recovery from sleep and stress (detail mode): less volume when recovery is poor. */
export function recoveryFactor(a: CoachAnswers): number {
  let f = 1;
  if (a.sleepH != null && a.sleepH < 6) f -= 0.1;
  if (a.stress === 'high') f -= 0.1;
  return f;
}
/** Epley e1RM from a known set (kg × reps). */
export const epley = (kg: number, reps: number) => kg * (1 + reps / 30);

/** If nothing fits a pattern (equipment / joints), try a related one. */
const FALLBACK: Partial<Record<Pattern, Pattern[]>> = {
  v_pull: ['h_pull'],
  h_pull: ['back_ext'],
  ham_iso: ['hinge', 'glute'],
  quad_iso: ['lunge', 'squat'],
  squat: ['lunge', 'glute'],
  lunge: ['squat', 'glute'],
  hinge: ['glute', 'back_ext'],
  chest_iso: ['h_push'],
  rear_delt: ['h_pull'],
  v_push: ['lat_raise'],
  core_flex: ['core_stab'],
};

/* ---------------- exercise selection ---------------- */

function allowed(c: CatalogEntry, a: CoachAnswers): boolean {
  if (!c.env.includes(a.equipment)) return false;
  if (c.stress.some((j) => a.limits.includes(j))) return false;
  if (a.avoid?.includes(c.id)) return false;
  if (a.experience === 'beginner' && c.level === 3) return false;
  return true;
}

/** preference: strength → demanding compounds first; beginners → easy technique first */
function rank(c: CatalogEntry, a: CoachAnswers): number {
  const cat = EXERCISES.get(c.id)!.category;
  let r = 0;
  if (a.goal === 'strength' && c.compound) r -= c.level + (cat === 'barbell' ? 2 : 0);
  if (a.experience === 'beginner') r += c.level;
  // with equipment available, loadable exercises beat easy bodyweight moves (those stay as fallback)
  if (a.equipment !== 'bodyweight' && cat === 'bodyweight' && c.level < 3) r += a.equipment === 'gym' ? 4 : 1;
  return r;
}

export function candidatesFor(pattern: Pattern, a: CoachAnswers): CatalogEntry[] {
  return CATALOG.map((c, i) => ({ c, i }))
    .filter(({ c }) => c.pattern === pattern && allowed(c, a))
    .sort((x, y) => rank(x.c, a) - rank(y.c, a) || x.i - y.i)
    .map(({ c }) => c);
}

function pick(pattern: Pattern, a: CoachAnswers, used: Map<string, number>, inDay: Set<string>): CatalogEntry | null {
  for (const p of [pattern, ...(FALLBACK[pattern] ?? [])]) {
    // suitability (rank position) and variety (how often already used) together decide
    const c = candidatesFor(p, a)
      .map((x, i) => ({ x, score: i + 2 * (used.get(x.id) ?? 0) }))
      .filter(({ x }) => !inDay.has(x.id));
    if (c.length) return c.sort((u, v) => u.score - v.score)[0].x;
  }
  return null;
}

/* ---------------- dosing ---------------- */

const INT_VOLUME = [0, 0.7, 0.85, 1, 1.15, 1.3];
const EXP_VOLUME: Record<Experience, number> = { beginner: 0.85, intermediate: 1, advanced: 1.15 };
const RIR: Record<Intensity, string> = { 1: '3–4', 2: '2–3', 3: '1–2', 4: '1', 5: '0–1' };

function reps(goal: CoachGoal, compound: boolean, exp: Experience, mainLift = true): string {
  if (goal === 'strength') return !compound ? '8-12' : !mainLift ? '6-8' : exp === 'beginner' ? '5-8' : '3-6';
  if (goal === 'muscle') return compound ? '6-10' : '10-15';
  if (goal === 'endurance') return compound ? '12-15' : '15-20';
  return compound ? '8-12' : '12-15';
}

function rest(goal: CoachGoal, compound: boolean, intensity: Intensity): number {
  if (goal === 'strength') return compound ? (intensity >= 4 ? 180 : 150) : 90;
  if (goal === 'muscle') return compound ? 120 : 75;
  if (goal === 'endurance') return compound ? 60 : 45;
  // fatloss / fitness: a bit denser when the user wants it harder
  return compound ? (intensity >= 4 ? 75 : 90) : intensity >= 4 ? 45 : 60;
}

const holdSec = (intensity: Intensity) => [0, 20, 30, 30, 45, 60][intensity];

function setDuration(ex: ProgramExercise, isHold: boolean): number {
  const work = isHold ? parseInt(ex.reps) + 15 : 45;
  return ex.sets * (work + ex.restSec) + 60; // + changing station
}

const roundTo = (v: number, step: number) => Math.round(v / step) * step;

function suggested(id: string, repsRange: string, rir: string, h: CoachHistory | undefined, category: string): number | null {
  const e1 = h?.e1rm[id];
  if (!e1) return null;
  const top = parseInt(repsRange.split('-')[1] ?? repsRange);
  const low = parseInt(repsRange);
  const target = Math.round((low + top) / 2) + parseInt(rir); // reps the weight would allow to failure
  const kg = e1 / (1 + target / 30); // inverse Epley
  return Math.max(0, roundTo(kg, category === 'dumbbell' ? 1 : 2.5));
}

/* ---------------- main ---------------- */

export function generateProgram(a: CoachAnswers, historyIn?: CoachHistory): ProgramResult {
  const why: string[] = [];
  // known best sets from the detail questionnaire complement the training history
  let history = historyIn;
  const bests = Object.entries(a.bests ?? {}).filter(([, b]) => b && b.kg > 0 && b.reps > 0 && b.reps <= 15);
  if (bests.length) {
    const e1rm = { ...(historyIn?.e1rm ?? {}) };
    for (const [id, b] of bests) e1rm[id] = Math.max(e1rm[id] ?? 0, epley(b.kg, b.reps));
    history = { e1rm, workoutsPerWeek: historyIn?.workoutsPerWeek ?? null };
    why.push(`Startgewichte aus deinen Bestwerten berechnet (${bests.length} Übung${bests.length > 1 ? 'en' : ''}).`);
  }
  const intensityCapped = a.experience === 'beginner' && a.intensity > 3;
  const I = (intensityCapped ? 3 : a.intensity) as Intensity;
  if (intensityCapped) why.push(`Als Einsteiger ist die Belastung auf „${INTENSITY_LABEL[3]}“ gedeckelt – Sehnen und Technik brauchen Zeit. Nach 3–6 Monaten kannst du höher gehen.`);

  const split = chooseSplit(a.days, a.experience, a.goal);
  why.push(`${split.name}: passt zu ${a.days} Trainingstagen${a.experience === 'beginner' ? ' und trainiert als Einsteiger jeden Muskel mehrmals pro Woche' : ''}.`);

  const focusMuscles = new Set(a.focus.flatMap((f) => FOCUS_MUSCLES[f]));
  const rec = recoveryFactor(a);
  const volumeFactor = INT_VOLUME[I] * EXP_VOLUME[a.experience] * (a.goal === 'fitness' || a.goal === 'endurance' ? 0.85 : 1) * rec;
  if (rec < 1) why.push(`Wegen ${[a.sleepH != null && a.sleepH < 6 ? 'wenig Schlaf' : '', a.stress === 'high' ? 'hohem Stress' : ''].filter(Boolean).join(' und ')} etwas weniger Volumen – Erholung ist dein Engpass.`);
  if (a.avoid?.length) why.push(`${a.avoid.length} Übung${a.avoid.length > 1 ? 'en' : ''}, die du nicht magst, ${a.avoid.length > 1 ? 'sind' : 'ist'} ausgeschlossen.`);
  const maxSets = a.experience === 'beginner' ? 4 : 5;
  const used = new Map<string, number>();
  const budgetSec = (a.minutes - (a.minutes <= 30 ? 5 : 8)) * 60; // warm-up

  const days: ProgramDay[] = split.keys.map((key, di) => {
    const tpl = TEMPLATES[key];
    const inDay = new Set<string>();
    let items: { ex: ProgramExercise; opt: boolean; hold: boolean; compound: boolean }[] = [];
    for (const slot of tpl.slots) {
      const c = pick(slot.p, a, used, inDay);
      if (!c) continue;
      inDay.add(c.id);
      used.set(c.id, (used.get(c.id) ?? 0) + 1);
      const meta = EXERCISES.get(c.id)!;
      const hold = meta.trackingType === 'duration';
      const base = a.goal === 'strength' ? (c.compound ? 4 : 2) : 3;
      const focusBoost = focusMuscles.has(meta.muscleGroup) ? 1.3 : 1;
      const sets = Math.max(2, Math.min(maxSets, Math.round(base * volumeFactor * focusBoost)));
      // strength: heavy ranges only for the big barbell / machine lifts, assistance work a bit lighter
      const mainLift = meta.category === 'barbell' || (meta.category === 'machine' && c.pattern === 'squat') || c.pattern === 'v_pull';
      const repsRange = hold ? `${holdSec(I)} s` : reps(a.goal, c.compound, a.experience, mainLift);
      const rir = RIR[I];
      items.push({
        ex: {
          exerciseId: c.id,
          pattern: c.pattern,
          sets,
          reps: repsRange,
          rir,
          restSec: hold ? 45 : rest(a.goal, c.compound, I),
          suggestedKg: hold || meta.trackingType === 'bodyweight_reps' ? null : suggested(c.id, repsRange, rir, history, meta.category),
          note: meta.trackingType === 'bodyweight_reps' ? 'Zu leicht? Langsamer ausführen oder schwerere Variante wählen.' : null,
        },
        opt: !!slot.opt,
        hold,
        compound: c.compound,
      });
    }
    // fit the session into the time budget: drop optional exercises, then trim sets
    const total = () => items.reduce((t, i) => t + setDuration(i.ex, i.hold), 0);
    for (let k = items.length - 1; k >= 0 && total() > budgetSec; k--) if (items[k].opt && items.length > 3) items.splice(k, 1);
    let guard = 0;
    while (total() > budgetSec && guard++ < 40) {
      const t = [...items].reverse().find((i) => !i.compound && i.ex.sets > 2) ?? [...items].reverse().find((i) => i.ex.sets > 2);
      if (!t) break;
      t.ex.sets--;
    }
    while (total() > budgetSec && items.length > 3) items.pop();
    items = items.filter(Boolean);
    return {
      key: `${key}-${di}`,
      name: tpl.name,
      weekday: weekdaysFor(a)[di],
      estMinutes: Math.round(total() / 60) + (a.minutes <= 30 ? 5 : 8),
      exercises: items.map((i) => i.ex),
    };
  });

  // cap the weekly volume per muscle (direct sets + half of the indirect ones)
  const cap = { beginner: 14, intermediate: 20, advanced: 24 }[a.experience];
  const contrib = (id: string, g: MuscleGroup) => {
    const m = EXERCISES.get(id)!;
    return m.muscleGroup === g ? 1 : m.secondaryMuscles.includes(g) ? 0.5 : 0;
  };
  const muscleLoad = (g: MuscleGroup) => days.reduce((t, d) => t + d.exercises.reduce((u, e) => u + e.sets * contrib(e.exerciseId, g), 0), 0);
  const groups = [...new Set([...EXERCISES.values()].flatMap((e) => [e.muscleGroup, ...e.secondaryMuscles]))] as MuscleGroup[];
  for (const g of groups) {
    let guard = 0;
    while (muscleLoad(g) > cap && guard++ < 200) {
      // trim the last, least important exercise that trains this muscle (isolations before compounds)
      const candidates = days
        .flatMap((d) => d.exercises.map((e, i) => ({ e, i, d })))
        .filter((x) => contrib(x.e.exerciseId, g) > 0 && x.e.sets > 2)
        .sort(
          (x, y) =>
            Number(x.i === 0) - Number(y.i === 0) || // the main lift of a day last
            Number(catalogEntry(x.e.exerciseId)?.compound) - Number(catalogEntry(y.e.exerciseId)?.compound) || // isolations first
            y.e.sets - x.e.sets || // then where most sets are
            y.i - x.i,
        );
      if (candidates.length) {
        candidates[0].e.sets--;
        continue;
      }
      // all at the minimum: drop an isolation exercise for this muscle (sessions keep ≥ 3 exercises)
      const drop = days
        .flatMap((d) => d.exercises.map((e, i) => ({ e, i, d })))
        .filter((x) => EXERCISES.get(x.e.exerciseId)!.muscleGroup === g && !catalogEntry(x.e.exerciseId)?.compound && x.d.exercises.length > 3)
        .pop();
      if (!drop) break;
      drop.d.exercises.splice(drop.i, 1);
    }
  }
  for (const d of days) d.estMinutes = Math.round(d.exercises.reduce((t, e) => t + setDuration(e, EXERCISES.get(e.exerciseId)!.trackingType === 'duration'), 0) / 60) + (a.minutes <= 30 ? 5 : 8);

  // weekly sets per muscle
  const weekly = new Map<string, number>();
  for (const d of days)
    for (const e of d.exercises) {
      const m = EXERCISES.get(e.exerciseId)!;
      const add = (g: MuscleGroup, f: number) => MUSCLE_LABEL[g] && weekly.set(MUSCLE_LABEL[g]!, (weekly.get(MUSCLE_LABEL[g]!) ?? 0) + e.sets * f);
      add(m.muscleGroup, 1);
      m.secondaryMuscles.forEach((g) => add(g, 0.5));
    }
  const weeklySets = [...weekly.entries()].map(([muscle, v]) => ({ muscle, sets: Math.round(v) })).sort((x, y) => y.sets - x.sets);
  why.push(`Belastung „${INTENSITY_LABEL[I]}“: ${RIR[I]} Wiederholungen im Tank (RIR), ${I >= 4 ? 'mehr Sätze und dichtere Pausen' : I <= 2 ? 'weniger Sätze, viel Reserve' : 'ausgewogenes Volumen'}.`);
  if (a.focus.length) why.push(`Schwerpunkte (${a.focus.map((f) => FOCUS_LABEL[f]).join(', ')}) bekommen rund 30 % mehr Sätze.`);
  if (a.limits.length) why.push(`Wegen Beschwerden (${a.limits.map((j) => JOINT_LABEL[j]).join(', ')}) sind belastende Übungen ausgetauscht.`);
  if (history?.workoutsPerWeek != null && history.workoutsPerWeek < a.days - 1)
    why.push(`Zuletzt hast du im Schnitt ${history.workoutsPerWeek.toFixed(1).replace('.', ',')}× pro Woche trainiert – ${a.days} Tage sind ein großer Sprung. Lieber konstant als viel.`);
  if (history && Object.keys(history.e1rm).length) why.push('Startgewichte stammen aus deinen bisherigen Bestleistungen (geschätztes 1RM).');

  const deloadEvery = [0, 8, 8, 6, 5, 4][I];
  const progression = [
    `Doppelte Progression: Schaffst du in allen Sätzen das obere Ende des Wiederholungsbereichs mit ${RIR[I]} Wdh. Reserve, erhöhe das Gewicht – Oberkörper +2,5 kg, Beine +5 kg, Kurzhanteln +1–2 kg.`,
    'Körpergewichtsübungen: erst Wiederholungen steigern, dann langsamer ausführen oder eine schwerere Variante wählen.',
    `Alle ${deloadEvery} Wochen eine Deload-Woche: Sätze halbieren, Gewicht −10 %. So bleiben Gelenke und Motivation frisch.`,
  ];

  const cardio = cardioPlan(a, I);
  const nutrition = nutritionPlan(a, I);
  const restDays = 7 - a.days;
  const recovery = {
    sleep: I >= 4 ? '8–9 Stunden' : '7–9 Stunden',
    restDays,
    notes: [
      restDays >= 2 ? `${restDays} Ruhetage pro Woche – aktive Erholung wie Spazierengehen ist ideal.` : 'Nur ein Ruhetag: achte besonders auf Schlaf und Ernährung.',
      ...a.limits.map((j) => `${JOINT_LABEL[j]}: Übungen mit hoher Belastung sind ersetzt. Trainiere schmerzfrei – bei anhaltenden Beschwerden ärztlich abklären.`),
      ...(a.sleepH != null && a.sleepH < 7 ? [`Du schläfst etwa ${a.sleepH} Stunden – schon 30–60 Minuten mehr Schlaf bringen spürbar mehr Kraft und Regeneration.`] : []),
      ...(a.stress === 'high' ? ['Bei viel Stress lieber eine Einheit kürzer als ganz ausfallen lassen – Bewegung baut Stress ab.'] : []),
      'Muskelkater ist kein Maßstab für ein gutes Training. Fortschritt im Trainingslog schon.',
    ],
  };

  return {
    version: 1,
    title: `${GOAL_LABEL[a.goal]} · ${a.days}× pro Woche`,
    splitName: split.name,
    effectiveIntensity: I,
    intensityCapped,
    days,
    weeklySets,
    progression,
    deloadEvery,
    cardio,
    nutrition,
    recovery,
    why,
  };
}

/* ---------------- cardio ---------------- */

function cardioPlan(a: CoachAnswers, I: Intensity): ProgramResult['cardio'] {
  const base = { fatloss: 150, endurance: 200, fitness: 150, muscle: 75, strength: 60 }[a.goal];
  const factor = Math.min([0, 0.6, 0.8, 1, 1.2, 1.4][I], a.experience === 'beginner' ? 1 : 2);
  const total = base * factor;
  const sessions = { endurance: 4, fatloss: 3, fitness: 3, muscle: 2, strength: 2 }[a.goal];
  const minutesPerSession = Math.max(15, Math.min(60, roundTo(total / sessions, 5)));
  const hrMax = Math.round(208 - 0.7 * a.age);
  const zone2: [number, number] = [Math.round(hrMax * 0.6), Math.round(hrMax * 0.7)];
  let type = a.cardio;
  const notes: string[] = [];
  if ((a.limits.includes('knee') || a.limits.includes('ankle') || a.limits.includes('hip')) && type === 'run') {
    type = 'bike';
    notes.push(`Wegen ${a.limits.includes('knee') ? 'der Knie' : a.limits.includes('ankle') ? 'der Sprunggelenke' : 'der Hüfte'}: Radfahren statt Laufen – gleiche Wirkung, weniger Stoß.`);
  }
  const intervals =
    I >= 4
      ? type === 'walk'
        ? '1× pro Woche: 8 × 1 Min. zügig bergauf / 1 Min. locker'
        : `1× pro Woche Intervalle: ${I === 5 ? 8 : 6} × 1 Min. hart (85–90 % HFmax, ${Math.round(hrMax * 0.85)}–${Math.round(hrMax * 0.9)} bpm) / 2 Min. locker`
      : null;
  notes.push(`Zone 2 heißt: Du kannst dabei noch in ganzen Sätzen sprechen (${zone2[0]}–${zone2[1]} bpm).`);
  if (a.goal === 'muscle' || a.goal === 'strength') notes.push('Cardio möglichst nicht direkt vor dem Beintraining.');
  const stepGoal = ({ strength: 7000, muscle: 8000, fatloss: 10000, fitness: 9000, endurance: 10000 } as const)[a.goal] + (I >= 4 ? 1000 : 0);
  return { sessionsPerWeek: sessions, minutesPerSession, type, typeLabel: CARDIO_LABEL[type], hrMax, zone2, intervals, stepGoal, notes };
}

/* ---------------- nutrition ---------------- */

export function nutritionPlan(a: CoachAnswers, I: Intensity): ProgramResult['nutrition'] {
  const bmr = bmrMifflin(a.sex, a.weightKg, a.heightCm, a.age);
  const activity = Math.round(((a.days <= 3 ? 1.375 : a.days <= 5 ? 1.55 : 1.725) + ({ sitting: 0, standing: 0.075, physical: 0.15 } as const)[a.job ?? 'sitting']) * 1000) / 1000;
  const tdee = bmr * activity;
  const explanation = [`Grundumsatz ${Math.round(bmr)} kcal (Mifflin-St Jeor) × Aktivität ${String(activity).replace('.', ',')} = ${Math.round(tdee)} kcal`];
  let adjustment = 0;
  if (a.goal === 'fatloss') {
    const pct = [0, 0.1, 0.15, 0.2, 0.22, 0.25][I];
    const floor = Math.max(bmr * 1.1, a.sex === 'female' ? 1200 : 1500);
    adjustment = -Math.min(Math.round(tdee * pct), Math.max(0, Math.round(tdee - floor)));
    explanation.push(`Defizit ${Math.round(pct * 100)} %${tdee + adjustment <= floor + 1 ? ' – begrenzt, damit du nie unter Grundumsatz × 1,1 fällst' : ''}`);
  } else if (a.goal === 'muscle') {
    const pct = [0, 0.05, 0.08, 0.1, 0.12, 0.15][I];
    adjustment = Math.min(500, Math.round(tdee * pct));
    explanation.push(`Überschuss ${Math.round(pct * 100)} % für Muskelaufbau (max. 500 kcal, damit wenig Fett dazukommt)`);
  } else if (a.goal === 'strength') {
    adjustment = Math.round(tdee * 0.05);
    explanation.push('Leichter Überschuss (5 %) für Kraftzuwachs');
  } else explanation.push('Kalorien auf Bedarf – Gewicht halten');
  const kcal = roundTo(tdee + adjustment, 10);
  // protein per kg – for high body weight use a reference weight at BMI 25 (avoids absurd amounts)
  const refWeight = Math.min(a.weightKg, 25 * (a.heightCm / 100) ** 2);
  const [lo, hi] = { muscle: [1.8, 2.2], strength: [1.8, 2.0], fatloss: [2.0, 2.4], fitness: [1.4, 1.8], endurance: [1.4, 1.8] }[a.goal];
  const gPerKg = Math.round((lo + ((hi - lo) * (I - 1)) / 4) * 10) / 10;
  const protein = Math.round(refWeight * gPerKg);
  const fat = Math.round(Math.max(refWeight * 0.7, (kcal * 0.27) / 9));
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const fiber = Math.round((kcal / 1000) * 14);
  const waterL = Math.round(a.weightKg * 0.035 * 10) / 10;
  const waterTrainingL = Math.round((a.minutes / 60) * 0.5 * 10) / 10 + 0;
  explanation.push(`Protein ${String(gPerKg).replace('.', ',')} g/kg${refWeight < a.weightKg ? ' (bezogen auf ein Referenzgewicht bei BMI 25)' : ''} · Fett ≈ 27 % · Kohlenhydrate = Rest`);
  return { kcal, protein, carbs, fat, fiber, waterL, waterTrainingL, bmr: Math.round(bmr), tdee: Math.round(tdee), adjustment, explanation };
}
