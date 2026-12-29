import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { Button } from '@/components/ui/Button';
import { updateSettings } from '@/db/repo/settings';
import { updateProfile } from '@/health/repo';
import { fmtNumber } from '@/lib/units';
import { GOAL_KEYS, type DayGoals, type GoalKey } from './model';
import { GOAL_NAME } from './Mountains';

const LIMIT: Record<GoalKey, { min: number; max: number; step: number; unit: string; hint: string }> = {
  kcal: { min: 100, max: 2500, step: 50, unit: 'kcal', hint: 'Aktivkalorien – ohne den Grundumsatz' },
  steps: { min: 1000, max: 40000, step: 500, unit: 'Schritte', hint: 'gilt auch für Aktivität und Gewohnheiten' },
  train: { min: 10, max: 240, step: 5, unit: 'Min.', hint: 'Krafttraining und Ausdauer zusammen' },
};

/** Daily goals of the day. */
export function GoalsSheet({ open, onClose, goals }: { open: boolean; onClose: () => void; goals: DayGoals }) {
  const [g, setG] = useState(goals);
  useEffect(() => {
    if (open) setG(goals);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const save = async () => {
    await updateSettings({ ringKcal: g.kcal, ringTrainMin: g.train });
    if (g.steps !== goals.steps) await updateProfile({ stepGoal: g.steps });
    onClose();
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Tagesziele"
      footer={
        <Button variant="primary" size="lg" block onClick={() => void save()}>
          Speichern
        </Button>
      }
    >
      <p className="mb-3 text-[12.5px] text-muted">Wähle Ziele, die du an den meisten Tagen schaffst. Ein erreichter Gipfel motiviert mehr als hohe Zahlen.</p>
      <div className="space-y-2.5">
        {GOAL_KEYS.map((k) => {
          const l = LIMIT[k];
          const step = (d: number) => setG((x) => ({ ...x, [k]: Math.min(l.max, Math.max(l.min, Math.round(x[k] / l.step) * l.step + d * l.step)) }));
          return (
            <div key={k} className="rounded-2xl bg-elevated/70 p-3.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: `rgb(var(--goal-${k}-a))` }} />
                <span className="text-[13.5px] font-semibold">{GOAL_NAME[k]}</span>
              </div>
              <div className="mt-1.5 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  className="grid h-11 w-11 place-items-center rounded-full bg-surface active:scale-95"
                  aria-label={`${GOAL_NAME[k]}: weniger`}
                >
                  <Minus size={18} />
                </button>
                <div className="text-center" aria-live="polite">
                  <div className="num text-[24px] font-bold leading-tight tracking-[-0.02em]">{fmtNumber(g[k])}</div>
                  <div className="text-[11.5px] text-muted">{l.unit}</div>
                </div>
                <button
                  type="button"
                  onClick={() => step(1)}
                  className="grid h-11 w-11 place-items-center rounded-full bg-surface active:scale-95"
                  aria-label={`${GOAL_NAME[k]}: mehr`}
                >
                  <Plus size={18} />
                </button>
              </div>
              <p className="mt-1.5 text-center text-[11px] text-subtle">{l.hint}</p>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}
