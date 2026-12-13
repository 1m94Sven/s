// E2E for the second handwritten list: Kettli arms, free colours, challenge looks (10 km hike → mountain),
// the five improvements (no cut-off toggles, cardio log, water, backup info, empty pages) (the weekly boss was removed again).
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
const ctx = await b.newContext({ ...pw.devices['iPhone 13'], acceptDownloads: true });
const page = await ctx.newPage();
page.setDefaultTimeout(8000);
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && !/openfoodfacts|ERR_|Failed to load resource/.test(m.text()) && errors.push(m.text()));
const shot = (n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true });
const next = () => page.getByRole('button', { name: /^Weiter( |$)/ }).click();
const until = async (fn, msg, ms = 6000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return;
    await page.waitForTimeout(100);
  }
  fail(msg);
};
const nav = async (path) => {
  await page.evaluate((p) => { history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate')); }, path);
  await page.waitForTimeout(300);
};

// onboarding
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

// 1) toggles are not cut off any more
await nav('/settings');
for (const name of ['Dunkel', 'Hell', 'System', 'Deutsch', 'English']) {
  const r = page.getByRole('radio', { name, exact: true }).first();
  await r.waitFor();
  const cut = await r.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
  if (cut) fail(`toggle "${name}" is cut off`);
}
await page.getByTestId('last-backup').getByText(/noch keins/).waitFor();
const dl = page.waitForEvent('download');
await page.getByRole('button', { name: 'Backup (JSON)' }).click();
if (!/heben-backup-.*\.json/.test((await dl).suggestedFilename())) fail('backup file name');
await until(async () => !/noch keins/.test(await page.getByTestId('last-backup').innerText()), 'last backup date not shown');
log('settings toggles show full labels; last backup date is shown after saving a backup');

// 2) empty pages offer the next step
await nav('/history');
await page.getByRole('button', { name: 'Erstes Workout starten' }).click();
await page.getByText('Leeres Workout starten').waitFor();
log('empty history leads to the training tab');

// 3) cardio: log a 10.5 km hike from the training tab
await page.getByTestId('cardio-link').click();
await page.getByTestId('cardio-sheet').waitFor();
await page.getByTestId('cardio-manual-hint').getByText(/nicht für Kettlis Challenges/).waitFor();
await page.getByRole('radio', { name: /Wandern/ }).click();
await page.getByLabel('Dauer in Minuten').fill('150');
await page.getByLabel('Strecke in km').fill('10,5');
await page.getByText('≈ 1.200 kcal verbrannt').waitFor();
await page.getByRole('button', { name: 'Speichern' }).click();
await page.getByTestId('cardio-list').getByText('Wandern · 10,5 km').waitFor();
log('cardio session logged: Wandern 10,5 km, ≈ 1.200 kcal');

// 4) water
await nav('/nutrition');
const water = page.getByTestId('water-card');
await water.waitFor();
await water.getByRole('button', { name: 'Ein Glas Wasser (250 ml)' }).click();
await water.getByRole('button', { name: 'Ein Glas Wasser (250 ml)' }).click();
await until(async () => /0,5 \/ 2,8 l/.test(await page.getByTestId('water-amount').innerText()), 'water not counted (goal 35 ml × 80 kg = 2,8 l)');
await water.getByRole('button', { name: 'Ein Glas weniger' }).click();
await until(async () => /0,25 \/ 2,8 l/.test(await page.getByTestId('water-amount').innerText()), 'water not reduced');
log('water: glasses add up, goal 2,8 l from the body weight');

// 5) Kettli: free colours, arms, challenge unlock – no boss any more
await page.getByRole('link', { name: 'Kettli' }).first().click();
await page.getByRole('button', { name: "Los geht's" }).click();
await page.getByTestId('kettli').waitFor();
// the hike counts as today's workout (no plan) → claim
await page.getByRole('button', { name: 'Ein Workout absolvieren abholen' }).click();
let hike = page.getByTestId('challenge-hike10');
// …but a hike typed in by hand does not count for challenges – only GPS recordings do
await hike.getByRole('link', { name: 'Gipfelstürmer: Strecke aufzeichnen' }).waitFor();
if ((await hike.getByRole('button', { name: /holen/ }).count()) > 0) fail('a manually entered hike must not unlock a challenge');
log('manual 10,5 km hike → challenge stays open, link leads to the GPS recording');
await page.evaluate(async () => {
  const req = indexedDB.open('forge');
  const idb = await new Promise((res) => { req.onsuccess = () => res(req.result); });
  const d = new Date();
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const tx = idb.transaction('cardio', 'readwrite');
  // a car ride relabelled as a run (60 km/h) must not count either
  tx.objectStore('cardio').put({ id: 'gps-car', date: key, kind: 'run', minutes: 20, km: 20, kcal: null, note: '', createdAt: 0, gps: { ascentM: 0, avgKmh: 60, maxKmh: 90, guessed: 'bike', startLat: 47.5, startLon: 11.1 } });
  tx.objectStore('cardio').put({ id: 'gps-hike', date: key, kind: 'hike', minutes: 150, km: 10.5, kcal: null, note: '', createdAt: 0, gps: { ascentM: 300, avgKmh: 4.2, maxKmh: 6, guessed: 'hike', startLat: 47.5, startLon: 11.1 } });
  await new Promise((res) => { tx.oncomplete = res; });
});
await page.reload();
await page.getByTestId('kettli').waitFor();
hike = page.getByTestId('challenge-hike10');
await hike.getByRole('button', { name: 'Gipfelstürmer: Bronze holen' }).click();
await page.getByText(/Bergpanorama freigeschaltet/).waitFor();
if ((await page.getByTestId('challenge-run5').getByRole('button', { name: /holen/ }).count()) > 0) fail('run challenge unlocked without running');
log('GPS-recorded 10,5 km hike → challenge "Gipfelstürmer" unlocks the mountain background (+40 Gains)');

if (await page.getByTestId('boss-card').count()) fail('the weekly boss should be gone');
log('no weekly boss on the Kettli page');

await page.getByRole('radio', { name: 'Hintergründe' }).click();
await page.getByRole('button', { name: 'Bergpanorama (angelegt)' }).waitFor();
await page.getByRole('button', { name: /Laufbahn/ }).click();
await page.getByText('5 km am Stück laufen, per GPS aufgezeichnet – dann gehört der Look dir. Nicht käuflich.').waitFor();
await page.keyboard.press('Escape');
await page.getByRole('radio', { name: 'Farben' }).click();
for (const c of ['Minze', 'Flieder', 'Mitternacht']) await page.getByRole('button', { name: `${c} anlegen` }).waitFor();
await page.getByRole('button', { name: 'Flieder anlegen' }).click();
await page.getByRole('button', { name: 'Flieder (angelegt)' }).waitFor();
await page.getByRole('button', { name: /Gold/ }).getByText('Level 10').waitFor();
log('colours are free (Minze, Flieder, …), gold from level 10, challenge looks not for sale');

// Kettli has arms at level 1
const arms = await page.getByTestId('kettli').locator('circle[stroke-width="2.5"]').count();
if (arms < 2) fail('Kettli has no hands');
await page.getByTestId('kettli').scrollIntoViewIfNeeded();
await shot('k2-pet');
log('Kettli has arms from level 1');

// home: no boss line on the Kettli tile
await page.getByRole('link', { name: 'Heute' }).first().click();
await page.locator('[data-widget="pet"]').or(page.getByText('Tagesaufgaben').first()).first().waitFor();
if (await page.getByTestId('boss-line').count()) fail('boss line still on the home tile');
log('home: Kettli tile without the boss');

if (errors.length) fail(errors.join('\n'));
await b.close();
console.log('KETTLI2 E2E PASSED');
