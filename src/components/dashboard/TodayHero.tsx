import { useMemo, useState } from 'react';
import { MeasureWheel } from '@/components/ui/WheelPicker';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import clsx from 'clsx';
import { Check, ChevronRight, Moon, Play, Quote, Scale, Share2, Sparkles } from 'lucide-react';
import { db } from '@/db/db';
import { startWorkout } from '@/db/repo/workouts';
import { saveManualMetric } from '@/health/repo';
import type { ProgramResult } from '@/coach/types';
import { WEEKDAY_SHORT } from '@/coach/repo';
import { useExerciseMap, useExerciseName, useSettings } from '@/hooks/useData';
import { useLatestWeight } from '@/components/nutrition/shared';
import { useFeedback } from '@/components/ui/Feedback';
import { unlockAudio } from '@/services/feedback';
import { lineFor } from '@/motivation/notify';
import { useClean } from '@/lib/clean';
import { addDays, dayKey } from '@/lib/day';
import { MiniRings } from '@/day/Rings';
import { useDays, useRingGoals } from '@/day/useDays';
import { nextPlan } from '@/lib/rotation';
import { relativeDayInline } from '@/lib/time';
import { parseDecimal, unitToKg } from '@/lib/units';

const weekdayOf = (d: Date) => (d.getDay() + 6) % 7; // 0 = Monday

function useProgram() {
  return useLiveQuery(async () => {
    const p = await db.programs.get('current');
    return p ? { result: p.result as ProgramResult, planIds: p.planIds, createdAt: p.createdAt } : null;
  }, []);
}

/** completed workouts of the current week (Mon–Sun), per weekday */
function useWeekTrained() {
  return useLiveQuery(async () => {
    const now = new Date();
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - weekdayOf(now));
    const ws = await db.workouts.where('startedAt').aboveOrEqual(monday.getTime()).filter((w) => w.status === 'completed' && w.totalSets > 0).toArray();
    const days = new Set(ws.map((w) => weekdayOf(new Date(w.startedAt))));
    return days;
  }, []);
}

/** cardio sessions of the current week, per weekday */
function useWeekCardio() {
  return useLiveQuery(async () => {
    const now = new Date();
    const monday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - weekdayOf(now)));
    const cs = await db.cardio.where('date').aboveOrEqual(monday).toArray();
    return new Set(cs.map((c) => (new Date(`${c.date}T12:00:00`).getDay() + 6) % 7));
  }, []);
}

/**
 * "Deine Woche": Mo–So at a glance – which days you trained (✓), did cardio (wave) or have a plan day (dot),
 * with the count towards the weekly goal and a short legend, so it explains itself.
 */
export function WeekStrip() {
  const program = useProgram();
  const trained = useWeekTrained();
  const cardio = useWeekCardio();
  const settings = useSettings();
  const now = new Date();
  const today = weekdayOf(now);
  // days before the programme existed are not "missed"
  const daysSince = program ? Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(program.createdAt).setHours(0, 0, 0, 0)) / 86_400_000) : 0;
  const since = today - daysSince; // weekday index (this week) on which the programme was created
  const planned = useMemo(() => new Set(program?.result.days.map((d) => d.weekday) ?? []), [program]);
  const monday = addDays(dayKey(now), -today);
  const goals = useRingGoals();
  const days = useDays(monday, dayKey(now));
  if (!trained || !cardio) return <div className="card mb-3 h-[104px]" />;
  const goal = program ? planned.size : settings.weeklyGoal;
  const count = trained.size;
  return (
    <section className="card mb-3 px-3.5 pb-3 pt-3" data-testid="week-strip">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h2 className="text-[13.5px] font-semibold">Deine Woche</h2>
        <span className="num text-[12px] text-muted" data-testid="week-count">
          {count} von {goal} Workouts{count >= goal && goal > 0 ? (settings.cleanMode ? ' – Ziel erreicht' : ' – Ziel erreicht 🎉') : ''}
        </span>
      </div>
      <div className="grid grid-cols-7 gap-1" role="list" aria-label="Diese Woche">
        {WEEKDAY_SHORT.map((label, i) => {
          const done = trained.has(i);
          const moved = cardio.has(i);
          const plan = planned.has(i);
          const missed = plan && !done && i < today && i >= since;
          const isToday = i === today;
          const date = addDays(monday, i);
          return (
            <div
              key={label}
              role="listitem"
              aria-label={`${label}: ${done ? 'trainiert' : moved ? 'Ausdauer' : plan ? (missed ? 'geplant, verpasst' : 'geplant') : 'frei'}${isToday ? ' (heute)' : ''}`}
              className="flex flex-col items-center gap-1"
            >
              <span className={clsx('text-[10.5px]', isToday ? 'font-bold text-fg' : 'font-semibold text-subtle')}>{isToday ? 'Heute' : label}</span>
              {i <= today ? (
                <Link to={`/day/${date}`} aria-label={`${label} ansehen`} className="-m-1 rounded-full p-1 transition active:scale-90">
                  <MiniRings day={days?.get(date)} goals={goals} size={36} planned={plan && isToday} />
                </Link>
              ) : (
                <MiniRings day={undefined} goals={goals} size={36} planned={plan} />
              )}
            </div>
          );
        })}
      </div>
      <Link to="/calendar" className="mt-2.5 flex items-center justify-between gap-2 border-t border-line/50 pt-2 text-[12px] text-muted" data-testid="calendar-link">
        <span className="flex items-center gap-x-3">
          <span className="flex items-center gap-1.5">
            <span className="grid h-3.5 w-3.5 place-items-center rounded-full bg-[rgb(var(--ring-train-a))] text-black">
              <Check size={9} strokeWidth={4.5} />
            </span>
            trainiert
          </span>
          {planned.size > 0 && (
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-area-train" /> geplant
            </span>
          )}
        </span>
        <span className="flex items-center gap-0.5 font-semibold text-fg">
          Alle Trainingstage <ChevronRight size={14} className="text-subtle" />
        </span>
      </Link>
      <div className="mt-3 flex gap-2">
        <Link
          to="/recap?p=week"
          data-testid="recap-link"
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl bg-elevated/70 px-3 py-2.5 transition active:scale-[.98]"
        >
        <span className="recap-ring grid h-9 w-9 shrink-0 place-items-center rounded-full">
          <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-surface">
            <Play size={13} className="ml-0.5 fill-current" />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold">Dein Rückblick</span>
          <span className="block truncate text-[11.5px] text-muted">Die letzten 7 Tage als Story</span>
        </span>
        <ChevronRight size={16} className="text-subtle" />
        </Link>
        <Link
          to="/share"
          data-testid="share-link"
          aria-label="Woche als Story-Bild teilen"
          className="flex w-[64px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl bg-elevated/70 text-[10.5px] font-semibold transition active:scale-[.96]"
        >
          <Share2 size={17} />
          Teilen
        </Link>
      </div>
    </section>
  );
}

/** The big card on top: today's plan day, rest day or a plain start – plus the line of the day. */
export function TodayHero() {
  const nav = useNavigate();
  const { toast } = useFeedback();
  const program = useProgram();
  const trained = useWeekTrained();
  const exMap = useExerciseMap();
  const name = useExerciseName();
  const clean = useClean();
  const line = useLiveQuery(() => lineFor(), []);
  // no coach programme, but own plans in use → offer the one that is due
  const due = useLiveQuery(async () => nextPlan(await db.plans.toArray(), await db.workouts.where('status').equals('completed').toArray()), []);
  const [busy, setBusy] = useState(false);
  if (program === undefined || trained === undefined || due === undefined) return <div className="card h-[188px] animate-pulse" />;

  const wd = weekdayOf(new Date());
  const di = program ? program.result.days.findIndex((d) => d.weekday === wd) : -1;
  const day = di >= 0 ? program!.result.days[di] : null;
  const doneToday = trained.has(wd);

  const start = async (planId?: string) => {
    setBusy(true);
    unlockAudio();
    try {
      if (planId && !(await db.plans.get(planId))) {
        toast('Der Plan zu diesem Tag wurde gelöscht – erstelle das Programm neu.', 'error');
        return;
      }
      await startWorkout(planId ? { planId } : {});
      nav('/workout');
    } finally {
      setBusy(false);
    }
  };

  const kind = !program ? 'free' : day ? 'train' : 'rest';
  const next = kind === 'free' && !doneToday ? due : null;
  return (
    <section className="relative overflow-hidden rounded-3xl bg-surface p-5" style={{ boxShadow: 'var(--shadow)' }} data-testid="today-hero" data-kind={kind}>
      <div aria-hidden className="drift pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-area-train/20 blur-3xl" />
      <div className="relative">
        <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-area-train">
          {kind === 'rest' ? <Moon size={13} /> : doneToday ? <Check size={13} /> : <Sparkles size={13} />}
          {next ? 'Als Nächstes dran' : kind === 'train' ? (doneToday ? 'Heute erledigt' : 'Heute in deinem Plan') : kind === 'rest' ? 'Ruhetag' : doneToday ? 'Heute trainiert' : 'Bereit?'}
        </div>
        <h2 className="mt-1 text-[22px] font-bold leading-tight tracking-[-0.02em]">
          {next ? next.plan.name : kind === 'train' ? day!.name : kind === 'rest' ? 'Erholen & wachsen' : doneToday ? 'Stark gemacht!' : 'Zeit für ein Workout'}
        </h2>
        {kind === 'train' && (
          <p className="mt-1 text-[12.5px] text-muted">
            {day!.exercises.length} Übungen · ca. {day!.estMinutes} Min. ·{' '}
            {day!.exercises
              .slice(0, 3)
              .map((e) => name(exMap.get(e.exerciseId)))
              .join(', ')}
            {day!.exercises.length > 3 ? ' …' : ''}
          </p>
        )}
        {kind === 'rest' && <p className="mt-1 text-[12.5px] text-muted">Heute wachsen die Muskeln. Ein Spaziergang und genug Protein reichen völlig.</p>}
        {next && (
          <p className="mt-1 text-[12.5px] text-muted">
            Zuletzt {relativeDayInline(next.lastAt)} · {next.plan.exercises.length} Übungen ·{' '}
            {next.plan.exercises
              .slice(0, 3)
              .map((e) => name(exMap.get(e.exerciseId)))
              .join(', ')}
            {next.plan.exercises.length > 3 ? ' …' : ''}
          </p>
        )}
        {kind === 'free' && !next && !doneToday && <p className="mt-1 text-[12.5px] text-muted">Starte frei – oder lass dir in 2 Minuten einen Plan erstellen, der genau zu dir passt.</p>}

        <div className="mt-4 flex gap-2">
          {next || (kind === 'train' && !doneToday) ? (
            <button onClick={() => void start(next ? next.plan.id : program!.planIds[di])} disabled={busy} className="flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-accent px-4 text-[14px] font-semibold text-accent-fg transition active:scale-[.98] disabled:opacity-60">
              <Play size={17} fill="currentColor" className="shrink-0" /> <span className="truncate">{next ? next.plan.name : day!.name} starten</span>
            </button>
          ) : (
            <button
              onClick={() => void start()}
              disabled={busy}
              className={clsx(
                'flex h-12 flex-1 items-center justify-center gap-2 rounded-full text-[14px] font-semibold transition active:scale-[.98] disabled:opacity-60',
                kind === 'free' && !doneToday ? 'bg-accent text-accent-fg' : 'bg-elevated text-fg',
              )}
            >
              <Play size={17} fill="currentColor" /> {kind === 'rest' ? 'Trotzdem trainieren' : doneToday ? 'Noch eine Einheit' : 'Workout starten'}
            </button>
          )}
          {next ? (
            <button onClick={() => void start()} disabled={busy} className="h-12 shrink-0 rounded-full bg-elevated px-4 text-[13px] font-semibold transition active:scale-[.98]" aria-label="Frei trainieren">
              Frei
            </button>
          ) : kind === 'free' ? (
            <Link to="/coach" className="flex h-12 items-center gap-1 rounded-full bg-elevated px-4 text-[13px] font-semibold">
              <Sparkles size={15} className="text-area-train" /> Plan
            </Link>
          ) : (
            <Link to="/program" aria-label="Programm ansehen" className="grid h-12 w-12 place-items-center rounded-full bg-elevated">
              <ChevronRight size={18} />
            </Link>
          )}
        </div>

        {line && !clean && (
          <p className="mt-4 flex gap-2 border-t border-line/70 pt-3 text-[12.5px] italic leading-snug text-muted" data-testid="daily-line">
            <Quote size={14} className="mt-0.5 shrink-0 text-subtle" /> {line}
          </p>
        )}
      </div>
    </section>
  );
}

/** Shown when no body weight is known – calories, protein and plans need it. */
export function WeightMissingCard() {
  const weight = useLatestWeight();
  const settings = useSettings();
  const { toast } = useFeedback();
  const [v, setV] = useState('');
  if (weight.kg != null) return null;
  const save = async () => {
    const n = parseDecimal(v);
    const kg = n == null ? null : unitToKg(n, settings.unit);
    if (kg == null || kg < 30 || kg > 300) return toast('Bitte ein gültiges Gewicht eingeben', 'error');
    await saveManualMetric('weight_kg', dayKey(), Math.round(kg * 10) / 10);
    toast('Gewicht gespeichert – Kalorien und Ziele passen jetzt', 'success');
  };
  return (
    <section className="mb-3 rounded-3xl bg-area-body/10 p-4 ring-2 ring-area-body/50" data-testid="weight-missing">
      <div className="flex items-start gap-3">
        <span className="chip chip-body h-9 w-9 shrink-0">
          <Scale size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-semibold">Dein Gewicht fehlt noch</div>
          <p className="text-[12px] text-muted">Ohne Gewicht stimmen Kalorien, Protein und Trainingsplan nicht.</p>
        </div>
      </div>
      <form
        className="mt-3 grid gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <MeasureWheel label="Körpergewicht" value={v} onChange={setV} unit={settings.unit} decimals={1} rows={3} className="!bg-surface/80" {...(settings.unit === 'kg' ? { min: 30, max: 300, start: 75 } : { min: 67, max: 661, start: 165 })} />
        <button type="submit" className="h-11 rounded-full bg-area-body px-5 text-[13.5px] font-semibold text-white active:scale-95">
          Speichern
        </button>
      </form>
    </section>
  );
}
