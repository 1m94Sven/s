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

/** Minutes of cardio that count as the day's workout (without a plan). */
export const CARDIO_COUNTS_MIN = 20;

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
  /** minutes of cardio logged today (walk, run, bike …) */
  cardioMinToday?: number;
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
  const cardio = i.cardioMinToday ?? 0;
  const s = finish({ ...base('steps'), progress: Math.min(1, steps / Math.max(1, i.stepGoal)), done: steps >= i.stepGoal, detail: `${fmt(steps)} / ${fmt(i.stepGoal)} Schritte` });
  let w: QuestStatus;
  if (i.plan?.kind === 'rest') {
    // rest day in the plan: active recovery instead of a workout
    const goal = Math.round(i.stepGoal * 0.6);
    const done = i.workoutsToday > 0 || cardio > 0 || steps >= goal;
    w = finish({ ...base('workout'), title: 'Ruhetag: aktiv erholen', progress: done ? 1 : Math.min(1, steps / Math.max(1, goal)), done, detail: done ? 'Erholt – morgen geht’s weiter!' : `Lockerer Spaziergang: ${fmt(steps)} / ${fmt(goal)} Schritte` });
  } else if (i.plan?.kind === 'train') {
    const done = i.workoutsToday > 0;
    w = finish({ ...base('workout'), title: `Plan: ${i.plan.name}`, progress: done ? 1 : 0, done, detail: done ? 'Plan-Einheit erledigt – stark!' : `Heute steht „${i.plan.name}“ in deinem Plan` });
  } else {
    // without a plan a cardio session of 20+ minutes counts as a workout, too
    const done = i.workoutsToday > 0 || cardio >= CARDIO_COUNTS_MIN;
    w = finish({ ...base('workout'), progress: done ? 1 : Math.min(0.95, cardio / CARDIO_COUNTS_MIN), done, detail: done ? 'Erledigt – stark!' : cardio > 0 ? `${cardio} / ${CARDIO_COUNTS_MIN} Min. Ausdauer` : 'Noch kein Workout heute' });
  }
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
  /** not for sale – unlocked by a one-off challenge */
  challenge?: ChallengeId;
}

export const ITEMS: ShopItem[] = [
  // colours – all free (gold from level 10, flame via challenge)
  { id: 'skin-classic', kind: 'skin', name: 'Klassik', price: 0, colors: ['#D8FF4A', '#8FD11A', '#F4FFD0'] },
  { id: 'skin-ocean', kind: 'skin', name: 'Ozean', price: 0, colors: ['#6FD6FF', '#2C86E0', '#E2F6FF'] },
  { id: 'skin-mint', kind: 'skin', name: 'Minze', price: 0, colors: ['#8EF0C8', '#1FAF7E', '#E3FFF3'] },
  { id: 'skin-lava', kind: 'skin', name: 'Lava', price: 0, colors: ['#FFA04D', '#E5432B', '#FFE8D2'] },
  { id: 'skin-bubblegum', kind: 'skin', name: 'Kaugummi', price: 0, colors: ['#FF9ED0', '#E6559F', '#FFE6F3'] },
  { id: 'skin-lilac', kind: 'skin', name: 'Flieder', price: 0, colors: ['#D3B4FF', '#8A55E8', '#F3EAFF'] },
  { id: 'skin-sand', kind: 'skin', name: 'Sand', price: 0, colors: ['#F3DDB0', '#C29A5B', '#FFF7E6'] },
  { id: 'skin-ghost', kind: 'skin', name: 'Nebel', price: 0, colors: ['#F2F5FA', '#B5C1D1', '#FFFFFF'] },
  { id: 'skin-night', kind: 'skin', name: 'Mitternacht', price: 0, colors: ['#8D8FF0', '#3B3C9A', '#E3E4FF'] },
  { id: 'skin-gold', kind: 'skin', name: 'Gold', price: 0, minLevel: 10, colors: ['#FFE16A', '#D99A12', '#FFF6D0'] },
  { id: 'skin-flame', kind: 'skin', name: 'Flamme', price: 0, challenge: 'streak7', colors: ['#FFE066', '#FF4D2E', '#FFF3C4'] },
  // accessories
  { id: 'acc-none', kind: 'accessory', name: 'Ohne', price: 0 },
  { id: 'acc-headband', kind: 'accessory', name: 'Stirnband', price: 60 },
  { id: 'acc-cap', kind: 'accessory', name: 'Cap', price: 100 },
  { id: 'acc-shades', kind: 'accessory', name: 'Sonnenbrille', price: 120 },
  { id: 'acc-headphones', kind: 'accessory', name: 'Kopfhörer', price: 150 },
  { id: 'acc-medal', kind: 'accessory', name: 'Medaille', price: 200, minLevel: 5 },
  { id: 'acc-crown', kind: 'accessory', name: 'Krone', price: 500, minLevel: 15 },
  { id: 'acc-friends', kind: 'accessory', name: 'Freundes-Herz', price: 0, gift: 'invite' },
  { id: 'acc-sweatbands', kind: 'accessory', name: 'Schweißbänder', price: 0, challenge: 'steps15k' },
  { id: 'acc-belt', kind: 'accessory', name: 'Hebergürtel', price: 0, challenge: 'workouts10' },
  { id: 'acc-dumbbell', kind: 'accessory', name: 'Mini-Hantel', price: 0, challenge: 'volume5t' },
  { id: 'acc-cape', kind: 'accessory', name: 'Heldenumhang', price: 0, challenge: 'workouts25' },
  // backgrounds
  { id: 'bg-none', kind: 'background', name: 'Schlicht', price: 0 },
  { id: 'bg-gym', kind: 'background', name: 'Gym', price: 100 },
  { id: 'bg-beach', kind: 'background', name: 'Strand', price: 150 },
  { id: 'bg-sunset', kind: 'background', name: 'Sonnenuntergang', price: 150 },
  { id: 'bg-space', kind: 'background', name: 'Weltall', price: 200, minLevel: 5 },
  { id: 'bg-mountain', kind: 'background', name: 'Bergpanorama', price: 0, challenge: 'hike10' },
  { id: 'bg-track', kind: 'background', name: 'Laufbahn', price: 0, challenge: 'run5' },
  { id: 'bg-forest', kind: 'background', name: 'Wald', price: 0, challenge: 'bike30' },
  { id: 'bg-lake', kind: 'background', name: 'Bergsee', price: 0, challenge: 'swim1' },
  { id: 'bg-sunrise', kind: 'background', name: 'Morgenrot', price: 0, challenge: 'early' },
];

export const itemById = (id: string) => ITEMS.find((i) => i.id === id);
/** Free for everyone from the start (no gift, challenge or level needed). */
export const FREE_ITEMS = ITEMS.filter((i) => i.price === 0 && !i.gift && !i.challenge && !i.minLevel).map((i) => i.id);

/** Can be worn right now: bought/unlocked, or free and the level is reached. */
export const isAvailable = (item: ShopItem, level: number, owned: string[]) =>
  owned.includes(item.id) || (item.price === 0 && !item.gift && !item.challenge && (!item.minLevel || level >= item.minLevel));
export const DEFAULT_EQUIPPED = { skin: 'skin-classic', accessory: 'acc-none', background: 'bg-none' } as const;

export type BuyCheck = { ok: true } | { ok: false; reason: string };

export function canBuy(item: ShopItem, coins: number, level: number, owned: string[]): BuyCheck {
  if (owned.includes(item.id)) return { ok: false, reason: 'Schon gekauft' };
  if (item.gift === 'invite') return { ok: false, reason: 'Geschenk fürs Einladen von Freunden' };
  if (item.challenge) return { ok: false, reason: `Challenge: ${challengeDef(item.challenge).title}` };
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

/* ---------------- one-off challenges (unlock looks) ---------------- */

export type ChallengeId = 'hike10' | 'run5' | 'bike30' | 'swim1' | 'steps15k' | 'streak7' | 'workouts10' | 'early' | 'volume5t' | 'workouts25';

export interface ChallengeDef {
  id: ChallengeId;
  title: string;
  text: string;
  target: number;
  /** thresholds for Bronze, Silber, Gold (Bronze = target) */
  tiers: [number, number, number];
  unit: string;
  /** shop item that is unlocked */
  reward: string;
  coins: number;
  /** how to make progress: record a route with GPS, or it happens automatically */
  via: 'cardio' | 'auto';
}

export const CHALLENGES: ChallengeDef[] = [
  { id: 'hike10', title: 'Gipfelstürmer', text: 'Eine Wanderung über mindestens 10 km, per GPS aufgezeichnet', target: 10, tiers: [10, 21, 42], unit: 'km', reward: 'bg-mountain', coins: 40, via: 'cardio' },
  { id: 'run5', title: 'Fünf am Stück', text: '5 km am Stück laufen, per GPS aufgezeichnet', target: 5, tiers: [5, 10, 21.1], unit: 'km', reward: 'bg-track', coins: 40, via: 'cardio' },
  { id: 'bike30', title: 'Waldrunde', text: 'Eine Radtour über 30 km, per GPS aufgezeichnet', target: 30, tiers: [30, 75, 150], unit: 'km', reward: 'bg-forest', coins: 40, via: 'cardio' },
  { id: 'swim1', title: 'Wasserratte', text: '1 km schwimmen, per GPS aufgezeichnet', target: 1, tiers: [1, 2.5, 5], unit: 'km', reward: 'bg-lake', coins: 40, via: 'cardio' },
  { id: 'steps15k', title: 'Schrittmaschine', text: '15.000 Schritte an einem Tag, gemessen vom Schrittzähler', target: 15000, tiers: [15000, 25000, 40000], unit: 'Schritte', reward: 'acc-sweatbands', coins: 30, via: 'auto' },
  { id: 'streak7', title: 'Eine Woche Feuer', text: '7 Tage in Folge aktiv: Training, aufgezeichnete Strecke oder Schrittziel', target: 7, tiers: [7, 30, 100], unit: 'Tage', reward: 'skin-flame', coins: 30, via: 'auto' },
  { id: 'workouts10', title: 'Dranbleiber', text: '10 Workouts ab 10 Minuten abschließen', target: 10, tiers: [10, 50, 150], unit: 'Workouts', reward: 'acc-belt', coins: 30, via: 'auto' },
  { id: 'early', title: 'Frühaufsteher', text: 'Ein Workout vor 7 Uhr morgens beginnen', target: 1, tiers: [1, 10, 50], unit: 'Workouts', reward: 'bg-sunrise', coins: 30, via: 'auto' },
  { id: 'volume5t', title: 'Fünf Tonnen', text: '5.000 kg Volumen in einem Workout bewegen', target: 5000, tiers: [5000, 10000, 20000], unit: 'kg', reward: 'acc-dumbbell', coins: 30, via: 'auto' },
  { id: 'workouts25', title: 'Stammgast', text: '25 Workouts ab 10 Minuten abschließen', target: 25, tiers: [25, 100, 250], unit: 'Workouts', reward: 'acc-cape', coins: 50, via: 'auto' },
];
export const challengeDef = (id: ChallengeId) => CHALLENGES.find((c) => c.id === id)!;

/* ---------------- tiers (Stufen) ---------------- */

export type Tier = 1 | 2 | 3;
export const TIERS: { tier: Tier; name: string; color: string; dark: string; light: string }[] = [
  { tier: 1, name: 'Bronze', color: '#C9803F', dark: '#8A4F1E', light: '#F2C08F' },
  { tier: 2, name: 'Silber', color: '#B9C2CC', dark: '#6E7884', light: '#F4F7FA' },
  { tier: 3, name: 'Gold', color: '#F2C230', dark: '#A8740A', light: '#FFF1B0' },
];
export const tierInfo = (t: Tier) => TIERS[t - 1];
/** Gains for reaching a tier (Bronze pays the challenge's own amount). */
export const TIER_COINS: Record<Tier, number | null> = { 1: null, 2: 60, 3: 100 };
export const tierCoins = (def: ChallengeDef, t: Tier) => TIER_COINS[t] ?? def.coins;

/** Highest tier reached so far (0 = none). Old saves only know the first claim. */
export function claimedTier(id: ChallengeId, claimed: Record<string, number> | undefined, tiers: Record<string, number[]> | undefined): 0 | Tier {
  const n = tiers?.[id]?.length ?? (claimed?.[id] ? 1 : 0);
  return Math.min(3, n) as 0 | Tier;
}

/** Tier of the look an item shows: the challenge tier for challenge looks, otherwise none. */
export function itemTier(itemId: string, claimed: Record<string, number> | undefined, tiers: Record<string, number[]> | undefined): 0 | Tier {
  const c = CHALLENGES.find((x) => x.reward === itemId);
  return c ? claimedTier(c.id, claimed, tiers) : 0;
}

/** Highest tier among the worn challenge looks – shown as halo and pin on Kettli. */
export function lookTier(pet: { equipped: { skin: string; accessory: string; background: string }; challenges?: Record<string, number>; challengeTiers?: Record<string, number[]> }): 0 | Tier {
  const e = pet.equipped;
  return Math.max(itemTier(e.skin, pet.challenges, pet.challengeTiers), itemTier(e.accessory, pet.challenges, pet.challengeTiers), itemTier(e.background, pet.challenges, pet.challengeTiers)) as 0 | Tier;
}

export interface ChallengeStats {
  /** longest single session in km per cardio type */
  longestKm: Partial<Record<'walk' | 'hike' | 'run' | 'bike' | 'swim' | 'other', number>>;
  bestSteps: number;
  bestStreak: number;
  workouts: number;
  earlyWorkouts: number;
  bestVolumeKg: number;
}

export interface ChallengeStatus extends ChallengeDef {
  value: number;
  /** progress towards the next tier (1 when everything is reached) */
  progress: number;
  /** Bronze reached (the look can be unlocked / is unlocked) */
  done: boolean;
  /** Bronze claimed – the look is owned */
  claimed: boolean;
  /** highest claimed tier */
  tier: 0 | Tier;
  /** next tier to reach, null when Gold is claimed */
  nextTier: Tier | null;
  /** threshold of the next tier (or of Gold) */
  goal: number;
  /** next tier reached but not claimed yet */
  ready: boolean;
}

export function challengeStatus(st: ChallengeStats, claimed: Record<string, number> | undefined, tiers?: Record<string, number[]>): ChallengeStatus[] {
  const value: Record<ChallengeId, number> = {
    hike10: st.longestKm.hike ?? 0,
    run5: st.longestKm.run ?? 0,
    bike30: st.longestKm.bike ?? 0,
    swim1: st.longestKm.swim ?? 0,
    steps15k: st.bestSteps,
    streak7: st.bestStreak,
    workouts10: st.workouts,
    early: st.earlyWorkouts,
    volume5t: st.bestVolumeKg,
    workouts25: st.workouts,
  };
  return CHALLENGES.map((c) => {
    const v = value[c.id];
    const tier = claimedTier(c.id, claimed, tiers);
    const nextTier = tier < 3 ? ((tier + 1) as Tier) : null;
    const goal = c.tiers[(nextTier ?? 3) - 1];
    const prev = tier > 0 && nextTier ? c.tiers[tier - 1] : 0;
    const progress = nextTier ? Math.max(0, Math.min(1, (v - prev) / (goal - prev))) : 1;
    return { ...c, value: v, progress, done: v >= c.tiers[0], claimed: tier >= 1, tier, nextTier, goal, ready: !!nextTier && v >= goal };
  });
}

/* ---------------- weeks ---------------- */

/** Monday of the week of `day` (YYYY-MM-DD). */
export function weekStartKey(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}
