import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from 'recharts';

/**
 * Single-series charts in the accent hue (one measure per chart, one y-axis).
 * Thin marks, rounded bar ends, recessive grid, crosshair/hover tooltip.
 */

const ACCENT = 'rgb(var(--accent))';
/** Pass an area name ('move', 'food', 'body', 'social', 'train') or any CSS colour. */
export type ChartColor = 'train' | 'food' | 'move' | 'body' | 'social' | (string & {});
const resolve = (c?: ChartColor) => (!c ? ACCENT : ['train', 'food', 'move', 'body', 'social'].includes(c) ? `rgb(var(--c-${c}))` : c);

interface Point {
  label: string;
  value: number | null;
}

function Tip({ active, payload, label, fmt }: TooltipProps<number, string> & { fmt: (v: number) => string }) {
  if (!active || !payload?.length || payload[0].value == null) return null;
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2 text-[11.5px] shadow-xl">
      <div className="text-muted">{label}</div>
      <div className="num text-[13px] font-bold text-fg">{fmt(payload[0].value as number)}</div>
    </div>
  );
}

const nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
/** One notation per axis: "6,5k / 13k" when the largest value has five digits, otherwise "6.500". */
function axisFmt(data: Point[]): (v: number) => string {
  const max = Math.max(0, ...data.map((p) => p.value ?? 0));
  return (v) => (max >= 10000 && v !== 0 ? `${nf.format(v / 1000)}k` : nf.format(v));
}

/** Goal label with a halo in the card colour, so it stays readable on top of bars and lines. */
function GoalLabel({ viewBox, text }: { viewBox?: { x?: number; y?: number; width?: number }; text: string }) {
  const { x = 0, y = 0, width = 0 } = viewBox ?? {};
  return (
    <text x={x + width - 4} y={y - 6} textAnchor="end" style={{ fill: 'rgb(var(--fg))', fontSize: 11, fontWeight: 600, paintOrder: 'stroke', stroke: 'rgb(var(--surface))', strokeWidth: 4, strokeLinejoin: 'round' }}>
      {text}
    </text>
  );
}

const axisProps = {
  tickLine: false,
  axisLine: false,
  tickMargin: 8,
} as const;

export function BarTrend({
  data,
  fmt,
  height = 180,
  yFmt,
  goal,
  goalLabel,
  color,
}: {
  data: Point[];
  fmt: (v: number) => string;
  height?: number;
  yFmt?: (v: number) => string;
  goal?: number | null;
  goalLabel?: string;
  color?: ChartColor;
}) {
  const C = resolve(color);
  return (
    <div style={{ height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 4, left: 0, bottom: 0 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} strokeDasharray="0" strokeOpacity={0.6} />
          <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={14} />
          <YAxis {...axisProps} width={44} allowDecimals={false} tickFormatter={yFmt ?? axisFmt(data)} />
          <Tooltip cursor={{ fill: 'rgb(var(--fg) / .05)' }} content={<Tip fmt={fmt} />} />
          <Bar dataKey="value" fill={C} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
          {goal != null && (
            <ReferenceLine
              y={goal}
              stroke="rgb(var(--fg) / .55)"
              strokeDasharray="4 4"
              label={<GoalLabel text={goalLabel ?? 'Ziel'} />}
            />
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AreaTrend({ data, fmt, height = 200, yFmt, color }: { data: Point[]; fmt: (v: number) => string; height?: number; yFmt?: (v: number) => string; color?: ChartColor }) {
  const C = resolve(color);
  const gid = `areaFill-${String(color ?? 'accent').replace(/[^a-z]/gi, '')}`;
  return (
    <div style={{ height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={C} stopOpacity={0.3} />
              <stop offset="100%" stopColor={C} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeOpacity={0.6} />
          <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={14} />
          <YAxis {...axisProps} width={44} tickFormatter={yFmt ?? axisFmt(data)} />
          <Tooltip cursor={{ stroke: 'rgb(var(--subtle))', strokeWidth: 1 }} content={<Tip fmt={fmt} />} />
          <Area
            type="monotone"
            dataKey="value"
            stroke={C}
            strokeWidth={2}
            fill={`url(#${gid})`}
            activeDot={{ r: 5, stroke: 'rgb(var(--surface))', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LineTrend({
  data,
  fmt,
  height = 200,
  yFmt,
  goal,
  goalLabel,
  color,
}: {
  data: Point[];
  fmt: (v: number) => string;
  height?: number;
  yFmt?: (v: number) => string;
  goal?: number | null;
  goalLabel?: string;
  color?: ChartColor;
}) {
  const C = resolve(color);
  return (
    <div style={{ height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeOpacity={0.6} />
          <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={14} />
          <YAxis {...axisProps} width={44} domain={['auto', 'auto']} tickFormatter={yFmt ?? axisFmt(data)} />
          <Tooltip cursor={{ stroke: 'rgb(var(--subtle))', strokeWidth: 1 }} content={<Tip fmt={fmt} />} />
          <Line
            type="monotone"
            dataKey="value"
            stroke={C}
            strokeWidth={2}
            connectNulls
            dot={data.filter((p) => p.value != null).length > 16 ? false : { r: 4, fill: C, stroke: 'rgb(var(--surface))', strokeWidth: 2 }}
            activeDot={{ r: 6, stroke: 'rgb(var(--surface))', strokeWidth: 2 }}
            isAnimationActive={false}
          />
          {goal != null && (
            <ReferenceLine
              y={goal}
              stroke="rgb(var(--fg) / .55)"
              strokeDasharray="4 4"
              label={<GoalLabel text={goalLabel ?? 'Ziel'} />}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Ranked horizontal bars as plain HTML (accessible, readable labels). */
export function RankBars({ items, fmt, color }: { items: { label: string; value: number }[]; fmt: (v: number) => string; color?: ChartColor }) {
  const C = resolve(color);
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.label} className="group" title={`${i.label}: ${fmt(i.value)}`}>
          <div className="mb-1 flex justify-between text-[12.5px]">
            <span className="font-semibold">{i.label}</span>
            <span className="num text-muted">{fmt(i.value)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-elevated">
            <div className="h-full rounded-full transition-all group-hover:brightness-110" style={{ width: `${(i.value / max) * 100}%`, background: C }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
