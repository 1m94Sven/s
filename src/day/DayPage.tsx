import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Apple, Beef, CalendarDays, Check, ChevronLeft, ChevronRight, Droplet, Dumbbell, Moon, Pill, Scale, Target, Weight, X } from 'lucide-react';
import { db } from '@/db/db';
import { useHealthContext } from '@/hooks/useHealth';
import { useSettings } from '@/hooks/useData';
import { valueOn } from '@/health/merge';
import { cardioKind, waterGoalMl } from '@/cardio/model';
import { dayTotals, useDayEntries, useLatestWeight, useTargets } from '@/components/nutrition/shared';
import { MEALS } from '@/nutrition/repo';
import { addDays, dayKey, dayLong, relativeDayKey } from '@/lib/day';
import { formatDuration, fmtTime } from '@/lib/time';
import { fmtNumber, fmtVolume, fmtWeight } from '@/lib/units';
import { IconButton } from '@/components/ui/Button';
import { SectionTitle } from '@/components/ui/PageHeader';
import { dosesOn } from '@/meds/model';
import { DayMountains } from './Mountains';
import { GoalValues } from './GoalValues';
import { GoalsSheet } from './GoalsSheet';
import { dayScore, hint, isPerfect, isTrained } from './model';
import { useDays, useDayGoals, useWaterGoalSource } from './useDays';

export default function DayPage() {
  const { date = '' } = useParams();
  const today = dayKey();
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && dayKey(new Date(`${date}T12:00:00`)) === date;
  if (!valid || date > today) return <Navigate to={`/day/${today}`} replace />;
  return <Day key={date} date={date} today={today} />;
}

function Day({ date, today }: { date: string; today: string }) {
  const nav = useNavigate();
  const goals = useDayGoals();
  const settings = useSettings();
  const day = useDays(date, date)?.get(date);
  const [edit, setEdit] = useState(false);
  const go = (d: string) => nav(`/day/${d}`, { replace: true });
  const rel = relativeDayKey(date, today);
  const long = dayLong(date);
  return (
    <div className="page" data-testid="day-page">
      <header className="mb-3 flex items-center gap-1.5 pt-1">
        <IconButton label="Vorheriger Tag" variant="secondary" onClick={() => go(addDays(date, -1))}>
          <ChevronLeft size={20} />
        </IconButton>
        <div className="min-w-0 flex-1 text-center">
          <h1 className="truncate text-[17px] font-bold tracking-[-0.02em]">{rel === long ? long.replace(/ \d{4}$/, '') : rel}</h1>
          {rel !== long && <p className="truncate text-[11.5px] text-muted">{long}</p>}
        </div>
        <IconButton label="Nächster Tag" variant="secondary" disabled={date >= today} onClick={() => go(addDays(date, 1))}>
          <ChevronRight size={20} />
        </IconButton>
      </header>

      {day ? (
        <section className="card p-4">
          <DayMountains day={day} goals={goals} live={date === today} wide />
          <p className="num mt-3 text-center text-[34px] font-bold leading-none tracking-[-0.04em]">
            <AnimatedNumber value={dayScore(day, goals)} />
            <span className="text-[18px] font-semibold tracking-normal text-subtle">{'\u200a'}%</span>
          </p>
          <p className="mx-auto mt-1.5 max-w-[300px] text-center text-[13px] font-medium text-muted">
            {date === today || isPerfect(day, goals)
              ? hint(day, goals)
              : isTrained(day)
                ? 'Trainiert – dieser Tag zählt.'
                : day.rest
                  ? 'Ruhetag in deinem Programm.'
                  : 'Kein Training an diesem Tag.'}
          </p>
          <div className="mt-4">
            <GoalValues day={day} goals={goals} big />
          </div>
          {day.kcalEst && day.kcal != null && (
            <p className="mt-3 text-[11px] leading-snug text-subtle">
              Kalorien geschätzt aus Schritten, Training und Gewicht. Mit einer Uhr oder Health-Verbindung werden sie gemessen.
            </p>
          )}
        </section>
      ) : (
        <div className="card h-[430px]" />
      )}

      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        <button type="button" onClick={() => setEdit(true)} className="card flex h-12 items-center justify-center gap-2 text-[13px] font-semibold transition active:scale-[.98]">
          <Target size={16} className="text-area-train" /> Ziele ändern
        </button>
        <Link to={`/calendar?m=${date.slice(0, 7)}`} className="card flex h-12 items-center justify-center gap-2 text-[13px] font-semibold transition active:scale-[.98]">
          <CalendarDays size={16} className="text-area-body" /> Trainingstage
        </Link>
      </div>

      <DayTiles date={date} volume={day?.volume ?? 0} />

      {day && isTrained(day) && (
        <>
          <SectionTitle area="train">Training</SectionTitle>
          <div className="card divide-y divide-line/60">
            {day.workouts.map((w) => (
              <Line
                key={w.id}
                to={`/history/${w.id}`}
                icon={<Dumbbell size={17} />}
                chip="train"
                title={w.name}
                sub={`${fmtTime(w.startedAt)} · ${formatDuration(w.durationSec)} · ${w.totalSets} Sätze`}
                right={fmtVolume(w.totalVolume, settings.unit, true)}
              />
            ))}
            {day.cardio.map((c) => (
              <Line
                key={c.id}
                to="/activity"
                icon={<span className="text-[16px] leading-none">{cardioKind(c.kind).emoji}</span>}
                chip="move"
                title={cardioKind(c.kind).label}
                sub={`${fmtNumber(c.minutes)} Min.${c.km ? ` · ${fmtNumber(c.km, 1)} km` : ''}`}
                right={c.kcal ? `${fmtNumber(c.kcal)} kcal` : ''}
              />
            ))}
          </div>
        </>
      )}

      <Meals date={date} />
      <DayMeds date={date} />
      <GoalsSheet open={edit} onClose={() => setEdit(false)} goals={goals} />
    </div>
  );
}

function Line({ to, icon, chip, title, sub, right }: { to: string; icon: ReactNode; chip: string; title: string; sub: string; right?: ReactNode }) {
  return (
    <Link to={to} className="flex items-center gap-3 px-3.5 py-3">
      <span className={`chip chip-${chip} h-9 w-9 shrink-0 rounded-xl`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-semibold">{title}</span>
        <span className="num block truncate text-[11.5px] text-muted">{sub}</span>
      </span>
      {right && <span className="num shrink-0 text-[12.5px] font-semibold">{right}</span>}
      <ChevronRight size={15} className="shrink-0 text-subtle" />
    </Link>
  );
}

function DayTiles({ date, volume }: { date: string; volume: number }) {
  const settings = useSettings();
  const entries = useDayEntries(date);
  const targets = useTargets(date);
  const weight = useLatestWeight();
  const programL = useWaterGoalSource();
  const water = useLiveQuery(async () => (await db.water.get(date))?.ml ?? 0, [date]);
  const sleep = useLiveQuery(async () => (await db.sleepEntries.where('date').equals(date).toArray()).sort((a, b) => b.totalMin - a.totalMin)[0] ?? null, [date]);
  const health = useHealthContext(180);
  const kg = health.loaded ? valueOn(health.merged, 'weight_kg', date)?.value : undefined;
  const t = useMemo(() => (entries?.length ? dayTotals(entries) : null), [entries]);
  if (!entries || water === undefined || sleep === undefined || programL === undefined) return null;
  const goalMl = waterGoalMl({ programL, weightKg: weight.kg });
  return (
    <div className="mt-2.5 grid grid-cols-2 gap-2.5">
      <Tile
        to={`/nutrition?date=${date}`}
        icon={<Apple size={15} />}
        chip="food"
        label="Gegessen"
        value={t ? fmtNumber(t.kcal) : '–'}
        unit="kcal"
        of={targets.kcal ? t && t.kcal / targets.kcal : null}
        sub={targets.kcal ? `Ziel ${fmtNumber(targets.kcal)}` : 'kein Ziel'}
      />
      <Tile
        to={`/nutrition?date=${date}`}
        icon={<Beef size={15} />}
        chip="rose"
        label="Eiweiß"
        value={t ? fmtNumber(t.protein) : '–'}
        unit="g"
        of={targets.protein ? t && t.protein / targets.protein : null}
        sub={targets.protein ? `Ziel ${fmtNumber(targets.protein)} g` : 'kein Ziel'}
      />
      <Tile
        to={`/nutrition?date=${date}`}
        icon={<Droplet size={15} />}
        chip="sky"
        label="Wasser"
        value={water ? fmtNumber(water / 1000, 2) : '–'}
        unit="l"
        of={water / goalMl}
        sub={`Ziel ${fmtNumber(goalMl / 1000, 1)} l`}
      />
      <Tile
        to="/sleep"
        icon={<Moon size={15} />}
        chip="indigo"
        label="Schlaf"
        value={sleep ? formatDuration(sleep.totalMin * 60) : '–'}
        of={sleep ? sleep.totalMin / 480 : null}
        sub={sleep ? `Ergebnis ${sleep.score}` : 'nicht eingetragen'}
      />
      <Tile
        to="/body"
        icon={<Scale size={15} />}
        chip="body"
        label="Gewicht"
        value={kg != null ? fmtWeight(kg, settings.unit) : '–'}
        sub={kg != null ? 'an diesem Tag' : 'nicht gewogen'}
      />
      <Tile to="/stats" icon={<Weight size={15} />} chip="train" label="Volumen" value={volume ? fmtVolume(volume, settings.unit, true) : '–'} sub="bewegtes Gewicht" />
    </div>
  );
}

function Tile({
  to,
  icon,
  chip,
  label,
  value,
  unit,
  sub,
  of,
}: {
  to: string;
  icon: ReactNode;
  chip: string;
  label: string;
  value: string;
  unit?: string;
  sub: string;
  of?: number | null;
}) {
  return (
    <Link to={to} className={`card chip-${chip} block p-3.5 transition active:scale-[.98]`}>
      <span className="flex items-center gap-2 text-[12px] font-medium text-muted">
        <span className={`chip chip-${chip} h-6 w-6 rounded-lg`}>{icon}</span>
        {label}
      </span>
      <span className="num mt-2 block text-[20px] font-bold leading-none tracking-[-0.02em]">
        {value}
        {unit && value !== '–' && <span className="ml-1 text-[12px] font-medium tracking-normal text-subtle">{unit}</span>}
      </span>
      <span className="mt-1.5 block text-[11.5px] text-subtle">{sub}</span>
      {of != null && (
        <span className="mt-2 block h-1 overflow-hidden rounded-full" style={{ background: 'rgb(var(--chip) / 0.16)' }}>
          <span className="block h-full rounded-full" style={{ width: `${Math.min(100, of * 100)}%`, background: 'rgb(var(--chip))' }} />
        </span>
      )}
    </Link>
  );
}

function Meals({ date }: { date: string }) {
  const entries = useDayEntries(date);
  if (!entries?.length) return null;
  return (
    <>
      <SectionTitle area="food">Mahlzeiten</SectionTitle>
      <div className="card divide-y divide-line/60">
        {MEALS.map((m) => {
          const list = entries.filter((e) => e.meal === m.key);
          if (!list.length) return null;
          return (
            <Line
              key={m.key}
              to={`/nutrition?date=${date}`}
              icon={<Apple size={17} />}
              chip="food"
              title={m.label}
              sub={list.map((e) => e.name).join(', ')}
              right={`${fmtNumber(dayTotals(list).kcal)} kcal`}
            />
          );
        })}
      </div>
    </>
  );
}

function DayMeds({ date }: { date: string }) {
  const data = useLiveQuery(async () => ({ meds: await db.meds.orderBy('order').toArray(), logs: await db.medLogs.where('date').equals(date).toArray() }), [date]);
  const doses = data ? dosesOn(data.meds, data.logs, date) : [];
  if (!doses.length) return null;
  return (
    <>
      <SectionTitle>Medikamente</SectionTitle>
      <div className="card divide-y divide-line/60">
        {doses.map((d) => (
          <Line
            key={d.id}
            to="/meds"
            icon={<Pill size={17} />}
            chip={d.med.color}
            title={d.med.name}
            sub={`${d.time.slice(0, 5)} Uhr${d.med.dose ? ` · ${d.med.dose}` : ''}`}
            right={
              d.status === 'taken' ? (
                <Check size={17} className="text-good" aria-label="genommen" />
              ) : d.status === 'skipped' ? (
                <X size={16} className="text-subtle" aria-label="ausgelassen" />
              ) : d.status === 'missed' ? (
                'verpasst'
              ) : (
                'offen'
              )
            }
          />
        ))}
      </div>
    </>
  );
}
