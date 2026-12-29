import { Apple, Award, CalendarDays, Pill, CalendarCheck as HabitIcon, Route, Images, Moon, BarChart3, Dumbbell, Footprints, History, Home, Link2, ListChecks, Scale, Settings, Timer, Users, type LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';
import type { Area } from '@/components/ui/PageHeader';
import { FEATURES } from '@/config/features';
import { KettliIcon } from '@/pet/KettliIcon';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon | ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  /** shown directly in the mobile bottom bar */
  primary?: boolean;
  center?: boolean;
  area?: Area;
  /** own menu colour ("Mehr" sheet, sidebar) – defaults to the area colour */
  tint?: 'amber' | 'indigo' | 'blue' | 'rose' | 'slate' | 'emerald' | 'orange' | 'teal' | 'gold' | 'fuchsia' | 'coral' | 'sky';
  group: 'Heute' | 'Training' | 'Kettli' | 'Freunde' | 'Körper & Ernährung' | 'App';
}

const ALL_NAV: NavItem[] = [
  { to: '/', label: 'Heute', icon: Home, primary: true, group: 'Heute' },
  { to: '/workout', label: 'Training', icon: Timer, primary: true, center: true, area: 'train', group: 'Training' },
  { to: '/nutrition', label: 'Ernährung', icon: Apple, primary: true, area: 'food', group: 'Körper & Ernährung' },
  { to: '/pet', label: 'Kettli', icon: KettliIcon, primary: true, area: 'pet', group: 'Kettli' },
  { to: '/social', label: 'Freunde', icon: Users, primary: true, area: 'social', group: 'Freunde' },
  { to: '/habits', label: 'Gewohnheiten', icon: HabitIcon, area: 'move', tint: 'fuchsia', group: 'Heute' },
  { to: '/calendar', label: 'Trainingstage', icon: CalendarDays, area: 'train', tint: 'sky', group: 'Heute' },
  { to: '/meds', label: 'Medikamente', icon: Pill, area: 'body', tint: 'coral', group: 'Heute' },
  { to: '/plans', label: 'Pläne', icon: ListChecks, area: 'train', group: 'Training' },
  { to: '/history', label: 'Verlauf', icon: History, area: 'train', tint: 'amber', group: 'Training' },
  { to: '/stats', label: 'Statistik', icon: BarChart3, area: 'train', tint: 'emerald', group: 'Training' },
  { to: '/exercises', label: 'Übungen', icon: Dumbbell, area: 'train', tint: 'blue', group: 'Training' },
  { to: '/activity', label: 'Aktivität', icon: Footprints, area: 'move', group: 'Körper & Ernährung' },
  { to: '/track', label: 'Strecke', icon: Route, area: 'move', tint: 'teal', group: 'Körper & Ernährung' },
  { to: '/sleep', label: 'Schlaf', icon: Moon, area: 'body', tint: 'indigo', group: 'Körper & Ernährung' },
  { to: '/progress', label: 'Fortschritt', icon: Images, area: 'body', tint: 'orange', group: 'Körper & Ernährung' },
  { to: '/body', label: 'Körpergewicht', icon: Scale, area: 'body', group: 'Körper & Ernährung' },
  { to: '/health/sources', label: 'Datenquellen', icon: Link2, area: 'move', tint: 'rose', group: 'Körper & Ernährung' },
  { to: '/profile', label: 'Profil', icon: Award, tint: 'gold', group: 'App' },
  { to: '/settings', label: 'Einstellungen', icon: Settings, tint: 'slate', group: 'App' },
];

/** Freunde is switched off for now (FEATURES.social) – Kettli takes its place in the bottom bar. */
export const NAV: NavItem[] = ALL_NAV.filter((n) => (n.to === '/social' ? FEATURES.social : n.to === '/pet' ? !FEATURES.social : true));

/**
 * Clean mode: no Kettli at all – the free slot in the bottom bar goes to Statistik,
 * and the menu drops the playful extra colours.
 */
export const CLEAN_NAV: NavItem[] = NAV.filter((n) => n.to !== '/pet').map((n) =>
  n.to === '/stats' && !NAV.some((x) => x.to === '/social') ? { ...n, primary: true, area: 'train', group: 'Training' } : n,
);

export function navFor(clean: boolean): NavItem[] {
  if (!clean) return NAV;
  // keep the bottom bar order: Heute, Training, Ernährung, Statistik
  const primary = CLEAN_NAV.filter((n) => n.primary);
  return [...primary, ...CLEAN_NAV.filter((n) => !n.primary)];
}
