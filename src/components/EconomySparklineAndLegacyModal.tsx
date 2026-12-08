import React, { useMemo, useState } from 'react';
import { Award, Crown, Rocket, Sparkles, TrendingUp, X } from 'lucide-react';
import type { CharacterState, EconomyHistoryPoint, GameCatalog } from '../engine/types';
import { ensureFrontierState, formatGalacticYear, getGenderLabel, getLegacyPosterSummary } from '../engine/engine';
import { CharacterAvatar } from './CharacterAvatar';
import { CollapsibleSection } from './CollapsibleSection';

function buildSparklinePoints(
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

export const NetWorthSparklineCard: React.FC<NetWorthSparklineCardProps> = ({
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
};

// ============================================================================
// HOLOCRON LEGACY SUMMARY POSTER MODAL
// ============================================================================

interface HolocronLegacyPosterModalProps {
  state: CharacterState;
  catalog: GameCatalog;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const HolocronLegacyPosterModal: React.FC<HolocronLegacyPosterModalProps> = ({
  state,
  catalog,
  onClose,
  breadcrumbBar,
}) => {
  const summary = useMemo(() => getLegacyPosterSummary(state, catalog), [state, catalog]);
  const { linePath, areaPath } = useMemo(
    () => buildSparklinePoints(summary.economyHistory, 380, 74),
    [summary.economyHistory]
  );

  return (
    <div
      data-testid="holocron-legacy-poster-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Holocron Legacy Poster"
    >
      <div className="w-full sm:max-w-xl max-h-[92dvh] overflow-y-auto overscroll-y-contain touch-pan-y rounded-t-3xl sm:rounded-2xl border border-[#E0A43E]/50 bg-[#0D131C] shadow-2xl">
        {breadcrumbBar}
        {/* Top Banner */}
        <div className="px-5 py-4 border-b border-[#253244] bg-gradient-to-r from-[#1A160D] via-[#121A26] to-[#0E1824] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <CharacterAvatar
              name={state.name}
              gender={state.gender}
              speciesId={state.speciesId}
              factionId={state.factionId}
              age={state.age}
              forceSensitive={state.forceSensitive}
              forceAlignment={state.forceAlignment}
              forceLevel={state.forceLevel}
              alive={state.alive}
              size="md"
            />
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold text-[#E0A43E]">
                <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{summary.legacyRankTitle}</span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-white truncate">
                {summary.characterName}
              </h2>
              <div className="font-mono-tabular text-xs text-[#94A3B8] truncate">
                {summary.speciesName} · {getGenderLabel(state.gender)} · {summary.factionName} · {summary.eraName} · Age {summary.age}
              </div>
            </div>
          </div>
          <button
            type="button"
            data-testid="close-legacy-poster-btn"
            onClick={onClose}
            aria-label="Close Legacy Poster"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[#2C3A4F] text-[#94A3B8] hover:text-white shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Primary Career & Flagship Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-[#243449] bg-[#111924] p-3">
              <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#94A3B8]">
                Highest Career Distinction
              </div>
              <div className="text-sm font-bold text-white mt-0.5">{summary.topCareerTitle}</div>
              <div className="font-mono-tabular text-[11px] text-[#7DD3FC] mt-0.5">
                {summary.topHobbySummary}
              </div>
            </div>
            <div className="rounded-xl border border-[#243449] bg-[#111924] p-3">
              <div className="inline-flex items-center gap-1 font-mono-tabular text-[10px] uppercase tracking-wider text-[#94A3B8]">
                <Rocket className="w-3 h-3 text-[#4EA8DE]" aria-hidden="true" />
                <span>Flagship Vessel</span>
              </div>
              <div className="text-sm font-bold text-white mt-0.5">{summary.flagshipName}</div>
              <div className="font-mono-tabular text-[11px] text-[#4EBA87] mt-0.5">
                {summary.cabinAmenityName ?? 'Standard Quarters'}
              </div>
            </div>
          </div>

          {/* Wealth Sparkline */}
          <div className="rounded-xl border border-[#223042] bg-[#0B1018] p-3.5 space-y-2">
            <div className="flex items-baseline justify-between font-mono-tabular text-xs">
              <span className="font-semibold text-white">Lifetime Fortune Trajectory</span>
              <span className="text-[#E0A43E] font-bold">
                Peak: {summary.peakCredits.toLocaleString()} cr
              </span>
            </div>
            <svg viewBox="0 0 380 74" className="w-full h-18 overflow-visible">
              <defs>
                <linearGradient id="legacyPosterFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E0A43E" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#E0A43E" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path d={areaPath} fill="url(#legacyPosterFill)" />
              <path d={linePath} fill="none" stroke="#E0A43E" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </div>

          {/* 4-Column Lifetime Highlights */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-tabular">
            <div className="rounded-xl border border-[#1E2937] bg-[#111720] p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Freight &amp; Smuggling</div>
              <div className="text-base font-bold text-white">{summary.completedContracts} Runs</div>
            </div>
            <div className="rounded-xl border border-[#1E2937] bg-[#111720] p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Sabacc &amp; Swoop</div>
              <div className="text-base font-bold text-[#7DD3FC]">
                {summary.sabaccWins + summary.swoopWins} Wins
              </div>
            </div>
            <div className="rounded-xl border border-[#1E2937] bg-[#111720] p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Personal Sagas</div>
              <div className="text-base font-bold text-[#4EBA87]">
                {summary.completedPersonalArcs} Done
              </div>
            </div>
            <div className="rounded-xl border border-[#1E2937] bg-[#111720] p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Family &amp; Vows</div>
              <div className="text-base font-bold text-[#F5C96B]">
                {summary.weddingsCount} Wed · {summary.childrenCount} Heirs
              </div>
            </div>
          </div>

          {/* Relics Showcase */}
          <div className="rounded-xl border border-[#223042] bg-[#111720] p-3.5 space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D8B4FE]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Shadow Market Relics Vault ({summary.relicNames.length})</span>
            </div>
            {summary.relicNames.length > 0 ? (
              <p className="text-xs text-[#D5E0EC] leading-relaxed">
                {summary.relicNames.join(' · ')}
              </p>
            ) : (
              <p className="text-xs text-[#7B8BA0]">
                No rare relics auctioned yet—visit Trade &amp; Market to enter the Shadow Relic Auction.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
