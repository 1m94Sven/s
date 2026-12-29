import type { MuscleGroup } from '@/db/types';

/**
 * Which single muscles an exercise trains, finer than the muscle groups used for plans and statistics.
 * Levels describe the role in the movement, they are no measured activation: 3 = main muscle, 2 = works hard, 1 = helps.
 */
export type Muscle =
  | 'chestUp'
  | 'chestLow'
  | 'serratus'
  | 'deltF'
  | 'deltS'
  | 'deltB'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'obliques'
  | 'trapUp'
  | 'trapMid'
  | 'scapula'
  | 'lats'
  | 'lowback'
  | 'glutes'
  | 'gluteMed'
  | 'quads'
  | 'hams'
  | 'adductors'
  | 'hipflex'
  | 'calves'
  | 'tibialis';
export type Level = 1 | 2 | 3;
export type Activation = Partial<Record<Muscle, Level>>;

export const LEVEL_LABEL: Record<Level, string> = { 3: 'Hauptmuskel', 2: 'arbeitet stark mit', 1: 'unterstützt' };

/** name, group and one sentence on what the muscle does */
export const MUSCLES: Record<Muscle, { name: string; group: MuscleGroup | null; does: string }> = {
  chestUp: { name: 'Obere Brust', group: 'chest', does: 'Führt den Arm nach vorne oben. Arbeitet am meisten, wenn du schräg nach oben drückst.' },
  chestLow: { name: 'Mittlere und untere Brust', group: 'chest', does: 'Führt den Oberarm vor den Körper. Der kräftigste Teil beim Drücken nach vorne.' },
  serratus: { name: 'Sägemuskel', group: null, does: 'Hält das Schulterblatt am Brustkorb und schiebt es nach vorne, zum Beispiel am Ende einer Liegestütze.' },
  deltF: { name: 'Vordere Schulter', group: 'shoulders', does: 'Hebt den Arm nach vorne und hilft bei jeder Drückbewegung.' },
  deltS: { name: 'Seitliche Schulter', group: 'shoulders', does: 'Hebt den Arm zur Seite und macht die Schultern breit.' },
  deltB: { name: 'Hintere Schulter', group: 'shoulders', does: 'Zieht den Arm nach hinten. Wichtig für eine aufrechte Haltung.' },
  biceps: { name: 'Bizeps', group: 'biceps', does: 'Beugt den Ellenbogen und dreht die Handfläche nach oben.' },
  triceps: { name: 'Trizeps', group: 'triceps', does: 'Streckt den Ellenbogen. Macht den größten Teil des Oberarms aus.' },
  forearms: { name: 'Unterarme', group: 'forearms', does: 'Halten den Griff und stabilisieren das Handgelenk.' },
  abs: { name: 'Gerade Bauchmuskeln', group: 'core', does: 'Rollen den Oberkörper ein und verhindern, dass du ins Hohlkreuz fällst.' },
  obliques: { name: 'Seitliche Bauchmuskeln', group: 'core', does: 'Drehen und neigen den Oberkörper und halten ihn gegen seitlichen Zug gerade.' },
  trapUp: { name: 'Nacken', group: 'back', does: 'Der obere Trapezmuskel hebt die Schultern an und hält sie unter Last oben.' },
  trapMid: { name: 'Mittlerer Rücken', group: 'back', does: 'Trapezmuskel und Rhomboiden ziehen die Schulterblätter zusammen.' },
  scapula: { name: 'Schulterblattmuskeln', group: 'back', does: 'Drehen den Arm nach außen, führen ihn nach hinten und halten die Schulter stabil.' },
  lats: { name: 'Latissimus', group: 'back', does: 'Zieht den Oberarm nach unten und hinten. Der große, breite Rückenmuskel.' },
  lowback: { name: 'Unterer Rücken', group: 'back', does: 'Der Rückenstrecker richtet den Oberkörper auf und hält ihn unter Last gerade.' },
  glutes: { name: 'Gesäß', group: 'glutes', does: 'Streckt die Hüfte, also beim Aufstehen, Heben und Treppensteigen.' },
  gluteMed: { name: 'Seitliches Gesäß', group: 'glutes', does: 'Spreizt das Bein ab und hält das Becken gerade, wenn du auf einem Bein stehst.' },
  quads: { name: 'Vorderer Oberschenkel', group: 'quads', does: 'Der Quadrizeps streckt das Knie.' },
  hams: { name: 'Hinterer Oberschenkel', group: 'hamstrings', does: 'Der Beinbeuger beugt das Knie und hilft, die Hüfte zu strecken.' },
  adductors: { name: 'Innenschenkel', group: 'adductors', does: 'Zieht das Bein zur Mitte und hilft, aus der tiefen Hocke hochzukommen.' },
  hipflex: { name: 'Hüftbeuger', group: null, does: 'Hebt den Oberschenkel zum Oberkörper.' },
  calves: { name: 'Waden', group: 'calves', does: 'Drücken die Ferse nach oben, beim Gehen, Laufen und Springen.' },
  tibialis: { name: 'Schienbeinmuskel', group: null, does: 'Zieht die Fußspitze nach oben.' },
};

export const parseMuscles = (s: string): Activation => Object.fromEntries(s.split(' ').map((x) => [x.slice(0, -1), Number(x.slice(-1))]));

const FLAT = 'chestLow3 chestUp2 deltF2 triceps2 serratus1';
const INCLINE = 'chestUp3 chestLow2 deltF2 triceps2 serratus1';
const FLY = 'chestLow3 chestUp2 deltF1';
const RDL = 'hams3 glutes2 lowback2 forearms1';

/** Standard exercises (id without „ex-“). */
export const DETAIL: Record<string, string> = {
  'bench-press': FLAT,
  'db-bench-press': FLAT,
  'chest-press-machine': 'chestLow3 chestUp2 deltF2 triceps2',
  'incline-bench-press': INCLINE,
  'incline-db-press': INCLINE,
  'push-up': 'chestLow3 chestUp2 triceps2 deltF2 serratus2 abs1',
  'db-fly': FLY,
  'cable-fly': FLY,
  dips: 'chestLow3 triceps2 deltF2',
  'overhead-press': 'deltF3 deltS2 triceps2 trapUp1 chestUp1 serratus1 abs1',
  'db-shoulder-press': 'deltF3 deltS2 triceps2 trapUp1 chestUp1',
  'pike-push-up': 'deltF3 deltS2 triceps2 chestUp1 serratus1',
  'lateral-raise': 'deltS3 deltF1 trapUp1',
  'face-pull': 'deltB3 trapMid2 scapula2',
  'reverse-fly': 'deltB3 trapMid2 scapula2',
  'biceps-curl': 'biceps3 forearms1',
  'cable-curl': 'biceps3 forearms1',
  'hammer-curl': 'biceps3 forearms2',
  'triceps-pushdown': 'triceps3',
  'overhead-triceps': 'triceps3',
  'bench-dips': 'triceps3 deltF1 chestLow1',
  'pull-up': 'lats3 trapMid2 scapula2 biceps2 deltB1 forearms1',
  'chin-up': 'lats3 biceps2 scapula2 trapMid1 forearms1',
  'lat-pulldown': 'lats3 scapula2 biceps2 trapMid1 deltB1',
  'seated-cable-row': 'trapMid3 lats3 scapula2 deltB2 biceps2 lowback1',
  'barbell-row': 'lats3 trapMid3 scapula2 deltB2 biceps2 lowback2 hams1',
  'db-row': 'lats3 trapMid2 scapula2 deltB2 biceps2',
  'inverted-row': 'trapMid3 lats2 scapula2 deltB2 biceps2 abs1',
  'back-extension': 'lowback3 glutes2 hams2',
  deadlift: 'lowback3 glutes3 hams2 trapMid2 forearms2 trapUp1 lats1 quads1 abs1',
  'romanian-deadlift': RDL,
  'db-romanian-deadlift': RDL,
  squat: 'quads3 glutes2 adductors2 hams1 lowback1 abs1',
  'goblet-squat': 'quads3 glutes2 adductors2 abs1',
  'bodyweight-squat': 'quads3 glutes2 adductors1',
  'leg-press': 'quads3 glutes2 adductors1 hams1',
  'leg-extension': 'quads3',
  'leg-curl': 'hams3 calves1',
  lunge: 'quads3 glutes2 hams1 adductors1 gluteMed1',
  'split-squat': 'quads3 glutes2 adductors1 gluteMed1',
  'step-up': 'quads3 glutes2 gluteMed1',
  'wall-sit': 'quads3 glutes1',
  'hip-thrust': 'glutes3 hams1 gluteMed1 quads1',
  'glute-bridge': 'glutes3 hams2 abs1',
  'calf-raise': 'calves3',
  'single-leg-calf-raise': 'calves3',
  crunch: 'abs3 obliques1',
  plank: 'abs3 obliques2 serratus1 deltF1 glutes1',
  'side-plank': 'obliques3 gluteMed2 abs1 deltS1',
  'dead-bug': 'abs3 obliques1 hipflex1',
  'hanging-leg-raise': 'abs3 hipflex2 obliques1 forearms1',
};

/** Own exercises only know their groups. */
export const GROUP: Record<MuscleGroup, Muscle[]> = {
  chest: ['chestLow', 'chestUp'],
  back: ['lats', 'trapMid', 'scapula', 'lowback'],
  shoulders: ['deltF', 'deltS', 'deltB'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  forearms: ['forearms'],
  core: ['abs', 'obliques'],
  quads: ['quads'],
  hamstrings: ['hams'],
  glutes: ['glutes'],
  adductors: ['adductors'],
  calves: ['calves'],
  fullbody: ['chestLow', 'chestUp', 'deltF', 'deltS', 'deltB', 'lats', 'trapMid', 'abs', 'quads', 'hams', 'glutes'],
  cardio: ['quads', 'hams', 'glutes', 'calves'],
};
