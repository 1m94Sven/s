import type { Plan, Workout } from '@/db/types';

const DAY = 86_400_000;

export interface NextPlan {
  plan: Plan;
  /** when it was trained last */
  lastAt: number;
}

/**
 * The plan that is due next: of the plans you really train with (used within the last 8 weeks), the one whose turn
 * was longest ago. Plans that were never used (e.g. the bundled starter plans) are not suggested.
 */
export function nextPlan(plans: Plan[], workouts: Workout[], now = Date.now()): NextPlan | null {
  const lastAt = new Map<string, number>();
  for (const w of workouts) if (w.planId && w.status === 'completed' && w.totalSets > 0) lastAt.set(w.planId, Math.max(lastAt.get(w.planId) ?? 0, w.startedAt));
  const due = plans
    .filter((p) => p.exercises.length > 0 && now - (lastAt.get(p.id) ?? 0) < 56 * DAY)
    .map((plan) => ({ plan, lastAt: lastAt.get(plan.id)! }))
    .sort((a, b) => a.lastAt - b.lastAt);
  return due[0] ?? null;
}
