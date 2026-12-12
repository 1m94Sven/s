import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import clsx from 'clsx';
import { Pause, Play, ShieldCheck, Square, Trash2, Navigation } from 'lucide-react';
import { db } from '@/db/db';
import type { CardioKind, TrackRecord } from '@/db/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { useFeedback } from '@/components/ui/Feedback';
import { useNow } from '@/hooks/useData';
import { useLatestWeight } from '@/components/nutrition/shared';
import { formatHMS } from '@/lib/time';
import { fmtNumber } from '@/lib/units';
import { CARDIO_KINDS, cardioKind } from '@/cardio/model';
import { RouteMap } from '@/cardio/RouteMap';
import { continueRecording, discardRecording, elapsedMs, finishRecording, getStatus, onStatus, pauseRecording, startRecording, summarize, type RecorderStatus } from '@/cardio/recorder';
import { trackStats, type TrackPoint } from '@/cardio/track';
import { RouteList } from '@/cardio/RouteSheet';

const CHOICES: { id: CardioKind | 'auto'; label: string }[] = [
  { id: 'auto', label: 'Automatisch' },
  { id: 'hike', label: 'Wandern' },
  { id: 'walk', label: 'Spaziergang' },
  { id: 'run', label: 'Laufen' },
  { id: 'bike', label: 'Radfahren' },
];

function useRecorderStatus() {
  const [s, setS] = useState<RecorderStatus>(getStatus());
  useEffect(() => onStatus(setS), []);
  return s;
}

export default function TrackPage() {
  const live = useLiveQuery(async () => (await db.tracks.get('live')) ?? null, []);
  if (live === undefined) return <div className="page" />;
  return <div className="page">{live ? <Live live={live} /> : <Start />}</div>;
}

function Start() {
  const [kind, setKind] = useState<CardioKind | 'auto'>('auto');
  const [busy, setBusy] = useState(false);
  return (
    <>
      <PageHeader title="Strecke aufzeichnen" subtitle="Wandern, Laufen, Radfahren – mit GPS" area="move" />
      <section className="card p-4" data-testid="track-start">
        <div className="mb-2 text-[12.5px] font-semibold text-muted">Was machst du?</div>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Art der Aktivität">
          {CHOICES.map((c) => (
            <button
              key={c.id}
              role="radio"
              aria-checked={kind === c.id}
              onClick={() => setKind(c.id)}
              className={clsx('rounded-full px-3 py-1.5 text-[12.5px] font-semibold', kind === c.id ? 'bg-fg text-bg' : 'bg-elevated text-muted')}
            >
              {c.id !== 'auto' && <span aria-hidden>{cardioKind(c.id).emoji} </span>}
              {c.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11.5px] text-muted">
          {kind === 'auto' ? 'Am Ende erkennt heben am Tempo, ob du gewandert, gelaufen oder Rad gefahren bist – du kannst es noch ändern.' : `Wird als ${cardioKind(kind).label} gespeichert.`}
        </p>
        <Button
          variant="primary"
          size="lg"
          block
          className="mt-4"
          icon={<Play size={18} />}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await startRecording(kind);
            } finally {
              setBusy(false);
            }
          }}
        >
          Aufzeichnung starten
        </Button>
        <p className="mt-3 flex gap-2 rounded-2xl bg-elevated/70 p-3 text-[11.5px] leading-relaxed text-muted">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-good" />
          Deine Route wird nur auf diesem Gerät gespeichert und nicht hochgeladen. In der App läuft die Aufzeichnung auch mit ausgeschaltetem Bildschirm weiter (Android zeigt dazu eine Benachrichtigung).
        </p>
      </section>
      <RouteList />
    </>
  );
}

function Live({ live }: { live: TrackRecord }) {
  const nav = useNavigate();
  const { toast, confirm } = useFeedback();
  const weight = useLatestWeight();
  const status = useRecorderStatus();
  const now = useNow(!live.pausedAt, 1000);
  const points = live.points as TrackPoint[];
  const stats = useMemo(() => trackStats(points), [points]);
  const [ending, setEnding] = useState(false);
  const [choice, setChoice] = useState<CardioKind | null>(null);
  const ms = elapsedMs(live, now);
  // the page was opened after the app restarted: the recorder keeps running in the background
  useEffect(() => {
    if (!live.pausedAt && getStatus().state === 'idle') void startRecording(live.kind);
  }, [live.pausedAt, live.kind]);
  const sum = ending ? summarize(live) : null;
  const finalKind = choice ?? (live.kind !== 'auto' ? live.kind : sum?.guess.kind ?? 'walk');
  return (
    <>
      <PageHeader title={live.pausedAt ? 'Pausiert' : 'Aufzeichnung läuft'} subtitle={live.kind === 'auto' ? 'Art wird am Ende erkannt' : cardioKind(live.kind).label} area="move" />
      <section className="card p-4" data-testid="track-live">
        <div className="num text-center text-[44px] font-bold leading-none tracking-tight" data-testid="track-time">
          {formatHMS(ms)}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
          <Stat label="Strecke" value={`${fmtNumber(stats.distanceM / 1000, 2)} km`} testid="track-km" />
          <Stat label="Ø Tempo" value={stats.avgMs > 0 ? `${fmtNumber(stats.avgMs * 3.6, 1)} km/h` : '–'} />
          <Stat label="Höhenmeter" value={stats.ascentM != null ? `${stats.ascentM} m` : '–'} />
        </div>
        <div className="mt-3">
          <RouteMap points={points} height={170} />
        </div>
        <div className={clsx('mt-2 flex items-center gap-1.5 text-[11.5px]', status.state === 'error' ? 'text-bad' : 'text-muted')} data-testid="gps-status">
          <Navigation size={13} />
          {live.pausedAt
            ? 'Pausiert – es werden keine Punkte aufgezeichnet'
            : status.state === 'ok'
              ? `GPS aktiv · Genauigkeit ± ${status.accuracy} m · ${stats.points} Punkte`
              : status.state === 'error'
                ? status.message
                : 'Suche GPS-Signal …'}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {live.pausedAt ? (
            <Button size="lg" icon={<Play size={17} />} onClick={() => void continueRecording()}>
              Weiter
            </Button>
          ) : (
            <Button size="lg" icon={<Pause size={17} />} onClick={() => void pauseRecording()}>
              Pause
            </Button>
          )}
          <Button size="lg" variant="primary" icon={<Square size={16} />} onClick={() => setEnding(true)}>
            Beenden
          </Button>
        </div>
      </section>

      <Sheet open={ending} onClose={() => setEnding(false)} title="Aufzeichnung beenden">
        {sum && (
          <div data-testid="track-summary">
            <RouteMap points={sum.points} height={150} />
            <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
              <Stat label="Strecke" value={`${fmtNumber(sum.stats.distanceM / 1000, 2)} km`} />
              <Stat label="Dauer" value={`${sum.minutes} Min.`} />
              <Stat label="Höhenmeter" value={sum.stats.ascentM != null ? `${sum.stats.ascentM} m` : '–'} />
            </div>
            {live.kind === 'auto' && (
              <p className="mt-3 text-[12.5px]" data-testid="track-guess">
                Erkannt: <b>{cardioKind(sum.guess.kind).label}</b> <span className="text-muted">({sum.guess.why})</span>
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Speichern als">
              {CARDIO_KINDS.filter((k) => k.id !== 'other').map((k) => (
                <button key={k.id} role="radio" aria-checked={finalKind === k.id} onClick={() => setChoice(k.id)} className={clsx('rounded-full px-3 py-1.5 text-[12.5px] font-semibold', finalKind === k.id ? 'bg-fg text-bg' : 'bg-elevated text-muted')}>
                  {k.emoji} {k.label}
                </button>
              ))}
            </div>
            <Button
              variant="primary"
              block
              size="lg"
              className="mt-4"
              onClick={async () => {
                const s = await finishRecording({ kind: finalKind, weightKg: weight.kg });
                setEnding(false);
                if (s) {
                  toast(`${cardioKind(s.kind).label} gespeichert${s.km ? ` – ${fmtNumber(s.km, 2)} km` : ''}`, 'success');
                  nav('/activity');
                }
              }}
            >
              Speichern
            </Button>
            <button
              className="mt-2 flex w-full items-center justify-center gap-1.5 py-2 text-[12.5px] font-semibold text-bad"
              onClick={async () => {
                if (await confirm({ title: 'Aufzeichnung verwerfen?', text: 'Die Route wird gelöscht.', confirmLabel: 'Verwerfen', danger: true })) {
                  await discardRecording();
                  setEnding(false);
                }
              }}
            >
              <Trash2 size={14} /> Verwerfen
            </button>
          </div>
        )}
      </Sheet>
    </>
  );
}

function Stat({ label, value, testid }: { label: string; value: string; testid?: string }) {
  return (
    <div className="rounded-xl bg-elevated/70 px-2 py-2">
      <div className="text-[10.5px] text-muted">{label}</div>
      <div className="num text-[15px] font-bold" data-testid={testid}>
        {value}
      </div>
    </div>
  );
}

