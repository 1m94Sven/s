import type { Habit, HabitAuto, HabitColor } from '@/db/types';
import { addDays, parseDay } from '@/lib/day';

/**
 * Habits (Gewohnheiten): small daily routines next to training and food.
 * A habit is due on chosen weekdays; it is done when its count reaches the target.
 * "Auto" habits tick themselves from data the app already records (steps, water, training, sleep) –
 * they can't be ticked by hand, so the streak stays honest.
 */

export const ALL_DAYS = [1, 2, 3, 4, 5, 6, 0];
export const WEEKDAYS_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

export interface HabitTemplate {
  name: string;
  emoji: string;
  color: HabitColor;
  target?: number;
  days?: number[];
  auto?: HabitAuto;
}

/** Ready-made habits – tap to add. Auto ones come first: they need no ticking at all. */
export const TEMPLATES: HabitTemplate[] = [
  { name: 'Schrittziel erreichen', emoji: '👟', color: 'teal', auto: 'steps' },
  { name: 'Genug Wasser trinken', emoji: '💧', color: 'blue', auto: 'water' },
  { name: 'Bewegen (Training oder Ausdauer)', emoji: '🏃', color: 'lime', auto: 'move' },
  { name: '7 Stunden schlafen', emoji: '😴', color: 'indigo', auto: 'sleep' },
  { name: 'Dehnen', emoji: '🧘', color: 'lime' },
  { name: 'Meditieren', emoji: '🪷', color: 'indigo' },
  { name: '10 Seiten lesen', emoji: '📖', color: 'amber' },
  { name: 'Obst & Gemüse', emoji: '🥦', color: 'lime', target: 5 },
  { name: 'Kein Zucker', emoji: '🍬', color: 'rose' },
  { name: 'Kein Alkohol', emoji: '🚫', color: 'rose' },
  { name: 'Vitamine nehmen', emoji: '💊', color: 'orange' },
  { name: 'Tagebuch schreiben', emoji: '✍️', color: 'amber' },
  { name: 'Handyfrei vor dem Schlafen', emoji: '📵', color: 'indigo' },
  { name: 'Frische Luft', emoji: '🌿', color: 'teal' },
  { name: 'Kalt duschen', emoji: '🚿', color: 'blue' },
  { name: 'Dankbarkeit', emoji: '🙏', color: 'orange' },
];

export const EMOJIS = ['✅', '🧘', '🪷', '📖', '🥦', '🍎', '💊', '✍️', '📵', '🌿', '🚿', '🙏', '🍬', '🚫', '☕', '🛏️', '🦷', '🎸', '🧠', '💼', '🧹', '🌞', '🐕', '❤️'];
export const COLORS: HabitColor[] = ['lime', 'teal', 'blue', 'indigo', 'rose', 'orange', 'amber'];

export const AUTO_INFO: Record<HabitAuto, { label: string; hint: string }> = {
  steps: { label: 'Schritte', hint: 'Hakt sich ab, sobald dein Schrittziel erreicht ist.' },
  water: { label: 'Wasser', hint: 'Hakt sich ab, sobald dein Wasserziel erreicht ist.' },
  workout: { label: 'Training', hint: 'Hakt sich mit einem abgeschlossenen Workout ab.' },
  move: { label: 'Bewegung', hint: 'Hakt sich mit einem Workout oder einer Ausdauer-Einheit ab.' },
  sleep: { label: 'Schlaf', hint: 'Hakt sich ab, wenn du mindestens 7 Stunden geschlafen hast (Schlaf-Eintrag).' },
};

/** What the app knows about one day – input for auto habits. */
export interface DayFacts {
  steps: number | null;
  waterMl: number;
  workouts: number;
  cardio: number;
  sleepMin: number | null;
}

export interface Goals {
  steps: number;
  waterMl: number;
  sleepMin: number;
}

export const SLEEP_GOAL_MIN = 7 * 60;

export function autoDone(auto: HabitAuto, f: DayFacts | undefined, g: Goals): boolean {
  if (!f) return false;
  switch (auto) {
    case 'steps':
      return (f.steps ?? 0) >= g.steps;
    case 'water':
      return f.waterMl >= g.waterMl;
    case 'workout':
      return f.workouts > 0;
    case 'move':
      return f.workouts + f.cardio > 0;
    case 'sleep':
      return (f.sleepMin ?? 0) >= g.sleepMin;
  }
}

export const weekday = (date: string) => parseDay(date).getDay();
export const isDue = (h: Pick<Habit, 'days'>, date: string) => h.days.includes(weekday(date));

/** How far a habit got on a day: count of target, auto habits are 0 or target. */
export interface Ctx {
  /** `${habitId}:${date}` → count */
  logs: Map<string, number>;
  facts: Map<string, DayFacts>;
  goals: Goals;
}

export const logId = (habitId: string, date: string) => `${habitId}:${date}`;

export function countOn(h: Habit, date: string, c: Ctx): number {
  if (h.auto) return autoDone(h.auto, c.facts.get(date), c.goals) ? h.target : 0;
  return Math.min(h.target, c.logs.get(logId(h.id, date)) ?? 0);
}

export const doneOn = (h: Habit, date: string, c: Ctx) => countOn(h, date, c) >= h.target;

const createdDay = (h: Habit) => {
  const d = new Date(h.createdAt);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Current streak: due days done in a row, counted back from today.
 * Today still open does not break it (the day isn't over); days it isn't due are skipped.
 * Auto habits may count days before they were created (the data was there).
 */
export function streak(h: Habit, today: string, c: Ctx, max = 400): number {
  const start = h.auto ? addDays(today, -max) : createdDay(h);
  let n = 0;
  for (let i = 0, d = today; i < max && d >= start; i++, d = addDays(d, -1)) {
    if (!isDue(h, d)) continue;
    if (doneOn(h, d, c)) n++;
    else if (d !== today) break;
  }
  return n;
}

/** Longest run of done due days in the last `days` days. */
export function bestStreak(h: Habit, today: string, c: Ctx, days = 365): number {
  let best = 0;
  let run = 0;
  for (let i = days - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    if (!isDue(h, d)) continue;
    if (doneOn(h, d, c)) best = Math.max(best, ++run);
    else if (d !== today) run = 0;
  }
  return best;
}

/** Share of due days done in the last `days` days since the habit was added, 0…1 – null without due days. */
export function rate(h: Habit, today: string, c: Ctx, days = 30): number | null {
  const start = createdDay(h);
  let due = 0;
  let done = 0;
  for (let i = 0; i < days; i++) {
    const d = addDays(today, -i);
    if (d < start) break;
    if (!isDue(h, d)) continue;
    // today only counts once it is done
    if (d === today && !doneOn(h, d, c)) continue;
    due++;
    if (doneOn(h, d, c)) done++;
  }
  return due ? done / due : null;
}

/** Today's tally over the habits due today. */
export function todayTally(habits: Habit[], today: string, c: Ctx): { done: number; total: number } {
  const due = habits.filter((h) => isDue(h, today));
  return { done: due.filter((h) => doneOn(h, today, c)).length, total: due.length };
}

/** Readable schedule, e.g. "Täglich", "Mo–Fr", "Mo, Mi, Fr". */
export function scheduleLabel(days: number[]): string {
  const set = new Set(days);
  if (set.size === 7) return 'Täglich';
  if (set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))) return 'Mo–Fr';
  if (set.size === 2 && set.has(0) && set.has(6)) return 'Wochenende';
  return ALL_DAYS.filter((d) => set.has(d))
    .map((d) => WEEKDAYS_SHORT[d])
    .join(', ');
}

export function validateHabit(o: { name: string; days: number[]; target: number }): string | null {
  if (!o.name.trim()) return 'Bitte gib der Gewohnheit einen Namen.';
  if (o.name.trim().length > 40) return 'Der Name ist zu lang (höchstens 40 Zeichen).';
  if (!o.days.length) return 'Wähle mindestens einen Wochentag.';
  if (!(Number.isInteger(o.target) && o.target >= 1 && o.target <= 20)) return 'Das Tagesziel muss zwischen 1 und 20 liegen.';
  return null;
}

/** Short, kind line for the top of the page. */
export function tallyLine(t: { done: number; total: number }): string {
  if (!t.total) return 'Heute ist nichts fällig';
  if (t.done >= t.total) return 'Alles geschafft – stark!';
  if (t.done === 0) return `${t.total} ${t.total === 1 ? 'Gewohnheit' : 'Gewohnheiten'} für heute`;
  return `Noch ${t.total - t.done} für heute`;
}
