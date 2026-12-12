/**
 * Motivational lines for the daily push message. Written for heben – short, warm, no shaming.
 * `{name}` is replaced with the user's name (or removed), `{plan}` with today's plan day.
 */
export const QUOTES: string[] = [
  'Der schwerste Satz ist der erste Schritt ins Gym. Den Rest schaffst du.',
  'Du musst nicht motiviert sein. Du musst nur anfangen.',
  'Jede Wiederholung zählt – auch die, die keiner sieht.',
  'Kleine Gewichte, große Gewohnheiten.',
  'Stark wird man nicht an einem Tag, sondern an vielen normalen Tagen.',
  'Heute ein bisschen besser als letzte Woche reicht völlig.',
  'Dein zukünftiges Ich klatscht schon für dich.',
  'Disziplin ist, das zu tun, was du dir gestern versprochen hast.',
  'Kein Training ist zu kurz, um zu zählen.',
  'Fortschritt ist leise. Bleib trotzdem dran.',
  'Du bist nur ein Workout von besserer Laune entfernt.',
  'Muskeln wachsen in der Pause – aber nur, wenn vorher trainiert wurde.',
  'Langsam ist auch schnell, wenn du nicht aufhörst.',
  'Gestern ist vorbei. Heute zählt.',
  'Dein Körper kann mehr, als dein Kopf dir gerade erzählt.',
  'Ein Satz nach dem anderen. So einfach ist das.',
  'Die Hantel wartet nicht ewig – aber sie wartet gern auf dich.',
  'Kraft kommt von Kontinuität.',
  'Nicht perfekt, aber dabei – das ist der Trick.',
  'Wer heute geht, steht morgen stärker da.',
  'Gute Form schlägt schweres Ego.',
  'Zehn Minuten Bewegung sind unendlich viel mehr als null.',
  'Schweiß ist nur Fortschritt, der gerade rausgeht.',
  'Du trainierst nicht gegen andere, sondern für dich.',
  'Mach es für das Gefühl danach.',
  'Pläne sind gut. Erledigte Pläne sind besser.',
  'Heute säst du, was du in drei Monaten im Spiegel siehst.',
  'Ein bisschen Protein, ein bisschen Schlaf, ein bisschen Training – und viel Geduld.',
  'Ausreden verbrennen keine Kalorien.',
  'Bleib neugierig, wie stark du noch werden kannst.',
];

/** Lines that know today's plan */
export const PLAN_QUOTES: string[] = [
  'Heute steht {plan} an – Kettli ist schon aufgewärmt.',
  '{plan} wartet auf dich. Ein Satz nach dem anderen.',
  'Dein Plan sagt: {plan}. Dein Körper sagt: Los geht’s.',
];
export const REST_QUOTES: string[] = [
  'Ruhetag! Muskeln wachsen jetzt – gönn dir einen Spaziergang.',
  'Heute wird erholt. Schlaf und Protein sind heute dein Training.',
];

/** Deterministic pick per day so the in-app card and the push message match. */
export function quoteFor(dayIndex: number, o: { name?: string; plan?: { kind: 'train'; name: string } | { kind: 'rest' } | null } = {}): string {
  let line: string;
  if (o.plan?.kind === 'rest' && dayIndex % 2 === 0) line = REST_QUOTES[(dayIndex / 2) % REST_QUOTES.length];
  else if (o.plan?.kind === 'train' && dayIndex % 3 === 0) line = PLAN_QUOTES[(dayIndex / 3) % PLAN_QUOTES.length].replace('{plan}', `„${o.plan.name}“`);
  else line = QUOTES[((dayIndex % QUOTES.length) + QUOTES.length) % QUOTES.length];
  const name = o.name?.trim();
  return name && dayIndex % 4 === 1 ? `${name}, ${line.charAt(0).toLowerCase()}${line.slice(1)}` : line;
}

/** days since 1970 in local time – stable index per calendar day */
export const dayIndexOf = (d: Date) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 86_400_000);
