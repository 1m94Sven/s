import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, Lock, UserPlus } from 'lucide-react';
import { Logo } from '@/components/layout/Logo';
import { Button } from '@/components/ui/Button';
import { useFeedback } from '@/components/ui/Feedback';
import { applyInviteParams, getConfig } from '@/social/config';
import { getClient, resetClient } from '@/social/client';
import { getPublicProfile, sendFriendRequest, type PublicProfile } from '@/social/api';
import { CHALLENGES, type ChallengeId, type Tier } from '@/pet/model';
import { ProfileView } from './ProfileView';
import type { ProfileBadge } from './model';

const KNOWN = new Set<string>(CHALLENGES.map((c) => c.id));

/** Only what we know how to show – the server validates too, this is a second line. */
function cleanBadges(raw: PublicProfile['badges']): ProfileBadge[] {
  return (Array.isArray(raw) ? raw : [])
    .filter((b) => b && KNOWN.has(b.id) && [1, 2, 3].includes(b.tier) && /^\d{4}-\d{2}$/.test(b.month))
    .map((b) => ({ id: b.id as ChallengeId, tier: b.tier as Tier, month: b.month }));
}

/**
 * Someone's profile with badges – reachable by link (/u/name), also for visitors without
 * an account and without having gone through the onboarding.
 */
export default function PublicProfilePage() {
  const { username = '' } = useParams();
  const loc = useLocation();
  const { toast } = useFeedback();
  const [state, setState] = useState<{ s: 'loading' } | { s: 'nosrv'; err?: string } | { s: 'missing' } | { s: 'error'; msg: string } | { s: 'ok'; p: PublicProfile; signedIn: boolean }>({ s: 'loading' });
  const [requested, setRequested] = useState(false);

  useEffect(() => {
    let alive = true;
    const r = applyInviteParams(loc.search);
    if (r.applied) resetClient();
    if (!getConfig()) {
      setState({ s: 'nosrv', err: r.error });
      return;
    }
    setState({ s: 'loading' });
    void (async () => {
      try {
        const [p, session] = await Promise.all([getPublicProfile(username), getClient()!.auth.getSession()]);
        if (!alive) return;
        setState(p ? { s: 'ok', p, signedIn: !!session.data.session } : { s: 'missing' });
      } catch (e) {
        if (alive) setState({ s: 'error', msg: (e as Error).message });
      }
    })();
    return () => {
      alive = false;
    };
  }, [username, loc.search]);

  const p = state.s === 'ok' ? state.p : null;
  const look = p && (p.look.skin || p.look.accessory || p.look.background) ? { ...p.look, tier: ([0, 1, 2, 3].includes(p.look.tier ?? 0) ? p.look.tier : 0) as 0 | Tier } : null;

  return (
    <div className="page" data-testid="public-profile">
      <header className="mb-4 flex items-center gap-2">
        <Link to="/" className="grid h-10 w-10 place-items-center rounded-full bg-elevated" aria-label="Zur App">
          <ArrowLeft size={18} />
        </Link>
        <Logo size={28} />
        <span className="text-[15px] font-bold">heben</span>
        <span className="ml-1 text-[12.5px] text-muted">Profil</span>
      </header>

      {state.s === 'loading' && <div className="card h-40 animate-pulse" />}
      {state.s === 'nosrv' && (
        <div className="card p-5 text-[13.5px] text-muted">
          {state.err ?? 'Dieses Profil liegt auf einem Online-Server, mit dem diese App nicht verbunden ist. Öffne den vollständigen Link, den du bekommen hast.'}
        </div>
      )}
      {(state.s === 'missing' || state.s === 'error') && (
        <div className="card flex flex-col items-center p-6 text-center" data-testid="profile-missing">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-elevated">
            <Lock size={20} />
          </span>
          <div className="mt-3 text-[15px] font-semibold">Profil nicht sichtbar</div>
          <p className="mt-1 text-[13px] text-muted">{state.s === 'error' ? state.msg : `@${username} gibt es nicht, oder das Profil ist privat bzw. nur für Freunde sichtbar.`}</p>
        </div>
      )}
      {p && (
        <>
          <ProfileView name={p.display_name} handle={p.username} color={p.color} level={p.level} look={look} badges={cleanBadges(p.badges)} />
          <div className="mt-4 flex flex-wrap gap-2">
            {p.is_me ? (
              <span className="rounded-full bg-elevated px-3 py-2 text-[12.5px] font-semibold text-muted">Das ist dein Profil ({p.visibility === 'public' ? 'öffentlich' : p.visibility === 'friends' ? 'für Freunde' : 'privat'})</span>
            ) : p.is_friend ? (
              <span className="rounded-full bg-elevated px-3 py-2 text-[12.5px] font-semibold text-muted">Ihr seid befreundet</span>
            ) : state.s === 'ok' && state.signedIn ? (
              <Button
                variant="primary"
                icon={<UserPlus size={16} />}
                disabled={requested}
                onClick={async () => {
                  try {
                    await sendFriendRequest(p.username);
                    setRequested(true);
                    toast('Freundschaftsanfrage gesendet', 'success');
                  } catch (e) {
                    toast((e as Error).message, 'error');
                  }
                }}
              >
                {requested ? 'Anfrage gesendet' : 'Als Freund hinzufügen'}
              </Button>
            ) : (
              <Link to="/profile" className="rounded-full bg-elevated px-4 py-2.5 text-[13px] font-semibold">
                Eigenes Profil anlegen
              </Link>
            )}
          </div>
        </>
      )}
    </div>
  );
}
