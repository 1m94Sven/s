import { useLayoutEffect, useRef, useState } from 'react';
import clsx from 'clsx';

/**
 * Segmented control with a selection pill that glides to the chosen option.
 * Labels are never cut off: options take the width they need (the pill is measured),
 * and if a control is wider than its row it scrolls sideways instead of truncating.
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  size = 'md',
  className,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  size?: 'sm' | 'md';
  className?: string;
  label?: string;
}) {
  const idx = options.findIndex((o) => o.value === value);
  const wrap = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const btnAt = () => el.querySelectorAll<HTMLButtonElement>('button[role="radio"]')[idx];
    const measure = () => {
      const btn = btnAt();
      setPill(btn ? { x: btn.offsetLeft, w: btn.offsetWidth } : null);
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    // keep the chosen option visible when the control scrolls
    const btn = btnAt();
    if (btn && el.scrollWidth > el.clientWidth) el.scrollLeft = Math.max(0, btn.offsetLeft - (el.clientWidth - btn.offsetWidth) / 2);
    return () => ro?.disconnect();
  }, [idx, options.length]);

  return (
    <div ref={wrap} role="radiogroup" aria-label={label} className={clsx('scroll-x relative flex max-w-full overflow-x-auto rounded-full bg-elevated p-1', className)}>
      {idx >= 0 && pill && (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-1 top-1 rounded-full bg-surface shadow-[0_1px_3px_rgb(0_0_0/0.12)] transition-[transform,width] duration-300 ease-[cubic-bezier(.3,1.25,.55,1)] dark:bg-line"
          style={{ left: 0, width: pill.w, transform: `translateX(${pill.x}px)` }}
        />
      )}
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            'relative z-[1] flex-1 basis-auto whitespace-nowrap rounded-full font-medium transition-colors duration-200',
            size === 'sm' ? 'px-2.5 py-1.5 text-[11.5px]' : 'px-3 py-2 text-[12.5px]',
            value === o.value ? 'text-fg' : 'text-muted hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
