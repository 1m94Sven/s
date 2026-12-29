import type { SetKind } from '@/db/types';

export interface SetKindInfo {
  id: SetKind;
  /** shown at the set instead of its number (null = the number) */
  short: string | null;
  label: string;
  hint: string;
  /** text colour, tinted background */
  text: string;
  bg: string;
}

export const SET_KINDS: SetKindInfo[] = [
  { id: 'normal', short: null, label: 'Arbeitssatz', hint: 'Dein normaler Satz im Zielbereich.', text: 'text-fg', bg: 'bg-fg/10' },
  { id: 'warmup', short: 'W', label: 'Aufwärmen', hint: 'Leicht zum Einstimmen. Zählt nicht für Volumen-Rekorde und Vorschläge.', text: 'text-warn', bg: 'bg-warn/15' },
  { id: 'drop', short: 'D', label: 'Dropsatz', hint: 'Direkt nach dem Satz weiter – ohne Pause, mit weniger Gewicht.', text: 'text-kind-drop', bg: 'bg-kind-drop/15' },
  {
    id: 'strip',
    short: 'S',
    label: 'Stripsatz',
    hint: 'Wie ein Dropsatz, nur mit der Stange: Scheiben abziehen und sofort weiter.',
    text: 'text-kind-strip',
    bg: 'bg-kind-strip/15',
  },
  {
    id: 'restpause',
    short: 'RP',
    label: 'Rest-Pause',
    hint: 'Bis kurz vors Versagen, 10–20 s durchatmen, mit gleichem Gewicht weiter.',
    text: 'text-kind-pause',
    bg: 'bg-kind-pause/15',
  },
  { id: 'myo', short: 'M', label: 'Myo-Reps', hint: 'Ein langer Satz, dann mehrere Mini-Sätze mit 3–5 Wdh. und sehr kurzer Pause.', text: 'text-kind-myo', bg: 'bg-kind-myo/15' },
  { id: 'failure', short: 'F', label: 'Bis Versagen', hint: 'So lange, bis keine saubere Wiederholung mehr geht.', text: 'text-bad', bg: 'bg-bad/15' },
  { id: 'partial', short: 'T', label: 'Teil-Wdh.', hint: 'Teilwiederholungen: nur ein Teil des Bewegungswegs.', text: 'text-kind-partial', bg: 'bg-kind-partial/15' },
  {
    id: 'negative',
    short: 'N',
    label: 'Negativ',
    hint: 'Betont langsam ablassen, 3–5 s – auch mit mehr Gewicht als sonst.',
    text: 'text-kind-negative',
    bg: 'bg-kind-negative/15',
  },
];

const BY_ID = new Map(SET_KINDS.map((k) => [k.id, k]));

/** Unknown kinds (backup from a newer version) are treated as a normal set. */
export const setKind = (k: SetKind | undefined): SetKindInfo => BY_ID.get(k ?? 'normal') ?? SET_KINDS[0];

/** Sets that say something about your strength: only they feed suggestions and records per set. */
export const isWorkKind = (k: SetKind | undefined): boolean => {
  const id = setKind(k).id;
  return id === 'normal' || id === 'failure';
};

/** Follows the set before it at once – no rest in between. */
export const isInstantKind = (k: SetKind | undefined): boolean => k === 'drop' || k === 'strip';

/** "3", "W", "D" … */
export const setTag = (k: SetKind | undefined, order: number): string => setKind(k).short ?? String(order + 1);

/** Quick phrases for the note of a set. */
export const NOTE_TAGS = ['Technik unsauber', 'Volle Tiefe', 'Zu schwer', 'Zu leicht', 'Mit Hilfe', 'Schwung genommen', 'Schmerz'];

/** Tap a phrase: adds it to the note, or takes it out again. */
export function toggleTag(note: string, tag: string): string {
  const parts = note
    .split(' · ')
    .map((x) => x.trim())
    .filter(Boolean);
  return (parts.includes(tag) ? parts.filter((x) => x !== tag) : [...parts, tag]).join(' · ');
}
