import { useId } from 'react';

/** The heben logo, inline (an <img src="/favicon.svg"> broke wherever the app is not served from the root, e.g. the artifact viewer). */
export function Logo({ size = 32 }: { size?: number }) {
  const g = `logo-g-${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="0 0 512 512" width={size} height={size} aria-hidden className="shrink-0">
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#DFFF5A" />
          <stop offset="1" stopColor="#9BE21C" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill="#0E0F11" />
      <g fill={`url(#${g})`}>
        <rect x="96" y="196" width="44" height="120" rx="14" />
        <rect x="148" y="160" width="48" height="192" rx="16" />
        <rect x="316" y="160" width="48" height="192" rx="16" />
        <rect x="372" y="196" width="44" height="120" rx="14" />
        <rect x="196" y="236" width="120" height="40" rx="10" />
      </g>
    </svg>
  );
}
