import { CARD_H, CARD_W, statLines, weekHeadline, weekdayOf, type CardId, type ShareData } from './cards';

/**
 * Canvas drawings of the share cards (1080 × 1920). Everything is drawn directly – no screenshots of the DOM –
 * so the images are sharp and look the same on every phone.
 * Story apps cover roughly the top and bottom 250 px with their own UI, so the content stays in between.
 */

export interface DrawOpts {
  /** formats kilograms in the user's unit (e.g. "12,4 t" or "27.300 lb") */
  fmtKg: (kg: number) => string;
  /** formats a record value ("100 kg × 5") */
  fmtRecord: (r: NonNullable<ShareData['records']>['list'][number]) => string;
  clean?: boolean;
  /** Kettli as an image (only for the Kettli card) */
  kettli?: CanvasImageSource | null;
  /** optional public link of the app, shown under the brand */
  url?: string;
}

const FONT = '"Inter Variable", Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const font = (weight: number, px: number) => `${weight} ${px}px ${FONT}`;
const n0 = (v: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(v);
const n1 = (v: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(v);

const LIME = '#9BE21C';
const INK = '#0E0F11';

/** Wait until the app font can be used on the canvas (it is bundled, so this is quick). */
export async function loadCardFonts(): Promise<void> {
  try {
    await Promise.all([400, 600, 800].map((w) => document.fonts.load(font(w, 100))));
  } catch {
    /* system font as fallback */
  }
}

interface Theme {
  /** gradient stops top-left → bottom-right */
  bg: string[];
  /** two soft light spots */
  glow: [string, string];
  ink: string;
  sub: string;
  accent: string;
  light: boolean;
}

const THEMES: Record<CardId, Theme> = {
  week: {
    bg: ['#0B0C0E', '#15200A', '#2F5205'],
    glow: ['rgba(155,226,28,0.35)', 'rgba(155,226,28,0.12)'],
    ink: '#FFFFFF',
    sub: 'rgba(255,255,255,0.62)',
    accent: LIME,
    light: false,
  },
  volume: {
    bg: ['#4A1606', '#C2410C', '#FB923C'],
    glow: ['rgba(255,214,170,0.45)', 'rgba(255,120,40,0.35)'],
    ink: '#FFFFFF',
    sub: 'rgba(255,255,255,0.75)',
    accent: '#FFE2C4',
    light: false,
  },
  stats: {
    bg: ['#F7F6F1', '#F1F0E8', '#E8EEDB'],
    glow: ['rgba(155,226,28,0.30)', 'rgba(255,255,255,0.9)'],
    ink: INK,
    sub: 'rgba(14,15,17,0.55)',
    accent: '#4D7C0F',
    light: true,
  },
  records: {
    bg: ['#140F03', '#5A3A06', '#B7860B'],
    glow: ['rgba(253,224,71,0.40)', 'rgba(253,224,71,0.15)'],
    ink: '#FFFFFF',
    sub: 'rgba(255,255,255,0.7)',
    accent: '#FDE047',
    light: false,
  },
  steps: {
    bg: ['#03222E', '#0E7490', '#22D3EE'],
    glow: ['rgba(165,243,252,0.45)', 'rgba(34,211,238,0.3)'],
    ink: '#FFFFFF',
    sub: 'rgba(255,255,255,0.75)',
    accent: '#CFFAFE',
    light: false,
  },
  kettli: {
    bg: ['#F4FCE3', '#DDF6B0', '#B5E86A'],
    glow: ['rgba(255,255,255,0.9)', 'rgba(155,226,28,0.35)'],
    ink: INK,
    sub: 'rgba(14,15,17,0.6)',
    accent: '#3F6212',
    light: true,
  },
};

/** calm, one-accent look for the clean mode */
const CLEAN: Theme = {
  bg: ['#0C0C0E', '#141416', '#1C1D20'],
  glow: ['rgba(255,255,255,0.08)', 'rgba(155,226,28,0.10)'],
  ink: '#FFFFFF',
  sub: 'rgba(255,255,255,0.58)',
  accent: LIME,
  light: false,
};

export function drawCard(ctx: CanvasRenderingContext2D, id: CardId, d: ShareData, o: DrawOpts): void {
  const t = o.clean && id !== 'kettli' ? CLEAN : THEMES[id];
  ctx.save();
  ctx.clearRect(0, 0, CARD_W, CARD_H);
  background(ctx, t);
  ctx.textBaseline = 'alphabetic';
  switch (id) {
    case 'week':
      weekCard(ctx, d, t);
      break;
    case 'volume':
      volumeCard(ctx, d, t, o);
      break;
    case 'stats':
      statsCard(ctx, d, t, o);
      break;
    case 'records':
      recordsCard(ctx, d, t, o);
      break;
    case 'steps':
      stepsCard(ctx, d, t);
      break;
    case 'kettli':
      kettliCard(ctx, d, t, o);
      break;
  }
  brand(ctx, t, o.url);
  ctx.restore();
}

/* ---------------- building blocks ---------------- */

function background(ctx: CanvasRenderingContext2D, t: Theme) {
  const g = ctx.createLinearGradient(0, 0, CARD_W * 0.6, CARD_H);
  t.bg.forEach((c, i) => g.addColorStop(i / (t.bg.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  blob(ctx, CARD_W * 0.92, CARD_H * 0.18, 640, t.glow[0]);
  blob(ctx, CARD_W * 0.05, CARD_H * 0.78, 720, t.glow[1]);
}

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, weight: number, px: number, color: string, align: CanvasTextAlign = 'center', spacing = 0) {
  ctx.font = font(weight, px);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  setSpacing(ctx, spacing);
  ctx.fillText(s, x, y);
  setSpacing(ctx, 0);
}

function setSpacing(ctx: CanvasRenderingContext2D, px: number) {
  if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px}px`;
}

/** Largest font size (≤ max) at which the text fits the width. */
function fit(ctx: CanvasRenderingContext2D, s: string, weight: number, max: number, width: number, min = 40): number {
  let px = max;
  ctx.font = font(weight, px);
  while (px > min && ctx.measureText(s).width > width) {
    px -= 4;
    ctx.font = font(weight, px);
  }
  return px;
}

/** Small upper-case line above the headline. */
function kicker(ctx: CanvasRenderingContext2D, s: string, y: number, t: Theme) {
  text(ctx, s.toUpperCase(), CARD_W / 2, y, 800, 34, t.accent, 'center', 7);
}

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The heben logo (same drawing as favicon.svg), size = edge length. */
export function drawLogo(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 512, size / 512);
  rrect(ctx, 0, 0, 512, 512, 116);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  rrect(ctx, 121, 112, 70, 300, 35);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 70;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D('M156 300c0-62 40-98 96-98s94 36 94 98v77'));
  const g = ctx.createLinearGradient(231, 104, 391, 140);
  g.addColorStop(0, '#9BE21C');
  g.addColorStop(1, '#5C9608');
  rrect(ctx, 231, 104, 160, 36, 18);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

/** The bare logo mark (the "h" with its lime bar, no tile) in the given colour; h = height of the glyph. */
function drawMark(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, color: string) {
  // glyph bounds inside the 512 grid: x 121…381, y 104…412
  const k = h / 308;
  ctx.save();
  ctx.translate(x - 121 * k, y - 104 * k);
  ctx.scale(k, k);
  rrect(ctx, 121, 112, 70, 300, 35);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 70;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D('M156 300c0-62 40-98 96-98s94 36 94 98v77'));
  const g = ctx.createLinearGradient(231, 104, 391, 140);
  g.addColorStop(0, '#9BE21C');
  g.addColorStop(1, '#5C9608');
  rrect(ctx, 231, 104, 160, 36, 18);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

/** Brand at the bottom: logo mark + wordmark, a quiet claim (or link) below – the advert for the app. */
function brand(ctx: CanvasRenderingContext2D, t: Theme, url?: string) {
  const base = 1606; // baseline of the wordmark
  const markH = 60;
  const markW = (260 / 308) * markH;
  const gap = 16;
  ctx.font = font(800, 62);
  setSpacing(ctx, -2);
  const nameW = ctx.measureText('heben').width;
  setSpacing(ctx, 0);
  const w = markW + gap + nameW;
  const x = (CARD_W - w) / 2;
  drawMark(ctx, x, base - markH + 2, markH, t.ink);
  text(ctx, 'heben', x + markW + gap, base, 800, 62, t.ink, 'left', -2);
  const claim = url ? url.replace(/^https?:\/\//, '').replace(/\/$/, '') : 'FITNESS & LIFESTYLE APP';
  text(ctx, claim, CARD_W / 2, base + 52, 600, 24, t.sub, 'center', url ? 0 : 5);
}

function range(ctx: CanvasRenderingContext2D, d: ShareData, y: number, t: Theme) {
  if (d.range) text(ctx, d.range, CARD_W / 2, y, 500, 38, t.sub);
}

/* ---------------- the cards ---------------- */

/** 5 / 7 days with a row of day dots. */
function weekCard(ctx: CanvasRenderingContext2D, d: ShareData, t: Theme) {
  kicker(ctx, 'Meine Woche', 340, t);
  range(ctx, d, 400, t);
  // big "5" with a quieter "/7"
  ctx.font = font(800, 440);
  const a = n0(d.activeDays);
  const aw = ctx.measureText(a).width;
  ctx.font = font(700, 170);
  const b = `/${d.days}`;
  const bw = ctx.measureText(b).width;
  const x0 = (CARD_W - aw - bw - 10) / 2;
  text(ctx, a, x0, 840, 800, 440, t.ink, 'left', -14);
  text(ctx, b, x0 + aw + 10, 840, 700, 170, t.sub, 'left', -4);
  text(ctx, d.activeDays === 1 ? 'Tag aktiv' : 'Tage aktiv', CARD_W / 2, 940, 700, 66, t.ink);

  // day dots (week only – a month would be too many)
  const days = d.active.slice(-7);
  const size = 104;
  const gap = 26;
  const total = days.length * size + (days.length - 1) * gap;
  let x = (CARD_W - total) / 2;
  const y = 1110;
  for (const day of days) {
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    if (day.on) {
      ctx.fillStyle = t.accent;
      ctx.fill();
      // check mark
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x + 32, y + 54);
      ctx.lineTo(x + 46, y + 68);
      ctx.lineTo(x + 73, y + 38);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.stroke();
    }
    text(ctx, weekdayOf(day.day), x + size / 2, y + size + 58, 600, 34, day.on ? t.ink : t.sub);
    x += size + gap;
  }
  const w = d.training?.workouts ?? 0;
  if (w > 0) text(ctx, w === 1 ? '1 Workout' : `${n0(w)} Workouts`, CARD_W / 2, 1400, 600, 44, t.sub);
}

/** Total lifted weight with a playful comparison. */
function volumeCard(ctx: CanvasRenderingContext2D, d: ShareData, t: Theme, o: DrawOpts) {
  const v = d.volume!;
  kicker(ctx, 'Diese Woche bewegt', 380, t);
  range(ctx, d, 440, t);
  const s = o.fmtKg(v.kg);
  const px = fit(ctx, s, 800, 300, 940);
  text(ctx, s, CARD_W / 2, 820, 800, px, t.ink, 'center', -8);
  if (v.thing) {
    text(ctx, 'Das ist so viel wie', CARD_W / 2, 1040, 500, 52, t.sub);
    const thing = `${n1(v.thing.count)} ${v.thing.label}`;
    const tp = fit(ctx, thing, 800, 96, 940);
    text(ctx, thing, CARD_W / 2, 1150, 800, tp, t.ink, 'center', -2);
  }
  const w = d.training?.workouts ?? 0;
  if (w > 0) text(ctx, `in ${w === 1 ? '1 Workout' : `${n0(w)} Workouts`}`, CARD_W / 2, 1340, 600, 44, t.accent);
}

/** Up to four big numbers, calm and typographic. */
function statsCard(ctx: CanvasRenderingContext2D, d: ShareData, t: Theme, o: DrawOpts) {
  kicker(ctx, 'Meine Woche in Zahlen', 360, t);
  range(ctx, d, 420, t);
  const lines = statLines(d, o.fmtKg);
  const cols = 2;
  const cellW = 420;
  const cellH = 330;
  const x0 = (CARD_W - cols * cellW) / 2;
  const y0 = 560;
  lines.forEach((l, i) => {
    const cx = x0 + (i % cols) * cellW + cellW / 2;
    const cy = y0 + Math.floor(i / cols) * cellH;
    const px = fit(ctx, l.value, 800, 150, cellW - 40, 60);
    text(ctx, l.value, cx, cy + 170, 800, px, t.ink, 'center', -4);
    text(ctx, l.label, cx, cy + 240, 500, 42, t.sub);
  });
  // thin cross between the cells
  ctx.strokeStyle = t.light ? 'rgba(14,15,17,0.1)' : 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 3;
  const rows = Math.ceil(lines.length / cols);
  ctx.beginPath();
  ctx.moveTo(CARD_W / 2, y0 + 40);
  ctx.lineTo(CARD_W / 2, y0 + rows * cellH - 40);
  if (rows > 1) {
    ctx.moveTo(x0 + 40, y0 + cellH);
    ctx.lineTo(x0 + cols * cellW - 40, y0 + cellH);
  }
  ctx.stroke();
}

/** Medal with the number of records and up to three exercises. */
function recordsCard(ctx: CanvasRenderingContext2D, d: ShareData, t: Theme, o: DrawOpts) {
  const r = d.records!;
  const list = r.list.slice(0, 3);
  // the block (kicker … last record) sits in the middle of the story safe zone
  const total = 680 + list.length * 168;
  const cy = Math.max(630, Math.round(300 + (1180 - total) / 2 + 330));
  kicker(ctx, 'Neue Bestleistung', cy - 270, t);
  range(ctx, d, cy - 210, t);
  // medal
  const cx = CARD_W / 2;
  ctx.fillStyle = 'rgba(253,224,71,0.18)';
  ctx.beginPath();
  ctx.arc(cx, cy, 150, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(cx - 110, cy - 110, cx + 110, cy + 110);
  g.addColorStop(0, '#FFF3B0');
  g.addColorStop(0.5, '#F2C230');
  g.addColorStop(1, '#A8740A');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 112, 0, Math.PI * 2);
  ctx.fill();
  star(ctx, cx, cy, 62, 27, '#FFFBEA');
  const count = r.count === 1 ? 'Neuer Rekord' : `${n0(r.count)} neue Rekorde`;
  const px = fit(ctx, count, 800, 110, 940);
  text(ctx, count, cx, cy + 280, 800, px, t.ink, 'center', -3);
  let y = cy + 370;
  for (const rec of list) {
    rrect(ctx, 110, y, CARD_W - 220, 150, 44);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.stroke();
    text(ctx, clip(ctx, rec.name, 600, 40, CARD_W - 320), cx, y + 60, 600, 38, t.sub);
    const val = o.fmtRecord(rec);
    text(ctx, val, cx, y + 122, 800, fit(ctx, val, 800, 56, CARD_W - 320), t.accent);
    y += 168;
  }
}

function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, r: number, color: string) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r : R;
    ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/** Cuts a text with "…" to the width. */
function clip(ctx: CanvasRenderingContext2D, s: string, weight: number, px: number, width: number): string {
  ctx.font = font(weight, px);
  if (ctx.measureText(s).width <= width) return s;
  let out = s;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > width) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}

/** Weekly steps with the distance. */
function stepsCard(ctx: CanvasRenderingContext2D, d: ShareData, t: Theme) {
  const s = d.steps!;
  kicker(ctx, 'Schritte diese Woche', 380, t);
  range(ctx, d, 440, t);
  const v = n0(s.total);
  const px = fit(ctx, v, 800, 260, 960);
  text(ctx, v, CARD_W / 2, 790, 800, px, t.ink, 'center', -8);
  text(ctx, `≈ ${n1(s.km)} km`, CARD_W / 2, 920, 700, 72, t.accent);
  // path of footprints-like dots
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 9; i++) {
    const x = 220 + i * 80;
    const y = 1060 + Math.sin(i * 0.9) * 26;
    ctx.beginPath();
    ctx.ellipse(x, y + (i % 2 ? 18 : -18), 15, 22, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (s.thing) {
    text(ctx, 'Das sind', CARD_W / 2, 1230, 500, 50, t.sub);
    const thing = `${n1(s.thing.count)} ${s.thing.label}`;
    text(ctx, thing, CARD_W / 2, 1320, 800, fit(ctx, thing, 800, 84, 940), t.ink);
  } else {
    text(ctx, `Ø ${n0(s.perDay)} pro Tag`, CARD_W / 2, 1280, 600, 54, t.sub);
  }
}

/** Kettli with a speech bubble – the mascot as the face of the app. */
function kettliCard(ctx: CanvasRenderingContext2D, d: ShareData, t: Theme, o: DrawOpts) {
  kicker(ctx, 'Meine Woche mit Kettli', 330, t);
  // speech bubble
  const head = weekHeadline(d);
  const px = fit(ctx, head, 800, 76, 820, 48);
  ctx.font = font(800, px);
  const bw = Math.min(940, ctx.measureText(head).width + 120);
  const bx = (CARD_W - bw) / 2;
  const by = 420;
  const bh = 170;
  rrect(ctx, bx, by, bw, bh, 64);
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(63,98,18,0.25)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 12;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.beginPath();
  ctx.moveTo(CARD_W / 2 - 34, by + bh - 2);
  ctx.lineTo(CARD_W / 2, by + bh + 46);
  ctx.lineTo(CARD_W / 2 + 34, by + bh - 2);
  ctx.closePath();
  ctx.fill();
  text(ctx, head, CARD_W / 2, by + bh / 2 + px * 0.36, 800, px, INK, 'center', -1);
  if (o.kettli) {
    const w = 700;
    const h = (w * 220) / 200;
    ctx.drawImage(o.kettli, (CARD_W - w) / 2, 660, w, h);
  }
  const sub = d.activeDays > 0 ? `${n0(d.activeDays)} von ${d.days} Tagen aktiv` : d.range;
  text(ctx, sub, CARD_W / 2, 1480, 600, 46, t.sub);
}

/** Renders a card into a new canvas and returns it as PNG. */
export async function cardBlob(id: CardId, d: ShareData, o: DrawOpts): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  drawCard(c.getContext('2d')!, id, d, o);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Bild konnte nicht erstellt werden'))), 'image/png'));
}
