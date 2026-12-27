import { useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import clsx from 'clsx';
import { Camera, Check, ImageUp, Lightbulb, Moon, PencilLine, ShieldCheck, Trash2 } from 'lucide-react';
import { db } from '@/db/db';
import type { SleepEntry } from '@/db/types';
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { useFeedback } from '@/components/ui/Feedback';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { ShowMore, useShowMore } from '@/components/ui/ShowMore';
import { Segmented } from '@/components/ui/Segmented';
import { BarTrend } from '@/components/charts/Charts';
import { addDays, dayKey, dayLabel, lastNDays, relativeDayShort } from '@/lib/day';
import { fmtNumber } from '@/lib/units';
import { analyzeSleep, fmtMin, parseSleepText, type SleepValues } from '@/sleep/parse';
import { deleteSleep, saveSleep, validateSleep } from '@/sleep/repo';

type Form = { date: string; total: string; inBed: string; awake: string; rem: string; core: string; deep: string; bedtime: string; waketime: string };
/** a new form – built when needed, so the date is right even if the app stayed open overnight */
const empty = (): Form => ({ date: dayKey(), total: '', inBed: '', awake: '', rem: '', core: '', deep: '', bedtime: '', waketime: '' });

/** "7:41", "7h 41", "7,5" (hours) or "461" (minutes) → minutes */
export function parseHm(s: string): number | null {
  const t = s.trim().toLowerCase().replace(/\s+/g, '');
  if (!t) return null;
  let m = /^(\d{1,2})[:h.](\d{1,2})m?(?:in)?$/.exec(t);
  if (m) return +m[1] * 60 + +m[2];
  m = /^(\d{1,2}),(\d)$/.exec(t);
  if (m) return Math.round((+m[1] + +m[2] / 10) * 60);
  m = /^(\d{1,3})(?:min|m)?$/.exec(t);
  if (m) return +m[1] <= 16 ? +m[1] * 60 : +m[1];
  return null;
}
const hm = (min: number | null) => (min == null ? '' : `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, '0')}`);
const time = (s: string) => (/^([01]?\d|2[0-3]):[0-5]\d$/.test(s.trim()) ? s.trim().padStart(5, '0') : null);

function toValues(f: Form): SleepValues | null {
  const total = parseHm(f.total);
  if (total == null) return null;
  return { totalMin: total, inBedMin: parseHm(f.inBed), awakeMin: parseHm(f.awake), remMin: parseHm(f.rem), coreMin: parseHm(f.core), deepMin: parseHm(f.deep), bedtime: time(f.bedtime), waketime: time(f.waketime) };
}

export default function SleepPage() {
  const { toast } = useFeedback();
  const entries = useLiveQuery(() => db.sleepEntries.orderBy('date').reverse().limit(365).toArray(), []);
  const more = useShowMore(entries, 7);
  const [range, setRange] = useState<'14' | '30' | '90'>('14');
  const chart = useMemo(() => {
    const by = new Map((entries ?? []).map((e) => [e.date, e.totalMin]));
    return lastNDays(Number(range)).map((k) => ({ label: dayLabel(k), value: by.has(k) ? Math.round((by.get(k)! / 60) * 10) / 10 : null }));
  }, [entries, range]);
  const [form, setForm] = useState<Form | null>(null);
  const [found, setFound] = useState<string[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const values = form ? toValues(form) : null;
  const analysis = useMemo(() => (values && !validateSleep(values) ? analyzeSleep(values) : null), [values]);
  const week = useMemo(() => {
    const since = addDays(dayKey(), -6);
    const xs = (entries ?? []).filter((e) => e.date >= since);
    return xs.length ? { n: xs.length, avg: xs.reduce((t, e) => t + e.totalMin, 0) / xs.length, score: Math.round(xs.reduce((t, e) => t + e.score, 0) / xs.length) } : null;
  }, [entries]);

  const onFile = async (file: File) => {
    setProgress(0);
    try {
      const { recognizeText } = await import('@/sleep/ocr');
      const text = await recognizeText(file, setProgress);
      const p = parseSleepText(text);
      setFound(p.found);
      setForm({ ...empty(), total: hm(p.totalMin), inBed: hm(p.inBedMin), awake: hm(p.awakeMin), rem: hm(p.remMin), core: hm(p.coreMin), deep: hm(p.deepMin), bedtime: p.bedtime ?? '', waketime: p.waketime ?? '' });
      if (p.totalMin == null) toast('Keine Schlafdauer erkannt – bitte Werte prüfen oder eintragen.', 'warn');
      else toast(`${p.found.length + (p.found.includes('times') ? 1 : 0)} Werte erkannt – bitte kurz prüfen`, 'success');
    } catch (e) {
      console.warn(e);
      toast('Der Screenshot konnte nicht gelesen werden. Du kannst die Werte auch eintragen.', 'error');
      setForm(empty());
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="page">
      <PageHeader title="Schlaf" subtitle="Screenshot rein – Auswertung raus" area="body" icon={<Moon size={16} />} />

      {!form && (
        <section className="card p-4">
          <div className="flex items-start gap-3">
            <span className="chip chip-indigo h-11 w-11 shrink-0 rounded-2xl">
              <ImageUp size={20} />
            </span>
            <div className="min-w-0">
              <div className="text-[14.5px] font-bold">Schlaf-Screenshot auswerten</div>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
                Z. B. Apple Health → Schlaf (Ansicht „Phasen“). Auch Samsung Health, Fitbit oder Garmin funktionieren, wenn Dauer und Phasen zu sehen sind.
              </p>
            </div>
          </div>
          {progress != null ? (
            <div className="mt-4" aria-live="polite">
              <div className="flex justify-between text-[12px] text-muted">
                <span>Text wird erkannt …</span>
                <span className="num">{Math.round(progress * 100)} %</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-elevated">
                <div className="chip-indigo nav-dot h-full rounded-full transition-[width] duration-300" style={{ width: `${Math.max(4, progress * 100)}%` }} />
              </div>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-2 [&>button]:whitespace-nowrap [&>button]:px-3">
              <Button variant="primary" icon={<Camera size={16} />} onClick={() => fileRef.current?.click()}>
                Screenshot
              </Button>
              <Button icon={<PencilLine size={16} />} onClick={() => (setFound([]), setForm(empty()))}>
                Selbst eintragen
              </Button>
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="Screenshot"
            data-testid="sleep-file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void onFile(f);
            }}
          />
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-subtle">
            <ShieldCheck size={13} /> Die Erkennung läuft komplett auf deinem Gerät. Der Screenshot wird nicht gespeichert.
          </p>
        </section>
      )}

      {form && (
        <>
          <section className="card p-4" data-testid="sleep-form">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-[14px] font-bold">{found.length ? 'Erkannte Werte – bitte prüfen' : 'Werte eintragen'}</div>
              <label className="text-[12px] text-muted">
                Nacht bis{' '}
                <input type="date" className="rounded-lg bg-elevated px-2 py-1 text-[12px]" value={form.date} max={dayKey()} onChange={(e) => setForm({ ...form, date: e.target.value || dayKey() })} aria-label="Datum" />
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Geschlafen" value={form.total} onChange={(v) => setForm({ ...form, total: v })} hit={found.includes('total')} big />
              <Field label="Im Bett" value={form.inBed} onChange={(v) => setForm({ ...form, inBed: v })} hit={found.includes('inBed')} />
              <Field label="Wach" value={form.awake} onChange={(v) => setForm({ ...form, awake: v })} hit={found.includes('awake')} />
              <Field label="REM" value={form.rem} onChange={(v) => setForm({ ...form, rem: v })} hit={found.includes('rem')} />
              <Field label="Kern / Leicht" value={form.core} onChange={(v) => setForm({ ...form, core: v })} hit={found.includes('core')} />
              <Field label="Tief" value={form.deep} onChange={(v) => setForm({ ...form, deep: v })} hit={found.includes('deep')} />
              <Field label="Eingeschlafen" value={form.bedtime} onChange={(v) => setForm({ ...form, bedtime: v })} hit={found.includes('times')} placeholder="23:15" />
              <Field label="Aufgewacht" value={form.waketime} onChange={(v) => setForm({ ...form, waketime: v })} hit={found.includes('times')} placeholder="07:00" />
            </div>
            <p className="mt-2 text-[11px] text-subtle">Dauer als Std:Min, z. B. 7:41. Grün markierte Felder wurden im Screenshot erkannt.</p>
          </section>

          {analysis && values && (
            <section className="card mt-2.5 p-4" data-testid="sleep-analysis">
              <div className="flex items-center gap-4">
                <ScoreRing score={analysis.score} />
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-muted">Schlaf-Score</div>
                  <div className="text-[19px] font-bold">{analysis.label}</div>
                  <div className="num text-[12.5px] text-muted">{fmtMin(values.totalMin)} geschlafen</div>
                </div>
              </div>
              <StageBar v={values} />
              <ul className="mt-3 space-y-1">
                {analysis.summary.map((s) => (
                  <li key={s} className="text-[12.5px] leading-snug text-muted">
                    {s}
                  </li>
                ))}
              </ul>
              <div className="mt-3 space-y-1.5 rounded-xl bg-elevated/70 p-3">
                {analysis.tips.map((t) => (
                  <p key={t} className="flex gap-2 text-[12.5px] leading-snug">
                    <Lightbulb size={14} className="mt-0.5 shrink-0 text-area-food" /> {t}
                  </p>
                ))}
              </div>
            </section>
          )}

          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button onClick={() => setForm(null)}>Abbrechen</Button>
            <Button
              variant="primary"
              icon={<Check size={16} />}
              disabled={!values}
              onClick={async () => {
                if (!values) return;
                try {
                  await saveSleep(form.date, values, found.length ? 'screenshot' : 'manual');
                  toast('Nacht gespeichert', 'success');
                  setForm(null);
                } catch (e) {
                  toast((e as Error).message, 'error');
                }
              }}
            >
              Speichern
            </Button>
          </div>
        </>
      )}

      {week && (
        <>
          <SectionTitle area="body">Letzte 7 Tage</SectionTitle>
          <div className="card grid grid-cols-3 gap-2 p-3.5 text-center">
            <Mini k="Ø Schlaf" v={fmtMin(week.avg)} />
            <Mini k="Ø Score" v={<AnimatedNumber value={week.score} />} />
            <Mini k="Nächte" v={String(week.n)} />
          </div>
        </>
      )}

      {(entries?.length ?? 0) >= 2 && (
        <>
          <SectionTitle
            area="body"
            action={
              <Segmented
                size="sm"
                value={range}
                onChange={setRange}
                options={[
                  { value: '14', label: '14 T' },
                  { value: '30', label: '30 T' },
                  { value: '90', label: '90 T' },
                ]}
                label="Zeitraum"
              />
            }
          >
            Schlafdauer
          </SectionTitle>
          <div className="card p-3.5" data-testid="sleep-chart">
            <BarTrend color="body" data={chart} fmt={(v) => fmtMin(Math.round(v * 60))} yFmt={(v) => `${fmtNumber(v, 1)} h`} goal={7} goalLabel="7 Std." height={170} />
            <p className="mt-2 text-[11px] text-subtle">Mindestens 7 Stunden gelten für Erwachsene als Richtwert.</p>
          </div>
        </>
      )}

      {!!entries?.length && (
        <>
          <SectionTitle area="body">Nächte</SectionTitle>
          <div className="stagger space-y-2">
            {more.rows.map((e) => (
              <HistoryRow key={e.id} e={e} />
            ))}
          </div>
          <ShowMore rest={more.rest} onClick={more.showAll} />
        </>
      )}
    </div>
  );
}

function Field({ label, value, onChange, hit, big, placeholder = '0:00' }: { label: string; value: string; onChange: (v: string) => void; hit?: boolean; big?: boolean; placeholder?: string }) {
  return (
    <label className={clsx('block', big && 'col-span-1')}>
      <span className="mb-1 block truncate text-[11px] font-semibold text-muted">{label}</span>
      <input
        className={clsx('field num px-2.5 py-2 text-center text-[14px] font-semibold', hit && value && 'ring-2 ring-good/50')}
        inputMode="text"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
      />
    </label>
  );
}

function ScoreRing({ score }: { score: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const col = score >= 85 ? 'rgb(var(--good))' : score >= 50 ? 'rgb(var(--c-food))' : 'rgb(var(--bad))';
  return (
    <svg width="76" height="76" viewBox="0 0 76 76" className="shrink-0" role="img" aria-label={`Score ${score}`}>
      <circle cx="38" cy="38" r={r} fill="none" stroke="rgb(var(--elevated))" strokeWidth="8" />
      <circle cx="38" cy="38" r={r} fill="none" stroke={col} strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(c * score) / 100} ${c}`} transform="rotate(-90 38 38)" style={{ transition: 'stroke-dasharray .8s cubic-bezier(.2,.9,.25,1)' }} />
      <text x="38" y="44" textAnchor="middle" className="num" style={{ fill: 'rgb(var(--fg))', fontSize: 19, fontWeight: 800 }}>
        {score}
      </text>
    </svg>
  );
}

const STAGE_COLORS = { awake: '#F59E0B', rem: '#60A5FA', core: '#818CF8', deep: '#4338CA' };
function StageBar({ v }: { v: SleepValues }) {
  const parts = [
    ['Wach', v.awakeMin, STAGE_COLORS.awake],
    ['REM', v.remMin, STAGE_COLORS.rem],
    ['Kern', v.coreMin, STAGE_COLORS.core],
    ['Tief', v.deepMin, STAGE_COLORS.deep],
  ].filter((p): p is [string, number, string] => p[1] != null && (p[1] as number) > 0);
  const sum = parts.reduce((t, p) => t + p[1], 0);
  if (!sum) return null;
  return (
    <div className="mt-4">
      <div className="flex h-3 overflow-hidden rounded-full">
        {parts.map(([l, m, c]) => (
          <div key={l} style={{ width: `${(m / sum) * 100}%`, background: c }} title={`${l} ${fmtMin(m)}`} />
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
        {parts.map(([l, m, c]) => (
          <span key={l} className="flex items-center gap-1 text-[11px] text-muted">
            <span className="h-2 w-2 rounded-full" style={{ background: c }} />
            {l} {fmtMin(m)}
          </span>
        ))}
      </div>
    </div>
  );
}

function Mini({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="num truncate text-[15px] font-bold">{v}</div>
      <div className="text-[10.5px] text-muted">{k}</div>
    </div>
  );
}

function HistoryRow({ e }: { e: SleepEntry }) {
  const { confirm } = useFeedback();
  const col = e.score >= 85 ? 'text-good' : e.score >= 50 ? 'text-area-food' : 'text-bad';
  return (
    <div className="card flex items-center gap-3 p-3">
      <span className={clsx('num w-9 text-center text-[17px] font-bold', col)}>{e.score}</span>
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-semibold">
          {relativeDayShort(e.date)} · {fmtMin(e.totalMin)}
        </div>
        <div className="truncate text-[11.5px] text-muted">
          {[e.bedtime && e.waketime ? `${e.bedtime}–${e.waketime}` : null, e.deepMin != null ? `Tief ${hm(e.deepMin)}` : null, e.remMin != null ? `REM ${hm(e.remMin)}` : null]
            .filter(Boolean)
            .join(' · ')}
        </div>
      </div>
      <button
        onClick={async () => (await confirm({ title: 'Eintrag löschen?', confirmLabel: 'Löschen', danger: true })) && void deleteSleep(e.id)}
        className="grid h-8 w-8 place-items-center rounded-full text-subtle hover:bg-elevated hover:text-bad"
        aria-label="Eintrag löschen"
      >
        <Trash2 size={15} />
      </button>
    </div>
  );
}
