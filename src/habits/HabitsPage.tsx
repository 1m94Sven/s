import { useState } from 'react';
import { CalendarCheck, Plus } from 'lucide-react';
import type { Habit } from '@/db/types';
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Empty } from '@/components/ui/Empty';
import { dayLong } from '@/lib/day';
import { isDue, rate, scheduleLabel, streak, tallyLine, type Ctx } from './model';
import { HabitCheck, Ring, StreakBadge, WeekDots } from './HabitParts';
import { HabitGlyph } from './icons';
import { HabitSheet } from './HabitSheet';
import { useHabits } from './useHabits';

/** Gewohnheiten: today's routines to tick off, streaks and the last 7 days at a glance. */
export default function HabitsPage() {
  const s = useHabits();
  const [sheet, setSheet] = useState<{ editing: Habit | null } | null>(null);
  if (!s) return <div className="page" />;
  const { habits, today, ctx, tally } = s;
  const due = habits.filter((h) => isDue(h, today));
  const other = habits.filter((h) => !isDue(h, today));
  const pct = tally.total ? tally.done / tally.total : 0;

  return (
    <div className="page" data-testid="habits-page">
      <PageHeader
        title="Gewohnheiten"
        subtitle={dayLong(today)}
        icon={<CalendarCheck size={17} />}
        area="move"
        actions={
          habits.length > 0 && (
            <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={() => setSheet({ editing: null })}>
              Neu
            </Button>
          )
        }
      />

      {habits.length === 0 ? (
        <Empty
          icon={<CalendarCheck size={28} />}
          title="Kleine Routinen, große Wirkung"
          text="Dehnen, Lesen, genug Wasser: hake deine Gewohnheiten täglich ab und baue Serien auf. Schritte, Wasser, Training und Schlaf haken sich sogar von selbst ab."
          action={
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => setSheet({ editing: null })}>
              Erste Gewohnheit wählen
            </Button>
          }
        />
      ) : (
        <>
          <section className="card flex items-center gap-4 p-4" data-testid="habits-tally">
            <Ring pct={pct} />
            <div className="min-w-0">
              <div className="num text-[22px] font-bold leading-tight tracking-[-0.02em]">
                {tally.done} <span className="text-[15px] font-semibold text-subtle">von {tally.total}</span>
              </div>
              <div className="text-[13px] text-muted">{tallyLine(tally)}</div>
            </div>
          </section>

          {due.length > 0 && <SectionTitle>Heute</SectionTitle>}
          <div className="space-y-2">
            {due.map((h) => (
              <HabitRow key={h.id} h={h} today={today} ctx={ctx} onEdit={() => setSheet({ editing: h })} />
            ))}
          </div>

          {other.length > 0 && (
            <>
              <SectionTitle>An anderen Tagen</SectionTitle>
              <div className="space-y-2">
                {other.map((h) => (
                  <HabitRow key={h.id} h={h} today={today} ctx={ctx} onEdit={() => setSheet({ editing: h })} />
                ))}
              </div>
            </>
          )}
          <p className="mt-5 px-6 text-center text-[11.5px] text-subtle">Mit „Auto“ markierte Gewohnheiten haken sich aus deinen Daten selbst ab.</p>
        </>
      )}

      <HabitSheet open={!!sheet} onClose={() => setSheet(null)} editing={sheet?.editing ?? null} existing={habits} />
    </div>
  );
}

function HabitRow({ h, today, ctx, onEdit }: { h: Habit; today: string; ctx: Ctx; onEdit: () => void }) {
  const due = isDue(h, today);
  const st = streak(h, today, ctx);
  const r = rate(h, today, ctx);
  return (
    <div className="card flex items-center gap-3 p-3" data-testid="habit-row" data-habit={h.name}>
      <button type="button" onClick={onEdit} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`${h.name} bearbeiten`}>
        <span className="chip h-11 w-11 rounded-2xl">
          <HabitGlyph value={h.emoji} size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[14px] font-semibold">{h.name}</span>
            {h.auto && <span aria-label="automatisch" className="shrink-0 rounded-full bg-fg/[0.06] px-1.5 py-px text-[9.5px] font-semibold uppercase tracking-[0.06em] text-subtle">Auto</span>}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-muted">
            <StreakBadge n={st} />
            <span className="truncate">
              {scheduleLabel(h.days)}
              {h.target > 1 ? ` · ${h.target}×` : ''}
              {r != null ? ` · ${Math.round(r * 100)} %` : ''}
            </span>
          </span>
          <span className="mt-1.5 block">
            <WeekDots h={h} today={today} ctx={ctx} />
          </span>
        </span>
      </button>
      {due && <HabitCheck h={h} date={today} ctx={ctx} />}
    </div>
  );
}
