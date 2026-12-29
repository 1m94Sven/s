import { useEffect, useId, useState } from 'react';
import { GOAL_KEYS, dayScore, goalPct, isPerfect, type DayGoals, type DayStat, type GoalKey } from './model';
import { DAYLIGHT, moonPath, skyAt, skyPos, type Sky } from './sky';

export const GOAL_NAME: Record<GoalKey, string> = { kcal: 'Bewegen', steps: 'Schritte', train: 'Training' };
export const GOAL_UNIT: Record<GoalKey, string> = { kcal: 'kcal', steps: '', train: 'Min.' };

/* One mountain range per goal, from the back to the front. Summits: [centre, height, width] on 100 × 100. */
const RANGES: { k: GoalKey; tops: [number, number, number][] }[] = [
  {
    k: 'train',
    tops: [
      [34, 82, 15],
      [70, 64, 17],
      [4, 46, 16],
    ],
  },
  {
    k: 'kcal',
    tops: [
      [14, 52, 15],
      [56, 40, 15],
      [92, 56, 14],
    ],
  },
  {
    k: 'steps',
    tops: [
      [38, 26, 17],
      [80, 31, 16],
      [2, 22, 15],
    ],
  },
];
const BASE = 100;

/** Skyline of a range, `w` = width of the picture. The paths never change, so each is built once. */
const cache = new Map<string, string>();
function ridge(k: GoalKey, w: number, step: number, facet = false): string {
  const id = `${k}${w}${step}${facet}`;
  let d = cache.get(id);
  if (!d) {
    const tops = RANGES.find((r) => r.k === k)!.tops.map(([c, h, b]) => (facet ? [c + 3, h * 0.72, b * 0.8] : [c, h, b]));
    const pts: string[] = [];
    for (let x = 0; x <= 100; x += step) {
      const y = Math.max(facet ? 0 : 8, ...tops.map(([c, h, b]) => h * Math.exp(-Math.pow(Math.abs(x - c) / (b * 1.12), 1.6))));
      pts.push(`${((x * w) / 100).toFixed(1)} ${(BASE - 2 - y).toFixed(1)}`);
    }
    d = `M0 ${BASE + 2}L${pts.join('L')}L${w} ${BASE + 2}Z`;
    cache.set(id, d);
  }
  return d;
}

const fill = (k: GoalKey, tone: 'a' | 'b' = 'a', o = 1) => `rgb(var(--goal-${k}-${tone}) / ${o})`;
const cap = (p: number | null) => Math.max(0, Math.min(1, p ?? 0));

/** Moves on with the clock while the page is open. */
function useSky(live: boolean): Sky {
  const [sky, setSky] = useState(() => (live ? skyAt(new Date()) : DAYLIGHT));
  useEffect(() => {
    if (!live) return setSky(DAYLIGHT);
    const tick = () => document.visibilityState === 'visible' && setSky(skyAt(new Date()));
    tick();
    const t = setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [live]);
  return sky;
}

const STARS = [
  [8, 12],
  [21, 27],
  [30, 8],
  [47, 31],
  [56, 9],
  [66, 22],
  [79, 11],
  [90, 30],
  [94, 7],
  [14, 42],
  [84, 44],
  [41, 17],
];

function Heaven({ sky, w, gold, id }: { sky: Sky; w: number; gold: boolean; id: string }) {
  const { x, y } = skyPos(sky.t);
  const px = (x * w) / 100;
  const night = 1 - sky.light;
  return (
    <>
      <defs>
        {(['night', 'day', 'glow'] as const).map((s) => (
          <linearGradient key={s} id={`${id}${s}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={`rgb(var(--sky-${s}-a))`} stopOpacity={s === 'glow' ? 0 : 1} />
            <stop offset="0.9" stopColor={`rgb(var(--sky-${s}-b))`} />
          </linearGradient>
        ))}
        <radialGradient id={`${id}halo`}>
          <stop offset="0.25" stopColor={sky.body === 'moon' && !gold ? '#cfd9ff' : '#ffc533'} stopOpacity="0.6" />
          <stop offset="1" stopColor={sky.body === 'moon' && !gold ? '#cfd9ff' : '#ffc533'} stopOpacity="0" />
        </radialGradient>
      </defs>
      {night > 0 && <rect width={w} height="100" fill={`url(#${id}night)`} />}
      <rect width={w} height="100" fill={`url(#${id}day)`} opacity={sky.light} />
      <rect width={w} height="100" fill={`url(#${id}glow)`} opacity={sky.glow * 0.9} />
      {night > 0.45 && STARS.map(([a, b], i) => <circle key={i} cx={(a * w) / 100} cy={b} r={i % 3 ? 0.55 : 0.85} fill="#fff" opacity={night * (i % 2 ? 0.55 : 0.85)} />)}
      {/* sun and moon */}
      <g transform={`translate(${px.toFixed(2)} ${y.toFixed(2)})`} data-body={sky.body}>
        <circle r={gold ? 22 : 16} fill={`url(#${id}halo)`} opacity={gold ? 1 : 0.55} />
        {sky.body === 'sun' ? (
          <circle r="9" fill={gold ? '#FFBE1F' : '#FFD766'} />
        ) : (
          <g transform="rotate(-18)">
            <circle r="7.6" fill={gold ? '#ffbe1f' : '#dfe5ff'} opacity="0.16" />
            {/* around new moon a thin sliver stays visible */}
            <path d={moonPath(Math.max(0.09, Math.min(0.91, sky.moon)), 7.6)} fill={gold ? '#FFC93D' : '#F1F3FF'} />
          </g>
        )}
      </g>
    </>
  );
}

/**
 * The day as a landscape: each goal is a mountain range that grows to its outline. Sun and moon follow the time of day
 * (`live`); once all goals are reached they turn golden and a flag stands on the summit.
 */
export function DayMountains({ day, goals, live, size, wide }: { day: DayStat; goals: DayGoals; live: boolean; size?: number; wide?: boolean }) {
  const id = useId().replace(/:/g, '');
  const sky = useSky(live);
  const score = dayScore(day, goals);
  const gold = isPerfect(day, goals);
  // the mountains grow from the ground on the first look, afterwards they glide to the new value
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => requestAnimationFrame(() => setOn(true)));
    return () => cancelAnimationFrame(t);
  }, []);
  const w = wide ? 160 : 100;
  const text = GOAL_KEYS.map((k) => {
    const p = goalPct(day, k, goals);
    return `${GOAL_NAME[k]} ${p == null ? 'Ruhetag' : `${Math.round(p * 100)} Prozent`}`;
  }).join(', ');
  const flagX = (34 * w) / 100;
  return (
    <div
      className="day-scene relative shrink-0 overflow-hidden"
      style={wide ? { width: '100%', aspectRatio: '1.6', borderRadius: 20 } : { width: size, height: size, borderRadius: (size ?? 148) * 0.19 }}
      role="img"
      aria-label={`Tagesergebnis ${score} Prozent. ${text}`}
      data-testid="day-scene"
      data-score={score}
      data-gold={gold || undefined}
    >
      <svg viewBox={`0 0 ${w} 100`} width="100%" height="100%" className="block" aria-hidden>
        <Heaven sky={sky} w={w} gold={gold} id={id} />
        <defs>
          {GOAL_KEYS.map((k) => (
            <linearGradient key={k} id={`${id}${k}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={fill(k, 'b')} />
              <stop offset="0.7" stopColor={fill(k)} />
            </linearGradient>
          ))}
        </defs>
        {RANGES.map(({ k }) => (
          <path key={k} d={ridge(k, w, 1)} fill={fill(k, sky.light < 0.5 ? 'b' : 'a')} opacity={goalPct(day, k, goals) == null ? 0.07 : 0.2} />
        ))}
        {gold && !day.rest && (
          <g className="animate-fade-in" style={{ animationDelay: '.9s', animationFillMode: 'both' }}>
            <path d={`M${flagX} 17V5.5`} stroke={sky.light < 0.5 ? '#fff' : '#23262e'} strokeWidth="1.3" strokeLinecap="round" />
            <path d={`M${flagX + 0.5} 5L${flagX + 9.5} 8L${flagX + 0.5} 11Z`} fill="#FF4D5E" />
          </g>
        )}
        {RANGES.map(({ k }, i) => (
          <g
            key={k}
            style={{
              transform: `scaleY(${on ? cap(goalPct(day, k, goals)) : 0})`,
              transformOrigin: `0 ${BASE}px`,
              transition: `transform 1.1s cubic-bezier(.22,.9,.28,1) ${i * 110}ms`,
            }}
          >
            <path d={ridge(k, w, 1)} fill={`url(#${id}${k})`} />
            <path d={ridge(k, w, 1, true)} fill="#fff" opacity="0.13" />
          </g>
        ))}
        {/* night lies over the land as well */}
        <rect width={w} height="100" fill="rgb(var(--sky-night-a))" opacity={Math.max(0, 0.6 - sky.light) * 0.36} />
      </svg>
    </div>
  );
}

/** One day in the week and the calendar. A golden sun marks a day with all goals. */
export function MiniMountains({ day, goals, size = 38, planned }: { day: DayStat | undefined; goals: DayGoals; size?: number; planned?: boolean }) {
  const id = useId().replace(/:/g, '');
  const gold = !!day && isPerfect(day, goals);
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className="day-scene block" aria-hidden data-gold={gold || undefined}>
      <clipPath id={id}>
        <rect width="100" height="100" rx="25" />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width="100" height="100" fill={day ? 'rgb(var(--sky-mini))' : 'rgb(var(--fg) / 0.05)'} />
        {day && <circle cx="58" cy={gold ? 19 : 26} r={gold ? 13 : 7} fill={gold ? '#FFBE1F' : 'rgb(var(--fg) / 0.14)'} />}
        {RANGES.map(({ k }) => (
          <path key={k} d={ridge(k, 100, 4)} fill={day ? fill(k, 'a', 0.17) : planned && k === 'train' ? fill('train', 'a', 0.45) : 'rgb(var(--fg) / 0.06)'} />
        ))}
        {day &&
          RANGES.map(({ k }) => {
            const p = cap(goalPct(day, k, goals));
            return p < 0.02 ? null : <path key={k} d={ridge(k, 100, 4)} fill={fill(k)} style={{ transform: `scaleY(${p})`, transformOrigin: `0 ${BASE}px` }} />;
          })}
      </g>
    </svg>
  );
}
