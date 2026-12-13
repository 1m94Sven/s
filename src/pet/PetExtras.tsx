import { useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Check, ChevronRight, Trophy } from 'lucide-react';
import { SectionTitle } from '@/components/ui/PageHeader';
import { useFeedback } from '@/components/ui/Feedback';
import { fmtNumber } from '@/lib/units';
import type { PetState } from '@/db/types';
import { Kettli } from './Kettli';
import { CURRENCY, itemById, tierCoins, tierInfo, type ChallengeStats, type ChallengeStatus } from './model';
import { TierDots } from './Badge';
import { claimChallenge } from './repo';
import { syncProfile } from '@/profile/sync';

/* ---------------- one-off challenges ---------------- */

const fmtValue = (c: ChallengeStatus) => {
  const d = c.unit === 'km' ? 1 : 0;
  return `${fmtNumber(Math.min(c.value, c.goal), d)} / ${fmtNumber(c.goal, d)} ${c.unit}`;
};

export function ChallengesSection({ pet, level, data, onUnlock }: { pet: PetState; level: number; data: { stats: ChallengeStats; list: ChallengeStatus[] } | null; onUnlock: (texts: string[]) => void }) {
  const { toast } = useFeedback();
  const [all, setAll] = useState(false);
  if (!data) return null;
  const doneCount = data.list.reduce((a, c) => a + c.tier, 0);
  // ready first, then open ones by progress, claimed last
  const list = [...data.list].sort((a, b) => Number(b.ready) - Number(a.ready) || Number(!!b.nextTier) - Number(!!a.nextTier) || b.progress - a.progress);
  return (
    <>
      <SectionTitle area="pet" action={<span className="text-[12px] font-semibold text-muted">{doneCount} / {data.list.length * 3} Stufen</span>}>
        Challenges
      </SectionTitle>
      <p className="-mt-1 mb-2 px-1 text-[12px] text-muted">Jede Challenge hat drei Stufen: Bronze schaltet einen Look frei, den man nicht kaufen kann – Silber und Gold werten ihn mit Glanz und Medaille auf. Es zählen nur aufgezeichnete Daten – GPS-Strecken, Schrittzähler und Workouts in der App, nichts von Hand Eingetragenes. Jede Stufe wird ein Abzeichen in deinem{' '}
        <Link to="/profile" className="font-semibold text-fg underline" data-testid="to-profile">
          Profil
        </Link>
        .
      </p>
      <div className="stagger space-y-2" data-testid="challenges">
        {(all ? list : list.slice(0, 4)).map((c) => {
          const item = itemById(c.reward)!;
          const ready = c.ready;
          const next = c.nextTier ? tierInfo(c.nextTier) : null;
          return (
            <div key={c.id} className={clsx('card flex items-center gap-3 p-3', ready && 'ring-2 ring-area-pet')} data-testid={`challenge-${c.id}`}>
              <div className="relative shrink-0">
                <Kettli
                  animated={false}
                  size={56}
                  level={level}
                  mood="happy"
                  skin={item.kind === 'skin' ? item.id : pet.equipped.skin}
                  accessory={item.kind === 'accessory' ? item.id : 'acc-none'}
                  background={item.kind === 'background' ? item.id : 'bg-none'}
                  tier={c.tier}
                  className={clsx(!c.claimed && !ready && 'opacity-50 grayscale')}
                />
                {c.claimed && (
                  <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-good text-white">
                    <Check size={12} />
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <Trophy size={13} className={c.claimed ? 'text-warn' : 'text-subtle'} />
                  <span className="truncate text-[13.5px] font-semibold">{c.title}</span>
                  <span className="ml-auto shrink-0">
                    <TierDots tier={c.tier} />
                  </span>
                </div>
                <div className="text-[11.5px] leading-snug text-muted">{c.text}</div>
                <div className="mt-1 text-[11px] text-subtle">
                  {!next ? (
                    <span className="font-semibold text-fg">Alle Stufen erreicht – {item.name} in Gold</span>
                  ) : c.nextTier === 1 ? (
                    <>
                      Belohnung: <span className="font-semibold text-fg">{item.name}</span> · +{c.coins} {CURRENCY}
                    </>
                  ) : (
                    <>
                      Nächste Stufe: <span className="font-semibold" style={{ color: next.dark }}>{next.name}</span> · {item.name} glänzt · +{tierCoins(c, c.nextTier!)} {CURRENCY}
                    </>
                  )}
                </div>
                {!!next && (
                  <>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-elevated">
                      <div className="h-full rounded-full bg-area-pet transition-[width] duration-700" style={{ width: `${Math.max(2, c.progress * 100)}%` }} />
                    </div>
                    <div className="num mt-0.5 text-[10.5px] text-subtle">{fmtValue(c)}</div>
                  </>
                )}
              </div>
              <div className="shrink-0">
                {ready ? (
                  <button
                    className="nav-pill nav-ink animate-pop rounded-full px-3 py-1.5 text-[12.5px] font-bold active:scale-95"
                    aria-label={`${c.title}: ${next?.name} holen`}
                    onClick={async () => {
                      const r = await claimChallenge(c.id, data.stats);
                      if (r) {
                        void syncProfile().catch(() => {}); // online profile shows the new badge
                        const name = tierInfo(r.tier).name;
                        onUnlock([`${name}: ${r.item}`, `+${r.coins} ${CURRENCY}`]);
                        toast(r.tier === 1 ? `${name} geschafft! ${r.item} freigeschaltet und angelegt` : `${name} geschafft! Dein ${r.item} glänzt jetzt in ${name}`, 'success');
                      }
                    }}
                  >
                    {next?.name} holen
                  </button>
                ) : !!next && c.via === 'cardio' ? (
                  <Link to="/track" className="flex items-center text-[11.5px] font-semibold text-muted hover:text-fg" aria-label={`${c.title}: Strecke aufzeichnen`}>
                    Aufzeichnen <ChevronRight size={14} />
                  </Link>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
      {list.length > 4 && (
        <button onClick={() => setAll((a) => !a)} className="mt-2 w-full rounded-2xl bg-elevated py-2.5 text-[12.5px] font-semibold text-muted hover:text-fg">
          {all ? 'Weniger anzeigen' : `Alle ${list.length} Challenges anzeigen`}
        </button>
      )}
    </>
  );
}
