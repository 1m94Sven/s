import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import clsx from 'clsx';
import { Link } from 'react-router-dom';
import { Navigation, Plus, Timer, Trash2 } from 'lucide-react';
import { RouteSheet } from './RouteSheet';
import { db } from '@/db/db';
import type { CardioKind, CardioSession } from '@/db/types';
import { Sheet } from '@/components/ui/Sheet';
import { Button } from '@/components/ui/Button';
import { SectionTitle } from '@/components/ui/PageHeader';
import { ShowMore, useShowMore } from '@/components/ui/ShowMore';
import { useFeedback } from '@/components/ui/Feedback';
import { useLatestWeight } from '@/components/nutrition/shared';
import { dayKey, relativeDayShort, addDays } from '@/lib/day';
import { fmtNumber } from '@/lib/units';
import { CARDIO_KINDS, cardioKcal, cardioKind, pace } from './model';
import { addCardio, deleteCardio } from './repo';

const num = (s: string) => {
  const n = Number(s.replace(',', '.'));
  return s.trim() === '' || !Number.isFinite(n) ? null : n;
};

/** Log a cardio session (walk, hike, run, bike, swim). */
export function CardioSheet({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved?: () => void }) {
  const { toast } = useFeedback();
  const weight = useLatestWeight();
  const [kind, setKind] = useState<CardioKind>('hike');
  const [minutes, setMinutes] = useState('');
  const [km, setKm] = useState('');
  const [day, setDay] = useState<'today' | 'yesterday'>('today');
  const [busy, setBusy] = useState(false);
  const m = num(minutes);
  const k = num(km);
  const kcal = m ? cardioKcal(kind, m, weight.kg) : null;
  const p = kind !== 'swim' && kind !== 'bike' ? pace(m ?? 0, k) : null;
  const save = async () => {
    setBusy(true);
    try {
      const s = await addCardio({ kind, minutes: m ?? 0, km: k, weightKg: weight.kg, date: day === 'today' ? dayKey() : addDays(dayKey(), -1) });
      toast(`${cardioKind(s.kind).label} gespeichert${s.km ? ` – ${fmtNumber(s.km, 1)} km` : ''}`, 'success');
      setMinutes('');
      setKm('');
      onSaved?.();
      onClose();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title="Ausdauer eintragen">
      <div className="space-y-4" data-testid="cardio-sheet">
        <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Art">
          {CARDIO_KINDS.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={kind === c.id}
              onClick={() => setKind(c.id)}
              className={clsx('rounded-2xl px-2 py-2.5 text-center text-[12.5px] font-semibold transition', kind === c.id ? 'bg-area-move/15 text-fg ring-2 ring-area-move' : 'bg-elevated text-muted')}
            >
              <div className="text-[20px] leading-none" aria-hidden>
                {c.emoji}
              </div>
              <div className="mt-1">{c.label}</div>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-muted">Dauer (Minuten)</span>
            <input className="field num" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="z. B. 45" aria-label="Dauer in Minuten" />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-muted">Strecke (km, optional)</span>
            <input className="field num" inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} placeholder="z. B. 10,5" aria-label="Strecke in km" />
          </label>
        </div>
        <div className="flex gap-1.5" role="radiogroup" aria-label="Tag">
          {(['today', 'yesterday'] as const).map((d) => (
            <button key={d} type="button" role="radio" aria-checked={day === d} onClick={() => setDay(d)} className={clsx('flex-1 rounded-full py-2 text-[12.5px] font-semibold', day === d ? 'bg-fg text-bg' : 'bg-elevated text-muted')}>
              {d === 'today' ? 'Heute' : 'Gestern'}
            </button>
          ))}
        </div>
        <p className="min-h-[18px] text-[12px] text-muted">
          {kcal ? `≈ ${fmtNumber(kcal)} kcal verbrannt` : weight.kg ? '' : 'Mit eingetragenem Gewicht schätzen wir die verbrannten kcal.'}
          {p ? ` · Tempo ${p}` : ''}
        </p>
        <p className="text-[11.5px] text-muted" data-testid="cardio-manual-hint">
          Von Hand eingetragene Einheiten zählen für Kalorien und Verlauf, aber nicht für Kettlis Challenges –{' '}
          <Link to="/track" className="font-semibold text-fg underline">
            Strecke aufzeichnen
          </Link>
          .
        </p>
        <Button variant="primary" block size="lg" disabled={busy || !m} onClick={() => void save()}>
          Speichern
        </Button>
      </div>
    </Sheet>
  );
}

/** List of the last cardio sessions with a button to add one. */
export function CardioSection({ openInitially = false }: { openInitially?: boolean }) {
  const [open, setOpen] = useState(openInitially);
  const [route, setRoute] = useState<CardioSession | null>(null);
  const { confirm } = useFeedback();
  const list = useLiveQuery(() => db.cardio.orderBy('date').reverse().limit(200).toArray(), []);
  const more = useShowMore(list, 5);
  const week = useLiveQuery(async () => (await db.cardio.where('date').aboveOrEqual(addDays(dayKey(), -6)).toArray()).reduce((t, c) => ({ min: t.min + c.minutes, km: t.km + (c.km ?? 0) }), { min: 0, km: 0 }), []);
  return (
    <>
      <SectionTitle
        area="move"
        action={
          <div className="flex gap-1.5">
            <Link to="/track" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-elevated px-3.5 text-[12.5px] font-semibold hover:bg-line" data-testid="gps-link">
              <Navigation size={14} /> GPS
            </Link>
            <Button size="sm" icon={<Plus size={15} />} onClick={() => setOpen(true)}>
              Einheit
            </Button>
          </div>
        }
      >
        Ausdauer
      </SectionTitle>
      <div className="card p-3.5" data-testid="cardio-list">
        {week && (week.min > 0 || week.km > 0) && (
          <div className="mb-2 flex gap-4 text-[12px] text-muted">
            <span>
              Letzte 7 Tage: <b className="num text-fg">{fmtNumber(week.min)} Min.</b>
            </span>
            {week.km > 0 && (
              <span>
                <b className="num text-fg">{fmtNumber(week.km, 1)} km</b>
              </span>
            )}
          </div>
        )}
        {!list?.length ? (
          <button onClick={() => setOpen(true)} className="flex w-full items-center gap-3 py-2 text-left" aria-label="Ausdauer-Einheit hinzufügen">
            <span className="chip chip-move h-10 w-10 shrink-0 rounded-xl">
              <Timer size={18} />
            </span>
            <span className="text-[12.5px] text-muted">Spaziergang, Wanderung, Lauf, Radtour oder Schwimmen hinzufügen – zählt für Kettlis Aufgaben und Challenges.</span>
          </button>
        ) : (
          <ul className="divide-y divide-line/60">
            {more.rows.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2">
                <span className="text-[20px]" aria-hidden>
                  {cardioKind(c.kind).emoji}
                </span>
                <button className="min-w-0 flex-1 text-left disabled:cursor-default" disabled={!c.gps} onClick={() => setRoute(c)} aria-label={c.gps ? `${cardioKind(c.kind).label}: Route ansehen` : undefined}>
                  <div className="text-[13.5px] font-semibold">
                    {cardioKind(c.kind).label}
                    {c.km ? ` · ${fmtNumber(c.km, 1)} km` : ''}
                    {c.gps && <span className="ml-1.5 rounded-full bg-area-move/15 px-1.5 py-0.5 align-middle text-[9.5px] font-bold text-area-move">GPS</span>}
                  </div>
                  <div className="text-[11.5px] text-muted">
                    {relativeDayShort(c.date)} · {c.minutes} Min.{c.kcal ? ` · ≈ ${fmtNumber(c.kcal)} kcal` : ''}
                  </div>
                </button>
                <button
                  className="grid h-8 w-8 place-items-center rounded-full text-subtle hover:bg-elevated hover:text-bad"
                  aria-label={`${cardioKind(c.kind).label} löschen`}
                  onClick={async () => {
                    if (await confirm({ title: 'Einheit löschen?', confirmLabel: 'Löschen', danger: true })) await deleteCardio(c.id);
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <ShowMore rest={more.rest} onClick={more.showAll} className="-mb-2" />
      </div>
      <CardioSheet open={open} onClose={() => setOpen(false)} />
      <RouteSheet session={route} onClose={() => setRoute(null)} />
    </>
  );
}
