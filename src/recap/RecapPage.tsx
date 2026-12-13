import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { Award, Dumbbell, Footprints, Repeat, RotateCcw, Share2, Timer, Weight, X } from 'lucide-react';
import { dayKey } from '@/lib/day';
import { useSettings } from '@/hooks/useData';
import { fmtVolume, fmtWeight } from '@/lib/units';
import { describePR } from '@/components/workout/PRCelebration';
import { RECORD_LABELS } from '@/lib/labels';
import { cardioKind } from '@/cardio/model';
import { Logo } from '@/components/layout/Logo';
import { useRecap } from './useRecap';
import type { RecapPeriod, RecapSlide } from './model';

export const SLIDE_MS = 6000;

const n0 = (v: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(v);
const n1 = (v: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(v);

/** Background per slide – colourful normally, calm in clean mode. */
const THEMES: Record<RecapSlide['kind'], string> = {
  intro: 'linear-gradient(160deg, #0E0F11 0%, #1B2408 60%, #3E6A06 100%)',
  training: 'linear-gradient(160deg, #3E6A06 0%, #5C9608 55%, #9BE21C 100%)',
  volume: 'linear-gradient(160deg, #7C2D12 0%, #E2621B 60%, #FDBA74 100%)',
  top: 'linear-gradient(160deg, #1E1B4B 0%, #4F46E5 60%, #A5B4FC 100%)',
  records: 'linear-gradient(160deg, #713F12 0%, #CA8A04 55%, #FDE047 100%)',
  steps: 'linear-gradient(160deg, #083344 0%, #0891B2 60%, #67E8F9 100%)',
  cardio: 'linear-gradient(160deg, #042F2E 0%, #0F766E 60%, #5EEAD4 100%)',
  empty: 'linear-gradient(160deg, #18181B 0%, #3F3F46 100%)',
  outro: 'linear-gradient(160deg, #0E0F11 0%, #1B2408 70%, #2E4A06 100%)',
};

/** Number that counts up when the slide appears. */
function CountUp({ value, format = n0, ms = 900 }: { value: number; format?: (v: number) => string; ms?: number }) {
  const [shown, setShown] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? value : 0));
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setShown(value);
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setShown(value * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <span className="num">{format(shown)}</span>;
}

function Big({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="recap-rise" style={{ animationDelay: '120ms' }}>
      <div className="text-[64px] font-extrabold leading-[0.95] tracking-tight">{children}</div>
      {sub && <div className="mt-2 text-[17px] font-semibold opacity-90">{sub}</div>}
    </div>
  );
}

function Kicker({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="recap-rise mb-5 flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.14em] opacity-80">
      {icon}
      {children}
    </div>
  );
}

function Note({ children, delay = 380 }: { children: ReactNode; delay?: number }) {
  return (
    <p className="recap-rise mt-6 text-[16px] font-medium leading-snug opacity-90" style={{ animationDelay: `${delay}ms` }}>
      {children}
    </p>
  );
}

function trend(cur: number, prev: number, what: string): string | null {
  if (prev <= 0) return null;
  const pct = Math.round(((cur - prev) / prev) * 100);
  if (Math.abs(pct) < 3) return `Genauso viel ${what} wie im Zeitraum davor.`;
  return pct > 0 ? `${pct} % mehr ${what} als im Zeitraum davor.` : `${-pct} % weniger ${what} als im Zeitraum davor.`;
}

function SlideBody({ s, onReplay, onClose }: { s: RecapSlide; onReplay: () => void; onClose: () => void }) {
  const { unit } = useSettings();
  switch (s.kind) {
    case 'intro':
      return (
        <>
          <div className="recap-rise mb-8">
            <Logo size={52} />
          </div>
          <Kicker icon={null}>Dein Rückblick · {s.range}</Kicker>
          <Big>{s.title}</Big>
          <Note>
            Du warst an <b>{s.activeDays}</b> von {s.days} Tagen aktiv. Schauen wir, was dabei rausgekommen ist.
          </Note>
        </>
      );
    case 'training':
      return (
        <>
          <Kicker icon={<Dumbbell size={16} />}>Training</Kicker>
          <Big sub={s.workouts === 1 ? 'Workout' : 'Workouts'}>
            <CountUp value={s.workouts} />
          </Big>
          <div className="recap-rise mt-8 grid grid-cols-3 gap-3" style={{ animationDelay: '260ms' }}>
            <Stat label="Minuten" value={<CountUp value={s.minutes} />} />
            <Stat label="Sätze" value={<CountUp value={s.sets} />} />
            <Stat label="Wdh." value={<CountUp value={s.reps} />} />
          </div>
          {trend(s.workouts, s.prevWorkouts, 'Workouts') && <Note delay={480}>{trend(s.workouts, s.prevWorkouts, 'Workouts')}</Note>}
        </>
      );
    case 'volume':
      return (
        <>
          <Kicker icon={<Weight size={16} />}>Bewegtes Gewicht</Kicker>
          <Big sub="insgesamt gehoben">
            <CountUp value={s.kg} format={(v) => fmtVolume(v, unit, true)} />
          </Big>
          {s.thing && (
            <Note>
              Das ist so viel wie{' '}
              <b>
                {n1(s.thing.count)} {s.thing.label}
              </b>
              .
            </Note>
          )}
          {trend(s.kg, s.prevKg, 'Gewicht') && <Note delay={560}>{trend(s.kg, s.prevKg, 'Gewicht')}</Note>}
        </>
      );
    case 'top':
      return (
        <>
          <Kicker icon={<Repeat size={16} />}>Deine Lieblingsübung</Kicker>
          <Big sub={`${s.sets} Sätze`}>
            <span className="text-[44px] leading-tight">{s.name}</span>
          </Big>
          {s.bestKg != null && s.bestKg > 0 && (
            <Note>
              Bester Satz: <b>{fmtWeight(s.bestKg, unit)}{s.bestReps ? ` × ${s.bestReps}` : ''}</b>
            </Note>
          )}
        </>
      );
    case 'records':
      return (
        <>
          <Kicker icon={<Award size={16} />}>Neue Bestleistungen</Kicker>
          <Big sub={s.count === 1 ? 'neuer Rekord' : 'neue Rekorde'}>
            <CountUp value={s.count} />
          </Big>
          <ul className="mt-8 space-y-2.5">
            {s.list.map((r, i) => (
              <li key={i} className="recap-rise rounded-2xl bg-black/20 px-4 py-3 backdrop-blur" style={{ animationDelay: `${300 + i * 120}ms` }}>
                <div className="truncate text-[15px] font-bold">{r.name}</div>
                <div className="text-[13px] opacity-85">
                  {RECORD_LABELS[r.type]}: <span className="num font-semibold">{describePR(r, unit)}</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      );
    case 'steps':
      return (
        <>
          <Kicker icon={<Footprints size={16} />}>Unterwegs</Kicker>
          <Big sub="Schritte">
            <CountUp value={s.total} />
          </Big>
          <div className="recap-rise mt-8 grid grid-cols-2 gap-3" style={{ animationDelay: '260ms' }}>
            <Stat label="pro Tag" value={<CountUp value={s.perDay} />} />
            <Stat label="Kilometer" value={<CountUp value={s.km} format={n1} />} />
          </div>
          <Note delay={480}>
            {s.thing ? (
              <>
                Das sind <b>{n1(s.thing.count)} {s.thing.label}</b>.{' '}
              </>
            ) : null}
            Stärkster Tag: <b>{s.bestDay}</b> mit {n0(s.best)} Schritten.
          </Note>
        </>
      );
    case 'cardio':
      return (
        <>
          <Kicker icon={<Timer size={16} />}>Ausdauer</Kicker>
          <Big sub="Minuten Ausdauer">
            <CountUp value={s.minutes} />
          </Big>
          <div className="recap-rise mt-8 grid grid-cols-2 gap-3" style={{ animationDelay: '260ms' }}>
            <Stat label={s.sessions === 1 ? 'Einheit' : 'Einheiten'} value={<CountUp value={s.sessions} />} />
            <Stat label="Kilometer" value={<CountUp value={s.km} format={n1} />} />
          </div>
          {s.topKind && (
            <Note delay={480}>
              Am meisten: <b>{cardioKind(s.topKind).label}</b>
            </Note>
          )}
        </>
      );
    case 'empty':
      return (
        <>
          <Kicker icon={<Dumbbell size={16} />}>Noch ruhig hier</Kicker>
          <Big>Dein Rückblick wartet.</Big>
          <Note>Trainiere, gehe spazieren oder trage Ausdauer ein – dann füllt sich deine Story von selbst.</Note>
          <End onReplay={onReplay} onClose={onClose} />
        </>
      );
    case 'outro':
      return (
        <>
          <Kicker icon={null}>Auf einen Blick</Kicker>
          <dl className="recap-card recap-rise space-y-0 divide-y divide-white/10 rounded-3xl bg-white/10 px-5 py-2 backdrop-blur" style={{ animationDelay: '120ms' }}>
            {s.lines.map((l) => (
              <div key={l.label} className="flex items-baseline justify-between gap-3 py-3">
                <dt className="text-[14px] opacity-80">{l.label}</dt>
                <dd className="num text-[20px] font-bold">{l.value}</dd>
              </div>
            ))}
          </dl>
          <div className="recap-rise mt-6 flex items-center gap-2 opacity-80" style={{ animationDelay: '320ms' }}>
            <Logo size={22} />
            <span className="text-[13px] font-semibold">heben</span>
          </div>
          <End onReplay={onReplay} onClose={onClose} />
        </>
      );
  }
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="recap-card rounded-2xl bg-black/20 px-3 py-3 backdrop-blur">
      <div className="text-[24px] font-extrabold leading-none">{value}</div>
      <div className="mt-1 text-[12px] font-medium opacity-80">{label}</div>
    </div>
  );
}

function End({ onReplay, onClose }: { onReplay: () => void; onClose: () => void }) {
  const nav = useNavigate();
  const [params] = useSearchParams();
  return (
    <>
      {params.get('p') !== 'month' && (
        <button
          onClick={() => nav('/share', { replace: true })}
          data-recap-control
          data-testid="recap-share"
          className="recap-rise relative z-10 mt-8 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#9BE21C] text-[15px] font-bold text-[#0E0F11]"
          style={{ animationDelay: '380ms' }}
        >
          <Share2 size={17} /> Als Story-Bild teilen
        </button>
      )}
      <div className="recap-rise relative z-10 mt-3 flex gap-2" style={{ animationDelay: '420ms' }} data-recap-control>
      <button onClick={onReplay} className="recap-btn flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-white/15 text-[15px] font-semibold backdrop-blur">
        <RotateCcw size={17} /> Nochmal
      </button>
      <button onClick={onClose} className="recap-btn-primary flex h-12 flex-1 items-center justify-center rounded-full bg-white text-[15px] font-bold text-[#0E0F11]">
        Fertig
      </button>
      </div>
    </>
  );
}

/** Full-screen story: tap right → next, tap left → back, hold → pause. */
export default function RecapPage() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const period: RecapPeriod = params.get('p') === 'month' ? 'month' : 'week';
  const [today] = useState(() => dayKey());
  const recap = useRecap(period, today);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [run, setRun] = useState(0); // bumps to restart the progress animation
  const press = useRef<{ t: number; x: number } | null>(null);
  const count = recap?.slides.length ?? 0;
  const last = i >= count - 1;

  const close = useCallback(() => {
    if ((window.history.state?.idx ?? 0) > 0) nav(-1);
    else nav('/', { replace: true });
  }, [nav]);
  const go = useCallback((d: number) => setI((x) => Math.min(Math.max(0, x + d), Math.max(0, count - 1))), [count]);
  const replay = () => {
    setI(0);
    setRun((r) => r + 1);
  };

  useEffect(() => setI(0), [period]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight' || e.key === ' ') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close, go]);

  if (!recap) return <div className="fixed inset-0 z-[80] bg-[#0E0F11]" />;
  const slide = recap.slides[Math.min(i, count - 1)];

  const down = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-recap-control]')) return;
    press.current = { t: Date.now(), x: e.clientX };
    setPaused(true);
  };
  const up = (e: React.PointerEvent) => {
    const p = press.current;
    press.current = null;
    setPaused(false);
    if (!p || Date.now() - p.t > 350) return; // long press only pauses
    const w = (e.currentTarget as HTMLElement).clientWidth;
    go(e.clientX < w / 3 ? -1 : 1);
  };

  return (
    <div
      className="recap fixed inset-0 z-[80] flex select-none flex-col overflow-hidden text-white"
      style={{ background: THEMES[slide.kind], transition: 'background .5s' } as CSSProperties}
      data-testid="recap"
      data-slide={slide.kind}
      role="dialog"
      aria-label="Rückblick"
    >
      {/* progress bars + controls */}
      <div className="relative z-10 px-3" style={{ paddingTop: 'calc(var(--safe-top) + 10px)' }} data-recap-control>
        <div className="flex gap-1" aria-hidden>
          {recap.slides.map((_, k) => (
            <div key={k} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30">
              <div
                key={`${k}-${run}-${k === i ? 'on' : 'off'}`}
                className={clsx('h-full rounded-full bg-white', k < i && 'w-full', k > i && 'w-0', k === i && 'recap-progress')}
                style={k === i ? { animationDuration: `${SLIDE_MS}ms`, animationPlayState: paused ? 'paused' : 'running' } : undefined}
                onAnimationEnd={() => !last && go(1)}
              />
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <div className="flex gap-1 rounded-full bg-black/20 p-0.5 text-[12.5px] font-semibold backdrop-blur" role="tablist" aria-label="Zeitraum">
            {(['week', 'month'] as const).map((p) => (
              <button
                key={p}
                role="tab"
                aria-selected={period === p}
                onClick={() => setParams({ p }, { replace: true })}
                className={clsx('rounded-full px-3 py-1.5 transition', period === p ? 'bg-white text-[#0E0F11]' : 'opacity-80')}
              >
                {p === 'week' ? '7 Tage' : '30 Tage'}
              </button>
            ))}
          </div>
          <button onClick={close} aria-label="Rückblick schließen" className="grid h-10 w-10 place-items-center rounded-full bg-black/20 backdrop-blur">
            <X size={20} />
          </button>
        </div>
      </div>

      {/* tap zones over the whole slide */}
      <div className="relative flex flex-1 flex-col justify-center px-7 pb-[calc(var(--safe-bottom)+40px)]" onPointerDown={down} onPointerUp={up} onPointerCancel={() => setPaused(false)}>
        <div key={`${slide.kind}-${i}-${run}-${period}`} className="mx-auto w-full max-w-md">
          <SlideBody s={slide} onReplay={replay} onClose={close} />
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--safe-bottom)+14px)] text-center text-[11.5px] opacity-60">
          {i + 1} / {count} · Tippen zum Weiterblättern
        </div>
      </div>
    </div>
  );
}
