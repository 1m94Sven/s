import { getClient } from '@/social/client';
import { publishProfile } from '@/social/api';
import { getSettings } from '@/db/repo/settings';
import { getPet } from '@/pet/repo';
import { levelInfo, lookTier } from '@/pet/model';
import { badgesOf, type ProfileLook } from './model';

const KEY = 'heben-profile-sync';

/** What goes online – badges, level and the Kettli look (none in clean mode). Nothing else. */
export async function profilePayload() {
  const [s, pet] = await Promise.all([getSettings(), getPet()]);
  const look: ProfileLook = s.cleanMode ? {} : { ...pet.equipped, tier: lookTier(pet) };
  return { visibility: s.profileVisibility ?? 'private', level: levelInfo(pet.xp).level, look, badges: badgesOf(pet) };
}

/**
 * Brings the online profile up to date (only signed in, only when something changed).
 * Best effort: offline or without an account nothing happens.
 */
export async function syncProfile(force = false): Promise<'published' | 'skipped'> {
  const c = getClient();
  if (!c) return 'skipped';
  const { data } = await c.auth.getSession();
  if (!data.session) return 'skipped';
  const p = await profilePayload();
  const key = `${data.session.user.id}|${JSON.stringify(p)}`;
  try {
    if (!force && localStorage.getItem(KEY) === key) return 'skipped';
  } catch {
    /* ignore */
  }
  await publishProfile(p.visibility, p.level, p.look, p.badges);
  try {
    localStorage.setItem(KEY, key);
  } catch {
    /* ignore */
  }
  return 'published';
}
