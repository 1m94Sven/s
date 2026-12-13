import { useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { MoreHorizontal, WifiOff } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { navFor } from './nav';
import { ActiveWorkoutBar } from './ActiveWorkoutBar';
import { useActiveWorkout, useOnline, useSettings } from '@/hooks/useData';
import { Logo } from './Logo';
import { AppTour } from '@/tour/AppTour';
import { vibrate } from '@/services/feedback';

export function AppShell() {
  const active = useActiveWorkout();
  const online = useOnline();
  const loc = useLocation();
  const onWorkout = loc.pathname.startsWith('/workout');
  const nav = useNavigate();
  const [more, setMore] = useState(false);
  const { cleanMode } = useSettings();
  const NAV = navFor(!!cleanMode);
  const secondary = NAV.filter((n) => !n.primary);
  const moreItem = secondary.find((n) => loc.pathname.startsWith(n.to));
  const moreActive = !!moreItem;
  // "Mehr" takes the colour of the area that is currently open behind it
  const moreArea = moreItem?.tint ?? moreItem?.area ?? 'neutral';
  const primary = NAV.filter((n) => n.primary);
  const tabIdx = tabIndex(loc.pathname, primary.map((n) => n.to));
  const slide = useSlideDirection(loc.pathname, tabIdx);
  const slots = primary.length + 1;
  const scrub = useTabScrub(slots, (i) => (i < primary.length ? nav(primary[i].to) : setMore(true)));
  const shownIdx = scrub.hover ?? tabIdx;
  const glider = shownIdx === primary.length ? moreArea : (primary[shownIdx]?.area ?? 'neutral');

  return (
    <div className="min-h-dvh lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line/70 bg-surface/60 px-4 py-6 lg:flex">
        <div className="mb-8 flex items-center gap-2.5 px-2">
          <Logo size={34} />
          <div>
            <div className="text-[16.5px] font-bold leading-none tracking-tight">heben</div>
            <div className="mt-0.5 text-[10.5px] font-medium text-subtle">Fitness &amp; Lifestyle</div>
          </div>
        </div>
        <nav className="flex flex-col gap-0.5 overflow-y-auto" aria-label="Hauptnavigation">
          {(['Heute', 'Training', 'Kettli', 'Freunde', 'Körper & Ernährung', 'App'] as const).filter((g) => NAV.some((n) => n.group === g)).map((g) => (
            <div key={g} className="mb-3">
              {g !== 'Heute' && <div className="label mb-1 px-3">{g}</div>}
              {NAV.filter((n) => n.group === g).map(({ to, label, icon: I, area, tint }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  data-tour={`nav-${to}`}
                  className={({ isActive }) =>
                    clsx(
                      `chip-${tint ?? area ?? 'neutral'} flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-semibold transition`,
                      isActive ? 'nav-pill text-fg' : 'text-muted hover:bg-elevated/60 hover:text-fg',
                    )
                  }
                >
                  <I size={18} className="nav-ink" />
                  {label}
                  {to === '/workout' && active && <span className="ml-auto h-2 w-2 animate-pulse-ring rounded-full bg-accent" />}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        {!online && (
          <div className="mt-auto flex items-center gap-2 rounded-xl bg-elevated px-3 py-2 text-[11.5px] font-medium text-muted">
            <WifiOff size={14} /> Offline – alles wird lokal gespeichert
          </div>
        )}
      </aside>

      <main className="min-w-0 flex-1 overflow-x-clip">
        {!online && (
          <div className="flex items-center justify-center gap-2 bg-elevated py-1 text-[11.5px] font-medium text-muted lg:hidden" style={{ paddingTop: 'calc(var(--safe-top) + 4px)' }}>
            <WifiOff size={13} /> Offline-Modus – Daten werden lokal gespeichert
          </div>
        )}
        {/* keyed by path → every page change plays the entry animation */}
        <div key={loc.pathname} className={slide > 0 ? 'slide-from-right' : slide < 0 ? 'slide-from-left' : 'page-transition'} data-slide={slide}>
          <Outlet />
        </div>
      </main>

      {active && !onWorkout && <ActiveWorkoutBar workout={active} />}

      {/* Mobile bottom navigation – floating glass pill */}
      <nav
        aria-label="Hauptnavigation"
        className="fixed inset-x-0 bottom-0 z-40 px-3 lg:hidden"
        style={{ paddingBottom: 'calc(var(--safe-bottom) + 8px)' }}
      >
        <div
          ref={scrub.ref}
          {...scrub.handlers}
          data-testid="tab-bar"
          data-scrubbing={scrub.x != null ? 'true' : undefined}
          className="relative mx-auto flex h-[var(--nav-h)] max-w-md touch-none select-none items-stretch justify-around rounded-[26px] bg-surface/80 px-1.5 shadow-[0_10px_40px_-10px_rgb(0_0_0/0.45),0_0_0_0.5px_rgb(var(--fg)/0.08)] backdrop-blur-2xl backdrop-saturate-150"
        >
          {/* one highlight that glides from tab to tab */}
          <span
            aria-hidden
            data-testid="tab-glider"
            className={clsx(`tab-glider chip-${glider} pointer-events-none absolute inset-y-0 left-1.5 flex flex-col items-center justify-center gap-[3px]`, scrub.x != null && 'tab-glider-drag')}
            style={{ width: `calc((100% - 12px) / ${slots})`, transform: scrub.x != null ? `translateX(${scrub.x}px)` : `translateX(${tabIdx * 100}%)` }}
          >
            <span className="nav-pill h-8 w-14 rounded-full" />
            <span className="h-[10px]" />
          </span>
          {primary.map(({ to, label, icon: I, center, area }) => (
            <NavLink key={to} to={to} end={to === '/'} data-tour={`nav-${to}`} className={`chip-${area ?? 'neutral'} relative flex flex-1 flex-col items-center justify-center gap-[3px]`}>
              {({ isActive }) => (
                <>
                  <span className={clsx('nav-ink relative flex h-8 w-14 items-center justify-center rounded-full transition', isActive && 'nav-pop')}>
                    <I size={21} strokeWidth={isActive ? 2.3 : 1.9} />
                    {center && active && <span className="nav-dot absolute right-2.5 top-1 h-2 w-2 animate-pulse rounded-full" aria-hidden />}
                  </span>
                  <span className={clsx('text-[10px] leading-none transition', isActive ? 'nav-ink font-semibold' : 'font-medium text-subtle')}>{center && active ? 'Läuft' : label}</span>
                </>
              )}
            </NavLink>
          ))}
          <button onClick={() => setMore(true)} data-tour="nav-more" className={`chip-${moreArea} flex flex-1 flex-col items-center justify-center gap-[3px]`} aria-label="Weitere Bereiche">
            <span className={clsx('nav-ink flex h-8 w-14 items-center justify-center rounded-full transition', moreActive && 'nav-pop')}>
              <MoreHorizontal size={21} strokeWidth={moreActive ? 2.3 : 1.9} />
            </span>
            <span className={clsx('text-[10px] leading-none', moreActive ? 'nav-ink font-semibold' : 'font-medium text-subtle')}>Mehr</span>
          </button>
        </div>
      </nav>

      <AppTour />

      <Sheet open={more} onClose={() => setMore(false)} title="Weitere Bereiche">
        <div className="grid grid-cols-3 gap-2">
          {secondary.map(({ to, label, icon: I, area, tint }) => (
            <button
              key={to}
              onClick={() => {
                setMore(false);
                nav(to);
              }}
              className={clsx(
                `chip-${tint ?? area ?? 'neutral'} flex flex-col items-center gap-1.5 rounded-2xl px-2 py-3 text-[12.5px] font-medium transition`,
                loc.pathname.startsWith(to) ? 'nav-pill' : 'hover:bg-elevated',
              )}
            >
              <span className={clsx('chip h-10 w-10 rounded-2xl', `chip-${tint ?? area ?? 'neutral'}`)}>
                <I size={21} />
              </span>
              {label}
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}

/** Position of a path in the bottom bar: its tab, or the "Mehr" slot for everything else. */
export function tabIndex(path: string, tabs: string[]): number {
  const i = tabs.findIndex((t) => (t === '/' ? path === '/' : path === t || path.startsWith(`${t}/`)));
  return i >= 0 ? i : tabs.length;
}

/** +1 = the new page lies to the right in the bottom bar (slides in from the right), -1 = to the left, 0 = same tab. */
function useSlideDirection(path: string, idx: number): number {
  const last = useRef({ path, idx, dir: 0 });
  if (last.current.path !== path) last.current = { path, idx, dir: Math.sign(idx - last.current.idx) };
  return last.current.dir;
}

/**
 * Slide a finger along the bottom bar: the highlight follows the finger, each new tab gives a short
 * vibration, and letting go opens the tab underneath. A plain tap still works as before.
 * Fingers use touch events (browsers may cancel a pointer mid-slide), mouse and pen use pointer events.
 */
function useTabScrub(slots: number, select: (i: number) => void) {
  const ref = useRef<HTMLDivElement>(null);
  const [x, setX] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const st = useRef<{ id: number | null; x0: number; on: boolean; idx: number | null; swallow: boolean }>({ id: null, x0: 0, on: false, idx: null, swallow: false });
  const start = (id: number, clientX: number) => {
    st.current = { id, x0: clientX, on: false, idx: null, swallow: false };
  };
  /** returns true once the gesture became a slide */
  const moveTo = (clientX: number): boolean => {
    const s = st.current;
    if (!s.on) {
      if (Math.abs(clientX - s.x0) < 10) return false;
      s.on = true;
    }
    const r = ref.current!.getBoundingClientRect();
    const pad = 6; // px-1.5
    const w = (r.width - pad * 2) / slots;
    const left = r.left + pad;
    setX(Math.min(Math.max(clientX - left - w / 2, 0), w * (slots - 1)));
    const idx = Math.min(slots - 1, Math.max(0, Math.floor((clientX - left) / w)));
    if (idx !== s.idx) {
      if (s.idx != null) vibrate(6);
      s.idx = idx;
      setHover(idx);
    }
    return true;
  };
  const finish = (commit: boolean) => {
    const s = st.current;
    const idx = s.idx;
    if (s.on) s.swallow = true; // the click that follows a slide is not a tap
    st.current = { ...s, id: null, on: false, idx: null };
    setX(null);
    setHover(null);
    if (s.on && commit && idx != null) select(idx);
  };
  const touchOf = (e: React.TouchEvent) => Array.from(e.changedTouches).find((t) => t.identifier === st.current.id);
  const handlers = {
    onTouchStart: (e: React.TouchEvent) => {
      if (st.current.id == null && e.touches.length === 1) start(e.touches[0].identifier, e.touches[0].clientX);
    },
    onTouchMove: (e: React.TouchEvent) => {
      const t = touchOf(e);
      if (t) moveTo(t.clientX);
    },
    onTouchEnd: (e: React.TouchEvent) => touchOf(e) && finish(true),
    onTouchCancel: (e: React.TouchEvent) => touchOf(e) && finish(false),
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType !== 'touch' && e.button === 0) start(-1 - e.pointerId, e.clientX);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (e.pointerType === 'touch' || st.current.id !== -1 - e.pointerId) return;
      const wasOn = st.current.on;
      if (moveTo(e.clientX) && !wasOn) {
        try {
          ref.current?.setPointerCapture(e.pointerId);
        } catch {
          /* pointer already gone */
        }
      }
    },
    onPointerUp: (e: React.PointerEvent) => e.pointerType !== 'touch' && st.current.id === -1 - e.pointerId && finish(true),
    onPointerCancel: (e: React.PointerEvent) => e.pointerType !== 'touch' && st.current.id === -1 - e.pointerId && finish(false),
    // links would otherwise start a native drag (and cancel the pointer) when dragged with a mouse
    onDragStart: (e: React.DragEvent) => e.preventDefault(),
    onClickCapture: (e: React.MouseEvent) => {
      if (!st.current.swallow) return;
      st.current.swallow = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };
  return { ref, x, hover, handlers };
}
