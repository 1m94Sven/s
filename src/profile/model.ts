import { CHALLENGES, claimedTier, type ChallengeId, type Tier } from '@/pet/model';

export type Visibility = 'private' | 'friends' | 'public';

export const VISIBILITY: { value: Visibility; label: string; text: string }[] = [
  { value: 'private', label: 'Privat', text: 'Nur du siehst dein Profil.' },
  { value: 'friends', label: 'Freunde', text: 'Deine bestätigten Freunde sehen dein Profil.' },
  { value: 'public', label: 'Öffentlich', text: 'Alle mit deinem Link oder deinem Benutzernamen sehen dein Profil – auch ohne Konto.' },
];

export interface ProfileBadge {
  id: ChallengeId;
  tier: Tier;
  /** month the tier was reached, YYYY-MM */
  month: string;
}

export interface ProfileLook {
  skin?: string;
  accessory?: string;
  background?: string;
  tier?: 0 | Tier;
}

const month = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/** Badges = highest reached tier per challenge, in the order of the challenge list. */
export function badgesOf(pet: { challenges?: Record<string, number>; challengeTiers?: Record<string, number[]> }): ProfileBadge[] {
  const out: ProfileBadge[] = [];
  for (const c of CHALLENGES) {
    const tier = claimedTier(c.id, pet.challenges, pet.challengeTiers);
    if (!tier) continue;
    const at = pet.challengeTiers?.[c.id]?.[tier - 1] ?? pet.challenges?.[c.id] ?? Date.now();
    out.push({ id: c.id, tier, month: month(at) });
  }
  return out;
}

/** Score for sorting / the header: Bronze 1, Silber 2, Gold 3 points. */
export const badgePoints = (badges: ProfileBadge[]) => badges.reduce((a, b) => a + b.tier, 0);

export function countByTier(badges: ProfileBadge[]): Record<Tier, number> {
  const r: Record<Tier, number> = { 1: 0, 2: 0, 3: 0 };
  for (const b of badges) r[b.tier]++;
  return r;
}

const MONTHS = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];
export function fmtMonth(m: string): string {
  const [y, mm] = m.split('-').map(Number);
  return `${MONTHS[mm - 1] ?? ''} ${y}`;
}

/** Link to a profile; carries the (public) server address so visitors need no setup. */
export function profileLink(username: string, server: { url: string; anonKey: string } | null, loc: { origin: string; pathname: string } = location): string {
  const hash = import.meta.env.MODE === 'artifact';
  const base = hash ? `${loc.origin}${loc.pathname}#` : `${loc.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}`;
  const q = server ? `?sb=${encodeURIComponent(server.url)}&key=${encodeURIComponent(server.anonKey)}` : '';
  return `${base}/u/${encodeURIComponent(username)}${q}`;
}
