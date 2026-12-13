import type { Recap, RecapSlide } from '@/recap/model';

/**
 * Share cards for Instagram / WhatsApp stories: 1080 × 1920 images built from the weekly recap.
 * Each card shows ONE idea, big and calm, and carries the heben brand at the bottom.
 * Only cards with data are offered.
 */
export const CARD_W = 1080;
export const CARD_H = 1920;

export type CardId = 'week' | 'volume' | 'stats' | 'records' | 'steps' | 'kettli';

export interface CardDef {
  id: CardId;
  /** short name for the picker */
  name: string;
}

type Slide<K extends RecapSlide['kind']> = Extract<RecapSlide, { kind: K }>;

export interface ShareData {
  range: string;
  days: number;
  activeDays: number;
  active: { day: string; on: boolean }[];
  training?: Slide<'training'>;
  volume?: Slide<'volume'>;
  records?: Slide<'records'>;
  steps?: Slide<'steps'>;
  cardio?: Slide<'cardio'>;
}

export function shareData(recap: Recap): ShareData {
  const find = <K extends RecapSlide['kind']>(k: K) => recap.slides.find((s): s is Slide<K> => s.kind === k);
  const intro = find('intro');
  return {
    range: intro?.range ?? '',
    days: intro?.days ?? 7,
    activeDays: intro?.activeDays ?? 0,
    active: intro?.active ?? [],
    training: find('training'),
    volume: find('volume'),
    records: find('records'),
    steps: find('steps'),
    cardio: find('cardio'),
  };
}

/** Cards worth sharing for this data, in a sensible order. */
export function availableCards(d: ShareData, opts: { clean?: boolean } = {}): CardDef[] {
  const out: CardDef[] = [];
  if (d.activeDays > 0) out.push({ id: 'week', name: 'Woche' });
  if (d.volume && d.volume.kg > 0) out.push({ id: 'volume', name: 'Gewicht' });
  if (statLines(d).length >= 2) out.push({ id: 'stats', name: 'Zahlen' });
  if (d.records && d.records.count > 0) out.push({ id: 'records', name: 'Rekorde' });
  if (d.steps && d.steps.total > 0) out.push({ id: 'steps', name: 'Schritte' });
  if (!opts.clean && (d.training || d.activeDays > 0)) out.push({ id: 'kettli', name: 'Kettli' });
  return out;
}

const n0 = (v: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(v);
const n1 = (v: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(v);

/** Up to four headline numbers for the "Zahlen" card. */
export function statLines(d: ShareData, fmtKg: (kg: number) => string = (kg) => (kg >= 10_000 ? `${n1(kg / 1000)} t` : `${n0(kg)} kg`)): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  if (d.training)
    out.push({
      value: n0(d.training.workouts),
      label: d.training.workouts === 1 ? 'Workout' : 'Workouts',
    });
  const minutes = (d.training?.minutes ?? 0) + (d.cardio?.minutes ?? 0);
  if (minutes > 0) out.push(minutes >= 120 ? { value: `${n1(minutes / 60)} h`, label: 'in Bewegung' } : { value: n0(minutes), label: 'Minuten aktiv' });
  if (d.volume && d.volume.kg > 0) out.push({ value: fmtKg(d.volume.kg), label: 'bewegt' });
  if (d.steps && d.steps.total > 0) out.push({ value: n0(d.steps.total), label: 'Schritte' });
  else if (d.cardio && d.cardio.km > 0) out.push({ value: `${n1(d.cardio.km)} km`, label: 'Ausdauer' });
  if (out.length < 4 && d.records && d.records.count > 0)
    out.push({
      value: n0(d.records.count),
      label: d.records.count === 1 ? 'Rekord' : 'Rekorde',
    });
  return out.slice(0, 4);
}

/** A short, positive headline for the week (Kettli's speech bubble). */
export function weekHeadline(d: ShareData): string {
  const w = d.training?.workouts ?? 0;
  if (d.records && d.records.count > 0) return d.records.count === 1 ? 'Neuer Rekord diese Woche!' : `${d.records.count} neue Rekorde diese Woche!`;
  if (d.activeDays >= 6) return 'Fast jeden Tag aktiv!';
  if (w >= 3) return `${w} Workouts geschafft!`;
  if (d.activeDays >= 3) return `${d.activeDays} aktive Tage!`;
  return 'Wir bleiben dran!';
}

export const WEEKDAY_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const weekdayOf = (key: string) => {
  const [y, m, dd] = key.split('-').map(Number);
  return WEEKDAY_SHORT[new Date(y, m - 1, dd).getDay()];
};

/** File name for the saved image, e.g. heben-woche-2026-12-13.png */
export const cardFileName = (id: CardId, to: string) => `heben-${id === 'week' ? 'woche' : id}-${to}.png`;
