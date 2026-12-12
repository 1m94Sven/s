import { useMemo, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getLastPerformance } from '@/db/repo/workouts';
import { adviseNext, type LastSet } from './progression';
import clsx from 'clsx';
import { ChevronDown, Droplets, Flame, HeartPulse, Info, Moon, Play, Repeat, Timer, TrendingUp } from 'lucide-react';
import { useExerciseMap, useExerciseName } from '@/hooks/useData';
import { Segmented } from '@/components/ui/Segmented';
import { formatClock } from '@/lib/time';
import { fmtNumber, fmtWeight } from '@/lib/units';
import { useSettings } from '@/hooks/useData';
import { ExerciseInfoSheet } from '@/components/exercises/ExerciseInfoSheet';
import { INTENSITY_LABEL } from './generator';
import { WEEKDAY_LONG } from './repo';
import type { ProgramResult } from './types';

type Tab = 'training' | 'cardio' | 'food' | 'recovery';

/** Programme overview with four tabs. `onSwap`/`onStart` are optional (preview vs. applied programme). */
export function ProgramView({
  result,
  onSwap,
  onStart,
  startDisabled,
}: {
  result: ProgramResult;
  onSwap?: (dayIndex: number, exIndex: number, exerciseId: string) => void;
  onStart?: (dayIndex: number) => void;
  startDisabled?: boolean;
}) {
  const [tab, setTab] = useState<Tab>('training');
  return (
    <div>
      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'training', label: 'Training' },
          { value: 'cardio', label: 'Cardio' },
          { value: 'food', label: 'Ernährung' },
          { value: 'recovery', label: 'Erholung' },
        ]}
        label="Bereich"
      />
      <div key={tab} className="mt-3 animate-rise">
        {tab === 'training' && <TrainingTab r={result} onSwap={onSwap} onStart={onStart} startDisabled={startDisabled} />}
        {tab === 'cardio' && <CardioTab r={result} />}
        {tab === 'food' && <FoodTab r={result} />}
        {tab === 'recovery' && <RecoveryTab r={result} />}
      </div>
    </div>
  );
}

function Why({ items }: { items: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="card p-3.5">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 text-left text-[13px] font-semibold" aria-expanded={open}>
        <Info size={15} className="text-muted" /> Warum dieser Plan?
        <ChevronDown size={15} className={clsx('ml-auto text-subtle transition', open && 'rotate-180')} />
      </button>
      {open && (
        <ul className="mt-2 space-y-1.5">
          {items.map((w) => (
            <li key={w} className="flex gap-2 text-[12.5px] leading-snug text-muted">
              <span className="nav-dot chip-train mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" />
              {w}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function TrainingTab({ r, onSwap, onStart, startDisabled }: { r: ProgramResult; onSwap?: (d: number, e: number, id: string) => void; onStart?: (d: number) => void; startDisabled?: boolean }) {
  const exMap = useExerciseMap();
  const name = useExerciseName();
  const settings = useSettings();
  const [info, setInfo] = useState<string | null>(null);
  const ids = useMemo(() => [...new Set(r.days.flatMap((d) => d.exercises.map((e) => e.exerciseId)))], [r]);
  // last performance per exercise → concrete "next time" weight
  const lastById = useLiveQuery(async () => {
    const out: Record<string, LastSet[]> = {};
    for (const id of ids) {
      const l = await getLastPerformance(id);
      if (l) out[id] = l.sets;
    }
    return out;
  }, [ids.join()]);
  const maxSets = Math.max(1, ...r.weeklySets.map((w) => w.sets));
  // wait for the exercise names (avoids a flash of "Unbekannte Übung")
  if (!exMap.size) return <div className="card h-40 animate-pulse" />;
  return (
    <div className="space-y-2.5">
      <div className="card grid grid-cols-3 gap-2 p-3.5 text-center">
        <Stat label="Split" value={r.splitName} small />
        <Stat label="Belastung" value={INTENSITY_LABEL[r.effectiveIntensity]} />
        <Stat label="Deload" value={`alle ${r.deloadEvery} Wo.`} />
      </div>
      {r.intensityCapped && <p className="rounded-2xl bg-warn/10 px-3.5 py-2.5 text-[12px] text-warn">Belastung für Einsteiger auf „Fordernd“ begrenzt – das schützt Sehnen und Gelenke.</p>}
      <Why items={r.why} />
      <div className="stagger space-y-2.5">
        {r.days.map((d, di) => (
          <section key={d.key} className="card p-3.5" data-testid={`program-day-${di}`}>
            <div className="flex items-center gap-2">
              <span className="chip chip-train h-9 w-9 rounded-xl text-[12px] font-bold">{WEEKDAY_LONG[d.weekday].slice(0, 2)}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14.5px] font-bold">{d.name}</div>
                <div className="text-[11.5px] text-muted">
                  {WEEKDAY_LONG[d.weekday]} · ca. {d.estMinutes} Min. · {d.exercises.length} Übungen
                </div>
              </div>
              {onStart && (
                <button
                  onClick={() => onStart(di)}
                  disabled={startDisabled}
                  className="chip-train nav-pill nav-ink flex h-9 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-bold disabled:opacity-40"
                  aria-label={`${d.name} starten`}
                >
                  <Play size={13} fill="currentColor" /> Start
                </button>
              )}
            </div>
            <ul className="mt-2.5 divide-y divide-line/60">
              {d.exercises.map((e, ei) => (
                <li key={`${e.exerciseId}-${ei}`} className="flex items-center gap-2 py-2">
                  <span className="num w-5 shrink-0 text-center text-[11px] font-bold text-subtle">{ei + 1}</span>
                  <div className="min-w-0 flex-1">
                    <button onClick={() => setInfo(e.exerciseId)} className="block max-w-full truncate text-left text-[13.5px] font-semibold underline decoration-line decoration-dotted underline-offset-4" aria-label={`${name(exMap.get(e.exerciseId))} ansehen`}>
                      {name(exMap.get(e.exerciseId))}
                    </button>
                    <div className="num text-[11.5px] text-muted">
                      {e.sets} × {e.reps} · RIR {e.rir} · Pause {formatClock(e.restSec * 1000)}
                      {e.suggestedKg != null && !lastById?.[e.exerciseId] && <span className="font-semibold text-fg"> · Start {fmtNumber(e.suggestedKg, 1)} kg</span>}
                    </div>
                    {(() => {
                      const last = lastById?.[e.exerciseId];
                      const tracking = exMap.get(e.exerciseId)?.trackingType ?? 'weight_reps';
                      const a = last ? adviseNext({ exerciseId: e.exerciseId, target: e.reps, tracking, last, fmt: (kg) => fmtWeight(kg, settings.unit) }) : null;
                      return a ? (
                        <div className="mt-0.5 flex items-center gap-1 text-[11.5px] font-semibold text-area-train" data-testid="next-target">
                          <TrendingUp size={12} className="shrink-0" /> <span className="num truncate">Nächstes Mal: {a.title}</span>
                        </div>
                      ) : null;
                    })()}
                  </div>
                  {onSwap && <SwapButton label={name(exMap.get(e.exerciseId))} onClick={() => onSwap(di, ei, e.exerciseId)} />}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="card p-3.5">
        <div className="mb-2 text-[13px] font-semibold">Sätze pro Muskel und Woche</div>
        <div className="space-y-1.5">
          {r.weeklySets.map((w) => (
            <div key={w.muscle} className="flex items-center gap-2 text-[11.5px]">
              <span className="w-32 shrink-0 truncate text-muted">{w.muscle}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-elevated">
                <div className="h-full rounded-full bg-area-train transition-[width] duration-700" style={{ width: `${(w.sets / maxSets) * 100}%` }} />
              </div>
              <span className="num w-6 text-right font-semibold">{w.sets}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card p-3.5">
        <div className="mb-1.5 flex items-center gap-2 text-[13px] font-semibold">
          <TrendingUp size={15} className="text-area-train" /> So steigerst du dich
        </div>
        <ul className="space-y-1.5">
          {r.progression.map((p) => (
            <li key={p} className="text-[12.5px] leading-snug text-muted">
              {p}
            </li>
          ))}
        </ul>
      </div>
      <ExerciseInfoSheet exerciseId={info} onClose={() => setInfo(null)} />
    </div>
  );
}

export function SwapButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-elevated hover:text-fg" aria-label={`${label} tauschen`}>
      <Repeat size={15} />
    </button>
  );
}

function Stat({ label, value, small }: { label: string; value: ReactNode; small?: boolean }) {
  return (
    <div className="min-w-0">
      <div className={clsx('truncate font-bold', small ? 'text-[12px] leading-tight' : 'text-[14px]')}>{value}</div>
      <div className="text-[10.5px] text-muted">{label}</div>
    </div>
  );
}

function CardioTab({ r }: { r: ProgramResult }) {
  const c = r.cardio;
  return (
    <div className="space-y-2.5">
      <div className="chip-move card p-4">
        <div className="flex items-center gap-2 text-[13px] font-semibold">
          <span className="chip chip-move h-8 w-8 rounded-[10px]">
            <HeartPulse size={16} />
          </span>
          {c.typeLabel}
        </div>
        <div className="num mt-3 text-[26px] font-bold leading-none">
          {c.sessionsPerWeek} × {c.minutesPerSession} Min.
        </div>
        <div className="mt-1 text-[12px] text-muted">pro Woche, locker in Zone 2</div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <Tile k="Zone 2" v={`${c.zone2[0]}–${c.zone2[1]}`} sub="bpm" />
          <Tile k="HF max" v={String(c.hrMax)} sub="bpm (geschätzt)" />
          <Tile k="Schritte" v={fmtNumber(c.stepGoal)} sub="pro Tag" />
        </div>
        {c.intervals && (
          <p className="mt-3 flex gap-2 rounded-xl bg-area-move/10 px-3 py-2.5 text-[12.5px]">
            <Flame size={15} className="mt-0.5 shrink-0 text-area-move" /> {c.intervals}
          </p>
        )}
      </div>
      <Notes items={c.notes} />
    </div>
  );
}

function FoodTab({ r }: { r: ProgramResult }) {
  const n = r.nutrition;
  return (
    <div className="space-y-2.5">
      <div className="chip-food card p-4">
        <div className="text-[12px] font-semibold uppercase tracking-wider text-muted">Kalorien pro Tag</div>
        <div className="num mt-1 text-[34px] font-bold leading-none text-area-food">
          {fmtNumber(n.kcal)} <span className="text-[15px] font-semibold text-muted">kcal</span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <Tile k="Protein" v={`${n.protein} g`} />
          <Tile k="Kohlenhydrate" v={`${n.carbs} g`} />
          <Tile k="Fett" v={`${n.fat} g`} />
          <Tile k="Ballaststoffe" v={`${n.fiber} g`} />
          <Tile k="Wasser" v={`${String(n.waterL).replace('.', ',')} l`} sub={`+${String(n.waterTrainingL).replace('.', ',')} l beim Training`} />
          <Tile k="Bedarf" v={`${fmtNumber(n.tdee)}`} sub="kcal ohne Ziel" />
        </div>
      </div>
      <div className="card p-3.5">
        <div className="mb-1.5 flex items-center gap-2 text-[13px] font-semibold">
          <Droplets size={15} className="text-area-food" /> Rechenweg
        </div>
        <ul className="space-y-1">
          {n.explanation.map((e) => (
            <li key={e} className="text-[12.5px] text-muted">
              {e}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-subtle">Schätzwerte. Beobachte 2–3 Wochen dein Gewicht und passe die Kalorien um 100–200 kcal an.</p>
      </div>
    </div>
  );
}

function RecoveryTab({ r }: { r: ProgramResult }) {
  return (
    <div className="space-y-2.5">
      <div className="chip-body card grid grid-cols-2 gap-2 p-4 text-center">
        <Tile k="Schlaf" v={r.recovery.sleep} icon={<Moon size={14} />} />
        <Tile k="Ruhetage" v={`${r.recovery.restDays} pro Woche`} icon={<Timer size={14} />} />
      </div>
      <Notes items={[...r.recovery.notes, `Deload alle ${r.deloadEvery} Wochen.`]} />
      <p className="px-1 text-[11px] leading-relaxed text-subtle">
        Der Plan ersetzt keine ärztliche Beratung. Bei Vorerkrankungen, Schwangerschaft oder Schmerzen vorher ärztlich abklären.
      </p>
    </div>
  );
}

function Tile({ k, v, sub, icon }: { k: string; v: string; sub?: string; icon?: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl bg-elevated/70 px-2 py-2">
      <div className="num flex items-center justify-center gap-1 truncate text-[14px] font-bold">
        {icon}
        {v}
      </div>
      <div className="truncate text-[10.5px] text-muted">{k}</div>
      {sub && <div className="truncate text-[9.5px] text-subtle">{sub}</div>}
    </div>
  );
}

function Notes({ items }: { items: string[] }) {
  return (
    <div className="card space-y-1.5 p-3.5">
      {items.map((t) => (
        <p key={t} className="flex gap-2 text-[12.5px] leading-snug text-muted">
          <Info size={14} className="mt-0.5 shrink-0 text-subtle" /> {t}
        </p>
      ))}
    </div>
  );
}
