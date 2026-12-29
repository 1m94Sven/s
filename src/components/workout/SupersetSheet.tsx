import { useEffect, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { Check, Link2, Unlink } from 'lucide-react';
import type { MuscleGroup } from '@/db/types';
import { Sheet } from '@/components/ui/Sheet';
import { Button } from '@/components/ui/Button';
import { MuscleIcon } from '@/components/exercises/MuscleIcon';

export interface SupersetItem {
  id: string;
  name: string;
  muscle?: MuscleGroup;
}

/** Choose which exercises are done in turns with `current`. Used in the running workout and in the plan editor. */
export function SupersetSheet({
  open,
  onClose,
  current,
  others,
  partners,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  current: SupersetItem | null;
  others: SupersetItem[];
  /** exercises already combined with `current` */
  partners: string[];
  onSave: (ids: string[]) => void;
}) {
  const [sel, setSel] = useState<string[]>(partners);
  const key = partners.join();
  useEffect(() => {
    if (open) setSel(key ? key.split(',') : []);
  }, [open, key]);
  const save = (ids: string[]) => {
    onSave(ids);
    onClose();
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Supersatz"
      footer={
        others.length ? (
          <div className="flex gap-2">
            {partners.length > 0 && (
              <Button size="lg" block icon={<Unlink size={16} />} onClick={() => save([])}>
                Auflösen
              </Button>
            )}
            <Button size="lg" variant="primary" block disabled={!sel.length} icon={<Link2 size={16} />} onClick={() => save(sel)}>
              Verbinden
            </Button>
          </div>
        ) : undefined
      }
    >
      <p className="mb-3 text-[12.5px] leading-relaxed text-muted">
        Womit machst du <b className="text-fg">{current?.name}</b> im Wechsel? Nach jedem Satz geht es ohne Pause weiter – die Pause startet erst nach der Runde.
      </p>
      {others.length === 0 ? (
        <p className="rounded-2xl bg-elevated/70 p-4 text-center text-[13px] text-muted">Füge zuerst eine zweite Übung hinzu.</p>
      ) : (
        <div className="space-y-1.5" role="group" aria-label="Übungen für den Supersatz">
          {others.map((o) => {
            const on = sel.includes(o.id);
            return (
              <button
                key={o.id}
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => setSel((s) => (on ? s.filter((x) => x !== o.id) : [...s, o.id]))}
                className={clsx(
                  'flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition active:scale-[.99]',
                  on ? 'bg-area-train/10 ring-2 ring-area-train/70' : 'bg-elevated/70',
                )}
              >
                {o.muscle && <MuscleIcon muscle={o.muscle} size={34} />}
                <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{o.name}</span>
                <span className={clsx('grid h-6 w-6 shrink-0 place-items-center rounded-full transition', on ? 'bg-area-train text-accent-fg' : 'bg-surface ring-1 ring-line')}>
                  {on && <Check size={14} strokeWidth={3.5} />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </Sheet>
  );
}

/** Bracket around the exercises of one superset. */
export function SupersetFrame({ letter, size, onEdit, children }: { letter: string; size: number; onEdit: () => void; children: ReactNode }) {
  return (
    <div className="relative rounded-[24px] bg-area-train/[.09] p-1.5 pt-0 ring-1 ring-area-train/30" data-testid="superset" role="group" aria-label={`Supersatz ${letter}`}>
      <button
        type="button"
        onClick={onEdit}
        className="flex h-10 w-full items-center gap-2 px-2.5 text-left text-[12px] font-semibold text-area-train"
        aria-label={`Supersatz ${letter} bearbeiten`}
      >
        <Link2 size={14} />
        <span className="flex-1">
          Supersatz {letter} <span className="font-medium text-muted">· {size} Übungen im Wechsel</span>
        </span>
        <span className="text-[11.5px] font-medium text-muted">Ändern</span>
      </button>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}
