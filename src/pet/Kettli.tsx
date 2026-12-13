import { useId, type CSSProperties } from 'react';
import { itemById, stageOf, tierInfo, type Mood, type Tier } from './model';

/**
 * Kettli – a little kettlebell creature. Signature features (for recognition):
 *  - the kettlebell handle arching over its head
 *  - its level stamped on the belly like a kettlebell's weight ("12 kg")
 *  - big round eyes, rosy cheeks, flat kettlebell base
 * It grows with its stage (baby → junior → athlete → legend) and wears the equipped skin,
 * accessory and background.
 */
export function Kettli({
  skin = 'skin-classic',
  accessory = 'acc-none',
  background = 'bg-none',
  level = 1,
  mood = 'happy',
  size = 220,
  animated = true,
  jumping = false,
  className,
  style,
  tier = 0,
}: {
  skin?: string;
  accessory?: string;
  background?: string;
  level?: number;
  mood?: Mood;
  size?: number;
  animated?: boolean;
  jumping?: boolean;
  className?: string;
  style?: CSSProperties;
  /** challenge tier of the worn look: 1 Bronze, 2 Silber, 3 Gold – adds a halo and a tier pin */
  tier?: 0 | Tier;
}) {
  const t = tier ? tierInfo(tier) : null;
  const uid = useId().replace(/:/g, '');
  const [light, dark, belly] = itemById(skin)?.colors ?? ['#D8FF4A', '#8FD11A', '#F4FFD0'];
  const stage = stageOf(level);
  const scale = stage === 'baby' ? 0.82 : stage === 'junior' ? 0.92 : 1;
  const buff = stage === 'athlete' || stage === 'legend';
  const ink = '#1B1C20';

  return (
    <svg viewBox="0 0 200 220" width={size} height={(size * 220) / 200} className={className} style={style} role="img" aria-label={`Kettli, Level ${level}`}>
      <defs>
        <linearGradient id={`b${uid}`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <radialGradient id={`aura${uid}`}>
          <stop offset="0.55" stopColor="#FFE16A" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FFE16A" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`clip${uid}`}>
          <rect width="200" height="220" rx="28" />
        </clipPath>
      </defs>

      <Background id={background} uid={uid} />

      {/* costume tier: halo behind Kettli (Silber, Gold) */}
      {t && tier >= 2 && (
        <g data-tier-halo={tier}>
          <defs>
            <radialGradient id={`th${uid}`}>
              <stop offset="0.5" stopColor={t.light} stopOpacity="0.75" />
              <stop offset="0.8" stopColor={t.color} stopOpacity="0.35" />
              <stop offset="1" stopColor={t.color} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="100" cy="128" r="92" fill={`url(#th${uid})`} className={animated ? 'kettli-glow' : undefined} />
          {tier === 3 && (
            <>
              <Sparkle x={30} y={96} s={0.9} />
              <Sparkle x={172} y={120} s={0.7} />
              <Sparkle x={44} y={172} s={0.55} />
            </>
          )}
        </g>
      )}

      {/* ground shadow */}
      <ellipse cx="100" cy="199" rx={46 * scale} ry="7" fill="#000" opacity="0.14" className={animated ? 'kettli-shadow' : undefined} />

      <g className={animated ? (jumping ? 'kettli-jump' : mood === 'ecstatic' ? 'kettli-bounce' : 'kettli-idle') : undefined} style={{ transformOrigin: '100px 198px' }}>
        <g transform={`translate(100 198) scale(${scale}) translate(-100 -198)`}>
          {stage === 'legend' && (
            <>
              <circle cx="100" cy="120" r="98" fill={`url(#aura${uid})`} className={animated ? 'kettli-glow' : undefined} />
              <Sparkle x={34} y={64} s={1} />
              <Sparkle x={168} y={84} s={0.8} />
              <Sparkle x={156} y={176} s={0.6} />
            </>
          )}

          {/* handle – the kettlebell arch */}
          <path d="M66 104 C58 34, 142 34, 134 104" fill="none" stroke={dark} strokeWidth="17" strokeLinecap="round" />
          <path d="M66 104 C58 34, 142 34, 134 104" fill="none" stroke={light} strokeOpacity="0.45" strokeWidth="5" strokeLinecap="round" transform="translate(-2 -3)" />

          {accessory === 'acc-headphones' && (
            <path d="M44 120 C40 22, 160 22, 156 120" fill="none" stroke="#2A2C33" strokeWidth="7" strokeLinecap="round" />
          )}

          {accessory === 'acc-cape' && (
            <g>
              <path d="M62 108 C48 140, 34 172, 30 196 Q100 212 170 196 C166 172, 152 140, 138 108 Z" fill="#C7311C" />
              <path d="M62 108 C52 138, 42 168, 40 192" fill="none" stroke="#E5432B" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
            </g>
          )}

          {/* arms – every Kettli has them; they grow with the stage, athletes flex */}
          <Arms buff={buff} stage={stage} light={light} dark={dark} accessory={accessory} />

          {/* base + body */}
          <ellipse cx="100" cy="190" rx="38" ry="8" fill={dark} />
          <circle cx="100" cy="132" r="62" fill={`url(#b${uid})`} />
          <ellipse cx="78" cy="98" rx="20" ry="12" fill="#fff" opacity="0.28" transform="rotate(-28 78 98)" />

          {/* belly: level stamped like a kettlebell weight */}
          <rect x="72" y="146" width="56" height="26" rx="13" fill={belly} opacity="0.92" />
          <text x="100" y="164.5" textAnchor="middle" fontSize="15" fontWeight="800" fill={dark} style={{ fontFamily: 'system-ui, sans-serif', letterSpacing: '-0.02em' }}>
            {level} kg
          </text>

          {accessory === 'acc-belt' && (
            <g>
              <path d="M44 172 Q100 190 156 172 L153 184 Q100 202 47 184 Z" fill="#6B4423" />
              <rect x="90" y="176" width="20" height="16" rx="3" fill="#F7C63A" stroke="#D99A12" strokeWidth="2" />
              <rect x="96" y="181" width="8" height="6" rx="1.5" fill="#6B4423" />
            </g>
          )}

          {/* cheeks */}
          <ellipse cx="70" cy="130" rx="9" ry="5" fill="#FF6FA0" opacity="0.4" />
          <ellipse cx="130" cy="130" rx="9" ry="5" fill="#FF6FA0" opacity="0.4" />

          <Face mood={mood} ink={ink} animated={animated} />

          {accessory === 'acc-headband' && (
            <g>
              <path d="M44 106 A62 62 0 0 1 156 106" fill="none" stroke="#E5432B" strokeWidth="11" />
              <path d="M44 106 A62 62 0 0 1 156 106" fill="none" stroke="#fff" strokeWidth="2" opacity="0.8" />
              <path d="M154 104 l14 -6 l-3 13 z" fill="#E5432B" />
              <path d="M155 108 l12 6 l-11 6 z" fill="#C7311C" />
            </g>
          )}
          {accessory === 'acc-cap' && (
            <g>
              <path d="M52 100 C56 66, 112 60, 126 82 L130 96 Z" fill="#2C86E0" />
              <path d="M120 92 C140 88, 160 92, 168 100 C150 104, 132 102, 120 100 Z" fill="#1F64AD" />
              <circle cx="90" cy="70" r="3.5" fill="#1F64AD" />
            </g>
          )}
          {accessory === 'acc-shades' && (
            <g>
              <rect x="63" y="104" width="32" height="20" rx="8" fill={ink} />
              <rect x="105" y="104" width="32" height="20" rx="8" fill={ink} />
              <path d="M95 110 h10" stroke={ink} strokeWidth="4" />
              <path d="M69 108 l8 -1" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
              <path d="M111 108 l8 -1" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
            </g>
          )}
          {accessory === 'acc-headphones' && (
            <g>
              <rect x="34" y="104" width="18" height="32" rx="8" fill="#2A2C33" />
              <rect x="148" y="104" width="18" height="32" rx="8" fill="#2A2C33" />
              <rect x="38" y="110" width="6" height="20" rx="3" fill="#FF5C9A" />
              <rect x="156" y="110" width="6" height="20" rx="3" fill="#FF5C9A" />
            </g>
          )}
          {accessory === 'acc-medal' && (
            <g>
              <path d="M126 96 L140 140 L148 138 L136 94 Z" fill="#2C86E0" />
              <circle cx="145" cy="148" r="11" fill="#F7C63A" stroke="#D99A12" strokeWidth="2.5" />
              <path d="M145 141 l2.2 4.6 5 .6 -3.7 3.4 1 5 -4.5 -2.5 -4.5 2.5 1 -5 -3.7 -3.4 5 -.6z" fill="#fff" opacity="0.9" />
            </g>
          )}
          {accessory === 'acc-friends' && (
            <g>
              <path d="M62 158 c-7 -6 -14 -10 -14 -17 a6.5 6.5 0 0 1 14 -2 a6.5 6.5 0 0 1 14 2 c0 7 -7 11 -14 17z" fill="#FF5C9A" stroke="#E6338A" strokeWidth="2" strokeLinejoin="round" />
              <path d="M55 138 q3 -3 6 0" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
            </g>
          )}
          {accessory === 'acc-crown' && (
            <g>
              <path d="M78 46 L84 22 L94 36 L100 16 L106 36 L116 22 L122 46 Z" fill="#F7C63A" stroke="#D99A12" strokeWidth="2.5" strokeLinejoin="round" />
              <circle cx="100" cy="38" r="3.5" fill="#E5432B" />
            </g>
          )}

          {mood === 'sleepy' && animated && (
            <g className="kettli-zzz" fill={ink} opacity="0.55" style={{ fontFamily: 'system-ui, sans-serif', fontWeight: 800 }}>
              <text x="146" y="70" fontSize="16">z</text>
              <text x="158" y="56" fontSize="12">z</text>
            </g>
          )}
          {mood === 'ecstatic' && (
            <>
              <Sparkle x={40} y={80} s={0.7} />
              <Sparkle x={164} y={70} s={0.9} />
            </>
          )}
        </g>
      </g>
      {/* tier pin: a small medal in the corner */}
      {t && (
        <g transform="translate(170 30)" data-tier={tier} aria-label={`Stufe ${t.name}`}>
          <path d="M-8 -2 L-12 -22 L-2 -22 L0 -8 Z M8 -2 L12 -22 L2 -22 L0 -8 Z" fill={t.dark} opacity="0.9" />
          <circle r="13" fill={t.dark} />
          <circle r="11" fill={t.color} />
          <circle r="11" fill={t.light} opacity="0.35" transform="translate(-3 -3) scale(.55)" />
          <path d="M0 -6.5 L1.9 -2 L6.6 -1.8 L2.9 1.2 L4.1 5.8 L0 3.2 L-4.1 5.8 L-2.9 1.2 L-6.6 -1.8 L-1.9 -2 Z" fill={t.dark} />
        </g>
      )}
    </svg>
  );
}

function Face({ mood, ink, animated }: { mood: Mood; ink: string; animated: boolean }) {
  // eyes
  const roundEyes = (
    <g className={animated ? 'kettli-blink' : undefined} style={{ transformOrigin: '100px 114px' }}>
      {[80, 120].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="114" rx="11" ry="13" fill="#fff" />
          <circle cx={x + 1} cy="116" r="7" fill={ink} />
          <circle cx={x + 3.5} cy="112.5" r="2.6" fill="#fff" />
        </g>
      ))}
    </g>
  );
  let eyes = roundEyes;
  let mouth = <path d="M90 134 Q100 143 110 134" fill="none" stroke={ink} strokeWidth="3.5" strokeLinecap="round" />;
  let brows = null;
  if (mood === 'ecstatic') {
    eyes = (
      <g fill="none" stroke={ink} strokeWidth="4.5" strokeLinecap="round">
        <path d="M70 117 Q80 104 90 117" />
        <path d="M110 117 Q120 104 130 117" />
      </g>
    );
    mouth = (
      <g>
        <path d="M86 131 Q100 152 114 131 Z" fill={ink} />
        <path d="M93 140 Q100 147 107 140" fill="#FF6F8E" />
      </g>
    );
  } else if (mood === 'neutral') {
    mouth = <path d="M92 136 Q100 139 108 136" fill="none" stroke={ink} strokeWidth="3.5" strokeLinecap="round" />;
  } else if (mood === 'sleepy') {
    eyes = (
      <g fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round">
        <path d="M71 115 Q80 121 89 115" />
        <path d="M111 115 Q120 121 129 115" />
      </g>
    );
    mouth = <ellipse cx="100" cy="137" rx="4.5" ry="5" fill={ink} opacity="0.85" />;
  } else if (mood === 'sad') {
    brows = (
      <g stroke={ink} strokeWidth="3.5" strokeLinecap="round">
        <path d="M70 105 L87 98" />
        <path d="M130 105 L113 98" />
      </g>
    );
    mouth = <path d="M90 140 Q100 131 110 140" fill="none" stroke={ink} strokeWidth="3.5" strokeLinecap="round" />;
  }
  return (
    <g>
      {brows}
      {eyes}
      {mouth}
    </g>
  );
}

/** Hands per pose: [hand x, hand y]; the wrist sits a bit towards the shoulder. */
const POSE = {
  hang: { l: [27, 174], wl: [31, 163], path: 'M54 146 Q32 154 27 172' },
  flex: { l: [25, 102], wl: [24, 115], path: 'M54 142 C32 148, 16 134, 24 106' },
} as const;

function Arms({ buff, stage, light, dark, accessory }: { buff: boolean; stage: string; light: string; dark: string; accessory: string }) {
  const pose = buff ? POSE.flex : POSE.hang;
  const width = buff ? 15 : stage === 'baby' ? 10 : 12.5;
  const hand = buff ? 10 : stage === 'baby' ? 7 : 8.5;
  const side = (mirror: boolean) => {
    const t = mirror ? 'translate(200 0) scale(-1 1)' : undefined;
    return (
      <g transform={t}>
        <path d={pose.path} fill="none" stroke={dark} strokeWidth={width} strokeLinecap="round" />
        {buff && <circle cx="26" cy="134" r="11" fill={dark} />}
        {buff && <circle cx="23" cy="130" r="4.5" fill={light} opacity="0.5" />}
        {accessory === 'acc-sweatbands' && (
          <rect x={pose.wl[0] - 8} y={pose.wl[1] - 4} width="16" height="8" rx="3.5" fill="#E5432B" stroke="#fff" strokeWidth="1.5" transform={buff ? undefined : `rotate(-28 ${pose.wl[0]} ${pose.wl[1]})`} />
        )}
        <circle cx={pose.l[0]} cy={pose.l[1]} r={hand} fill={light} stroke={dark} strokeWidth="2.5" />
      </g>
    );
  };
  const r = [200 - pose.l[0], pose.l[1]];
  return (
    <g>
      {side(false)}
      {side(true)}
      {accessory === 'acc-dumbbell' && (
        <g>
          <rect x={r[0] - 15} y={r[1] - 2.5} width="30" height="5" rx="2" fill="#5B606B" />
          <rect x={r[0] - 19} y={r[1] - 9} width="7" height="18" rx="2.5" fill="#2A2C33" />
          <rect x={r[0] + 12} y={r[1] - 9} width="7" height="18" rx="2.5" fill="#2A2C33" />
          <circle cx={r[0]} cy={r[1]} r={hand} fill={light} stroke={dark} strokeWidth="2.5" />
        </g>
      )}
    </g>
  );
}

function Sparkle({ x, y, s }: { x: number; y: number; s: number }) {
  return <path className="kettli-sparkle" d={`M${x} ${y - 10 * s} L${x + 3 * s} ${y - 3 * s} L${x + 10 * s} ${y} L${x + 3 * s} ${y + 3 * s} L${x} ${y + 10 * s} L${x - 3 * s} ${y + 3 * s} L${x - 10 * s} ${y} L${x - 3 * s} ${y - 3 * s} Z`} fill="#FFD54A" />;
}

function Background({ id, uid }: { id: string; uid: string }) {
  if (id === 'bg-none') return null;
  const clip = `url(#clip${uid})`;
  if (id === 'bg-gym')
    return (
      <g clipPath={clip}>
        <rect width="200" height="220" fill="#E9E4DC" />
        <rect y="168" width="200" height="52" fill="#B9AD9B" />
        <rect y="166" width="200" height="4" fill="#9C8F7C" />
        {[24, 176].map((x) => (
          <g key={x} opacity="0.55">
            <rect x={x - 3} y="60" width="6" height="108" fill="#8A8F99" />
            <circle cx={x} cy="96" r="16" fill="#3B3E46" />
            <circle cx={x} cy="96" r="4" fill="#8A8F99" />
            <circle cx={x} cy="134" r="13" fill="#3B3E46" />
          </g>
        ))}
      </g>
    );
  if (id === 'bg-beach')
    return (
      <g clipPath={clip}>
        <defs>
          <linearGradient id={`sky${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7DD3FC" />
            <stop offset="1" stopColor="#E0F7FF" />
          </linearGradient>
        </defs>
        <rect width="200" height="220" fill={`url(#sky${uid})`} />
        <circle cx="160" cy="44" r="20" fill="#FFD54A" />
        <path d="M0 150 Q50 138 100 150 T200 150 V172 H0 Z" fill="#38BDF8" opacity="0.6" />
        <rect y="168" width="200" height="52" fill="#F5DDA4" />
      </g>
    );
  if (id === 'bg-sunset')
    return (
      <g clipPath={clip}>
        <defs>
          <linearGradient id={`sun${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7C3AED" />
            <stop offset="0.55" stopColor="#F472B6" />
            <stop offset="1" stopColor="#FDBA74" />
          </linearGradient>
        </defs>
        <rect width="200" height="220" fill={`url(#sun${uid})`} />
        <circle cx="100" cy="168" r="44" fill="#FDE68A" opacity="0.85" />
        <rect y="168" width="200" height="52" fill="#4C1D95" opacity="0.55" />
      </g>
    );
  if (id === 'bg-space')
    return (
      <g clipPath={clip}>
        <rect width="200" height="220" fill="#12133A" />
        {[
          [20, 30],
          [60, 18],
          [150, 26],
          [178, 70],
          [30, 92],
          [172, 140],
          [14, 160],
          [120, 12],
        ].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i % 3 ? 1.4 : 2.2} fill="#fff" className="kettli-sparkle" style={{ animationDelay: `${i * 0.4}s` }} />
        ))}
        <circle cx="166" cy="40" r="14" fill="#F472B6" />
        <ellipse cx="166" cy="40" rx="24" ry="5" fill="none" stroke="#FDE68A" strokeWidth="2.5" transform="rotate(-18 166 40)" />
        <ellipse cx="100" cy="214" rx="140" ry="34" fill="#2E2F7A" />
      </g>
    );
  if (id === 'bg-mountain')
    return (
      <g clipPath={clip}>
        <defs>
          <linearGradient id={`mt${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9AD7FF" />
            <stop offset="1" stopColor="#E8F6FF" />
          </linearGradient>
        </defs>
        <rect width="200" height="220" fill={`url(#mt${uid})`} />
        <circle cx="40" cy="38" r="14" fill="#FFE27A" />
        <path d="M-10 170 L50 70 L86 120 L120 52 L210 170 Z" fill="#7C8CA8" />
        <path d="M50 70 L38 90 L50 86 L60 94 L66 84 Z" fill="#fff" />
        <path d="M120 52 L104 80 L118 74 L128 84 L138 74 Z" fill="#fff" />
        <path d="M-10 176 Q40 150 100 168 T210 160 V220 H-10 Z" fill="#6DBE6A" />
        <path d="M-10 196 Q60 176 120 190 T210 184 V220 H-10 Z" fill="#4E9F4C" />
      </g>
    );
  if (id === 'bg-track')
    return (
      <g clipPath={clip}>
        <rect width="200" height="220" fill="#BFE6FF" />
        <rect y="120" width="200" height="40" fill="#5FB35A" />
        <rect y="150" width="200" height="70" fill="#D9573B" />
        {[162, 176, 190, 204].map((y) => (
          <rect key={y} y={y} width="200" height="1.6" fill="#fff" opacity="0.85" />
        ))}
        <rect x="150" y="96" width="4" height="54" fill="#fff" />
        <rect x="150" y="96" width="30" height="16" fill="#fff" />
        <path d="M152 98 h6 v6 h-6z M164 98 h6 v6 h-6z M158 104 h6 v6 h-6z M170 104 h6 v6 h-6z" fill="#1B1C20" />
      </g>
    );
  if (id === 'bg-forest')
    return (
      <g clipPath={clip}>
        <rect width="200" height="220" fill="#DFF3D8" />
        <rect y="170" width="200" height="50" fill="#8DC26F" />
        <path d="M0 220 Q100 160 200 220" fill="#C9A66B" opacity="0.8" />
        {[
          [18, 168, 1.1],
          [52, 160, 0.8],
          [150, 162, 0.9],
          [184, 170, 1.15],
          [120, 150, 0.6],
        ].map(([x, y, k], i) => (
          <g key={i}>
            <rect x={x - 3 * k} y={y - 8 * k} width={6 * k} height={14 * k} fill="#7A5232" />
            <path d={`M${x} ${y - 80 * k} L${x + 24 * k} ${y - 26 * k} L${x - 24 * k} ${y - 26 * k} Z`} fill="#2F8A4B" />
            <path d={`M${x} ${y - 60 * k} L${x + 30 * k} ${y - 6 * k} L${x - 30 * k} ${y - 6 * k} Z`} fill="#256F3C" />
          </g>
        ))}
      </g>
    );
  if (id === 'bg-lake')
    return (
      <g clipPath={clip}>
        <rect width="200" height="220" fill="#CDEBFF" />
        <path d="M-10 140 L40 80 L80 130 L130 70 L210 140 Z" fill="#8FA3BF" />
        <path d="M130 70 L118 88 L130 84 L140 92 L146 84 Z" fill="#fff" />
        <rect y="138" width="200" height="82" fill="#3BA3D8" />
        {[150, 164, 178].map((y, i) => (
          <path key={y} d={`M${20 + i * 30} ${y} q10 -4 20 0 M${110 - i * 10} ${y + 6} q10 -4 20 0`} stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.6" />
        ))}
        <rect y="196" width="200" height="24" fill="#D9C38F" />
      </g>
    );
  if (id === 'bg-sunrise')
    return (
      <g clipPath={clip}>
        <defs>
          <linearGradient id={`sr${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FDE1F0" />
            <stop offset="0.6" stopColor="#FFC58A" />
            <stop offset="1" stopColor="#FF9F6B" />
          </linearGradient>
        </defs>
        <rect width="200" height="220" fill={`url(#sr${uid})`} />
        <circle cx="100" cy="172" r="40" fill="#FFE27A" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const a = Math.PI * (0.15 + (i * 0.7) / 6);
          return <path key={i} d={`M${100 - Math.cos(a) * 50} ${172 - Math.sin(a) * 50} L${100 - Math.cos(a) * 66} ${172 - Math.sin(a) * 66}`} stroke="#FFE27A" strokeWidth="4" strokeLinecap="round" />;
        })}
        <rect y="172" width="200" height="48" fill="#7A6BB8" />
      </g>
    );
  return null;
}
