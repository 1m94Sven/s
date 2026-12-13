import type { MuscleGroup } from '@/db/types';
import clsx from 'clsx';

/** Compact monogram badge per muscle group – neutral, the letters carry it. */
const ABBR: Record<MuscleGroup, string> = {
  chest: 'Br',
  back: 'Rü',
  shoulders: 'Sc',
  biceps: 'Bi',
  triceps: 'Tr',
  forearms: 'Ua',
  quads: 'Qu',
  hamstrings: 'Bb',
  glutes: 'Gs',
  calves: 'Wa',
  core: 'Co',
  fullbody: 'GK',
  cardio: 'Ca',
};

export function MuscleIcon({ muscle, size = 40, className }: { muscle: MuscleGroup; size?: number; className?: string }) {
  return (
    <div
      aria-hidden
      className={clsx('flex shrink-0 items-center justify-center rounded-xl font-bold tracking-tight', className)}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: 'rgb(var(--fg) / 0.055)',
        color: 'rgb(var(--fg) / 0.82)',
      }}
    >
      {ABBR[muscle]}
    </div>
  );
}
