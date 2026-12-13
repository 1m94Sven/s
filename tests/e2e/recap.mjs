// E2E: sliding page change in the bottom bar, the story recap ("Rückblick") and the clean mode.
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
const ctx = await b.newContext({ ...pw.devices['iPhone 13'] });
const page = await ctx.newPage();
page.setDefaultTimeout(8000);
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && !/openfoodfacts|ERR_|Failed to load resource/.test(m.text()) && errors.push(m.text()));
const shot = (n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png` });
const next = () => page.getByRole('button', { name: /^Weiter( |$)/ }).click();
const bar = page.getByRole('navigation', { name: 'Hauptnavigation' }).last();

await page.goto(BASE);
await page.getByRole('button', { name: "Los geht's" }).click();
await page.getByRole('radio', { name: 'Männlich' }).click();
await page.getByLabel('Alter').fill('28');
await page.getByLabel('Größe').fill('182');
await next();
await page.getByLabel('Aktuelles Körpergewicht').fill('80');
for (let i = 0; i < 3; i++) await next();
// the style choice is offered in the onboarding
await page.getByRole('radio', { name: 'Clean' }).waitFor();
await page.getByRole('radio', { name: 'Verspielt' }).waitFor();
log('Onboarding bietet „Verspielt“ / „Clean“ an');
await next();
await page.getByRole('button', { name: 'Training starten' }).click();
await page.getByRole('button', { name: 'Tour beenden' }).click();
await page.getByTestId('app-tour').waitFor({ state: 'detached' });

/* ---------- slide effect ---------- */
const glider = page.getByTestId('tab-glider');
const gx = async () => (await glider.boundingBox()).x;
const x0 = await gx();
await bar.getByRole('link', { name: 'Ernährung' }).click();
await page.waitForURL(/\/nutrition$/);
await page.locator('[data-slide="1"]').waitFor(); // page wrapper of the new tab
await page.waitForTimeout(500);
const x1 = await gx();
if (!(x1 > x0 + 100)) fail(`glider did not move right (${x0} → ${x1})`);
await bar.getByRole('link', { name: 'Training' }).click();
await page.waitForURL(/\/workout$/);
await page.locator('[data-slide="-1"]').waitFor();
await page.waitForTimeout(500);
if (!((await gx()) < x1)) fail('glider did not move left');
log('Tabwechsel gleitet in die richtige Richtung, Markierung wandert mit');
await bar.getByRole('link', { name: 'Heute' }).click();
await page.waitForURL(BASE + '/');

/* ---------- seed a week of data straight into IndexedDB ---------- */
await page.evaluate(async () => {
  const req = indexedDB.open('forge');
  const idb = await new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(17, 0, 0, 0); return d; };
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ex = await new Promise((res) => { const r = idb.transaction('exercises').objectStore('exercises').getAll(); r.onsuccess = () => res(r.result); });
  const squat = ex.find((e) => /Kniebeuge/.test(e.nameDe)) ?? ex[0];
  const tx = idb.transaction(['workouts', 'sets', 'cardio', 'healthMetrics', 'records'], 'readwrite');
  for (const [i, n] of [[1, 1], [2, 3], [3, 5]]) {
    const t = day(n).getTime();
    tx.objectStore('workouts').put({ id: `w${i}`, name: 'Ganzkörper', planId: null, status: 'completed', startedAt: t, endedAt: t + 3600e3, pausedAt: null, pausedMs: 0, note: '', durationSec: 3300, totalVolume: 5200, totalSets: 4, totalReps: 32, prCount: 0, createdAt: t, updatedAt: t });
    for (let s = 0; s < 4; s++) tx.objectStore('sets').put({ id: `s${i}${s}`, workoutId: `w${i}`, workoutExerciseId: `we${i}`, exerciseId: squat.id, order: s, kind: 'normal', weight: 90 + i * 5, reps: 8, holdSec: null, completed: 1, completedAt: t, timerStartedAt: null, timerPausedMs: 0, durationSec: null, createdAt: t, updatedAt: t });
  }
  tx.objectStore('records').put({ id: 'r1', exerciseId: squat.id, type: 'weight', value: 105, weight: 105, reps: 8, prevValue: 100, prevWeight: 100, prevReps: 8, workoutId: 'w3', setId: 's30', achievedAt: day(1).getTime() });
  tx.objectStore('cardio').put({ id: 'c1', date: key(day(2)), kind: 'run', minutes: 32, km: 6.1, kcal: null, note: '', createdAt: 0 });
  for (let n = 0; n < 7; n++) tx.objectStore('healthMetrics').put({ id: `manual:steps:${key(day(n))}`, source: 'manual', metric: 'steps', date: key(day(n)), value: 9000 + n * 500, kind: 'total', importedAt: 0 });
  await new Promise((res) => { tx.oncomplete = res; });
});
await page.reload();

/* ---------- story recap ---------- */
await page.getByTestId('recap-link').click();
await page.waitForURL(/\/recap\?p=week/);
const recap = page.getByTestId('recap');
await recap.waitFor();
const kinds = [];
for (let i = 0; i < 12; i++) {
  const k = await recap.getAttribute('data-slide');
  kinds.push(k);
  if (k === 'volume') {
    await recap.getByText(/so viel wie/).waitFor();
    await shot('recap-volume');
  }
  if (k === 'outro') break;
  await page.mouse.click(330, 450); // right side → next
  await page.waitForTimeout(250);
}
const want = ['intro', 'training', 'volume', 'top', 'records', 'steps', 'cardio', 'outro'];
if (kinds.join() !== want.join()) fail(`slides: ${kinds.join()}`);
await recap.getByText('Auf einen Blick').waitFor();
await recap.getByText('Aktive Tage').waitFor();
log('Story zeigt', kinds.length, 'Seiten:', kinds.join(' → '));
await shot('recap-outro');
// left side → back
await page.mouse.click(40, 450);
await page.waitForTimeout(250);
if ((await recap.getAttribute('data-slide')) !== 'cardio') fail('tap left did not go back');
log('Tippen links blättert zurück');
// auto-advance on its own
await page.waitForTimeout(6600);
if ((await recap.getAttribute('data-slide')) !== 'outro') fail('no auto-advance');
log('Story blättert von selbst weiter');
// 30 days
await recap.getByRole('tab', { name: '30 Tage' }).click();
await page.waitForURL(/p=month/);
await page.locator('[data-testid="recap"][data-slide="intro"]').waitFor(); // restarts at the first slide
await recap.getByText('Deine letzten 30 Tage').waitFor();
log('Zeitraum 30 Tage umschaltbar');
await page.keyboard.press('Escape');
await page.waitForURL(BASE + '/');
await page.getByTestId('week-strip').waitFor();
log('Escape schließt den Rückblick');

/* ---------- clean mode ---------- */
if (!(await bar.getByRole('link', { name: 'Kettli' }).isVisible())) fail('Kettli tab expected before clean mode');
await page.getByTestId('daily-line').waitFor();
await bar.getByRole('button', { name: 'Weitere Bereiche' }).click();
await page.getByRole('button', { name: 'Einstellungen' }).click();
await page.waitForURL(/\/settings$/);
await page.getByRole('switch', { name: 'Clean-Modus' }).click();
await page.waitForFunction(() => document.documentElement.classList.contains('clean'));
if (await bar.getByRole('link', { name: 'Kettli' }).count()) fail('Kettli tab still shown');
await bar.getByRole('link', { name: 'Statistik' }).waitFor();
log('Clean-Modus: Statistik statt Kettli in der Leiste');
await bar.getByRole('link', { name: 'Heute' }).click();
await page.getByTestId('week-strip').waitFor();
if (await page.getByTestId('daily-line').count()) fail('quote still shown');
if (await page.getByText('Kettli', { exact: false }).count()) fail('Kettli still on the home screen');
const chip = await page.evaluate(() => {
  const el = document.querySelector('[data-tour="nav-/nutrition"] .nav-ink');
  return el ? getComputedStyle(el).color : '';
});
const fg = await page.evaluate(() => `rgb(${getComputedStyle(document.documentElement).getPropertyValue('--fg').trim().split(/\s+/).join(', ')})`);
if (chip !== fg) fail(`nav colour not neutral: ${chip} vs ${fg}`);
log('Clean-Modus: kein Spruch, kein Kettli, neutrale Farben');
await shot('clean-home');
await page.evaluate(() => { history.pushState({}, '', '/pet'); dispatchEvent(new PopStateEvent('popstate')); });
await page.waitForURL(BASE + '/');
log('/pet führt im Clean-Modus zur Startseite');
// recap is sober in clean mode
await page.getByTestId('recap-link').click();
await recap.waitFor();
const bg = await recap.evaluate((el) => getComputedStyle(el).backgroundImage + '|' + getComputedStyle(el).backgroundColor);
if (bg.includes('gradient')) fail('recap still colourful in clean mode: ' + bg);
log('Rückblick im Clean-Modus schlicht:', bg.split('|')[1]);
await shot('clean-recap');
await page.keyboard.press('Escape');
// stays clean after reload (applied before first paint)
await page.reload();
if (!(await page.evaluate(() => document.documentElement.classList.contains('clean')))) fail('clean class lost on reload');
log('Clean-Modus bleibt nach Neuladen');

if (errors.length) fail('console errors: ' + errors.join(' | '));
await b.close();
console.log('RECAP E2E PASSED');
