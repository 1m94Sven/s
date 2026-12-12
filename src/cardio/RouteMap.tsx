import { useId } from 'react';
import { routePath, type TrackPoint } from './track';

/**
 * The route as a drawing – no map tiles, so no location ever goes to a map server.
 * Green dot = start, flag = end.
 */
export function RouteMap({ points, height = 180, className }: { points: TrackPoint[]; height?: number; className?: string }) {
  const W = 320;
  const H = height;
  const uid = useId().replace(/:/g, '');
  const r = routePath(points, W, H, 16);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} style={{ width: '100%', height: 'auto' }} role="img" aria-label={r ? 'Gezeichnete Route' : 'Noch keine Route'} data-testid="route-map">
      <defs>
        <pattern id={`g${uid}`} width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0H0V20" fill="none" stroke="rgb(var(--line))" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width={W} height={H} rx="16" fill="rgb(var(--elevated))" />
      <rect width={W} height={H} rx="16" fill={`url(#g${uid})`} opacity="0.6" />
      {r ? (
        <>
          <path d={r.d} fill="none" stroke="rgb(var(--c-move, 14 165 233))" strokeOpacity="0.25" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" />
          <path d={r.d} fill="none" stroke="rgb(var(--c-move, 14 165 233))" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={r.start[0]} cy={r.start[1]} r="6.5" fill="#22C55E" stroke="#fff" strokeWidth="2.5" />
          <g transform={`translate(${r.end[0]} ${r.end[1]})`}>
            <path d="M0 0 V-18" stroke="#1B1C20" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M0 -18 L12 -14 L0 -10 Z" fill="#EF4444" />
          </g>
        </>
      ) : (
        <text x={W / 2} y={H / 2} textAnchor="middle" fontSize="12" fill="rgb(var(--subtle, 140 140 150))" style={{ fontFamily: 'system-ui, sans-serif' }}>
          Die Route erscheint, sobald GPS-Punkte da sind
        </text>
      )}
    </svg>
  );
}
