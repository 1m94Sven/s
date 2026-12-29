import { useMemo, useState } from 'react';
import { Repeat } from 'lucide-react';
import type { Exercise } from '@/db/types';
import { GuessHint } from '@/components/ui/GuessHint';
import { useExerciseName, useExercises, useSettings } from '@/hooks/useData';
import { alternativesFor } from '@/coach/swap';
import type { Equipment, Joint } from '@/coach/catalog';
import { searchExercises } from '@/db/repo/exercises';
import { CATEGORY_LABELS, MUSCLE_LABELS } from '@/lib/labels';
import { Sheet } from '@/components/ui/Sheet';
import { MuscleIcon } from './MuscleIcon';

/**
 * "Übung tauschen": alternatives with the same movement pattern first, then the same muscle group.
 * Equipment and painful joints from the coach answers filter the list when known.
 */
export function SwapSheet({
  open,
  onClose,
  exerciseId,
  onPick,
  equipment,
  limits,
}: {
  open: boolean;
  onClose: () => void;
  exerciseId: string | null;
  onPick: (id: string) => void;
  equipment?: Equipment;
  limits?: Joint[];
}) {
  const all = useExercises();
  const name = useExerciseName();
  const [q, setQ] = useState('');
  const current = all?.find((e) => e.id === exerciseId);
  const alt = useMemo(() => (exerciseId && all ? alternativesFor(exerciseId, all, { equipment, limits }) : { same: [], muscle: [] }), [exerciseId, all, equipment, limits]);
  const { searchTypos } = useSettings();
  const found = useMemo(() => searchExercises((all ?? []).filter((e) => !e.deletedAt && e.id !== exerciseId), q, searchTypos), [all, exerciseId, q, searchTypos]);
  const hits = useMemo(() => new Set(found.items.map((e) => e.id)), [found]);
  const filter = (xs: Exercise[]) => (q.trim() ? xs.filter((e) => hits.has(e.id)) : xs);
  const shown = new Set([...alt.same, ...alt.muscle].map((e) => e.id));
  const others = q.trim() ? found.items.filter((e) => !shown.has(e.id)) : [];

  const row = (e: Exercise) => (
    <li key={e.id} className="row-lazy">
      <button
        onClick={() => {
          onPick(e.id);
          onClose();
          setQ('');
        }}
        className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-elevated"
        aria-label={`Tauschen gegen ${name(e)}`}
      >
        <MuscleIcon muscle={e.muscleGroup} size={34} />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[13.5px] font-semibold leading-snug">{name(e)}</span>
          <span className="block text-[11px] text-muted">
            {MUSCLE_LABELS[e.muscleGroup]} · {CATEGORY_LABELS[e.category]}
          </span>
        </span>
        <Repeat size={15} className="text-subtle" />
      </button>
    </li>
  );

  return (
    <Sheet open={open} onClose={onClose} title="Übung tauschen" tall>
      {current && (
        <p className="mb-3 text-[12.5px] text-muted">
          Ersetzt <b className="text-fg">{name(current)}</b> – Sätze, Wiederholungen und Pausen bleiben gleich.
        </p>
      )}
      <input className="field mb-3" placeholder="Suchen …" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Alternative suchen" />
      <GuessHint show={found.guess} />
      {filter(alt.same).length > 0 && (
        <>
          <div className="label mb-1 px-2">Gleiche Bewegung</div>
          <ul className="mb-4">{filter(alt.same).map(row)}</ul>
        </>
      )}
      {filter(alt.muscle).length > 0 && (
        <>
          <div className="label mb-1 px-2">Gleiche Muskelgruppe</div>
          <ul>{filter(alt.muscle).map(row)}</ul>
        </>
      )}
      {others.length > 0 && (
        <>
          <div className="label mb-1 mt-4 px-2">Andere Übungen</div>
          <ul>{others.map(row)}</ul>
        </>
      )}
      {!filter(alt.same).length && !filter(alt.muscle).length && !others.length && <p className="py-6 text-center text-[13px] text-muted">Keine passende Alternative gefunden.</p>}
    </Sheet>
  );
}
