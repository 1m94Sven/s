import clsx from 'clsx';
import { Kettli } from '@/pet/Kettli';
import { Avatar } from '@/components/social/Avatar';
import { Badge } from '@/pet/Badge';
import { CHALLENGES, tierInfo, type ChallengeId, type Tier } from '@/pet/model';
import { countByTier, fmtMonth, type ProfileBadge, type ProfileLook } from './model';

/**
 * The profile card: avatar (Kettli in its look, or initials), name, level and the badge collection.
 * Used for the own profile and for profiles of friends / strangers.
 */
export function ProfileView({
  name,
  handle,
  color = '#9BE21C',
  level,
  look,
  badges,
  showOpen = true,
}: {
  name: string;
  handle?: string | null;
  color?: string;
  level: number;
  look: ProfileLook | null;
  badges: ProfileBadge[];
  /** also show challenges without a badge yet (as outlines) */
  showOpen?: boolean;
}) {
  const byId = new Map(badges.map((b) => [b.id, b]));
  const counts = countByTier(badges);
  const hasLook = !!look && !!(look.skin || look.accessory || look.background);
  const list = showOpen ? CHALLENGES : CHALLENGES.filter((c) => byId.has(c.id));
  return (
    <div data-testid="profile-view">
      <section className="card flex items-center gap-4 p-4">
        <div className="shrink-0">
          {hasLook ? (
            <Kettli animated={false} size={84} level={level} mood="happy" skin={look!.skin} accessory={look!.accessory} background={look!.background ?? 'bg-none'} tier={look!.tier ?? 0} />
          ) : (
            <Avatar name={name || handle || '?'} color={color} size={72} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[19px] font-bold tracking-tight" data-testid="profile-name">
            {name || 'Ohne Namen'}
          </div>
          {handle && <div className="truncate text-[13px] text-muted">@{handle}</div>}
          <div className="mt-1 text-[12.5px] font-semibold text-muted">Level {level}</div>
          <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Abzeichen nach Stufe">
            {([3, 2, 1] as Tier[]).map((t) => (
              <span key={t} className="inline-flex items-center gap-1 rounded-full bg-elevated px-2 py-0.5 text-[11.5px] font-semibold">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: tierInfo(t).color }} />
                {counts[t]} {tierInfo(t).name}
              </span>
            ))}
          </div>
        </div>
      </section>

      <h2 className="mb-2 mt-5 px-1 text-[13.5px] font-semibold">
        Abzeichen <span className="font-medium text-muted">· {badges.length} von {CHALLENGES.length}</span>
      </h2>
      {list.length === 0 ? (
        <p className="card p-4 text-[13px] text-muted">Noch keine Abzeichen.</p>
      ) : (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5" data-testid="badges">
          {list.map((c) => {
            const b = byId.get(c.id as ChallengeId);
            return (
              <li key={c.id} className={clsx('card flex flex-col items-center px-1.5 pb-2.5 pt-3 text-center', !b && 'opacity-60')} data-testid={`badge-${c.id}`}>
                <Badge id={c.id} tier={b?.tier ?? 0} size={56} title={c.title} />
                <div className="mt-1.5 w-full truncate text-[11.5px] font-semibold leading-tight">{c.title}</div>
                <div className="text-[10.5px] leading-tight" style={{ color: b ? tierInfo(b.tier).dark : undefined }}>
                  {b ? (
                    <>
                      <span className="font-semibold">{tierInfo(b.tier).name}</span> · {fmtMonth(b.month)}
                    </>
                  ) : (
                    <span className="text-subtle">noch offen</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
