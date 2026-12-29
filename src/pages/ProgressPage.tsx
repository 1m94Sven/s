import { useEffect, useMemo, useRef, useState } from 'react';
import { WheelField } from '@/components/ui/WheelPicker';
import { useLiveQuery } from 'dexie-react-hooks';
import clsx from 'clsx';
import { Bell, Camera, Columns2, Eye, Flag, ImagePlus, Images, Lock, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { db } from '@/db/db';
import type { ProgressEntry } from '@/db/types';
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { Segmented } from '@/components/ui/Segmented';
import { useFeedback } from '@/components/ui/Feedback';
import { dayKey, dayLabel, parseDay } from '@/lib/day';
import { fmtNumber, parseDecimal } from '@/lib/units';
import { useLatestWeight } from '@/components/nutrition/shared';
import {
  VIEW_LABEL,
  daysUntilDue,
  deleteEntry,
  getReminderDays,
  processPhoto,
  saveEntry,
  setReminderDays,
  setStartEntry,
  type PhotoView,
  type ProcessedPhoto,
} from '@/progress/repo';

const MOODS = ['😣', '😕', '😐', '🙂', '😄'];

/** object URL for a stored photo (thumb or full), revoked automatically */
function usePhotoUrl(photoId: string | undefined, kind: 'thumb' | 'full') {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let u: string | null = null;
    let alive = true;
    if (photoId)
      void db.progressPhotos.get(photoId).then((p) => {
        if (!p || !alive) return;
        u = URL.createObjectURL(new Blob([kind === 'thumb' ? p.thumb : p.full], { type: p.type }));
        setUrl(u);
      });
    return () => {
      alive = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [photoId, kind]);
  return url;
}

export default function ProgressPage() {
  const entries = useLiveQuery(() => db.progressEntries.orderBy('date').reverse().toArray(), []);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<ProgressEntry | null>(null);
  const [compare, setCompare] = useState<[string, string] | null>(null);
  const [reminder, setReminder] = useState(getReminderDays);
  const withPhotos = useMemo(() => (entries ?? []).filter((e) => e.photoIds.length), [entries]);
  const due = daysUntilDue(withPhotos[0]?.date ?? null, reminder);

  if (!entries) return <div className="page" />;
  const canCompare = withPhotos.length >= 2;
  const defaultPair = (): [string, string] => {
    const start = withPhotos.find((e) => e.isStart) ?? withPhotos[withPhotos.length - 1];
    const latest = withPhotos.find((e) => e.id !== start.id)!;
    return [start.id, latest.id];
  };

  return (
    <div className="page">
      <PageHeader
        title="Fortschritt"
        subtitle="Fotos & Notizen – nur auf deinem Gerät"
        area="body"
        icon={<Images size={16} />}
        actions={
          <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={() => setAdding(true)}>
            Eintrag
          </Button>
        }
      />

      {/* reminder */}
      <section className={clsx('chip-orange card flex items-center gap-3 p-3.5', due != null && due <= 0 && 'ring-2 ring-[rgb(var(--chip))]')}>
        <span className="chip chip-orange h-10 w-10 shrink-0 rounded-xl">
          <Bell size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[13.5px] font-semibold">{due == null ? 'Erinnerung aus' : due <= 0 ? 'Zeit für ein neues Fortschrittsfoto!' : `Nächstes Foto in ${due} ${due === 1 ? 'Tag' : 'Tagen'}`}</div>
          <div className="mt-1.5">
            <Segmented<string>
              size="sm"
              value={String(reminder)}
              onChange={(v) => {
                setReminder(+v);
                setReminderDays(+v);
              }}
              options={[
                { value: '7', label: '7 Tage' },
                { value: '14', label: '14 Tage' },
                { value: '30', label: '30 Tage' },
                { value: '0', label: 'Aus' },
              ]}
              label="Foto-Erinnerung"
            />
          </div>
        </div>
      </section>

      {canCompare && (
        <Button block className="mt-2.5" icon={<Columns2 size={16} />} onClick={() => setCompare(defaultPair())}>
          Vorher / Nachher vergleichen
        </Button>
      )}

      <SectionTitle area="body">Zeitleiste</SectionTitle>
      {entries.length === 0 ? (
        <div className="card p-5 text-center text-[13px] text-muted">
          <Camera className="mx-auto mb-2 text-subtle" size={24} />
          Mach heute dein erstes Foto – in ein paar Wochen wirst du froh darüber sein.
        </div>
      ) : (
        <div className="stagger grid grid-cols-2 gap-2.5">
          {entries.map((e) => (
            <EntryTile key={e.id} e={e} onOpen={() => setOpen(e)} />
          ))}
        </div>
      )}
      <p className="mt-3 flex items-center gap-1.5 px-1 text-[11px] text-subtle">
        <ShieldCheck size={13} /> Fotos bleiben auf diesem Gerät. Das JSON-Backup enthält nur die Notizen, nicht die Fotos.
      </p>

      <AddSheet open={adding} onClose={() => setAdding(false)} hasStart={entries.some((e) => e.isStart)} />
      <EntrySheet entry={open} onClose={() => setOpen(null)} onCompare={(id) => canCompare && setCompare([defaultPair()[0] === id ? defaultPair()[1] : defaultPair()[0], id])} />
      <CompareSheet pair={compare} entries={withPhotos} onClose={() => setCompare(null)} onChange={setCompare} />
    </div>
  );
}

function EntryTile({ e, onOpen }: { e: ProgressEntry; onOpen: () => void }) {
  const url = usePhotoUrl(e.photoIds[0], 'thumb');
  return (
    <button onClick={onOpen} className="card relative overflow-hidden text-left" aria-label={`Eintrag vom ${dayLabel(e.date)}`} data-testid="progress-entry">
      {e.photoIds.length ? (
        <div className="relative aspect-[3/4] bg-elevated">
          {url && <img src={url} alt="" className={clsx('h-full w-full object-cover', e.isStart && 'scale-110 blur-xl')} />}
          {e.isStart && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/25 text-white">
              <Lock size={20} />
              <span className="text-[11px] font-semibold">Startform</span>
            </div>
          )}
          {e.photoIds.length > 1 && <span className="absolute right-2 top-2 rounded-full bg-black/50 px-1.5 text-[10px] font-semibold text-white">{e.photoIds.length}</span>}
        </div>
      ) : (
        <div className="flex aspect-[3/4] items-center bg-elevated/60 p-3 text-[12.5px] italic leading-snug text-muted">„{e.note.slice(0, 120)}“</div>
      )}
      <div className="p-2.5">
        <div className="flex items-center justify-between text-[12.5px] font-semibold">
          <span>{dayLabel(e.date)}</span>
          {e.mood && <span>{MOODS[e.mood - 1]}</span>}
        </div>
        <div className="truncate text-[11px] text-muted">{[e.weightKg != null ? `${fmtNumber(e.weightKg, 1)} kg` : null, e.photoIds.length && e.note ? e.note : null].filter(Boolean).join(' · ') || ' '}</div>
      </div>
    </button>
  );
}

/* ---------------- add ---------------- */

function AddSheet({ open, onClose, hasStart }: { open: boolean; onClose: () => void; hasStart: boolean }) {
  const { toast } = useFeedback();
  const w = useLatestWeight();
  const [photos, setPhotos] = useState<(ProcessedPhoto & { preview: string })[]>([]);
  const [note, setNote] = useState('');
  const [weight, setWeight] = useState('');
  const [mood, setMood] = useState<number | null>(null);
  const [isStart, setIsStart] = useState(false);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<PhotoView>('front');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setWeight(w.kg != null ? String(w.kg).replace('.', ',') : '');
      setIsStart(!hasStart);
    } else {
      photos.forEach((p) => URL.revokeObjectURL(p.preview));
      setPhotos([]);
      setNote('');
      setMood(null);
      setView('front');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const addFile = async (f: File) => {
    try {
      const p = await processPhoto(f, view);
      setPhotos((xs) => [...xs, { ...p, preview: URL.createObjectURL(new Blob([p.thumb], { type: p.type })) }].slice(0, 3));
      setView(view === 'front' ? 'side' : 'back');
    } catch {
      toast('Das Bild konnte nicht gelesen werden.', 'error');
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Neuer Eintrag"
      footer={
        <Button
          variant="primary"
          size="lg"
          block
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await saveEntry({ date: dayKey(), note, mood, weightKg: weight.trim() ? parseDecimal(weight) : null, isStart, photos: photos.map(({ preview: _p, ...rest }) => rest) });
              toast('Eintrag gespeichert', 'success');
              onClose();
            } catch (e) {
              toast((e as Error).message, 'error');
            } finally {
              setBusy(false);
            }
          }}
        >
          Speichern
        </Button>
      }
    >
      <div className="space-y-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-muted">Fotos (max. 3)</span>
            {photos.length < 3 && <Segmented<PhotoView> size="sm" value={view} onChange={setView} options={(Object.keys(VIEW_LABEL) as PhotoView[]).map((v) => ({ value: v, label: VIEW_LABEL[v] }))} label="Ansicht" className="w-48" />}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {photos.map((p, i) => (
              <div key={i} className="relative aspect-[3/4] overflow-hidden rounded-xl bg-elevated">
                <img src={p.preview} alt={VIEW_LABEL[p.view]} className="h-full w-full object-cover" />
                <span className="absolute bottom-1 left-1 rounded-full bg-black/55 px-1.5 text-[10px] font-semibold text-white">{VIEW_LABEL[p.view]}</span>
                <button onClick={() => setPhotos((xs) => xs.filter((_, k) => k !== i))} className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/55 text-white" aria-label="Foto entfernen">
                  <X size={13} />
                </button>
              </div>
            ))}
            {photos.length < 3 && (
              <button onClick={() => fileRef.current?.click()} className="flex aspect-[3/4] flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line text-[11.5px] font-semibold text-muted" aria-label="Foto hinzufügen">
                <ImagePlus size={20} />
                {VIEW_LABEL[view]}
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            data-testid="progress-file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void addFile(f);
            }}
          />
        </div>
        <label className="block">
          <span className="mb-1.5 block text-[12.5px] font-semibold text-muted">Notiz</span>
          <textarea className="field min-h-[84px] resize-none" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Wie fühlst du dich? Was hat sich verändert?" aria-label="Notiz" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="mb-1.5 block text-[12.5px] font-semibold text-muted">Gewicht</span>
            <WheelField hideLabel label="Gewicht" optional value={parseDecimal(weight)} onSave={(v) => setWeight(v == null ? '' : String(v).replace('.', ','))} unit="kg" min={30} max={300} decimals={1} start={Math.round(w.kg ?? 75)} />
          </div>
          <div>
            <span className="mb-1.5 block text-[12.5px] font-semibold text-muted">Stimmung</span>
            <div className="flex justify-between" role="radiogroup" aria-label="Stimmung">
              {MOODS.map((m, i) => (
                <button key={m} role="radio" aria-checked={mood === i + 1} onClick={() => setMood(mood === i + 1 ? null : i + 1)} className={clsx('grid h-10 w-9 place-items-center rounded-xl text-[19px] transition', mood === i + 1 ? 'scale-110 bg-elevated' : 'opacity-60')}>
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>
        <label className="flex items-start gap-3 rounded-2xl bg-elevated/60 p-3">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-[#EA580C]" checked={isStart} onChange={(e) => setIsStart(e.target.checked)} aria-label="Als Startform markieren" />
          <span>
            <span className="block text-[13px] font-semibold">Als Startform markieren</span>
            <span className="block text-[11.5px] text-muted">Wird verdeckt angezeigt („hinter verschlossenen Türen“) und dient als Vorher-Bild.</span>
          </span>
        </label>
      </div>
    </Sheet>
  );
}

/* ---------------- detail ---------------- */

function EntrySheet({ entry, onClose, onCompare }: { entry: ProgressEntry | null; onClose: () => void; onCompare: (id: string) => void }) {
  const { confirm, toast } = useFeedback();
  const [revealed, setRevealed] = useState(false);
  useEffect(() => setRevealed(false), [entry?.id]);
  const hidden = !!entry?.isStart && !revealed;
  return (
    <Sheet open={!!entry} onClose={onClose} title={entry ? `${dayLabel(entry.date)}${entry.isStart ? ' · Startform' : ''}` : ''} size="lg">
      {entry && (
        <div className="space-y-3">
          {entry.photoIds.length > 0 && (
            <div className="relative">
              <div className={clsx('scroll-x -mx-1 flex gap-2 px-1', hidden && 'pointer-events-none')}>
                {entry.photoIds.map((id) => (
                  <FullPhoto key={id} id={id} hidden={hidden} />
                ))}
              </div>
              {hidden && (
                <button onClick={() => setRevealed(true)} className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white" aria-label="Startform anzeigen">
                  <Lock size={26} />
                  <span className="rounded-full bg-black/50 px-3 py-1.5 text-[12.5px] font-semibold">
                    <Eye size={13} className="mr-1 inline" /> Antippen zum Anzeigen
                  </span>
                </button>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-2 text-[12.5px]">
            {entry.weightKg != null && <span className="rounded-full bg-elevated px-2.5 py-1 font-semibold">{fmtNumber(entry.weightKg, 1)} kg</span>}
            {entry.mood && <span className="rounded-full bg-elevated px-2.5 py-1">{MOODS[entry.mood - 1]}</span>}
          </div>
          {entry.note && <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed">{entry.note}</p>}
          <div className="grid grid-cols-2 gap-2 pt-1">
            {entry.photoIds.length > 0 && (
              <Button icon={<Columns2 size={15} />} onClick={() => (onClose(), onCompare(entry.id))}>
                Vergleichen
              </Button>
            )}
            <Button icon={<Flag size={15} />} onClick={() => void setStartEntry(entry.isStart ? null : entry.id).then(() => (toast(entry.isStart ? 'Startform entfernt' : 'Als Startform markiert', 'success'), onClose()))}>
              {entry.isStart ? 'Keine Startform' : 'Als Startform'}
            </Button>
            <Button
              variant="danger"
              icon={<Trash2 size={15} />}
              onClick={async () => {
                if (await confirm({ title: 'Eintrag löschen?', text: 'Fotos und Notiz werden entfernt.', confirmLabel: 'Löschen', danger: true })) {
                  await deleteEntry(entry.id);
                  onClose();
                }
              }}
            >
              Löschen
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

function FullPhoto({ id, hidden }: { id: string; hidden: boolean }) {
  const url = usePhotoUrl(id, 'full');
  return (
    <div className="aspect-[3/4] w-[78%] shrink-0 overflow-hidden rounded-2xl bg-elevated">
      {url && <img src={url} alt="Fortschrittsfoto" className={clsx('h-full w-full object-cover transition duration-500', hidden && 'scale-110 blur-2xl')} />}
    </div>
  );
}

/* ---------------- compare ---------------- */

function CompareSheet({ pair, entries, onClose, onChange }: { pair: [string, string] | null; entries: ProgressEntry[]; onClose: () => void; onChange: (p: [string, string]) => void }) {
  const [pos, setPos] = useState(50);
  const a = entries.find((e) => e.id === pair?.[0]);
  const b = entries.find((e) => e.id === pair?.[1]);
  const [older, newer] = a && b ? (a.date <= b.date ? [a, b] : [b, a]) : [a, b];
  const urlA = usePhotoUrl(older?.photoIds[0], 'full');
  const urlB = usePhotoUrl(newer?.photoIds[0], 'full');
  const days = older && newer ? Math.round((parseDay(newer.date).getTime() - parseDay(older.date).getTime()) / 86_400_000) : 0;
  const diff = older?.weightKg != null && newer?.weightKg != null ? newer.weightKg - older.weightKg : null;
  return (
    <Sheet open={!!pair} onClose={onClose} title="Vorher / Nachher" size="lg">
      {older && newer && (
        <div>
          <div className="relative aspect-[3/4] w-full select-none overflow-hidden rounded-2xl bg-elevated" data-testid="compare">
            {urlB && <img src={urlB} alt="Nachher" className="absolute inset-0 h-full w-full object-cover" />}
            {urlA && <img src={urlA} alt="Vorher" className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} />}
            <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow" style={{ left: `${pos}%` }} />
            <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white">{dayLabel(older.date)}</span>
            <span className="absolute right-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white">{dayLabel(newer.date)}</span>
          </div>
          <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(+e.target.value)} className="mt-3 w-full accent-[rgb(var(--accent))]" aria-label="Vergleich verschieben" />
          <div className="mt-2 grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl bg-elevated/70 py-2">
              <div className="num text-[15px] font-bold">{days} Tage</div>
              <div className="text-[10.5px] text-muted">dazwischen</div>
            </div>
            <div className="rounded-xl bg-elevated/70 py-2">
              <div className="num text-[15px] font-bold">{diff == null ? '–' : `${diff > 0 ? '+' : diff < 0 ? '−' : '±'}${fmtNumber(Math.abs(diff), 1)} kg`}</div>
              <div className="text-[10.5px] text-muted">Gewicht</div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {[0, 1].map((k) => (
              <label key={k} className="block">
                <span className="mb-1 block text-[11px] font-semibold text-muted">{k === 0 ? 'Vorher' : 'Nachher'}</span>
                <select
                  className="field py-2 text-[12.5px]"
                  value={pair![k]}
                  onChange={(e) => onChange(k === 0 ? [e.target.value, pair![1]] : [pair![0], e.target.value])}
                  aria-label={k === 0 ? 'Vorher-Eintrag' : 'Nachher-Eintrag'}
                >
                  {entries.map((x) => (
                    <option key={x.id} value={x.id}>
                      {dayLabel(x.date)}
                      {x.isStart ? ' (Start)' : ''}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  );
}
