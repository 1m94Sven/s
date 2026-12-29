import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { NotebookPen, Play, RotateCcw, Trash2 } from 'lucide-react';
import type { SetKind, WorkoutSet } from '@/db/types';
import { deleteSet, resetSetTimer, startSetTimer, updateSet } from '@/db/repo/workouts';
import { NOTE_TAGS, SET_KINDS, setKind, setTag, toggleTag } from '@/lib/setKinds';
import { Sheet } from '@/components/ui/Sheet';
import { useFeedback } from '@/components/ui/Feedback';
import { MenuItem, MenuList } from './ExerciseCard';

/** Everything about one set: what kind it was, a note for next time, timer, delete. */
export function SetSheet({ set, prev, paused, onClose }: { set: WorkoutSet | null; prev?: WorkoutSet; paused: boolean; onClose: () => void }) {
  return (
    <Sheet open={!!set} onClose={onClose} title={set ? `Satz ${set.order + 1}` : ''}>
      {set && <Body key={set.id} set={set} prev={prev} paused={paused} onClose={onClose} />}
    </Sheet>
  );
}

function Body({ set, prev, paused, onClose }: { set: WorkoutSet; prev?: WorkoutSet; paused: boolean; onClose: () => void }) {
  const { toast } = useFeedback();
  const cur = setKind(set.kind);
  return (
    <div data-testid="set-sheet">
      <div className="label mb-2">Satzart</div>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Satzart">
        {SET_KINDS.map((k) => {
          const on = k.id === cur.id;
          return (
            <button
              key={k.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => void updateSet(set.id, { kind: k.id as SetKind })}
              className={clsx(
                'flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl px-1 py-2 transition active:scale-[.97]',
                on ? `${k.bg} ring-2 ring-current ${k.text}` : 'bg-elevated/70',
              )}
            >
              <span className={clsx('num grid h-6 min-w-[24px] place-items-center rounded-lg px-1 text-[13px] font-bold leading-none', k.text, !on && k.bg)}>
                {setTag(k.id, set.order)}
              </span>
              <span className="text-center text-[11.5px] font-semibold leading-tight text-fg">{k.label}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 min-h-[34px] px-0.5 text-[12px] leading-snug text-muted" aria-live="polite">
        {cur.hint}
      </p>

      <SetNote set={set} last={prev?.note} />

      <div className="mt-3 border-t border-line/60 pt-1">
        <MenuList>
          {!set.completed && (
            <MenuItem icon={<Play size={18} />} disabled={paused} onClick={() => (void startSetTimer(set.id), onClose())}>
              {set.timerStartedAt ? 'Satz-Timer neu starten' : 'Satz-Timer starten'}
            </MenuItem>
          )}
          {set.timerStartedAt && !set.completed && (
            <MenuItem icon={<RotateCcw size={18} />} onClick={() => (void resetSetTimer(set.id), onClose())}>
              Satz-Timer zurücksetzen
            </MenuItem>
          )}
          <MenuItem
            icon={<Trash2 size={18} />}
            danger
            onClick={async () => {
              onClose();
              await deleteSet(set.id);
              toast(`Satz ${set.order + 1} gelöscht`, 'info');
            }}
          >
            Satz löschen
          </MenuItem>
        </MenuList>
      </div>
    </div>
  );
}

/** Note of the set: typed or tapped together, stored at once. */
function SetNote({ set, last }: { set: WorkoutSet; last?: string }) {
  const [text, setText] = useState(set.note ?? '');
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const pending = useRef<string | null>(null);
  const flush = () => {
    clearTimeout(timer.current);
    if (pending.current == null) return;
    void updateSet(set.id, { note: pending.current });
    pending.current = null;
  };
  const change = (t: string, now = false) => {
    setText(t);
    pending.current = t;
    clearTimeout(timer.current);
    if (now) flush();
    else timer.current = setTimeout(flush, 350);
  };
  // closing the sheet while typing must not lose the last letters
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => flush, []);
  const parts = text.split(' · ').map((x) => x.trim());
  return (
    <div>
      <div className="label mb-2 mt-1">Notiz für nächstes Mal</div>
      {last && (
        <p className="mb-2 flex gap-2 rounded-xl bg-area-train/10 px-3 py-2 text-[12.5px]">
          <NotebookPen size={14} className="mt-0.5 shrink-0 text-area-train" />
          <span>
            <b className="font-semibold">Letztes Mal:</b> {last}
          </span>
        </p>
      )}
      <textarea
        className="field min-h-[52px] resize-none"
        rows={2}
        maxLength={300}
        value={text}
        onChange={(e) => change(e.target.value)}
        onBlur={flush}
        placeholder="z. B. Ellbogen enger, letzte Wdh. unsauber …"
        aria-label="Notiz zum Satz"
      />
      <div className="mt-2 flex flex-wrap gap-1.5">
        {NOTE_TAGS.map((t) => {
          const on = parts.includes(t);
          return (
            <button
              key={t}
              type="button"
              aria-pressed={on}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => change(toggleTag(text, t).slice(0, 300), true)}
              className={clsx('min-h-[34px] rounded-full px-3 text-[12px] font-semibold transition active:scale-95', on ? 'bg-fg text-bg' : 'bg-elevated text-muted')}
            >
              {t}
            </button>
          );
        })}
      </div>
    </div>
  );
}
