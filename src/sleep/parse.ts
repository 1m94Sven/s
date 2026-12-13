/**
 * Reads sleep values from the text of a screenshot (Apple Health "Schlaf", also similar views of
 * Samsung Health, Fitbit, Garmin, Oura). Works on noisy OCR text: labels and values may be on the same
 * line or on the following one, German or English, "7 Std. 12 Min.", "7h 12m", "7:12 h", "432 min".
 */

export interface ParsedSleep {
  totalMin: number | null;
  inBedMin: number | null;
  awakeMin: number | null;
  remMin: number | null;
  coreMin: number | null;
  deepMin: number | null;
  bedtime: string | null;
  waketime: string | null;
  /** which values were actually found in the text (the rest was derived or is missing) */
  found: string[];
}

const H = String.raw`(?:std\.?|stunden?|stdn?\.?|hours?|hrs?\.?|h)`;
const M = String.raw`(?:min\.?|minuten|minutes?|mins?|m)`;
const DUR_HM = new RegExp(String.raw`(\d{1,2})\s*${H}\s*(?:(\d{1,2})\s*${M})?(?![a-zäöü])`, 'i');
const DUR_COLON = new RegExp(String.raw`\b(\d{1,2}):(\d{2})\s*${H}(?![a-zäöü])`, 'i');
const DUR_M = new RegExp(String.raw`\b(\d{1,3})\s*${M}(?![a-zäöü])`, 'i');
const TIME_RANGE = /\b([01]?\d|2[0-3])[:.]([0-5]\d)\s*(?:uhr)?\s*(?:[-–—~]|bis|to)\s*([01]?\d|2[0-3])[:.]([0-5]\d)/i;

/** first duration in a piece of text (minutes) */
export function parseDuration(text: string): number | null {
  const t = text.replace(/,/g, ' ');
  let m = DUR_COLON.exec(t);
  if (m) return +m[1] * 60 + +m[2];
  m = DUR_HM.exec(t);
  if (m) return +m[1] * 60 + (m[2] ? +m[2] : 0);
  m = DUR_M.exec(t);
  if (m) return +m[1];
  return null;
}

type Key = 'total' | 'inBed' | 'awake' | 'rem' | 'core' | 'deep';
/** label patterns – order matters: more specific first */
const LABELS: [Key, RegExp][] = [
  ['inBed', /(zeit\s*im\s*bett|im\s*bett|time\s*in\s*bed|in\s*bed)/i],
  ['total', /(zeit\s*im\s*schlaf|geschlafen|schlafdauer|time\s*asleep|total\s*sleep|asleep|gesamter?\s*schlaf)/i],
  ['deep', /(tiefschlaf|\btief\b|\bdeep\b)/i],
  ['rem', /(\brem\b|rem-schlaf)/i],
  ['core', /(\bkern\b|kernschlaf|\bcore\b|leichter?\s*schlaf|\bleicht\b|\blight\b)/i],
  ['awake', /(\bwach\b|wachphasen?|\bawake\b|wach\s*zeit)/i],
];

/** common OCR slips in digits ("O" for 0, "l"/"I" for 1) next to numbers */
function cleanOcr(text: string): string {
  return text
    .replace(/(\d)[oO](?=\s*(?:std|min|h\b|m\b))/gi, '$10')
    .replace(/\b[lI](\d)/g, '1$1')
    .replace(/(\d)[lI]\b/g, '$11')
    .replace(/[|]/g, ' ')
    .replace(/ /g, ' ');
}

export function parseSleepText(raw: string): ParsedSleep {
  const lines = cleanOcr(raw)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const v: Partial<Record<Key, number>> = {};
  const found: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const [key, re] of LABELS) {
      if (v[key] != null) continue;
      const m = re.exec(line);
      if (!m) continue;
      // value after the label on the same line, else on one of the next two lines
      const rest = line.slice(m.index + m[0].length);
      let d = parseDuration(rest);
      for (let k = 1; d == null && k <= 2 && i + k < lines.length; k++) {
        if (LABELS.some(([, r]) => r.test(lines[i + k]))) break; // the next line belongs to another label
        d = parseDuration(lines[i + k]);
      }
      if (d != null && d > 0 && d < 24 * 60) {
        v[key] = d;
        found.push(key);
      }
      break; // one label per line
    }
  }

  let bedtime: string | null = null;
  let waketime: string | null = null;
  const tr = TIME_RANGE.exec(lines.join(' '));
  if (tr) {
    bedtime = `${tr[1].padStart(2, '0')}:${tr[2]}`;
    waketime = `${tr[3].padStart(2, '0')}:${tr[4]}`;
    found.push('times');
  }

  // derive what is missing
  const stages = [v.rem, v.core, v.deep].filter((x): x is number => x != null);
  let total = v.total ?? (stages.length >= 2 ? stages.reduce((a, b) => a + b, 0) : null);
  let inBed = v.inBed ?? null;
  if (inBed == null && total != null && v.awake != null) inBed = total + v.awake;
  if (total == null && bedtime && waketime) {
    const span = spanMinutes(bedtime, waketime);
    total = v.awake != null ? span - v.awake : null;
    inBed = inBed ?? span;
  }
  if (total != null && (total < 30 || total > 18 * 60)) total = null;

  return { totalMin: total, inBedMin: inBed, awakeMin: v.awake ?? null, remMin: v.rem ?? null, coreMin: v.core ?? null, deepMin: v.deep ?? null, bedtime, waketime, found };
}

/** minutes from bedtime to wake time, across midnight */
export function spanMinutes(from: string, to: string): number {
  const [a, b] = from.split(':').map(Number);
  const [c, d] = to.split(':').map(Number);
  let m = c * 60 + d - (a * 60 + b);
  if (m <= 0) m += 24 * 60;
  return m;
}

/* ---------------- evaluation ---------------- */

export interface SleepValues {
  totalMin: number;
  inBedMin: number | null;
  awakeMin: number | null;
  remMin: number | null;
  coreMin: number | null;
  deepMin: number | null;
  bedtime: string | null;
  waketime: string | null;
}

export interface SleepAnalysis {
  score: number;
  label: string;
  efficiency: number | null;
  shares: { awake: number | null; rem: number | null; core: number | null; deep: number | null };
  summary: string[];
  tips: string[];
}

export const fmtMin = (min: number) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h} Std.${m ? ` ${m} Min.` : ''}` : `${m} Min.`;
};
const pct = (x: number) => `${Math.round(x * 100)} %`;
const band = (x: number, lo: number, hi: number, soft: number) => (x >= lo && x <= hi ? 1 : Math.max(0, 1 - (x < lo ? lo - x : x - hi) / soft));

/**
 * Score 0–100: duration (50), efficiency (20), deep (15) and REM share (15). Missing parts are left out
 * and the score is scaled to the parts that are known. Reference ranges for adults: 7–9 h sleep,
 * efficiency ≥ 85 %, deep ≈ 13–23 %, REM ≈ 20–25 % of sleep.
 */
export function analyzeSleep(s: SleepValues): SleepAnalysis {
  const parts: [number, number][] = [];
  const hours = s.totalMin / 60;
  parts.push([band(hours, 7, 9, 3), 50]);
  const inBed = s.inBedMin ?? (s.awakeMin != null ? s.totalMin + s.awakeMin : null);
  const efficiency = inBed ? Math.min(1, s.totalMin / inBed) : null;
  if (efficiency != null) parts.push([band(efficiency, 0.85, 1, 0.15), 20]);
  const stagesSum = (s.remMin ?? 0) + (s.coreMin ?? 0) + (s.deepMin ?? 0);
  const base = stagesSum > s.totalMin * 0.6 ? stagesSum : s.totalMin;
  const share = (x: number | null) => (x == null ? null : x / base);
  const shares = { awake: inBed && s.awakeMin != null ? s.awakeMin / inBed : null, rem: share(s.remMin), core: share(s.coreMin), deep: share(s.deepMin) };
  if (shares.deep != null) parts.push([band(shares.deep, 0.13, 0.23, 0.1), 15]);
  if (shares.rem != null) parts.push([band(shares.rem, 0.18, 0.28, 0.1), 15]);
  const max = parts.reduce((t, [, w]) => t + w, 0);
  const score = Math.round((parts.reduce((t, [f, w]) => t + f * w, 0) / max) * 100);
  const label = score >= 85 ? 'Sehr gut' : score >= 70 ? 'Gut' : score >= 50 ? 'Okay' : 'Ausbaufähig';

  const summary: string[] = [];
  summary.push(
    `${fmtMin(s.totalMin)} geschlafen – ${hours < 7 ? 'unter' : hours > 9 ? 'über' : 'im'} empfohlenen Bereich (7–9 Std.)${s.bedtime && s.waketime ? `, ${s.bedtime}–${s.waketime} Uhr` : ''}.`,
  );
  if (efficiency != null) summary.push(`Schlafeffizienz ${pct(efficiency)}${efficiency >= 0.85 ? ' – du schläfst zügig und durchgehend.' : ' – viel wache Zeit im Bett.'}`);
  if (shares.deep != null) summary.push(`Tiefschlaf ${pct(shares.deep)} ${shares.deep < 0.13 ? '(eher wenig, typisch 13–23 %)' : shares.deep > 0.23 ? '(viel – oft nach Schlafmangel oder hartem Training)' : '(im typischen Bereich)'}.`);
  if (shares.rem != null) summary.push(`REM ${pct(shares.rem)} ${shares.rem < 0.18 ? '(eher wenig, typisch 20–25 %)' : '(im typischen Bereich)'}.`);
  if (shares.awake != null && s.awakeMin != null) summary.push(`Wach: ${fmtMin(s.awakeMin)} (${pct(shares.awake)}).`);

  const tips: string[] = [];
  if (hours < 7) tips.push(`Versuche, ${Math.min(90, Math.round((7 - hours) * 60 / 15) * 15 || 15)} Min. früher ins Bett zu gehen – Muskelaufbau und Regeneration profitieren direkt.`);
  if (efficiency != null && efficiency < 0.85) tips.push('Bildschirm 1 Std. vor dem Schlafen weglegen und erst ins Bett gehen, wenn du müde bist.');
  if (shares.deep != null && shares.deep < 0.13) tips.push('Für mehr Tiefschlaf: kühles Schlafzimmer (16–19 °C), kein Alkohol am Abend, tagsüber bewegen.');
  if (shares.rem != null && shares.rem < 0.18) tips.push('Regelmäßige Schlafzeiten – auch am Wochenende – stabilisieren den REM-Schlaf.');
  if (s.bedtime) {
    const [h] = s.bedtime.split(':').map(Number);
    if (h >= 0 && h < 5) tips.push('Später als Mitternacht eingeschlafen: ein fester Abendrhythmus hilft, früher müde zu werden.');
  }
  if (hours > 9.5) tips.push('Sehr langer Schlaf – fühlst du dich trotzdem müde, kann sich ein ärztlicher Check lohnen.');
  if (!tips.length) tips.push('Sehr gute Nacht – ideale Voraussetzungen für die Regeneration.');
  return { score, label, efficiency, shares, summary, tips: tips.slice(0, 3) };
}
