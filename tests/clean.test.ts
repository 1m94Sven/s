import { describe, expect, it } from 'vitest';
import { stripEmoji } from '@/lib/clean';
import { editLayout, hiddenWidgets, moveWidget, normalizeLayout, removeWidget } from '@/components/dashboard/layout';
import { navFor } from '@/components/layout/nav';

describe('clean mode', () => {
  it('strips emojis from texts', () => {
    expect(stripEmoji('Workout gespeichert 💪')).toBe('Workout gespeichert');
    expect(stripEmoji('Tagesziel erreicht 🎉')).toBe('Tagesziel erreicht');
    expect(stripEmoji('🔥 3 Tage')).toBe('3 Tage');
    expect(stripEmoji('Keine Emojis – 100 %')).toBe('Keine Emojis – 100 %');
  });

  it('hides Kettli on the home screen without losing it', () => {
    const stored = ['start', 'pet', 'nutrition', 'activity'];
    expect(normalizeLayout(stored, true)).toEqual(['start', 'nutrition', 'activity']);
    expect(hiddenWidgets(normalizeLayout(stored, true), true).some((w) => w.id === 'pet')).toBe(false);
    // an edit in clean mode keeps Kettli at its old place for later
    const moved = editLayout(stored, true, (l) => moveWidget(l, 'activity', 0));
    expect(moved).toEqual(['activity', 'pet', 'start', 'nutrition']);
    expect(editLayout(stored, true, (l) => removeWidget(l, 'start'))).toEqual(['nutrition', 'pet', 'activity']);
    expect(normalizeLayout(moved)).toContain('pet');
  });

  it('puts Statistik into the bottom bar instead of Kettli', () => {
    const normal = navFor(false).filter((n) => n.primary).map((n) => n.to);
    const clean = navFor(true).filter((n) => n.primary).map((n) => n.to);
    expect(normal).toContain('/pet');
    expect(clean).toEqual(['/', '/workout', '/nutrition', '/stats']);
    expect(navFor(true).some((n) => n.to === '/pet')).toBe(false);
    expect(navFor(true).filter((n) => n.to === '/stats')).toHaveLength(1);
  });
});
