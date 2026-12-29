import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { AlertCircle, BellRing, Check, ChevronRight, Clock, EyeOff, Pill, Plus, ShieldCheck, X } from 'lucide-react';
import type { Med } from '@/db/types';
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Empty } from '@/components/ui/Empty';
import { Toggle } from '@/components/ui/Toggle';
import { useFeedback } from '@/components/ui/Feedback';
import { useNow, useSettings } from '@/hooks/useData';
import { updateSettings } from '@/db/repo/settings';
import { dayKey, dayLong, relativeDayInlineKey } from '@/lib/day';
import { fmtNumber } from '@/lib/units';
import { vibrate } from '@/services/feedback';
import { OPEN_MIN, adherence, countdown, daysLeft, dosesOn, formOf, isLow, openDoses, planText, slots, upcoming, type Dose } from './model';
import { DoseCheck, MedChip } from './parts';
import { MedSheet } from './MedSheet';
import { setDose, takeNow } from './repo';
import { exactAlarms, isNative, reminderPermission, syncMedReminders, type Permission } from './notify';
import { useMeds } from './useMeds';

export default function MedsPage() {
  const data = useMeds();
  const now = useNow(true, 1000);
  const [sheet, setSheet] = useState<{ med: Med | null } | null>(null);
  if (!data) return <div className="page" />;
  const { meds, logs } = data;
  const today = dayKey(now);
  const open = openDoses(meds, logs, now);
  // open doses from before midnight stay on the list
  const list = [...open.filter((d) => d.date !== today), ...dosesOn(meds, logs, today, now).filter((d) => !d.extra)];
  const asNeeded = meds.filter((m) => !m.times.length);
  const rate = adherence(meds, logs, now);
  const planned = meds.some((m) => m.times.length && m.remind);

  return (
    <div className="page" data-testid="meds-page">
      <PageHeader
        title="Medikamente"
        subtitle={dayLong(today)}
        icon={<Pill size={17} />}
        area="body"
        actions={
          meds.length > 0 && (
            <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={() => setSheet({ med: null })}>
              Neu
            </Button>
          )
        }
      />

      {meds.length === 0 ? (
        <Empty
          icon={<Pill size={28} />}
          title="Keine Einnahme mehr vergessen"
          text="Lege Tabletten, Vitamine oder Supplements mit Uhrzeit an. heben zählt bis zur nächsten Einnahme herunter, erinnert dich und behält den Vorrat im Blick."
          action={
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => setSheet({ med: null })}>
              Medikament hinzufügen
            </Button>
          }
        />
      ) : (
        <>
          {(list.length > 0 || meds.some((m) => m.times.length)) && (
            <NextCard meds={meds} open={open} now={now} next={slots(upcoming(meds, logs, 8, now))[0]} list={list} rate={rate} />
          )}

          {list.length > 0 && (
            <>
              <SectionTitle>Heute</SectionTitle>
              <div className="space-y-2.5">
                {slots(list).map((s) => (
                  <section key={s.at} className={clsx('card overflow-hidden', s.doses.some((d) => d.status === 'due') && 'ring-2 ring-area-train/60')} data-testid="med-slot">
                    <div className="flex items-center gap-1.5 px-3.5 pt-2.5 text-[12px] font-semibold text-muted">
                      <Clock size={13} />
                      <span className="num">{s.time} Uhr</span>
                      {s.date !== today && <span className="font-medium text-subtle">· gestern</span>}
                    </div>
                    <div className="divide-y divide-line/50">
                      {s.doses.map((d) => (
                        <DoseRow key={d.id} dose={d} onEdit={() => setSheet({ med: d.med })} />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </>
          )}

          {asNeeded.length > 0 && (
            <>
              <SectionTitle>Bei Bedarf</SectionTitle>
              <div className="card divide-y divide-line/60">
                {asNeeded.map((m) => (
                  <NeedRow
                    key={m.id}
                    med={m}
                    last={Math.max(0, ...logs.filter((l) => l.medId === m.id && l.status === 'taken').map((l) => l.at))}
                    now={now}
                    onEdit={() => setSheet({ med: m })}
                  />
                ))}
              </div>
            </>
          )}

          <SectionTitle>Alle Medikamente</SectionTitle>
          <div className="card divide-y divide-line/60">
            {meds.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSheet({ med: m })}
                className="flex w-full items-center gap-3 px-3.5 py-3 text-left"
                aria-label={`${m.name} bearbeiten`}
              >
                <MedChip med={m} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-[14px] font-semibold leading-snug">{m.name}</span>
                  <span className="num block truncate text-[11.5px] text-muted">{planText(m)}</span>
                  {m.stock != null && (
                    <span className={clsx('num mt-0.5 flex items-center gap-1 text-[11.5px] font-medium', isLow(m) ? 'text-warn' : 'text-subtle')}>
                      {isLow(m) && <AlertCircle size={12} />}
                      Noch {fmtNumber(m.stock, m.stock % 1 ? 1 : 0)} {formOf(m.form).unit}
                      {daysLeft(m) != null && ` · reicht ${daysLeft(m) === 1 ? '1 Tag' : `${daysLeft(m)} Tage`}`}
                    </span>
                  )}
                </span>
                <ChevronRight size={16} className="shrink-0 text-subtle" />
              </button>
            ))}
          </div>
        </>
      )}

      {meds.length > 0 && <Reminders planned={planned} />}
      <p className="mt-4 px-2 text-center text-[11.5px] leading-relaxed text-subtle">
        heben erinnert dich, ersetzt aber keine ärztliche Beratung. Nimm nach einer vergessenen Einnahme nie einfach die doppelte Menge – frag im Zweifel deine Arztpraxis oder
        Apotheke.
      </p>
      <MedSheet open={!!sheet} onClose={() => setSheet(null)} editing={sheet?.med ?? null} count={meds.length} />
    </div>
  );
}

/** The timer: ring and countdown to the next dose, or what is open now. */
function NextCard({
  meds,
  open,
  next,
  now,
  list,
  rate,
}: {
  meds: Med[];
  open: Dose[];
  next?: ReturnType<typeof slots>[number];
  now: number;
  list: Dose[];
  rate: { taken: number; total: number } | null;
}) {
  const size = 118;
  const w = 10;
  const r = size / 2 - w / 2;
  const C = 2 * Math.PI * r;
  const due = open.length > 0;
  // the ring fills from the dose before (at most 24 h back) up to the next one
  const before = next ? Math.max(next.at - 86_400_000, ...list.filter((d) => d.at <= now).map((d) => d.at), ...meds.map((m) => (m.since < now ? Math.min(m.since, now) : 0))) : 0;
  const pct = due ? 1 : next ? Math.min(1, Math.max(0.02, (now - before) / Math.max(1, next.at - before))) : 1;
  const taken = list.filter((d) => d.status === 'taken').length;
  const doses = due ? open : (next?.doses ?? []);
  const color = doses[0]?.med.color ?? 'lime';
  const wait = next ? countdown(next.at - now) : '';
  const names = doses.map((d) => d.med.name).join(', ');
  return (
    <section className={`card chip-${color} flex items-center gap-4 p-4`} data-testid="med-next">
      <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--chip) / 0.16)" strokeWidth={w} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="rgb(var(--chip))"
            strokeWidth={w}
            strokeLinecap="round"
            strokeDasharray={`${pct * C} ${C}`}
            style={{ transition: 'stroke-dasharray .9s linear' }}
          />
        </svg>
        {due ? (
          <BellRing size={34} className="animate-pulse" style={{ color: 'rgb(var(--chip))' }} />
        ) : next ? (
          <span className="num text-center font-bold leading-tight tracking-[-0.02em]">
            {wait.includes(':') ? (
              <span className="text-[25px]">{wait}</span>
            ) : (
              wait.split(/(?<=\.) /).map((x) => (
                <span key={x} className="block text-[17px]">
                  {x}
                </span>
              ))
            )}
          </span>
        ) : (
          <Check size={38} strokeWidth={2.6} style={{ color: 'rgb(var(--chip))' }} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[12px] font-semibold text-muted">{due ? 'Jetzt fällig' : next ? 'Nächste Einnahme' : 'Für heute fertig'}</div>
        {doses.length > 0 && <div className="line-clamp-2 text-[17px] font-bold leading-snug tracking-[-0.01em]">{names}</div>}
        {!due && next && (
          <div className="num text-[12.5px] text-muted">
            {relativeDayInlineKey(next.date, dayKey(now))} um {next.time} Uhr
          </div>
        )}
        {due && (
          <Button
            variant="primary"
            size="sm"
            className="mt-2"
            icon={<Check size={15} strokeWidth={3} />}
            onClick={async () => {
              vibrate([12, 40, 18]);
              for (const d of open) await setDose(d.med.id, d.date, d.time, 'taken');
            }}
          >
            {open.length > 1 ? 'Alle genommen' : 'Genommen'}
          </Button>
        )}
        {!due && list.length > 0 && (
          <div className="num mt-1.5 text-[12px] text-subtle">
            Heute {taken} von {list.length}
            {rate && ` · Woche ${Math.round((rate.taken / rate.total) * 100)} %`}
          </div>
        )}
      </div>
    </section>
  );
}

const STATUS: Record<Dose['status'], string> = { taken: 'Genommen', skipped: 'Ausgelassen', due: 'Jetzt fällig', upcoming: '', missed: 'Verpasst' };

function DoseRow({ dose, onEdit }: { dose: Dose; onEdit: () => void }) {
  const { med, status } = dose;
  const done = status === 'taken' || status === 'skipped';
  const sub = [med.dose, med.note].filter(Boolean).join(' · ');
  return (
    <div className="flex items-center gap-2 py-2.5 pl-3.5 pr-3" data-testid="dose-row" data-status={status}>
      <button type="button" onClick={onEdit} className={clsx('flex min-w-0 flex-1 items-center gap-3 text-left', done && 'opacity-75')} aria-label={`${med.name} öffnen`}>
        <MedChip med={med} />
        <span className="min-w-0 flex-1">
          <span className="block break-words text-[14px] font-semibold leading-snug">{med.name}</span>
          {sub && <span className="block text-[12px] leading-snug text-muted">{sub}</span>}
          {STATUS[status] && (
            <span
              className={clsx(
                'block text-[11.5px] font-semibold',
                status === 'taken' ? 'text-good' : status === 'due' ? 'text-area-train' : status === 'missed' ? 'text-warn' : 'text-subtle',
              )}
            >
              {STATUS[status]}
            </span>
          )}
        </span>
      </button>
      {status !== 'taken' && (
        <button
          type="button"
          onClick={() => void setDose(med.id, dose.date, dose.time, status === 'skipped' ? null : 'skipped')}
          className={clsx('grid h-11 w-10 shrink-0 place-items-center rounded-full', status === 'skipped' ? 'bg-elevated text-fg' : 'text-subtle')}
          aria-pressed={status === 'skipped'}
          aria-label={`${med.name} um ${dose.time} Uhr auslassen`}
        >
          <X size={17} />
        </button>
      )}
      <DoseCheck dose={dose} />
    </div>
  );
}

function NeedRow({ med, last, now, onEdit }: { med: Med; last: number; now: number; onEdit: () => void }) {
  const { toast } = useFeedback();
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center gap-3 py-2.5 pl-3.5 pr-3">
      <button type="button" onClick={onEdit} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`${med.name} öffnen`}>
        <MedChip med={med} />
        <span className="min-w-0 flex-1">
          <span className="block break-words text-[14px] font-semibold leading-snug">{med.name}</span>
          <span className="block truncate text-[12px] text-muted">{last ? `Zuletzt vor ${ago(now - last)}` : 'Diese Woche nicht genommen'}</span>
        </span>
      </button>
      <Button
        size="sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setTimeout(() => setBusy(false), 1200); // no accidental double entry
          vibrate([12, 40, 18]);
          const { date, time } = await takeNow(med.id);
          toast(`${med.name} eingetragen`, 'success', { label: 'Rückgängig', onClick: () => void setDose(med.id, date, time, null) });
        }}
      >
        Genommen
      </Button>
    </div>
  );
}

function ago(ms: number): string {
  const min = Math.floor(ms / 60_000);
  if (min < 1) return 'weniger als 1 Min.';
  if (min < 60) return `${min} Min.`;
  if (min < 48 * 60) return `${Math.floor(min / 60)} Std. ${min % 60 ? `${min % 60} Min.` : ''}`.trim();
  return `${Math.floor(min / 1440)} Tagen`;
}

function Reminders({ planned }: { planned: boolean }) {
  const { medPrivate } = useSettings();
  const [perm, setPerm] = useState<Permission | null>(null);
  const [exact, setExact] = useState(true);
  useEffect(() => {
    void reminderPermission()
      .then(setPerm)
      .catch(() => setPerm('unsupported'));
    void exactAlarms().then(setExact);
  }, []);
  const native = isNative();
  return (
    <>
      <SectionTitle>Erinnerungen</SectionTitle>
      <div className="card divide-y divide-line/60">
        {planned && (
          <div className="flex items-start gap-3 px-3.5 py-3">
            <BellRing size={17} className="mt-0.5 shrink-0 text-area-train" />
            <div className="min-w-0 flex-1 text-[12.5px] leading-relaxed text-muted">
              {native
                ? perm === 'granted'
                  ? 'heben erinnert dich zur eingestellten Zeit – auch wenn die App geschlossen ist – und nach 15 Minuten noch einmal.'
                  : 'Erlaube Mitteilungen, damit heben dich auch bei geschlossener App erinnert.'
                : 'Im Browser erinnert dich heben nur, solange die Seite geöffnet ist. Erinnerungen bei geschlossener App gibt es in der heben-App fürs Handy.'}
              {perm === 'denied' && (
                <span className="mt-1 block font-semibold text-warn">Mitteilungen sind blockiert. Du kannst sie in den Einstellungen deines Geräts erlauben.</span>
              )}
              {perm === 'prompt' && (
                <Button size="sm" className="mt-2 flex" onClick={async () => setPerm(await reminderPermission(true))}>
                  Mitteilungen erlauben
                </Button>
              )}
              {native && perm === 'granted' && !exact && (
                <Button size="sm" className="mt-2 flex" onClick={async () => setExact(await exactAlarms(true))}>
                  Pünktliche Wecker erlauben
                </Button>
              )}
            </div>
          </div>
        )}
        <div className="flex items-center gap-3 px-3.5 py-3">
          <EyeOff size={17} className="shrink-0 text-muted" />
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-semibold">Namen verbergen</div>
            <div className="text-[11.5px] text-muted">Mitteilungen zeigen nur „Zeit für deine Einnahme“</div>
          </div>
          <Toggle checked={!!medPrivate} onChange={(v) => void updateSettings({ medPrivate: v }).then(syncMedReminders)} label="Namen verbergen" />
        </div>
        <div className="flex items-start gap-3 px-3.5 py-3 text-[12.5px] leading-relaxed text-muted">
          <ShieldCheck size={17} className="mt-0.5 shrink-0 text-good" />
          <span>
            Deine Medikamente bleiben auf diesem Gerät. Sie sind nur in deinem eigenen{' '}
            <Link to="/settings" className="font-semibold underline">
              Backup
            </Link>{' '}
            enthalten. Nach {OPEN_MIN / 60} Stunden zählt eine offene Einnahme als verpasst.
          </span>
        </div>
      </div>
    </>
  );
}
