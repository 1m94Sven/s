/**
 * Coach metadata for the standard exercises: movement pattern, where it can be done,
 * joint stress and difficulty. Used by the plan generator and by "Übung tauschen".
 */
export type Pattern =
  | 'squat'
  | 'hinge'
  | 'lunge'
  | 'glute'
  | 'quad_iso'
  | 'ham_iso'
  | 'calf'
  | 'h_push'
  | 'v_push'
  | 'chest_iso'
  | 'h_pull'
  | 'v_pull'
  | 'rear_delt'
  | 'lat_raise'
  | 'biceps'
  | 'triceps'
  | 'core_flex'
  | 'core_stab'
  | 'back_ext';

/** gym = everything; home = dumbbells, bench/chair; bodyweight = no equipment (table/chair/step allowed) */
export type Equipment = 'gym' | 'home' | 'bodyweight';
export type Joint = 'knee' | 'shoulder' | 'lowback' | 'hip' | 'wrist' | 'elbow' | 'neck' | 'ankle';

export interface CatalogEntry {
  id: string;
  pattern: Pattern;
  /** environments in which the exercise is possible */
  env: Equipment[];
  /** joints that are strongly loaded – excluded when the user reports problems there */
  stress: Joint[];
  /** 1 easy … 3 demanding technique */
  level: 1 | 2 | 3;
  compound: boolean;
}

const G: Equipment[] = ['gym'];
const GH: Equipment[] = ['gym', 'home'];
const ALL: Equipment[] = ['gym', 'home', 'bodyweight'];

export const CATALOG: CatalogEntry[] = [
  // squat / knee dominant
  { id: 'ex-squat', pattern: 'squat', env: G, stress: ['knee', 'lowback', 'hip'], level: 3, compound: true },
  { id: 'ex-leg-press', pattern: 'squat', env: G, stress: ['knee', 'hip'], level: 1, compound: true },
  { id: 'ex-goblet-squat', pattern: 'squat', env: GH, stress: ['knee'], level: 1, compound: true },
  { id: 'ex-bodyweight-squat', pattern: 'squat', env: ALL, stress: ['knee'], level: 1, compound: true },
  { id: 'ex-wall-sit', pattern: 'squat', env: ALL, stress: [], level: 1, compound: false },
  // lunge
  { id: 'ex-lunge', pattern: 'lunge', env: ALL, stress: ['knee', 'hip', 'ankle'], level: 2, compound: true },
  { id: 'ex-split-squat', pattern: 'lunge', env: ALL, stress: ['knee', 'hip', 'ankle'], level: 2, compound: true },
  { id: 'ex-step-up', pattern: 'lunge', env: ALL, stress: ['ankle'], level: 1, compound: true },
  // hinge
  { id: 'ex-deadlift', pattern: 'hinge', env: G, stress: ['lowback', 'hip'], level: 3, compound: true },
  { id: 'ex-romanian-deadlift', pattern: 'hinge', env: G, stress: ['lowback'], level: 2, compound: true },
  { id: 'ex-db-romanian-deadlift', pattern: 'hinge', env: GH, stress: ['lowback'], level: 2, compound: true },
  // glutes
  { id: 'ex-hip-thrust', pattern: 'glute', env: G, stress: [], level: 2, compound: true },
  { id: 'ex-glute-bridge', pattern: 'glute', env: ALL, stress: [], level: 1, compound: false },
  // isolation legs
  { id: 'ex-leg-extension', pattern: 'quad_iso', env: G, stress: ['knee'], level: 1, compound: false },
  { id: 'ex-leg-curl', pattern: 'ham_iso', env: G, stress: [], level: 1, compound: false },
  { id: 'ex-calf-raise', pattern: 'calf', env: G, stress: ['ankle'], level: 1, compound: false },
  { id: 'ex-single-leg-calf-raise', pattern: 'calf', env: ALL, stress: ['ankle'], level: 1, compound: false },
  // horizontal push
  { id: 'ex-bench-press', pattern: 'h_push', env: G, stress: ['shoulder', 'wrist'], level: 2, compound: true },
  { id: 'ex-incline-bench-press', pattern: 'h_push', env: G, stress: ['shoulder', 'wrist'], level: 2, compound: true },
  { id: 'ex-db-bench-press', pattern: 'h_push', env: GH, stress: [], level: 1, compound: true },
  { id: 'ex-incline-db-press', pattern: 'h_push', env: GH, stress: [], level: 1, compound: true },
  { id: 'ex-chest-press-machine', pattern: 'h_push', env: G, stress: [], level: 1, compound: true },
  { id: 'ex-push-up', pattern: 'h_push', env: ALL, stress: ['wrist'], level: 1, compound: true },
  { id: 'ex-dips', pattern: 'h_push', env: G, stress: ['shoulder', 'wrist', 'elbow'], level: 3, compound: true },
  // chest isolation
  { id: 'ex-db-fly', pattern: 'chest_iso', env: GH, stress: ['shoulder'], level: 1, compound: false },
  { id: 'ex-cable-fly', pattern: 'chest_iso', env: G, stress: [], level: 1, compound: false },
  // vertical push
  { id: 'ex-overhead-press', pattern: 'v_push', env: G, stress: ['shoulder', 'lowback', 'neck', 'wrist'], level: 3, compound: true },
  { id: 'ex-db-shoulder-press', pattern: 'v_push', env: GH, stress: ['shoulder'], level: 2, compound: true },
  { id: 'ex-pike-push-up', pattern: 'v_push', env: ALL, stress: ['shoulder', 'wrist', 'neck'], level: 2, compound: true },
  // horizontal pull
  { id: 'ex-barbell-row', pattern: 'h_pull', env: G, stress: ['lowback', 'wrist'], level: 3, compound: true },
  { id: 'ex-seated-cable-row', pattern: 'h_pull', env: G, stress: [], level: 1, compound: true },
  { id: 'ex-db-row', pattern: 'h_pull', env: GH, stress: [], level: 1, compound: true },
  { id: 'ex-inverted-row', pattern: 'h_pull', env: ALL, stress: [], level: 2, compound: true },
  // vertical pull
  { id: 'ex-pull-up', pattern: 'v_pull', env: G, stress: ['shoulder', 'elbow'], level: 3, compound: true },
  { id: 'ex-chin-up', pattern: 'v_pull', env: G, stress: ['shoulder', 'elbow'], level: 3, compound: true },
  { id: 'ex-lat-pulldown', pattern: 'v_pull', env: G, stress: [], level: 1, compound: true },
  // shoulders
  { id: 'ex-lateral-raise', pattern: 'lat_raise', env: GH, stress: [], level: 1, compound: false },
  { id: 'ex-face-pull', pattern: 'rear_delt', env: G, stress: [], level: 1, compound: false },
  { id: 'ex-reverse-fly', pattern: 'rear_delt', env: GH, stress: [], level: 1, compound: false },
  // arms
  { id: 'ex-biceps-curl', pattern: 'biceps', env: GH, stress: ['elbow'], level: 1, compound: false },
  { id: 'ex-hammer-curl', pattern: 'biceps', env: GH, stress: [], level: 1, compound: false },
  { id: 'ex-cable-curl', pattern: 'biceps', env: G, stress: [], level: 1, compound: false },
  { id: 'ex-triceps-pushdown', pattern: 'triceps', env: G, stress: ['elbow'], level: 1, compound: false },
  { id: 'ex-overhead-triceps', pattern: 'triceps', env: GH, stress: ['shoulder', 'elbow'], level: 1, compound: false },
  { id: 'ex-bench-dips', pattern: 'triceps', env: ALL, stress: ['shoulder', 'wrist', 'elbow'], level: 1, compound: false },
  // core / back
  { id: 'ex-crunch', pattern: 'core_flex', env: ALL, stress: ['neck'], level: 1, compound: false },
  { id: 'ex-hanging-leg-raise', pattern: 'core_flex', env: G, stress: ['hip'], level: 3, compound: false },
  { id: 'ex-plank', pattern: 'core_stab', env: ALL, stress: [], level: 1, compound: false },
  { id: 'ex-side-plank', pattern: 'core_stab', env: ALL, stress: [], level: 1, compound: false },
  { id: 'ex-dead-bug', pattern: 'core_stab', env: ALL, stress: [], level: 1, compound: false },
  { id: 'ex-back-extension', pattern: 'back_ext', env: ALL, stress: [], level: 1, compound: false },
];

const BY_ID = new Map(CATALOG.map((c) => [c.id, c]));
/** Hand-written entries: these are the exercises the plan generator uses. */
export const catalogEntry = (id: string) => BY_ID.get(id);
