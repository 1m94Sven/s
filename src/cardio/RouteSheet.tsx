import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, ExternalLink, MapPin } from 'lucide-react';
import { db } from '@/db/db';
import type { CardioSession } from '@/db/types';
import { Sheet } from '@/components/ui/Sheet';
import { SectionTitle } from '@/components/ui/PageHeader';
import { fmtNumber } from '@/lib/units';
import { relativeDayKey } from '@/lib/day';
import { cardioKind, pace } from './model';
import { RouteMap } from './RouteMap';
import { mapLink, type TrackPoint } from './track';

/** Details of a recorded route: drawing, numbers, what was detected, and (on tap only) the place on a map. */
export function RouteSheet({ session, onClose }: { session: CardioSession | null; onClose: () => void }) {
  const track = useLiveQuery(async () => (session ? ((await db.tracks.get(session.id)) ?? null) : null), [session?.id]);
  const g = session?.gps;
  return (
    <Sheet open={!!session} onClose={onClose} title={session ? `${cardioKind(session.kind).emoji} ${cardioKind(session.kind).label}` : ''}>
      {session && (
        <div data-testid="route-sheet">
          <div className="text-[12px] text-muted">
            {relativeDayKey(session.date)} · {session.minutes} Min.{session.kcal ? ` · ≈ ${fmtNumber(session.kcal)} kcal` : ''}
          </div>
          <div className="mt-3">{track ? <RouteMap points={track.points as TrackPoint[]} height={200} /> : <div className="h-40 rounded-2xl bg-elevated" />}</div>
          <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
            <Cell label="Strecke" value={session.km ? `${fmtNumber(session.km, 2)} km` : '–'} />
            <Cell label="Ø Tempo" value={g ? `${fmtNumber(g.avgKmh, 1)} km/h` : '–'} />
            <Cell label="Höhenmeter" value={g?.ascentM != null ? `${g.ascentM} m` : '–'} />
            <Cell label="Pace" value={pace(session.minutes, session.km)?.replace(' min/km', '') ?? '–'} />
            <Cell label="Max (30 s)" value={g ? `${fmtNumber(g.maxKmh, 1)} km/h` : '–'} />
            <Cell label="GPS-Punkte" value={track ? String(track.points.length) : '–'} />
          </div>
          {g && g.guessed !== session.kind && <p className="mt-2 text-[11.5px] text-muted">Automatisch erkannt war: {cardioKind(g.guessed).label}</p>}
          {g && (
            <a href={mapLink(g.startLat, g.startLon)} target="_blank" rel="noopener noreferrer" className="mt-3 flex items-center gap-2 rounded-2xl bg-elevated px-3.5 py-3 text-[13px] font-semibold">
              <MapPin size={16} className="text-area-move" />
              <span className="flex-1">Startpunkt auf der Karte zeigen</span>
              <ExternalLink size={14} className="text-subtle" />
            </a>
          )}
          <p className="mt-2 text-[10.5px] leading-relaxed text-subtle">
            Die Route ist nur auf deinem Gerät gespeichert. Erst wenn du auf „Startpunkt auf der Karte zeigen“ tippst, wird der Startpunkt an OpenStreetMap übergeben.
          </p>
        </div>
      )}
    </Sheet>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-elevated/70 px-2 py-2">
      <div className="text-[10.5px] text-muted">{label}</div>
      <div className="num text-[14px] font-bold">{value}</div>
    </div>
  );
}

/** The last recorded routes (GPS sessions). */
export function RouteList() {
  const list = useLiveQuery(async () => (await db.cardio.orderBy('date').reverse().toArray()).filter((c) => c.gps).slice(0, 10), []);
  const [open, setOpen] = useState<CardioSession | null>(null);
  if (!list?.length) return null;
  return (
    <>
      <SectionTitle area="move">Deine Routen</SectionTitle>
      <div className="card divide-y divide-line/60" data-testid="route-list">
        {list.map((c) => (
          <button key={c.id} onClick={() => setOpen(c)} className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left">
            <span className="text-[20px]" aria-hidden>
              {cardioKind(c.kind).emoji}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-semibold">
                {cardioKind(c.kind).label}
                {c.km ? ` · ${fmtNumber(c.km, 1)} km` : ''}
              </span>
              <span className="block text-[11.5px] text-muted">
                {relativeDayKey(c.date)} · {c.minutes} Min.{c.gps?.ascentM ? ` · ${c.gps.ascentM} Hm` : ''}
              </span>
            </span>
            <ChevronRight size={16} className="text-subtle" />
          </button>
        ))}
      </div>
      <RouteSheet session={open} onClose={() => setOpen(null)} />
    </>
  );
}
