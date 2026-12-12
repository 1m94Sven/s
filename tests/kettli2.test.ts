import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db/db';
import { initDatabase } from '@/db/init';
import {
  BOSSES,
  BOSS_REWARD,
  CHALLENGES,
  FREE_ITEMS,
  ITEMS,
  bossDamage,
  bossHp,
  bossOfWeek,
  canBuy,
  challengeStatus,
  isAvailable,
  itemById,
  questStatus,
  weekStartKey,
  type ChallengeStats,
} from '@/pet/model';
import { DEFAULT_PET, claimBossWin, claimChallenge, claimQuest, equipItem, getPet } from '@/pet/repo';
import { cardioKcal, pace, waterGoalMl } from '@/cardio/model';
import { addCardio, addWater } from '@/cardio/repo';
import { backupDue } from '@/lib/backupReminder';
import { exportJSON, importJSON } from '@/db/repo/backup';

const stats = (o: Partial<ChallengeStats> = {}): ChallengeStats => ({ longestKm: {}, bestSteps: 0, bestStreak: 0, workouts: 0, earlyWorkouts: 0, bestVolumeKg: 0, bossWins: 0, ...o });

describe('Kettli looks', () => {
  it('all normal colours are free from the start; gold needs level 10; flame needs a challenge', () => {
    const skins = ITEMS.filter((i) => i.kind === 'skin');
    expect(skins.length).toBeGreaterThanOrEqual(10);
    for (const s of skins.filter((x) => !x.minLevel && !x.challenge)) expect(FREE_ITEMS).toContain(s.id);
    const gold = itemById('skin-gold')!;
    expect(isAvailable(gold, 9, [])).toBe(false);
    expect(isAvailable(gold, 10, [])).toBe(true);
    const flame = itemById('skin-flame')!;
    expect(isAvailable(flame, 30, [])).toBe(false);
    expect(isAvailable(flame, 1, ['skin-flame'])).toBe(true);
  });
  it('challenge looks cannot be bought', () => {
    const r = canBuy(itemById('bg-mountain')!, 9999, 50, []);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/Challenge: Gipfelstürmer/);
  });
  it('every challenge unlocks an existing item that is only available through it', () => {
    for (const c of CHALLENGES) expect(itemById(c.reward)?.challenge).toBe(c.id);
    expect(itemById('bg-mountain')?.name).toBe('Bergpanorama');
  });
});

describe('challenges', () => {
  it('a hike over 10 km unlocks the mountain background; 9.9 km does not', () => {
    const near = challengeStatus(stats({ longestKm: { hike: 9.9, run: 12 } }), {}).find((c) => c.id === 'hike10')!;
    expect(near.done).toBe(false);
    expect(near.progress).toBeCloseTo(0.99);
    const done = challengeStatus(stats({ longestKm: { hike: 10.4 } }), {}).find((c) => c.id === 'hike10')!;
    expect(done).toMatchObject({ done: true, claimed: false, reward: 'bg-mountain' });
  });
  it('a run does not count for the hike', () => {
    expect(challengeStatus(stats({ longestKm: { run: 20 } }), {}).find((c) => c.id === 'hike10')!.done).toBe(false);
  });
});

describe('weekly boss', () => {
  it('week starts on Monday; the boss is stable within a week and rotates', () => {
    expect(weekStartKey('2026-12-12')).toBe('2026-12-07'); // Saturday → Monday
    expect(weekStartKey('2026-12-07')).toBe('2026-12-07');
    expect(weekStartKey('2026-12-13')).toBe('2026-12-07'); // Sunday
    const ids = new Set(['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28'].map((w) => bossOfWeek(w).id));
    expect(ids.size).toBe(BOSSES.length);
  });
  it('reaching the weekly goal with normal steps defeats the boss, doing nothing does not', () => {
    const hp = bossHp({ weeklyGoal: 3, stepGoal: 10000 });
    expect(bossDamage({ sets: 0, steps: 14000, cardioMin: 0, quests: 0 }).total).toBeLessThan(hp);
    const good = bossDamage({ sets: 3 * 18, steps: 7 * 6000, cardioMin: 30, quests: 8 });
    expect(good.total).toBeGreaterThanOrEqual(hp);
    expect(good.parts.find((p) => p.key === 'sets')!.damage).toBe(540);
  });
});

describe('cardio & water', () => {
  it('kcal from MET × weight × hours, pace per km', () => {
    expect(cardioKcal('run', 60, 80)).toBe(784);
    expect(cardioKcal('hike', 30, null)).toBeNull();
    expect(pace(55, 10)).toBe('5:30 min/km');
    expect(pace(30, null)).toBeNull();
  });
  it('water goal from the programme, else 35 ml/kg within 2–4 l', () => {
    expect(waterGoalMl({ programL: 2.9 })).toBe(3000);
    expect(waterGoalMl({ weightKg: 84 })).toBe(3000);
    expect(waterGoalMl({ weightKg: 40 })).toBe(2000);
    expect(waterGoalMl({ weightKg: 150 })).toBe(4000);
    expect(waterGoalMl({})).toBe(2500);
  });
  it('20 minutes of cardio count as the workout quest without a plan, not on a plan training day', () => {
    const base = { steps: 0, stepGoal: 8000, workoutsToday: 0, kcal: 0, kcalTarget: null, claimed: [] };
    expect(questStatus({ ...base, cardioMinToday: 25 })[1].done).toBe(true);
    expect(questStatus({ ...base, cardioMinToday: 10 })[1].done).toBe(false);
    expect(questStatus({ ...base, cardioMinToday: 45, plan: { kind: 'train', name: 'Beine' } })[1].done).toBe(false);
    expect(questStatus({ ...base, cardioMinToday: 10, plan: { kind: 'rest' } })[1].done).toBe(true);
  });
  it('backup reminder: only with data, after 30 days, snooze for 7 days', () => {
    const now = Date.UTC(2026, 11, 12);
    const day = 86_400_000;
    expect(backupDue({ workouts: 2, now, last: null, snooze: null })).toBe(false);
    expect(backupDue({ workouts: 5, now, last: null, snooze: null })).toBe(true);
    expect(backupDue({ workouts: 5, now, last: now - 10 * day, snooze: null })).toBe(false);
    expect(backupDue({ workouts: 5, now, last: now - 31 * day, snooze: null })).toBe(true);
    expect(backupDue({ workouts: 5, now, last: null, snooze: now - 3 * day })).toBe(false);
  });
});

describe('DB: challenges, boss, cardio, water', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-12T12:00:00'));
    await db.delete();
    await db.open();
    await initDatabase();
    await db.pet.put(DEFAULT_PET());
  });

  it('claiming a challenge unlocks + equips the look and pays once; unfinished is refused', async () => {
    expect(await claimChallenge('hike10', stats({ longestKm: { hike: 8 } }))).toBeNull();
    const r = await claimChallenge('hike10', stats({ longestKm: { hike: 12 } }));
    expect(r).toEqual({ item: 'Bergpanorama', coins: 40 });
    const pet = await getPet();
    expect(pet.owned).toContain('bg-mountain');
    expect(pet.equipped.background).toBe('bg-mountain');
    expect(pet.coins).toBe(40);
    expect(await claimChallenge('hike10', stats({ longestKm: { hike: 12 } }))).toBeNull();
  });

  it('locked looks cannot be put on', async () => {
    await expect(equipItem('skin-gold')).rejects.toThrow(/freigeschaltet/);
    await expect(equipItem('acc-cape')).rejects.toThrow();
    await equipItem('skin-lilac');
    expect((await getPet()).equipped.skin).toBe('skin-lilac');
  });

  it('boss reward only when defeated, once per week', async () => {
    expect(await claimBossWin('2026-12-07', 500, 900)).toBeNull();
    expect(await claimBossWin('2026-12-07', 950, 900)).toBe(BOSS_REWARD);
    expect(await claimBossWin('2026-12-07', 950, 900)).toBeNull();
    expect((await getPet()).bossWins).toEqual(['2026-12-07']);
  });

  it('best streak is remembered', async () => {
    await claimQuest('steps', '2026-12-10');
    await claimQuest('steps', '2026-12-11');
    await claimQuest('steps', '2026-12-12');
    expect((await getPet()).bestStreak).toBe(3);
  });

  it('cardio is validated and saved with kcal; water never goes below 0', async () => {
    await expect(addCardio({ kind: 'hike', minutes: 0, km: 5, weightKg: 80 })).rejects.toThrow(/Dauer/);
    const s = await addCardio({ kind: 'hike', minutes: 150, km: 10.25, weightKg: 80 });
    expect(s).toMatchObject({ date: '2026-12-12', km: 10.25, kcal: 1200 });
    expect(await addWater(250)).toBe(250);
    expect(await addWater(-1000)).toBe(0);
  });

  it('cardio and water are part of the JSON backup', async () => {
    await addCardio({ kind: 'run', minutes: 30, km: 5, weightKg: 80 });
    await addWater(750);
    const json = await exportJSON();
    await db.cardio.clear();
    await db.water.clear();
    await importJSON(json);
    expect(await db.cardio.count()).toBe(1);
    expect((await db.water.get('2026-12-12'))?.ml).toBe(750);
  });
});
