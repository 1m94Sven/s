import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';

type Field = HTMLInputElement | HTMLTextAreaElement;
const NO_KEYBOARD = new Set(['checkbox', 'radio', 'range', 'file', 'button', 'submit', 'reset', 'color', 'image', 'hidden', 'date', 'time', 'month', 'week', 'datetime-local']);

/** Fields that open the on-screen keyboard. */
export function isTextField(el: EventTarget | null): el is Field {
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
  return el instanceof HTMLInputElement && !NO_KEYBOARD.has(el.type) && !el.readOnly && !el.disabled;
}

interface Place {
  top: number;
  right: number;
}

/**
 * Closing the keyboard, everywhere in the app:
 *  - Enter leaves the field – what was typed stays as it is. Fields that save or search on Enter still do so first
 *    (their own handler runs before this one). Shift+Enter makes a new line in notes.
 *  - A tick floats just above the keyboard, for number pads that have no Enter key.
 */
export function KeyboardDone() {
  const [place, setPlace] = useState<Place | null>(null);
  const field = useRef<Field | null>(null);

  useEffect(() => {
    const vv = window.visualViewport;
    const touch = () => matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    const framed = window.parent !== window;
    /** tallest window seen at this width = the height without a keyboard */
    let full = { w: window.innerWidth, h: window.innerHeight };
    let raf = 0;

    const locate = () => {
      const el = field.current;
      if (!el || !el.isConnected || document.activeElement !== el || !touch()) return setPlace(null);
      const height = vv?.height ?? window.innerHeight;
      const bottom = (vv?.offsetTop ?? 0) + height;
      const right = Math.max(12, window.innerWidth - (vv?.offsetLeft ?? 0) - (vv?.width ?? window.innerWidth) + 12);
      if (full.h - height > 120 && (vv?.scale ?? 1) < 1.05) return setPlace({ top: bottom - 54, right });
      // inside a preview frame the page is not told about the keyboard: put the tick next to the field
      if (framed) {
        const r = el.getBoundingClientRect();
        const below = r.bottom + 8;
        return setPlace({ top: below + 46 < window.innerHeight ? below : Math.max(8, r.top - 52), right });
      }
      setPlace(null);
    };
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (window.innerWidth !== full.w) full = { w: window.innerWidth, h: window.innerHeight };
        else full.h = Math.max(full.h, window.innerHeight);
        locate();
      });
    };
    const onIn = (e: FocusEvent) => {
      field.current = isTextField(e.target) ? e.target : null;
      // the Enter key of the keyboard shows "done" unless the field says something else
      if (field.current && !field.current.enterKeyHint) field.current.enterKeyHint = 'done';
      update();
    };
    const onOut = () => {
      field.current = null;
      update();
    };
    const onKey = (e: KeyboardEvent) => {
      const el = e.target;
      if (e.key !== 'Enter' || e.isComposing || e.shiftKey || !isTextField(el)) return;
      if (el instanceof HTMLTextAreaElement) {
        if (e.defaultPrevented) return;
        e.preventDefault(); // no extra line: the text stays exactly as typed
      }
      // after the browser had the chance to submit a form
      setTimeout(() => document.activeElement === el && el.blur(), 0);
    };
    document.addEventListener('focusin', onIn);
    document.addEventListener('focusout', onOut);
    document.addEventListener('keydown', onKey);
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('focusin', onIn);
      document.removeEventListener('focusout', onOut);
      document.removeEventListener('keydown', onKey);
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, []);

  if (!place) return null;
  return createPortal(
    <button
      type="button"
      data-testid="keyboard-done"
      aria-label="Tastatur schließen"
      // keep the focus (and the keyboard) until the tap is complete
      onPointerDown={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => field.current?.blur()}
      className="fixed z-[90] flex h-11 items-center gap-1.5 rounded-full bg-fg pl-3.5 pr-4 text-[14px] font-semibold text-bg shadow-[0_6px_20px_-4px_rgb(0_0_0/0.4)] transition-transform animate-pop active:scale-95"
      style={{ top: place.top, right: place.right }}
    >
      <Check size={19} strokeWidth={3} /> Fertig
    </button>,
    document.body,
  );
}
