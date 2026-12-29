import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { ChevronsUpDown } from 'lucide-react';
import { vibrate } from '@/services/feedback';
import { parseDecimal } from '@/lib/units';
import { Sheet } from './Sheet';
import { Button } from './Button';

const ROW = 38;

/**
 * One drum of the picker: native scrolling with snap points, so it spins and settles like a real wheel.
 * It is decoration for assistive technology – the text field above it carries the value.
 */
function Drum({
  count,
  index,
  format,
  onChange,
  rows,
  dim,
  align = 'center',
}: {
  count: number;
  index: number;
  format: (i: number) => string;
  onChange: (i: number) => void;
  rows: number;
  dim: boolean;
  align?: 'center' | 'left' | 'right';
}) {
  const ref = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLSpanElement | null)[]>([]);
  const shown = useRef(index);
  /** the user is turning it (otherwise scroll events come from setting the value) */
  const turning = useRef(false);
  const idle = useRef<ReturnType<typeof setTimeout>>();
  const styled = useRef<[number, number]>([0, -1]);

  /** curve the rows around the centre like a drum */
  const paint = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const pos = el.scrollTop / ROW;
    const reach = Math.ceil(rows / 2) + 1;
    const from = Math.max(0, Math.floor(pos) - reach);
    const to = Math.min(count - 1, Math.ceil(pos) + reach);
    const [a, b] = styled.current;
    for (let i = a; i <= b; i++) if (i < from || i > to) items.current[i]?.removeAttribute('style');
    for (let i = from; i <= to; i++) {
      const n = items.current[i];
      if (!n) continue;
      const d = i - pos;
      const near = Math.max(0, 1 - Math.abs(d));
      n.style.transform = `perspective(320px) rotateX(${Math.max(-70, Math.min(70, -d * 24))}deg) scale(${1 + near * 0.16})`;
      n.style.opacity = String(Math.max(0.12, 1 - Math.abs(d) * 0.36));
      n.style.fontWeight = near > 0.5 ? '700' : '500';
    }
    styled.current = [from, to];
  }, [count, rows]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || turning.current) return;
    shown.current = index;
    if (Math.abs(el.scrollTop - index * ROW) > 1) el.scrollTop = index * ROW;
    paint();
  }, [index, paint]);
  useEffect(() => () => clearTimeout(idle.current), []);

  const settle = () => {
    clearTimeout(idle.current);
    idle.current = setTimeout(() => {
      turning.current = false;
      const el = ref.current;
      // some browsers stop between two rows
      if (el && Math.abs(el.scrollTop - shown.current * ROW) > 1) el.scrollTo({ top: shown.current * ROW, behavior: 'smooth' });
    }, 160);
  };
  const turn = () => {
    turning.current = true;
    settle();
  };
  const onScroll = () => {
    paint();
    if (!turning.current) return;
    settle();
    const i = Math.max(0, Math.min(count - 1, Math.round(ref.current!.scrollTop / ROW)));
    if (i === shown.current) return;
    shown.current = i;
    vibrate(4);
    onChange(i);
  };
  const pick = (i: number) => {
    if (i === shown.current) return onChange(i); // tapping the middle takes over the value shown
    turn();
    ref.current?.scrollTo({ top: i * ROW, behavior: 'smooth' });
  };

  return (
    <div
      ref={ref}
      data-drum
      tabIndex={-1}
      onScroll={onScroll}
      onPointerDown={turn}
      onTouchStart={turn}
      onTouchMove={turn}
      onWheel={turn}
      className={clsx('wheel relative min-w-0 flex-1 overscroll-contain outline-none', dim && 'opacity-45')}
      style={{ height: rows * ROW, paddingBlock: ((rows - 1) / 2) * ROW }}
    >
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          onClick={() => pick(i)}
          className={clsx(
            'num flex cursor-pointer select-none snap-center items-center text-[20px] tracking-[-0.02em]',
            align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end pr-1' : 'justify-start pl-1',
          )}
          style={{ height: ROW }}
        >
          {/* the curve sits on an inner element: transforms on the row itself would move its snap point */}
          <span ref={(n) => (items.current[i] = n)} className="block">
            {format(i)}
          </span>
        </div>
      ))}
    </div>
  );
}

const show = (v: number, decimals: number) => v.toFixed(decimals).replace('.', ',');

export interface MeasureProps {
  /** name of the text field */
  label: string;
  /** as typed (German decimal comma), empty = nothing chosen yet */
  value: string;
  onChange: (v: string) => void;
  unit: string;
  min: number;
  max: number;
  decimals?: 0 | 1;
  /** where the wheel stands while nothing is chosen */
  start: number;
  rows?: 3 | 5;
  id?: string;
  required?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
  onEnter?: () => void;
  className?: string;
}

/**
 * Weight and height on a wheel. The big number on top is a normal text field: tap it to type, or use the arrow keys.
 * While nothing is chosen the wheel is dimmed and the value stays empty – no made-up numbers.
 */
export function MeasureWheel({ label, value, onChange, unit, min, max, decimals = 0, start, rows = 5, id, required, invalid, autoFocus, onEnter, className }: MeasureProps) {
  const parsed = parseDecimal(value);
  const has = parsed != null;
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const steps = 10 ** decimals;
  const v = Math.round(clamp(parsed ?? start) * steps) / steps;
  const whole = Math.floor(v + 1e-9);
  const tenth = Math.round((v - whole) * 10);
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  // the drums report one after the other – read the newest value, not the one of the last render
  const now = useRef({ whole, tenth });
  now.current = { whole, tenth };
  const set = (p: Partial<{ whole: number; tenth: number }>) => {
    now.current = { ...now.current, ...p };
    onChange(show(clamp(now.current.whole + (decimals ? now.current.tenth / 10 : 0)), decimals));
  };
  return (
    <div className={clsx('rounded-2xl bg-elevated/70 px-2 pb-2 pt-2.5', invalid && 'ring-2 ring-bad/60', className)} data-testid="measure-wheel">
      <div className="flex items-baseline justify-center gap-1.5">
        <input
          id={id}
          className="num min-w-[2.2ch] rounded-lg bg-transparent px-0.5 py-0.5 text-center !text-[28px] font-bold leading-none tracking-[-0.03em] outline-none placeholder:text-subtle/70 focus-visible:bg-surface"
          // as wide as the number, so that number and unit stay centred together
          style={{ width: `calc(${Math.max(2, value.length)}ch + 12px)` }}
          inputMode={decimals ? 'decimal' : 'numeric'}
          autoComplete="off"
          aria-label={label}
          aria-required={required || undefined}
          aria-invalid={invalid || undefined}
          autoFocus={autoFocus}
          placeholder="–"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(decimals ? /[^\d.,]/g : /\D/g, ''))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onEnter?.();
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
            e.preventDefault();
            const step = (e.shiftKey ? 1 : 1 / steps) * (e.key === 'ArrowUp' ? 1 : -1);
            onChange(show(has ? clamp(Math.round((v + step) * steps) / steps) : v, decimals));
          }}
        />
        <span className="text-[14px] font-semibold text-subtle">{unit}</span>
      </div>
      <div className="relative mt-1" aria-hidden>
        <div
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 rounded-xl bg-surface shadow-[0_1px_4px_rgb(0_0_0/0.08)] dark:bg-fg/10"
          style={{ height: ROW }}
        />
        <div className="wheel-fade relative mx-auto flex max-w-[260px]">
          <Drum
            count={hi - lo + 1}
            index={Math.min(hi, Math.max(lo, whole)) - lo}
            format={(i) => String(lo + i)}
            onChange={(i) => set({ whole: lo + i })}
            rows={rows}
            dim={!has}
            align={decimals ? 'right' : 'center'}
          />
          {decimals === 1 && (
            <>
              <span className="grid place-items-center text-[20px] font-bold" style={{ height: rows * ROW }}>
                ,
              </span>
              <Drum count={10} index={tenth} format={String} onChange={(i) => set({ tenth: i })} rows={rows} dim={!has} align="left" />
            </>
          )}
        </div>
      </div>
      {!has && <p className="mt-1 text-center text-[11.5px] text-muted">Drehen oder Zahl antippen</p>}
    </div>
  );
}

/** Compact field for forms: shows the value, a tap opens the wheel in a sheet. */
export function WheelField({
  label,
  value,
  onSave,
  optional,
  hideLabel,
  ...wheel
}: Omit<MeasureProps, 'value' | 'onChange' | 'onEnter' | 'autoFocus' | 'invalid' | 'required'> & {
  value: number | null;
  onSave: (v: number | null) => void | Promise<void>;
  optional?: boolean;
  hideLabel?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const d = wheel.decimals ?? 0;
  const plain = (n: number) => String(Math.round(n * 10 ** d) / 10 ** d).replace('.', ',');
  const save = async () => {
    const v = parseDecimal(text);
    if (v == null || v < wheel.min || v > wheel.max) return setErr(`Bitte einen Wert zwischen ${wheel.min} und ${wheel.max} ${wheel.unit} wählen.`);
    await onSave(Math.round(v * 10 ** d) / 10 ** d);
    setOpen(false);
  };
  return (
    <div className={wheel.className}>
      {!hideLabel && <span className="mb-1 block text-[11.5px] font-semibold text-muted">{label}</span>}
      <button
        type="button"
        onClick={() => (setText(value == null ? '' : plain(value)), setErr(''), setOpen(true))}
        className="field flex items-center justify-between gap-2 text-left"
        aria-label={`${label}: ${value == null ? 'nicht angegeben' : `${plain(value)} ${wheel.unit}`}`}
      >
        <span className={clsx('num truncate', value == null && 'text-subtle')}>
          {value == null ? 'Wählen' : plain(value)}
          {value != null && <span className="ml-1 text-[12.5px] text-subtle">{wheel.unit}</span>}
        </span>
        <ChevronsUpDown size={15} className="shrink-0 text-subtle" />
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={label}
        footer={
          <div className="flex gap-2">
            {optional && value != null && (
              <Button size="lg" onClick={() => (void onSave(null), setOpen(false))}>
                Entfernen
              </Button>
            )}
            <Button variant="primary" size="lg" block onClick={() => void save()}>
              Übernehmen
            </Button>
          </div>
        }
      >
        <MeasureWheel {...wheel} className="" label={label} value={text} onChange={(t) => (setText(t), setErr(''))} onEnter={() => void save()} />
        {err && <p className="mt-2 animate-shake text-center text-[13px] font-medium text-bad">{err}</p>}
      </Sheet>
    </div>
  );
}
