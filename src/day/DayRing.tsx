import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { GOAL_KEYS, dayScore, goalPct, isPerfect, isTrained, type DayGoals, type DayStat, type GoalKey } from './model';
import { skyAt, type Sky } from './sky';

export const GOAL_NAME: Record<GoalKey, string> = { kcal: 'Bewegen', steps: 'Schritte', train: 'Training' };
export const GOAL_UNIT: Record<GoalKey, string> = { kcal: 'kcal', steps: '', train: 'Min.' };

const cap = (p: number | null) => Math.max(0, Math.min(1, p ?? 0));
const point = (r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;
};

/** One ring, one part per goal. On rest days training does not count, so the ring has two parts. */
function parts(day: DayStat | undefined, goals: DayGoals, r: number, w: number, space: number) {
  const keys = GOAL_KEYS.filter((k) => !day || goalPct(day, k, goals) != null);
  // round ends stick out by half the line width on both sides
  const gap = (((w + space) / r) * 180) / Math.PI;
  const span = 360 / keys.length;
  return keys.map((k, i) => {
    const a = i * span + gap / 2;
    const b = (i + 1) * span - gap / 2;
    return { k, p: day ? cap(goalPct(day, k, goals)) : 0, d: `M${point(r, a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${point(r, b)}` };
  });
}

/** Moves on with the clock while the page is open. */
function useSky(): Sky {
  const [sky, setSky] = useState(() => skyAt(new Date()));
  useEffect(() => {
    const tick = () => document.visibilityState === 'visible' && setSky(skyAt(new Date()));
    const t = setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return sky;
}

/** The sun, orange when it rises and sets. */
function Sun({ low, size }: { low: boolean; size: number }) {
  return (
    <svg viewBox="-10 -10 20 20" width={size} height={size} data-sun="" fill="currentColor" stroke="currentColor" style={{ color: low ? '#FF8A3D' : '#FFB81F' }} aria-hidden>
      <circle r="4.4" stroke="none" />
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d="M0 -7V-9" transform={`rotate(${i * 45})`} strokeWidth="1.8" strokeLinecap="round" />
      ))}
    </svg>
  );
}

/** The day in one ring: every goal fills its own part, the result stands in the middle. `live` = today: the sun is shown from sunrise to sunset. */
export function DayRing({ day, goals, live, size = 148 }: { day: DayStat; goals: DayGoals; live: boolean; size?: number }) {
  const score = dayScore(day, goals);
  const sky = useSky();
  // the parts fill up on the first look, afterwards they glide to the new value
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => requestAnimationFrame(() => setOn(true)));
    return () => cancelAnimationFrame(t);
  }, []);
  const text = GOAL_KEYS.map((k) => {
    const p = goalPct(day, k, goals);
    return `${GOAL_NAME[k]} ${p == null ? 'Ruhetag' : `${Math.round(p * 100)} Prozent`}`;
  }).join(', ');
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Tagesergebnis ${score} Prozent. ${text}`}
      data-testid="day-ring"
      data-score={score}
    >
      <svg viewBox="0 0 100 100" width={size} height={size} className="block" aria-hidden>
        <defs>
          {GOAL_KEYS.map((k) => (
            <linearGradient key={k} id={`goal-${k}-${size}`} gradientUnits="userSpaceOnUse" x1="0" y1="100" x2="100" y2="0">
              <stop stopColor={`rgb(var(--goal-${k}-a))`} />
              <stop offset="1" stopColor={`rgb(var(--goal-${k}-b))`} />
            </linearGradient>
          ))}
        </defs>
        {parts(day, goals, 45.2, 9, 5.8).map(({ k, p, d }, i) => (
          <g key={k} fill="none" strokeWidth="9" strokeLinecap="round" data-part={k}>
            <path d={d} stroke={`rgb(var(--goal-${k}-a) / 0.17)`} />
            {p > 0.005 && (
              <path
                d={d}
                pathLength={100}
                stroke={`url(#goal-${k}-${size})`}
                strokeDasharray="100 200"
                style={{ strokeDashoffset: on ? 100 - p * 100 : 99.9, transition: `stroke-dashoffset 1s cubic-bezier(.22,.9,.28,1) ${i * 130}ms` }}
              />
            )}
          </g>
        ))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden>
        {live && sky.up && (
          <span style={{ marginTop: -size * 0.07, marginBottom: size * 0.035 }}>
            <Sun low={sky.glow > 0.4} size={Math.round(size * 0.13)} />
          </span>
        )}
        <span className="num font-bold leading-none tracking-[-0.045em]" style={{ fontSize: size * 0.25 }}>
          <AnimatedNumber value={score} />
          <span className="font-semibold tracking-normal text-subtle" style={{ fontSize: size * 0.11 }}>
            {'\u200a'}%
          </span>
        </span>
      </div>
    </div>
  );
}

/** One day in the week and the calendar: tick = trained, golden tick = all goals reached, dot = planned. */
export function MiniRing({ day, goals, size = 38, planned }: { day: DayStat | undefined; goals: DayGoals; size?: number; planned?: boolean }) {
  const gold = !!day && isPerfect(day, goals);
  const trained = !!day && isTrained(day);
  return (
    <span className="relative grid place-items-center" style={{ width: size, height: size }} aria-hidden data-gold={gold || undefined}>
      <svg viewBox="0 0 100 100" width={size} height={size} className="absolute inset-0">
        {parts(day, goals, 43, 13, 6).map(({ k, p, d }) => (
          <g key={k} fill="none" strokeWidth="13" strokeLinecap="round">
            <path d={d} stroke={day ? `rgb(var(--goal-${k}-a) / 0.19)` : 'rgb(var(--fg) / 0.08)'} />
            {p > 0.02 && <path d={d} pathLength={100} stroke={`rgb(var(--goal-${k}-a))`} strokeDasharray={`${p * 100} 200`} />}
          </g>
        ))}
      </svg>
      {gold || trained ? (
        <DoneMark size={size * 0.46} gold={gold} />
      ) : planned ? (
        <span className="relative rounded-full bg-area-train" style={{ width: size * 0.17, height: size * 0.17 }} />
      ) : null}
    </span>
  );
}

/** Tick of a trained day, golden with all goals. Also used in the legends. */
export function DoneMark({ size, gold }: { size: number; gold?: boolean }) {
  return (
    <span
      className="relative grid shrink-0 place-items-center rounded-full text-black"
      style={{ width: size, height: size, background: gold ? '#FFBE1F' : 'rgb(var(--goal-train-b))' }}
    >
      <Check size={size * 0.66} strokeWidth={4} />
    </span>
  );
}
