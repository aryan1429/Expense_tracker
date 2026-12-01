import React, { useId, useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useCssVars } from '../../hooks/useCssVars';
import { formatMoney } from '../../lib/format';
import { Skeleton } from '../ui/Feedback';

const VARS = ['--chart-bar', '--chart-grid', '--chart-axis', '--surface-1', '--surface-3', '--text-1'];
const AXIS_FONT = { fontSize: 11, fontFamily: 'JetBrains Mono, monospace' };

/**
 * "Nice" linear scale: a step of 1, 2, 2.5 or 5 x 10^n and a top that is a
 * whole number of steps, so every tick is a round, exactly-labelled value.
 */
export function niceScale(max, target = 4) {
  if (!(max > 0)) return { max: 1, ticks: [0, 1] };
  const rough = max / target;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const n = rough / pow;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
  const count = Math.max(1, Math.ceil(max / step - 1e-9));
  const ticks = Array.from({ length: count + 1 }, (_, i) => Math.round(i * step * 1e6) / 1e6);
  return { max: ticks[ticks.length - 1], ticks };
}

/** Exact axis labels: $0 / $500 / $1k / $1.5k / $1.25k, never a rounded "$1.1k" for 1050. */
export function axisMoney(v) {
  if (v >= 1000) {
    const k = v / 1000;
    return `$${Number.isInteger(k) ? k : parseFloat(k.toFixed(3))}k`;
  }
  return Number.isInteger(v) ? `$${v}` : `$${v.toFixed(2)}`;
}

/**
 * Y scale for a series. When one bar dwarfs the rest (rent day: more than 4x the
 * next-highest of at least four bars), the scale is capped near the second-highest
 * bar so the other days stay readable; the outlier is drawn broken and labelled.
 */
function scaleFor(series) {
  const values = series
    .map((d, i) => ({ v: d.amount, i }))
    .filter((d) => d.v > 0)
    .sort((a, b) => b.v - a.v);
  const peak = values[0] || { v: 0, i: -1 };
  const second = values[1]?.v || 0;
  const outlier = values.length >= 4 && second > 0 && peak.v > second * 4;
  const scale = niceScale(outlier ? second * 1.15 : peak.v);
  return { ...scale, outlier, peakIndex: peak.i };
}

function TipContent({ active, payload, month }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  const title =
    month === 'all'
      ? `${p.title || p.label}${p.partial ? ' · month to date' : ''}`
      : (() => {
          const [y, m] = month.split('-').map(Number);
          return new Date(y, m - 1, p.key).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        })();
  return (
    <div className="chart-tip">
      <p className="chart-tip__title">{title}</p>
      <p className="chart-tip__value mono">{formatMoney(p.amount)}</p>
    </div>
  );
}

/** Daily spend for a month (or monthly spend for "All time"). Single series, single hue. */
export default function SpendTimeline({ series, month, theme, loading }) {
  const c = useCssVars(VARS, theme);
  const hatchId = `hatch-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const hasData = useMemo(() => series.some((d) => d.amount > 0), [series]);
  const scale = useMemo(() => scaleFor(series), [series]);
  const data = useMemo(
    () => series.map((d) => ({ ...d, plot: Math.min(d.amount, scale.max), capped: d.amount > scale.max })),
    [series, scale.max]
  );

  if (loading) return <Skeleton height={220} radius={8} />;
  if (!hasData) {
    return (
      <div className="chart-empty">
        <p className="muted">No spending to plot for this period.</p>
      </div>
    );
  }

  const tickInterval = month === 'all' ? 'preserveStartEnd' : 4;
  const partial = data.find((d) => d.partial && d.amount > 0);
  const peak = scale.outlier ? data[scale.peakIndex] : null;
  const peakName = peak
    ? month === 'all'
      ? peak.title || peak.label
      : (() => {
          const [y, m] = month.split('-').map(Number);
          return new Date(y, m - 1, peak.key).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        })()
    : '';

  // Outlier label + "break" across the capped bar, drawn just above the plot area.
  const renderPeak = ({ x, y, width, index }) => {
    if (!peak || index !== scale.peakIndex) return null;
    const pos = index / Math.max(1, data.length - 1);
    const anchor = pos < 0.15 ? 'start' : pos > 0.85 ? 'end' : 'middle';
    const tx = anchor === 'start' ? x : anchor === 'end' ? x + width : x + width / 2;
    return (
      <g aria-hidden="true">
        <rect x={x - 1} y={y + 7} width={width + 2} height={3} fill={c['--surface-1']}
          style={{ transform: 'skewY(-8deg)', transformBox: 'fill-box', transformOrigin: 'center' }}
        />
        <text x={tx} y={y - 6} textAnchor={anchor} fill={c['--text-1']} style={{ ...AXIS_FONT, fontWeight: 500 }}>
          {`↑ ${formatMoney(peak.amount)}`}
        </text>
      </g>
    );
  };

  const reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  return (
    <>
      <div
        className="timeline"
        role="img"
        aria-label={`Bar chart of spending over time${partial ? `; ${partial.title || partial.label} is month to date` : ''}${
          peak ? `; the ${peakName} bar is cut off at ${axisMoney(scale.max)} and is ${formatMoney(peak.amount)}` : ''
        }. Exact values are in the expense list and exports.`}
      >
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} margin={{ top: peak ? 22 : 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="22%">
            <defs>
              <pattern id={hatchId} patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
                <rect width="6" height="6" fill={c['--chart-bar']} fillOpacity="0.14" />
                <line x1="0" y1="0" x2="0" y2="6" stroke={c['--chart-bar']} strokeWidth="2" strokeOpacity="0.75" />
              </pattern>
            </defs>
            <CartesianGrid vertical={false} stroke={c['--chart-grid']} strokeDasharray="0" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: c['--chart-grid'] }}
              tick={{ fill: c['--chart-axis'], ...AXIS_FONT }}
              interval={tickInterval}
              minTickGap={8}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={48}
              domain={[0, scale.max]}
              ticks={scale.ticks}
              interval={0}
              allowDecimals
              tickFormatter={axisMoney}
              tick={{ fill: c['--chart-axis'], ...AXIS_FONT }}
            />
            <Tooltip
              cursor={{ fill: c['--surface-3'], opacity: 0.6 }}
              content={<TipContent month={month} />}
              isAnimationActive={false}
            />
            <Bar
              dataKey="plot"
              radius={[4, 4, 0, 0]}
              fill={c['--chart-bar']}
              isAnimationActive={!reducedMotion}
              animationDuration={400}
            >
              {data.map((d) => (
                <Cell
                  key={d.key}
                  fill={d.partial ? `url(#${hatchId})` : c['--chart-bar']}
                  stroke={d.partial ? c['--chart-bar'] : 'none'}
                  strokeWidth={d.partial ? 1 : 0}
                />
              ))}
              {peak && <LabelList dataKey="plot" content={renderPeak} />}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {(partial || peak) && (
        <p className="timeline__note">
          {partial && (
            <span>
              <span className="timeline__swatch" aria-hidden="true" />
              {partial.label} is month to date
            </span>
          )}
          {peak && (
            <span>
              <span>
                {peakName} (<span className="mono">{formatMoney(peak.amount)}</span>) runs off the scale
              </span>
            </span>
          )}
        </p>
      )}
    </>
  );
}
