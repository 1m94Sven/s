// E2E: coach questionnaire → programme preview (swap) → apply → plans, targets, start from programme.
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
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const shot = (n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true });
const next = () => page.getByRole('button', { name: /^Weiter( |$)/ }).click();

// onboarding with body data (prefills the coach)
await page.goto(BASE);
await page.getByLabel('Name').fill('Sven');
await page.getByRole('button', { name: "Los geht's" }).click();
await page.getByRole('radio', { name: 'Männlich' }).click();
await page.getByLabel('Alter').fill('28');
await page.getByLabel('Größe').fill('182');
await page.getByLabel('Aktuelles Körpergewicht').fill('84');
for (let i = 0; i < 4; i++) await next();
await page.getByRole('button', { name: 'Training starten' }).click();
await page.getByRole('button', { name: 'Tour beenden' }).click();
await page.getByTestId('app-tour').waitFor({ state: 'detached' });

// training page → coach
await page.getByRole('link', { name: 'Training', exact: true }).first().click();
await page.getByTestId('coach-card').getByText('Plan erstellen lassen').click();
await page.getByRole('heading', { name: 'Was ist dein Hauptziel?' }).waitFor();
await page.getByRole('radio', { name: /Muskelaufbau/ }).click();
await next();
await page.getByRole('radio', { name: /Fortgeschritten/ }).click();
await next();
await page.getByRole('radio', { name: '4×' }).click();
await page.getByRole('radio', { name: '60 Min.' }).click();
await next();
await page.getByRole('radio', { name: /Fitnessstudio/ }).click();
await next();
await page.getByRole('button', { name: 'Brust', exact: true }).click();
await page.getByRole('button', { name: 'Knie', exact: true }).click();
await next();
// leaving the app mid-way keeps the answers
await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
await page.reload();
await page.getByRole('heading', { name: 'Welches Cardio machst du am liebsten?' }).waitFor();
log('questionnaire resumes at the same question after leaving the app');
await page.getByRole('radio', { name: /Laufen/ }).click();
await next();
await page.getByRole('radio', { name: /4 · Hart/ }).click();
await shot('c1-intensity');
await next();
await page.getByRole('heading', { name: 'Deine Körperdaten' }).waitFor();
if ((await page.getByLabel('Gewicht').inputValue()) !== '84') fail('body data not prefilled from the profile');
await page.getByRole('button', { name: 'Plan erstellen' }).click();
await page.getByRole('heading', { name: 'Dein Programm' }).waitFor();
await page.getByTestId('program-day-0').waitFor();
const days = await page.locator('[data-testid^="program-day-"]').count();
if (days !== 4) fail('expected 4 training days, got ' + days);
const allText = await page.locator('[data-testid^="program-day-"]').allInnerTexts();
if (/Kniebeugen\b|Ausfallschritte|Bulgarische/.test(allText.join(' '))) fail('knee-heavy exercise despite knee problems');
await shot('c2-program');
log('programme: 4 days, knee-friendly exercises');

// cardio & nutrition tabs
await page.getByRole('radio', { name: 'Cardio' }).click();
await page.getByText(/Radfahren/).first().waitFor(); // running → cycling because of the knee
await page.getByText(/Intervalle/).waitFor(); // strain 4 → intervals
await page.getByRole('radio', { name: 'Ernährung' }).click();
await page.getByText('Kalorien pro Tag').waitFor();
const kcal = await page.locator('text=Kalorien pro Tag').locator('..').innerText();
await shot('c3-food');
log('cardio (cycling + intervals) and nutrition', kcal.replace(/\s+/g, ' ').slice(0, 40));
await page.getByRole('radio', { name: 'Training' }).click();

// swap in preview
const first = page.getByTestId('program-day-0').locator('li').first();
await page.waitForTimeout(300);
const before = (await first.innerText()).split('\n')[1];
if (/Unbekannte/.test(before)) fail('exercise name missing');
await first.getByRole('button', { name: /tauschen$/ }).click();
await page.getByRole('dialog').getByRole('button', { name: /^Tauschen gegen/ }).first().click();
const after = (await page.getByTestId('program-day-0').locator('li').first().innerText()).split('\n')[1];
if (before === after) fail('swap did not change the exercise');
log('swap in preview:', before, '→', after);

await page.getByRole('button', { name: 'Programm übernehmen' }).click();
await page.waitForURL('**/program');
await page.getByRole('heading', { name: 'Mein Programm' }).waitFor();
log('programme applied');

// plans exist, swapped exercise is in the plan, goals set
await page.goto(BASE + '/plans');
await page.getByText('Coach · Oberkörper A').waitFor();
if ((await page.getByText(/^Coach · /).count()) !== 4) fail('expected 4 coach plans');
await page.goto(BASE + '/nutrition/profile');
await page.getByText(/Kalorien · manuell/).waitFor();
await page.goto(BASE + '/settings');
await page.getByText('Wochenziel').waitFor();
log('4 coach plans + nutrition targets + weekly goal');

// training page shows the programme; start a day from the programme page
await page.goto(BASE + '/workout');
await page.getByTestId('coach-card').getByText('Mein Programm').waitFor();
await page.goto(BASE + '/program');
await page.getByRole('button', { name: /starten$/ }).first().click();
await page.waitForURL('**/workout');
await page.locator('section[aria-label]').first().waitFor();
log('start a programme day → workout with the plan exercises');

// swap during the workout
const sec = page.locator('section[aria-label]').first();
const name0 = await sec.getAttribute('aria-label');
await sec.getByRole('button', { name: 'Übungsoptionen' }).click();
await page.getByRole('button', { name: 'Übung tauschen' }).click();
await page.getByRole('dialog').getByRole('button', { name: /^Tauschen gegen/ }).first().click();
await page.getByText('Übung getauscht').waitFor();
const name1 = await page.locator('section[aria-label]').first().getAttribute('aria-label');
if (name0 === name1) fail('workout swap had no effect');
log('swap during the workout:', name0, '→', name1);

if (errors.length) fail(errors.join('\n'));
await b.close();
console.log('COACH E2E PASSED');
