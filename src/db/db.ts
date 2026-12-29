import Dexie, { type Table } from 'dexie';
import { buildSeedExercises } from './seed';
import type {
  Med,
  MedLog,
  CardioSession,
  WaterDay,
  TrackRecord,
  Exercise,
  ExerciseNote,
  Food,
  FoodLogEntry,
  HealthHourly,
  HealthMetric,
  OutboxItem,
  PetState,
  ProgramRecord,
  ProgressEntry,
  ProgressPhoto,
  SleepEntry,
  QuestClaim,
  HealthSourceState,
  Profile,
  Recipe,
  PersonalRecord,
  Plan,
  RestTimerState,
  Settings,
  Workout,
  WorkoutExercise,
  WorkoutSet,
  Habit,
  HabitLog,
} from './types';

export class ForgeDB extends Dexie {
  exercises!: Table<Exercise, string>;
  exerciseNotes!: Table<ExerciseNote, string>;
  plans!: Table<Plan, string>;
  workouts!: Table<Workout, string>;
  workoutExercises!: Table<WorkoutExercise, string>;
  sets!: Table<WorkoutSet, string>;
  records!: Table<PersonalRecord, string>;
  timers!: Table<RestTimerState, string>;
  settings!: Table<Settings, string>;
  healthMetrics!: Table<HealthMetric, string>;
  healthHourly!: Table<HealthHourly, string>;
  healthSources!: Table<HealthSourceState, string>;
  foods!: Table<Food, string>;
  foodLog!: Table<FoodLogEntry, string>;
  recipes!: Table<Recipe, string>;
  profile!: Table<Profile, string>;
  socialOutbox!: Table<OutboxItem, string>;
  pet!: Table<PetState, string>;
  questClaims!: Table<QuestClaim, string>;
  programs!: Table<ProgramRecord, string>;
  sleepEntries!: Table<SleepEntry, string>;
  progressEntries!: Table<ProgressEntry, string>;
  progressPhotos!: Table<ProgressPhoto, string>;
  cardio!: Table<CardioSession, string>;
  water!: Table<WaterDay, string>;
  tracks!: Table<TrackRecord, string>;
  habits!: Table<Habit, string>;
  habitLogs!: Table<HabitLog, string>;
  meds!: Table<Med, string>;
  medLogs!: Table<MedLog, string>;

  constructor(name = 'forge') {
    super(name);
    this.version(1).stores({
      exercises: 'id, nameDe, muscleGroup, category, isCustom, deletedAt',
      exerciseNotes: 'exerciseId',
      plans: 'id, name, lastUsedAt, updatedAt',
      workouts: 'id, status, startedAt, endedAt, planId',
      workoutExercises: 'id, workoutId, exerciseId, [workoutId+order]',
      sets: 'id, workoutId, workoutExerciseId, exerciseId, completedAt',
      records: 'id, exerciseId, type, [exerciseId+type], workoutId, achievedAt',
      timers: 'id',
      settings: 'id',
    });
    // v2: health, sleep, nutrition, body
    this.version(2).stores({
      healthMetrics: 'id, source, metric, date, [metric+date]',
      healthHourly: 'id, source, date',
      sleepSessions: 'id, source, date, start',
      healthSources: 'id',
      foods: 'id, name, barcode, source, useCount, lastUsedAt, favorite, deletedAt',
      foodLog: 'id, date, [date+meal], refId',
      recipes: 'id, name',
      profile: 'id',
    });
    // v3: sleep & vital values removed from the app → drop the table and delete stored vitals
    this.version(3)
      .stores({ sleepSessions: null })
      .upgrade(async (tx) => {
        const removed = ['rhr', 'hr_avg', 'hr_max', 'hrv_rmssd', 'hrv_sdnn', 'resp_rate', 'skin_temp_dev', 'spo2'];
        await tx.table('healthMetrics').where('metric').anyOf(removed).delete();
        await tx.table('healthSources').toCollection().modify((s: { categories?: Record<string, boolean> }) => {
          if (s.categories) s.categories = { activity: !!s.categories.activity, body: !!s.categories.body };
        });
        await tx.table('profile').toCollection().modify((p: Record<string, unknown>) => {
          delete p.sleepGoalMin;
        });
      });
    // v4: outbox for online features (uploads queued while offline)
    this.version(4).stores({ socialOutbox: 'id, kind, ref, createdAt' });
    // v5: light mode is the new default – installs still on the old default (dark) switch once
    this.version(5)
      .stores({})
      .upgrade(async (tx) => {
        await tx.table('settings').toCollection().modify((s: { theme?: string }) => {
          if (!s.theme || s.theme === 'dark') s.theme = 'light';
        });
      });
    // v6: Google Health / Fitbit connection removed – disconnect and forget the login (imported values stay)
    this.version(6)
      .stores({})
      .upgrade(async (tx) => {
        await tx.table('healthSources').where('id').equals('google').modify((s: Record<string, unknown>) => {
          s.connected = false;
          s.accessToken = null;
          s.tokenExpiresAt = null;
          s.lastStatus = 'idle';
          delete s.clientId;
          delete s.grantedScopes;
          delete s.diagnostics;
        });
      });
    // v7: Kettli (companion) and its daily quest claims
    this.version(7)
      .stores({ pet: 'id', questClaims: 'id, date' })
      .upgrade(async (tx) => {
        // put the new Kettli widget at the top of a customised home screen
        await tx.table('settings').toCollection().modify((s: { homeWidgets?: string[] | null }) => {
          if (Array.isArray(s.homeWidgets) && !s.homeWidgets.includes('pet')) s.homeWidgets = ['pet', ...s.homeWidgets];
        });
      });
    // v8: coach programme, sleep entries, progress folder; adds the new standard exercises to existing installs
    this.version(8)
      .stores({ programs: 'id', sleepEntries: 'id, date', progressEntries: 'id, date', progressPhotos: 'id, entryId' })
      .upgrade(async (tx) => {
        if (!(await tx.table('settings').get('settings'))) return; // fresh install: initDatabase seeds everything
        const have = new Set((await tx.table('exercises').toCollection().primaryKeys()) as string[]);
        const missing = buildSeedExercises().filter((e) => !have.has(e.id));
        if (missing.length) await tx.table('exercises').bulkAdd(missing);
      });
    // v9: cardio sessions and water
    this.version(9).stores({ cardio: 'id, date, kind', water: 'date' });
    // v10: GPS routes (only on this device)
    this.version(10).stores({ tracks: 'id' });
    // v11: habits (Gewohnheiten) and their daily ticks
    this.version(11)
      .stores({ habits: 'id, order', habitLogs: 'id, habitId, date' })
      .upgrade(async (tx) => {
        // show the new habits widget on a customised home screen too (after Kettli / the start card)
        await tx.table('settings').toCollection().modify((s: { homeWidgets?: string[] | null }) => {
          if (!Array.isArray(s.homeWidgets) || s.homeWidgets.includes('habits')) return;
          const at = Math.max(s.homeWidgets.indexOf('pet'), s.homeWidgets.indexOf('start')) + 1;
          s.homeWidgets.splice(at, 0, 'habits');
        });
      });
    // v12: medication and intakes (only on this device); set notes, set kinds and supersets are optional fields
    this.version(12).stores({ meds: 'id, order', medLogs: 'id, medId, date' });
  }
}

export const db = new ForgeDB();
