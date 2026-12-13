import { useId } from 'react';
import { Bike, Dumbbell, Flame, Footprints, Mountain, Repeat, Sunrise, Trophy, Waves, Weight, type LucideIcon } from 'lucide-react';
import { tierInfo, type ChallengeId, type Tier } from './model';

/** Symbol of each challenge on its badge. */
export const BADGE_ICONS: Record<ChallengeId, LucideIcon> = {
  hike10: Mountain,
  run5: Footprints,
  bike30: Bike,
  swim1: Waves,
  steps15k: Repeat,
  streak7: Flame,
  workouts10: Dumbbell,
  early: Sunrise,
  volume5t: Weight,
  workouts25: Trophy,
};

/**
 * Round medal with the challenge symbol in the tier's metal (Bronze, Silber, Gold).
 * tier 0 = not reached yet: a grey outline.
 */
export function Badge({ id, tier, size = 64, title }: { id: ChallengeId; tier: 0 | Tier; size?: number; title?: string }) {
  const uid = useId().replace(/:/g, '');
  const Icon = BADGE_ICONS[id];
  const t = tier ? tierInfo(tier) : null;
  const label = title ? `${title}${t ? ` – ${t.name}` : ' – noch offen'}` : undefined;
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }} role={label ? 'img' : undefined} aria-label={label} data-badge={id} data-tier={tier}>
      <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden className="absolute inset-0">
        <defs>
          <linearGradient id={`m${uid}`} x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0" stopColor={t?.light ?? 'rgb(var(--elevated))'} />
            <stop offset="0.55" stopColor={t?.color ?? 'rgb(var(--elevated))'} />
            <stop offset="1" stopColor={t?.dark ?? 'rgb(var(--elevated))'} />
          </linearGradient>
        </defs>
        {/* scalloped rim like a real medal */}
        <path
          d={Array.from({ length: 16 }, (_, i) => {
            const a = (i / 16) * Math.PI * 2;
            const r = i % 2 ? 29 : 31.5;
            return `${i ? 'L' : 'M'}${(32 + Math.cos(a) * r).toFixed(2)} ${(32 + Math.sin(a) * r).toFixed(2)}`;
          }).join(' ') + 'Z'}
          fill={t ? t.dark : 'none'}
          stroke={t ? 'none' : 'rgb(var(--line))'}
          strokeWidth="2"
          strokeDasharray={t ? undefined : '3 3'}
        />
        <circle cx="32" cy="32" r="25" fill={`url(#m${uid})`} />
        {t && <circle cx="32" cy="32" r="21" fill="none" stroke={t.light} strokeOpacity="0.55" strokeWidth="1.2" />}
        {t && <ellipse cx="24" cy="20" rx="9" ry="4.5" fill="#fff" opacity="0.35" transform="rotate(-30 24 20)" />}
      </svg>
      <Icon size={size * 0.36} strokeWidth={2.3} className="relative" style={{ color: t ? t.dark : 'rgb(var(--subtle))' }} />
    </span>
  );
}

/** Three small dots: which tiers are reached. */
export function TierDots({ tier }: { tier: 0 | Tier }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label={tier ? `Stufe ${tierInfo(tier).name}` : 'Noch keine Stufe'}>
      {([1, 2, 3] as Tier[]).map((n) => (
        <span key={n} className="h-2 w-2 rounded-full" style={{ background: n <= tier ? tierInfo(n).color : 'rgb(var(--line))' }} />
      ))}
    </span>
  );
}
