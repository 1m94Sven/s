import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { RefreshCw, Sparkles } from 'lucide-react';
import { db } from '@/db/db';
import { startWorkout } from '@/db/repo/workouts';
import { useActiveWorkout } from '@/hooks/useData';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { useFeedback } from '@/components/ui/Feedback';
import { SwapSheet } from '@/components/exercises/SwapSheet';
import { unlockAudio } from '@/services/feedback';
import { ProgramView } from '@/coach/ProgramView';
import { swapProgramExercise, type StoredProgram } from '@/coach/repo';
import { GOAL_LABEL } from '@/coach/generator';

export default function ProgramPage() {
  const program = useLiveQuery(async () => ((await db.programs.get('current')) as StoredProgram | undefined) ?? null, []);
  const active = useActiveWorkout();
  const nav = useNavigate();
  const { toast } = useFeedback();
  const [swap, setSwap] = useState<{ d: number; e: number; id: string } | null>(null);

  if (program === undefined) return <div className="page" />;
  if (!program)
    return (
      <div className="page">
        <PageHeader back="/workout" title="Mein Programm" area="train" icon={<Sparkles size={16} />} />
        <div className="card p-5 text-center">
          <p className="text-[13.5px] text-muted">Noch kein Programm. Beantworte ein paar Fragen und der Coach erstellt dir einen Plan – mit Training, Cardio und Ernährung.</p>
          <Link to="/coach" className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-[14px] font-semibold text-accent-fg">
            <Sparkles size={16} /> Plan erstellen lassen
          </Link>
        </div>
      </div>
    );

  const r = program.result;
  return (
    <div className="page">
      <PageHeader
        back="/workout"
        title="Mein Programm"
        subtitle={`${GOAL_LABEL[program.answers.goal]} · ${r.splitName}`}
        area="train"
        icon={<Sparkles size={16} />}
        actions={
          <Button size="sm" icon={<RefreshCw size={14} />} onClick={() => nav('/coach')}>
            Neu
          </Button>
        }
      />
      <ProgramView
        result={r}
        startDisabled={!!active}
        onSwap={(d, e, id) => setSwap({ d, e, id })}
        onStart={async (d) => {
          const planId = program.planIds[d];
          if (!planId || !(await db.plans.get(planId))) return toast('Der zugehörige Plan wurde gelöscht – erstelle das Programm neu.', 'error');
          unlockAudio();
          await startWorkout({ planId });
          nav('/workout');
        }}
      />
      <SwapSheet
        open={!!swap}
        onClose={() => setSwap(null)}
        exerciseId={swap?.id ?? null}
        equipment={program.answers.equipment}
        limits={program.answers.limits}
        onPick={(id) => swap && void swapProgramExercise(swap.d, swap.e, id).then(() => toast('Übung getauscht – auch im Plan', 'success'))}
      />
    </div>
  );
}
