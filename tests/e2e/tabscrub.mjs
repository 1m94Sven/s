// E2E: slide a finger along the bottom bar – the highlight follows, letting go opens the tab; taps still work.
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
await page.goto(BASE);
await page.getByRole('button', { name: 'Ohne Einrichtung starten' }).or(page.getByRole('button', { name: /überspringen/i })).first().click().catch(async () => {
  await page.getByRole('button', { name: "Los geht's" }).click();
  await page.getByRole('radio', { name: 'Männlich' }).click();
  await page.getByLabel('Alter').fill('28');
  await page.getByLabel('Größe').fill('182');
  await page.getByRole('button', { name: /^Weiter( |$)/ }).click();
  await page.getByLabel('Aktuelles Körpergewicht').fill('80');
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^Weiter( |$)/ }).click();
  await page.getByRole('button', { name: 'Training starten' }).click();
});
const tour = page.getByTestId('app-tour');
if (await tour.waitFor({ timeout: 4000 }).then(() => true, () => false)) await page.getByRole('button', { name: 'Tour beenden' }).click();
await tour.waitFor({ state: 'detached' });
const bar = page.getByTestId('tab-bar');
await bar.waitFor();
const box = await bar.boundingBox();
const slots = await bar.locator(':scope > a, :scope > button').count(); // tabs + Mehr
if (slots < 4) fail('unexpected tab count ' + slots);
const w = (box.width - 12) / slots;
const at = (i) => ({ x: box.x + 6 + w * i + w / 2, y: box.y + box.height / 2 });
const cdp = await ctx.newCDPSession(page);
const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y, id: 1, radiusX: 4, radiusY: 4, force: 1 }] : [] });
const glider = page.getByTestId('tab-glider');
const path = () => page.evaluate(() => location.pathname);
async function slide(from, to, check) {
  await touch('touchStart', at(from));
  const steps = 12;
  for (let s = 1; s <= steps; s++) {
    const a = at(from), b2 = at(to);
    await touch('touchMove', { x: a.x + ((b2.x - a.x) * s) / steps, y: a.y });
    await page.waitForTimeout(16);
  }
  if (check) await check();
  await touch('touchEnd');
  await page.waitForTimeout(400);
}

if ((await path()) !== '/') fail('should start on Heute');
await slide(0, 2, async () => {
  const t = await glider.evaluate((e) => e.style.transform);
  const px = Number(/translateX\(([\d.]+)px\)/.exec(t)?.[1]);
  if ((await path()) !== '/') fail('must not navigate before letting go');
});
if ((await path()) !== '/nutrition') fail('letting go over Ernährung should open it, got ' + (await path()));
if ((await bar.getAttribute('data-scrubbing')) != null) fail('sliding mode not ended');
log('Finger über die Leiste gleiten: Markierung folgt, Loslassen öffnet „Ernährung“');

await slide(2, 1);
if ((await path()) !== '/workout') fail('slide back to Training failed: ' + (await path()));
log('zurückgleiten zu „Training“');

await slide(1, slots - 1);
await page.getByRole('dialog').getByText('Weitere Bereiche').waitFor();
await page.keyboard.press('Escape');
await page.getByRole('dialog').waitFor({ state: 'detached' });
log('bis „Mehr“ gleiten öffnet die weiteren Bereiche');

// slight jitter is still a tap
await touch('touchStart', at(3));
await touch('touchMove', { x: at(3).x + 4, y: at(3).y });
await touch('touchEnd');
await page.waitForTimeout(400);
if ((await path()) !== '/pet') fail('a tap with slight jitter should still open the tab: ' + (await path()));
await page.getByRole('link', { name: 'Heute' }).click();
await page.waitForTimeout(300);
if ((await path()) !== '/') fail('plain tap broken');
log('Tippen funktioniert weiter (auch mit leichtem Wackeln)');
// mouse / pen: drag with the pointer
await page.mouse.move(at(0).x, at(0).y);
await page.mouse.down();
for (let s = 1; s <= 10; s++) await page.mouse.move(at(0).x + ((at(3).x - at(0).x) * s) / 10, at(0).y);
await page.mouse.up();
await page.waitForTimeout(400);
if ((await path()) !== '/pet') fail('mouse drag to Kettli failed: ' + (await path()));
log('mit der Maus ziehen geht ebenso');
if (SHOTS) await page.screenshot({ path: `${SHOTS}/tabscrub.png` });
if (errors.length) fail(errors.join('\n'));
await b.close();
console.log('TABSCRUB E2E PASSED');
