import type { MuscleGroup } from '@/db/types';
import { MUSCLE_LABELS } from '@/lib/labels';
import clsx from 'clsx';

/**
 * Body chart (front + back) that highlights which muscles an exercise trains:
 * primary muscle in strong colour, secondary muscles lighter. Pure SVG, scales with the container.
 */

type Region =
  | 'chest'
  | 'deltF'
  | 'deltB'
  | 'biceps'
  | 'triceps'
  | 'forearmF'
  | 'forearmB'
  | 'abs'
  | 'obliques'
  | 'traps'
  | 'lats'
  | 'lowback'
  | 'glutes'
  | 'quads'
  | 'hams'
  | 'calfF'
  | 'calfB';

const REGIONS: Record<MuscleGroup, Region[]> = {
  chest: ['chest'],
  shoulders: ['deltF', 'deltB'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  forearms: ['forearmF', 'forearmB'],
  back: ['lats', 'traps', 'lowback'],
  core: ['abs', 'obliques'],
  quads: ['quads'],
  hamstrings: ['hams'],
  glutes: ['glutes'],
  calves: ['calfF', 'calfB'],
  fullbody: ['chest', 'deltF', 'deltB', 'lats', 'traps', 'abs', 'quads', 'hams', 'glutes'],
  cardio: ['quads', 'hams', 'calfF', 'calfB', 'glutes'],
};

/** mirror an ellipse/path pair around x = 50 */
const pair = (cx: number, cy: number, rx: number, ry: number, rot = 0) => [
  { cx, cy, rx, ry, rot },
  { cx: 100 - cx, cy, rx, ry, rot: -rot },
];

const FRONT: [Region, ReturnType<typeof pair>][] = [
  ['deltF', pair(31.5, 36, 6.5, 6, -20)],
  ['chest', pair(42, 41, 8.5, 6.5, 0)],
  ['biceps', pair(27, 51, 4.2, 8.5, 10)],
  ['forearmF', pair(23.5, 69, 3.8, 9.5, 12)],
  ['obliques', pair(38.5, 60, 3, 9, 0)],
  ['quads', pair(42.5, 104, 7, 17, 4)],
  ['calfF', pair(42.5, 141, 4.6, 12, 2)],
];
const BACK: [Region, ReturnType<typeof pair>][] = [
  ['deltB', pair(31.5, 36, 6.5, 6, 20)],
  ['triceps', pair(27, 51, 4.2, 8.5, 10)],
  ['forearmB', pair(23.5, 69, 3.8, 9.5, 12)],
  ['lats', pair(41, 50, 7.5, 11, 10)],
  ['glutes', pair(43.5, 82, 7, 7, 0)],
  ['hams', pair(42.5, 106, 6.5, 15, 3)],
  ['calfB', pair(42.5, 138, 5.4, 12, 0)],
];

function Silhouette() {
  // neutral body outline (head, neck, torso, arms, legs)
  return (
    <g fill="rgb(var(--elevated))" stroke="rgb(var(--line))" strokeWidth="0.8">
      <circle cx="50" cy="13" r="8.5" />
      <rect x="46" y="20" width="8" height="7" rx="2" />
      <path d="M33 29 Q50 25 67 29 L64 76 Q50 80 36 76 Z" />
      <path d="M27 31 Q22 34 21 46 L18 80 Q20 84 23 82 L28 58 L33 34 Z" />
      <path d="M73 31 Q78 34 79 46 L82 80 Q80 84 77 82 L72 58 L67 34 Z" />
      <path d="M36 75 Q50 80 64 75 L63 90 L58 152 Q55 158 51.5 154 L50.5 96 L49.5 96 L48.5 154 Q45 158 42 152 L37 90 Z" />
    </g>
  );
}

function Figure({ parts, primary, secondary, center }: { parts: [Region, ReturnType<typeof pair>][]; primary: Set<Region>; secondary: Set<Region>; center: 'front' | 'back' }) {
  const fill = (r: Region) => (primary.has(r) ? 'rgb(var(--c-food))' : secondary.has(r) ? 'rgb(var(--c-food) / 0.38)' : 'rgb(var(--line))');
  return (
    <svg viewBox="0 0 100 162" className="h-full w-full" aria-hidden>
      <Silhouette />
      {parts.map(([r, es]) =>
        es.map((e, i) => <ellipse key={`${r}${i}`} cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} transform={`rotate(${e.rot} ${e.cx} ${e.cy})`} fill={fill(r)} data-region={r} data-on={primary.has(r) ? 'primary' : secondary.has(r) ? 'secondary' : undefined} />),
      )}
      {center === 'front' ? (
        // six-pack: a block of small segments
        <g>
          {[0, 1, 2].map((row) =>
            [0, 1].map((col) => <rect key={`${row}${col}`} x={44 + col * 6.3} y={50 + row * 7.6} width="5.6" height="6.8" rx="1.6" fill={fill('abs')} data-region="abs" />),
          )}
        </g>
      ) : (
        <g>
          <path d="M38 29 Q50 24 62 29 L56 42 L50 46 L44 42 Z" fill={fill('traps')} data-region="traps" />
          <rect x="45" y="62" width="10" height="12" rx="3" fill={fill('lowback')} data-region="lowback" />
        </g>
      )}
    </svg>
  );
}

export function MuscleMap({ primary, secondary = [], className, legend = true }: { primary: MuscleGroup; secondary?: MuscleGroup[]; className?: string; legend?: boolean }) {
  const p = new Set(REGIONS[primary] ?? []);
  const s = new Set(secondary.flatMap((m) => REGIONS[m] ?? []).filter((r) => !p.has(r)));
  return (
    <figure className={clsx('flex flex-col', className)} data-testid="muscle-map" aria-label={`Trainierte Muskeln: ${MUSCLE_LABELS[primary]}${secondary.length ? `, unterstützend ${secondary.map((m) => MUSCLE_LABELS[m]).join(', ')}` : ''}`}>
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-1">
        <div className="flex min-h-0 flex-col items-center">
          <Figure parts={FRONT} primary={p} secondary={s} center="front" />
          <span className="mt-0.5 text-[10px] font-medium text-subtle">Vorne</span>
        </div>
        <div className="flex min-h-0 flex-col items-center">
          <Figure parts={BACK} primary={p} secondary={s} center="back" />
          <span className="mt-0.5 text-[10px] font-medium text-subtle">Hinten</span>
        </div>
      </div>
      {legend && (
        <figcaption className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-area-food" /> {MUSCLE_LABELS[primary]}
          </span>
          {secondary.length > 0 && (
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-area-food/40" /> {secondary.map((m) => MUSCLE_LABELS[m]).join(', ')}
            </span>
          )}
        </figcaption>
      )}
    </figure>
  );
}
