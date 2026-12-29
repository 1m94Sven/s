import { useId, useMemo, useState } from 'react';
import clsx from 'clsx';
import type { MuscleGroup } from '@/db/types';
import { musclesOf, ranked } from '@/lib/activation';
import { LEVEL_LABEL, MUSCLES, type Level, type Muscle } from '@/lib/muscles';
import { BOXES, OUTLINE, PARTS, type Side } from './bodyPaths';

const ON: Record<Level, string> = { 3: 'primary', 2: 'secondary', 1: 'support' };
const LEVELS: Level[] = [3, 2, 1];
/** both figures: left, top, width, height */
const VIEW = [40, 76, 1368, 1430] as const;
/** muscles on both sides that are easier to see from behind */
const BEHIND: Muscle[] = ['triceps', 'trapUp', 'calves'];

/** moves the drawing so that the muscle fills the frame */
function zoomTo(m: Muscle): string {
  const side: Side = BOXES[m].front && !BEHIND.includes(m) ? 'front' : 'back';
  const [l, t, r, b] = BOXES[m][side]!;
  const [x, y, w, h] = VIEW;
  const k = Math.min(w / (r - l + 260), h / (b - t + 260), 3);
  return `translate(${x + w / 2 - (k * (l + r)) / 2}px, ${y + h / 2 - (k * (t + b)) / 2}px) scale(${k})`;
}

/** Body from the front and from behind with the muscles an exercise trains. Tap a muscle to look closer. */
export function MuscleMap({ exercise, className }: { exercise: { id?: string; muscleGroup: MuscleGroup; secondaryMuscles?: MuscleGroup[] }; className?: string }) {
  const clip = useId();
  const act = useMemo(() => musclesOf(exercise), [exercise]);
  const list = useMemo(() => ranked(act), [act]);
  const [picked, setPicked] = useState<Muscle | null>(null);
  const sel = picked && act[picked] ? picked : null;
  const main = list
    .filter(([, l]) => l === 3)
    .map(([m]) => MUSCLES[m].name)
    .join(', ');
  const toggle = (m: Muscle) => setPicked((p) => (p === m ? null : m));

  return (
    <figure className={className} data-testid="muscle-map">
      <div className="relative overflow-hidden rounded-2xl bg-elevated/60">
        <svg
          viewBox={VIEW.join(' ')}
          className="mx-auto block h-[min(82vw,340px)] w-full"
          role="img"
          aria-label={`Trainierte Muskeln: ${list.map(([m, l]) => `${MUSCLES[m].name} (${LEVEL_LABEL[l]})`).join(', ')}`}
        >
          <g className="mus-stage" style={{ transform: sel ? zoomTo(sel) : 'translate(0px, 0px) scale(1)' }}>
            {(['front', 'back'] as Side[]).map((side) => (
              <g key={side}>
                <path d={OUTLINE[side]} fill="rgb(var(--mus-skin))" pointerEvents="none" />
                {/* wider invisible areas, so that thin muscles are easy to hit with a finger */}
                {PARTS[side].map(
                  ([m, d, cut], i) =>
                    m && act[m] && !cut && <path key={i} d={d} fill="transparent" stroke="transparent" strokeWidth={56} pointerEvents="all" onClick={() => toggle(m)} />,
                )}
                {PARTS[side].map(([m, d, cut], i) => {
                  const level = m ? act[m] : undefined;
                  const id = `${clip}-${side}-${i}`;
                  return (
                    <g key={i}>
                      {cut && (
                        <clipPath id={id}>
                          <path d={cut} />
                        </clipPath>
                      )}
                      <path
                        d={d}
                        clipPath={cut && `url(#${id})`}
                        fill={`rgb(var(--mus-${level ?? 0}))`}
                        className={clsx('mus-part', level && 'cursor-pointer')}
                        opacity={sel && level && m !== sel ? 0.35 : 1}
                        data-muscle={level ? m : undefined}
                        data-on={level && ON[level]}
                        pointerEvents={level ? undefined : 'none'}
                        onClick={level ? () => toggle(m!) : undefined}
                      />
                    </g>
                  );
                })}
              </g>
            ))}
          </g>
        </svg>
        {sel ? (
          <button onClick={() => setPicked(null)} className="absolute right-2 top-2 h-9 rounded-full bg-surface px-3.5 text-[12.5px] font-semibold shadow-sm">
            Ganz zeigen
          </button>
        ) : (
          <div className="pointer-events-none absolute inset-x-0 bottom-1.5 flex text-center text-[11px] font-semibold text-muted" aria-hidden>
            <span className="flex-1">Vorne</span>
            <span className="flex-1">Hinten</span>
          </div>
        )}
      </div>

      <div className="mt-2.5 min-h-[58px] px-0.5 text-[13px] leading-snug" aria-live="polite">
        {sel ? (
          <p data-testid="muscle-text">
            <b>{MUSCLES[sel].name}</b> <span className="text-muted">· {LEVEL_LABEL[act[sel]!]}</span>
            <br />
            <span className="text-muted">{MUSCLES[sel].does}</span>
          </p>
        ) : (
          <p className="text-muted">
            Trainiert vor allem: <b className="text-fg">{main}</b>.<br />
            Tippe auf einen Muskel, um ihn näher zu sehen.
          </p>
        )}
      </div>

      <figcaption className="mt-1 space-y-2.5">
        {LEVELS.filter((l) => list.some(([, x]) => x === l)).map((l) => {
          const items = list.filter(([, x]) => x === l);
          return (
            <div key={l}>
              <div className="mb-1.5 flex items-center gap-2 text-[12px] font-semibold text-muted">
                <span className="h-3 w-3 rounded-full" style={{ background: `rgb(var(--mus-${l}))` }} aria-hidden />
                {l === 3 ? (items.length > 1 ? 'Hauptmuskeln' : 'Hauptmuskel') : l === 2 ? 'Arbeitet stark mit' : 'Unterstützt'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {items.map(([m]) => (
                  <button
                    key={m}
                    onClick={() => toggle(m)}
                    aria-pressed={sel === m}
                    className={clsx('h-9 rounded-full px-3 text-[13px] font-semibold transition', sel === m ? 'bg-fg text-bg' : 'bg-elevated text-fg')}
                  >
                    {MUSCLES[m].name}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </figcaption>
    </figure>
  );
}
