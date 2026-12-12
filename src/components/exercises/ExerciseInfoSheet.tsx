import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useExerciseMap, useExerciseName } from '@/hooks/useData';
import { CATEGORY_LABELS } from '@/lib/labels';
import { Sheet } from '@/components/ui/Sheet';
import { Badge } from '@/components/ui/Chip';
import { MuscleMap } from './MuscleMap';

/** Quick look at an exercise: which muscles it trains (body chart) and how it is done. */
export function ExerciseInfoSheet({ exerciseId, onClose }: { exerciseId: string | null; onClose: () => void }) {
  const exMap = useExerciseMap();
  const name = useExerciseName();
  const ex = exerciseId ? exMap.get(exerciseId) : undefined;
  return (
    <Sheet open={!!exerciseId} onClose={onClose} title={ex ? name(ex) : 'Übung'}>
      {ex && (
        <div data-testid="exercise-info">
          <MuscleMap primary={ex.muscleGroup} secondary={ex.secondaryMuscles} className="mx-auto h-60 w-full max-w-xs" />
          <div className="mt-4 flex flex-wrap gap-1.5">
            <Badge>{CATEGORY_LABELS[ex.category]}</Badge>
          </div>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{ex.description || 'Keine Beschreibung.'}</p>
          <Link to={`/exercises/${ex.id}`} onClick={onClose} className="mt-4 flex h-11 items-center justify-between rounded-2xl bg-elevated px-3.5 text-[13px] font-semibold">
            Details, Bestleistungen & Verlauf <ChevronRight size={16} className="text-subtle" />
          </Link>
        </div>
      )}
    </Sheet>
  );
}
