import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MeasureWheel } from '@/components/ui/WheelPicker';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowLeft, ArrowRight, Check, Microscope, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { useFeedback } from '@/components/ui/Feedback';
import { SwapSheet } from '@/components/exercises/SwapSheet';
import { useProfile } from '@/hooks/useHealth';
import { useLatestWeight } from '@/components/nutrition/shared';
import { onAppLeave } from '@/lib/leave';
import { parseDecimal } from '@/lib/units';
import type { Sex } from '@/db/types';
import { CATALOG, type Equipment, type Joint } from '@/coach/catalog';
import { useExerciseMap, useExerciseName } from '@/hooks/useData';
import { WEEKDAY_SHORT } from '@/coach/repo';
import { CARDIO_LABEL, EXPERIENCE_LABEL, FOCUS_LABEL, GOAL_LABEL, INTENSITY_LABEL, JOINT_LABEL, generateProgram } from '@/coach/generator';
import { applyProgram, getProgram, loadCoachDraft, loadHistory, saveCoachDraft, type CoachDraft } from '@/coach/repo';
import { ProgramView } from '@/coach/ProgramView';
import type { CardioType, CoachAnswers, CoachGoal, Experience, Focus, Intensity, ProgramResult } from '@/coach/types';

type StepId = 'goal' | 'experience' | 'schedule' | 'equipment' | 'focus' | 'cardio' | 'intensity' | 'body' | 'days' | 'bests' | 'life' | 'avoid';
const BASE_STEPS: StepId[] = ['goal', 'experience', 'schedule', 'equipment', 'focus', 'cardio', 'intensity', 'body'];
/** "Noch genauer": four extra questions after the body data */
const DETAIL_STEPS: StepId[] = ['days', 'bests', 'life', 'avoid'];
const stepsOf = (d: CoachDraft) => (d.detail ? [...BASE_STEPS, ...DETAIL_STEPS] : BASE_STEPS);

/** main lifts per environment for which known best sets make the start weights exact */
const BEST_LIFTS: Record<Equipment, string[]> = {
  gym: ['ex-bench-press', 'ex-squat', 'ex-deadlift', 'ex-overhead-press', 'ex-barbell-row', 'ex-lat-pulldown'],
  home: ['ex-db-bench-press', 'ex-goblet-squat', 'ex-db-row', 'ex-db-shoulder-press', 'ex-db-romanian-deadlift'],
  bodyweight: [],
};
const DETAIL_KEYS = ['weekdays', 'bests', 'sleepH', 'stress', 'job', 'avoid'] as const;

const GOAL_HINT: Record<CoachGoal, string> = {
  muscle: 'Mehr Muskeln, sichtbare Form',
  fatloss: 'Körperfett reduzieren, Muskeln halten',
  strength: 'Schwerer heben bei den Grundübungen',
  fitness: 'Fitter, beweglicher, gesünder',
  endurance: 'Mehr Ausdauer und Kondition',
};
const EXP_HINT: Record<Experience, string> = { beginner: 'weniger als 6 Monate', intermediate: '6 Monate bis 2 Jahre', advanced: 'mehr als 2 Jahre regelmäßig' };
const EQUIP: { v: Equipment; label: string; hint: string }[] = [
  { v: 'gym', label: 'Fitnessstudio', hint: 'Hanteln, Maschinen, Kabelzug' },
  { v: 'home', label: 'Zuhause mit Kurzhanteln', hint: 'Kurzhanteln, Bank oder Stuhl' },
  { v: 'bodyweight', label: 'Nur Körpergewicht', hint: 'Keine Geräte – Tisch, Stuhl, Stufe' },
];
const INT_HINT: Record<Intensity, string> = {
  1: 'Viel Reserve, kurze Einheiten, kaum Muskelkater',
  2: 'Spürbar, aber entspannt',
  3: 'Ordentlich gefordert – der Standard',
  4: 'Nah ans Limit, mehr Volumen, Intervalle',
  5: 'Alles geben – nur mit guter Erholung',
};

export default function CoachPage() {
  const profile = useProfile();
  const weight = useLatestWeight();
  const [d, setD] = useState<CoachDraft | null>(null);
  const [preview, setPreview] = useState<{ answers: CoachAnswers; result: ProgramResult } | null>(null);
  const ref = useRef<CoachDraft | null>(null);
  ref.current = d;

  // start from the saved draft, else from the current programme's answers, else from the profile
  useEffect(() => {
    let alive = true;
    void (async () => {
      const draft = loadCoachDraft();
      const prog = await getProgram();
      const base: CoachDraft = prog ? { ...prog.answers, step: 0 } : { step: 0, days: 3, minutes: 60, equipment: 'gym', focus: [], limits: [], cardio: 'walk', intensity: 3 };
      if (alive) setD(draft ?? base);
    })();
    return () => {
      alive = false;
    };
  }, []);
  // body data from the profile (if not answered yet)
  useEffect(() => {
    setD((x) =>
      x && x.age == null && profile.age
        ? { ...x, sex: x.sex ?? profile.sex ?? undefined, age: profile.age, heightCm: x.heightCm ?? profile.heightCm ?? undefined, weightKg: x.weightKg ?? weight.kg ?? profile.weightKg ?? undefined }
        : x,
    );
  }, [profile.age, profile.sex, profile.heightCm, profile.weightKg, weight.kg]);

  useEffect(() => {
    if (d) saveCoachDraft(d);
  }, [d]);
  useEffect(() => onAppLeave(() => ref.current && saveCoachDraft(ref.current)), []);

  if (!d) return <div className="page" />;
  if (preview) return <Preview {...preview} onBack={() => setPreview(null)} />;

  const set = (patch: Partial<CoachDraft>) => setD((x) => (x ? { ...x, ...patch } : x));
  const STEPS = stepsOf(d);
  const step = STEPS[Math.min(d.step, STEPS.length - 1)];
  const ok = stepValid(step, d);
  const last = d.step >= STEPS.length - 1;
  const go = (n: number) => {
    set({ step: n });
    window.scrollTo(0, 0);
  };
  const finish = async () => {
    // detail answers only count while the detail mode is on
    const answers = { ...d } as CoachAnswers & { detail?: boolean; step?: number };
    if (!d.detail) for (const k of DETAIL_KEYS) delete answers[k];
    delete answers.step;
    const result = generateProgram(answers, await loadHistory());
    setPreview({ answers, result });
    window.scrollTo(0, 0);
  };

  return (
    <div className="page">
      <div className="flex items-center gap-3 pt-1">
        <button onClick={() => (d.step > 0 ? go(d.step - 1) : history.back())} className="-ml-2 grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-elevated" aria-label="Zurück">
          <ArrowLeft size={18} />
        </button>
        <div className="flex flex-1 gap-1" role="progressbar" aria-valuenow={d.step + 1} aria-valuemax={STEPS.length} aria-label="Fortschritt">
          {STEPS.map((s, i) => (
            <span key={s} className={clsx('h-1.5 flex-1 rounded-full transition-colors', i <= d.step ? 'bg-area-train' : 'bg-elevated')} />
          ))}
        </div>
        <span className="num text-[12px] text-subtle">
          {d.step + 1}/{STEPS.length}
        </span>
      </div>

      <main key={step} className="animate-rise pb-4 pt-6">
        {step === 'goal' && (
          <Q title="Was ist dein Hauptziel?" sub="Bestimmt Wiederholungen, Pausen, Cardio und Kalorien.">
            <Options<CoachGoal> value={d.goal} onChange={(goal) => set({ goal })} items={(Object.keys(GOAL_LABEL) as CoachGoal[]).map((v) => ({ v, label: GOAL_LABEL[v], hint: GOAL_HINT[v] }))} />
          </Q>
        )}
        {step === 'experience' && (
          <Q title="Wie lange trainierst du schon?" sub="Einsteiger bekommen einfachere Übungen und mehr Reserve.">
            <Options<Experience> value={d.experience} onChange={(experience) => set({ experience })} items={(Object.keys(EXPERIENCE_LABEL) as Experience[]).map((v) => ({ v, label: EXPERIENCE_LABEL[v], hint: EXP_HINT[v] }))} />
          </Q>
        )}
        {step === 'schedule' && (
          <Q title="Wie viel Zeit hast du?" sub="Der Plan passt genau in dein Zeitbudget.">
            <Label>Trainingstage pro Woche</Label>
            <Chips<number> value={d.days} onChange={(days) => set({ days: days as CoachAnswers['days'] })} items={[2, 3, 4, 5, 6].map((v) => ({ v, label: `${v}×` }))} label="Trainingstage" />
            <Label>Minuten pro Einheit</Label>
            <Chips<number> value={d.minutes} onChange={(minutes) => set({ minutes: minutes as CoachAnswers['minutes'] })} items={[30, 45, 60, 75, 90].map((v) => ({ v, label: `${v} Min.` }))} label="Minuten" />
          </Q>
        )}
        {step === 'equipment' && (
          <Q title="Wo trainierst du?" sub="Es werden nur Übungen gewählt, die du dort machen kannst.">
            <Options<Equipment> value={d.equipment} onChange={(equipment) => set({ equipment })} items={EQUIP} />
          </Q>
        )}
        {step === 'focus' && (
          <Q title="Schwerpunkte & Beschwerden" sub="Beides ist optional.">
            <Label>Was soll besonders wachsen?</Label>
            <Multi<Focus> value={d.focus ?? []} onChange={(focus) => set({ focus })} items={(Object.keys(FOCUS_LABEL) as Focus[]).map((v) => ({ v, label: FOCUS_LABEL[v] }))} label="Schwerpunkte" />
            <Label>Hast du Beschwerden?</Label>
            <Multi<Joint> value={d.limits ?? []} onChange={(limits) => set({ limits })} items={(Object.keys(JOINT_LABEL) as Joint[]).map((v) => ({ v, label: JOINT_LABEL[v] }))} label="Beschwerden" tone="warn" />
            <p className="mt-2 text-[11.5px] text-subtle">Belastende Übungen für diese Gelenke werden ersetzt. Bei Schmerzen bitte ärztlich abklären.</p>
          </Q>
        )}
        {step === 'cardio' && (
          <Q title="Welches Cardio machst du am liebsten?" sub="Daraus wird dein Ausdauerplan mit Herzfrequenz-Zonen.">
            <Options<CardioType> value={d.cardio} onChange={(cardio) => set({ cardio })} items={(Object.keys(CARDIO_LABEL) as CardioType[]).map((v) => ({ v, label: CARDIO_LABEL[v] }))} />
          </Q>
        )}
        {step === 'intensity' && (
          <Q title="Wie sehr willst du deinen Körper fordern?" sub="Bestimmt Volumen, Nähe zum Muskelversagen, Pausen, Cardio und Kalorien.">
            <div className="space-y-1.5" role="radiogroup" aria-label="Belastung">
              {([1, 2, 3, 4, 5] as Intensity[]).map((v) => (
                <button
                  key={v}
                  role="radio"
                  aria-checked={d.intensity === v}
                  onClick={() => set({ intensity: v })}
                  className={clsx('flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left ring-2 transition', d.intensity === v ? 'bg-area-train/10 ring-area-train' : 'bg-surface ring-transparent')}
                >
                  <span className="flex gap-0.5" aria-hidden>
                    {[1, 2, 3, 4, 5].map((k) => (
                      <span key={k} className={clsx('h-4 w-1.5 rounded-full', k <= v ? 'bg-area-food' : 'bg-elevated')} />
                    ))}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold">
                      {v} · {INTENSITY_LABEL[v]}
                    </span>
                    <span className="block text-[12px] text-muted">{INT_HINT[v]}</span>
                  </span>
                  {d.intensity === v && <Check size={16} className="text-area-train" />}
                </button>
              ))}
            </div>
            {d.experience === 'beginner' && (d.intensity ?? 0) > 3 && <p className="mt-2 text-[12px] text-warn">Als Einsteiger wird auf Stufe 3 begrenzt – sicherer Fortschritt geht vor.</p>}
          </Q>
        )}
        {step === 'body' && <BodyStep d={d} set={set} />}
        {step === 'days' && (
          <Q title="An welchen Tagen trainierst du?" sub={`Wähle genau ${d.days} Tage – die Einheiten werden so verteilt, dass Muskeln Zeit zur Erholung haben.`}>
            <Multi<string>
              value={(d.weekdays ?? []).map(String)}
              onChange={(v) => set({ weekdays: v.map(Number).sort((a, b) => a - b) })}
              items={WEEKDAY_SHORT.map((label, i) => ({ v: String(i), label }))}
              label="Trainingstage"
            />
            <p className={clsx('mt-2 text-[12px]', (d.weekdays?.length ?? 0) === d.days ? 'text-muted' : 'text-warn')}>
              {d.weekdays?.length ?? 0} von {d.days} Tagen gewählt
            </p>
          </Q>
        )}
        {step === 'bests' && <BestsStep d={d} set={set} />}
        {step === 'life' && (
          <Q title="Dein Alltag" sub="Schlaf und Stress bestimmen, wie viel Training du verkraftest. Der Job beeinflusst deinen Kalorienbedarf.">
            <Label>Wie viele Stunden schläfst du im Schnitt?</Label>
            <Chips<number> value={d.sleepH} onChange={(sleepH) => set({ sleepH })} items={[5, 6, 7, 8, 9].map((v) => ({ v, label: v === 5 ? '≤ 5 h' : v === 9 ? '9+ h' : `${v} h` }))} label="Schlaf" />
            <Label>Wie gestresst bist du gerade?</Label>
            <Segmented<'low' | 'mid' | 'high'>
              value={d.stress ?? 'mid'}
              onChange={(stress) => set({ stress })}
              options={[
                { value: 'low', label: 'Wenig' },
                { value: 'mid', label: 'Normal' },
                { value: 'high', label: 'Viel' },
              ]}
              label="Stress"
            />
            <Label>Wie aktiv ist dein Job oder Alltag?</Label>
            <Options<'sitting' | 'standing' | 'physical'>
              value={d.job}
              onChange={(job) => set({ job })}
              items={[
                { v: 'sitting', label: 'Überwiegend sitzend', hint: 'Büro, Studium, Homeoffice' },
                { v: 'standing', label: 'Viel stehend oder gehend', hint: 'Verkauf, Pflege, Lehrkraft' },
                { v: 'physical', label: 'Körperlich anstrengend', hint: 'Handwerk, Bau, Lager' },
              ]}
            />
          </Q>
        )}
        {step === 'avoid' && <AvoidStep d={d} set={set} />}
        {DETAIL_STEPS.includes(step) && (
          <button onClick={() => setD((x) => (x ? { ...x, detail: false, step: BASE_STEPS.length - 1 } : x))} className="mt-5 text-[12.5px] font-medium text-subtle underline underline-offset-4 hover:text-fg">
            Zusatzfragen weglassen
          </button>
        )}
      </main>

      <div className="sticky bottom-[calc(var(--nav-h)+var(--safe-bottom)+16px)] z-10">
        {step === 'body' && !d.detail ? (
          <div className="space-y-2">
            <Button variant="primary" size="lg" block disabled={!ok} onClick={() => void finish()} icon={<Sparkles size={17} />}>
              Plan erstellen
            </Button>
            <Button variant="secondary" size="lg" block disabled={!ok} onClick={() => setD((x) => (x ? { ...x, detail: true, step: x.step + 1 } : x))} icon={<Microscope size={17} />}>
              Noch genauer – 4 Zusatzfragen
            </Button>
          </div>
        ) : last ? (
          <Button variant="primary" size="lg" block disabled={!ok} onClick={() => void finish()} icon={<Sparkles size={17} />}>
            Plan erstellen
          </Button>
        ) : (
          <Button variant="primary" size="lg" block disabled={!ok} onClick={() => go(d.step + 1)}>
            Weiter <ArrowRight size={17} />
          </Button>
        )}
      </div>
    </div>
  );
}

function stepValid(step: StepId, d: CoachDraft): boolean {
  switch (step) {
    case 'goal':
      return !!d.goal;
    case 'experience':
      return !!d.experience;
    case 'schedule':
      return !!d.days && !!d.minutes;
    case 'equipment':
      return !!d.equipment;
    case 'focus':
      return true;
    case 'cardio':
      return !!d.cardio;
    case 'intensity':
      return !!d.intensity;
    case 'days':
      return (d.weekdays?.length ?? 0) === d.days;
    case 'bests':
    case 'life':
    case 'avoid':
      return true;
    case 'body':
      return !!d.sex && !!d.age && d.age >= 16 && d.age <= 100 && !!d.heightCm && d.heightCm >= 120 && d.heightCm <= 230 && !!d.weightKg && d.weightKg >= 30 && d.weightKg <= 300;
  }
}

function BodyStep({ d, set }: { d: CoachDraft; set: (p: Partial<CoachDraft>) => void }) {
  const num = (k: 'age', label: string, unit: string) => (
    <label className="block">
      <span className="mb-1 block text-[12.5px] font-semibold text-muted">{label}</span>
      <div className="relative">
        <input
          className="field num pr-14"
          inputMode="decimal"
          aria-label={label}
          defaultValue={d[k] != null ? String(d[k]).replace('.', ',') : ''}
          onChange={(e) => {
            const v = parseDecimal(e.target.value);
            set({ [k]: v == null ? undefined : Math.round(v) });
          }}
        />
        <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[13px] text-subtle">{unit}</span>
      </div>
    </label>
  );
  const txt = (v: number | undefined) => (v == null ? '' : String(v).replace('.', ','));
  const [text, setText] = useState({ heightCm: txt(d.heightCm), weightKg: txt(d.weightKg) });
  const wheel = (k: 'heightCm' | 'weightKg', label: string, unit: string) => (
    <div>
      <span className="mb-1 block text-[12.5px] font-semibold text-muted">{label}</span>
      <MeasureWheel
        label={label}
        unit={unit}
        value={text[k]}
        onChange={(t) => {
          setText((x) => ({ ...x, [k]: t }));
          const v = parseDecimal(t);
          set({ [k]: v == null ? undefined : Math.round(v * 10) / 10 });
        }}
        {...(k === 'weightKg' ? { min: 30, max: 300, decimals: 1, start: 75 } : { min: 120, max: 230, start: 175 })}
      />
    </div>
  );
  return (
    <Q title="Deine Körperdaten" sub="Für Kalorien, Protein und Herzfrequenz-Zonen. Aus deinem Profil übernommen – bitte prüfen.">
      <Segmented<Sex>
        value={(d.sex ?? '') as Sex}
        onChange={(sex) => set({ sex })}
        options={[
          { value: 'male', label: 'Männlich' },
          { value: 'female', label: 'Weiblich' },
        ]}
        label="Geschlecht"
      />
      <div className="mt-3">{num('age', 'Alter', 'J.')}</div>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {wheel('heightCm', 'Größe', 'cm')}
        {wheel('weightKg', 'Gewicht', 'kg')}
      </div>
    </Q>
  );
}

function BestsStep({ d, set }: { d: CoachDraft; set: (p: Partial<CoachDraft>) => void }) {
  const exMap = useExerciseMap();
  const name = useExerciseName();
  const lifts = BEST_LIFTS[d.equipment ?? 'gym'];
  const bests = d.bests ?? {};
  const upd = (id: string, k: 'kg' | 'reps', raw: string) => {
    const v = parseDecimal(raw);
    const cur = bests[id] ?? { kg: 0, reps: 0 };
    const next = { ...bests, [id]: { ...cur, [k]: v == null ? 0 : k === 'reps' ? Math.round(v) : v } };
    if (!next[id].kg && !next[id].reps) delete next[id];
    set({ bests: next });
  };
  return (
    <Q title="Kennst du deine Bestwerte?" sub="Optional. Trag einen sauberen Satz ein (z. B. 80 kg × 5) – daraus berechnen wir deine Startgewichte genau. Leer lassen ist okay.">
      {!lifts.length ? (
        <p className="rounded-2xl bg-surface p-3.5 text-[13px] text-muted">Beim Training mit Körpergewicht brauchst du keine Gewichte – weiter geht's.</p>
      ) : (
        <div className="space-y-2">
          {lifts.map((id) => (
            <div key={id} className="flex items-center gap-2 rounded-2xl bg-surface px-3.5 py-2.5">
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{name(exMap.get(id))}</span>
              <input className="field num h-10 w-20 px-2 text-center" inputMode="decimal" placeholder="kg" aria-label={`${name(exMap.get(id))} Gewicht`} defaultValue={bests[id]?.kg ? String(bests[id].kg).replace('.', ',') : ''} onChange={(e) => upd(id, 'kg', e.target.value)} />
              <span className="text-[12px] text-subtle">×</span>
              <input className="field num h-10 w-16 px-2 text-center" inputMode="numeric" placeholder="Wdh." aria-label={`${name(exMap.get(id))} Wiederholungen`} defaultValue={bests[id]?.reps ? String(bests[id].reps) : ''} onChange={(e) => upd(id, 'reps', e.target.value)} />
            </div>
          ))}
          <p className="text-[11.5px] text-subtle">Nur Sätze mit höchstens 15 Wiederholungen werden genutzt.</p>
        </div>
      )}
    </Q>
  );
}

function AvoidStep({ d, set }: { d: CoachDraft; set: (p: Partial<CoachDraft>) => void }) {
  const exMap = useExerciseMap();
  const name = useExerciseName();
  const items = CATALOG.filter((c) => c.env.includes(d.equipment ?? 'gym') && exMap.has(c.id)).map((c) => ({ v: c.id, label: name(exMap.get(c.id)) }));
  return (
    <Q title="Gibt es Übungen, die du nicht magst?" sub="Optional. Diese kommen nicht in deinen Plan – es wird eine passende Alternative gewählt.">
      <Multi<string> value={d.avoid ?? []} onChange={(avoid) => set({ avoid })} items={items} label="Ausgeschlossene Übungen" tone="warn" />
    </Q>
  );
}

/* ---------------- result preview ---------------- */

function Preview({ answers, result: initial, onBack }: { answers: CoachAnswers; result: ProgramResult; onBack: () => void }) {
  const nav = useNavigate();
  const { toast } = useFeedback();
  const [result, setResult] = useState(initial);
  const [swap, setSwap] = useState<{ d: number; e: number; id: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const summary = useMemo(
    () => [GOAL_LABEL[answers.goal], EXPERIENCE_LABEL[answers.experience], `${answers.days}× ${answers.minutes} Min.`, INTENSITY_LABEL[result.effectiveIntensity]].join(' · '),
    [answers, result.effectiveIntensity],
  );
  return (
    <div className="page">
      <button onClick={onBack} className="-ml-2 mb-1 flex h-8 items-center gap-0.5 rounded-full pl-1 pr-3 text-[13px] font-medium text-muted hover:bg-elevated">
        <ArrowLeft size={17} /> Antworten ändern
      </button>
      <div className="mb-4">
        <span className="chip chip-train mb-2 h-8 w-8">
          <Sparkles size={16} />
        </span>
        <h1 className="title-xl">Dein Programm</h1>
        <p className="mt-0.5 text-[12.5px] text-muted">{summary}</p>
      </div>
      <ProgramView result={result} onSwap={(d, e, id) => setSwap({ d, e, id })} />
      <div className="sticky bottom-[calc(var(--nav-h)+var(--safe-bottom)+16px)] z-10 mt-4">
        <Button
          variant="primary"
          size="lg"
          block
          disabled={busy}
          icon={<Check size={17} />}
          onClick={async () => {
            setBusy(true);
            await applyProgram(answers, result);
            void import('@/motivation/notify').then((m) => m.syncMotivation()).catch(() => {});
            toast(`${result.days.length} Pläne angelegt, Ziele übernommen`, 'success');
            nav('/program', { replace: true });
          }}
        >
          Programm übernehmen
        </Button>
      </div>
      <SwapSheet
        open={!!swap}
        onClose={() => setSwap(null)}
        exerciseId={swap?.id ?? null}
        equipment={answers.equipment}
        limits={answers.limits}
        onPick={(id) =>
          swap &&
          setResult((r) => ({
            ...r,
            days: r.days.map((day, di) => (di !== swap.d ? day : { ...day, exercises: day.exercises.map((x, ei) => (ei === swap.e ? { ...x, exerciseId: id, suggestedKg: null } : x)) })),
          }))
        }
      />
    </div>
  );
}

/* ---------------- small building blocks ---------------- */

function Q({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section>
      <h1 className="title-xl">{title}</h1>
      {sub && <p className="mt-1 text-[13.5px] text-muted">{sub}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <div className="mb-2 mt-4 text-[12.5px] font-semibold text-muted first:mt-0">{children}</div>;
}

function Options<T extends string>({ value, onChange, items }: { value: T | undefined; onChange: (v: T) => void; items: { v: T; label: string; hint?: string }[] }) {
  return (
    <div className="space-y-1.5" role="radiogroup">
      {items.map((it) => (
        <button
          key={it.v}
          role="radio"
          aria-checked={value === it.v}
          onClick={() => onChange(it.v)}
          className={clsx('flex w-full items-center justify-between rounded-2xl px-3.5 py-3 text-left ring-2 transition', value === it.v ? 'bg-area-train/10 ring-area-train' : 'bg-surface ring-transparent')}
        >
          <span>
            <span className="block text-[14px] font-semibold">{it.label}</span>
            {it.hint && <span className="block text-[12px] text-muted">{it.hint}</span>}
          </span>
          {value === it.v && <Check size={16} className="text-area-train" />}
        </button>
      ))}
    </div>
  );
}

function Chips<T extends number>({ value, onChange, items, label }: { value: T | undefined; onChange: (v: T) => void; items: { v: T; label: string }[]; label: string }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
      {items.map((it) => (
        <button
          key={it.v}
          role="radio"
          aria-checked={value === it.v}
          onClick={() => onChange(it.v)}
          className={clsx('num h-10 min-w-[3.5rem] rounded-full px-4 text-[13.5px] font-semibold transition', value === it.v ? 'bg-fg text-bg' : 'bg-surface text-muted')}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

function Multi<T extends string>({ value, onChange, items, label, tone }: { value: T[]; onChange: (v: T[]) => void; items: { v: T; label: string }[]; label: string; tone?: 'warn' }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {items.map((it) => {
        const on = value.includes(it.v);
        return (
          <button
            key={it.v}
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== it.v) : [...value, it.v])}
            className={clsx('h-10 rounded-full px-4 text-[13.5px] font-semibold transition', on ? (tone === 'warn' ? 'bg-warn text-white' : 'bg-area-train text-accent-fg') : 'bg-surface text-muted')}
          >
            {it.label}
          </button>
        );
      })}
    </div>
  );
}
