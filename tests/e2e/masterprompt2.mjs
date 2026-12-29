// E2E: Satzarten, Satznotizen, Supersätze, Tastatur, Drehrad, Ringe, Trainingstage, Medikamente.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const BASE = process.argv[2] ?? 'http://localhost:4173';
const SHOTS = process.argv[3] ?? null;
const log = (...a) => console.log('✓', ...a);
const fail = (m) => { throw new Error(m); };
const eq = (a, b, m) => JSON.stringify(a) === JSON.stringify(b) || fail(`${m}: ${JSON.stringify(a)} statt ${JSON.stringify(b)}`);
const errors = [];
const b = await pw.chromium.launch();
const ctx = await b.newContext({ ...pw.devices['iPhone 13'], locale: 'de-DE', timezoneId: 'Europe/Berlin' });
const page = await ctx.newPage();
page.setDefaultTimeout(8000);
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && !/openfoodfacts|ERR_|Failed to load resource/.test(m.text()) && errors.push(m.text()));
const shot = (n, fullPage = false) => SHOTS && page.waitForTimeout(500).then(() => page.screenshot({ path: `${SHOTS}/${n}.png`, scale: 'css', fullPage }));
const next = () => page.getByRole('button', { name: /^Weiter( |$)/ }).click();
/** read or change the database */
const idb = (fn, arg) =>
  page.evaluate(
    async ([src, a]) => {
      const d = await new Promise((r) => { const q = indexedDB.open('forge'); q.onsuccess = () => r(q.result); });
      const all = (s) => new Promise((r) => { const q = d.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result); });
      const put = (s, rows) => new Promise((r) => { const t = d.transaction(s, 'readwrite'); rows.forEach((x) => t.objectStore(s).put(x)); t.oncomplete = r; });
      const out = await new Function('all', 'put', 'a', `return (${src})(all, put, a)`)(all, put, a);
      d.close();
      return out;
    },
    [fn.toString(), arg],
  );

/* ---------- wheel in the onboarding ---------- */
await page.goto(BASE);
await page.getByRole('button', { name: "Los geht's" }).click();
await page.getByRole('radio', { name: 'Männlich' }).click();
await page.getByLabel('Alter').fill('28');
const height = page.getByLabel('Größe', { exact: true });
eq(await height.inputValue(), '', 'Größe ist anfangs leer');
const wheel = page.getByTestId('measure-wheel').filter({ has: page.getByText('cm', { exact: true }) });
const drum = wheel.locator('[data-drum]').first();
await drum.scrollIntoViewIfNeeded();
await drum.hover();
await page.mouse.wheel(0, 38 * 7);
await page.waitForTimeout(900);
const h = await height.inputValue();
const pos = await drum.evaluate((e) => e.scrollTop / 38 + 120); // exactly on a row
eq(String(pos), h, 'Rad und Zahl stimmen überein');
await height.fill('182');
await page.waitForTimeout(200);
eq(await drum.evaluate((e) => e.scrollTop / 38 + 120), 182, 'Rad folgt der Eingabe');
await height.press('ArrowUp');
eq(await height.inputValue(), '183', 'Pfeiltaste');
await shot('m2-rad-groesse');
if (+h <= 175) fail('Rad ließ sich nicht drehen');
log(`Drehrad: gedreht auf ${h} cm, getippt und mit Pfeiltaste geändert – Rad folgt`);
const kg = page.getByLabel('Aktuelles Körpergewicht', { exact: true });
await kg.fill('80,4');
await page.waitForFunction(() => { const [a, z] = document.querySelectorAll('[data-drum]'); return Math.round(a.scrollTop / 38) + 30 === 80 && Math.round(z.scrollTop / 38) === 4; });
await shot('m2-rad-gewicht');
log('Gewicht mit zwei Rädern (80 , 4)');

/* ---------- Enter closes the keyboard and keeps the text ---------- */
await kg.focus();
await page.keyboard.press('Enter');
await page.waitForFunction(() => document.activeElement?.tagName !== 'INPUT');
eq(await kg.inputValue(), '80,4', 'Text nach Enter');
await kg.focus();
const vp = page.viewportSize();
await page.setViewportSize({ width: vp.width, height: vp.height - 290 });
const tick = page.getByTestId('keyboard-done');
await tick.waitFor();
await page.waitForTimeout(150);
const box = await tick.boundingBox();
if (box.y + box.height > vp.height - 290 || box.y < vp.height - 290 - 80) fail('Haken sitzt nicht über der Tastatur');
await shot('m2-haken');
await tick.click();
await tick.waitFor({ state: 'detached' });
eq(await kg.inputValue(), '80,4', 'Text nach Haken');
await page.setViewportSize(vp);
log('Enter und ✓ schließen die Tastatur, Eingabe bleibt');
for (let i = 0; i < 4; i++) await next();
await page.getByRole('button', { name: 'Training starten' }).click();
await page.getByRole('button', { name: 'Tour beenden' }).click();
await page.getByTestId('app-tour').waitFor({ state: 'detached' });

/* ---------- rings: honest at the start ---------- */
const card = page.getByTestId('day-card');
await card.waitFor();
eq(await card.getByTestId('day-scene').getAttribute('data-score'), '0', 'leerer Tag');
await card.locator('[data-goal=kcal]').getByText('–').waitFor();
log('Berge: ohne Daten 0 % und „–“ statt erfundener Kalorien');

/* ---------- workout: kinds, notes, superset ---------- */
const startPush = async () => {
  await page.goto(BASE + '/workout');
  await page.getByRole('button', { name: /Push Day/ }).first().click();
  await page.locator('article[id^=we-], section[id^=we-], [id^=we-]').first().waitFor();
};
await startPush();
const cards = page.locator('[id^=we-]');
const first = cards.nth(0), second = cards.nth(1);
const rows = (c) => c.getByTestId('set-row');
await first.getByRole('button', { name: 'Satz 2 – Optionen' }).click();
const sheet = page.getByTestId('set-sheet');
await sheet.getByRole('radio', { name: 'Dropsatz' }).click();
await sheet.getByRole('radio', { name: 'Dropsatz', checked: true }).waitFor();
const note = sheet.getByLabel('Notiz zum Satz');
await note.fill('Ellbogen enger');
await note.press('Enter');
await page.waitForFunction(() => document.activeElement?.tagName !== 'TEXTAREA');
eq(await note.inputValue(), 'Ellbogen enger', 'Notiz nach Enter');
await sheet.getByRole('button', { name: 'Technik unsauber' }).click();
await shot('m2-satz');
await page.getByRole('button', { name: 'Schließen' }).last().click();
await rows(first).nth(1).getByText('Ellbogen enger · Technik unsauber').waitFor();
eq(await rows(first).nth(1).getAttribute('data-kind'), 'drop', 'Satzart');
log('Satzart Dropsatz und Satznotiz gesetzt, Enter schließt die Tastatur auch im Notizfeld');

const complete = async (c, i, w, r) => {
  const row = rows(c).nth(i);
  const f = row.locator('input');
  await f.nth(0).fill(w);
  await f.nth(1).fill(r);
  await row.locator('button').filter({ has: page.locator('svg.lucide-check') }).first().click();
};
const rest = () => idb(async (all) => (await all('timers')).find((t) => t.id === 'rest')?.status ?? 'idle');
await complete(first, 0, '80', '8');
await page.waitForTimeout(400);
if ((await rest()) === 'running') fail('Vor dem Dropsatz darf keine Pause laufen');
await complete(first, 1, '60', '10');
await page.waitForTimeout(400);
if ((await rest()) !== 'running') fail('Nach dem Dropsatz muss die Pause laufen');
log('Vor dem Dropsatz keine Pause, danach schon');

await second.getByRole('button', { name: 'Übungsoptionen' }).click();
await page.getByRole('button', { name: 'Supersatz anlegen' }).click();
await page.getByRole('group', { name: 'Übungen für den Supersatz' }).getByRole('checkbox').nth(1).click();
await shot('m2-supersatz-wahl');
await page.getByRole('button', { name: 'Verbinden' }).click();
const frame = page.getByTestId('superset');
await frame.waitFor();
eq(await frame.locator('[id^=we-]').count(), 2, 'Übungen im Supersatz');
await frame.getByText('A1', { exact: true }).first().waitFor();
await shot('m2-supersatz', true);
await page.waitForTimeout(600);
const [sa, sb] = [frame.locator('[id^=we-]').nth(0), frame.locator('[id^=we-]').nth(1)];
await complete(sa, 0, '30', '10');
await page.waitForTimeout(900);
const y = (await sb.boundingBox()).y;
if (y < -10 || y > 420) fail(`Partnerübung nicht im Blick (y=${Math.round(y)})`);
log('Supersatz A1/A2: nach dem Satz springt die App zur Partnerübung');

await page.getByRole('button', { name: /Beenden/ }).first().click();
await page.getByRole('button', { name: /beenden|speichern|abschließen/i }).last().click();
await page.waitForURL(/history|workout/);
await page.waitForTimeout(700);
const wid = await idb(async (all) => (await all('workouts')).find((w) => w.status === 'completed')?.id);
if (!wid) fail('Workout nicht gespeichert');
await page.goto(`${BASE}/history/${wid}`);
await page.getByText('Ellbogen enger · Technik unsauber').waitFor();
await shot('m2-detail', true);
log('Verlauf zeigt Satzart und Notiz');

await startPush();
await rows(cards.nth(0)).nth(1).getByText('Letztes Mal:').waitFor();
await rows(cards.nth(0)).nth(1).getByText('Ellbogen enger · Technik unsauber').waitFor();
eq(await rows(cards.nth(0)).nth(1).getAttribute('data-kind'), 'drop', 'Satzart beim nächsten Training');
await shot('m2-naechstes-training');
log('Nächstes Training: Satzart und „Letztes Mal: …“ sind wieder da');
await page.getByRole('button', { name: /Beenden/ }).first().waitFor();
await idb(async (all, put) => put('workouts', (await all('workouts')).filter((w) => w.status !== 'completed').map((w) => ({ ...w, status: 'completed', endedAt: Date.now(), totalSets: 0 }))));

/* ---------- plan editor ---------- */
await page.goto(BASE + '/plans');
await page.getByRole('link', { name: /Push Day/ }).first().click();
await page.getByRole('button', { name: /: Supersatz$/ }).first().click();
await page.getByRole('checkbox').first().click();
await page.getByRole('button', { name: 'Verbinden' }).click();
await page.getByText('A2', { exact: true }).waitFor();
await page.waitForTimeout(400);
await shot('m2-plan', true);
await page.getByRole('button', { name: /^Speichern/ }).first().click();
await page.waitForFunction(() => location.pathname === '/plans' || true);
await page.waitForTimeout(500);
if (!(await idb(async (all) => (await all('plans')).some((p) => p.exercises.filter((e) => e.superset).length === 2)))) fail('Supersatz nicht im Plan gespeichert');
log('Supersatz im Trainingsplan angelegt und gespeichert');

/* ---------- rings, day, calendar ---------- */
await idb(async (all, put) => {
  const n = new Date(), p = (x) => String(x).padStart(2, '0');
  const date = `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}`;
  await put('healthMetrics', [['steps', 9100], ['active_kcal', 620]].map(([metric, value]) => ({ id: `manual:${metric}:${date}`, source: 'manual', metric, date, value, kind: 'manual', importedAt: Date.now() })));
  await put('workouts', (await all('workouts')).filter((w) => w.totalSets > 0).map((w) => ({ ...w, durationSec: 50 * 60 })));
  await put('profile', (await all('profile')).map((x) => ({ ...x, stepGoal: 9000 })));
});
await page.goto(BASE);
await page.waitForFunction(() => document.querySelector('[data-testid=day-scene]')?.dataset.score === '100');
await page.getByText(/Gipfel erreicht – alle Ziele/).waitFor();
await shot('m2-ringe-voll');
await page.goto(BASE);
await card.waitFor();
await page.waitForTimeout(1700);
if (await page.getByText(/Gipfel erreicht – alle Ziele/).count()) fail('Feier kommt zweimal');
log('Alle Ziele erreicht: Feier genau einmal am Tag');
/* sun by day, moon by night */
const body = (h) => page.evaluate(async () => { document.dispatchEvent(new Event('visibilitychange')); await new Promise((r) => setTimeout(r, 200)); return document.querySelector('[data-testid=day-scene] [data-body]').dataset.body; });
for (const [h, want] of [[12, 'sun'], [23, 'moon'], [2, 'moon']]) {
  const t = new Date(); t.setHours(h, 0, 0, 0);
  await page.evaluate((ms) => { const R = (window.__D ??= Date); const off = ms - R.now(); window.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + off); } static now() { return R.now() + off; } }; }, +t);
  eq(await body(h), want, `Himmel um ${h} Uhr`);
}
await page.goto(BASE);
await card.waitFor();
log('Himmel: mittags Sonne, nachts Mond');
await card.click();
await page.getByTestId('day-page').waitFor();
await page.getByRole('button', { name: 'Ziele ändern' }).click();
await page.getByRole('button', { name: 'Training: mehr' }).click();
await page.getByRole('button', { name: 'Training: mehr' }).click();
await page.getByRole('button', { name: 'Speichern' }).click();
await page.locator('[data-goal=train]').getByText('/ 55 Min.').waitFor();
if (!(await page.getByRole('button', { name: 'Nächster Tag' }).isDisabled())) fail('Zukunft darf nicht wählbar sein');
await page.getByRole('button', { name: 'Vorheriger Tag' }).click();
await page.getByRole('heading', { name: 'Gestern' }).waitFor();
log('Tagesseite: Ziele ändern, durch die Tage blättern');
await page.getByRole('link', { name: 'Trainingstage' }).click();
await page.getByTestId('calendar-page').waitFor();
await page.goto(BASE + '/calendar');
await page.locator('[data-trained]').waitFor();
eq(await page.locator('[data-trained]').count(), 1, 'trainierte Tage');
await page.waitForFunction(() => /^1\s*\//.test(document.querySelector('[data-testid=month-trained]').innerText));
await page.getByRole('button', { name: 'Vorheriger Monat' }).click();
await page.waitForFunction(() => /^0\s*\//.test(document.querySelector('[data-testid=month-trained]').innerText));
log('Trainingstage-Kalender mit Stempel, Monatswechsel');

/* ---------- medication ---------- */
await page.goto(BASE + '/meds');
await page.getByRole('button', { name: 'Medikament hinzufügen' }).click();
const form = page.getByTestId('med-form');
await form.getByLabel('Name', { exact: true }).fill('Vitamin D');
await form.getByLabel('Dosis').fill('1 Tablette');
await form.getByLabel('Uhrzeit 1').fill('23:59');
await form.getByLabel('Vorrat').fill('10');
await page.getByRole('button', { name: 'Hinzufügen', exact: true }).click();
await page.getByTestId('med-next').getByText('Vitamin D').waitFor();
await page.getByTestId('med-next').getByText(/heute um 23:59 Uhr/).waitFor();
await shot('m2-medikament');
log('Medikament angelegt, Countdown bis zur nächsten Einnahme läuft');
// due since a minute ago
const time = await idb(async (all, put) => {
  const t = new Date(Date.now() - 60_000), p = (x) => String(x).padStart(2, '0');
  const time = `${p(t.getHours())}:${p(t.getMinutes())}`;
  await put('meds', (await all('meds')).map((m) => ({ ...m, times: [time], since: Date.now() - 86400000 * 3 })));
  return time;
});
await page.goto(BASE);
const banner = page.getByTestId('med-banner');
await banner.getByText('Vitamin D (1 Tablette)').waitFor();
await shot('m2-banner');
await banner.getByRole('button', { name: /In 10 Min/ }).click();
await banner.waitFor({ state: 'detached' });
await page.reload();
await page.getByTestId('meds-widget').getByText('Vitamin D').waitFor();
await page.waitForTimeout(600);
if (await banner.count()) fail('„Später“ gilt nach dem Neuladen nicht mehr');
await page.getByTestId('meds-widget').getByRole('button', { name: `Vitamin D um ${time} Uhr als genommen markieren` }).click();
await page.waitForTimeout(400);
eq(await idb(async (all) => [(await all('meds'))[0].stock, (await all('medLogs')).length]), [9, 1], 'Vorrat und Protokoll');
log('Fällig: Banner, Später, auf der Startseite abgehakt, Vorrat zählt herunter');
await page.goto(BASE + '/meds');
await page.getByRole('button', { name: /zurücknehmen/ }).first().click();
await page.waitForTimeout(400);
eq(await idb(async (all) => [(await all('meds'))[0].stock, (await all('medLogs')).length]), [10, 0], 'Zurücknehmen');
await shot('m2-meds', true);
log('Einnahme zurückgenommen, Vorrat wieder 10');

if (errors.length) fail('Konsole: ' + errors.join(' | '));
await b.close();
console.log('Alles gut.');
