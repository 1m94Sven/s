import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db/db';
import { initDatabase } from '@/db/init';
import { CHALLENGES, challengeStatus, claimedTier, itemTier, lookTier, type ChallengeStats } from '@/pet/model';
import { DEFAULT_PET, claimChallenge, getPet } from '@/pet/repo';
import { badgesOf, badgePoints, countByTier, fmtMonth, profileLink } from '@/profile/model';

const stats = (p: Partial<ChallengeStats> = {}): ChallengeStats => ({ longestKm: {}, bestSteps: 0, bestStreak: 0, workouts: 0, earlyWorkouts: 0, bestVolumeKg: 0, ...p });

describe('challenge tiers', () => {
  it('every challenge has three rising tiers starting at its target', () => {
    for (const c of CHALLENGES) {
      expect(c.tiers[0]).toBe(c.target);
      expect(c.tiers[1]).toBeGreaterThan(c.tiers[0]);
      expect(c.tiers[2]).toBeGreaterThan(c.tiers[1]);
    }
  });

  it('progress and readiness follow the next tier', () => {
    const fresh = challengeStatus(stats({ longestKm: { hike: 15 } }), {}).find((c) => c.id === 'hike10')!;
    expect(fresh).toMatchObject({ tier: 0, nextTier: 1, goal: 10, ready: true, done: true, claimed: false });
    const bronze = challengeStatus(stats({ longestKm: { hike: 15 } }), { hike10: 1 }).find((c) => c.id === 'hike10')!;
    // old saves (only `challenges`) count as Bronze
    expect(bronze).toMatchObject({ tier: 1, nextTier: 2, goal: 21, ready: false, claimed: true });
    expect(bronze.progress).toBeCloseTo((15 - 10) / (21 - 10));
    const gold = challengeStatus(stats({ longestKm: { hike: 50 } }), { hike10: 1 }, { hike10: [1, 2, 3] }).find((c) => c.id === 'hike10')!;
    expect(gold).toMatchObject({ tier: 3, nextTier: null, ready: false, progress: 1 });
  });

  it('item tier and look tier', () => {
    const pet = { equipped: { skin: 'skin-classic', accessory: 'acc-cape', background: 'bg-mountain' }, challenges: { hike10: 1, workouts25: 2 }, challengeTiers: { hike10: [1, 2] } };
    expect(itemTier('bg-mountain', pet.challenges, pet.challengeTiers)).toBe(2);
    expect(itemTier('acc-cape', pet.challenges, pet.challengeTiers)).toBe(1);
    expect(itemTier('acc-cap', pet.challenges, pet.challengeTiers)).toBe(0);
    expect(lookTier(pet)).toBe(2);
    expect(claimedTier('run5', pet.challenges, pet.challengeTiers)).toBe(0);
  });
});

describe('DB: claiming tiers', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await initDatabase();
    await db.pet.put(DEFAULT_PET());
  });

  it('Bronze unlocks, Silber and Gold upgrade and pay – each only once and in order', async () => {
    expect(await claimChallenge('hike10', stats({ longestKm: { hike: 50 } }))).toEqual({ item: 'Bergpanorama', coins: 40, tier: 1 });
    expect(await claimChallenge('hike10', stats({ longestKm: { hike: 50 } }))).toEqual({ item: 'Bergpanorama', coins: 60, tier: 2 });
    expect(await claimChallenge('hike10', stats({ longestKm: { hike: 30 } }))).toBeNull(); // Gold needs 42 km
    expect(await claimChallenge('hike10', stats({ longestKm: { hike: 50 } }))).toEqual({ item: 'Bergpanorama', coins: 100, tier: 3 });
    expect(await claimChallenge('hike10', stats({ longestKm: { hike: 99 } }))).toBeNull();
    const pet = await getPet();
    expect(pet.coins).toBe(200);
    expect(pet.challengeTiers?.hike10).toHaveLength(3);
    expect(lookTier(pet)).toBe(3);
    expect(badgesOf(pet)).toEqual([{ id: 'hike10', tier: 3, month: expect.stringMatching(/^\d{4}-\d{2}$/) }]);
  });

  it('old saves with only a Bronze claim can go on to Silber', async () => {
    await db.pet.update('pet', { challenges: { workouts10: new Date(2026, 4, 3).getTime() }, owned: [...DEFAULT_PET().owned, 'acc-belt'] });
    expect(badgesOf(await getPet())).toEqual([{ id: 'workouts10', tier: 1, month: '2026-05' }]);
    expect(await claimChallenge('workouts10', stats({ workouts: 60 }))).toMatchObject({ tier: 2 });
    expect((await getPet()).challengeTiers?.workouts10?.[0]).toBe(new Date(2026, 4, 3).getTime());
  });
});

describe('profile helpers', () => {
  it('counts, points, months and links', () => {
    const b = [
      { id: 'hike10' as const, tier: 3 as const, month: '2026-11' },
      { id: 'run5' as const, tier: 1 as const, month: '2026-03' },
    ];
    expect(countByTier(b)).toEqual({ 1: 1, 2: 0, 3: 1 });
    expect(badgePoints(b)).toBe(4);
    expect(fmtMonth('2026-11')).toBe('Nov. 2026');
    const link = profileLink('anna_1', { url: 'https://x.supabase.co', anonKey: 'sb_publishable_abc' }, { origin: 'https://app.heben.fitness', pathname: '/' });
    expect(link).toBe('https://app.heben.fitness/u/anna_1?sb=https%3A%2F%2Fx.supabase.co&key=sb_publishable_abc');
    expect(profileLink('anna_1', null, { origin: 'https://a.b', pathname: '/' })).toBe('https://a.b/u/anna_1');
  });
});
