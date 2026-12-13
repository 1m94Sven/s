import { db } from '@/db/db';
import type { PetState, QuestClaim } from '@/db/types';
import { addDays, dayKey } from '@/lib/day';
import { DEFAULT_EQUIPPED, DEFAULT_PET_NAME, FREE_ITEMS, LEVEL_UP_COINS, canBuy, isAvailable, itemById, challengeDef, challengeStatus, tierCoins, type ChallengeId, type Tier, type ChallengeStats, levelInfo, INVITE_GIFT, REDEEM_GIFT, isValidInviteCode, makeInviteCode, nextStreak, normalizeCode, partialReward, questDef, streakBonus, type QuestId } from './model';

export const DEFAULT_PET = (): PetState => ({
  id: 'pet',
  name: DEFAULT_PET_NAME,
  xp: 0,
  coins: 0,
  owned: [...FREE_ITEMS],
  equipped: { ...DEFAULT_EQUIPPED },
  streak: 0,
  lastActiveDay: null,
  createdAt: Date.now(),
  updatedAt: Date.now(),
});

export async function getPet(): Promise<PetState> {
  return (await db.pet.get('pet')) ?? DEFAULT_PET();
}

export interface ClaimResult {
  xp: number;
  coins: number;
  /** extra Gains for the streak (first claim of a day) */
  streakCoins: number;
  levelBefore: number;
  levelAfter: number;
  streak: number;
}

/**
 * Claims a quest reward for `date` (default today). The caller checks that the quest is done –
 * here we guarantee "once per quest and day" atomically, so double taps never pay twice.
 */
export async function claimQuest(quest: QuestId, date = dayKey(), opts: { partial?: boolean } = {}): Promise<ClaimResult | null> {
  return db.transaction('rw', db.pet, db.questClaims, async () => {
    const id = `${date}:${quest}`;
    if (await db.questClaims.get(id)) return null;
    if (quest === 'bonus') {
      if (opts.partial) return null;
      const mains = await db.questClaims.where('date').equals(date).filter((c) => c.quest !== 'bonus' && !c.partial).count();
      if (mains < 3) return null;
    }
    const pet = await getPet();
    const full = questDef(quest);
    // "Ich habe alles gegeben": tried hard, not reached → half the reward
    const def = opts.partial ? { ...full, ...partialReward(full) } : full;
    const firstToday = pet.lastActiveDay !== date;
    const streak = nextStreak(pet.streak, pet.lastActiveDay, date, addDays(date, -1));
    const streakCoins = firstToday ? streakBonus(streak) : 0;
    const levelBefore = levelInfo(pet.xp).level;
    const xp = pet.xp + def.xp;
    const levelAfter = levelInfo(xp).level;
    const coins = def.coins + streakCoins + (levelAfter - levelBefore) * LEVEL_UP_COINS;
    const claim: QuestClaim = { id, date, quest, xp: def.xp, coins, claimedAt: Date.now(), ...(opts.partial ? { partial: true } : {}) };
    await db.questClaims.put(claim);
    await db.pet.put({ ...pet, xp, coins: pet.coins + coins, streak, bestStreak: Math.max(pet.bestStreak ?? 0, streak), lastActiveDay: date, updatedAt: Date.now() });
    return { xp: def.xp, coins, streakCoins, levelBefore, levelAfter, streak };
  });
}

export async function buyItem(itemId: string): Promise<void> {
  await db.transaction('rw', db.pet, async () => {
    const pet = await getPet();
    const item = itemById(itemId);
    if (!item) throw new Error('Unbekannter Artikel');
    const check = canBuy(item, pet.coins, levelInfo(pet.xp).level, pet.owned);
    if (!check.ok) throw new Error(check.reason);
    const equipped = { ...pet.equipped, [item.kind]: item.id };
    await db.pet.put({ ...pet, coins: pet.coins - item.price, owned: [...pet.owned, item.id], equipped, updatedAt: Date.now() });
  });
}

export async function equipItem(itemId: string): Promise<void> {
  await db.transaction('rw', db.pet, async () => {
    const pet = await getPet();
    const item = itemById(itemId);
    if (!item || !isAvailable(item, levelInfo(pet.xp).level, pet.owned)) throw new Error('Noch nicht freigeschaltet');
    await db.pet.put({ ...pet, equipped: { ...pet.equipped, [item.kind]: item.id }, updatedAt: Date.now() });
  });
}

/* ---------------- invite friends ---------------- */

/** The own invite code – created once and kept. */
export async function getInviteCode(): Promise<string> {
  return db.transaction('rw', db.pet, async () => {
    const pet = await getPet();
    if (pet.inviteCode) return pet.inviteCode;
    const inviteCode = makeInviteCode();
    await db.pet.put({ ...pet, inviteCode, updatedAt: Date.now() });
    return inviteCode;
  });
}

/** Gift for inviting friends (first share): Gains + the "Freundes-Herz" accessory. Returns false if already received. */
export async function rewardInvite(): Promise<boolean> {
  return db.transaction('rw', db.pet, async () => {
    const pet = await getPet();
    if (pet.invitedAt) return false;
    const owned = pet.owned.includes('acc-friends') ? pet.owned : [...pet.owned, 'acc-friends'];
    await db.pet.put({ ...pet, coins: pet.coins + INVITE_GIFT, owned, invitedAt: Date.now(), updatedAt: Date.now() });
    return true;
  });
}

/** Redeem a friend's code once: welcome gift in Gains. Throws a German message when not possible. */
export async function redeemInviteCode(raw: string): Promise<number> {
  const code = normalizeCode(raw);
  if (!isValidInviteCode(code)) throw new Error('Dieser Code ist ungültig – bitte prüfen.');
  return db.transaction('rw', db.pet, async () => {
    const pet = await getPet();
    if (pet.redeemedCode) throw new Error('Du hast schon einen Freundes-Code eingelöst.');
    if (pet.inviteCode === code) throw new Error('Das ist dein eigener Code – teile ihn mit Freunden.');
    await db.pet.put({ ...pet, coins: pet.coins + REDEEM_GIFT, redeemedCode: code, updatedAt: Date.now() });
    return REDEEM_GIFT;
  });
}

/* ---------------- challenges ---------------- */

/**
 * Claims the next reached tier of a challenge. Bronze unlocks (and puts on) the look,
 * Silber and Gold upgrade it – every tier pays Gains.
 */
export async function claimChallenge(id: ChallengeId, stats: ChallengeStats): Promise<{ item: string; coins: number; tier: Tier } | null> {
  return db.transaction('rw', db.pet, async () => {
    const pet = await getPet();
    const st = challengeStatus(stats, pet.challenges, pet.challengeTiers).find((c) => c.id === id);
    if (!st || !st.ready || !st.nextTier) return null;
    const def = challengeDef(id);
    const item = itemById(def.reward)!;
    const tier = st.nextTier;
    const now = Date.now();
    const owned = pet.owned.includes(item.id) ? pet.owned : [...pet.owned, item.id];
    const before = pet.challengeTiers?.[id] ?? (pet.challenges?.[id] ? [pet.challenges[id]] : []);
    const coins = tierCoins(def, tier);
    await db.pet.put({
      ...pet,
      coins: pet.coins + coins,
      owned,
      equipped: { ...pet.equipped, [item.kind]: item.id },
      challenges: { ...(pet.challenges ?? {}), [id]: pet.challenges?.[id] ?? now },
      challengeTiers: { ...(pet.challengeTiers ?? {}), [id]: [...before, now].slice(0, 3) },
      updatedAt: now,
    });
    return { item: item.name, coins, tier };
  });
}
