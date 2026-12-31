import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Gavel,
  Landmark,
  Lock,
  Megaphone,
  MessageSquare,
  Scale,
  ShieldAlert,
  Users,
  Vote,
  XCircle,
} from 'lucide-react';
import type {
  CharacterState,
  ElectionCampaignActionId,
  ElectionPlankDef,
  ElectionTierId,
  GameCatalog,
  RallyCelebrationPayload,
} from '../engine/types';
import {
  computeActiveSenateLawEffects,
  formatGalacticYear,
  getCampaignActionCost,
  getCampaignActionLabel,
  getElectionOverview,
  getFactionById,
  getJobById,
} from '../engine/engine';
import { campaignAgeLock, requiredElectionCampaignActions, completedElectionCampaignActions } from '../engine/elections/campaign';
import { CINEMATIC_SCENES } from '../engine/visualAtmosphere';
import { RallyCelebrationOverlay } from './RallyCelebrationOverlay';

interface ElectionHubCardProps {
  state: CharacterState;
  catalog: GameCatalog;
  onDeclareCandidacy: (tierId: ElectionTierId, plankIds: string[]) => void;
  onCampaignAction: (actionId: ElectionCampaignActionId) => void;
  onWithdrawCampaign: () => void;
  onCallElectionVote: () => void;
  rallyCelebration?: RallyCelebrationPayload | null;
}

const ACTION_ORDER: ElectionCampaignActionId[] = [
  'rally',
  'debate',
  'fundraise',
  'attack_rival',
  'canvass',
];

function getPlankBonusDisplay(plank: ElectionPlankDef, regimeId: string): number {
  switch (regimeId) {
    case 'authoritarian_lobbying':
      return plank.pollBonusAuthoritarian;
    case 'syndicate_patronage':
      return plank.pollBonusSyndicate;
    case 'council_convocation':
      return plank.pollBonusCouncil;
    default:
      return plank.pollBonusDemocratic;
  }
}

export const ElectionHubCard: React.FC<ElectionHubCardProps> = ({
  state,
  catalog,
  onDeclareCandidacy,
  onCampaignAction,
  onWithdrawCampaign,
  onCallElectionVote,
  rallyCelebration = null,
}) => {
  const overview = useMemo(() => getElectionOverview(state, catalog), [state, catalog]);
  const senateLawFx = useMemo(() => computeActiveSenateLawEffects(state, catalog), [state, catalog]);
  const [selectedTierId, setSelectedTierId] = useState<ElectionTierId | null>(null);
  const [selectedPlanks, setSelectedPlanks] = useState<string[]>([]);

  const {
    regime,
    state: electionState,
    tiers,
    availablePlanks,
    canVoteNow,
    isFinalTermYear,
  } = overview;
  const activeCampaign = electionState.activeCampaign;
  const ageLock = activeCampaign ? campaignAgeLock(state, activeCampaign, catalog) : null;
  const heldOffice = electionState.heldOffice;
  const currentFaction = getFactionById(catalog, state.factionId);
  const currentJob = useMemo(() => getJobById(catalog, state.currentJobId), [catalog, state.currentJobId]);
  const incumbentSalary = heldOffice
    ? heldOffice.equivalentSalary ?? currentJob?.salary ?? heldOffice.annualStipend
    : 0;

  const selectedTierView = useMemo(
    () => tiers.find((t) => t.tier.id === selectedTierId) ?? null,
    [tiers, selectedTierId]
  );

  const handleOpenComposer = (tierId: ElectionTierId) => {
    if (selectedTierId === tierId) {
      setSelectedTierId(null);
      setSelectedPlanks([]);
      return;
    }
    setSelectedTierId(tierId);
    setSelectedPlanks(availablePlanks.slice(0, 2).map((p) => p.id));
  };

  const handleTogglePlank = (plankId: string) => {
    setSelectedPlanks((prev) => {
      if (prev.includes(plankId)) {
        return prev.filter((id) => id !== plankId);
      }
      if (prev.length >= 2) {
        return [prev[1], plankId];
      }
      return [...prev, plankId];
    });
  };

  const handleSubmitCandidacy = () => {
    if (!selectedTierId || selectedPlanks.length !== 2) return;
    onDeclareCandidacy(selectedTierId, selectedPlanks);
    setSelectedTierId(null);
    setSelectedPlanks([]);
  };

  const undecidedPct = activeCampaign
    ? Math.max(0, 100 - activeCampaign.playerPollPct - activeCampaign.rivalPollPct)
    : 0;
  const yearsUntilVote = activeCampaign
    ? Math.max(0, activeCampaign.electionYear - state.currentYear)
    : 0;

  return (
    <div className="p-4 sm:p-5 space-y-4" data-testid="election-hub-card">
      {/* AAA Tactical War Room Regime Context Plate */}
      <div className="aaa-cinema-card aaa-cinema-frame rounded-xl overflow-hidden">
        <div className="relative h-24 sm:h-28 w-full overflow-hidden border-b border-white/[0.08]">
          <img
            src={CINEMATIC_SCENES.tacticalWarRoom}
            alt="Galactic Election Tactical War Room"
            className="h-full w-full object-cover object-center opacity-60"
          />
          <div className="pointer-events-none absolute inset-0 aaa-plate-scrim-vertical" aria-hidden="true" />
          <div className="absolute inset-x-0 bottom-0 px-3.5 pb-2.5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#E2A138]">
                {regime.label} · {currentFaction?.shortName ?? state.factionId} · 1-YEAR HIGH-STAKES SPRINT
              </div>
              <div className="font-display text-xl font-bold text-[#F4F7FB] leading-tight">
                Electoral War Room
              </div>
            </div>
            <div className="font-mono-tabular text-xs text-[#CBD5E1]">
              Rep {(state.factionRep?.[state.factionId] ?? 0) >= 0 ? '+' : ''}
              {state.factionRep?.[state.factionId] ?? 0} · Heat {Math.round(state.galactic_heat ?? 0)}
            </div>
          </div>
        </div>
        <div className="px-3.5 py-2.5 space-y-1">
          <p className="text-xs text-[#B3C2D3] leading-relaxed">{regime.description}</p>
          {senateLawFx.campaignScandalRiskDelta !== 0 && (
            <div className="font-mono-tabular text-[11px] text-[#6EE7B7]">
              Active Senate Law Modifier: {senateLawFx.campaignScandalRiskDelta > 0 ? '+' : ''}
              {senateLawFx.campaignScandalRiskDelta}% Campaign Scandal Exposure Risk
            </div>
          )}
        </div>
      </div>

      {/* Incumbent Mandate Banner */}
      {heldOffice && (
        <div
          data-testid="election-incumbent-banner"
          className={`aaa-cinema-card rounded-xl p-3.5 space-y-2 ${
            isFinalTermYear
              ? 'border-[#E2A138]/75 bg-[#241A0B]'
              : 'border-[#4EBA87]/45 bg-[#0F1E1A]'
          }`}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Crown
                className={`w-4 h-4 shrink-0 ${
                  isFinalTermYear ? 'text-[#E2A138]' : 'text-[#4EBA87]'
                }`}
                aria-hidden="true"
              />
              <span className="font-display text-lg font-bold text-white truncate">
                {heldOffice.officeTitle}
              </span>
            </div>
            <span
              className={`font-mono-tabular text-xs font-semibold ${
                isFinalTermYear ? 'text-[#F5C97B]' : 'text-[#4EBA87]'
              }`}
            >
              Tier {heldOffice.tierRoman} Active Role · {incumbentSalary.toLocaleString()} cr/yr Salary
            </span>
          </div>
          <div className="font-mono-tabular text-xs text-[#B8D4C7]">
            {heldOffice.termYearsLeft} yr{heldOffice.termYearsLeft === 1 ? '' : 's'} remaining · Approval {heldOffice.approvalRating}% · Term #{heldOffice.termsServed} · {heldOffice.planetName}
          </div>
          {isFinalTermYear ? (
            <div
              data-testid="election-final-year-reminder"
              className="rounded-lg border border-[#E2A138]/55 bg-[#191207] p-2.5 space-y-2"
            >
              <div className="text-xs font-semibold text-[#FDE68A]">
                Final Year in Office — Re-Election Window Open
              </div>
              <p className="text-xs text-[#E7D4AF] leading-relaxed">
                Your term as {heldOffice.officeTitle} concludes next year. Because campaigns are a 1-year sprint, file for re-election now—otherwise you will leave office and become unemployed when your term expires.
              </p>
              <button
                type="button"
                data-testid="election-quick-rerun-btn"
                onClick={() => {
                  if (selectedTierId !== heldOffice.tierId) {
                    handleOpenComposer(heldOffice.tierId);
                  }
                  setTimeout(() => {
                    document
                      .querySelector(`[data-testid="election-tier-card-${heldOffice.tierId}"]`)
                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 60);
                }}
                className="aaa-cta-primary w-full min-h-[44px] rounded-lg px-3.5 text-xs font-bold flex items-center justify-center gap-2"
              >
                <Vote className="w-4 h-4 shrink-0" aria-hidden="true" />
                File 1-Year Re-Election Campaign
              </button>
            </div>
          ) : (
            <div className="text-xs text-[#9FB0C3]">
              Active full-time political career paying {incumbentSalary.toLocaleString()} cr/yr. Resigning, accepting another job, or letting your term expire without re-election vacates this office.
            </div>
          )}
        </div>
      )}

      {/* Active Campaign War Room */}
      {activeCampaign && (
        <div
          data-testid="election-campaign-war-room"
          className="aaa-cinema-card aaa-cinema-frame relative overflow-hidden rounded-xl border-[#E2A138]/50 p-4 space-y-4"
        >
          <RallyCelebrationOverlay celebration={rallyCelebration} />
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#E2A138]">
                Active {regime.processNoun} · Tier {activeCampaign.tierRoman} · 1-Year Sprint
              </div>
              <h3 className="font-display text-xl font-bold text-white mt-0.5">
                {activeCampaign.officeTitle}
              </h3>
            </div>
            <div className="font-mono-tabular text-xs text-right">
              <div className={canVoteNow ? 'text-[#4EBA87] font-semibold' : 'text-[#CBD5E1]'}>
                {canVoteNow
                  ? `${regime.decisionDayLabel} Ready`
                  : `${yearsUntilVote} yr${yearsUntilVote === 1 ? '' : 's'} to ${regime.decisionDayLabel}`}
              </div>
              <div className="text-[#8FA0B5]">
                {formatGalacticYear(activeCampaign.electionYear)}
              </div>
            </div>
          </div>

          {ageLock && <p className="text-xs text-[#E0A43E]">{ageLock}</p>}
          {/* Live Polling Share Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between font-mono-tabular text-xs">
              <span className="text-[#4EBA87] font-semibold">
                You {activeCampaign.playerPollPct}%
              </span>
              <span className="text-[#94A3B8]">
                Undecided {undecidedPct}%
              </span>
              <span className="text-[#F87171] font-semibold">
                {activeCampaign.rival.name} {activeCampaign.rivalPollPct}%
              </span>
            </div>
            <div
              className="h-3 w-full rounded-md overflow-hidden bg-[#1E2937] flex"
              role="img"
              aria-label={`Polling share: You ${activeCampaign.playerPollPct}%, Undecided ${undecidedPct}%, Rival ${activeCampaign.rivalPollPct}%`}
            >
              <div
                className="h-full bg-[#4EBA87] transition-all"
                style={{ width: `${activeCampaign.playerPollPct}%` }}
              />
              <div
                className="h-full bg-[#334155] transition-all"
                style={{ width: `${undecidedPct}%` }}
              />
              <div
                className="h-full bg-[#DC4C4C] transition-all"
                style={{ width: `${activeCampaign.rivalPollPct}%` }}
              />
            </div>
          </div>

          {/* Rival Dossier + War Chest Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg border border-[#1E2937] bg-[#0B1119] p-3 space-y-1">
              <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#94A3B8]">
                Rival Contender
              </div>
              <div className="font-semibold text-[#E6EDF5]">
                {activeCampaign.rival.name} · {activeCampaign.rival.species}
              </div>
              <div className="text-[#94A3B8]">
                {activeCampaign.rival.archetype} · Vulnerability: <span className="text-[#F4D18C]">{activeCampaign.rival.vulnerability}</span>
              </div>
            </div>

            <div className="rounded-lg border border-[#1E2937] bg-[#0B1119] p-3 space-y-1">
              <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#94A3B8]">
                Campaign Ledger
              </div>
              <div className="font-mono-tabular text-[#E6EDF5]">
                War Chest: <span className="text-[#4EBA87]">{activeCampaign.warChestCredits.toLocaleString()} cr</span>
              </div>
              <div data-testid="election-earned-actions" className="font-mono-tabular text-[#E6EDF5]">
                Campaign work: {completedElectionCampaignActions(activeCampaign.totalActionsTaken)}/{requiredElectionCampaignActions(activeCampaign.tierNumber,state)} actions required for office. An inactive campaign cannot win.
              </div>
              <div className="font-mono-tabular text-[#94A3B8]">
                Scandal: <span className={activeCampaign.scandalExposure >= 25 ? 'text-[#F87171]' : 'text-[#CBD5E1]'}>{activeCampaign.scandalExposure}%</span> · Debates Won: {activeCampaign.debatesWon}
              </div>
            </div>
          </div>

          {canVoteNow && !ageLock && (
            <button
              type="button"
              data-testid="call-election-vote-btn"
              onClick={onCallElectionVote}
              className="w-full min-h-[48px] rounded-lg border border-[#4EBA87] bg-[#133227] px-4 py-2.5 text-sm font-semibold text-[#9BEBC5] hover:bg-[#194234] flex items-center justify-center gap-2 transition-colors"
            >
              <Vote className="w-4 h-4 shrink-0" aria-hidden="true" />
              Proceed to {regime.decisionDayLabel} Tally
            </button>
          )}

          {/* 5 Campaign Maneuver Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {ACTION_ORDER.map((actionId) => {
              const def = catalog.elections?.actions.find((a) => a.id === actionId);
              if (!def) return null;
              const label = getCampaignActionLabel(actionId, regime);
              const cost = getCampaignActionCost(activeCampaign, def);
              const alreadyRanOnce =
                (actionId === 'debate' || actionId === 'fundraise') &&
                activeCampaign.actionsTakenThisYear.includes(actionId);
              const lackAp = state.actionsRemaining < def.apCost;
              const lackFunds = activeCampaign.warChestCredits + state.credits < cost;
              const disabled = Boolean(ageLock) || alreadyRanOnce || lackAp || lackFunds || !state.alive || Boolean(state.prison);

              const Icon =
                actionId === 'rally'
                  ? Megaphone
                  : actionId === 'debate'
                    ? MessageSquare
                    : actionId === 'fundraise'
                      ? Coins
                      : actionId === 'attack_rival'
                        ? Flame
                        : Users;

              const detailText =
                actionId === 'rally'
                  ? `+${def.basePollGain ?? 6}% support`
                  : actionId === 'debate'
                    ? `Win +${def.basePollGain ?? 10}% / Fail ${def.failPollLoss ?? -4}%`
                    : actionId === 'fundraise'
                      ? `+War Chest (${def.scandalRisk}% scandal)`
                      : actionId === 'attack_rival'
                        ? `Rival ${def.rivalDelta ?? -9}% (${def.scandalRisk}% risk)`
                        : `+${def.basePollGain ?? 4}% · +${def.moraleGain ?? 4} Morale`;

              return (
                <button
                  key={actionId}
                  type="button"
                  data-testid={`campaign-action-${actionId}`}
                  disabled={disabled}
                  onClick={() => onCampaignAction(actionId)}
                  className="min-h-[48px] rounded-lg border border-[#243245] bg-[#0D131B] px-3 py-2 text-left hover:border-[#E0A43E]/70 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-sm font-medium text-[#E6EDF5] min-w-0 truncate">
                      <Icon className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                      <span className="truncate">{label}</span>
                    </span>
                    <span className="font-mono-tabular text-xs text-[#E0A43E] shrink-0">
                      {def.apCost} AP{cost > 0 ? ` · ${cost.toLocaleString()} cr` : ''}
                    </span>
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#94A3B8] mt-0.5">
                    {alreadyRanOnce
                      ? 'Completed this year'
                      : lackAp
                        ? 'Need 1 AP'
                        : lackFunds
                          ? `Need ${cost.toLocaleString()} cr`
                          : detailText}
                  </div>
                </button>
              );
            })}

            <button
              type="button"
              data-testid="campaign-withdraw-btn"
              disabled={Boolean(ageLock)}
              onClick={onWithdrawCampaign}
              className="min-h-[48px] rounded-lg border border-[#6E292E]/70 bg-[#1B1014] px-3 py-2 text-left hover:border-[#DC4C4C] transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-sm font-medium text-[#F5A3A3]">
                  <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Withdraw Candidacy
                </span>
                <span className="font-mono-tabular text-xs text-[#C78585]">0 AP</span>
              </div>
              <div className="font-mono-tabular text-[11px] text-[#C78585] mt-0.5">
                Forfeit deposit · -3 Morale
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Six-Tier Ballot Board */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="font-mono-tabular text-xs uppercase tracking-wider text-[#94A3B8]">
            Galactic Offices Ladder (Tiers I–VI)
          </div>
          <div className="font-mono-tabular text-xs text-[#7B8BA0]">
            {overview.highestHeldTierNumber > 0
              ? `Highest Office Won: Tier ${overview.highestHeldTierNumber}`
              : 'Open Entry: Tiers I & II'}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {tiers.map((tierView) => {
            const { tier } = tierView;
            const isExpanded = selectedTierId === tier.id;
            const isBlocked = !tierView.eligible;

            return (
              <div
                key={tier.id}
                data-testid={`election-tier-card-${tier.id}`}
                className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
                  tierView.isTargetCampaign
                    ? 'border-[#E0A43E]/60 bg-[#16171C]'
                    : tierView.isCurrentOffice
                      ? 'border-[#4EBA87]/55 bg-[#0F1E1A]'
                      : tierView.eligible
                        ? 'border-[#243245] bg-[#0D131B]'
                        : 'border-[#1B2432] bg-[#0A0F16]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#E0A43E]">
                      Tier {tier.roman} · {tier.scopeLabel}
                    </div>
                    <h4 className="text-sm font-semibold text-white leading-snug mt-0.5">
                      {tierView.localizedTitle}
                    </h4>
                  </div>
                  {tierView.isCurrentOffice ? (
                    <span className="font-mono-tabular text-xs font-semibold text-[#4EBA87] shrink-0">
                      Incumbent
                    </span>
                  ) : tierView.isTargetCampaign ? (
                    <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E] shrink-0">
                      Running
                    </span>
                  ) : tierView.eligible ? (
                    <CheckCircle2 className="w-4 h-4 text-[#4EBA87] shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <Lock className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                </div>

                <div className="font-mono-tabular text-xs text-[#94A3B8]">
                  {tier.campaignYears}-yr Sprint · {tier.filingDeposit.toLocaleString()} cr Deposit · Age {tier.minAge}+ · {tier.termYears}-yr Term · Heat ≤ {tierView.effectiveMaxHeat} · Est. {tierView.estimatedSalary.toLocaleString()} cr/yr Salary
                </div>

                <p className="text-xs text-[#A5B4C6] leading-relaxed">{tier.summary}</p>

                <div
                  className={`text-xs flex items-start gap-1.5 ${
                    tierView.dualGateMode === 'locked_gate'
                      ? 'text-[#E0A43E]'
                      : 'text-[#8FA0B5]'
                  }`}
                >
                  <Scale className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{tierView.dualGateSummary}</span>
                </div>

                {isBlocked && tierView.lockReason && tierView.lockReason !== tierView.dualGateSummary && (
                  <div className="text-xs text-[#F5A3A3] flex items-start gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{tierView.lockReason}</span>
                  </div>
                )}

                {!activeCampaign && (
                  <button
                    type="button"
                    data-testid={`open-candidacy-${tier.id}`}
                    disabled={isBlocked}
                    onClick={() => handleOpenComposer(tier.id)}
                    className={`w-full min-h-[44px] rounded-lg border px-3 text-sm font-semibold transition-colors flex items-center justify-center gap-2 ${
                      isExpanded
                        ? 'border-[#E0A43E] bg-[#211A0E] text-[#F4D18C]'
                        : isBlocked
                          ? 'border-[#1E2937] bg-[#0E141D] text-[#64748B] cursor-not-allowed'
                          : 'border-[#334155] bg-[#131C28] text-[#E6EDF5] hover:border-[#E0A43E] hover:text-white'
                    }`}
                  >
                    <Gavel className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {isExpanded
                      ? 'Close Platform Filing'
                      : tierView.isCurrentOffice
                        ? 'Run for Re-election'
                        : 'Run for Office'}
                  </button>
                )}

                {/* Inline Platform Composer */}
                {isExpanded && selectedTierView && !activeCampaign && (
                  <div
                    data-testid={`platform-composer-${tier.id}`}
                    className="rounded-lg border border-[#E0A43E]/45 bg-[#0B1018] p-3 space-y-3"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[#F4D18C]">
                        Choose 2 Campaign Planks
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {selectedPlanks.length}/2 selected
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {availablePlanks.map((plank) => {
                        const checked = selectedPlanks.includes(plank.id);
                        const bonus = getPlankBonusDisplay(plank, regime.id);
                        return (
                          <button
                            key={plank.id}
                            type="button"
                            data-testid={`plank-option-${plank.id}`}
                            onClick={() => handleTogglePlank(plank.id)}
                            className={`w-full min-h-[44px] rounded-lg border px-3 py-2 text-left transition-colors ${
                              checked
                                ? 'border-[#4EBA87] bg-[#10221C] text-white'
                                : 'border-[#1E2937] bg-[#0D131B] text-[#CBD5E1] hover:border-[#334155]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold">{plank.name}</span>
                              <span className="font-mono-tabular text-[11px] text-[#4EBA87] shrink-0">
                                {bonus >= 0 ? '+' : ''}
                                {bonus}% fit
                              </span>
                            </div>
                            <div className="text-[11px] text-[#94A3B8] mt-0.5">
                              {plank.summary}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {currentJob && !tierView.isCurrentOffice && (
                      <div className="rounded-md border border-[#E2A138]/35 bg-[#1B150A] px-2.5 py-2 text-[11px] text-[#E9CFA0] leading-snug">
                        Winning automatically resigns you from{' '}
                        <span className="font-semibold text-white">{currentJob.title}</span> and makes{' '}
                        <span className="font-semibold text-[#FDE68A]">{tierView.localizedTitle}</span>{' '}
                        your full-time job ({tierView.estimatedSalary.toLocaleString()} cr/yr).
                      </div>
                    )}

                    <button
                      type="button"
                      data-testid={`declare-candidacy-${tier.id}`}
                      disabled={selectedPlanks.length !== 2}
                      onClick={handleSubmitCandidacy}
                      className="w-full min-h-[46px] rounded-lg border border-[#E0A43E] bg-[#2B200E] px-4 text-sm font-semibold text-[#FDE68A] hover:bg-[#3A2B12] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                    >
                      Declare Candidacy ({tier.filingDeposit.toLocaleString()} cr)
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Past Election Ledger */}
      {electionState.history.length > 0 && (
        <div className="border-t border-[#1E2937] pt-3 space-y-2">
          <div className="flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase tracking-wider text-[#94A3B8]">
            <Landmark className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
            Electoral Record ({electionState.history.length})
          </div>
          <div className="divide-y divide-[#1E2937]">
            {electionState.history.slice(0, 4).map((entry) => (
              <div
                key={entry.id}
                className="py-2 flex flex-wrap items-baseline justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-medium text-[#E6EDF5]">{entry.officeTitle}</span>
                  <span className="text-[#94A3B8]"> vs {entry.rivalName}</span>
                </div>
                <div className="font-mono-tabular shrink-0">
                  <span className={entry.won ? 'text-[#4EBA87] font-semibold' : 'text-[#F87171]'}>
                    {entry.won ? 'WON' : 'LOST'} {entry.playerSharePct}%–{entry.rivalSharePct}%
                  </span>{' '}
                  <span className="text-[#7B8BA0]">· {formatGalacticYear(entry.year)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
