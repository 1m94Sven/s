import { Activity, Bike, Footprints, Mountain, Waves, Zap, type LucideIcon } from 'lucide-react';

const ICONS: Record<string, LucideIcon> = { walk: Footprints, hike: Mountain, run: Activity, bike: Bike, swim: Waves, other: Zap };

/** Line icon for a cardio kind (the list rows and pickers use these instead of emoji). */
export function CardioGlyph({ kind, size = 18, className }: { kind: string; size?: number; className?: string }) {
  const I = ICONS[kind] ?? Zap;
  return <I size={size} strokeWidth={1.9} className={className} aria-hidden />;
}
