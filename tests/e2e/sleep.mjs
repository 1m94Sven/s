// E2E: sleep screenshot → on-device OCR → parsed values → analysis → saved.
// Uses synthetic screenshots in the style of Apple Health (light and dark mode).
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

// --- synthetic Apple-Health-like screenshots
async function screenshot(dark) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  const fg = dark ? '#fff' : '#000', bg = dark ? '#000' : '#f2f2f7', card = dark ? '#1c1c1e' : '#fff', mute = '#8e8e93';
  const row = (c, l, v) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-top:1px solid ${dark ? '#333' : '#e5e5ea'}"><span><span style="display:inline-block;width:10px;height:10px;border-radius:5px;background:${c};margin-right:8px"></span>${l}</span><span style="font-weight:600">${v}</span></div>`;
  await p.setContent(`<html><body style="margin:0;background:${bg};color:${fg};font:17px -apple-system,Helvetica,Arial,sans-serif">
    <div style="padding:12px 16px;font-weight:600;color:#0a84ff">‹ Durchsuchen</div>
    <div style="padding:0 16px;font-size:30px;font-weight:700">Schlaf</div>
    <div style="margin:12px 16px;background:${card};border-radius:12px;padding:14px 16px">
      <div style="color:${mute};font-size:13px;font-weight:600">ZEIT IM BETT</div><div style="font-size:26px;font-weight:700">8 Std. 3 Min.</div>
      <div style="color:${mute};font-size:13px;font-weight:600;margin-top:8px">ZEIT IM SCHLAF</div><div style="font-size:26px;font-weight:700">7 Std. 41 Min.</div>
      <div style="color:${mute};font-size:14px;margin-top:4px">23:12 – 07:15</div>
      <div style="height:120px;margin:14px 0;background:linear-gradient(90deg,#5e5ce6 0 20%,#0a84ff 20% 45%,#3634a3 45% 60%,#5e5ce6 60% 100%);border-radius:8px;opacity:.8"></div>
    </div>
    <div style="margin:12px 16px;background:${card};border-radius:12px;overflow:hidden">
      ${row('#ff9f0a', 'Wach', '22 Min.')}${row('#5ac8fa', 'REM', '1 Std. 46 Min.')}${row('#0a84ff', 'Kern', '4 Std. 31 Min.')}${row('#3634a3', 'Tief', '1 Std. 24 Min.')}
    </div></body></html>`);
  const buf = await p.screenshot({ type: 'png' });
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/sleep-src-${dark ? 'dark' : 'light'}.png` });
  await p.close();
  return buf;
}

const ctx = await b.newContext({ ...pw.devices['iPhone 13'] });
const page = await ctx.newPage();
page.setDefaultTimeout(10000);
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(BASE);
await page.getByRole('button', { name: 'Überspringen' }).click();
await page.getByRole('button', { name: 'Tour beenden' }).click();
await page.getByTestId('app-tour').waitFor({ state: 'detached' });

// reachable from "Mehr"
await page.getByRole('button', { name: 'Weitere Bereiche' }).click();
await page.getByRole('dialog').getByRole('button', { name: 'Schlaf' }).click();
await page.getByRole('heading', { name: 'Schlaf', exact: true }).waitFor();
log('Schlaf reachable via Mehr');

for (const dark of [false, true]) {
  const png = await screenshot(dark);
  const t0 = Date.now();
  await page.getByTestId('sleep-file').setInputFiles({ name: 'schlaf.png', mimeType: 'image/png', buffer: png });
  await page.getByTestId('sleep-form').waitFor({ timeout: 90000 });
  const val = (l) => page.getByTestId('sleep-form').getByLabel(l, { exact: true }).inputValue();
  const got = { total: await val('Geschlafen'), inBed: await val('Im Bett'), awake: await val('Wach'), rem: await val('REM'), core: await val('Kern / Leicht'), deep: await val('Tief'), bed: await val('Eingeschlafen'), wake: await val('Aufgewacht') };
  const want = { total: '7:41', inBed: '8:03', awake: '0:22', rem: '1:46', core: '4:31', deep: '1:24', bed: '23:12', wake: '07:15' };
  const wrong = Object.keys(want).filter((k) => got[k] !== want[k]);
  if (wrong.length) fail(`${dark ? 'dark' : 'light'} screenshot misread: ${JSON.stringify({ got, want })}`);
  await page.getByTestId('sleep-analysis').waitFor();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/sleep-result-${dark ? 'dark' : 'light'}.png`, fullPage: true });
  log(`${dark ? 'dark' : 'light'} screenshot read correctly in ${((Date.now() - t0) / 1000).toFixed(1)} s`, JSON.stringify(got));
  if (!dark) {
    await page.getByRole('button', { name: 'Speichern' }).click();
    await page.getByText('Nacht gespeichert').waitFor();
    await page.getByText(/7 Std\. 41 Min\./).first().waitFor();
    log('saved → history + 7-day average');
  } else await page.getByRole('button', { name: 'Abbrechen' }).click();
}

// no network calls to third parties during OCR
const external = [];
page.on('request', (r) => !r.url().startsWith(BASE) && !r.url().startsWith('blob:') && !r.url().startsWith('data:') && external.push(r.url()));
await page.getByRole('button', { name: 'Selbst eintragen' }).click();
await page.getByLabel('Geschlafen', { exact: true }).fill('6:10');
await page.getByTestId('sleep-analysis').waitFor();
if (external.length) fail('external requests: ' + external.join(', '));
log('manual entry also analysed; no external requests');

if (errors.length) fail(errors.join('\n'));
await b.close();
console.log('SLEEP E2E PASSED');
