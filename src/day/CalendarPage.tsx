import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import clsx from 'clsx';
import { CalendarDays, ChevronLeft, ChevronRight, Dumbbell, Flame, Footprints, Star, Timer, Trophy, Weight } from 'lucide-react';
import { db } from '@/db/db';
import type { ProgramResult } from '@/coach/types';
import { useSettings } from '@/hooks/useData';
import { PageHeader } from '@/components/ui/PageHeader';
import { IconButton } from '@/components/ui/Button';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { dayKey, dayLong, parseDay } from '@/lib/day';
import { formatDuration } from '@/lib/time';
import { fmtNumber, fmtVolume } from '@/lib/units';
import { weekStreak } from '@/lib/stats';
import { MiniRings, RING_NAME } from './Rings';
import { RING_KEYS, dayScore, isPerfect, isTrained, monthEnd, monthGrid, monthSum, shiftMonth, valueOf } from './model';
import { useDays, useRingGoals } from './useDays';

const HEAD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const monthName = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' });

/** Trainingstage: a month to fill – every trained day gets its stamp, the rings show the rest. */
export default function CalendarPage() {
  const [params, setParams] = useSearchParams();
  const today = dayKey();
  const thisMonth = `${today.slice(0, 7)}-01`;
  const m = params.get('m');
  const month = m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) && `${m}-01` <= thisMonth ? `${m}-01` : thisMonth;
  const settings = useSettings();
  const goals = useRingGoals();
  const days = useDays(month, monthEnd(month));
  const all = useLiveQuery(async () => (await db.workouts.where('status').equals('completed').toArray()).filter((w) => w.totalSets > 0), []);
  const program = useLiveQuery(async () => (await db.programs.get('current')) ?? null, []);
  const planned = useMemo(() => new Set((program?.result as ProgramResult | undefined)?.days.map((d) => d.weekday) ?? []), [program]);
  const grid = monthGrid(month);
  const inMonth = grid.filter(Boolean).length;
  const list = [...(days?.values() ?? [])];
  const sum = monthSum(list, goals, planned.size || settings.weeklyGoal, inMonth);
  const streak = weekStreak(all ?? []);
  const setMonth = (k: string) => setParams(k === thisMonth ? {} : { m: k.slice(0, 7) }, { replace: true });
  const left = sum.goal - sum.trained;

  return (
    <div className="page" data-testid="calendar-page">
      <PageHeader title="Trainingstage" subtitle="Jeder Tag zählt – füll deinen Monat" icon={<CalendarDays size={17} />} area="train" />

      <section className="card p-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="num text-[44px] font-bold leading-[.9] tracking-[-0.04em]" data-testid="month-trained">
              <AnimatedNumber value={sum.trained} />
              <span className="text-[18px] font-semibold tracking-normal text-subtle"> / {sum.goal}</span>
            </div>
            <div className="mt-1.5 text-[12.5px] text-muted">
              {month === thisMonth ? (left > 0 ? `Noch ${left} bis zum Monatsziel` : 'Monatsziel erreicht – stark!') : left > 0 ? 'Trainingstage' : 'Monatsziel geschafft'}
            </div>
          </div>
          <div className="flex gap-2">
            <Badge icon={<Flame size={15} />} value={streak} label={streak === 1 ? 'Woche' : 'Wochen'} chip="orange" title="Wochen in Folge mit Training" />
            <Badge icon={<Star size={15} />} value={sum.perfect} label="perfekt" chip="gold" title="Tage mit allen Ringen" />
          </div>
        </div>
        {/* one pill for each training day of the goal */}
        <div className="mt-4 flex gap-[3px]" aria-hidden>
          {Array.from({ length: Math.max(sum.goal, sum.trained) }, (_, i) => (
            <span
              key={i}
              className={clsx(
                'h-3.5 min-w-0 flex-1 rounded-full',
                i < sum.trained ? 'bg-gradient-to-b from-[rgb(var(--ring-train-b))] to-[rgb(var(--ring-train-a))]' : 'bg-elevated',
              )}
              style={i < sum.trained ? { animation: `rise-in .4s var(--ease-out) ${i * 28}ms both` } : undefined}
            />
          ))}
        </div>
      </section>

      <section className="card mt-2.5 p-3">
        <div className="mb-2 flex items-center justify-between">
          <IconButton label="Vorheriger Monat" variant="secondary" onClick={() => setMonth(shiftMonth(month, -1))}>
            <ChevronLeft size={20} />
          </IconButton>
          <h2 className="text-[15px] font-bold capitalize tracking-[-0.01em]" aria-live="polite">
            {monthName.format(parseDay(month))}
          </h2>
          <IconButton label="Nächster Monat" variant="secondary" disabled={month >= thisMonth} onClick={() => setMonth(shiftMonth(month, 1))}>
            <ChevronRight size={20} />
          </IconButton>
        </div>
        <div className="grid grid-cols-7 gap-1 pb-1 text-center text-[10.5px] font-semibold text-subtle" aria-hidden>
          {HEAD.map((h) => (
            <span key={h}>{h}</span>
          ))}
        </div>
        <div key={month} className="grid grid-cols-7 gap-1 animate-fade-in">
          {grid.map((date, i) => {
            if (!date) return <span key={`e${i}`} />;
            const d = days?.get(date);
            const n = Number(date.slice(8));
            const plan = planned.has(i % 7);
            const inner = (
              <>
                <span className={clsx('num text-[11px] leading-none', date === today ? 'font-bold' : 'font-medium', date > today || !d || !isTrained(d) ? 'text-muted' : '')}>
                  {n}
                </span>
                <MiniRings day={date > today ? undefined : d} goals={goals} size={34} planned={plan && date >= today} />
              </>
            );
            const cls = 'relative flex flex-col items-center gap-1.5 rounded-xl pb-1.5 pt-2';
            if (date > today)
              return (
                <span key={date} className={clsx(cls, 'opacity-55')} aria-label={`${n}.${plan ? ' geplant' : ''}`} role="img">
                  {inner}
                </span>
              );
            const trained = !!d && isTrained(d);
            const perfect = !!d && isPerfect(d, goals);
            return (
              <Link
                key={date}
                to={`/day/${date}`}
                data-trained={trained || undefined}
                aria-label={`${dayLong(date)}: ${trained ? 'trainiert' : 'kein Training'}${d ? `, ${dayScore(d, goals)} Prozent` : ''}${perfect ? ', alle Ringe zu' : ''}`}
                className={clsx(
                  cls,
                  'transition active:scale-95',
                  trained && 'bg-[rgb(var(--ring-train-b)/0.2)] dark:bg-[rgb(var(--ring-train-a)/0.13)]',
                  date === today && 'ring-2 ring-fg/70',
                )}
              >
                {inner}
                {perfect && <Star size={11} className="absolute right-[3px] top-[3px] fill-amber-400 text-amber-500" aria-hidden />}
              </Link>
            );
          })}
        </div>
        <p className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-muted">
          {RING_KEYS.map((k) => (
            <span key={k} className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: `rgb(var(--ring-${k}-a))` }} />
              {RING_NAME[k]}
            </span>
          ))}
          <span className="flex items-center gap-1">
            <Star size={10} className="fill-amber-400 text-amber-500" /> alle Ringe zu
          </span>
        </p>
      </section>

      <div className="mt-2.5 grid grid-cols-2 gap-2.5" data-testid="month-sums">
        <Sum icon={<Flame size={15} />} color="kcal" label="Aktivkalorien" value={`${list.some((d) => d.kcalEst && d.kcal) ? 'ca. ' : ''}${fmtNumber(sum.kcal)}`} />
        <Sum icon={<Footprints size={15} />} color="steps" label="Schritte" value={fmtNumber(sum.steps)} />
        <Sum icon={<Timer size={15} />} color="train" label="Trainingszeit" value={sum.trainMin ? formatDuration(sum.trainMin * 60) : '0 Min.'} />
        <Sum icon={<Weight size={15} />} color="train" label="Volumen" value={fmtVolume(sum.volume, settings.unit, true)} />
      </div>
      <Best days={list} />
    </div>
  );
}

function Badge({ icon, value, label, chip, title }: { icon: React.ReactNode; value: number; label: string; chip: string; title: string }) {
  return (
    <div className={`chip-${chip} flex w-[66px] flex-col items-center rounded-2xl py-2`} style={{ background: 'rgb(var(--chip) / 0.13)' }} title={title}>
      <span style={{ color: 'rgb(var(--chip))' }}>{icon}</span>
      <span className="num mt-0.5 text-[18px] font-bold leading-tight">{value}</span>
      <span className="text-[10.5px] text-muted">{label}</span>
    </div>
  );
}

function Sum({ icon, color, label, value }: { icon: React.ReactNode; color: string; label: string; value: string }) {
  return (
    <div className="card p-3.5">
      <div className="flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: `rgb(var(--ring-${color}-ink))` }}>
        {icon}
        {label}
      </div>
      <div className="num mt-1.5 text-[20px] font-bold leading-none tracking-[-0.02em]">{value}</div>
    </div>
  );
}

/** The day with the most steps and the longest training of the month. */
function Best({ days }: { days: Parameters<typeof monthSum>[0] }) {
  const top = (k: 'steps' | 'train') => days.filter((d) => valueOf(d, k)).sort((a, b) => valueOf(b, k)! - valueOf(a, k)!)[0];
  const s = top('steps');
  const t = top('train');
  if (!s && !t) return null;
  const when = (d: string) => dayLong(d).replace(/ \d{4}$/, '');
  return (
    <section className="card mt-2.5 divide-y divide-line/60">
      {t && <BestRow to={t.date} icon={<Dumbbell size={16} />} chip="train" label="Längstes Training" when={when(t.date)} value={`${fmtNumber(t.trainMin)} Min.`} />}
      {s && <BestRow to={s.date} icon={<Trophy size={16} />} chip="gold" label="Meiste Schritte" when={when(s.date)} value={fmtNumber(s.steps!)} />}
    </section>
  );
}

function BestRow({ to, icon, chip, label, when, value }: { to: string; icon: React.ReactNode; chip: string; label: string; when: string; value: string }) {
  return (
    <Link to={`/day/${to}`} className="flex items-center gap-3 px-3.5 py-3">
      <span className={`chip chip-${chip} h-9 w-9 shrink-0 rounded-xl`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-semibold">{label}</span>
        <span className="block truncate text-[11.5px] text-muted">{when}</span>
      </span>
      <span className="num text-[13.5px] font-bold">{value}</span>
    </Link>
  );
}
