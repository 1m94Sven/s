import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Eye, Lock, Search, Share2, ShieldCheck, Users } from 'lucide-react';
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader';
import { Segmented } from '@/components/ui/Segmented';
import { Button } from '@/components/ui/Button';
import { useFeedback } from '@/components/ui/Feedback';
import { Avatar } from '@/components/social/Avatar';
import { AuthForm, ProfileForm, ServerSetup } from '@/components/social/SocialSetup';
import { useSettings } from '@/hooks/useData';
import { updateSettings } from '@/db/repo/settings';
import { usePet } from '@/pet/hooks';
import { levelInfo, lookTier } from '@/pet/model';
import { useSocial } from '@/social/hooks';
import { getConfig } from '@/social/config';
import { listFriends, searchProfiles } from '@/social/api';
import type { FriendRow } from '@/social/types';
import { ProfileView } from './ProfileView';
import { VISIBILITY, badgesOf, profileLink, type Visibility } from './model';
import { syncProfile } from './sync';

/** Own profile: badge collection, who may see it, the link to share, and other people's profiles. */
export default function ProfilePage() {
  const settings = useSettings();
  const pet = usePet();
  const social = useSocial();
  const { toast } = useFeedback();
  const vis: Visibility = settings.profileVisibility ?? 'private';
  const ready = social.status === 'ready' ? social : null;

  // keep the online copy current whenever the page is opened (badges may have changed)
  useEffect(() => {
    if (ready) void syncProfile().catch(() => {});
  }, [ready?.profile.username]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!pet) return <div className="page" />;
  const level = levelInfo(pet.xp).level;
  const badges = badgesOf(pet);
  const name = ready?.profile.display_name || settings.userName || 'Du';

  const changeVisibility = async (v: Visibility) => {
    await updateSettings({ profileVisibility: v });
    if (!ready) return;
    try {
      await syncProfile(true);
      toast(v === 'private' ? 'Profil ist jetzt privat' : v === 'friends' ? 'Deine Freunde sehen jetzt dein Profil' : 'Dein Profil ist jetzt öffentlich', 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  const share = async () => {
    if (!ready) return;
    const url = profileLink(ready.profile.username, getConfig());
    try {
      if (navigator.share) await navigator.share({ title: `${name} auf heben`, text: 'Schau dir meine Abzeichen an', url });
      else {
        await navigator.clipboard.writeText(url);
        toast('Link kopiert', 'success');
      }
    } catch {
      /* cancelled */
    }
  };

  return (
    <div className="page">
      <PageHeader title="Profil" subtitle="Deine Abzeichen aus den Challenges" />
      <ProfileView
        name={name}
        handle={ready?.profile.username}
        color={ready?.profile.color}
        level={level}
        look={settings.cleanMode ? null : { ...pet.equipped, tier: lookTier(pet) }}
        badges={badges}
      />
      <p className="mt-2 px-1 text-[12px] leading-snug text-muted">
        Jede Challenge hat drei Stufen – <b>Bronze</b>, <b>Silber</b> und <b>Gold</b>. {settings.cleanMode ? 'Die Challenges findest du bei Kettli (im Clean-Modus ausgeblendet).' : <>Holen kannst du sie bei <Link to="/pet" className="font-semibold text-fg underline">Kettli</Link> unter „Challenges“.</>}
      </p>

      <SectionTitle>Wer darf dein Profil sehen?</SectionTitle>
      <section className="card p-4" data-testid="profile-visibility">
        <Segmented<Visibility> value={vis} onChange={(v) => void changeVisibility(v)} options={VISIBILITY.map((v) => ({ value: v.value, label: v.label }))} label="Sichtbarkeit" />
        <p className="mt-2.5 flex items-start gap-2 text-[12.5px] leading-snug text-muted">
          {vis === 'private' ? <Lock size={15} className="mt-0.5 shrink-0" /> : vis === 'friends' ? <Users size={15} className="mt-0.5 shrink-0" /> : <Eye size={15} className="mt-0.5 shrink-0" />}
          {VISIBILITY.find((v) => v.value === vis)!.text}
        </p>
        <p className="mt-2 flex items-start gap-2 rounded-xl bg-elevated/70 px-3 py-2.5 text-[12px] leading-snug text-muted">
          <ShieldCheck size={15} className="mt-0.5 shrink-0 text-good" />
          Geteilt werden nur Benutzername, Anzeigename, Level, {settings.cleanMode ? '' : 'Kettlis Look, '}deine Abzeichen mit Stufe und Monat. Nie Training, Gewicht, Ernährung, Schlaf, Schritte, Strecken oder deine E-Mail.
        </p>
        {ready && vis !== 'private' && (
          <div className="mt-3 flex gap-2">
            <Button variant="primary" icon={<Share2 size={16} />} onClick={() => void share()} data-testid="profile-share">
              Link teilen
            </Button>
            <Link to={`/u/${ready.profile.username}`} className="flex h-11 items-center rounded-full bg-elevated px-4 text-[13.5px] font-semibold">
              Wie andere es sehen
            </Link>
          </div>
        )}
      </section>

      <SectionTitle>Online</SectionTitle>
      {social.status === 'unconfigured' ? (
        <div data-testid="profile-online-setup">
          <p className="mb-2 px-1 text-[12.5px] leading-snug text-muted">Online-Profile sind noch nicht freigeschaltet. Bis dahin bleibt alles auf deinem Gerät.</p>
          <details className="group">
            <summary className="flex h-11 cursor-pointer list-none items-center gap-1.5 px-1 text-[12.5px] font-semibold text-muted [&::-webkit-details-marker]:hidden">
              Eigenen Server verbinden (für Fortgeschrittene) <ChevronDown size={15} className="transition-transform group-open:rotate-180" />
            </summary>
            <ServerSetup />
          </details>
        </div>
      ) : social.status === 'loading' ? (
        <div className="card h-24 animate-pulse" />
      ) : social.status === 'signedOut' ? (
        <AuthForm />
      ) : social.status === 'needsProfile' ? (
        <section className="card p-4">
          <ProfileForm userId={social.session.user.id} firstTime submitLabel="Profil anlegen" />
        </section>
      ) : (
        <section className="card flex items-center gap-3 p-4 text-[13px]">
          <Avatar name={ready!.profile.display_name} color={ready!.profile.color} size={36} />
          <div className="min-w-0 flex-1">
            <div className="font-semibold">Angemeldet als @{ready!.profile.username}</div>
            <div className="text-[12px] text-muted">Dein Profil wird automatisch aktualisiert, wenn du neue Stufen holst.</div>
          </div>
        </section>
      )}

      {social.status !== 'unconfigured' && <FindProfiles signedIn={!!ready} />}
    </div>
  );
}

function FindProfiles({ signedIn }: { signedIn: boolean }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<{ username: string; display_name: string; color: string; badge_count: number }[] | null>(null);
  const [friends, setFriends] = useState<FriendRow[]>([]);
  useEffect(() => {
    if (signedIn) void listFriends().then((f) => setFriends(f.filter((x) => x.status === 'accepted'))).catch(() => {});
  }, [signedIn]);
  useEffect(() => {
    const t = q.trim();
    if (t.replace(/^@/, '').length < 3) return setRes(null);
    const id = setTimeout(() => void searchProfiles(t).then(setRes).catch(() => setRes([])), 250);
    return () => clearTimeout(id);
  }, [q]);
  return (
    <>
      <SectionTitle>Profile ansehen</SectionTitle>
      <label className="card flex items-center gap-2 px-3">
        <Search size={16} className="text-subtle" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Benutzername suchen (ab 3 Zeichen)" className="h-11 flex-1 bg-transparent text-[14px] outline-none" aria-label="Benutzername suchen" />
      </label>
      {res && (
        <ul className="card mt-2 divide-y divide-line/50" data-testid="profile-search">
          {res.length === 0 && <li className="p-3 text-[12.5px] text-muted">Kein sichtbares Profil gefunden.</li>}
          {res.map((r) => (
            <PersonRow key={r.username} {...r} sub={`${r.badge_count} Abzeichen`} />
          ))}
        </ul>
      )}
      {friends.length > 0 && (
        <>
          <h3 className="mb-1.5 mt-4 px-1 text-[12.5px] font-semibold text-muted">Deine Freunde</h3>
          <ul className="card divide-y divide-line/50">
            {friends.map((f) => (
              <PersonRow key={f.user_id} username={f.username} display_name={f.display_name} color={f.color} sub={`@${f.username}`} />
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function PersonRow({ username, display_name, color, sub }: { username: string; display_name: string; color: string; sub: string }) {
  return (
    <li>
      <Link to={`/u/${username}`} className="flex items-center gap-3 p-3">
        <Avatar name={display_name} color={color} size={34} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13.5px] font-semibold">{display_name}</div>
          <div className="truncate text-[11.5px] text-muted">{sub}</div>
        </div>
      </Link>
    </li>
  );
}
