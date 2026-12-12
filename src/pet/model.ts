/**
 * Kettli – the app's companion. A small kettlebell creature that grows when you complete
 * daily quests (steps, workout, calories). Its level is shown on its belly like the weight
 * marking of a kettlebell. Pure logic only (no DB) – easy to test.
 */

/* ---------------- currency & levels ---------------- */

export const CURRENCY = 'Gains';

/** XP needed to go from `level` to `level + 1` – grows slowly so early levels come quickly. */
export const xpForNext = (level: number) => 80 + 20 * level;

export function levelInfo(totalXp: number): { level: number; into: number; needed: number; pct: number } {
  let level = 1;
  let rest = Math.max(0, Math.floor(totalXp));
  while (rest >= xpForNext(level)) {
    rest -= xpForNext(level);
    level++;
  }
  const needed = xpForNext(level);
  return { level, into: rest, needed, pct: rest / needed };
}

export type Stage = 'baby' | 'junior' | 'athlete' | 'legend';
export const STAGES: { id: Stage; from: number; label: string }[] = [
  { id: 'baby', from: 1, label: 'Baby' },
  { id: 'junior', from: 5, label: 'Junior' },
  { id: 'athlete', from: 10, label: 'Athlet' },
  { id: 'legend', from: 20, label: 'Legende' },
];
export const stageOf = (level: number): Stage => [...STAGES].reverse().find((s) => level >= s.from)!.id;
export const nextStage = (level: number) => STAGES.find((s) => s.from > level) ?? null;

/** Reward for every level reached. */
export const LEVEL_UP_COINS = 20;

/* ---------------- daily quests ---------------- */

export type QuestId = 'steps' | 'workout' | 'kcal' | 'bonus';

export interface QuestDef {
  id: QuestId;
  title: string;
  xp: number;
  coins: number;
}

export const QUESTS: QuestDef[] = [
  { id: 'steps', title: 'Schrittziel erreichen', xp: 20, coins: 10 },
  { id: 'workout', title: 'Ein Workout absolvieren', xp: 30, coins: 15 },
  { id: 'kcal', title: 'Kalorienziel einhalten', xp: 20, coins: 10 },
  { id: 'bonus', title: 'Alle drei geschafft', xp: 15, coins: 25 },
];
export const questDef = (id: QuestId) => QUESTS.find((q) => q.id === id)!;

/** Calories count as "kept" within 90–105 % of the target. */
export const KCAL_MIN = 0.9;
export const KCAL_MAX = 1.05;

/** Share of the reward for "Ich habe alles gegeben" (quest tried but not reached). */
export const PARTIAL_SHARE = 0.5;
export const partialReward = (q: { xp: number; coins: number }) => ({ xp: Math.round(q.xp * PARTIAL_SHARE), coins: Math.round(q.coins * PARTIAL_SHARE) });

/** What the training plan (coach programme) says about today. */
export type PlanToday = { kind: 'train'; name: string } | { kind: 'rest' } | null;

export interface QuestInputs {
  /** today's entry of the training plan – the workout quest follows it */
  plan?: PlanToday;
  /** quests claimed with "alles gegeben" (half reward) */
  partial?: QuestId[];
  steps: number | null;
  stepGoal: number;
  workoutsToday: number;
  kcal: number;
  kcalTarget: number | null;
  claimed: QuestId[];
}

export interface QuestStatus {
  id: QuestId;
  title: string;
  /** 0..1 */
  progress: number;
  done: boolean;
  claimed: boolean;
  detail: string;
  xp: number;
  coins: number;
  /** claimed with "Ich habe alles gegeben" (half reward) */
  partial: boolean;
  /** "Ich habe alles gegeben" is offered (main quest, not done, not claimed) */
  canGiveAll: boolean;
}

const fmt = (n: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(n);

export function questStatus(i: QuestInputs): QuestStatus[] {
  const partial = i.partial ?? [];
  const base = (id: QuestId) => ({ ...questDef(id), claimed: i.claimed.includes(id), partial: partial.includes(id) });
  const finish = <T extends Omit<QuestStatus, 'canGiveAll'>>(q: T): QuestStatus => ({ ...q, canGiveAll: q.id !== 'bonus' && !q.done && !q.claimed });
  const steps = i.steps ?? 0;
  const s = finish({ ...base('steps'), progress: Math.min(1, steps / Math.max(1, i.stepGoal)), done: steps >= i.stepGoal, detail: `${fmt(steps)} / ${fmt(i.stepGoal)} Schritte` });
  let w: QuestStatus;
  if (i.plan?.kind === 'rest') {
    // rest day in the plan: active recovery instead of a workout
    const goal = Math.round(i.stepGoal * 0.6);
    const done = i.workoutsToday > 0 || steps >= goal;
    w = finish({ ...base('workout'), title: 'Ruhetag: aktiv erholen', progress: done ? 1 : Math.min(1, steps / Math.max(1, goal)), done, detail: done ? 'Erholt – morgen geht’s weiter!' : `Lockerer Spaziergang: ${fmt(steps)} / ${fmt(goal)} Schritte` });
  } else if (i.plan?.kind === 'train') {
    const done = i.workoutsToday > 0;
    w = finish({ ...base('workout'), title: `Plan: ${i.plan.name}`, progress: done ? 1 : 0, done, detail: done ? 'Plan-Einheit erledigt – stark!' : `Heute steht „${i.plan.name}“ in deinem Plan` });
  } else w = finish({ ...base('workout'), progress: i.workoutsToday > 0 ? 1 : 0, done: i.workoutsToday > 0, detail: i.workoutsToday > 0 ? 'Erledigt – stark!' : 'Noch kein Workout heute' });
  let k: QuestStatus;
  if (i.kcalTarget == null) k = finish({ ...base('kcal'), progress: 0, done: false, detail: 'Ernährungsprofil ausfüllen, um ein Ziel zu bekommen' });
  else {
    const r = i.kcal / i.kcalTarget;
    const done = r >= KCAL_MIN && r <= KCAL_MAX;
    const detail = r > KCAL_MAX ? `${fmt(i.kcal)} kcal – über dem Ziel` : `${fmt(i.kcal)} / ${fmt(i.kcalTarget)} kcal${done ? '' : ` (ab ${fmt(i.kcalTarget * KCAL_MIN)})`}`;
    k = finish({ ...base('kcal'), progress: Math.min(1, r / KCAL_MIN), done, detail });
  }
  const mains = [s, w, k];
  // the bonus needs all three really reached – "alles gegeben" does not count
  const full = mains.filter((q) => q.claimed && !q.partial).length;
  const bonus = finish({ ...base('bonus'), progress: full / 3, done: full === 3, detail: `${full} / 3 Aufgaben voll geschafft` });
  return [s, w, k, bonus];
}

/* ---------------- streak & mood ---------------- */

/** New streak after the first claim on `today` (yesterday active → +1, gap → restart at 1). */
export function nextStreak(streak: number, lastActiveDay: string | null, today: string, yesterday: string): number {
  if (lastActiveDay === today) return streak;
  if (lastActiveDay === yesterday) return streak + 1;
  return 1;
}

/** Extra Gains for the first claim of a day: one per streak day, capped. */
export const streakBonus = (streak: number) => Math.min(10, Math.max(0, streak));

export type Mood = 'ecstatic' | 'happy' | 'neutral' | 'sleepy' | 'sad';

export function moodOf(o: { claimedToday: number; daysSinceActive: number | null; hour: number }): Mood {
  if (o.claimedToday >= 3) return 'ecstatic';
  if (o.claimedToday >= 1) return 'happy';
  if (o.hour >= 22 || o.hour < 6) return 'sleepy';
  if (o.daysSinceActive == null || o.daysSinceActive <= 1) return 'neutral';
  if (o.daysSinceActive <= 3) return 'sleepy';
  return 'sad';
}

export const MOOD_LINES: Record<Mood, string[]> = {
  ecstatic: ['Alles geschafft – du bist eine Maschine! 💪', 'Heute sind wir unaufhaltsam!', 'Ich fühl mich 10 kg stärker!'],
  happy: ['Läuft bei uns! Weiter so.', 'Noch eine Aufgabe? Ich glaub an dich!', 'Das hat Spaß gemacht!'],
  neutral: ['Na, heben wir heute was?', 'Ich bin bereit, wenn du es bist!', 'Ein paar Schritte würden mir guttun …'],
  sleepy: ['Zzz … weck mich mit einem Workout.', 'Ich bin ein bisschen eingerostet …', '*gähn* Morgen wieder?'],
  sad: ['Ich vermisse unser Training …', 'Lass uns wieder anfangen – ganz locker.', 'Ein kleiner Spaziergang? Bitte?'],
};

/* ---------------- shop ---------------- */

export type ItemKind = 'skin' | 'accessory' | 'background';

export interface ShopItem {
  id: string;
  kind: ItemKind;
  name: string;
  price: number;
  /** minimum Kettli level to buy */
  minLevel?: number;
  /** skin colours: light, dark, belly */
  colors?: [string, string, string];
  /** not for sale – a gift (e.g. for inviting friends) */
  gift?: 'invite';
}

export const ITEMS: ShopItem[] = [
  // skins
  { id: 'skin-classic', kind: 'skin', name: 'Klassik', price: 0, colors: ['#D8FF4A', '#8FD11A', '#F4FFD0'] },
  { id: 'skin-ocean', kind: 'skin', name: 'Ozean', price: 80, colors: ['#6FD6FF', '#2C86E0', '#E2F6FF'] },
  { id: 'skin-lava', kind: 'skin', name: 'Lava', price: 120, colors: ['#FFA04D', '#E5432B', '#FFE8D2'] },
  { id: 'skin-bubblegum', kind: 'skin', name: 'Kaugummi', price: 120, colors: ['#FF9ED0', '#E6559F', '#FFE6F3'] },
  { id: 'skin-ghost', kind: 'skin', name: 'Nebel', price: 150, colors: ['#F2F5FA', '#B5C1D1', '#FFFFFF'] },
  { id: 'skin-night', kind: 'skin', name: 'Mitternacht', price: 180, colors: ['#8D8FF0', '#3B3C9A', '#E3E4FF'] },
  { id: 'skin-gold', kind: 'skin', name: 'Gold', price: 400, minLevel: 10, colors: ['#FFE16A', '#D99A12', '#FFF6D0'] },
  // accessories
  { id: 'acc-none', kind: 'accessory', name: 'Ohne', price: 0 },
  { id: 'acc-headband', kind: 'accessory', name: 'Stirnband', price: 60 },
  { id: 'acc-cap', kind: 'accessory', name: 'Cap', price: 100 },
  { id: 'acc-shades', kind: 'accessory', name: 'Sonnenbrille', price: 120 },
  { id: 'acc-headphones', kind: 'accessory', name: 'Kopfhörer', price: 150 },
  { id: 'acc-medal', kind: 'accessory', name: 'Medaille', price: 200, minLevel: 5 },
  { id: 'acc-crown', kind: 'accessory', name: 'Krone', price: 500, minLevel: 15 },
  { id: 'acc-friends', kind: 'accessory', name: 'Freundes-Herz', price: 0, gift: 'invite' },
  // backgrounds
  { id: 'bg-none', kind: 'background', name: 'Schlicht', price: 0 },
  { id: 'bg-gym', kind: 'background', name: 'Gym', price: 100 },
  { id: 'bg-beach', kind: 'background', name: 'Strand', price: 150 },
  { id: 'bg-sunset', kind: 'background', name: 'Sonnenuntergang', price: 150 },
  { id: 'bg-space', kind: 'background', name: 'Weltall', price: 200, minLevel: 5 },
];

export const itemById = (id: string) => ITEMS.find((i) => i.id === id);
export const FREE_ITEMS = ITEMS.filter((i) => i.price === 0 && !i.gift).map((i) => i.id);
export const DEFAULT_EQUIPPED = { skin: 'skin-classic', accessory: 'acc-none', background: 'bg-none' } as const;

export type BuyCheck = { ok: true } | { ok: false; reason: string };

export function canBuy(item: ShopItem, coins: number, level: number, owned: string[]): BuyCheck {
  if (owned.includes(item.id)) return { ok: false, reason: 'Schon gekauft' };
  if (item.gift === 'invite') return { ok: false, reason: 'Geschenk fürs Einladen von Freunden' };
  if (item.minLevel && level < item.minLevel) return { ok: false, reason: `Ab Level ${item.minLevel}` };
  if (coins < item.price) return { ok: false, reason: `Dir fehlen ${item.price - coins} ${CURRENCY}` };
  return { ok: true };
}

export const DEFAULT_PET_NAME = 'Kettli';

/* ---------------- invite friends ---------------- */

/** Gains for sharing your invite (once) and for redeeming a friend's code (once). */
export const INVITE_GIFT = 50;
export const REDEEM_GIFT = 50;

// no 0/O, 1/I/L – easy to read aloud
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const check = (body: string) => ALPHABET[[...body].reduce((t, c, i) => t + ALPHABET.indexOf(c) * (i + 3), 0) % ALPHABET.length];

/** 6-character code: 5 random characters + 1 check character (catches typos). */
export function makeInviteCode(rand: () => number = Math.random): string {
  let body = '';
  for (let i = 0; i < 5; i++) body += ALPHABET[Math.floor(rand() * ALPHABET.length)];
  return body + check(body);
}

export const normalizeCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '');

export function isValidInviteCode(raw: string): boolean {
  const c = normalizeCode(raw);
  return c.length === 6 && [...c].every((x) => ALPHABET.includes(x)) && check(c.slice(0, 5)) === c[5];
}
