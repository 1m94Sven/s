/**
 * Domain model. All entities carry stable string ids (UUID) and timestamps so that
 * a later cloud sync can merge records (last-write-wins on `updatedAt`).
 * All weights are stored in KILOGRAMS. Unit conversion happens only in the UI.
 */

export type ID = string;

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'adductors'
  | 'calves'
  | 'core'
  | 'fullbody'
  | 'cardio';

export type ExerciseCategory = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight' | 'kettlebell' | 'band' | 'other';

/**
 * How a set of this exercise is measured.
 * - weight_reps:      classic strength set (kg × reps) – produces volume
 * - bodyweight_reps:  reps, optional additional weight (e.g. weighted pull-ups)
 * - duration:         hold time in seconds (e.g. plank) – never produces kg volume
 */
export type TrackingType = 'weight_reps' | 'bodyweight_reps' | 'duration';

export interface Exercise {
  id: ID;
  nameDe: string;
  nameEn: string;
  muscleGroup: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  category: ExerciseCategory;
  trackingType: TrackingType;
  description: string;
  isCustom: 0 | 1;
  /** Soft-delete. Deleted exercises disappear from the library but history keeps working. */
  deletedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

/** Permanent note attached to an exercise (survives across workouts). Key = exerciseId. */
export interface ExerciseNote {
  exerciseId: ID;
  text: string;
  updatedAt: number;
}

export interface PlanExercise {
  /** row id within the plan (needed for drag & drop and duplicate exercises) */
  id: ID;
  exerciseId: ID;
  targetSets: number;
  targetReps: string; // free text, e.g. "8-12"
  restSec: number | null; // null → global default
  /** exercises that follow each other with the same id form a superset */
  superset?: string | null;
}

export interface Plan {
  id: ID;
  name: string;
  description: string;
  color: string;
  exercises: PlanExercise[];
  lastUsedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export type WorkoutStatus = 'active' | 'completed';

export interface Workout {
  id: ID;
  name: string;
  planId: ID | null;
  status: WorkoutStatus;
  startedAt: number;
  endedAt: number | null;
  /** Timestamp at which the workout clock was paused, null while running */
  pausedAt: number | null;
  /** Accumulated paused milliseconds */
  pausedMs: number;
  /** One-off note for this workout */
  note: string;
  /** Cached aggregates (written on finish / edit) */
  durationSec: number;
  totalVolume: number;
  totalSets: number;
  totalReps: number;
  prCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface ExerciseSnapshot {
  nameDe: string;
  nameEn: string;
  muscleGroup: MuscleGroup;
  category: ExerciseCategory;
  trackingType: TrackingType;
}

export interface WorkoutExercise {
  id: ID;
  workoutId: ID;
  exerciseId: ID;
  order: number;
  /** One-off note for this exercise in this workout only */
  note: string;
  restSec: number | null;
  targetReps: string;
  /** exercises that follow each other with the same id form a superset */
  superset?: string | null;
  /** Copy of exercise meta → history stays readable even if the exercise gets deleted */
  snapshot: ExerciseSnapshot;
  createdAt: number;
  updatedAt: number;
}

/** What kind of set it was – letters, colours and explanations are in lib/setKinds.ts. */
export type SetKind = 'normal' | 'warmup' | 'drop' | 'strip' | 'restpause' | 'myo' | 'failure' | 'partial' | 'negative';

export interface WorkoutSet {
  id: ID;
  workoutId: ID;
  workoutExerciseId: ID;
  exerciseId: ID;
  order: number;
  kind: SetKind;
  weight: number | null; // kg
  reps: number | null;
  /** Hold time for duration exercises (seconds) */
  holdSec: number | null;
  completed: 0 | 1;
  completedAt: number | null;
  /** Set timer: start timestamp, null if not started */
  timerStartedAt: number | null;
  /** Milliseconds the set timer was paused (workout pause) */
  timerPausedMs: number;
  /** Final measured set duration in seconds */
  durationSec: number | null;
  /** Note to this set – shown at the same set next time */
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export type RecordType = 'weight' | 'reps' | 'e1rm' | 'volume' | 'duration' | 'workoutVolume';

/**
 * A personal record event. Every improvement is stored (timeline), the current
 * best is the latest row per (exerciseId, type).
 */
export interface PersonalRecord {
  id: ID;
  exerciseId: ID; // '__workout__' for workoutVolume
  type: RecordType;
  value: number;
  weight: number | null;
  reps: number | null;
  prevValue: number | null;
  prevWeight: number | null;
  prevReps: number | null;
  workoutId: ID;
  setId: ID | null;
  achievedAt: number;
}

export const WORKOUT_RECORD_KEY = '__workout__';

export interface RestTimerState {
  id: 'rest';
  status: 'idle' | 'running' | 'paused' | 'done';
  workoutId: ID | null;
  workoutExerciseId: ID | null;
  totalSec: number;
  /** epoch ms when countdown reaches 0 (running) */
  endsAt: number | null;
  /** remaining ms (paused) */
  remainingMs: number | null;
  startedAt: number | null;
  updatedAt: number;
}

export type ThemeMode = 'dark' | 'light' | 'system';
export type WeightUnit = 'kg' | 'lb';

export interface Settings {
  id: 'settings';
  theme: ThemeMode;
  unit: WeightUnit;
  exerciseLang: 'de' | 'en';
  /** the search forgives typing mistakes */
  searchTypos: boolean;
  defaultRestSec: number;
  autoRest: boolean;
  autoStartSetTimer: boolean;
  sound: boolean;
  vibration: boolean;
  prAlerts: boolean;
  confirmDeletes: boolean;
  keepAwake: boolean;
  weightStepKg: number;
  userName: string;
  weeklyGoal: number;
  /** set when the onboarding was completed (or skipped); null → onboarding is shown */
  onboardedAt: number | null;
  /** set when the app tour was finished or closed; null → tour is shown after the onboarding */
  tourSeenAt: number | null;
  /** home screen widgets in display order (null → default layout) */
  homeWidgets: string[] | null;
  /** per widget: 'full' (whole width) or 'half' (small tile); missing → widget default */
  homeWidgetSizes: Record<string, 'full' | 'half'> | null;
  /** "Clean": sober adult look – no Kettli, no quotes, no confetti, no emojis, calm colours */
  cleanMode?: boolean;
  /** who may see the profile with badges (online): default private */
  profileVisibility?: 'private' | 'friends' | 'public';
  /** goals of the day (steps come from the profile); missing → defaults in day/model.ts */
  ringKcal?: number;
  ringTrainMin?: number;
  /** medication reminders without the name of the medication (lock screen) */
  medPrivate?: boolean;
  updatedAt: number;
}

/* ======================================================================
 * HEALTH
 * ==================================================================== */

/** Where a health value came from. */
export type HealthSourceId = 'google' | 'apple' | 'bridge' | 'phone' | 'manual';

/** Data categories the user can grant individually per source. */
export type HealthCategory = 'activity' | 'body';

/**
 * Daily metrics. Units are fixed per metric (see METRIC_META in health/meta.ts).
 * Energy is split strictly: active_kcal (movement only), basal_kcal (resting energy),
 * total_kcal (= basal + active, as reported by the device). Never add them up blindly.
 */
export type MetricKey =
  | 'steps'
  | 'distance_m'
  | 'floors'
  | 'active_min'
  | 'active_kcal'
  | 'basal_kcal'
  | 'total_kcal'
  | 'weight_kg'
  | 'body_fat_pct';

/** measured = device/sensor value, estimated = vendor estimate, manual = typed by user */
export type ValueKind = 'measured' | 'estimated' | 'manual';

export interface HealthMetric {
  /** `${source}:${metric}:${date}` → re-imports overwrite instead of duplicating */
  id: string;
  source: HealthSourceId;
  metric: MetricKey;
  /** local calendar day YYYY-MM-DD */
  date: string;
  value: number;
  kind: ValueKind;
  /** origin detail (device / app name), if known */
  origin?: string;
  importedAt: number;
}

/** Hourly step distribution of one day (index 0 = 00:00–01:00, local time). */
export interface HealthHourly {
  id: string; // `${source}:${date}`
  source: HealthSourceId;
  date: string;
  steps: number[];
  importedAt: number;
}

export interface HealthSourceState {
  id: HealthSourceId;
  connected: boolean;
  /** user consent per category */
  categories: Record<HealthCategory, boolean>;
  lastSyncAt: number | null;
  lastStatus: 'idle' | 'syncing' | 'ok' | 'error';
  lastError: string | null;
  lastSummary: string | null;
  /** Google Health API: OAuth client id (public, not a secret) */
  clientId?: string;
  accessToken?: string | null;
  tokenExpiresAt?: number | null;
  grantedScopes?: string[];
  /** raw response samples for transparency / debugging, per data type */
  diagnostics?: Record<string, string>;
  consentAt?: number | null;
  /** own step counter (source 'phone'): last reading of the phone's step sensor */
  stepSensor?: { total: number; at: number; bootAt: number };
}

/* ======================================================================
 * NUTRITION
 * ==================================================================== */

export interface Nutrients {
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  fiber: number | null;
  sugar: number | null;
  satFat: number | null;
  salt: number | null;
}

export type FoodSource = 'off' | 'custom';

export interface Food {
  id: string;
  name: string;
  brand: string;
  barcode: string | null;
  /** nutrient values per 100 g (or 100 ml) – null = unknown, never guessed */
  per100: Nutrients;
  unit: 'g' | 'ml';
  servingSize: number | null;
  source: FoodSource;
  sourceUrl: string | null;
  /** data quality hints from the source (e.g. missing fields) */
  incomplete: boolean;
  favorite: 0 | 1;
  useCount: number;
  lastUsedAt: number | null;
  deletedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface FoodLogEntry {
  id: string;
  date: string;
  meal: MealSlot;
  kind: 'food' | 'recipe';
  refId: string;
  name: string;
  brand: string;
  /** grams/ml for foods, portions for recipes */
  amount: number;
  /** basis for calculation: per 100 g (food) or per portion (recipe) – snapshot */
  basis: Nutrients;
  unit: 'g' | 'ml' | 'portion';
  source: FoodSource | 'recipe';
  incomplete: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface RecipeItem {
  foodId: string;
  name: string;
  amount: number;
  per100: Nutrients;
  unit: 'g' | 'ml';
}

export interface Recipe {
  id: string;
  name: string;
  items: RecipeItem[];
  portions: number;
  createdAt: number;
  updatedAt: number;
}

export type Sex = 'male' | 'female';
export type NutritionGoal = 'muscle' | 'fatloss' | 'maintain' | 'fitness';

export interface Profile {
  id: 'profile';
  age: number | null;
  sex: Sex | null;
  heightCm: number | null;
  /** fallback if no weight entries exist */
  weightKg: number | null;
  goalWeightKg: number | null;
  activityLevel: 1.2 | 1.375 | 1.55 | 1.725 | 1.9;
  trainingDaysPerWeek: number;
  goal: NutritionGoal;
  /** manual overrides (null = use calculation) */
  kcalTarget: number | null;
  proteinTarget: number | null;
  carbsTarget: number | null;
  fatTarget: number | null;
  fiberTarget: number | null;
  /** 'static' = TDEE estimate; 'dynamic' = BMR×1.2 + measured active kcal of the day */
  budgetMode: 'static' | 'dynamic';
  stepGoal: number;
  /** order in which sources win when several report the same metric */
  sourcePriority: HealthSourceId[];
  updatedAt: number;
}

/* ======================================================================
 * SOCIAL (online) – local outbox for uploads while offline / not signed in
 * ==================================================================== */

export type OutboxKind = 'workout' | 'deleteWorkout' | 'duelSet';

export interface OutboxItem {
  id: string;
  kind: OutboxKind;
  /** local workout id (workout/deleteWorkout) or duel id (duelSet) */
  ref: string;
  payload: unknown;
  createdAt: number;
  attempts: number;
  lastError: string | null;
}

/* ======================================================================
 * PET (Kettli) – companion that levels up with daily quests
 * ==================================================================== */

export interface PetState {
  id: 'pet';
  name: string;
  /** total experience (level is derived) */
  xp: number;
  /** currency ("Gains") */
  coins: number;
  /** bought shop item ids (free items are always owned) */
  owned: string[];
  equipped: { skin: string; accessory: string; background: string };
  streak: number;
  /** local day of the last claimed quest */
  lastActiveDay: string | null;
  /** own invite code (created on first use) */
  inviteCode?: string;
  /** when the invite gift was received (sharing the code, once) */
  invitedAt?: number | null;
  /** friend's code that was redeemed (once) */
  redeemedCode?: string | null;
  /** longest streak ever (for the 7-day challenge) */
  bestStreak?: number;
  /** claimed one-off challenges: id → timestamp */
  challenges?: Record<string, number>;
  /** challenge tiers: id → timestamps of Bronze, Silber, Gold (missing → only `challenges` known = Bronze) */
  challengeTiers?: Record<string, number[]>;
  createdAt: number;
  updatedAt: number;
}

export interface QuestClaim {
  /** `${date}:${quest}` – one claim per quest and day */
  id: string;
  date: string;
  quest: 'steps' | 'workout' | 'kcal' | 'bonus';
  xp: number;
  coins: number;
  claimedAt: number;
  /** claimed with "Ich habe alles gegeben" (half reward, does not count for the bonus) */
  partial?: boolean;
}

/* ======================================================================
 * COACH programme, SLEEP (from screenshots), PROGRESS folder
 * ==================================================================== */

/** The generated programme currently in use (single row 'current'). Shape is defined in src/coach/types.ts. */
export interface ProgramRecord {
  id: 'current';
  answers: unknown;
  result: unknown;
  /** plans created from the programme (replaced when a new programme is applied) */
  planIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface SleepEntry {
  id: string;
  /** local day of waking up (YYYY-MM-DD) */
  date: string;
  /** minutes asleep */
  totalMin: number;
  inBedMin: number | null;
  awakeMin: number | null;
  remMin: number | null;
  coreMin: number | null;
  deepMin: number | null;
  /** "HH:MM" */
  bedtime: string | null;
  waketime: string | null;
  score: number;
  source: 'screenshot' | 'manual';
  createdAt: number;
  updatedAt: number;
}

export interface ProgressEntry {
  id: string;
  date: string;
  note: string;
  /** 1 (schlecht) … 5 (super) */
  mood: number | null;
  weightKg: number | null;
  /** photo ids in progressPhotos, in display order */
  photoIds: string[];
  /** "Startform" – hidden until tapped (groundwork for the later accountability pact) */
  isStart: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ProgressPhoto {
  id: string;
  entryId: string;
  view: 'front' | 'side' | 'back';
  type: string;
  /** compressed image (max 1600 px) */
  full: ArrayBuffer;
  /** small preview (max 360 px) */
  thumb: ArrayBuffer;
  width: number;
  height: number;
  createdAt: number;
}

/* ======================================================================
 * CARDIO sessions (walk, hike, run, bike, swim) and WATER
 * ==================================================================== */

export type CardioKind = 'walk' | 'hike' | 'run' | 'bike' | 'swim' | 'other';

export interface CardioSession {
  id: string;
  /** local day YYYY-MM-DD */
  date: string;
  kind: CardioKind;
  minutes: number;
  /** distance in km (optional) */
  km: number | null;
  /** estimated energy (MET × weight × hours) */
  kcal: number | null;
  note: string;
  /** recorded with GPS: the route is stored in `tracks` under the same id */
  gps?: { ascentM: number | null; avgKmh: number; maxKmh: number; guessed: CardioKind; startLat: number; startLon: number } | null;
  createdAt: number;
}

/** A GPS route ([lat, lon, time, altitude, accuracy] per point). id = cardio session id, or 'live' while recording. */
export interface TrackRecord {
  id: string;
  points: [number, number, number, number | null, number][];
  /** while recording */
  startedAt: number;
  kind: CardioKind | 'auto';
  pausedAt: number | null;
  pausedMs: number;
  updatedAt: number;
}

/** Water drunk on one day (ml). */
export interface WaterDay {
  date: string;
  ml: number;
  updatedAt: number;
}

/* ---------------- habits (Gewohnheiten) ---------------- */

/** Habits that tick themselves off from data the app already has. */
export type HabitAuto = 'steps' | 'water' | 'workout' | 'move' | 'sleep';
export type HabitColor = 'lime' | 'teal' | 'blue' | 'indigo' | 'rose' | 'orange' | 'amber';

export interface Habit {
  id: string;
  name: string;
  emoji: string;
  color: HabitColor;
  /** weekdays it is due on, 0 = Sunday … 6 = Saturday */
  days: number[];
  /** times per day (e.g. 8 glasses); 1 = simple check */
  target: number;
  auto: HabitAuto | null;
  order: number;
  archivedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface HabitLog {
  /** `${habitId}:${date}` */
  id: string;
  habitId: string;
  /** local day YYYY-MM-DD */
  date: string;
  count: number;
  updatedAt: number;
}

/* ======================================================================
 * MEDICATION (only on this device – never uploaded or shared)
 * ==================================================================== */

export type MedForm = 'tablet' | 'capsule' | 'drops' | 'injection' | 'spray' | 'cream' | 'powder' | 'other';

export interface Med {
  id: ID;
  name: string;
  /** free text, e.g. "1 Tablette" or "20 mg" */
  dose: string;
  form: MedForm;
  color: HabitColor;
  /** "HH:MM", sorted; empty = as needed */
  times: string[];
  /** weekdays, 0 = Sunday */
  days: number[];
  /** e.g. "mit dem Essen" */
  note: string;
  /** units left (null = not tracked) and units per intake */
  stock: number | null;
  perDose: number;
  remind: boolean;
  /** the schedule applies from here on – intakes before are never "missed" */
  since: number;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export interface MedLog {
  /** `${medId}:${date}:${time}` */
  id: string;
  medId: ID;
  date: string;
  time: string;
  status: 'taken' | 'skipped';
  /** units taken out of the stock – given back when undone */
  used: number;
  at: number;
}
