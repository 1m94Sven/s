// E2E for the handwritten wish list: required weight, more complaints + detail mode, muscle map,
// progression advice, plan-based Kettli quests + "alles gegeben", invite gift, tidy home, motivation.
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
const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const today = await page.evaluate(() => (new Date().getDay() + 6) % 7);

// 1) onboarding: weight is required and highlighted
await page.goto(BASE);
await page.getByRole('button', { name: "Los geht's" }).click();
await page.getByRole('radio', { name: 'Männlich' }).click();
await page.getByLabel('Alter').fill('28');
await page.getByLabel('Größe').fill('182');
await next();
await page.getByText('Bitte trage dein Gewicht ein – es ist Pflicht.').waitFor();
await page.getByLabel('Aktuelles Körpergewicht').fill('84');
for (let i = 0; i < 4; i++) await next();
await page.getByRole('button', { name: 'Training starten' }).click();
await page.getByRole('button', { name: 'Tour beenden' }).click();
await page.getByTestId('app-tour').waitFor({ state: 'detached' });
if (await page.getByTestId('weight-missing').count()) fail('weight card shown although the weight is known');
log('onboarding requires the weight; no "weight missing" card afterwards');

// 2) coach with new complaints + detail mode
await page.getByRole('link', { name: 'Training', exact: true }).first().click();
await page.getByTestId('coach-card').getByText('Plan erstellen lassen').click();
await page.getByRole('radio', { name: /Muskelaufbau/ }).click();
await next();
await page.getByRole('radio', { name: /Fortgeschritten/ }).click();
await next();
await page.getByRole('radio', { name: '3×' }).click();
await page.getByRole('radio', { name: '60 Min.' }).click();
await next();
await page.getByRole('radio', { name: /Fitnessstudio/ }).click();
await next();
for (const j of ['Hüfte', 'Handgelenk', 'Ellbogen', 'Nacken', 'Sprunggelenk']) await page.getByRole('button', { name: j, exact: true }).waitFor();
await page.getByRole('button', { name: 'Handgelenk', exact: true }).click();
await next();
await page.getByRole('radio', { name: /Laufen/ }).click();
await next();
await page.getByRole('radio', { name: /3 · / }).click();
await next();
await page.getByRole('heading', { name: 'Deine Körperdaten' }).waitFor();
await page.getByRole('button', { name: /Noch genauer/ }).click();
await page.getByRole('heading', { name: 'An welchen Tagen trainierst du?' }).waitFor();
const chosen = [today, (today + 2) % 7, (today + 4) % 7].sort((x, y) => x - y);
for (const d of chosen) await page.getByRole('button', { name: WD[d], exact: true }).click();
await page.getByText('3 von 3 Tagen gewählt').waitFor();
await next();
await page.getByRole('heading', { name: 'Kennst du deine Bestwerte?' }).waitFor();
await page.getByLabel('Kniebeugen Gewicht').fill('100');
await page.getByLabel('Kniebeugen Wiederholungen').fill('5');
await next();
await page.getByRole('radio', { name: '≤ 5 h' }).click();
await page.getByRole('radio', { name: 'Viel', exact: true }).click();
await page.getByRole('radio', { name: /Körperlich anstrengend/ }).click();
await next();
await page.getByRole('heading', { name: 'Gibt es Übungen, die du nicht magst?' }).waitFor();
await page.getByRole('button', { name: 'Kreuzheben', exact: true }).click();
await shot('n1-avoid');
await page.getByRole('button', { name: 'Plan erstellen' }).click();
await page.getByRole('heading', { name: 'Dein Programm' }).waitFor();
const dayTexts = await page.locator('[data-testid^="program-day-"]').allInnerTexts();
if (dayTexts.length !== 3) fail('expected 3 days');
const joined = dayTexts.join(' ');
if (/^(Kreuzheben|Bankdrücken|Liegestütze|Schrägbankdrücken)$/m.test(joined)) fail('disliked or wrist-heavy exercise in the plan: ' + joined);
const dayLabels = dayTexts.map((t) => t.slice(0, 2));
if (dayLabels.join() !== chosen.map((d) => WD[d]).join()) fail('weekdays not used: ' + dayLabels + ' vs ' + chosen.map((d) => WD[d]));
if (!/Start \d/.test(joined)) fail('no start weight from the known best set');
await page.getByRole('button', { name: /Warum dieser Plan/ }).click();
await page.getByText(/Startgewichte aus deinen Bestwerten/).waitFor();
await page.getByText(/wenig Schlaf und hohem Stress/).waitFor();
log('detail mode: own weekdays', dayLabels.join(','), '· best set → start weight · sleep/stress · disliked + wrist exercises excluded');

// muscle map from the programme
await page.locator('[data-testid="program-day-0"] li button').first().click();
await page.getByTestId('exercise-info').getByTestId('muscle-map').waitFor();
const prim = await page.getByTestId('exercise-info').locator('[data-on="primary"]').count();
if (prim < 1) fail('muscle map highlights nothing');
await shot('n2-muscles');
await page.getByTestId('muscle-map').locator('figcaption button').first().click(); // look closer at one muscle
await page.getByTestId('muscle-text').waitFor();
await page.getByRole('button', { name: 'Ganz zeigen' }).click();
await page.getByText('Tippe auf einen Muskel').waitFor();
await page.keyboard.press('Escape');
log('exercise info sheet with muscle map,', prim, 'primary regions');
await page.getByRole('button', { name: 'Programm übernehmen' }).click();
await page.waitForURL('**/program');

// 3) tidy home with today's plan day
await page.getByRole('link', { name: 'Heute' }).first().click();
const hero = page.getByTestId('today-hero');
await until(async () => (await hero.getAttribute('data-kind')) === 'train', 'today card does not show the plan day');
await page.getByTestId('week-strip').getByRole('listitem', { name: new RegExp(`^${WD[today]}: geplant`) }).waitFor();
await hero.getByTestId('daily-line').waitFor();
await shot('n3-home');
log('home: today card shows the plan day, week strip marks planned days, line of the day');

// 4) Kettli quest follows the plan + "alles gegeben"
await page.getByRole('link', { name: 'Kettli' }).first().click();
await page.getByRole('heading', { name: 'Das ist dein Kettli' }).waitFor();
await page.getByRole('button', { name: "Los geht's" }).click();
const wq = page.getByTestId('quest-workout');
await until(async () => /Plan: /.test(await wq.innerText()), 'workout quest not based on the plan');
await page.getByRole('button', { name: /Kalorienziel einhalten: Ich habe alles gegeben/ }).click();
await page.getByRole('button', { name: 'Ja, ich habe alles gegeben' }).click();
await page.getByTestId('quest-kcal').getByText('Alles gegeben').waitFor();
await until(async () => (await page.getByTestId('coins').first().innerText()).trim() === '6', 'half reward (5) + streak bonus (1) not paid');
log('quest "Plan: …" from the programme; "alles gegeben" pays half (5 Gains + 1 streak bonus)');

// 5) invite gift + redeem a friend's code
await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
await page.getByTestId('invite-card').getByRole('button', { name: 'Einladung teilen' }).click();
await until(async () => (await page.getByTestId('coins').first().innerText()).trim() === '56', 'invite gift not paid');
const own = (await page.getByTestId('invite-code').innerText()).trim();
await page.getByLabel('Freundes-Code einlösen').fill(own);
await page.getByRole('button', { name: 'Einlösen' }).click();
await page.getByText(/eigener Code/).waitFor();
const friend = await page.evaluate(() => {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const body = 'K7QMX';
  return body + A[[...body].reduce((t, c, i) => t + A.indexOf(c) * (i + 3), 0) % A.length];
});
await page.getByLabel('Freundes-Code einlösen').fill(friend);
await page.getByRole('button', { name: 'Einlösen' }).click();
await until(async () => (await page.getByTestId('coins').first().innerText()).trim() === '106', 'friend code gift not paid');
await page.getByRole('radio', { name: 'Accessoires' }).click();
await page.getByRole('button', { name: 'Freundes-Herz anlegen' }).click();
await shot('n4-invite');
log('invite: +50 Gains + Freundes-Herz, own code refused, friend code +50');

// 6) progression advice in the workout
await page.getByRole('link', { name: 'Heute' }).first().click();
await hero.getByRole('button', { name: / starten$/ }).click();
await page.waitForURL('**/workout');
await page.getByTestId('progression-advice').first().waitFor();
const firstAdvice = await page.getByTestId('progression-advice').first().innerText();
const card = page.locator('section[aria-label]').filter({ has: page.getByTestId('progression-advice') }).first();
const top = Number((firstAdvice.match(/(\d+)\s*Wdh/) ?? firstAdvice.match(/–(\d+)/) ?? [])[1] ?? 10);
await card.getByLabel(/^Gewicht Satz 1/).fill('50');
await card.getByLabel('Wiederholungen Satz 1').fill('20');
await card.getByLabel('Satz 1 abschließen').click();
await page.getByRole('button', { name: 'Beenden' }).first().click();
await page.getByRole('button', { name: 'Speichern' }).click();
await page.waitForURL('**/history/**');
await page.goto(BASE + '/program');
await page.getByTestId('next-target').first().waitFor();
const nt = await page.getByTestId('next-target').first().innerText();
if (!/Nächstes Mal: \+/.test(nt)) fail('no weight increase after reaching the top of the range: ' + nt);
log('workout shows how to progress; programme says', nt.trim(), `(top ${top})`);

// 7) motivation push setting
await page.goto(BASE + '/settings');
await page.getByRole('switch', { name: 'Täglicher Motivationsspruch' }).click();
await page.getByLabel('Uhrzeit für den Motivationsspruch').waitFor();
const stored = await page.evaluate(() => localStorage.getItem('heben-motivation'));
if (!stored || !JSON.parse(stored).enabled) fail('motivation setting not stored');
log('daily motivation message can be switched on with a time');

if (errors.length) fail('page errors: ' + errors.join(' | '));
await b.close();
console.log('NOTES E2E PASSED');
