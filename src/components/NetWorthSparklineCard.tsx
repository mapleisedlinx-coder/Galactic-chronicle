import React, { useMemo, useState } from 'react';
import { Award, TrendingUp } from 'lucide-react';
import type { CharacterState, EconomyHistoryPoint } from '../engine/types';
import { ensureFrontierState, formatGalacticYear } from '../engine/engine';
import { CollapsibleSection } from './CollapsibleSection';

export function buildSparklinePoints(
  points: EconomyHistoryPoint[],
  width: number,
  height: number
): { linePath: string; areaPath: string; minVal: number; maxVal: number } {
  const safe =
    points.length >= 2
      ? points
      : [
          points[0] ?? { year: 0, age: 0, credits: 0, netAnnual: 0 },
          points[0] ?? { year: 1, age: 1, credits: 0, netAnnual: 0 },
        ];
  const values = safe.map((p) => p.credits);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values, minVal + 100);
  const padX = 6;
  const padY = 8;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const coords = safe.map((p, idx) => {
    const x = padX + (idx / Math.max(1, safe.length - 1)) * usableW;
    const norm = (p.credits - minVal) / Math.max(1, maxVal - minVal);
    const y = padY + (1 - norm) * usableH;
    return { x, y };
  });

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;

  return { linePath, areaPath, minVal, maxVal };
}

interface NetWorthSparklineCardProps {
  state: CharacterState;
  onOpenLegacyPoster: () => void;
  open?: boolean;
  onToggle?: () => void;
  defaultOpen?: boolean;
}

export const NetWorthSparklineCard: React.FC<NetWorthSparklineCardProps> = React.memo(
  ({
    state,
    onOpenLegacyPoster,
    open: controlledOpen,
    onToggle,
    defaultOpen = false,
  }) => {
    const [localOpen, setLocalOpen] = useState(defaultOpen);
    const frontier = useMemo(() => ensureFrontierState(state), [state]);
    const history = frontier.economyHistory;
    const latest = history[history.length - 1];
    const { linePath, areaPath } = useMemo(
      () => buildSparklinePoints(history, 320, 68),
      [history]
    );

    const isOpen = controlledOpen ?? localOpen;
    const handleToggle = () => {
      if (onToggle) onToggle();
      else setLocalOpen((prev) => !prev);
    };

    return (
      <CollapsibleSection
        testId="net-worth-sparkline-card"
        title="Net-Worth Trajectory"
        subtitle={`Peak ${state.peakCredits.toLocaleString()} cr${
          latest && latest.netAnnual !== 0
            ? ` · Last Cycle ${latest.netAnnual >= 0 ? '+' : ''}${latest.netAnnual.toLocaleString()} cr`
            : ''
        }`}
        meta={`${state.credits.toLocaleString()} cr`}
        metaAccentClass="text-[#4EBA87]"
        icon={<TrendingUp className="w-5 h-5 text-[#4EBA87]" aria-hidden="true" />}
        open={isOpen}
        onToggle={handleToggle}
      >
        <div className="datapad-card-body space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              Current {state.credits.toLocaleString()} cr · Peak {state.peakCredits.toLocaleString()} cr
              {latest && latest.netAnnual !== 0
                ? ` · Last Cycle ${latest.netAnnual >= 0 ? '+' : ''}${latest.netAnnual.toLocaleString()} cr`
                : ''}
            </div>
            <button
              type="button"
              data-testid="open-legacy-poster-btn"
              onClick={onOpenLegacyPoster}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#E0A43E]/55 bg-[#1D170E] px-3 text-xs font-semibold text-[#F6C86E] hover:border-[#E0A43E] whitespace-nowrap"
            >
              <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Legacy Poster</span>
            </button>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0B1018]/80 px-2 py-1.5">
            <svg
              viewBox="0 0 320 68"
              className="w-full h-16 overflow-visible"
              role="img"
              aria-label="Net worth credit history sparkline"
            >
              <defs>
                <linearGradient id="frontierCreditsFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4EBA87" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#4EBA87" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path d={areaPath} fill="url(#frontierCreditsFill)" />
              <path
                d={linePath}
                fill="none"
                stroke="#4EBA87"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div className="flex items-center justify-between font-mono-tabular text-[10px] text-[#64748B] px-1">
              <span>
                {history[0] ? `${formatGalacticYear(history[0].year)} (Age ${history[0].age})` : 'Start'}
              </span>
              <span>{history.length} Cycle(s) Tracked</span>
              <span>
                {latest ? `${formatGalacticYear(latest.year)} (Age ${latest.age})` : 'Now'}
              </span>
            </div>
          </div>
        </div>
      </CollapsibleSection>
    );
  }
);

NetWorthSparklineCard.displayName = 'NetWorthSparklineCard';
