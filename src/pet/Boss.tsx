import { useId } from 'react';
import type { BossDef } from './model';

/**
 * The weekly boss – a cute little monster. `hp` 0..1 changes its face: confident → worried → knocked out.
 */
export function Boss({ boss, hp, size = 150, hit = false }: { boss: BossDef; hp: number; size?: number; hit?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const ko = hp <= 0;
  const worried = !ko && hp < 0.35;
  const ink = '#1B1C20';
  const c = boss.color;
  return (
    <svg viewBox="0 0 200 180" width={size} height={(size * 180) / 200} role="img" aria-label={`${boss.name}${ko ? ', besiegt' : ''}`} className={hit ? 'boss-hit' : ko ? undefined : 'boss-idle'}>
      <defs>
        <radialGradient id={`bb${uid}`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="0.4" stopColor={c} stopOpacity="1" />
          <stop offset="1" stopColor={c} />
        </radialGradient>
      </defs>
      <ellipse cx="100" cy="170" rx="58" ry="7" fill="#000" opacity="0.14" />
      <g transform={ko ? 'rotate(-8 100 120)' : undefined}>
        {/* per-boss features behind the body */}
        {boss.id === 'snooze' && (
          <g fill={c} opacity="0.85">
            <path d="M44 92 L8 60 L20 100 L4 108 L40 118 Z" />
            <path d="M156 92 L192 60 L180 100 L196 108 L160 118 Z" />
          </g>
        )}
        {boss.id === 'schweinehund' && (
          <g fill={c}>
            <path d="M52 62 L40 26 L74 50 Z" />
            <path d="M148 62 L160 26 L126 50 Z" />
          </g>
        )}
        {boss.id !== 'schweinehund' && boss.id !== 'snack' && (
          <g fill="#FFF4D6" stroke={ink} strokeWidth="2.5" strokeLinejoin="round">
            <path d="M66 54 L58 28 L80 46 Z" />
            <path d="M134 54 L142 28 L120 46 Z" />
          </g>
        )}
        {/* body */}
        <path d="M100 40 C150 40, 172 76, 170 118 C168 154, 140 166, 100 166 C60 166, 32 154, 30 118 C28 76, 50 40, 100 40 Z" fill={`url(#bb${uid})`} stroke={ink} strokeOpacity="0.15" strokeWidth="2" />
        {boss.id === 'sofa' && <rect x="44" y="126" width="112" height="26" rx="12" fill="#fff" opacity="0.35" />}
        {boss.id === 'snack' && (
          <g>
            {[60, 84, 108, 132].map((x, i) => (
              <path key={x} d={`M${x} ${48 - (i % 2) * 6} q12 -16 24 0`} fill="#FFD36B" stroke="#E0A526" strokeWidth="2" />
            ))}
          </g>
        )}
        {/* eyes */}
        {ko ? (
          <g stroke={ink} strokeWidth="5" strokeLinecap="round">
            <path d="M68 92 l16 16 M84 92 l-16 16" />
            <path d="M116 92 l16 16 M132 92 l-16 16" />
          </g>
        ) : (
          <g>
            <ellipse cx="76" cy="100" rx="13" ry={worried ? 15 : 12} fill="#fff" />
            <ellipse cx="124" cy="100" rx="13" ry={worried ? 15 : 12} fill="#fff" />
            <circle cx={worried ? 74 : 79} cy={worried ? 104 : 102} r="6.5" fill={ink} />
            <circle cx={worried ? 122 : 121} cy={worried ? 104 : 102} r="6.5" fill={ink} />
            {/* brows: angry while strong, worried when low */}
            <g stroke={ink} strokeWidth="5" strokeLinecap="round">
              {worried ? (
                <>
                  <path d="M62 84 L88 80" />
                  <path d="M138 84 L112 80" />
                </>
              ) : (
                <>
                  <path d="M62 80 L90 90" />
                  <path d="M138 80 L110 90" />
                </>
              )}
            </g>
          </g>
        )}
        {/* snout for the "Schweinehund" */}
        {boss.id === 'schweinehund' && (
          <g>
            <ellipse cx="100" cy="124" rx="18" ry="12" fill="#FFC4DD" stroke={ink} strokeOpacity="0.25" strokeWidth="2" />
            <ellipse cx="94" cy="124" rx="3" ry="4.5" fill={ink} opacity="0.7" />
            <ellipse cx="106" cy="124" rx="3" ry="4.5" fill={ink} opacity="0.7" />
          </g>
        )}
        {/* mouth */}
        {ko ? (
          <path d="M84 146 q16 -10 32 0" fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round" />
        ) : worried ? (
          <path d="M84 148 q16 -12 32 0" fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round" />
        ) : (
          <g>
            <path d="M78 140 Q100 160 122 140 Z" fill={ink} />
            <path d="M86 141 l4 7 l4 -7 M106 141 l4 7 l4 -7" fill="#fff" />
          </g>
        )}
        {worried && <path d="M150 74 q6 10 0 14 q-6 -4 0 -14z" fill="#7CC8FF" />}
        {boss.id === 'snooze' && !ko && (
          <g fill={ink} opacity="0.5" style={{ fontFamily: 'system-ui, sans-serif', fontWeight: 800 }}>
            <text x="160" y="44" fontSize="16">z</text>
            <text x="174" y="30" fontSize="12">z</text>
          </g>
        )}
        {ko && (
          <g fill="#FFD54A">
            {[70, 100, 130].map((x, i) => (
              <path key={x} d={`M${x} ${34 + (i % 2) * 6} l3 7 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1z`} />
            ))}
          </g>
        )}
      </g>
    </svg>
  );
}
