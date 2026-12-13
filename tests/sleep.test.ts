import { describe, expect, it } from 'vitest';
import { analyzeSleep, parseDuration, parseSleepText, spanMinutes } from '@/sleep/parse';

describe('sleep screenshot parsing', () => {
  it('durations in many notations', () => {
    expect(parseDuration('7 Std. 12 Min.')).toBe(432);
    expect(parseDuration('7 Std.')).toBe(420);
    expect(parseDuration('7h 12m')).toBe(432);
    expect(parseDuration('7 hr 5 min')).toBe(425);
    expect(parseDuration('6:45 h')).toBe(405);
    expect(parseDuration('58 Min.')).toBe(58);
    expect(parseDuration('7 hours 30 minutes')).toBe(450);
    expect(parseDuration('kein wert')).toBeNull();
  });

  it('Apple Health (German), stages view – label and value on separate lines', () => {
    const text = `Schlaf
Phasen
ZEIT IM BETT
8 Std. 3 Min.
ZEIT IM SCHLAF
7 Std. 41 Min.
23:12 – 07:15
Wach
22 Min.
REM
1 Std. 46 Min.
Kern
4 Std. 31 Min.
Tief
1 Std. 24 Min.`;
    const p = parseSleepText(text);
    expect(p).toMatchObject({ inBedMin: 483, totalMin: 461, awakeMin: 22, remMin: 106, coreMin: 271, deepMin: 84, bedtime: '23:12', waketime: '07:15' });
  });

  it('Apple Health (English), same line', () => {
    const p = parseSleepText(`TIME ASLEEP 6 hr 52 min
Awake 31 min
REM 1 hr 22 min
Core 4 hr 2 min
Deep 1 hr 28 min
11:48 PM`);
    expect(p).toMatchObject({ totalMin: 412, awakeMin: 31, remMin: 82, coreMin: 242, deepMin: 88 });
  });

  it('other apps: "Leichter Schlaf / Tiefschlaf / Schlafdauer"', () => {
    const p = parseSleepText(`Schlafdauer 7h 05m
Tiefschlaf 1h 10m
Leichter Schlaf 4h 20m
REM-Schlaf 1h 35m
Wachphasen 18m
22:55 bis 06:18`);
    expect(p).toMatchObject({ totalMin: 425, deepMin: 70, coreMin: 260, remMin: 95, awakeMin: 18, bedtime: '22:55', waketime: '06:18' });
    expect(p.inBedMin).toBe(443); // derived: asleep + awake
  });

  it('noisy OCR: O instead of 0, stray pipes, no total → total from stages', () => {
    const p = parseSleepText(`| Wach  1O Min. |
REM | 1 Std. 3O Min.
Kern 4 Std. l5 Min.
Tief 5O Min.`);
    expect(p).toMatchObject({ awakeMin: 10, remMin: 90, coreMin: 255, deepMin: 50 });
    expect(p.totalMin).toBe(90 + 255 + 50);
  });

  it('only a time range and awake time', () => {
    const p = parseSleepText('Gestern 23:30 - 06:30\nWach 20 Min.');
    expect(spanMinutes('23:30', '06:30')).toBe(420);
    expect(p).toMatchObject({ inBedMin: 420, totalMin: 400 });
  });

  it('nothing recognisable', () => {
    const p = parseSleepText('Einstellungen\nBenachrichtigungen');
    expect(p.totalMin).toBeNull();
    expect(p.found).toEqual([]);
  });
});

describe('sleep analysis', () => {
  it('good night → high score, praise', () => {
    const a = analyzeSleep({ totalMin: 470, inBedMin: 495, awakeMin: 25, remMin: 105, coreMin: 270, deepMin: 95, bedtime: '22:50', waketime: '07:05' });
    expect(a.score).toBeGreaterThanOrEqual(90);
    expect(a.label).toBe('Sehr gut');
    expect(a.tips[0]).toMatch(/Regeneration/);
  });

  it('short, fragmented night → low score with concrete tips', () => {
    const a = analyzeSleep({ totalMin: 330, inBedMin: 430, awakeMin: 100, remMin: 50, coreMin: 250, deepMin: 30, bedtime: '00:45', waketime: '07:55' });
    expect(a.score).toBeLessThan(55);
    expect(a.efficiency).toBeCloseTo(330 / 430, 2);
    expect(a.tips.join(' ')).toMatch(/früher ins Bett/);
    expect(a.tips).toHaveLength(3);
    expect(a.summary[0]).toMatch(/5 Std\. 30 Min\. geschlafen – unter/);
  });

  it('score without stages uses duration (and efficiency) only', () => {
    expect(analyzeSleep({ totalMin: 480, inBedMin: null, awakeMin: null, remMin: null, coreMin: null, deepMin: null, bedtime: null, waketime: null }).score).toBe(100);
  });
});
