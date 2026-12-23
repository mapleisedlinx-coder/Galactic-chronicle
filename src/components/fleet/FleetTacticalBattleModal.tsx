import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  CornerUpLeft,
  Crosshair,
  FastForward,
  Rocket,
  ShieldAlert,
  Swords,
  X,
} from 'lucide-react';
import {
  commitFleetTacticalBattleOutcome,
  formatCampaignHonorTheaterLabel,
  getFleetCatalogData,
  resolveBattlePrizeDecision,
  seedFleetTacticalSimulation,
  type FleetTacticalOutcomeReport,
  type FleetTacticalSeedResult,
} from '../../engine/engine';
import type { SpaceRtsState } from '../../engine/spaceRtsEngine';
import type { CharacterState, FleetBattleTheaterId, GameCatalog } from '../../engine/types';
import { playDatapadTone } from '../../engine/sound';
import { SpaceRtsArena } from '../minigames/SpaceRtsArena';
import { commitFleetAction, type FleetDeckCommitFn } from './useFleetCommandDeck';

type ModalStage = 'BRIEFING' | 'PLAYING' | 'OUTCOME';

interface FleetTacticalBattleModalProps {
  state: CharacterState;
  catalog: GameCatalog;
  theaterId: FleetBattleTheaterId;
  nemesisName?: string;
  isNemesisAmbush?: boolean;
  onCommitState?: FleetDeckCommitFn;
  onClose: () => void;
}

function renderInPortal(node: ReactNode) {
  return typeof document !== 'undefined' ? createPortal(node, document.body) : node;
}

export function FleetTacticalBattleModal({
  state,
  catalog,
  theaterId,
  nemesisName,
  isNemesisAmbush = false,
  onCommitState,
  onClose,
}: FleetTacticalBattleModalProps) {
  const [seed] = useState<FleetTacticalSeedResult | null>(() =>
    seedFleetTacticalSimulation(state, theaterId, catalog, {
      preferredNemesisName: nemesisName,
      isNemesisAmbush,
    })
  );
  const [stage, setStage] = useState<ModalStage>('BRIEFING');
  const [quickPlaySignal, setQuickPlaySignal] = useState(0);
  const [outcomeReport, setOutcomeReport] = useState<FleetTacticalOutcomeReport | null>(null);
  const [outcomeMessage, setOutcomeMessage] = useState<string>('');
  const [prizeHandled, setPrizeHandled] = useState(false);
  const [postBattleState, setPostBattleState] = useState<CharacterState | null>(null);

  const latestState = postBattleState ?? state;
  const fleet = latestState.fleetCommand;
  const fleetCatalog = getFleetCatalogData();
  const escorts = fleet?.escortShips ?? [];

  if (!seed || !fleet) {
    return renderInPortal(
      <div
        role="dialog"
        aria-modal="true"
        data-testid="fleet-tactical-modal"
        className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4"
      >
        <div className="max-w-md w-full rounded-xl border border-white/[0.14] bg-[#0D131B] p-5 space-y-3 text-center">
          <div className="text-sm font-bold text-[#ECEFF4]">Unable to Initialize Task Force</div>
          <p className="text-xs text-[#96A3B3]">
            Ensure an active flagship is commissioned before launching tactical fleet command.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-lg bg-[#D98A2B] text-[#090B0E] text-xs font-bold"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const handleFinishBattle = (result: { won: boolean; summary: string; state: SpaceRtsState }) => {
    const res = commitFleetTacticalBattleOutcome(state, result.state, seed.context, catalog);
    if (res.success && res.report) {
      setPostBattleState(res.state);
      setOutcomeReport(res.report);
      setOutcomeMessage(res.message);
      onCommitState?.(
        res.state,
        res.message,
        res.report.outcome === 'victory' ? 'victory' : 'alert'
      );
    } else {
      setOutcomeReport({
        outcome: result.won ? 'victory' : result.state.retreated ? 'retreat' : 'defeat',
        creditsEarned: 0,
        repEarned: 0,
        readinessDrop: 0,
        escortsDamaged: [],
        escortsLost: [],
        officerPromotions: [],
        prizeOffer: null,
      });
      setOutcomeMessage(res.message || result.summary);
    }
    setStage('OUTCOME');
  };

  const hasBlockade = seed.rtsState.blockade?.mode === 'break_blockade';
  const wingReserves = seed.rtsState.wingCommand?.hangarReserves ?? 0;

  return renderInPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fleet-tactical-modal-title"
      data-testid="fleet-tactical-modal"
      data-stage={stage}
      className="fixed inset-0 z-[90] flex flex-col bg-[#05080F] text-[#ECEFF4] h-[100dvh] w-full overflow-hidden"
    >
      <div className="w-full max-w-6xl mx-auto h-full flex flex-col bg-[#090E17] sm:border-x sm:border-[#1E2B3D] overflow-hidden">
        {/* Compact Command Header */}
        <header className="shrink-0 border-b border-[#1C2736] bg-[#0C1320] px-3.5 py-2.5 sm:px-5 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8] flex flex-wrap items-center gap-x-2">
              <span className="text-[#D98A2B] font-semibold">Empire at War · Fleet Command</span>
              <span aria-hidden="true">·</span>
              <span>{seed.lore.eraLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{seed.context.sectorName}</span>
            </div>
            <h2
              id="fleet-tactical-modal-title"
              className="text-sm sm:text-base font-bold text-white truncate"
            >
              {seed.context.theaterTitle} — {fleet.callsign} vs. {seed.context.enemyCallsign}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {stage === 'PLAYING' && (
              <button
                type="button"
                data-testid="fleet-tactical-autoresolve-btn"
                onClick={() => {
                  playDatapadTone('hyperspace');
                  setQuickPlaySignal((n) => n + 1);
                }}
                className="min-h-[44px] px-3.5 rounded-lg border border-[#38BDF8]/50 bg-[#102233] text-[#7DD3FC] text-xs font-semibold hover:bg-[#173047] inline-flex items-center gap-1.5"
              >
                <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Auto-Resolve</span>
              </button>
            )}
            {stage !== 'PLAYING' && (
              <button
                type="button"
                aria-label="Close Tactical Command"
                onClick={onClose}
                className="min-h-[44px] px-3 rounded-lg border border-white/[0.12] bg-[#121A26] text-xs font-semibold text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">Close</span>
              </button>
            )}
          </div>
        </header>

        {/* Stage Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y px-3.5 py-3 sm:px-5">
          {stage === 'BRIEFING' && (
            <div data-testid="fleet-tactical-briefing" className="max-w-3xl mx-auto space-y-4 py-2">
              <div className="rounded-xl border border-[#24364D] bg-[#0D1420] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-xs font-mono-tabular text-[#D98A2B] font-semibold">
                    <Crosshair className="w-4 h-4" aria-hidden="true" />
                    <span>NAVAL ENGAGEMENT BRIEFING</span>
                  </div>
                  <span className="font-mono-tabular text-xs text-[#7DD3FC]">
                    {hasBlockade ? 'Gravity Well Blockade Active' : 'Open Orbital Skirmish'}
                  </span>
                </div>

                <h3 className="text-lg sm:text-xl font-bold text-white">
                  {seed.context.theaterTitle}
                </h3>
                <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                  Command <strong className="text-white">{fleet.callsign}</strong> and your task force in real-time naval combat. Balance directional shield quadrants, scramble interceptor wings from your flight deck, and target subsystem hardpoints to break hostile formations.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/[0.08] text-xs">
                  <div className="rounded-lg border border-[#20354D] bg-[#09111B] p-3 space-y-1.5">
                    <div className="font-mono-tabular text-[11px] text-[#7DD3FC] font-semibold">
                      ALLIED TASK FORCE
                    </div>
                    <div className="text-sm font-bold text-white">{fleet.callsign}</div>
                    <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                      Readiness {fleet.readiness}% · Escorts {escorts.length}/6 · Wing Reserves {wingReserves}
                    </div>
                    {escorts.length > 0 && (
                      <div className="text-[11px] text-[#CBD5E1]">
                        Escort Line: {escorts.map((e) => `${e.name} (${e.integrity}%)`).join(', ')}
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg border border-[#47222A] bg-[#140B10] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 font-mono-tabular text-[11px]">
                      <span className="text-[#FCA5A5] font-semibold">
                        {seed.nemesis.isExistingNemesis ? 'NEMESIS ADMIRAL DOSSIER' : 'HOSTILE ARMADA'}
                      </span>
                      <span className="text-[#FDE68A]">
                        Tier {seed.nemesis.grudgeTier}/4 · {seed.nemesis.tierTitle}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[#FCA5A5]">
                      {seed.context.enemyCallsign}
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#CBD5E1]">
                      Hull: {seed.context.enemyHullName} · {seed.nemesis.name}
                    </div>
                    {seed.nemesis.isExistingNemesis && (
                      <div className="font-mono-tabular text-[11px] text-[#86EFAC]">
                        Record: {seed.nemesis.defeats}W - {seed.nemesis.victories}L · Nemesis Bounty +
                        {seed.nemesis.bountyCredits.toLocaleString()} cr
                      </div>
                    )}
                    {seed.nemesis.refitMetas.length > 0 && (
                      <div className="pt-1 border-t border-white/[0.08] space-y-1">
                        {seed.nemesis.refitMetas.map((refit) => (
                          <div key={refit.id} className="text-[11px] text-[#FDE68A]">
                            <span className="font-semibold">{refit.label}:</span>{' '}
                            <span className="text-[#CBD5E1] font-mono-tabular">{refit.shortTag}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {hasBlockade && (
                      <div className="text-[11px] text-[#FDE68A] inline-flex items-center gap-1">
                        <ShieldAlert className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                        <span>Enemy Interdictor projecting Gravity Well — destroys hyperspace jumps until neutralized.</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Itemized Tactical Force & Modifier Breakdown */}
                <div
                  data-testid="fleet-tactical-breakdown"
                  className="rounded-lg border border-[#1E2E42] bg-[#080E16] p-3 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2">
                    <span className="text-xs font-bold text-[#ECEFF4]">
                      Tactical Force &amp; Modifier Breakdown
                    </span>
                    <span className="font-mono-tabular text-[11px] font-semibold text-[#7DD3FC]">
                      Allied {seed.breakdown.alliedEffectivePower} vs Enemy {seed.breakdown.enemyEffectivePower} ·{' '}
                      <span className="text-[#86EFAC]">
                        {seed.breakdown.oddsPct}% ({seed.breakdown.oddsLabel})
                      </span>
                    </span>
                  </div>
                  <div className="divide-y divide-white/[0.06]">
                    {seed.breakdown.rows.map((row) => (
                      <div
                        key={row.id}
                        className="py-1.5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 text-[11px]"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-[#ECEFF4]">{row.label}</span>
                          <span className="text-[#64748B] mx-1.5">·</span>
                          <span className="text-[#94A3B8]">{row.source}</span>
                          {row.unlockHint && (
                            <div className="text-[10px] text-[#F5B041]">{row.unlockHint}</div>
                          )}
                        </div>
                        <div className="font-mono-tabular text-right shrink-0">
                          <span className={row.powerContribution >= 0 ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'}>
                            {row.effectText}
                          </span>
                          <span className="text-[#64748B] ml-2">
                            ({row.powerContribution >= 0 ? `+${row.powerContribution}` : row.powerContribution} pwr)
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 rounded-lg border border-white/[0.14] bg-[#121923] text-xs font-semibold text-[#CBD5E1] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="fleet-tactical-engage-btn"
                  onClick={() => {
                    playDatapadTone('hyperspace');
                    setStage('PLAYING');
                  }}
                  className="min-h-[44px] px-5 rounded-lg bg-[#D98A2B] text-[#090B0E] text-xs font-bold hover:bg-[#E79B3C] inline-flex items-center justify-center gap-2"
                >
                  <Swords className="w-4 h-4" aria-hidden="true" />
                  <span>Engage Task Force</span>
                </button>
              </div>
            </div>
          )}

          {stage === 'PLAYING' && (
            <div data-testid="fleet-tactical-arena-stage" className="pb-4">
              <SpaceRtsArena
                initialRtsState={seed.rtsState}
                lore={seed.lore}
                unitDesignation={fleet.callsign}
                enemyForceName={seed.context.enemyCallsign}
                canvasTestId="fleet-tactical-canvas"
                externalQuickPlaySignal={quickPlaySignal}
                onFinish={handleFinishBattle}
              />
            </div>
          )}

          {stage === 'OUTCOME' && outcomeReport && (
            <div data-testid="fleet-tactical-outcome" className="max-w-3xl mx-auto space-y-4 py-2">
              <div
                className={`rounded-xl border p-4 space-y-3 ${
                  outcomeReport.outcome === 'victory'
                    ? 'border-[#4EBA87]/60 bg-[#0B1814]'
                    : outcomeReport.outcome === 'retreat'
                      ? 'border-[#38BDF8]/50 bg-[#0B1522]'
                      : 'border-[#F07171]/60 bg-[#1B0E12]'
                }`}
              >
                <div className="flex items-center gap-2 font-mono-tabular text-xs font-bold">
                  {outcomeReport.outcome === 'victory' ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#4EBA87]" aria-hidden="true" />
                      <span className="text-[#9BEBC5]">ORBITAL VICTORY</span>
                    </>
                  ) : outcomeReport.outcome === 'retreat' ? (
                    <>
                      <CornerUpLeft className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />
                      <span className="text-[#7DD3FC]">TACTICAL WITHDRAWAL</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4 text-[#F07171]" aria-hidden="true" />
                      <span className="text-[#FCA5A5]">TASK FORCE DEFEAT</span>
                    </>
                  )}
                </div>

                <h3 className="text-lg font-bold text-white">{seed.context.theaterTitle}</h3>
                <p className="text-xs sm:text-sm text-[#CBD5E1]">{outcomeMessage}</p>

                <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-white/[0.08] font-mono-tabular text-xs">
                  <div className="rounded-lg border border-white/[0.08] bg-[#0A0F16] p-2.5">
                    <div className="text-[10px] text-[#94A3B8]">Credits Awarded</div>
                    <div className="text-sm font-bold text-[#4EBA87]">
                      +{outcomeReport.creditsEarned.toLocaleString()} cr
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/[0.08] bg-[#0A0F16] p-2.5">
                    <div className="text-[10px] text-[#94A3B8]">Faction Standing</div>
                    <div
                      className={`text-sm font-bold ${
                        outcomeReport.repEarned >= 0 ? 'text-[#7DD3FC]' : 'text-[#FCA5A5]'
                      }`}
                    >
                      {outcomeReport.repEarned >= 0 ? `+${outcomeReport.repEarned}` : outcomeReport.repEarned}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/[0.08] bg-[#0A0F16] p-2.5">
                    <div className="text-[10px] text-[#94A3B8]">Readiness Attrition</div>
                    <div className="text-sm font-bold text-[#D98A2B]">
                      -{outcomeReport.readinessDrop}%
                    </div>
                  </div>
                </div>

                {(outcomeReport.escortsDamaged.length > 0 ||
                  outcomeReport.escortsLost.length > 0 ||
                  outcomeReport.officerPromotions.length > 0) && (
                  <div className="space-y-1.5 pt-2 border-t border-white/[0.08] text-xs">
                    {outcomeReport.escortsDamaged.length > 0 && (
                      <div className="text-[#FDE68A]">
                        Hull Wear: {outcomeReport.escortsDamaged.join(' · ')}
                      </div>
                    )}
                    {outcomeReport.escortsLost.length > 0 && (
                      <div className="text-[#FCA5A5]">
                        Vessels Lost: {outcomeReport.escortsLost.join(', ')}
                      </div>
                    )}
                    {outcomeReport.officerPromotions.length > 0 && (
                      <div className="text-[#9BEBC5] inline-flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{outcomeReport.officerPromotions.join(' · ')}</span>
                      </div>
                    )}
                  </div>
                )}

                {outcomeReport.earnedRibbon && (
                  <div
                    data-testid="fleet-tactical-ribbon-award"
                    className="rounded-lg border border-[#D98A2B]/55 bg-[#17120A] p-3 flex items-start gap-2.5 text-xs"
                  >
                    <Award className="w-4 h-4 text-[#D98A2B] shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="space-y-0.5">
                      <div className="font-mono-tabular text-[10px] font-bold text-[#D98A2B] uppercase tracking-wider">
                        Campaign Victory Ribbon Awarded · {formatCampaignHonorTheaterLabel(outcomeReport.earnedRibbon.theater)}
                      </div>
                      <div className="text-sm font-bold text-white">
                        {outcomeReport.earnedRibbon.title}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#CBD5E1]">
                        {outcomeReport.earnedRibbon.sectorName}
                        {outcomeReport.earnedRibbon.decisive ? ' · Decisive Citation' : ''}
                        {outcomeReport.earnedRibbon.nemesisDefeated ? ' · Nemesis Defeated' : ''}
                      </div>
                    </div>
                  </div>
                )}

                {outcomeReport.nemesisEscalation && (
                  <div
                    data-testid="fleet-tactical-nemesis-escalation"
                    className="rounded-lg border border-[#47222A] bg-[#140B10] p-3 space-y-1 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px]">
                      <span className="font-bold text-[#FCA5A5]">
                        Nemesis Ledger: {outcomeReport.nemesisEscalation.name}
                      </span>
                      <span className="text-[#FDE68A]">
                        Tier {outcomeReport.nemesisEscalation.previousTier} → Tier {outcomeReport.nemesisEscalation.newTier} ({outcomeReport.nemesisEscalation.tierTitle})
                      </span>
                    </div>
                    {outcomeReport.nemesisEscalation.bountyAwarded > 0 && (
                      <div className="font-mono-tabular text-[11px] text-[#86EFAC]">
                        Nemesis Bounty Claimed: +{outcomeReport.nemesisEscalation.bountyAwarded.toLocaleString()} cr
                      </div>
                    )}
                    {outcomeReport.nemesisEscalation.newlyFittedLabels.length > 0 && (
                      <div className="text-[11px] text-[#CBD5E1]">
                        Next-Clash Flagship Refits Installed:{' '}
                        <span className="text-[#FDE68A]">
                          {outcomeReport.nemesisEscalation.newlyFittedLabels.join(' · ')}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {outcomeReport.prizeOffer && !prizeHandled && (
                  <div
                    data-testid="fleet-tactical-prize-card"
                    className="rounded-lg border border-[#4EBA87]/50 bg-[#0C1915] p-3 space-y-2"
                  >
                    <div className="text-xs font-bold text-[#9BEBC5] inline-flex items-center gap-1.5">
                      <Rocket className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        Prize Vessel Disabled: {outcomeReport.prizeOffer.enemyCallsign} (
                        {outcomeReport.prizeOffer.hullName})
                      </span>
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#CBD5E1]">
                      Escort Power +{outcomeReport.prizeOffer.power} · Upkeep -
                      {outcomeReport.prizeOffer.annualUpkeep.toLocaleString()} cr/yr · Salvage Value{' '}
                      {outcomeReport.prizeOffer.salvageCredits.toLocaleString()} cr
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        data-testid="fleet-tactical-capture-btn"
                        disabled={escorts.length >= fleetCatalog.maxEscorts}
                        onClick={() => {
                          const res = resolveBattlePrizeDecision(latestState, 'capture');
                          commitFleetAction(onCommitState, res, 'victory');
                          if (res.success) setPostBattleState(res.state);
                          setPrizeHandled(true);
                        }}
                        className={`min-h-[44px] flex-1 rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                          escorts.length >= fleetCatalog.maxEscorts
                            ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                            : 'bg-[#4EBA87] text-[#090B0E] hover:bg-[#66CC9B]'
                        }`}
                      >
                        {escorts.length >= fleetCatalog.maxEscorts
                          ? 'Task Force Full (6/6)'
                          : 'Capture Ship into Task Force'}
                      </button>
                      <button
                        type="button"
                        data-testid="fleet-tactical-scrap-btn"
                        onClick={() => {
                          const res = resolveBattlePrizeDecision(latestState, 'scrap');
                          commitFleetAction(onCommitState, res, 'confirm');
                          if (res.success) setPostBattleState(res.state);
                          setPrizeHandled(true);
                        }}
                        className="min-h-[44px] flex-1 rounded-lg border border-[#D98A2B]/60 bg-[#1A150E] px-3 text-xs font-semibold text-[#F4D18C] hover:border-[#D98A2B] whitespace-nowrap"
                      >
                        Scrap for Salvage (+
                        {outcomeReport.prizeOffer.salvageCredits.toLocaleString()} cr)
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  data-testid="fleet-tactical-return-btn"
                  onClick={() => {
                    playDatapadTone('confirm');
                    onClose();
                  }}
                  className="min-h-[44px] px-5 rounded-lg bg-[#D98A2B] text-[#090B0E] text-xs font-bold hover:bg-[#E79B3C]"
                >
                  Return to Fleet Deck
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
