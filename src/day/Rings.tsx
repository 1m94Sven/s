import { useEffect, useId, useState } from 'react';
import { Check } from 'lucide-react';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { RING_KEYS, dayScore, isTrained, ringPct, type DayStat, type RingGoals, type RingKey } from './model';

export const RING_NAME: Record<RingKey, string> = { kcal: 'Bewegen', steps: 'Schritte', train: 'Training' };
export const RING_UNIT: Record<RingKey, string> = { kcal: 'kcal', steps: '', train: 'Min.' };

/** The three big rings with the result of the day in the middle. */
export function DayRings({ day, goals, size = 156, stroke = 15 }: { day: DayStat; goals: RingGoals; size?: number; stroke?: number }) {
  const id = useId();
  const score = dayScore(day, goals);
  // wind up from 0 on the first look, afterwards glide to the new value
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => requestAnimationFrame(() => setOn(true)));
    return () => cancelAnimationFrame(t);
  }, []);
  const c = size / 2;
  const gap = Math.max(2, stroke * 0.16);
  const text = RING_KEYS.map((k) => {
    const p = ringPct(day, k, goals);
    return `${RING_NAME[k]} ${p == null ? 'Ruhetag' : `${Math.round(p * 100)} Prozent`}`;
  }).join(', ');
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Tagesergebnis ${score} Prozent. ${text}`}
      data-testid="rings"
      data-score={score}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 overflow-visible" aria-hidden>
        <defs>
          {RING_KEYS.map((k) => (
            // drawn rotated by -90°: this way the light tone sits at the start on top
            <linearGradient key={k} id={`${id}${k}`} x1="1" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={`rgb(var(--ring-${k}-b))`} />
              <stop offset="1" stopColor={`rgb(var(--ring-${k}-a))`} />
            </linearGradient>
          ))}
          <filter id={`${id}s`} x="-60%" y="-60%" width="220%" height="220%">
            <feDropShadow dx="0" dy="0" stdDeviation={stroke * 0.22} floodColor="#000" floodOpacity="0.45" />
          </filter>
        </defs>
        {RING_KEYS.map((k, i) => {
          const r = c - stroke / 2 - i * (stroke + gap);
          const C = 2 * Math.PI * r;
          const raw = ringPct(day, k, goals);
          const p = on ? (raw ?? 0) : 0;
          const lap = Math.min(0.97, Math.max(0, p - 1));
          const ease = `1.1s cubic-bezier(.22,.9,.28,1) ${i * 90}ms`;
          const a = lap * 2 * Math.PI;
          return (
            <g key={k} fill="none" strokeWidth={stroke} strokeLinecap="round">
              <circle cx={c} cy={c} r={r} stroke={`rgb(var(--ring-${k}-a) / ${raw == null ? 0.08 : 0.17})`} strokeDasharray={raw == null ? '1 9' : undefined} />
              <circle
                cx={c}
                cy={c}
                r={r}
                stroke={`url(#${id}${k})`}
                strokeDasharray={`${Math.min(1, p) * C} ${C}`}
                style={{ opacity: p > 0.004 ? 1 : 0, transition: `stroke-dasharray ${ease}, opacity .2s` }}
              />
              {/* second lap: runs over its own start, the shadow shows where it is */}
              {lap > 0.01 && (
                <>
                  <circle
                    cx={c + r * Math.cos(a)}
                    cy={c + r * Math.sin(a)}
                    r={stroke / 2 - 0.5}
                    fill={`rgb(var(--ring-${k}-b))`}
                    strokeWidth={0}
                    filter={`url(#${id}s)`}
                    className="animate-fade-in"
                  />
                  <circle cx={c} cy={c} r={r} stroke={`rgb(var(--ring-${k}-b))`} strokeDasharray={`${lap * C} ${C}`} style={{ transition: `stroke-dasharray ${ease}` }} />
                </>
              )}
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="num text-center font-bold leading-none tracking-[-0.03em]" style={{ fontSize: size * (score === 100 ? 0.145 : 0.17) }}>
          <AnimatedNumber value={score} />
          <span className="font-semibold text-subtle" style={{ fontSize: size * 0.08 }}>
            {'\u200a'}%
          </span>
        </div>
      </div>
    </div>
  );
}

/** Small rings for the week and the calendar. Days with training get a filled centre with a tick. */
export function MiniRings({ day, goals, size = 38, planned }: { day: DayStat | undefined; goals: RingGoals; size?: number; planned?: boolean }) {
  const w = size * 0.088;
  const c = size / 2;
  const trained = !!day && isTrained(day);
  return (
    <span className="relative grid place-items-center" style={{ width: size, height: size }} aria-hidden>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90">
        {RING_KEYS.map((k, i) => {
          const r = c - w / 2 - i * (w + size * 0.022);
          const C = 2 * Math.PI * r;
          const p = day ? (ringPct(day, k, goals) ?? 0) : 0;
          return (
            <g key={k} fill="none" strokeWidth={w} strokeLinecap="round">
              <circle cx={c} cy={c} r={r} stroke={day ? `rgb(var(--ring-${k}-a) / 0.18)` : 'rgb(var(--fg) / 0.06)'} />
              {p > 0.01 && <circle cx={c} cy={c} r={r} stroke={`rgb(var(--ring-${k}-a))`} strokeDasharray={`${Math.min(1, p) * C} ${C}`} />}
            </g>
          );
        })}
      </svg>
      {trained ? (
        <span
          className="relative grid place-items-center rounded-full bg-gradient-to-br from-[rgb(var(--ring-train-b))] to-[rgb(var(--ring-train-a))] text-black"
          style={{ width: size * 0.4, height: size * 0.4 }}
        >
          <Check size={size * 0.27} strokeWidth={4} />
        </span>
      ) : planned ? (
        <span className="relative rounded-full bg-area-train" style={{ width: size * 0.15, height: size * 0.15 }} />
      ) : null}
    </span>
  );
}
