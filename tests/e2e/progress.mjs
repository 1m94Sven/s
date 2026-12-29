// E2E: progress folder – photos + notes, hidden start form, compare slider, weight into history.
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
// test photos (two different colours, portrait)
const img = async (color) => {
  const p = await b.newPage({ viewport: { width: 600, height: 800 } });
  await p.setContent(`<body style="margin:0;background:${color};display:grid;place-items:center;height:100vh;font:bold 80px sans-serif;color:#fff">${color}</body>`);
  const buf = await p.screenshot({ type: 'jpeg', quality: 90 });
  await p.close();
  return buf;
};
const ctx = await b.newContext({ ...pw.devices['iPhone 13'] });
const page = await ctx.newPage();
page.setDefaultTimeout(8000);
page.on('pageerror', (e) => errors.push(e.message));
const shot = (n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true });
await page.goto(BASE);
await page.getByRole('button', { name: 'Überspringen' }).click();
await page.getByRole('button', { name: 'Tour beenden' }).click();
await page.getByTestId('app-tour').waitFor({ state: 'detached' });
await page.getByRole('button', { name: 'Weitere Bereiche' }).click();
await page.getByRole('dialog').getByRole('button', { name: 'Fortschritt' }).click();
await page.getByRole('heading', { name: 'Fortschritt' }).waitFor();
await page.getByText('Zeit für ein neues Fortschrittsfoto!').waitFor();
log('progress folder via Mehr, reminder due');

// entry 1: start form with 2 photos + weight + note
await page.getByRole('button', { name: 'Eintrag', exact: true }).click();
await page.getByTestId('progress-file').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await img('#c0392b') });
await page.getByRole('dialog').locator('img[alt="Vorne"]').waitFor();
await page.getByTestId('progress-file').setInputFiles({ name: 'b.jpg', mimeType: 'image/jpeg', buffer: await img('#8e44ad') });
await page.getByRole('dialog').locator('img[alt="Seite"]').waitFor();
await page.getByLabel('Notiz').fill('Tag 1 – los geht’s');
await page.getByRole('button', { name: /^Gewicht: / }).click();
await page.getByRole('textbox', { name: 'Gewicht', exact: true }).fill('84,6');
await page.getByRole('button', { name: 'Übernehmen' }).click();
await page.getByRole('button', { name: 'Gewicht: 84,6 kg' }).waitFor();
if (!(await page.getByLabel('Als Startform markieren').isChecked())) fail('first entry should default to start form');
await page.getByRole('button', { name: 'Speichern' }).click();
await page.getByText('Eintrag gespeichert').waitFor();
await page.getByTestId('progress-entry').getByText('Startform').waitFor();
log('entry 1 saved as hidden start form (2 photos)');

// open → hidden until tapped
await page.getByTestId('progress-entry').first().click();
await page.getByRole('button', { name: 'Startform anzeigen' }).click();
await page.getByRole('dialog').getByText('Tag 1 – los geht’s').waitFor();
await page.keyboard.press('Escape');

// entry 2 a bit later (fake date via clock is not needed – compare works on any two entries)
await page.getByRole('button', { name: 'Eintrag', exact: true }).click();
await page.getByTestId('progress-file').setInputFiles({ name: 'c.jpg', mimeType: 'image/jpeg', buffer: await img('#27ae60') });
await page.getByRole('dialog').locator('img[alt="Vorne"]').waitFor();
if (await page.getByLabel('Als Startform markieren').isChecked()) fail('second entry must not be a start form by default');
await page.getByRole('button', { name: /^Gewicht: / }).click();
await page.getByRole('textbox', { name: 'Gewicht', exact: true }).fill('82,1');
await page.getByRole('button', { name: 'Übernehmen' }).click();
await page.getByRole('button', { name: 'Gewicht: 82,1 kg' }).waitFor();
await page.getByRole('button', { name: 'Speichern' }).click();
await page.getByText('Eintrag gespeichert').waitFor();
await page.waitForFunction(() => document.querySelectorAll('[data-testid="progress-entry"]').length === 2, null, { timeout: 5000 }).catch(async () => fail('expected 2 entries, got ' + (await page.getByTestId('progress-entry').count())));
await page.getByText(/Nächstes Foto in 14 Tagen/).waitFor();
log('entry 2 saved, reminder reset to 14 days');

// compare
await page.getByRole('button', { name: 'Vorher / Nachher vergleichen' }).click();
const cmp = page.getByTestId('compare');
await cmp.waitFor();
await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="compare"] img')].every((i) => i.complete && i.naturalWidth > 0));
await page.getByLabel('Vergleich verschieben').fill('80');
await page.getByText('−2,5 kg').waitFor();
await shot('p-compare');
log('compare slider with weight difference −2,5 kg');
await page.keyboard.press('Escape');

// weight went into the weight history
await page.goto(BASE + '/body');
await page.getByText('82,1 kg').first().waitFor();
log('weight from the progress entry in the weight history');

if (errors.length) fail(errors.join('\n'));
await b.close();
console.log('PROGRESS E2E PASSED');
