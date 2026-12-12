import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db/db';
import { initDatabase } from '@/db/init';
import { cleanTrack, guessKind, haversine, thinTrack, trackStats, type TrackPoint } from '@/cardio/track';
import { addPoint, discardRecording, finishRecording, startRecording, summarize } from '@/cardio/recorder';
import { deleteCardio } from '@/cardio/repo';
import { exportJSON } from '@/db/repo/backup';

const M_PER_DEG = 111_195;
/** A straight line north at `kmh`, one point every `stepSec`, optionally climbing `climbPerPoint` metres. */
function line(kmh: number, minutes: number, stepSec = 5, climbPerPoint = 0, t0 = 1_700_000_000_000): TrackPoint[] {
  const ms = kmh / 3.6;
  const out: TrackPoint[] = [];
  for (let i = 0; i <= (minutes * 60) / stepSec; i++) {
    out.push([47 + (ms * stepSec * i) / M_PER_DEG, 8, t0 + i * stepSec * 1000, 400 + i * climbPerPoint, 8]);
  }
  return out;
}

describe('track maths', () => {
  it('haversine: one degree latitude ≈ 111 km', () => {
    expect(haversine([47, 8], [48, 8])).toBeGreaterThan(111_000);
    expect(haversine([47, 8], [48, 8])).toBeLessThan(111_400);
  });

  it('cleanTrack drops inaccurate points, time going backwards and GPS jumps', () => {
    const pts = line(5, 1, 10);
    const dirty: TrackPoint[] = [...pts.slice(0, 3), [pts[3][0], pts[3][1], pts[3][2], null, 200], [47.5, 8, pts[3][2] + 1000, null, 5], [pts[2][0], 8, pts[1][2], null, 5], ...pts.slice(4)];
    const clean = cleanTrack(dirty);
    expect(clean.length).toBe(pts.length - 1);
    expect(clean.every((p) => p[0] < 47.1)).toBe(true);
  });

  it('trackStats: distance, speed and climb of a 30-minute walk', () => {
    const s = trackStats(line(5, 30, 5, 1));
    expect(s.distanceM / 1000).toBeCloseTo(2.5, 1);
    expect(s.avgMs * 3.6).toBeCloseTo(5, 0);
    expect(s.maxMs * 3.6).toBeCloseTo(5, 0);
    expect(s.ascentM).toBeGreaterThan(300);
  });

  it('ascent ignores small altitude noise', () => {
    const pts = line(5, 10).map((p, i): TrackPoint => [p[0], p[1], p[2], 400 + (i % 2 ? 2 : 0), p[4]]);
    expect(trackStats(pts).ascentM).toBe(0);
  });

  it('standing still does not count as moving time', () => {
    const still: TrackPoint[] = Array.from({ length: 60 }, (_, i) => [47, 8, 1_700_000_000_000 + i * 5000, null, 5]);
    const s = trackStats(still);
    expect(s.movingSec).toBe(0);
    expect(s.avgMs).toBe(0);
  });

  it('guessKind: walk, hike, run, bike', () => {
    expect(guessKind(trackStats(line(5, 30))).kind).toBe('walk');
    expect(guessKind(trackStats(line(5, 120))).kind).toBe('hike'); // 10 km
    expect(guessKind({ avgMs: 4.5 / 3.6, maxMs: 1.5, distanceM: 3000, ascentM: 220 }).kind).toBe('hike');
    expect(guessKind(trackStats(line(10, 30))).kind).toBe('run');
    expect(guessKind(trackStats(line(22, 30))).kind).toBe('bike');
    expect(guessKind(trackStats(line(22, 30))).why).toMatch(/km\/h/);
  });

  it('thinTrack keeps start and end and far fewer points', () => {
    const pts = line(5, 30, 1);
    const thin = thinTrack(pts);
    expect(thin.length).toBeLessThan(pts.length / 4);
    expect(thin[0]).toEqual(pts[0]);
    expect(thin[thin.length - 1]).toEqual(pts[pts.length - 1]);
  });
});

describe('recorder', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await initDatabase();
  });

  it('records points, guesses the kind and saves cardio + route; deleting removes the route', async () => {
    await startRecording('auto');
    const pts = line(22, 20);
    for (const p of pts) void addPoint(p);
    // addPoint is queued: make sure all landed
    await addPoint(pts[pts.length - 1]);
    const again = (await db.tracks.get('live'))!;
    expect(again.points.length).toBeGreaterThanOrEqual(pts.length);
    expect(summarize(again).guess.kind).toBe('bike');

    const session = (await finishRecording({ weightKg: 80 }))!;
    expect(session.kind).toBe('bike');
    expect(session.km).toBeCloseTo(7.3, 0);
    expect(session.gps?.avgKmh).toBeCloseTo(22, 0);
    expect(session.kcal).toBeGreaterThan(0);
    expect(await db.tracks.get('live')).toBeUndefined();
    const route = await db.tracks.get(session.id);
    expect(route?.points.length).toBeGreaterThan(5);

    const backup = JSON.parse(await exportJSON());
    expect(JSON.stringify(backup)).toContain(session.id);

    await deleteCardio(session.id);
    expect(await db.tracks.get(session.id)).toBeUndefined();
  });

  it('a chosen kind wins over the guess; discard leaves nothing behind', async () => {
    await startRecording('hike');
    for (const p of line(5, 10)) await addPoint(p);
    const s = (await finishRecording({ weightKg: null }))!;
    expect(s.kind).toBe('hike');

    await startRecording('auto');
    await addPoint(line(5, 1)[0]);
    await discardRecording();
    expect(await db.tracks.get('live')).toBeUndefined();
    expect(await db.cardio.count()).toBe(1);
  });
});
