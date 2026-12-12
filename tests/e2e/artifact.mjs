// E2E: the artifact build served from a sub-path (like the artifact viewer) must load every file –
// no broken images, no failed requests, no errors. Usage: node tests/e2e/artifact.mjs http://localhost:4180/sub/
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const BASE = process.argv[2] ?? 'http://localhost:4180/sub/';
const fail = (m) => { throw new Error(m); };
const errors = [];
const failed = [];
const b = await pw.chromium.launch();
const page = await (await b.newContext({ ...pw.devices['iPhone 13'] })).newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('requestfailed', (r) => failed.push(r.url()));
page.on('response', (r) => r.status() >= 400 && failed.push(`${r.status()} ${r.url()}`));
await page.goto(BASE);
await page.getByText('Willkommen bei heben').waitFor();
await page.waitForTimeout(800);
const broken = await page.evaluate(() => [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src));
if (broken.length) fail('broken images: ' + broken.join(', '));
if (!(await page.locator('svg[aria-hidden] linearGradient').count())) fail('logo missing');
if (failed.length) fail('failed requests:\n' + failed.join('\n'));
if (errors.length) fail('errors:\n' + errors.join('\n'));
console.log('✓ Artefakt unter Unterpfad: Logo da, keine kaputten Bilder, keine fehlgeschlagenen Anfragen');
await b.close();
console.log('ARTIFACT E2E PASSED');
