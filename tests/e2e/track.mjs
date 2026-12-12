// E2E for note 3: GPS route recording (simulated movement), automatic detection, saving, route view,
// the explained week strip on the home page and the safe-area variables.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const BASE = process.argv[2] ?? 'http://localhost:4173';
const SHOTS = process.argv[3] ?? null;
const log = (...a) => console.log('✓', ...a);
const fail = (m) => { throw new Error(m); };
const errors = [];
const b = await pw.chromium.launch();
const START = { latitude: 47.3769, longitude: 8.5417, accuracy: 5 };
const ctx = await b.newContext({ ...pw.devices['iPhone 13'], permissions: ['geolocation'], geolocation: START });
const page = await ctx.newPage();
page.setDefaultTimeout(8000);
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && !/openfoodfacts|ERR_|Failed to load resource/.test(m.text()) && errors.push(m.text()));
const shot = (n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true });
const next = () => page.getByRole('button', { name: /^Weiter( |$)/ }).click();
const nav = async (path) => {
  await page.evaluate((p) => { history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate')); }, path);
  await page.waitForTimeout(300);
};

await page.goto(BASE);
await page.getByRole('button', { name: "Los geht's" }).click();
await page.getByRole('radio', { name: 'Männlich' }).click();
await page.getByLabel('Alter').fill('28');
await page.getByLabel('Größe').fill('182');
await next();
await page.getByLabel('Aktuelles Körpergewicht').fill('80');
for (let i = 0; i < 4; i++) await next();
await page.getByRole('button', { name: 'Training starten' }).click();
await page.getByRole('button', { name: 'Tour beenden' }).click();
await page.getByTestId('app-tour').waitFor({ state: 'detached' });

// week strip is explained now
const strip = page.getByTestId('week-strip');
await strip.getByText('Deine Woche').waitFor();
await strip.getByText('Heute').waitFor();
await strip.getByText('trainiert').waitFor();
if (!/von \d+ Workouts/.test(await page.getByTestId('week-count').innerText())) fail('week count missing');
const box = await strip.boundingBox();
if (box.x < 0 || box.x + box.width > 391) fail('week strip overflows');
log('Wochenstreifen mit Überschrift, Zähler, „Heute“ und Legende');
const safe = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--safe-top').trim());
if (!safe) fail('--safe-top missing');
log('Safe-Area-Variable gesetzt:', safe);
await shot('track-home');

// from the training page to the recorder
await nav('/workout');
await page.getByTestId('track-link').click();
await page.getByTestId('track-start').waitFor();
await page.getByRole('radio', { name: 'Automatisch' }).waitFor();
await shot('track-start');
await page.getByRole('button', { name: 'Aufzeichnung starten' }).click();
await page.getByTestId('track-live').waitFor();
log('Aufzeichnung gestartet');

// ride north at ~22 km/h: 3 m every 0.5 s for ~26 s
for (let i = 1; i <= 52; i++) {
  await ctx.setGeolocation({ ...START, latitude: START.latitude + (i * 3) / 111195 });
  await page.waitForTimeout(500);
}
await page.getByTestId('gps-status').getByText(/GPS aktiv/).waitFor();
const km = parseFloat((await page.getByTestId('track-km').innerText()).replace(',', '.'));
if (!(km > 0.1 && km < 0.2)) fail(`unexpected distance ${km}`);
log('Strecke live gemessen:', km, 'km');
if (!(await page.getByTestId('route-map').count())) fail('no route map');
await shot('track-live');

// pause → no new points
await page.getByRole('button', { name: 'Pause' }).click();
await page.getByText('Pausiert – es werden keine Punkte aufgezeichnet').waitFor();
await ctx.setGeolocation({ ...START, latitude: START.latitude + 0.01 });
await page.waitForTimeout(800);
const km2 = parseFloat((await page.getByTestId('track-km').innerText()).replace(',', '.'));
if (km2 !== km) fail('points recorded while paused');
await page.getByTestId('track-live').getByRole('button', { name: 'Weiter', exact: true }).click();
log('Pause hält die Aufzeichnung an');

// reload mid-recording: it survives
await page.reload();
await page.getByTestId('track-live').waitFor();
log('Aufzeichnung übersteht Neuladen');

await page.getByRole('button', { name: 'Beenden' }).click();
const guess = await page.getByTestId('track-guess').innerText();
if (!/Radfahren/.test(guess)) fail(`expected bike, got: ${guess}`);
log('Automatisch erkannt:', guess);
await shot('track-summary');
await page.getByRole('button', { name: 'Speichern', exact: true }).click();
await page.waitForURL(/\/activity/);
await page.getByText(/Radfahren · 0,\d km/).first().waitFor();
await shot('track-activity');
log('Als Radfahren unter Aktivität gespeichert');

// open the route from the cardio list
await page.getByRole('button', { name: 'Radfahren: Route ansehen' }).click();
const sheet = page.getByTestId('route-sheet');
await sheet.waitFor();
await sheet.getByTestId('route-map').waitFor();
await sheet.getByText(/nur auf deinem Gerät/).waitFor();
await shot('track-route');
log('Route ansehen funktioniert');
await page.keyboard.press('Escape');

await nav('/track');
await page.getByTestId('route-list').waitFor();
log('„Deine Routen“ auf der Strecken-Seite');

if (errors.length) fail('console errors:\n' + errors.join('\n'));
await b.close();
console.log('TRACK E2E PASSED');
