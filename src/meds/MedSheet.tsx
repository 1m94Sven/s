import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Plus, Trash2, X } from 'lucide-react';
import type { HabitColor, Med } from '@/db/types';
import { Sheet } from '@/components/ui/Sheet';
import { Button } from '@/components/ui/Button';
import { Toggle } from '@/components/ui/Toggle';
import { useFeedback } from '@/components/ui/Feedback';
import { parseDecimal } from '@/lib/units';
import { FORMS, TIME_PRESETS, formOf, type MedInput } from './model';
import { MedIcon } from './parts';
import { deleteMed, restoreMed, saveMed } from './repo';
import { reminderPermission } from './notify';

const COLORS: HabitColor[] = ['rose', 'orange', 'amber', 'lime', 'teal', 'blue', 'indigo'];
const COLOR_NAME: Record<HabitColor, string> = { rose: 'Rosa', orange: 'Orange', amber: 'Gelb', lime: 'Grün', teal: 'Türkis', blue: 'Blau', indigo: 'Violett' };
const DAYS = [
  { d: 1, l: 'Mo' },
  { d: 2, l: 'Di' },
  { d: 3, l: 'Mi' },
  { d: 4, l: 'Do' },
  { d: 5, l: 'Fr' },
  { d: 6, l: 'Sa' },
  { d: 0, l: 'So' },
];
const NOTES = ['mit dem Essen', 'auf nüchternen Magen', 'nach dem Essen', 'mit viel Wasser'];

type Form = Omit<MedInput, 'stock' | 'perDose'> & { stock: string; perDose: string; asNeeded: boolean };
const txt = (n: number | null) => (n == null ? '' : String(n).replace('.', ','));

export function MedSheet({ open, onClose, editing, count }: { open: boolean; onClose: () => void; editing: Med | null; count: number }) {
  const { toast, confirm } = useFeedback();
  const [f, setF] = useState<Form | null>(null);
  useEffect(() => {
    if (!open) return;
    setF(
      editing
        ? { ...editing, stock: txt(editing.stock), perDose: txt(editing.perDose), asNeeded: !editing.times.length }
        : {
            name: '',
            dose: '',
            form: 'tablet',
            color: COLORS[count % COLORS.length],
            times: ['08:00'],
            days: [0, 1, 2, 3, 4, 5, 6],
            note: '',
            stock: '',
            perDose: '1',
            remind: true,
            asNeeded: false,
          },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing?.id]);
  const set = (p: Partial<Form>) => setF((x) => (x ? { ...x, ...p } : x));

  const save = async () => {
    if (!f) return;
    const stock = f.stock.trim() ? parseDecimal(f.stock) : null;
    if (f.stock.trim() && stock == null) return toast('Bitte prüfe den Vorrat.', 'error');
    if (!f.asNeeded && !f.times.length) return toast('Bitte füge eine Uhrzeit hinzu oder wähle „Bei Bedarf“.', 'error');
    try {
      await saveMed(
        {
          name: f.name,
          dose: f.dose,
          form: f.form,
          color: f.color,
          times: f.asNeeded ? [] : f.times,
          days: f.days,
          note: f.note,
          stock,
          perDose: parseDecimal(f.perDose) ?? 0,
          remind: f.remind,
        },
        editing?.id,
      );
    } catch (e) {
      return toast((e as Error).message, 'error');
    }
    onClose();
    toast(editing ? 'Gespeichert' : `${f.name.trim()} hinzugefügt`, 'success');
    if (f.remind && !f.asNeeded) void reminderPermission(true).catch(() => {});
  };
  const remove = async () => {
    if (!editing || !(await confirm({ title: `${editing.name} löschen?`, text: 'Der Plan und das Protokoll dazu werden entfernt.', confirmLabel: 'Löschen', danger: true })))
      return;
    onClose();
    const old = await deleteMed(editing.id);
    if (old) toast(`${editing.name} gelöscht`, 'info', { label: 'Rückgängig', onClick: () => void restoreMed(old) });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      tall
      title={editing ? 'Medikament bearbeiten' : 'Medikament hinzufügen'}
      footer={
        <div className="flex gap-2">
          {editing && <Button variant="danger" size="lg" icon={<Trash2 size={17} />} onClick={() => void remove()} aria-label="Medikament löschen" className="!px-4" />}
          <Button variant="primary" size="lg" block onClick={() => void save()}>
            {editing ? 'Speichern' : 'Hinzufügen'}
          </Button>
        </div>
      }
    >
      {f && (
        <div className="space-y-5" data-testid="med-form">
          <div className="space-y-2.5">
            <label className="block">
              <span className="label mb-1.5 block">Name</span>
              <input
                className="field"
                value={f.name}
                maxLength={60}
                placeholder="z. B. Vitamin D"
                autoComplete="off"
                onChange={(e) => set({ name: e.target.value })}
                aria-label="Name"
              />
            </label>
            <label className="block">
              <span className="label mb-1.5 block">Dosis</span>
              <input
                className="field"
                value={f.dose}
                maxLength={60}
                placeholder="z. B. 1 Tablette oder 20 mg"
                autoComplete="off"
                onChange={(e) => set({ dose: e.target.value })}
                aria-label="Dosis"
              />
            </label>
          </div>

          <div>
            <span className="label mb-1.5 block">Form</span>
            <div className={`chip-${f.color} grid grid-cols-4 gap-1.5`} role="radiogroup" aria-label="Form">
              {FORMS.map((x) => {
                const on = x.id === f.form;
                return (
                  <button
                    key={x.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => set({ form: x.id })}
                    className={clsx(
                      'flex flex-col items-center gap-1 rounded-2xl py-2.5 text-[11px] font-semibold transition active:scale-95',
                      on ? 'ring-2' : 'bg-elevated/70 text-muted',
                    )}
                    style={on ? { background: 'rgb(var(--chip) / 0.14)', ['--tw-ring-color' as string]: 'rgb(var(--chip))' } : undefined}
                  >
                    <span style={on ? { color: 'rgb(var(--chip))' } : undefined}>
                      <MedIcon form={x.id} />
                    </span>
                    {x.label}
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 flex justify-between" role="radiogroup" aria-label="Farbe">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={c === f.color}
                  aria-label={COLOR_NAME[c]}
                  onClick={() => set({ color: c })}
                  className={`chip-${c} grid h-11 w-10 place-items-center`}
                >
                  <span
                    className={clsx('h-7 w-7 rounded-full transition', c === f.color && 'ring-2 ring-fg ring-offset-2 ring-offset-surface')}
                    style={{ background: 'rgb(var(--chip))' }}
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="label">Wann?</span>
              <span className="flex items-center gap-2 text-[12.5px] text-muted">
                Bei Bedarf
                <Toggle checked={f.asNeeded} onChange={(v) => set({ asNeeded: v, times: v || f.times.length ? f.times : ['08:00'] })} label="Bei Bedarf" />
              </span>
            </div>
            {f.asNeeded ? (
              <p className="rounded-2xl bg-elevated/70 p-3.5 text-[12.5px] text-muted">
                Keine festen Zeiten. Du trägst jede Einnahme mit einem Tipp ein und siehst, wann die letzte war.
              </p>
            ) : (
              <>
                <div className="space-y-1.5">
                  {f.times.map((t, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="time"
                        className="field num flex-1"
                        value={t}
                        aria-label={`Uhrzeit ${i + 1}`}
                        onChange={(e) => set({ times: f.times.map((x, j) => (j === i ? e.target.value : x)) })}
                      />
                      <button
                        type="button"
                        aria-label={`Uhrzeit ${t} entfernen`}
                        onClick={() => set({ times: f.times.filter((_, j) => j !== i) })}
                        className="grid h-11 w-11 place-items-center rounded-xl bg-elevated text-muted"
                      >
                        <X size={17} />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {TIME_PRESETS.filter((p) => !f.times.includes(p.time)).map((p) => (
                    <button
                      key={p.time}
                      type="button"
                      onClick={() => set({ times: [...f.times, p.time].sort() })}
                      className="flex min-h-[36px] items-center gap-1 rounded-full bg-elevated px-3 text-[12px] font-semibold text-muted active:scale-95"
                    >
                      <Plus size={13} /> {p.label}
                    </button>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-7 gap-1" role="group" aria-label="Tage">
                  {DAYS.map(({ d, l }) => {
                    const on = f.days.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={on}
                        onClick={() => set({ days: on ? f.days.filter((x) => x !== d) : [...f.days, d] })}
                        className={clsx('h-10 rounded-xl text-[12.5px] font-semibold transition', on ? 'bg-fg text-bg' : 'bg-elevated text-muted')}
                      >
                        {l}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-[13.5px] font-semibold">Erinnern</span>
                  <Toggle checked={f.remind} onChange={(v) => set({ remind: v })} label="Erinnern" />
                </div>
              </>
            )}
          </div>

          <div>
            <label className="block">
              <span className="label mb-1.5 block">Hinweis</span>
              <input
                className="field"
                value={f.note}
                maxLength={200}
                placeholder="optional"
                autoComplete="off"
                onChange={(e) => set({ note: e.target.value })}
                aria-label="Hinweis"
              />
            </label>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {NOTES.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={f.note === n}
                  onClick={() => set({ note: f.note === n ? '' : n })}
                  className={clsx('min-h-[36px] rounded-full px-3 text-[12px] font-semibold', f.note === n ? 'bg-fg text-bg' : 'bg-elevated text-muted')}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="label mb-1.5 block">Vorrat</span>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block text-[11.5px] text-muted">
                Noch da ({formOf(f.form).unit})
                <input
                  className="field num mt-1"
                  inputMode="decimal"
                  value={f.stock}
                  placeholder="optional"
                  onChange={(e) => set({ stock: e.target.value.replace(/[^\d.,]/g, '') })}
                  aria-label="Vorrat"
                />
              </label>
              <label className="block text-[11.5px] text-muted">
                Pro Einnahme
                <input
                  className="field num mt-1"
                  inputMode="decimal"
                  value={f.perDose}
                  onChange={(e) => set({ perDose: e.target.value.replace(/[^\d.,]/g, '') })}
                  aria-label="Menge pro Einnahme"
                />
              </label>
            </div>
            <p className="mt-1.5 text-[11.5px] text-subtle">heben zählt mit und zeigt dir, wenn der Vorrat nur noch eine Woche reicht.</p>
          </div>
        </div>
      )}
    </Sheet>
  );
}
