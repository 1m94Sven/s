// Shared helper: starts the app with ~10 weeks of realistic (generated) data – many problems only show up with full lists.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
export let pw;
try {
  pw = require('playwright');
} catch {
  pw = require('/opt/node-tools/node_modules/playwright');
}
export async function boot({ base = 'http://localhost:4173', theme = 'light', device = 'iPhone 13', weeks = 10 } = {}) {
  const b = await pw.chromium.launch();
  const ctx = await b.newContext({ ...pw.devices[device], colorScheme: theme, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/openfoodfacts|ERR_|Failed to load/.test(m.text()) && errors.push(m.type() + ': ' + m.text()));
  await page.goto(base);
  await page.getByRole('button', { name: "Los geht's" }).waitFor();
  await page.evaluate(
    async ({ weeks, theme }) => {
      const open = () =>
        new Promise((r, j) => {
          const q = indexedDB.open('forge');
          q.onsuccess = () => r(q.result);
          q.onerror = () => j(q.error);
        });
      const d = await open();
      const all = (s) =>
        new Promise((r) => {
          const q = d.transaction(s).objectStore(s).getAll();
          q.onsuccess = () => r(q.result);
        });
      const put = (s, rows) =>
        new Promise((r, j) => {
          const t = d.transaction(s, 'readwrite');
          rows.forEach((x) => t.objectStore(s).put(x));
          t.oncomplete = r;
          t.onerror = () => j(t.error);
        });
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const now = Date.now(),
        D = 864e5;
      const day = (t) => {
        const x = new Date(t);
        return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
      };
      const st = (await all('settings'))[0];
      await put('settings', [{ ...st, theme, userName: 'Alex', onboardedAt: now - weeks * 7 * D, tourSeenAt: now - weeks * 7 * D, weeklyGoal: 3, updatedAt: now }]);
      const pr = (await all('profile'))[0] ?? { id: 'profile' };
      await put('profile', [
        {
          ...pr,
          age: 28,
          sex: 'male',
          heightCm: 182,
          weightKg: 82,
          goalWeightKg: 78,
          activityLevel: 1.55,
          trainingDaysPerWeek: 3,
          goal: 'fatloss',
          kcalTarget: null,
          proteinTarget: null,
          carbsTarget: null,
          fatTarget: null,
          fiberTarget: null,
          budgetMode: 'static',
          stepGoal: 9000,
          sourcePriority: pr.sourcePriority ?? ['apple', 'bridge', 'phone', 'manual'],
          updatedAt: now,
        },
      ]);
      const plans = await all('plans'),
        exs = new Map((await all('exercises')).map((e) => [e.id, e]));
      const W = [],
        WE = [],
        S = [],
        R = [];
      const best = {};
      let n = 0;
      for (let i = weeks * 7; i >= 1; i--) {
        if (![1, 3, 5].includes(new Date(now - i * D).getDay())) continue;
        if (rnd() < 0.12) continue;
        const p = plans[n++ % plans.length];
        const id = 'w' + i;
        const t = new Date(now - i * D);
        t.setHours(18, 5, 0, 0);
        const s0 = +t;
        let vol = 0,
          sets = 0,
          reps = 0,
          pc = 0;
        const prog = (weeks * 7 - i) / 7;
        p.exercises.forEach((pe, k) => {
          const e = exs.get(pe.exerciseId);
          const we = id + 'e' + k;
          WE.push({
            id: we,
            workoutId: id,
            exerciseId: e.id,
            order: k,
            note: '',
            restSec: pe.restSec,
            targetReps: pe.targetReps,
            snapshot: { nameDe: e.nameDe, nameEn: e.nameEn, muscleGroup: e.muscleGroup, category: e.category, trackingType: e.trackingType },
            createdAt: s0,
            updatedAt: s0,
          });
          for (let j = 0; j < pe.targetSets; j++) {
            const w = e.trackingType === 'weight_reps' ? Math.round((30 + k * 6 + prog * 1.4) / 2.5) * 2.5 : null,
              r = e.trackingType === 'duration' ? null : 8 + Math.floor(rnd() * 4),
              at = s0 + (k * 9 + j * 3) * 6e4;
            S.push({
              id: we + 's' + j,
              workoutId: id,
              workoutExerciseId: we,
              exerciseId: e.id,
              order: j,
              kind: 'normal',
              weight: w,
              reps: r,
              holdSec: r ? null : 45,
              completed: 1,
              completedAt: at,
              timerStartedAt: null,
              timerPausedMs: 0,
              durationSec: 40,
              createdAt: at,
              updatedAt: at,
            });
            sets++;
            reps += r ?? 0;
            vol += (w ?? 0) * (r ?? 0);
            if (w && w > (best[e.id] ?? 0)) {
              if (best[e.id]) {
                R.push({
                  id: 'r' + we + j,
                  exerciseId: e.id,
                  type: 'weight',
                  value: w,
                  weight: w,
                  reps: r,
                  prevValue: best[e.id],
                  prevWeight: best[e.id],
                  prevReps: 8,
                  workoutId: id,
                  setId: we + 's' + j,
                  achievedAt: at,
                });
                pc++;
              }
              best[e.id] = w;
            }
          }
        });
        const dur = 3300 + Math.floor(rnd() * 1500);
        W.push({
          id,
          name: p.name,
          planId: p.id,
          status: 'completed',
          startedAt: s0,
          endedAt: s0 + dur * 1e3,
          pausedAt: null,
          pausedMs: 0,
          note: '',
          durationSec: dur,
          totalVolume: vol,
          totalSets: sets,
          totalReps: reps,
          prCount: pc,
          createdAt: s0,
          updatedAt: s0,
        });
      }
      await put('workouts', W);
      await put('workoutExercises', WE);
      await put('sets', S);
      await put('records', R);
      const M = [],
        F = [],
        SL = [],
        WA = [],
        CA = [],
        HL = [];
      const m = (metric, date, value) => M.push({ id: `manual:${metric}:${date}`, source: 'manual', metric, date, value, kind: 'manual', importedAt: now });
      const meals = [
        ['breakfast', 'Haferflocken mit Beeren', { kcal: 360, protein: 14, carbs: 58, fat: 8, fiber: 9, sugar: 12, satFat: 2, salt: 0.1 }, 150],
        ['lunch', 'Hähnchen mit Reis', { kcal: 150, protein: 14, carbs: 18, fat: 3, fiber: 1, sugar: 1, satFat: 1, salt: 0.6 }, 480],
        ['dinner', 'Lachs mit Kartoffeln und grünem Gemüse', { kcal: 130, protein: 9, carbs: 11, fat: 6, fiber: 2, sugar: 1, satFat: 1, salt: 0.4 }, 450],
        ['snack', 'Skyr', { kcal: 63, protein: 11, carbs: 4, fat: 0.2, fiber: 0, sugar: 4, satFat: 0.1, salt: 0.1 }, 300],
      ];
      const H = [
        ['Lesen', '📖', 'indigo', null, 1],
        ['Schritte', '👟', 'teal', 'steps', 1],
        ['Kein Handy im Bett', '📵', 'rose', null, 1],
        ['Dehnen', '🧘', 'lime', null, 2],
      ].map(([name, emoji, color, auto, target], k) => ({
        id: 'h' + k,
        name,
        emoji,
        color,
        days: [0, 1, 2, 3, 4, 5, 6],
        target,
        auto,
        order: k,
        archivedAt: null,
        createdAt: now - weeks * 7 * D,
        updatedAt: now,
      }));
      for (let i = weeks * 7; i >= 0; i--) {
        const t = now - i * D,
          x = day(t);
        m('steps', x, Math.round(5500 + rnd() * 7500));
        m('active_kcal', x, Math.round(250 + rnd() * 350));
        m('distance_m', x, Math.round(4000 + rnd() * 5000));
        if (i % 3 === 0) m('weight_kg', x, +(84.5 - (weeks * 7 - i) * 0.045 + rnd() * 0.6).toFixed(1));
        meals.forEach(([meal, name, basis, a], k) => {
          if (i === 0 && k > 1) return;
          F.push({
            id: x + k,
            date: x,
            meal,
            kind: 'food',
            refId: 'f' + k,
            name,
            brand: '',
            amount: Math.round(a * (0.85 + rnd() * 0.3)),
            basis,
            unit: 'g',
            source: 'custom',
            incomplete: false,
            createdAt: t,
            updatedAt: t,
          });
        });
        const tot = Math.round(390 + rnd() * 110);
        SL.push({
          id: 's' + x,
          date: x,
          totalMin: tot,
          inBedMin: tot + 25,
          awakeMin: 20,
          remMin: Math.round(tot * 0.22),
          coreMin: Math.round(tot * 0.6),
          deepMin: Math.round(tot * 0.18),
          bedtime: '23:10',
          waketime: '06:50',
          score: Math.round(65 + rnd() * 30),
          source: 'manual',
          createdAt: t,
          updatedAt: t,
        });
        WA.push({ date: x, ml: Math.round(1200 + rnd() * 1500), updatedAt: t });
        if (i % 6 === 2)
          CA.push({
            id: 'c' + x,
            date: x,
            kind: ['run', 'bike', 'hike'][i % 3],
            minutes: 35 + Math.round(rnd() * 40),
            km: +(5 + rnd() * 5).toFixed(1),
            kcal: 420,
            note: '',
            createdAt: t,
          });
        H.forEach((h) => {
          if (!h.auto && rnd() < 0.75 && !(i === 0 && h.id !== 'h0')) HL.push({ id: h.id + ':' + x, habitId: h.id, date: x, count: h.target, updatedAt: t });
        });
      }
      await put('healthMetrics', M);
      await put('foodLog', F);
      await put('sleepEntries', SL);
      await put('water', WA);
      await put('cardio', CA);
      await put('habits', H);
      await put('habitLogs', HL);
      await put(
        'foods',
        meals.map(([, name, per100], k) => ({
          id: 'f' + k,
          name,
          brand: '',
          barcode: null,
          per100,
          unit: 'g',
          servingSize: null,
          source: 'custom',
          sourceUrl: null,
          incomplete: false,
          favorite: k === 0 ? 1 : 0,
          useCount: 20,
          lastUsedAt: now,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
        })),
      );
      d.close();
    },
    { weeks, theme },
  );
  await page.goto(base);
  await page.getByRole('navigation', { name: 'Hauptnavigation' }).last().waitFor();
  return { b, ctx, page, errors };
}
