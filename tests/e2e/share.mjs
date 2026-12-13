// E2E: story images of the week (/share): empty state, designs, chips, saving, clean mode.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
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


/* ---------- empty week ---------- */
await page.getByTestId('share-link').click();
await page.waitForURL(/\/share$/);
await page.getByTestId('share-empty').waitFor();
log('Leere Woche: Hinweis statt Bilder');
await page.getByRole('button', { name: 'Schließen' }).click();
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
  for (const [k, e, w] of [[2, ex[3], 140], [3, ex[7], 62.5]]) tx.objectStore('records').put({ id: `r${k}`, exerciseId: e.id, type: 'weight', value: w, weight: w, reps: 5, prevValue: w - 5, prevWeight: w - 5, prevReps: 5, workoutId: 'w2', setId: 's20', achievedAt: day(3).getTime() });
  tx.objectStore('records').put({ id: 'r1', exerciseId: squat.id, type: 'weight', value: 105, weight: 105, reps: 8, prevValue: 100, prevWeight: 100, prevReps: 8, workoutId: 'w3', setId: 's30', achievedAt: day(1).getTime() });
  tx.objectStore('cardio').put({ id: 'c1', date: key(day(2)), kind: 'run', minutes: 32, km: 6.1, kcal: null, note: '', createdAt: 0 });
  for (let n = 0; n < 7; n++) tx.objectStore('healthMetrics').put({ id: `manual:steps:${key(day(n))}`, source: 'manual', metric: 'steps', date: key(day(n)), value: 9000 + n * 500, kind: 'total', importedAt: 0 });
  await new Promise((res) => { tx.oncomplete = res; });
});
await page.reload();


await page.getByTestId('share-link').click();
await page.waitForURL(/\/share$/);
const strip = page.getByTestId('share-strip');
await strip.waitFor();
await page.waitForTimeout(800); // fonts + Kettli image
const ids = await strip.locator('[data-card]').evaluateAll((els) => els.map((e) => e.dataset.card));
const want = ['week', 'volume', 'stats', 'records', 'steps', 'kettli'];
if (ids.join() !== want.join()) fail('cards: ' + ids.join());
log('Motive:', ids.join(', '));
// every canvas is drawn (not blank), and dump it for a look
for (const id of ids) {
  const url = await page.locator(`[data-card="${id}"] canvas`).evaluate((c) => c.toDataURL('image/png'));
  const ink = await page.locator(`[data-card="${id}"] canvas`).evaluate((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const seen = new Set();
    for (let i = 0; i < d.length; i += 4 * 997) seen.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`);
    return seen.size;
  });
  if (ink < 6) fail(`card ${id} looks blank (${ink} colours)`);
  if (SHOTS) writeFileSync(`${SHOTS}/card-${id}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
log('Alle Motive gezeichnet');
await shot('share-page');
// chip selects and scrolls to the design
await page.getByRole('tab', { name: 'Rekorde' }).click();
await page.waitForTimeout(700);
if ((await page.getByRole('tab', { name: 'Rekorde' }).getAttribute('aria-selected')) !== 'true') fail('chip not selected');
if ((await page.locator('[data-card="records"]').getAttribute('aria-pressed')) !== 'true') fail('card not active');
log('Chip wählt das Motiv');
// saving downloads a PNG
const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Speichern/ }).click()]);
if (!/^heben-records-\d{4}-\d{2}-\d{2}\.png$/.test(dl.suggestedFilename())) fail('file name ' + dl.suggestedFilename());
log('Speichern lädt', dl.suggestedFilename());
await page.keyboard.press('Escape').catch(() => {});
await page.getByRole('button', { name: 'Schließen' }).click();
await page.waitForURL(BASE + '/');

/* ---------- from the recap outro ---------- */
await page.goto(BASE + '/recap?p=week');
const recap = page.getByTestId('recap');
await recap.waitFor();
for (let i = 0; i < 12 && (await recap.getAttribute('data-slide')) !== 'outro'; i++) {
  await page.mouse.click(330, 450);
  await page.waitForTimeout(200);
}
await page.getByTestId('recap-share').click();
await page.waitForURL(/\/share$/);
await strip.waitFor();
log('Rückblick-Ende führt zu den Story-Bildern');

/* ---------- clean mode: no Kettli design ---------- */
await page.evaluate(async () => {
  const req = indexedDB.open('forge');
  const idb = await new Promise((res) => { req.onsuccess = () => res(req.result); });
  const st = idb.transaction('settings', 'readwrite').objectStore('settings');
  const s = await new Promise((res) => { const r = st.get('settings'); r.onsuccess = () => res(r.result); });
  if (s) st.put({ ...s, cleanMode: true });
});
await page.reload();
await strip.waitFor();
await page.waitForTimeout(500);
if (await page.locator('[data-card="kettli"]').count()) fail('kettli card in clean mode');
if (SHOTS) {
  const url = await page.locator('[data-card="week"] canvas').evaluate((c) => c.toDataURL('image/png'));
  writeFileSync(`${SHOTS}/card-week-clean.png`, Buffer.from(url.split(',')[1], 'base64'));
}
log('Clean-Modus: kein Kettli-Motiv, schlichte Farben');

if (errors.length) fail('console errors: ' + errors.join(' | '));
await b.close();
console.log('SHARE E2E PASSED');
