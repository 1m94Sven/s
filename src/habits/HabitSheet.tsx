import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Minus, Plus, Trash2 } from 'lucide-react';
import type { Habit, HabitColor } from '@/db/types';
import { Sheet } from '@/components/ui/Sheet';
import { Button } from '@/components/ui/Button';
import { useFeedback } from '@/components/ui/Feedback';
import { HabitGlyph, habitIconKey, ICON_LABELS } from './icons';
import { ALL_DAYS, AUTO_INFO, COLORS, EMOJIS, TEMPLATES, WEEKDAYS_SHORT, validateHabit, type HabitTemplate } from './model';
import { addHabit, deleteHabit, updateHabit } from './repo';

type Form = { name: string; emoji: string; color: HabitColor; days: number[]; target: number; auto: Habit['auto'] };
const blank: Form = { name: '', emoji: 'check', color: 'lime', days: ALL_DAYS, target: 1, auto: null };
const fromTemplate = (t: HabitTemplate): Form => ({ name: t.name, emoji: t.emoji, color: t.color, days: t.days ?? ALL_DAYS, target: t.target ?? 1, auto: t.auto ?? null });

/**
 * Add a habit (templates first, then "Eigene") or edit one.
 * `editing` = the habit to edit; `existing` = habits already there (templates already added are hidden).
 */
export function HabitSheet({ open, onClose, editing, existing }: { open: boolean; onClose: () => void; editing: Habit | null; existing: Habit[] }) {
  const { toast, confirm } = useFeedback();
  const [form, setForm] = useState<Form | null>(null);
  useEffect(() => {
    if (open) setForm(editing ? { name: editing.name, emoji: habitIconKey(editing.emoji) ?? editing.emoji, color: editing.color, days: editing.days, target: editing.target, auto: editing.auto } : null);
  }, [open, editing]);

  const names = new Set(existing.map((h) => h.name.toLowerCase()));
  const autos = new Set(existing.map((h) => h.auto).filter(Boolean));
  const templates = TEMPLATES.filter((t) => !names.has(t.name.toLowerCase()) && !(t.auto && autos.has(t.auto)));

  const quickAdd = async (t: HabitTemplate) => {
    await addHabit(fromTemplate(t));
    toast(`„${t.name}“ hinzugefügt`, 'success');
    onClose();
  };
  const save = async () => {
    if (!form) return;
    const err = validateHabit(form);
    if (err) return toast(err, 'error');
    try {
      if (editing) await updateHabit(editing.id, form);
      else await addHabit(form);
      onClose();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };
  const remove = async () => {
    if (!editing) return;
    if (!(await confirm({ title: `„${editing.name}“ löschen?`, text: 'Die Gewohnheit und alle Häkchen werden entfernt.', confirmLabel: 'Löschen', danger: true }))) return;
    await deleteHabit(editing.id);
    onClose();
  };

  const toggleDay = (d: number) => form && setForm({ ...form, days: form.days.includes(d) ? form.days.filter((x) => x !== d) : [...form.days, d] });

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={editing ? 'Gewohnheit bearbeiten' : form ? 'Eigene Gewohnheit' : 'Gewohnheit hinzufügen'}
      footer={
        form ? (
          <div className="flex gap-2">
            {editing && <Button variant="danger" icon={<Trash2 size={16} />} onClick={() => void remove()} aria-label="Löschen" className="!px-3.5" />}
            {!editing && (
              <Button variant="secondary" onClick={() => setForm(null)}>
                Vorlagen
              </Button>
            )}
            <Button variant="primary" block onClick={() => void save()}>
              {editing ? 'Speichern' : 'Hinzufügen'}
            </Button>
          </div>
        ) : undefined
      }
    >
      {!form ? (
        <div data-testid="habit-templates">
          <p className="mb-3 text-[13px] text-muted">Wähle eine Vorlage oder lege eine eigene an. Mit „Auto“ markierte haken sich aus deinen Daten selbst ab.</p>
          <div className="grid grid-cols-2 gap-2">
            {templates.map((t) => (
              <button
                key={t.name}
                type="button"
                onClick={() => void quickAdd(t)}
                className={clsx(
                  `chip-${t.color} flex min-h-[52px] items-center gap-2.5 rounded-2xl bg-elevated/70 px-3 py-2 text-left text-[13px] font-medium transition active:scale-[.97]`,
                )}
              >
                <HabitGlyph value={t.emoji} size={18} className="shrink-0 text-muted" />
                <span className="min-w-0 flex-1 leading-tight">{t.name}</span>
                {t.auto && <span className="shrink-0 rounded-full bg-fg/[0.06] px-1.5 py-px text-[9.5px] font-semibold uppercase tracking-[0.06em] text-subtle">Auto</span>}
              </button>
            ))}
          </div>
          <Button variant="secondary" block className="mt-3" icon={<Plus size={16} />} onClick={() => setForm(blank)}>
            Eigene Gewohnheit
          </Button>
        </div>
      ) : (
        <div className="space-y-4" data-testid="habit-form">
          <label className="block">
            <span className="label">Name</span>
            <input
              className="field mt-1.5 w-full"
              value={form.name}
              maxLength={40}
              placeholder="z. B. Dehnen"
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              aria-label="Name"
            />
          </label>

          {form.auto ? (
            <div className={`chip-${form.color} flex items-start gap-2 rounded-xl bg-elevated/70 p-3 text-[12.5px] text-muted`}>
              <span>
                <b className="text-fg">Automatisch ({AUTO_INFO[form.auto].label}).</b> {AUTO_INFO[form.auto].hint}
              </span>
            </div>
          ) : (
            <div>
              <span className="label">Wie oft am Tag?</span>
              <div className="mt-1.5 flex items-center gap-3">
                <button
                  type="button"
                  className="grid h-10 w-10 place-items-center rounded-full bg-elevated"
                  onClick={() => setForm({ ...form, target: Math.max(1, form.target - 1) })}
                  aria-label="Weniger"
                >
                  <Minus size={16} />
                </button>
                <span className="num w-16 text-center text-[17px] font-bold" data-testid="habit-target">
                  {form.target}×
                </span>
                <button
                  type="button"
                  className="grid h-10 w-10 place-items-center rounded-full bg-elevated"
                  onClick={() => setForm({ ...form, target: Math.min(20, form.target + 1) })}
                  aria-label="Mehr"
                >
                  <Plus size={16} />
                </button>
                <span className="text-[12px] text-muted">{form.target === 1 ? 'einmal abhaken' : 'pro Tipp eins mehr'}</span>
              </div>
            </div>
          )}

          <div>
            <span className="label">An welchen Tagen?</span>
            <div className="mt-1.5 flex gap-1.5" role="group" aria-label="Wochentage">
              {ALL_DAYS.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={form.days.includes(d)}
                  onClick={() => toggleDay(d)}
                  className={clsx('h-9 flex-1 rounded-full text-[12.5px] font-semibold transition', form.days.includes(d) ? 'bg-fg text-bg' : 'bg-elevated text-muted')}
                >
                  {WEEKDAYS_SHORT[d]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="label">Symbol</span>
            <div className="mt-1.5 grid grid-cols-8 gap-1.5">
              {[...new Set([habitIconKey(form.emoji) ?? form.emoji, ...EMOJIS])].slice(0, 32).map((e) => (
                <button
                  key={e}
                  type="button"
                  aria-pressed={form.emoji === e}
                  onClick={() => setForm({ ...form, emoji: e })}
                  aria-label={`Symbol ${ICON_LABELS[e] ?? e}`}
                  className={clsx('grid aspect-square place-items-center rounded-xl transition', form.emoji === e ? 'bg-fg text-bg' : 'bg-elevated/70 text-muted')}
                >
                  <HabitGlyph value={e} size={18} />
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="label">Farbe</span>
            <div className="mt-1.5 flex gap-2.5">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Farbe ${c}`}
                  aria-pressed={form.color === c}
                  onClick={() => setForm({ ...form, color: c })}
                  className={clsx(`chip-${c} h-8 w-8 rounded-full transition`, form.color === c && 'ring-2 ring-fg/70 ring-offset-2 ring-offset-surface')}
                  style={{ background: 'rgb(var(--chip))' }}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </Sheet>
  );
}
