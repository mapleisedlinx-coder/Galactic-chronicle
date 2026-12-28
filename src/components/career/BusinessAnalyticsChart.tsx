import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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

interface TooltipEntry {
  payload?: BusinessHistoryPoint & { yearLabel: string };
}

function DatapadTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-lg border border-[#2C3B4F] bg-[#0B111A]/95 px-3 py-2.5 shadow-xl text-xs space-y-1">
      <div className="font-mono-tabular font-bold text-white border-b border-white/[0.08] pb-1">
        {row.yearLabel} · Age {row.age} · Tier {row.tier}
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 font-mono-tabular text-[11px]">
        <span className="text-[#94A3B8]">Revenue</span>
        <span className="text-right font-semibold text-[#E0A43E]">
          {row.revenue.toLocaleString()} cr
        </span>
        <span className="text-[#94A3B8]">Dividend</span>
        <span className="text-right font-semibold text-[#4EBA87]">
          +{row.dividend.toLocaleString()} cr
        </span>
        <span className="text-[#94A3B8]">Branches</span>
        <span className="text-right font-semibold text-[#38BDF8]">
          {row.branches} world{row.branches === 1 ? '' : 's'}
        </span>
        <span className="text-[#94A3B8]">Workforce</span>
        <span className="text-right text-white">{row.staff.toLocaleString()}</span>
        <span className="text-[#94A3B8]">Valuation</span>
        <span className="text-right text-white">{row.valuation.toLocaleString()} cr</span>
      </div>
    </div>
  );
}

export function BusinessAnalyticsChart({
  companyName,
  history,
}: BusinessAnalyticsChartProps) {
  const [metric, setMetric] = useState<BusinessChartMetric>('revenue');

  const chartData = useMemo(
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
                  onClick={() => setMetric(m.id)}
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
            <div className="font-mono-tabular text-sm font-bold text-[#4EBA87] mt-0.5 truncate">
              {stats.growthLabel}
            </div>
          </div>
        </div>

        {/* Responsive Recharts Canvas */}
        <div
          data-testid="business-recharts-container"
          className="h-[240px] w-full rounded-xl border border-[#1E2A3A] bg-[#090F17] pt-3 pr-3 pb-1 pl-0"
        >
          <ResponsiveContainer width="100%" height="100%">
            {metric === 'branches' ? (
              <BarChart data={chartData} margin={{ top: 8, right: 10, left: 4, bottom: 4 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="yearLabel"
                  tick={{ fill: '#8C9BAE', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#8C9BAE', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={42}
                />
                <Tooltip content={<DatapadTooltip />} cursor={{ fill: 'rgba(56,189,248,0.08)' }} />
                <Bar
                  dataKey="branches"
                  name="Planetary Branches"
                  fill="#38BDF8"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            ) : (
              <AreaChart data={chartData} margin={{ top: 8, right: 10, left: 4, bottom: 4 }}>
                <defs>
                  <linearGradient id={`bizGrad_${metric}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={activeMeta.color} stopOpacity={0.36} />
                    <stop offset="95%" stopColor={activeMeta.color} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="yearLabel"
                  tick={{ fill: '#8C9BAE', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatCompactCredits}
                  tick={{ fill: '#8C9BAE', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip content={<DatapadTooltip />} />
                <Area
                  type="monotone"
                  dataKey={metric}
                  name={activeMeta.label}
                  stroke={activeMeta.color}
                  strokeWidth={2.2}
                  fill={`url(#bizGrad_${metric})`}
                  dot={{ r: 3, fill: activeMeta.color, strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: activeMeta.color, stroke: '#090F17', strokeWidth: 2 }}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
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
