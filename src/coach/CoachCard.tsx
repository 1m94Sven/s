import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarDays, ChevronRight, ClipboardList, Play } from 'lucide-react';
import { db } from '@/db/db';
import { startWorkout } from '@/db/repo/workouts';
import { unlockAudio } from '@/services/feedback';
import { WEEKDAY_LONG, type StoredProgram } from './repo';

/** Entry point on the training page: create a plan with the coach, or today's session of the programme. */
export function CoachCard() {
  const nav = useNavigate();
  const program = useLiveQuery(async () => ((await db.programs.get('current')) as StoredProgram | undefined) ?? null, []);
  if (program === undefined) return null;
  if (!program)
    return (
      <Link to="/coach" className="chip-train card mt-2.5 flex items-center gap-3 p-3.5" data-testid="coach-card">
        <span className="chip chip-train h-11 w-11 shrink-0 rounded-2xl">
          <ClipboardList size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px] font-bold">Plan erstellen lassen</span>
          <span className="block text-[12px] text-muted">8 Fragen · Training, Ausdauer, Kalorien und Protein</span>
        </span>
        <ChevronRight size={18} className="text-subtle" />
      </Link>
    );
  const today = (new Date().getDay() + 6) % 7;
  const days = program.result.days;
  const idx = days.findIndex((d) => d.weekday === today);
  const next = idx >= 0 ? idx : days.findIndex((d) => d.weekday > today) >= 0 ? days.findIndex((d) => d.weekday > today) : 0;
  const day = days[next];
  return (
    <div className="chip-train card mt-2.5 p-3.5" data-testid="coach-card">
      <Link to="/program" className="flex items-center gap-3">
        <span className="chip chip-train h-11 w-11 shrink-0 rounded-2xl">
          <CalendarDays size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px] font-bold">Mein Programm</span>
          <span className="block truncate text-[12px] text-muted">
            {idx >= 0 ? 'Heute' : `Nächste Einheit: ${WEEKDAY_LONG[day.weekday]}`} · {day.name} · ca. {day.estMinutes} Min.
          </span>
        </span>
        <ChevronRight size={18} className="text-subtle" />
      </Link>
      {idx >= 0 && program.planIds[idx] && (
        <button
          onClick={async () => {
            if (!(await db.plans.get(program.planIds[idx]))) return nav('/program');
            unlockAudio();
            await startWorkout({ planId: program.planIds[idx] });
          }}
          className="mt-3 flex bg-accent text-accent-fg h-10 w-full items-center justify-center gap-2 rounded-full text-[13.5px] font-bold"
        >
          <Play size={14} fill="currentColor" /> {day.name} starten
        </button>
      )}
    </div>
  );
}
