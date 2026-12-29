// E2E with 10 weeks of data: next plan on the home screen, one workout card, per-set goals, statistics, short lists,
// and for every main page: no errors, no sideways scrolling, no broken values.
import { boot } from './lib/seeded.mjs';
const BASE = process.argv[2] ?? 'http://localhost:4173';
const log = (...a) => console.log('✓', ...a);
const fail = (m) => {
  throw new Error(m);
};
const { b, page, errors } = await boot({ base: BASE });
const db = (store) =>
  page.evaluate(
    (s) =>
      new Promise((r) => {
        const q = indexedDB.open('forge');
        q.onsuccess = () => {
          const g = q.result.transaction(s).objectStore(s).getAll();
          g.onsuccess = () => {
            q.result.close();
            r(g.result);
          };
        };
      }),
    store,
  );

/* ---------- home: the plan whose turn it is ---------- */
const ws = (await db('workouts')).sort((x, y) => y.startedAt - x.startedAt);
const seen = [...new Set(ws.map((w) => w.name))];
const due = seen[seen.length - 1];
const hero = page.getByTestId('today-hero');
await hero.getByRole('heading', { name: due }).waitFor();
if (/\btagen\b/.test(await page.locator('body').innerText())) fail('"tagen" written in lower case');
await hero.getByRole('button', { name: `${due} starten` }).click();
await page.waitForURL(/\/workout$/);
log(`Startseite schlägt den Plan vor, der dran ist (${due}), und startet ihn`);

/* ---------- workout: goals never below last time (within the range) ---------- */
const row = page.getByTestId('set-row').first();
await row.waitFor();
await page.waitForFunction(() => /\d/.test(document.querySelector('[aria-label^="Wiederholungen Satz 1"]')?.placeholder ?? ''));
const bad = await page.evaluate(() =>
  [...document.querySelectorAll('section[id^="we-"]')].flatMap((c) => {
    const top = Number(/Ziel (?:\d+[-–])?(\d+)/.exec(c.innerText)?.[1] ?? 0);
    return [...c.querySelectorAll('[data-testid="set-row"]')].flatMap((r) => {
      const prev = /([\d,]+) × (\d+)/.exec(r.innerText);
      const [kg, reps] = [...r.querySelectorAll('input')].map((i) => i.placeholder);
      return prev && kg === prev[1] && Number(reps) < Math.min(top, Number(prev[2])) ? [`${prev[0]} → ${reps}`] : [];
    });
  }),
);
if (bad.length) fail('goal below last time: ' + bad.join(', '));
await row.getByRole('button', { name: 'Satz 1 abschließen' }).click();
await row.getByRole('button', { name: 'Satz 1 wieder öffnen' }).waitFor();
await page.waitForTimeout(400); // rest timer is stored
log('Satzziele liegen nie unter dem letzten Mal');

/* ---------- home while training: one card, not two ---------- */
await page.goto(BASE);
const card = page.getByTestId('workout-card');
await card.getByText(/Pause \d/).waitFor();
const bar = page.locator('.workout-bar');
await card.evaluate((e) => e.scrollIntoView({ block: 'center' }));
await bar.waitFor({ state: 'hidden' });
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await bar.waitFor({ state: 'visible' });
log('Laufendes Workout steht nur einmal da; beim Scrollen erscheint die Leiste');

/* ---------- lists start short, sleep has a chart ---------- */
await page.goto(`${BASE}/sleep`);
await page.getByTestId('sleep-chart').locator('.recharts-bar-rectangle').first().waitFor();
const before = await page.getByRole('button', { name: 'Eintrag löschen' }).count();
await page.getByRole('button', { name: /weitere anzeigen/ }).click();
if (before !== 7 || (await page.getByRole('button', { name: 'Eintrag löschen' }).count()) < 60) fail('sleep list does not expand');
await page.goto(`${BASE}/body`);
await page.getByRole('button', { name: /weitere anzeigen/ }).waitFor();
log('Schlaf mit Verlauf; lange Listen sind eingeklappt');

/* ---------- all pages ---------- */
for (const r of [
  '/',
  '/workout',
  '/plans',
  '/exercises',
  '/history',
  `/history/${ws[0].id}`,
  '/stats',
  '/records',
  '/settings',
  '/health/sources',
  '/activity',
  '/pet',
  '/profile',
  '/coach',
  '/sleep',
  '/habits',
  '/track',
  '/progress',
  '/body',
  '/nutrition',
  '/nutrition/foods',
  '/nutrition/profile',
  '/nutrition/stats',
  '/recap',
  '/share',
]) {
  await page.goto(BASE + r);
  await page.waitForTimeout(500);
  const p = await page.evaluate(() => ({
    over: document.documentElement.scrollWidth - innerWidth,
    weird: document.body.innerText.match(/undefined|NaN|\[object|Infinity|\b60 Min\b(?= ·)|[^\d]-0 %/g),
    empty: document.body.innerText.trim().length < 20,
  }));
  if (p.over > 0 || p.weird || p.empty) fail(`${r}: ${JSON.stringify(p)}`);
}
if (errors.length) fail('console errors: ' + errors.join(' | '));
log('25 Seiten mit vollen Daten: keine Fehler, kein Überlauf, keine kaputten Werte');
await b.close();
