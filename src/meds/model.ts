/** Medication plan: which dose is when, what is open, when is the next one. Pure logic, times are local. */
import type { Med, MedForm, MedLog } from '@/db/types';
import { addDays, dayKey, parseDay } from '@/lib/day';

export const FORMS: { id: MedForm; label: string; unit: string }[] = [
  { id: 'tablet', label: 'Tablette', unit: 'Tabletten' },
  { id: 'capsule', label: 'Kapsel', unit: 'Kapseln' },
  { id: 'drops', label: 'Tropfen', unit: 'Tropfen' },
  { id: 'injection', label: 'Spritze', unit: 'Spritzen' },
  { id: 'spray', label: 'Spray', unit: 'Hübe' },
  { id: 'cream', label: 'Creme', unit: 'Anwendungen' },
  { id: 'powder', label: 'Pulver', unit: 'Portionen' },
  { id: 'other', label: 'Sonstiges', unit: 'Stück' },
];
export const formOf = (id: MedForm) => FORMS.find((f) => f.id === id) ?? FORMS[FORMS.length - 1];

export const TIME_PRESETS = [
  { label: 'Morgens', time: '08:00' },
  { label: 'Mittags', time: '12:30' },
  { label: 'Abends', time: '18:00' },
  { label: 'Zur Nacht', time: '22:00' },
];

/** a dose stays open this long after its time, afterwards it counts as missed */
export const OPEN_MIN = 4 * 60;
/** stock warning */
export const LOW_DAYS = 7;

export type DoseStatus = 'taken' | 'skipped' | 'due' | 'upcoming' | 'missed';
export interface Dose {
  /** same id as the log entry */
  id: string;
  med: Med;
  date: string;
  time: string;
  at: number;
  status: DoseStatus;
  /** as needed – was never planned */
  extra: boolean;
}

export const doseId = (medId: string, date: string, time: string) => `${medId}:${date}:${time}`;

export function doseAt(date: string, time: string): number {
  const d = parseDay(date);
  const [h, m, s] = time.split(':').map(Number);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m, s || 0).getTime();
}

/** All doses of a day in order: planned ones and those that were taken as needed. */
export function dosesOn(meds: Med[], logs: MedLog[], date: string, now = Date.now()): Dose[] {
  const byId = new Map(logs.filter((l) => l.date === date).map((l) => [l.id, l]));
  const weekday = parseDay(date).getDay();
  const out: Dose[] = [];
  for (const med of meds) {
    const seen = new Set<string>();
    if (med.days.includes(weekday))
      for (const time of med.times) {
        const id = doseId(med.id, date, time);
        const at = doseAt(date, time);
        const log = byId.get(id);
        if (!log && at < med.since) continue; // the plan did not exist yet
        seen.add(id);
        const status: DoseStatus = log ? log.status : now < at ? 'upcoming' : now - at < OPEN_MIN * 60_000 ? 'due' : 'missed';
        out.push({ id, med, date, time, at, status, extra: false });
      }
    // logged at a time that is not (or no longer) in the plan
    for (const l of byId.values())
      if (l.medId === med.id && !seen.has(l.id)) out.push({ id: l.id, med, date, time: l.time, at: doseAt(date, l.time), status: l.status, extra: true });
  }
  return out.sort((a, b) => a.at - b.at || a.med.order - b.med.order);
}

/** Open doses right now – also those from shortly before midnight. */
export function openDoses(meds: Med[], logs: MedLog[], now = Date.now()): Dose[] {
  const today = dayKey(now);
  return [...dosesOn(meds, logs, addDays(today, -1), now), ...dosesOn(meds, logs, today, now)].filter((d) => d.status === 'due');
}

/** The coming doses from now on, at most `days` days ahead. */
export function upcoming(meds: Med[], logs: MedLog[], days: number, now = Date.now()): Dose[] {
  const today = dayKey(now);
  return Array.from({ length: days }, (_, i) => dosesOn(meds, logs, addDays(today, i), now))
    .flat()
    .filter((d) => d.status === 'upcoming');
}

export interface Slot {
  at: number;
  time: string;
  date: string;
  doses: Dose[];
}

/** Doses at the same time belong together: one row, one reminder. */
export function slots(doses: Dose[]): Slot[] {
  const out: Slot[] = [];
  for (const d of doses) {
    const last = out[out.length - 1];
    if (last && last.at === d.at) last.doses.push(d);
    else out.push({ at: d.at, time: d.time, date: d.date, doses: [d] });
  }
  return out;
}

/** "2 Std. 14 Min.", in the last hour "14:32" */
export function countdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s < 3600) return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const min = Math.ceil(s / 60);
  if (min >= 48 * 60) return `${Math.floor(min / 1440)} Tagen`;
  return `${Math.floor(min / 60)} Std.${min % 60 ? ` ${min % 60} Min.` : ''}`;
}

/** Days until the stock is used up; null without stock or without a plan. */
export function daysLeft(m: Med): number | null {
  if (m.stock == null) return null;
  const perWeek = m.times.length * m.days.length * m.perDose;
  return perWeek > 0 ? Math.floor((m.stock / perWeek) * 7) : null;
}

export function isLow(m: Med): boolean {
  if (m.stock == null) return false;
  const d = daysLeft(m);
  return d == null ? m.stock < m.perDose * 3 : d <= LOW_DAYS;
}

/** Share of the planned doses of the last 7 days that were taken; null = nothing planned yet. */
export function adherence(meds: Med[], logs: MedLog[], now = Date.now()): { taken: number; total: number } | null {
  const today = dayKey(now);
  const past = Array.from({ length: 7 }, (_, i) => dosesOn(meds, logs, addDays(today, -i), now))
    .flat()
    .filter((d) => !d.extra && (d.status === 'taken' || d.status === 'skipped' || d.status === 'missed'));
  return past.length ? { taken: past.filter((d) => d.status === 'taken').length, total: past.length } : null;
}

const DAY_NAMES = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export function planText(m: Med): string {
  if (!m.times.length) return 'Bei Bedarf';
  const days =
    m.days.length === 7
      ? 'Täglich'
      : [...m.days]
          .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
          .map((d) => DAY_NAMES[d])
          .join(', ');
  return `${days} · ${m.times.join(', ')} Uhr`;
}

export interface MedInput extends Pick<Med, 'name' | 'dose' | 'form' | 'color' | 'times' | 'days' | 'note' | 'stock' | 'perDose' | 'remind'> {}

export function validateMed(m: MedInput): string | null {
  if (!m.name.trim()) return 'Bitte gib einen Namen ein.';
  if (m.times.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) return 'Bitte prüfe die Uhrzeiten.';
  if (new Set(m.times).size !== m.times.length) return 'Eine Uhrzeit ist doppelt.';
  if (m.times.length && !m.days.length) return 'Bitte wähle mindestens einen Tag.';
  if (m.stock != null && !(m.stock >= 0 && m.stock <= 10000)) return 'Bitte prüfe den Vorrat.';
  if (!(m.perDose > 0 && m.perDose <= 1000)) return 'Bitte prüfe die Menge pro Einnahme.';
  return null;
}
