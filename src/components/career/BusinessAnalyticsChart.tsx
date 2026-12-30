import { useMemo, useState } from 'react';
import { BarChart3, Globe2, TrendingUp, Wallet } from 'lucide-react';
import { formatGalacticYear } from '../../engine/engine';
import type { BusinessHistoryPoint } from '../../engine/types';

export type BusinessChartMetric = 'revenue' | 'dividend' | 'branches';

interface BusinessAnalyticsChartProps {
  companyName: string;
  history: BusinessHistoryPoint[];
}

function formatCompactCredits(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(val / 1_000).toFixed(abs >= 100_000 ? 0 : 1)}k`;
  return String(Math.round(val));
}

const METRICS: ReadonlyArray<{
  id: BusinessChartMetric;
  label: string;
  shortLabel: string;
  color: string;
  unitLabel: string;
  icon: typeof TrendingUp;
}> = [
  {
    id: 'revenue',
    label: 'Annual Revenue',
    shortLabel: 'Revenue',
    color: '#E0A43E',
    unitLabel: 'cr/yr',
    icon: TrendingUp,
  },
  {
    id: 'dividend',
    label: 'Dividend Payouts',
    shortLabel: 'Dividends',
    color: '#4EBA87',
    unitLabel: 'cr/yr',
    icon: Wallet,
  },
  {
    id: 'branches',
    label: 'Planetary Branches',
    shortLabel: 'Branches',
    color: '#38BDF8',
    unitLabel: 'worlds',
    icon: Globe2,
  },
];

type ChartRow = BusinessHistoryPoint & { yearLabel: string };

const CHART_W = 640;
const CHART_H = 228;
const PAD = { top: 18, right: 34, bottom: 32, left: 52 };
const PLOT_W = CHART_W - PAD.left - PAD.right;
const PLOT_H = CHART_H - PAD.top - PAD.bottom;

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    const cx = ((prev.x + curr.x) / 2).toFixed(1);
    d += ` C ${cx} ${prev.y.toFixed(1)}, ${cx} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  return d;
}

export function BusinessAnalyticsChart({
  companyName,
  history,
}: BusinessAnalyticsChartProps) {
  const [metric, setMetric] = useState<BusinessChartMetric>('revenue');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const chartData: ChartRow[] = useMemo(
    () =>
      history.map((pt) => ({
        ...pt,
        yearLabel: formatGalacticYear(pt.year),
      })),
    [history]
  );

  const activeMeta = METRICS.find((m) => m.id === metric) ?? METRICS[0];

  const stats = useMemo(() => {
    if (chartData.length === 0) {
      return { latest: 0, peak: 0, growthLabel: 'Year 1' };
    }
    const vals = chartData.map((d) => d[metric]);
    const first = vals[0];
    const latest = vals[vals.length - 1];
    const peak = Math.max(...vals);
    let growthLabel = 'Year 1 Baseline';
    if (chartData.length > 1) {
      if (metric === 'branches') {
        const diff = latest - first;
        growthLabel = diff >= 0 ? `+${diff} branch${diff === 1 ? '' : 'es'}` : `${diff}`;
      } else if (first > 0) {
        const pct = Math.round(((latest - first) / first) * 100);
        growthLabel = `${pct >= 0 ? '+' : ''}${pct}% since founding`;
      }
    }
    return { latest, peak, growthLabel };
  }, [chartData, metric]);

  const geometry = useMemo(() => {
    const vals = chartData.map((d) => d[metric]);
    const rawMax = vals.length > 0 ? Math.max(...vals) : 1;
    const maxVal =
      metric === 'branches'
        ? Math.max(2, Math.ceil(rawMax * 1.15))
        : Math.max(100, Math.ceil(rawMax * 1.12));

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((frac) => {
      const value = metric === 'branches' ? Math.round(maxVal * frac) : maxVal * frac;
      return {
        value,
        y: PAD.top + PLOT_H - frac * PLOT_H,
        label: metric === 'branches' ? String(Math.round(value)) : formatCompactCredits(value),
      };
    });

    const count = chartData.length;
    const points = chartData.map((row, idx) => {
      const x =
        count <= 1
          ? PAD.left + PLOT_W / 2
          : PAD.left + (idx / (count - 1)) * PLOT_W;
      const clamped = Math.max(0, Math.min(maxVal, row[metric]));
      const y = PAD.top + PLOT_H - (clamped / maxVal) * PLOT_H;
      return { x, y, row, idx };
    });

    const linePath = buildSmoothPath(points);
    const baselineY = PAD.top + PLOT_H;
    const areaPath =
      points.length >= 2
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baselineY} L ${points[0].x.toFixed(1)} ${baselineY} Z`
        : '';

    const barSlot = count > 0 ? PLOT_W / count : PLOT_W;
    const barWidth = Math.max(10, Math.min(36, barSlot * 0.56));
    const bars = chartData.map((row, idx) => {
      const cx = PAD.left + barSlot * (idx + 0.5);
      const clamped = Math.max(0, Math.min(maxVal, row[metric]));
      const h = Math.max(2, (clamped / maxVal) * PLOT_H);
      return {
        x: cx - barWidth / 2,
        cx,
        y: baselineY - h,
        width: barWidth,
        height: h,
        row,
        idx,
      };
    });

    const maxLabels = 6;
    const labelStep = Math.max(1, Math.ceil(count / maxLabels));

    return { yTicks, points, linePath, areaPath, bars, baselineY, labelStep };
  }, [chartData, metric]);

  const activeRow =
    hoveredIdx !== null && chartData[hoveredIdx]
      ? chartData[hoveredIdx]
      : null;

  const recentRows = useMemo(() => [...chartData].reverse().slice(0, 8), [chartData]);

  return (
    <div className="space-y-4" data-testid="business-analytics-panel">
      {/* Header + 1-Tap Switchable Metric Selector */}
      <div className="rounded-xl border border-[#253142] bg-[#111720] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#D98A2B] flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Financial History · {companyName}</span>
            </div>
            <h3 className="text-sm font-bold text-white mt-0.5">
              {activeMeta.label} Over Time
            </h3>
          </div>

          <div
            role="tablist"
            aria-label="Chart metric"
            className="grid grid-cols-3 gap-1.5 w-full sm:w-auto"
          >
            {METRICS.map((m) => {
              const Icon = m.icon;
              const selected = metric === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-testid={`business-chart-metric-${m.id}`}
                  onClick={() => {
                    setMetric(m.id);
                    setHoveredIdx(null);
                  }}
                  className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    selected
                      ? 'border-[#D98A2B] bg-[#1F190F] text-[#F8DC9F]'
                      : 'border-[#253142] bg-[#0C1219] text-[#CBD5E1] hover:border-[#3E5068]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{m.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3 Compact Readouts */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border border-[#223042] bg-[#0B1118] px-3 py-2">
            <div className="text-[11px] text-[#8C9BAE]">Latest</div>
            <div className="font-mono-tabular text-sm font-bold text-white mt-0.5">
              {metric === 'branches'
                ? `${stats.latest} world${stats.latest === 1 ? '' : 's'}`
                : `${stats.latest.toLocaleString()} cr`}
            </div>
          </div>
          <div className="rounded-lg border border-[#223042] bg-[#0B1118] px-3 py-2">
            <div className="text-[11px] text-[#8C9BAE]">All-Time Peak</div>
            <div className="font-mono-tabular text-sm font-bold text-[#E0A43E] mt-0.5">
              {metric === 'branches'
                ? `${stats.peak} world${stats.peak === 1 ? '' : 's'}`
                : `${stats.peak.toLocaleString()} cr`}
            </div>
          </div>
          <div className="rounded-lg border border-[#223042] bg-[#0B1118] px-3 py-2">
            <div className="text-[11px] text-[#8C9BAE]">Trajectory</div>
            <div
              className={`font-mono-tabular text-sm font-bold mt-0.5 truncate ${
                stats.growthLabel.startsWith('-') ? 'text-[#E05A4F]' : 'text-[#4EBA87]'
              }`}
            >
              {stats.growthLabel}
            </div>
          </div>
        </div>

        {/* Lightweight Zero-Dependency Interactive SVG Chart */}
        <div
          data-testid="business-recharts-container"
          onMouseLeave={() => setHoveredIdx(null)}
          className="relative w-full rounded-xl border border-[#1E2A3A] bg-[#090F17] p-2 sm:p-3 flex flex-col"
        >
          <svg
            viewBox={`0 0 ${CHART_W} ${CHART_H}`}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label={`${activeMeta.label} chart for ${companyName}`}
            className="w-full h-auto max-h-[260px] overflow-visible select-none"
          >
            <defs>
              <linearGradient id={`bizGrad_${metric}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={activeMeta.color} stopOpacity="0.34" />
                <stop offset="95%" stopColor={activeMeta.color} stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Horizontal Gridlines & Y-Axis Ticks */}
            {geometry.yTicks.map((tick, i) => (
              <g key={`ytick-${i}`}>
                <line
                  x1={PAD.left}
                  x2={CHART_W - PAD.right}
                  y1={tick.y}
                  y2={tick.y}
                  stroke={i === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.06)'}
                  strokeWidth="1"
                />
                <text
                  x={PAD.left - 8}
                  y={tick.y + 4}
                  textAnchor="end"
                  fill="#8C9BAE"
                  fontSize="11"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {tick.label}
                </text>
              </g>
            ))}

            {metric === 'branches' ? (
              <g>
                {geometry.bars.map((bar) => {
                  const isHovered = hoveredIdx === bar.idx;
                  return (
                    <g
                      key={`bar-${bar.row.year}-${bar.idx}`}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(bar.idx)}
                      onClick={() => setHoveredIdx(bar.idx)}
                    >
                      {isHovered && (
                        <rect
                          x={bar.x - 4}
                          y={PAD.top}
                          width={bar.width + 8}
                          height={PLOT_H}
                          fill="rgba(56,189,248,0.08)"
                          rx="4"
                        />
                      )}
                      <rect
                        x={bar.x}
                        y={bar.y}
                        width={bar.width}
                        height={bar.height}
                        rx="4"
                        fill={isHovered ? '#7DD3FC' : '#38BDF8'}
                      />
                      {(bar.idx % geometry.labelStep === 0 || bar.idx === chartData.length - 1) && (
                        <text
                          x={bar.cx}
                          y={CHART_H - 10}
                          textAnchor="middle"
                          fill="#8C9BAE"
                          fontSize="11"
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        >
                          {bar.row.yearLabel}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            ) : (
              <g>
                {geometry.areaPath && (
                  <path d={geometry.areaPath} fill={`url(#bizGrad_${metric})`} />
                )}
                {geometry.linePath && (
                  <path
                    d={geometry.linePath}
                    fill="none"
                    stroke={activeMeta.color}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {geometry.points.map((pt) => {
                  const isHovered = hoveredIdx === pt.idx;
                  return (
                    <g
                      key={`pt-${pt.row.year}-${pt.idx}`}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(pt.idx)}
                      onClick={() => setHoveredIdx(pt.idx)}
                    >
                      {isHovered && (
                        <line
                          x1={pt.x}
                          x2={pt.x}
                          y1={PAD.top}
                          y2={geometry.baselineY}
                          stroke="rgba(255,255,255,0.18)"
                          strokeDasharray="3 3"
                          strokeWidth="1"
                        />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 5.5 : 3.2}
                        fill={activeMeta.color}
                        stroke={isHovered ? '#090F17' : 'none'}
                        strokeWidth={isHovered ? 2 : 0}
                      />
                      {/* Generous invisible hit column for effortless hover/tap */}
                      <rect
                        x={pt.x - 16}
                        y={PAD.top}
                        width={32}
                        height={PLOT_H}
                        fill="transparent"
                      />
                      {(pt.idx % geometry.labelStep === 0 || pt.idx === chartData.length - 1) && (
                        <text
                          x={pt.x}
                          y={CHART_H - 10}
                          textAnchor="middle"
                          fill="#8C9BAE"
                          fontSize="11"
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        >
                          {pt.row.yearLabel}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            )}
          </svg>

          {/* Compact Inspect Tooltip Overlay */}
          {activeRow && (
            <div
              data-testid="business-chart-tooltip"
              className="pointer-events-none absolute top-2.5 right-2.5 rounded-lg border border-[#2C3B4F] bg-[#0B111A]/95 px-3 py-2 shadow-xl text-xs space-y-1 z-10"
            >
              <div className="font-mono-tabular font-bold text-white border-b border-white/[0.08] pb-1">
                {activeRow.yearLabel} · Age {activeRow.age} · Tier {activeRow.tier}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 font-mono-tabular text-[11px]">
                <span className="text-[#94A3B8]">Revenue</span>
                <span className="text-right font-semibold text-[#E0A43E]">
                  {activeRow.revenue.toLocaleString()} cr
                </span>
                <span className="text-[#94A3B8]">Dividend</span>
                <span className="text-right font-semibold text-[#4EBA87]">
                  +{activeRow.dividend.toLocaleString()} cr
                </span>
                <span className="text-[#94A3B8]">Branches</span>
                <span className="text-right font-semibold text-[#38BDF8]">
                  {activeRow.branches} world{activeRow.branches === 1 ? '' : 's'}
                </span>
                <span className="text-[#94A3B8]">Workforce</span>
                <span className="text-right text-white">{activeRow.staff.toLocaleString()}</span>
                <span className="text-[#94A3B8]">Valuation</span>
                <span className="text-right text-white">{activeRow.valuation.toLocaleString()} cr</span>
              </div>
            </div>
          )}
        </div>

        {chartData.length <= 1 && (
          <p className="text-[11px] text-[#8C9BAE]">
            Year 1 baseline recorded. Advance years, hire staff, open branches, and unlock perks to watch your multi-year growth curve climb.
          </p>
        )}
      </div>

      {/* Hairline Annual Financial Ledger */}
      <div className="rounded-xl border border-[#223042] bg-[#0B1119] overflow-hidden">
        <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
          <span className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#8C9BAE]">
            Annual Corporate Ledger ({chartData.length} Year{chartData.length === 1 ? '' : 's'})
          </span>
          <span className="font-mono-tabular text-[11px] text-[#64748B]">Most recent first</span>
        </div>
        <div className="divide-y divide-white/[0.06]">
          {recentRows.map((row) => (
            <div
              key={`${row.year}_${row.age}`}
              className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-semibold text-white">{row.yearLabel}</span>
                <span className="text-[11px] text-[#8C9BAE]">T{row.tier}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                <span className="text-[#E0A43E]">Rev {formatCompactCredits(row.revenue)}</span>
                <span className="text-[#4EBA87]">Div +{formatCompactCredits(row.dividend)}</span>
                <span className="text-[#38BDF8]">{row.branches} br</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
