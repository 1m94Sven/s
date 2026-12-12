import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Check, ChevronRight, Footprints, Swords, Timer, Trophy, Dumbbell, ListChecks } from 'lucide-react';
import { SectionTitle } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { useFeedback } from '@/components/ui/Feedback';
import { fmtNumber } from '@/lib/units';
import type { PetState } from '@/db/types';
import { Boss } from './Boss';
import { Kettli } from './Kettli';
import { BOSS_DAMAGE, BOSS_REWARD, CURRENCY, bossOfWeek, itemById, type ChallengeStats, type ChallengeStatus } from './model';
import { claimBossWin, claimChallenge } from './repo';
import { useBossWeek } from './hooks';
import { addDays } from '@/lib/day';

const PART_ICON = { sets: <Dumbbell size={14} />, steps: <Footprints size={14} />, cardio: <Timer size={14} />, quests: <ListChecks size={14} /> } as const;
const PART_RULE = { sets: `${BOSS_DAMAGE.set} pro Satz`, steps: `${BOSS_DAMAGE.steps100} pro 100 Schritte`, cardio: `${BOSS_DAMAGE.cardioMin} pro Minute`, quests: `${BOSS_DAMAGE.quest} pro Aufgabe` } as const;

/* ---------------- weekly boss ---------------- */

export function BossCard({ pet, onWin }: { pet: PetState; onWin: (texts: string[]) => void }) {
  const b = useBossWeek();
  const { toast } = useFeedback();
  const [hit, setHit] = useState(0);
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!b) return;
    if (last.current != null && b.total > last.current) setHit((h) => h + 1);
    last.current = b.total;
  }, [b]);
  if (!b) return null;
  const won = pet.bossWins?.includes(b.week) ?? false;
  const pct = b.left / b.hp;
  const nextBoss = bossOfWeek(addDays(b.week, 7));
  return (
    <>
      <SectionTitle area="pet">Wochen-Boss</SectionTitle>
      <section className="card overflow-hidden p-4" data-testid="boss-card" data-defeated={b.defeated ? 'true' : 'false'}>
        <div className="flex items-center gap-3">
          <div className="shrink-0">
            <Boss key={hit} boss={b.boss} hp={pct} size={118} hit={hit > 0} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-area-pet">{b.defeated ? 'Besiegt!' : `Noch ${b.daysLeft} ${b.daysLeft === 1 ? 'Tag' : 'Tage'}`}</div>
            <div className="text-[16px] font-bold leading-tight">{b.boss.name}</div>
            <p className="mt-0.5 text-[12px] leading-snug text-muted">{b.defeated ? 'Du hast ihn diese Woche in die Knie gezwungen.' : b.boss.text}</p>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-elevated" role="progressbar" aria-label="Lebenspunkte des Bosses" aria-valuemin={0} aria-valuemax={b.hp} aria-valuenow={b.left}>
              <div className={clsx('h-full rounded-full transition-[width] duration-700', pct > 0.35 ? 'bg-bad' : 'bg-warn')} style={{ width: `${Math.max(0, pct * 100)}%` }} />
            </div>
            <div className="num mt-1 text-[11.5px] text-muted" data-testid="boss-hp">
              {fmtNumber(b.left, 0)} / {fmtNumber(b.hp, 0)} HP
            </div>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-1.5">
          {b.parts.map((p) => (
            <div key={p.key} className="rounded-xl bg-elevated/70 px-2.5 py-2">
              <div className="flex items-center gap-1.5 text-[11px] text-muted">
                {PART_ICON[p.key as keyof typeof PART_ICON]} {p.label}
              </div>
              <div className="num flex items-baseline justify-between">
                <span className="text-[13.5px] font-bold">{fmtNumber(p.amount, 0)}</span>
                <span className={clsx('text-[12px] font-bold', p.damage > 0 ? 'text-bad' : 'text-subtle')}>−{fmtNumber(p.damage, 0)}</span>
              </div>
              <div className="text-[10px] text-subtle">{PART_RULE[p.key as keyof typeof PART_RULE]}</div>
            </div>
          ))}
        </div>
        {b.defeated && !won && (
          <Button
            variant="primary"
            block
            className="mt-3 animate-pop"
            icon={<Swords size={16} />}
            onClick={async () => {
              const g = await claimBossWin(b.week, b.total, b.hp);
              if (g) {
                onWin([`+${g} ${CURRENCY}`]);
                toast(`${b.boss.name} besiegt! +${g} ${CURRENCY}`, 'success');
              }
            }}
          >
            Sieg einsammeln · +{BOSS_REWARD} {CURRENCY}
          </Button>
        )}
        <p className="mt-3 text-[11px] text-subtle">
          {won ? `Belohnung eingesammelt. Nächste Woche wartet: ${nextBoss.name}.` : 'Jeder Satz, jeder Schritt, jede Ausdauer-Minute und jede Tagesaufgabe trifft den Boss. Er kommt jeden Montag neu.'}
          {(pet.bossWins?.length ?? 0) > 0 && ` Bisher besiegt: ${pet.bossWins!.length}.`}
        </p>
      </section>
    </>
  );
}

/* ---------------- one-off challenges ---------------- */

const fmtValue = (c: ChallengeStatus) => {
  const d = c.unit === 'km' ? 1 : 0;
  return `${fmtNumber(Math.min(c.value, c.target), d)} / ${fmtNumber(c.target, d)} ${c.unit}`;
};

export function ChallengesSection({ pet, level, data, onUnlock }: { pet: PetState; level: number; data: { stats: ChallengeStats; list: ChallengeStatus[] } | null; onUnlock: (texts: string[]) => void }) {
  const { toast } = useFeedback();
  const [all, setAll] = useState(false);
  if (!data) return null;
  const doneCount = data.list.filter((c) => c.claimed).length;
  // ready first, then open ones by progress, claimed last
  const list = [...data.list].sort((a, b) => Number(b.done && !b.claimed) - Number(a.done && !a.claimed) || Number(a.claimed) - Number(b.claimed) || b.progress - a.progress);
  return (
    <>
      <SectionTitle area="pet" action={<span className="text-[12px] font-semibold text-muted">{doneCount} / {data.list.length}</span>}>
        Challenges
      </SectionTitle>
      <p className="-mt-1 mb-2 px-1 text-[12px] text-muted">Einmalige Aufgaben – jede schaltet einen besonderen Look frei, den man nicht kaufen kann.</p>
      <div className="stagger space-y-2" data-testid="challenges">
        {(all ? list : list.slice(0, 4)).map((c) => {
          const item = itemById(c.reward)!;
          const ready = c.done && !c.claimed;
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
                </div>
                <div className="text-[11.5px] leading-snug text-muted">{c.text}</div>
                <div className="mt-1 text-[11px] text-subtle">
                  Belohnung: <span className="font-semibold text-fg">{item.name}</span> · +{c.coins} {CURRENCY}
                </div>
                {!c.claimed && (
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
                    aria-label={`${c.title} freischalten`}
                    onClick={async () => {
                      const r = await claimChallenge(c.id, data.stats);
                      if (r) {
                        onUnlock([r.item, `+${r.coins} ${CURRENCY}`]);
                        toast(`Challenge geschafft! ${r.item} freigeschaltet und angelegt`, 'success');
                      }
                    }}
                  >
                    Freischalten
                  </button>
                ) : !c.claimed && c.via === 'cardio' ? (
                  <Link to="/activity?cardio=1" className="flex items-center text-[11.5px] font-semibold text-muted hover:text-fg" aria-label={`${c.title}: Einheit eintragen`}>
                    Eintragen <ChevronRight size={14} />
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
