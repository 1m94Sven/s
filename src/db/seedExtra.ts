import type { ExerciseCategory, MuscleGroup, TrackingType } from './types';

export type SeedExercise = {
  id: string;
  nameDe: string;
  nameEn: string;
  muscleGroup: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  category: ExerciseCategory;
  trackingType: TrackingType;
  description: string;
};

/**
 * Additional standard exercises (v8) – mainly dumbbell and bodyweight variants, so that the coach
 * can build complete plans for the gym, for home training with dumbbells and for bodyweight only.
 */
export const EXTRA_SEED_EXERCISES: SeedExercise[] = [
  // chest
  { id: 'ex-push-up', nameDe: 'Liegestütze', nameEn: 'Push-up', muscleGroup: 'chest', secondaryMuscles: ['triceps', 'shoulders', 'core'], category: 'bodyweight', trackingType: 'bodyweight_reps', description: 'Hände etwas breiter als schulterbreit, Körper gerade wie ein Brett. Brust bis kurz über den Boden senken, kraftvoll hochdrücken. Leichter: auf den Knien.' },
  { id: 'ex-incline-db-press', nameDe: 'Schrägbankdrücken mit Kurzhanteln', nameEn: 'Incline Dumbbell Press', muscleGroup: 'chest', secondaryMuscles: ['shoulders', 'triceps'], category: 'dumbbell', trackingType: 'weight_reps', description: 'Bank auf 30–45° stellen. Hanteln seitlich der oberen Brust ablassen und über der Brust zusammenführend hochdrücken.' },
  { id: 'ex-db-fly', nameDe: 'Fliegende mit Kurzhanteln', nameEn: 'Dumbbell Fly', muscleGroup: 'chest', secondaryMuscles: ['shoulders'], category: 'dumbbell', trackingType: 'weight_reps', description: 'Arme leicht gebeugt, Hanteln in einem weiten Bogen seitlich absenken, bis die Brust gedehnt ist, und im selben Bogen zurückführen.' },
  { id: 'ex-cable-fly', nameDe: 'Cable Flys', nameEn: 'Cable Fly', muscleGroup: 'chest', secondaryMuscles: ['shoulders'], category: 'cable', trackingType: 'weight_reps', description: 'Zwischen zwei Kabelzügen stehen, Griffe mit leicht gebeugten Armen vor der Brust zusammenführen, kontrolliert öffnen.' },
  { id: 'ex-chest-press-machine', nameDe: 'Brustpresse (Maschine)', nameEn: 'Machine Chest Press', muscleGroup: 'chest', secondaryMuscles: ['triceps', 'shoulders'], category: 'machine', trackingType: 'weight_reps', description: 'Griffe auf Brusthöhe, Schulterblätter an die Lehne. Nach vorn drücken ohne die Ellbogen ganz zu blockieren.' },
  { id: 'ex-dips', nameDe: 'Dips', nameEn: 'Dips', muscleGroup: 'chest', secondaryMuscles: ['triceps', 'shoulders'], category: 'bodyweight', trackingType: 'bodyweight_reps', description: 'Am Barren stützen, Oberkörper leicht nach vorn. Absenken bis die Oberarme etwa waagerecht sind, wieder hochdrücken.' },
  // back
  { id: 'ex-db-row', nameDe: 'Einarmiges Kurzhantelrudern', nameEn: 'One-arm Dumbbell Row', muscleGroup: 'back', secondaryMuscles: ['biceps', 'shoulders'], category: 'dumbbell', trackingType: 'weight_reps', description: 'Eine Hand und ein Knie auf der Bank, Rücken gerade. Hantel zur Hüfte ziehen, Ellbogen nah am Körper, langsam absenken.' },
  { id: 'ex-inverted-row', nameDe: 'Rudern am Tisch (Inverted Row)', nameEn: 'Inverted Row', muscleGroup: 'back', secondaryMuscles: ['biceps', 'shoulders'], category: 'bodyweight', trackingType: 'bodyweight_reps', description: 'Unter einem stabilen Tisch oder einer Stange liegen, Körper gerade. Brust zur Kante ziehen, Schulterblätter zusammen. Je flacher, desto schwerer.' },
  { id: 'ex-chin-up', nameDe: 'Klimmzüge im Untergriff', nameEn: 'Chin-up', muscleGroup: 'back', secondaryMuscles: ['biceps'], category: 'bodyweight', trackingType: 'bodyweight_reps', description: 'Schulterbreiter Untergriff. Aus dem Hang hochziehen, bis das Kinn über der Stange ist, kontrolliert ablassen.' },
  { id: 'ex-face-pull', nameDe: 'Face Pulls', nameEn: 'Face Pull', muscleGroup: 'shoulders', secondaryMuscles: ['back'], category: 'cable', trackingType: 'weight_reps', description: 'Seil am Kabelzug auf Kopfhöhe. Zum Gesicht ziehen, Ellbogen hoch, Hände nach außen drehen. Gut für hintere Schulter und Haltung.' },
  { id: 'ex-back-extension', nameDe: 'Rückenstrecker (Superman)', nameEn: 'Superman', muscleGroup: 'back', secondaryMuscles: ['glutes', 'hamstrings'], category: 'bodyweight', trackingType: 'bodyweight_reps', description: 'Bauchlage, Arme nach vorn. Arme, Brust und Beine gleichzeitig leicht anheben, kurz halten, ablegen.' },
  // shoulders
  { id: 'ex-db-shoulder-press', nameDe: 'Schulterdrücken mit Kurzhanteln', nameEn: 'Dumbbell Shoulder Press', muscleGroup: 'shoulders', secondaryMuscles: ['triceps'], category: 'dumbbell', trackingType: 'weight_reps', description: 'Sitzend oder stehend, Hanteln auf Schulterhöhe. Über den Kopf drücken, ohne ins Hohlkreuz zu fallen.' },
  { id: 'ex-pike-push-up', nameDe: 'Pike-Liegestütze', nameEn: 'Pike Push-up', muscleGroup: 'shoulders', secondaryMuscles: ['triceps'], category: 'bodyweight', trackingType: 'bodyweight_reps', description: 'Hüfte hoch, Körper bildet ein umgedrehtes V. Kopf zwischen den Händen Richtung Boden senken und hochdrücken.' },
  { id: 'ex-reverse-fly', nameDe: 'Reverse Flys', nameEn: 'Reverse Fly', muscleGroup: 'shoulders', secondaryMuscles: ['back'], category: 'dumbbell', trackingType: 'weight_reps', description: 'Oberkörper vorgebeugt, Rücken gerade. Leichte Hanteln mit fast gestreckten Armen seitlich anheben, Schulterblätter zusammen.' },
  // arms
  { id: 'ex-overhead-triceps', nameDe: 'Trizepsdrücken über Kopf', nameEn: 'Overhead Triceps Extension', muscleGroup: 'triceps', secondaryMuscles: [], category: 'dumbbell', trackingType: 'weight_reps', description: 'Eine Hantel mit beiden Händen hinter dem Kopf. Ellbogen zeigen nach oben, Unterarme strecken, langsam zurück.' },
  { id: 'ex-bench-dips', nameDe: 'Bankdips', nameEn: 'Bench Dips', muscleGroup: 'triceps', secondaryMuscles: ['chest', 'shoulders'], category: 'bodyweight', trackingType: 'bodyweight_reps', description: 'Hände hinter dir auf Bank oder Stuhl. Gesäß absenken, bis die Ellbogen etwa 90° gebeugt sind, hochdrücken.' },
  { id: 'ex-cable-curl', nameDe: 'Bizepscurls am Kabel', nameEn: 'Cable Curl', muscleGroup: 'biceps', secondaryMuscles: ['forearms'], category: 'cable', trackingType: 'weight_reps', description: 'Stange am unteren Kabelzug. Ellbogen fest an der Seite, Stange zur Schulter curlen, langsam ablassen.' },
  // legs & glutes
  { id: 'ex-goblet-squat', nameDe: 'Goblet Squat', nameEn: 'Goblet Squat', muscleGroup: 'quads', secondaryMuscles: ['glutes', 'core'], category: 'dumbbell', trackingType: 'weight_reps', description: 'Eine Kurzhantel vor der Brust halten. Tief in die Hocke gehen, Knie folgen den Zehen, Oberkörper aufrecht.' },
  { id: 'ex-bodyweight-squat', nameDe: 'Kniebeugen (Körpergewicht)', nameEn: 'Bodyweight Squat', muscleGroup: 'quads', secondaryMuscles: ['glutes'], category: 'bodyweight', trackingType: 'bodyweight_reps', description: 'Füße schulterbreit, Arme nach vorn. Hüfte nach hinten-unten, bis die Oberschenkel etwa waagerecht sind, wieder aufrichten.' },
  { id: 'ex-lunge', nameDe: 'Ausfallschritte', nameEn: 'Lunge', muscleGroup: 'quads', secondaryMuscles: ['glutes', 'hamstrings'], category: 'dumbbell', trackingType: 'weight_reps', description: 'Großer Schritt nach vorn, hinteres Knie Richtung Boden senken, über das vordere Bein zurückdrücken. Seiten wechseln. Ohne Hanteln mit 0 kg eintragen.' },
  { id: 'ex-split-squat', nameDe: 'Bulgarische Kniebeugen', nameEn: 'Bulgarian Split Squat', muscleGroup: 'quads', secondaryMuscles: ['glutes'], category: 'dumbbell', trackingType: 'weight_reps', description: 'Hinterer Fuß auf einer Bank. Senkrecht absenken, bis der vordere Oberschenkel waagerecht ist, hochdrücken.' },
  { id: 'ex-step-up', nameDe: 'Step-ups', nameEn: 'Step-up', muscleGroup: 'quads', secondaryMuscles: ['glutes'], category: 'dumbbell', trackingType: 'weight_reps', description: 'Mit einem Bein auf eine Bank oder Stufe steigen und vollständig aufrichten, kontrolliert absteigen.' },
  { id: 'ex-romanian-deadlift', nameDe: 'Rumänisches Kreuzheben', nameEn: 'Romanian Deadlift', muscleGroup: 'hamstrings', secondaryMuscles: ['glutes', 'back'], category: 'barbell', trackingType: 'weight_reps', description: 'Knie leicht gebeugt, Hüfte nach hinten schieben, Stange nah am Bein bis unter die Knie führen, Rücken gerade, aufrichten.' },
  { id: 'ex-db-romanian-deadlift', nameDe: 'Rumänisches Kreuzheben mit Kurzhanteln', nameEn: 'Dumbbell Romanian Deadlift', muscleGroup: 'hamstrings', secondaryMuscles: ['glutes', 'back'], category: 'dumbbell', trackingType: 'weight_reps', description: 'Wie mit der Langhantel: Hüfte nach hinten, Hanteln entlang der Beine absenken, Rücken gerade, Gesäß anspannen beim Aufrichten.' },
  { id: 'ex-hip-thrust', nameDe: 'Hip Thrust', nameEn: 'Hip Thrust', muscleGroup: 'glutes', secondaryMuscles: ['hamstrings'], category: 'barbell', trackingType: 'weight_reps', description: 'Oberer Rücken auf der Bank, Stange auf der Hüfte. Hüfte strecken bis der Körper eine Linie bildet, Gesäß fest anspannen.' },
  { id: 'ex-glute-bridge', nameDe: 'Glute Bridge', nameEn: 'Glute Bridge', muscleGroup: 'glutes', secondaryMuscles: ['hamstrings', 'core'], category: 'bodyweight', trackingType: 'bodyweight_reps', description: 'Rückenlage, Füße aufgestellt. Hüfte anheben bis Schulter, Hüfte und Knie eine Linie bilden, kurz halten.' },
  { id: 'ex-wall-sit', nameDe: 'Wandsitzen', nameEn: 'Wall Sit', muscleGroup: 'quads', secondaryMuscles: ['glutes'], category: 'bodyweight', trackingType: 'duration', description: 'Rücken an der Wand, Knie etwa 90° gebeugt, Position halten. Gelenkschonend für die Oberschenkel.' },
  { id: 'ex-single-leg-calf-raise', nameDe: 'Einbeiniges Wadenheben', nameEn: 'Single-leg Calf Raise', muscleGroup: 'calves', secondaryMuscles: [], category: 'bodyweight', trackingType: 'bodyweight_reps', description: 'Auf einer Stufe stehen, ein Bein. Ferse tief absenken und so hoch wie möglich auf die Zehenspitzen drücken.' },
  // core
  { id: 'ex-hanging-leg-raise', nameDe: 'Beinheben im Hang', nameEn: 'Hanging Leg Raise', muscleGroup: 'core', secondaryMuscles: ['forearms'], category: 'bodyweight', trackingType: 'bodyweight_reps', description: 'An der Stange hängen, Beine kontrolliert nach vorn-oben heben, ohne Schwung, langsam ablassen.' },
  { id: 'ex-dead-bug', nameDe: 'Dead Bug', nameEn: 'Dead Bug', muscleGroup: 'core', secondaryMuscles: [], category: 'bodyweight', trackingType: 'bodyweight_reps', description: 'Rückenlage, Arme und Beine angewinkelt nach oben. Gegenüberliegenden Arm und Bein strecken, unterer Rücken bleibt am Boden.' },
  { id: 'ex-side-plank', nameDe: 'Seitstütz', nameEn: 'Side Plank', muscleGroup: 'core', secondaryMuscles: ['shoulders', 'glutes'], category: 'bodyweight', trackingType: 'duration', description: 'Auf Unterarm und Fußkante stützen, Körper gerade. Halten, dann Seite wechseln.' },
];
