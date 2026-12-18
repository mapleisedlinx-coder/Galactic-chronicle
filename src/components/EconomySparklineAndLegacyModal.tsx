import React, { useMemo, useState } from 'react';
import { Crown, Image as ImageIcon, Rocket, Sparkles, X } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import { formatGalacticYear, getGenderLabel, getLegacyPosterSummary } from '../engine/engine';
import { buildHoloEpitaphFromCharacter } from '../engine/holoEpitaphCard';
import { CharacterAvatar } from './CharacterAvatar';
import { HoloEpitaphModal } from './HoloEpitaphModal';
import { buildSparklinePoints } from './NetWorthSparklineCard';
import { SheetGrabHandle } from './UnifiedSheetModal';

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
  const [epitaphOpen, setEpitaphOpen] = useState(false);
  const summary = useMemo(() => getLegacyPosterSummary(state, catalog), [state, catalog]);
  const epitaphData = useMemo(
    () => (epitaphOpen ? buildHoloEpitaphFromCharacter(state, catalog) : null),
    [epitaphOpen, state, catalog]
  );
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
      <div className="datapad-sheet-card w-full sm:max-w-xl max-h-[92dvh] overflow-y-auto overscroll-y-contain touch-pan-y rounded-t-3xl sm:rounded-2xl border border-[#E0A43E]/50 bg-[#0D131C] shadow-2xl pb-safe-bottom">
        <SheetGrabHandle className="bg-[#14151B]" onDismiss={onClose} />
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

          <button
            type="button"
            data-testid="legacy-open-holo-epitaph-btn"
            onClick={() => setEpitaphOpen(true)}
            className="w-full min-h-[46px] rounded-xl border border-[#E0A43E]/60 bg-[#1B150B] hover:border-[#E0A43E] text-xs font-bold text-[#F5C96B] inline-flex items-center justify-center gap-2"
          >
            <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Generate 9:16 Holo-Epitaph Card (.png)</span>
          </button>
        </div>
      </div>

      <HoloEpitaphModal
        open={epitaphOpen}
        data={epitaphData}
        onClose={() => setEpitaphOpen(false)}
      />
    </div>
  );
};
