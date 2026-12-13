import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export type Area = 'train' | 'food' | 'move' | 'body' | 'social' | 'pet';

export function PageHeader({
  title,
  subtitle,
  actions,
  back,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  back?: string | true;
  /** kept for call sites; the header itself stays typographic (no icon chip) */
  area?: Area;
  icon?: ReactNode;
}) {
  const nav = useNavigate();
  return (
    <header className="mb-4 pt-1">
      {back && (
        <button
          onClick={() => (back === true ? nav(-1) : nav(back))}
          className="-ml-2 mb-1 flex h-8 items-center gap-0.5 rounded-full pl-1 pr-3 text-[13px] font-medium text-muted transition hover:bg-elevated hover:text-fg"
        >
          <ChevronLeft size={18} /> Zurück
        </button>
      )}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="title-xl truncate">{title}</h1>
          {subtitle && <p className="mt-0.5 text-[12.5px] text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
      </div>
    </header>
  );
}

export function SectionTitle({ children, action, area }: { children: ReactNode; action?: ReactNode; area?: Area }) {
  return (
    <div className="mb-2.5 mt-6 flex items-center justify-between gap-3 px-0.5">
      <h2 className="flex items-center gap-2 text-[15.5px] font-semibold tracking-[-0.01em]">
        {area && <span className={`h-2 w-2 rounded-full bg-area-${area}`} aria-hidden />}
        {children}
      </h2>
      {action}
    </div>
  );
}
