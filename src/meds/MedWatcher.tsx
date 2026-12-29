import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { BellRing, Check } from 'lucide-react';
import { useNow, useSettings } from '@/hooks/useData';
import { playRestDone, systemNotify, vibrate } from '@/services/feedback';
import { openDoses } from './model';
import { SNOOZE_MIN, isNative, listenForActions, reminderText, snoozeNative, syncMedReminders, takeKeys } from './notify';
import { useMeds } from './useMeds';

const KEY = 'heben-med-snooze';
const read = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
};
const write = (v: Record<string, number>) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* ignore */
  }
};
/** the banner comes up only for a while – older doses are on the home screen and on the page */
const BANNER_MIN = 60;

/** While heben is open: a banner with sound as soon as a dose is due. Plans the messages of the native app as well. */
export function MedWatcher() {
  const data = useMeds();
  const active = !!data?.meds.some((m) => m.remind && m.times.length);
  const now = useNow(active, 5000);
  const settings = useSettings();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [snooze, setSnooze] = useState(read);
  const rung = useRef(new Set<string>());

  useEffect(() => {
    void syncMedReminders();
    const vis = () => document.visibilityState === 'visible' && void syncMedReminders();
    document.addEventListener('visibilitychange', vis);
    let off: (() => void) | undefined;
    let gone = false;
    void listenForActions(() => nav('/meds')).then((f) => (gone ? f() : (off = f)));
    return () => {
      gone = true;
      off?.();
      document.removeEventListener('visibilitychange', vis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const due = active
    ? openDoses(data!.meds, data!.logs, now).filter((d) => d.med.remind && (snooze[d.id] ?? 0) <= now && now - Math.max(d.at, snooze[d.id] ?? 0) < BANNER_MIN * 60_000)
    : [];
  const key = due.map((d) => `${d.id}@${snooze[d.id] ?? 0}`).join('|');
  const text = due.length ? reminderText({ at: due[0].at, time: due[0].time, date: due[0].date, doses: due }, false) : '';

  useEffect(() => {
    const fresh = key.split('|').filter((k) => k && !rung.current.has(k));
    if (!fresh.length) return;
    fresh.forEach((k) => rung.current.add(k));
    if (isNative()) return; // the system message rings itself
    // browsers allow sound and vibration only after the first tap
    const touched = navigator.userActivation?.hasBeenActive ?? true;
    if (settings.sound && touched) playRestDone();
    if (settings.vibration && touched) vibrate([180, 90, 180]);
    void systemNotify('Medikament', settings.medPrivate ? 'Zeit für deine Einnahme.' : text, 'heben-med');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // the page itself shows open doses at the top
  if (!due.length || pathname === '/meds') return null;
  const ids = due.map((d) => d.id);
  const later = () => {
    const until = Date.now() + SNOOZE_MIN * 60_000;
    const next = { ...Object.fromEntries(Object.entries(read()).filter(([, t]) => t > Date.now() - 86_400_000)), ...Object.fromEntries(ids.map((i) => [i, until])) };
    write(next);
    setSnooze(next);
    void snoozeNative(ids, settings.medPrivate ? 'Zeit für deine Einnahme.' : text);
  };
  return createPortal(
    <div
      role="alertdialog"
      aria-label="Medikament fällig"
      data-testid="med-banner"
      className="fixed inset-x-3 z-[75] mx-auto max-w-md animate-rise rounded-[22px] border border-line/70 bg-surface p-3.5 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.45)]"
      style={{ top: 'calc(var(--safe-top) + 10px)' }}
    >
      <button type="button" onClick={() => nav('/meds')} className="flex w-full items-center gap-3 text-left">
        <span className={`chip chip-${due[0].med.color} h-11 w-11 shrink-0 rounded-2xl`}>
          <BellRing size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="num block text-[12px] font-medium text-muted">{due[0].time} Uhr · Zeit für deine Einnahme</span>
          <span className="line-clamp-2 block text-[14.5px] font-semibold leading-snug">{text}</span>
        </span>
      </button>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={later} className="h-11 rounded-xl bg-elevated text-[13.5px] font-semibold active:scale-[.98]">
          In {SNOOZE_MIN} Min.
        </button>
        <button
          type="button"
          onClick={() => (vibrate([12, 40, 18]), void takeKeys(ids))}
          className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-accent text-[13.5px] font-semibold text-accent-fg active:scale-[.98]"
        >
          <Check size={17} strokeWidth={3} /> Genommen
        </button>
      </div>
    </div>,
    document.body,
  );
}
