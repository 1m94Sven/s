import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { dayKey } from '@/lib/day';
import { vibrate } from '@/services/feedback';
import { useFeedback } from '@/components/ui/Feedback';
import { useSettings } from '@/hooks/useData';
import { DayMountains } from './Mountains';
import { GoalValues } from './GoalValues';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { dayScore, hint, isPerfect } from './model';
import { useDays, useDayGoals } from './useDays';

const KEY = 'heben-rings-closed'; // name from the first version, kept so that nobody celebrates twice

/** Top of the home screen: today at a glance. A tap opens the day. */
export function DayCard() {
  const today = dayKey();
  const goals = useDayGoals();
  const day = useDays(today, today)?.get(today);
  const { toast } = useFeedback();
  const { vibration } = useSettings();
  const perfect = !!day && isPerfect(day, goals);
  const [glow, setGlow] = useState(false);
  const before = useRef<boolean | null>(null);

  // celebrate once a day, at the moment the last goal is reached
  useEffect(() => {
    if (!day) return;
    before.current = perfect;
    if (!perfect) return;
    try {
      if (localStorage.getItem(KEY) === today) return;
      localStorage.setItem(KEY, today);
    } catch {
      return;
    }
    const t = setTimeout(() => {
      setGlow(true);
      if (vibration) vibrate([20, 60, 20, 60, 40]);
      toast('Gipfel erreicht – alle Ziele geschafft! 🎉', 'success');
    }, 1100);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfect, !!day, today]);

  if (!day) return <div className="card mb-3 h-[212px]" />;
  return (
    <Link to={`/day/${today}`} className="card relative mb-3 block overflow-hidden p-4 transition active:scale-[.99]" data-testid="day-card" aria-label="Dein Tag im Detail">
      <div className="flex items-center gap-4 min-[360px]:gap-5">
        <div className="relative">
          {glow && <span aria-hidden className="scene-glow absolute inset-0 rounded-full bg-[radial-gradient(circle,rgb(255_190_31/0.8),transparent_70%)]" />}
          <DayMountains day={day} goals={goals} live size={window.innerWidth < 350 ? 118 : 148} />
        </div>
        <GoalValues day={day} goals={goals} />
      </div>
      <div className="mt-3 flex items-center gap-2 border-t border-line/50 pt-2.5 text-[12.5px] text-muted">
        <span className="num text-[15px] font-bold tracking-[-0.02em] text-fg">
          <AnimatedNumber value={dayScore(day, goals)} />
          <span className="text-[12px] font-semibold text-subtle">{'\u200a'}%</span>
        </span>
        <span className="min-w-0 flex-1">{hint(day, goals)}</span>
        <ChevronRight size={16} className="shrink-0 text-subtle" />
      </div>
    </Link>
  );
}
