import {
  Activity,
  Apple,
  BedDouble,
  BellOff,
  BookOpen,
  Brain,
  Brush,
  CandyOff,
  Carrot,
  Check,
  CigaretteOff,
  Coffee,
  Dog,
  Droplet,
  Dumbbell,
  Flower2,
  Footprints,
  Guitar,
  HandHeart,
  Heart,
  Languages,
  Leaf,
  Moon,
  PenLine,
  PersonStanding,
  Pill,
  ShowerHead,
  Sun,
  Wallet,
  WineOff,
  type LucideIcon,
} from 'lucide-react';

/** Line icons for habits – stored by key in `Habit.emoji` (the field name predates them). */
export const HABIT_ICONS: Record<string, LucideIcon> = {
  check: Check,
  steps: Footprints,
  water: Droplet,
  move: Activity,
  sleep: Moon,
  stretch: PersonStanding,
  meditate: Flower2,
  read: BookOpen,
  veggies: Carrot,
  apple: Apple,
  vitamins: Pill,
  sugar: CandyOff,
  alcohol: WineOff,
  smoke: CigaretteOff,
  journal: PenLine,
  phone: BellOff,
  outside: Leaf,
  shower: ShowerHead,
  gratitude: HandHeart,
  coffee: Coffee,
  bed: BedDouble,
  workout: Dumbbell,
  music: Guitar,
  learn: Brain,
  language: Languages,
  money: Wallet,
  tidy: Brush,
  sun: Sun,
  dog: Dog,
  heart: Heart,
};

export const ICON_KEYS = Object.keys(HABIT_ICONS);

/** names for screen readers */
export const ICON_LABELS: Record<string, string> = {
  check: 'Haken',
  steps: 'Schritte',
  water: 'Wasser',
  move: 'Bewegung',
  sleep: 'Schlaf',
  stretch: 'Dehnen',
  meditate: 'Meditation',
  read: 'Lesen',
  veggies: 'Gemüse',
  apple: 'Apfel',
  vitamins: 'Vitamine',
  sugar: 'Kein Zucker',
  alcohol: 'Kein Alkohol',
  smoke: 'Rauchfrei',
  journal: 'Schreiben',
  phone: 'Handyfrei',
  outside: 'Natur',
  shower: 'Dusche',
  gratitude: 'Dankbarkeit',
  coffee: 'Kaffee',
  bed: 'Bett',
  workout: 'Training',
  music: 'Musik',
  learn: 'Lernen',
  language: 'Sprache',
  money: 'Finanzen',
  tidy: 'Aufräumen',
  sun: 'Sonne',
  dog: 'Hund',
  heart: 'Herz',
};

/** habits created before the icon set used emoji – show the matching line icon instead */
const LEGACY: Record<string, string> = {
  '✅': 'check',
  '👟': 'steps',
  '💧': 'water',
  '🏃': 'move',
  '😴': 'sleep',
  '🧘': 'stretch',
  '🪷': 'meditate',
  '📖': 'read',
  '🥦': 'veggies',
  '🍎': 'apple',
  '💊': 'vitamins',
  '🍬': 'sugar',
  '🚫': 'alcohol',
  '✍️': 'journal',
  '📵': 'phone',
  '🌿': 'outside',
  '🚿': 'shower',
  '🙏': 'gratitude',
  '☕': 'coffee',
  '🛏️': 'bed',
  '🦷': 'check',
  '🎸': 'music',
  '🧠': 'learn',
  '💼': 'money',
  '🧹': 'tidy',
  '🌞': 'sun',
  '🐕': 'dog',
  '❤️': 'heart',
};

export const habitIconKey = (v: string) => (HABIT_ICONS[v] ? v : (LEGACY[v] ?? null));

export function HabitGlyph({ value, size = 20, strokeWidth = 1.9, className }: { value: string; size?: number; strokeWidth?: number; className?: string }) {
  const key = habitIconKey(value);
  const I = key ? HABIT_ICONS[key] : null;
  if (I) return <I size={size} strokeWidth={strokeWidth} className={className} aria-hidden />;
  // any other legacy emoji: shown as it was
  return (
    <span className={className} style={{ fontSize: size * 0.95, lineHeight: 1 }} aria-hidden>
      {value}
    </span>
  );
}
