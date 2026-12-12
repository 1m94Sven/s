import { useId } from 'react';

/**
 * The heben logo: a bold "h" with a bar being lifted above it (same drawing as public/favicon.svg).
 * Inline so it works wherever the app is served from (an <img src="/favicon.svg"> broke in the artifact viewer).
 */
export function Logo({ size = 32 }: { size?: number }) {
  const g = `logo-g-${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="0 0 512 512" width={size} height={size} aria-hidden className="shrink-0" data-testid="logo">
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9BE21C" />
          <stop offset="1" stopColor="#5C9608" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill="#FFFFFF" stroke="#E3E4E8" strokeWidth="6" />
      <rect x="121" y="112" width="70" height="300" rx="35" fill="#0E0F11" />
      <path d="M156 300c0-62 40-98 96-98s94 36 94 98v77" fill="none" stroke="#0E0F11" strokeWidth="70" strokeLinecap="round" />
      <rect x="231" y="104" width="160" height="36" rx="18" fill={`url(#${g})`} />
    </svg>
  );
}
