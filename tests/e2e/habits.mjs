// E2E: habits (Gewohnheiten): templates, own habit, ticking, auto habits, streaks, home widget, edit/delete.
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


const habitsPage = page.getByTestId('habits-page');
const row = (name) => page.locator(`[data-testid="habit-row"][data-habit="${name}"]`);
const tallyText = () => page.getByTestId('habits-tally').innerText();

/* ---------- home widget + menu ---------- */
const widget = page.getByTestId('habits-widget');
await widget.waitFor();
log('Startseite zeigt das Gewohnheiten-Widget');
await bar.getByRole('button', { name: 'Weitere Bereiche' }).click();
await page.getByRole('button', { name: 'Gewohnheiten' }).click();
await page.waitForURL(/\/habits$/);
await habitsPage.getByText('Kleine Routinen, große Wirkung').waitFor();
await shot('habits-empty');
log('Menü „Mehr“ → Gewohnheiten, leere Seite erklärt das Feature');

/* ---------- templates ---------- */
await page.getByRole('button', { name: 'Erste Gewohnheit wählen' }).click();
await page.getByTestId('habit-templates').waitFor();
await shot('habits-templates');
await page.getByTestId('habit-templates').getByRole('button', { name: /Dehnen/ }).click();
await row('Dehnen').waitFor();
await page.getByRole('button', { name: 'Neu' }).click();
await page.getByTestId('habit-templates').getByRole('button', { name: /Genug Wasser trinken/ }).click();
await row('Genug Wasser trinken').waitFor();
// added templates are no longer offered
await page.getByRole('button', { name: 'Neu' }).click();
if (await page.getByTestId('habit-templates').getByRole('button', { name: /Dehnen/ }).count()) fail('template offered twice');
log('Vorlagen hinzufügen, bereits Vorhandenes wird nicht mehr angeboten');

/* ---------- own habit with a target ---------- */
await page.getByRole('button', { name: 'Eigene Gewohnheit' }).click();
const form = page.getByTestId('habit-form');
await form.getByLabel('Name').fill('Obst essen');
await form.getByRole('button', { name: 'Mehr' }).click();
await form.getByRole('button', { name: 'Mehr' }).click();
if ((await page.getByTestId('habit-target').innerText()).trim() !== '3×') fail('target stepper');
await form.getByRole('button', { name: 'Symbol Apfel' }).click();
await page.getByRole('button', { name: 'Hinzufügen' }).click();
await row('Obst essen').waitFor();
if (!/0 von 3/.test(await tallyText())) fail('tally: ' + (await tallyText()));
log('Eigene Gewohnheit mit Tagesziel 3× angelegt, Zähler 0 von 3');

/* ---------- ticking ---------- */
await row('Dehnen').getByTestId('habit-check').click();
await page.waitForFunction(() => document.querySelector('[data-habit="Dehnen"] [data-testid="habit-check"]')?.getAttribute('aria-pressed') === 'true');
for (let i = 0; i < 3; i++) await row('Obst essen').getByTestId('habit-check').click();
await page.waitForFunction(() => document.querySelector('[data-habit="Obst essen"] [data-testid="habit-check"]')?.getAttribute('aria-pressed') === 'true');
if (!/2 von 3/.test(await tallyText())) fail('tally after ticks: ' + (await tallyText()));
log('Abhaken: einfacher Haken und 3 Tipps für 3×');
// auto habits can't be ticked by hand
await row('Genug Wasser trinken').getByTestId('habit-check').click();
await page.getByText(/Hakt sich ab, sobald dein Wasserziel erreicht ist/).waitFor();
if ((await row('Genug Wasser trinken').getByTestId('habit-check').getAttribute('aria-pressed')) === 'true') fail('auto habit ticked by hand');
log('Automatische Gewohnheit lässt sich nicht von Hand abhaken (Hinweis)');

/* ---------- auto habit + streak from stored data ---------- */
await page.evaluate(async () => {
  const req = indexedDB.open('forge');
  const idb = await new Promise((res) => { req.onsuccess = () => res(req.result); });
  const key = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const hs = await new Promise((res) => { const r = idb.transaction('habits').objectStore('habits').getAll(); r.onsuccess = () => res(r.result); });
  const dehnen = hs.find((h) => h.name === 'Dehnen');
  const tx = idb.transaction(['habits', 'habitLogs', 'water'], 'readwrite');
  tx.objectStore('habits').put({ ...dehnen, createdAt: Date.now() - 10 * 864e5 });
  for (const n of [1, 2, 3, 4]) tx.objectStore('habitLogs').put({ id: `${dehnen.id}:${key(n)}`, habitId: dehnen.id, date: key(n), count: 1, updatedAt: 0 });
  tx.objectStore('water').put({ date: key(0), ml: 4000, updatedAt: Date.now() });
  await new Promise((res) => { tx.oncomplete = res; });
});
await page.reload();
await habitsPage.waitFor();
await page.waitForFunction(() => document.querySelector('[data-habit="Genug Wasser trinken"] [data-testid="habit-check"]')?.getAttribute('aria-pressed') === 'true');
if (!/3 von 3/.test(await tallyText()) || !/Alles erledigt/.test(await tallyText())) fail('tally all: ' + (await tallyText()));
await row('Dehnen').getByTitle('5 Tage in Folge').waitFor();
log('Wasserziel erreicht → automatisch abgehakt; Serie „5 Tage in Folge“');
await shot('habits-done');

/* ---------- edit / delete ---------- */
await row('Obst essen').getByRole('button', { name: 'Obst essen bearbeiten' }).click();
await form.getByLabel('Name').fill('Obst & Gemüse');
await form.getByRole('button', { name: 'Sa', exact: true }).click(); // drop Saturday
await page.getByRole('button', { name: 'Speichern' }).click();
await row('Obst & Gemüse').waitFor();
log('Bearbeiten: Name und Wochentage geändert');
await row('Obst & Gemüse').getByRole('button', { name: 'Obst & Gemüse bearbeiten' }).click();
await page.getByRole('button', { name: 'Löschen' }).first().click();
await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).last().click().catch(() => {});
await row('Obst & Gemüse').waitFor({ state: 'detached' });
log('Löschen mit Rückfrage');

/* ---------- home widget ticks ---------- */
await bar.getByRole('link', { name: 'Heute' }).click();
await page.waitForURL(BASE + '/');
await widget.waitFor();
const wDehnen = widget.getByRole('button', { name: /^Dehnen/ });
if ((await wDehnen.getAttribute('aria-pressed')) !== 'true') fail('widget state');
await wDehnen.click(); // un-tick
await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="habits-widget"] [data-testid="habit-check"]')].some((b) => b.getAttribute('aria-label') === 'Dehnen' && b.getAttribute('aria-pressed') === 'false'));
await widget.getByText('1/2').waitFor();
await shot('habits-widget');
log('Startseiten-Widget zeigt 1/2 und hakt direkt ab/auf');

if (errors.length) fail('console errors: ' + errors.join(' | '));
await b.close();
console.log('HABITS E2E PASSED');
