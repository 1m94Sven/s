// E2E: challenge tiers (Bronze → Silber → Gold), badges on the own profile, visibility setting,
// and a shared profile link opened by a stranger (fresh browser, no onboarding) against a mocked server.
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
const watch = (page) => {
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/openfoodfacts|ERR_|Failed to load resource/.test(m.text()) && errors.push(m.text()));
};
const ctx = await b.newContext({ ...pw.devices['iPhone 13'] });
const page = await ctx.newPage();
watch(page);
const shot = (p, n) => SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true });
const next = () => page.getByRole('button', { name: /^Weiter( |$)/ }).click();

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

// a GPS-recorded 25 km hike (Silber needs 21 km, Gold 42 km) and a manual 50 km one that must not count
await page.evaluate(async () => {
  const req = indexedDB.open('forge');
  const idb = await new Promise((res) => { req.onsuccess = () => res(req.result); });
  const d = new Date();
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const tx = idb.transaction('cardio', 'readwrite');
  tx.objectStore('cardio').put({ id: 'h1', date: key, kind: 'hike', minutes: 300, km: 25, kcal: null, note: '', createdAt: 0, gps: { ascentM: 400, avgKmh: 5, maxKmh: 7, guessed: 'hike', startLat: 47.5, startLon: 11.1 } });
  // typed in by hand → never counts for challenges
  tx.objectStore('cardio').put({ id: 'h2', date: key, kind: 'hike', minutes: 600, km: 50, kcal: null, note: '', createdAt: 0 });
  await new Promise((res) => { tx.oncomplete = res; });
});
await page.reload();
const go = async (path) => {
  await page.evaluate((p) => { history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate')); }, path);
  await page.waitForTimeout(300);
};
await go('/pet');
await page.getByRole('button', { name: "Los geht's" }).click(); // Kettli intro
const card = page.getByTestId('challenge-hike10');
await card.waitFor().catch(async () => { await page.screenshot({ path: '/tmp/claude-0/-home-user-testapp/1d249765-b201-5014-a2c3-053addff0934/scratchpad/shots/dbg.png', fullPage: true }); });
await card.getByRole('button', { name: /Bronze holen/ }).click();
await page.getByText(/Bronze geschafft/).first().waitFor();
await card.getByRole('button', { name: /Silber holen/ }).click();
await page.getByText(/Silber geschafft/).first().waitFor();
await card.getByText(/Nächste Stufe:\s*Gold/).waitFor();
await card.getByText(/25(,0)? \/ 42(,0)? km/).waitFor();
if (await card.getByRole('button', { name: /Gold holen/ }).count()) fail('Gold must not be claimable yet');
log('Stufen nacheinander: Bronze → Silber, Gold erst ab 42 km');
// Kettli wears the upgraded look: silver halo and pin
const kettli = page.getByTestId('kettli');
await kettli.locator('[data-tier-halo="2"]').waitFor({ state: 'attached' });
await kettli.locator('[data-tier="2"]').waitFor({ state: 'attached' });
log('Kettli trägt das Kostüm in Silber (Glanz + Medaille)');
await shot(page, 'tiers-pet');

/* ---------- own profile ---------- */
await page.getByTestId('to-profile').click();
await page.waitForURL(/\/profile$/);
await page.getByTestId('profile-view').waitFor();
const badge = page.getByTestId('badge-hike10');
await badge.getByText('Silber').waitFor();
if ((await badge.locator('[data-badge]').getAttribute('data-tier')) !== '2') fail('badge tier');
if ((await page.getByTestId('badge-run5').locator('[data-badge]').getAttribute('data-tier')) !== '0') fail('open badge');
await page.getByText('1 von 10').waitFor();
log('Profil: Abzeichen „Gipfelstürmer – Silber“, offene Challenges als Umriss');
// visibility: private by default, stored when changed
const vis = page.getByTestId('profile-visibility');
if ((await vis.getByRole('radio', { name: 'Privat' }).getAttribute('aria-checked')) !== 'true') fail('private by default');
await vis.getByRole('radio', { name: 'Öffentlich' }).click();
await vis.getByText(/auch ohne Konto/).waitFor();
await vis.getByText(/Nie Training, Gewicht, Ernährung/).waitFor();
await page.getByTestId('profile-online-setup').waitFor();
await page.reload();
if ((await page.getByTestId('profile-visibility').getByRole('radio', { name: 'Öffentlich' }).getAttribute('aria-checked')) !== 'true') fail('visibility not stored');
log('Sichtbarkeit Privat → Öffentlich gespeichert, ohne Server bleibt alles auf dem Gerät');
await shot(page, 'profile-own');
// reachable from the menu
await page.getByRole('navigation', { name: 'Hauptnavigation' }).last().getByRole('button', { name: 'Weitere Bereiche' }).click();
await page.getByRole('button', { name: 'Profil' }).waitFor();
log('„Profil“ im Mehr-Menü');

/* ---------- stranger opens a shared link (mocked server) ---------- */
const SRV = 'https://demo-heben.supabase.co';
const KEY = 'sb_publishable_testkey1234567890';
const visitor = await b.newContext({ ...pw.devices['iPhone 13'] });
const vp = await visitor.newPage();
watch(vp);
const calls = [];
await visitor.route(`${SRV}/**`, async (route) => {
  const url = route.request().url();
  calls.push(url);
  if (url.includes('/rest/v1/rpc/get_profile')) {
    const body = JSON.parse(route.request().postData() ?? '{}');
    const rows = body.p_username === 'anna'
      ? [{ username: 'anna', display_name: 'Anna', color: '#FF5A5F', visibility: 'public', level: 14,
           look: { skin: 'skin-flame', accessory: 'acc-cape', background: 'bg-mountain', tier: 3 },
           badges: [{ id: 'hike10', tier: 3, month: '2026-11' }, { id: 'workouts10', tier: 2, month: '2026-10' }, { id: 'evil', tier: 9, month: 'x' }],
           updated_at: null, is_me: false, is_friend: false }]
      : [];
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rows) });
  }
  return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
});
await vp.goto(`${BASE}/u/anna?sb=${encodeURIComponent(SRV)}&key=${KEY}`);
await vp.getByTestId('public-profile').waitFor();
await vp.getByTestId('profile-name').getByText('Anna').waitFor();
await vp.getByText('@anna').waitFor();
await vp.getByText('Level 14').waitFor();
await vp.getByTestId('badge-hike10').getByText('Gold').waitFor();
await vp.getByTestId('badge-workouts10').getByText('Silber').waitFor();
if ((await vp.locator('[data-badge]:not([data-tier="0"])').count()) !== 2) fail('only valid badges should be shown');
await vp.locator('[data-tier-halo="3"]').waitFor({ state: 'attached' });
if (await vp.getByRole('button', { name: "Los geht's" }).count()) fail('onboarding shown to a visitor');
await vp.getByRole('link', { name: 'Eigenes Profil anlegen' }).waitFor();
if (!calls.some((u) => u.includes('get_profile'))) fail('no server call');
log('Fremder öffnet den Link: Profil ohne Onboarding, ungültige Abzeichen werden ignoriert');
await shot(vp, 'profile-public');
// private / unknown profiles look the same
await vp.goto(`${BASE}/u/ben`);
await vp.getByTestId('profile-missing').waitFor();
await vp.getByText(/privat bzw. nur für Freunde/).waitFor();
log('Privates oder unbekanntes Profil: „Profil nicht sichtbar“');

if (errors.length) fail('console errors: ' + errors.join(' | '));
await b.close();
console.log('PROFILE E2E PASSED');
