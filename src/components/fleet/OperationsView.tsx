import { useMemo, useState } from 'react';
import { Award, Crosshair, Lock, Navigation, Rocket, Shield, Swords } from 'lucide-react';
import { CollapsibleSection } from '../CollapsibleSection';
import {
  clearResolvedBattle,
  computeFleetTacticalBreakdown,
  executeFleetOperation,
  formatCampaignHonorTheaterLabel,
  formatGalacticYear,
  getAllCampaignVictoryRibbons,
  getTacticalPhaseOptions,
  isFleetFormationUnlocked,
  resolveBattlePrizeDecision,
  resolveTacticalBattlePhase,
  selectFleetFormation,
  setFleetPatrolDirective,
  startTacticalNavalBattle,
} from '../../engine/engine';
import { recordNemesisEncounter } from '../../engine/chronicleSystems';
import type { FleetBattleTheaterId } from '../../engine/types';
import { FleetTacticalBattleModal } from './FleetTacticalBattleModal';
import { commitFleetAction } from './useFleetCommandDeck';
import type { useFleetCommandDeck } from './useFleetCommandDeck';

type Props = Pick<ReturnType<typeof useFleetCommandDeck>,
  | 'state'
  | 'catalog'
  | 'onCommitState'
  | 'subView'
  | 'fleet'
  | 'locked'
  | 'ageLocked'
  | 'noActions'
  | 'fleetCatalog'
  | 'fleetPower'
  | 'agg'
  | 'logistics'
  | 'formations'
  | 'activeFormation'
  | 'formationBonuses'
  | 'complementCount'
  | 'quickSorties'
  | 'theaters'
  | 'patrolDirectives'
  | 'currentPlanetName'
  | 'escorts'
  | 'activeBattle'
  | 'activePatrolId'
  | 'activePatrolDef'
>;

export function OperationsView({ panel }: { panel: Props }) {
  const {
    state,
    catalog,
    onCommitState,
    subView,
    fleet,
    locked,
    ageLocked,
    noActions,
    fleetCatalog,
    fleetPower,
    agg,
    logistics,
    formations,
    activeFormation,
    formationBonuses,
    complementCount,
    quickSorties,
    theaters,
    patrolDirectives,
    currentPlanetName,
    escorts,
    activeBattle,
    activePatrolId,
    activePatrolDef,
  } = panel;
  const [tacticalTheaterId, setTacticalTheaterId] = useState<FleetBattleTheaterId | null>(null);
  const tacticalBreakdown = useMemo(
    () =>
      fleet
        ? computeFleetTacticalBreakdown(
            state,
            activeBattle?.theaterId ?? theaters[0]?.id ?? 'pirate_armada_clash',
            catalog
          )
        : null,
    [state, fleet, activeBattle?.theaterId, theaters, catalog]
  );
  const campaignRibbons = useMemo(() => getAllCampaignVictoryRibbons(state), [state]);
  if (!fleet) return null;

  return (
    <>
              {subView === 'ops' && (
                <div className="space-y-3" data-testid="fleet-view-ops">
                  {/* TASK FORCE COMBAT READINESS & NEMESIS THREAT BREAKDOWN */}
                  {tacticalBreakdown && (
                    <div
                      data-testid="fleet-tactical-readiness-panel"
                      className="rounded-lg border border-white/[0.1] bg-[#0B111A] p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/[0.08] pb-2">
                        <div>
                          <div className="text-xs font-bold text-[#ECEFF4]">
                            Task Force Combat Projection &amp; Modifiers
                          </div>
                          <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                            Allied {tacticalBreakdown.alliedEffectivePower} vs Enemy {tacticalBreakdown.enemyEffectivePower} ·{' '}
                            <span className="text-[#86EFAC] font-semibold">
                              {tacticalBreakdown.oddsPct}% ({tacticalBreakdown.oddsLabel})
                            </span>
                          </div>
                        </div>
                        <div className="font-mono-tabular text-[11px] text-right">
                          <span className="text-[#FCA5A5] font-semibold">
                            {tacticalBreakdown.nemesis.name}
                          </span>{' '}
                          <span className="text-[#FDE68A]">
                            · Tier {tacticalBreakdown.nemesis.grudgeTier}/4 ({tacticalBreakdown.nemesis.tierTitle})
                          </span>
                          {tacticalBreakdown.nemesis.refitMetas.length > 0 && (
                            <div className="text-[10px] text-[#94A3B8]">
                              Refits: {tacticalBreakdown.nemesis.refitMetas.map((r) => r.shortTag).join(' · ')}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
                        {tacticalBreakdown.rows.map((row) => (
                          <div
                            key={row.id}
                            className="flex items-baseline justify-between gap-2 border-b border-white/[0.05] pb-1"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-[#CBD5E1]">{row.label}</span>
                              {row.unlockHint && (
                                <div className="text-[10px] text-[#D98A2B] truncate">{row.unlockHint}</div>
                              )}
                            </div>
                            <span
                              className={`font-mono-tabular shrink-0 ${
                                row.powerContribution >= 0 ? 'text-[#7DD3FC]' : 'text-[#FCA5A5]'
                              }`}
                            >
                              {row.powerContribution >= 0 ? `+${row.powerContribution}` : row.powerContribution} pwr
                            </span>
                          </div>
                        ))}
                      </div>

                      {campaignRibbons.length > 0 && (
                        <div
                          data-testid="fleet-campaign-ribbons-strip"
                          className="pt-1 border-t border-white/[0.08] flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]"
                        >
                          <span className="inline-flex items-center gap-1 font-semibold text-[#D98A2B]">
                            <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Sector Ribbons ({campaignRibbons.length}):</span>
                          </span>
                          <span className="font-mono-tabular text-[#CBD5E1]">
                            {campaignRibbons
                              .slice(0, 4)
                              .map(
                                (r) =>
                                  `${r.title} (${formatCampaignHonorTheaterLabel(r.theater)}, ${formatGalacticYear(r.yearEarned)})`
                              )
                              .join(' · ')}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ACTIVE 3-PHASE TACTICAL BATTLE DECK */}
                  {activeBattle && (
                    <div
                      data-testid="fleet-active-battle-deck"
                      className="rounded-lg border border-[#D98A2B]/60 bg-[#0D131B] p-3.5 space-y-3"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div>
                          <div className="font-mono-tabular text-[11px] text-[#D98A2B]">
                            {activeBattle.phase <= 3
                              ? `TACTICAL BATTLE · PHASE ${activeBattle.phase} OF 3`
                              : `BATTLE RESOLVED · ${(activeBattle.outcome ?? 'victory').toUpperCase()}`}
                          </div>
                          <h4 className="text-base font-bold text-[#ECEFF4]">
                            {activeBattle.theaterTitle} — {activeBattle.sectorName}
                          </h4>
                          <div className="text-xs text-[#96A3B3]">
                            Hostile Flagship: {activeBattle.enemyCallsign} ({activeBattle.enemyHullName}) ·{' '}
                            {activeBattle.enemyCommander}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="font-mono-tabular text-xs text-[#7DD3FC]">
                            Tactical Edge {activeBattle.tacticalEdge >= 0 ? '+' : ''}
                            {activeBattle.tacticalEdge}
                          </div>
                          {activeBattle.phase <= 3 && !locked && !ageLocked && !logistics.mothballed && (
                            <button
                              type="button"
                              data-testid="launch-live-active-battle-btn"
                              onClick={() => setTacticalTheaterId(activeBattle.theaterId)}
                              className="min-h-[44px] px-3.5 rounded-lg bg-[#D98A2B] text-[#090B0E] text-xs font-bold hover:bg-[#E79B3C] inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <Rocket className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Command Live Engagement</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Live Battle Integrity Bars */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-white/[0.08] font-mono-tabular text-xs">
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-[#96A3B3]">Task Force Integrity</span>
                            <span className="text-[#4EBA87] font-semibold">
                              {activeBattle.fleetIntegrity}%
                            </span>
                          </div>
                          <div className="h-2 rounded bg-[#090B0E] overflow-hidden">
                            <div
                              className="h-full bg-[#4EBA87] transition-all duration-150"
                              style={{ width: `${activeBattle.fleetIntegrity}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-[#96A3B3]">Enemy Line Strength</span>
                            <span className="text-[#F07171] font-semibold">
                              {activeBattle.enemyStrength}%
                            </span>
                          </div>
                          <div className="h-2 rounded bg-[#090B0E] overflow-hidden">
                            <div
                              className="h-full bg-[#F07171] transition-all duration-150"
                              style={{ width: `${activeBattle.enemyStrength}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-[#96A3B3]">Ion / Boarding Lock</span>
                            <span className="text-[#7DD3FC] font-semibold">
                              {activeBattle.boardingProgress}%
                            </span>
                          </div>
                          <div className="h-2 rounded bg-[#090B0E] overflow-hidden">
                            <div
                              className="h-full bg-[#6BA8D9] transition-all duration-150"
                              style={{ width: `${activeBattle.boardingProgress}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Tactical Log */}
                      {activeBattle.log.length > 0 && (
                        <div className="space-y-1.5 border-t border-white/[0.08] pt-2.5">
                          {activeBattle.log.map((entry, idx) => (
                            <div key={idx} className="text-xs text-[#CBD5E1] leading-relaxed">
                              <span className="font-mono-tabular text-[#D98A2B] mr-1.5">
                                P{entry.phase} · {entry.maneuverLabel}:
                              </span>
                              <span>{entry.summary}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Phase Decisions OR Prize Resolution */}
                      {activeBattle.phase <= 3 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                          {getTacticalPhaseOptions(
                            activeBattle.phase as 1 | 2 | 3,
                            activeFormation?.name
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              data-testid={`battle-maneuver-${opt.id}`}
                              onClick={() => {
                                const res = resolveTacticalBattlePhase(state, opt.id, fleetPower);
                                const finishedBattle = res.state.fleetCommand?.activeBattle;
                                const nextStateWithNemesis =
                                  res.success && finishedBattle && finishedBattle.phase >= 4
                                    ? recordNemesisEncounter(
                                        res.state,
                                        finishedBattle.enemyCommander,
                                        state.factionId,
                                        finishedBattle.outcome === 'victory'
                                          ? 'fleet_humiliated'
                                          : 'bounty_escaped'
                                      )
                                    : res.state;
                                commitFleetAction(
                                  onCommitState,
                                  { ...res, state: nextStateWithNemesis },
                                  'victory'
                                );
                              }}
                              className="min-h-[48px] text-left rounded-lg border border-white/[0.12] bg-[#0A0F16] hover:border-[#D98A2B] px-3 py-2.5 transition-colors flex flex-col justify-between gap-1"
                            >
                              <div>
                                <div className="text-xs font-bold text-[#ECEFF4]">{opt.label}</div>
                                <div className="font-mono-tabular text-[10px] text-[#D98A2B]">
                                  {opt.tag}
                                </div>
                              </div>
                              <div className="text-[11px] text-[#96A3B3] leading-snug">
                                {opt.detail}
                              </div>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="space-y-2.5 pt-2 border-t border-white/[0.08]">
                          <div className="font-mono-tabular text-xs text-[#ECEFF4]">
                            Outcome: {(activeBattle.outcome ?? 'victory').toUpperCase()} · +
                            {(activeBattle.creditsEarned ?? 0).toLocaleString()} cr ·{' '}
                            {(activeBattle.repEarned ?? 0) >= 0 ? '+' : ''}
                            {activeBattle.repEarned ?? 0} Standing
                          </div>

                          {activeBattle.prizeOffer && !activeBattle.prizeResolved ? (
                            <div
                              data-testid="battle-prize-offer"
                              className="rounded-lg border border-[#4EBA87]/50 bg-[#0C1915] p-3 space-y-2"
                            >
                              <div className="text-xs font-bold text-[#9BEBC5]">
                                Prize Vessel Disabled: {activeBattle.prizeOffer.enemyCallsign} (
                                {activeBattle.prizeOffer.hullName})
                              </div>
                              <div className="font-mono-tabular text-[11px] text-[#CBD5E1]">
                                Escort Power +{activeBattle.prizeOffer.power} · Upkeep -
                                {activeBattle.prizeOffer.annualUpkeep.toLocaleString()} cr/yr ·
                                Salvage Value{' '}
                                {activeBattle.prizeOffer.salvageCredits.toLocaleString()} cr
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  data-testid="prize-capture-btn"
                                  disabled={escorts.length >= fleetCatalog.maxEscorts}
                                  onClick={() =>
                                    commitFleetAction(
                                      onCommitState,
                                      resolveBattlePrizeDecision(state, 'capture'),
                                      'victory'
                                    )
                                  }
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
                                  data-testid="prize-scrap-btn"
                                  onClick={() =>
                                    commitFleetAction(
                                      onCommitState,
                                      resolveBattlePrizeDecision(state, 'scrap'),
                                      'confirm'
                                    )
                                  }
                                  className="min-h-[44px] flex-1 rounded-lg border border-[#D98A2B]/60 bg-[#1A150E] px-3 text-xs font-semibold text-[#F4D18C] hover:border-[#D98A2B] whitespace-nowrap"
                                >
                                  Scrap for Salvage (+
                                  {activeBattle.prizeOffer.salvageCredits.toLocaleString()} cr)
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              data-testid="battle-close-report-btn"
                              onClick={() =>
                                commitFleetAction(onCommitState, clearResolvedBattle(state), 'confirm')
                              }
                              className="min-h-[44px] w-full sm:w-auto rounded-lg border border-white/[0.14] bg-[#141C26] px-4 text-xs font-semibold text-[#ECEFF4] hover:border-[#D98A2B] whitespace-nowrap"
                            >
                              Archive Battle Report
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* MAJOR TACTICAL NAVAL BATTLES & PLANETARY SIEGES */}
                  <CollapsibleSection
                    sectionKey="path_fleet_major_battles"
                    defaultOpen
                    compact
                    testId="fleet-major-battles-section"
                    title="Major Tactical Battles & Sieges"
                    subtitle="3-phase interactive naval command with enemy ship capture opportunities (1/yr)"
                    meta={
                      fleet.lastMajorBattleYear === state.currentYear
                        ? 'Fought This Year'
                        : 'Ready'
                    }
                    metaAccentClass={
                      fleet.lastMajorBattleYear === state.currentYear
                        ? 'text-[#94A3B8]'
                        : 'text-[#D98A2B]'
                    }
                    icon={<Crosshair className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
                    borderClass="border-white/[0.1]"
                    bgClass="bg-[#0D131B]"
                  >
                    <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {theaters.map((theater) => {
                        const usedThisYear = fleet.lastMajorBattleYear === state.currentYear;
                        const ongoing = Boolean(activeBattle && activeBattle.phase < 4);
                        const lowReady = fleet.readiness < 40;
                        const disabled =
                          locked ||
                          ageLocked ||
                          logistics.mothballed ||
                          noActions ||
                          usedThisYear ||
                          ongoing ||
                          lowReady;
                        return (
                          <div
                            key={theater.id}
                            className="rounded-lg border border-white/[0.08] bg-[#0A0F16] p-3 flex flex-col justify-between gap-2.5"
                          >
                            <div className="space-y-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <div className="text-sm font-semibold text-[#ECEFF4]">
                                  {theater.title}
                                </div>
                                <span className="font-mono-tabular text-[11px] text-[#7DD3FC] shrink-0">
                                  Diff {theater.difficulty}
                                </span>
                              </div>
                              <p className="text-xs text-[#8FA0B5] leading-snug">
                                {theater.subtitle}
                              </p>
                              <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
                                +{theater.creditReward.toLocaleString()} cr · +{theater.repReward}{' '}
                                Standing · Capture Eligible
                              </div>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-2">
                              <button
                                type="button"
                                disabled={disabled}
                                data-testid={`launch-tactical-${theater.id}`}
                                onClick={() => setTacticalTheaterId(theater.id)}
                                className={`min-h-[44px] flex-1 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                                  disabled
                                    ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                                    : 'bg-[#D98A2B] text-[#090B0E] hover:bg-[#E59C40]'
                                }`}
                              >
                                <Rocket className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>
                                  {ageLocked
                                    ? 'Requires Age 18+'
                                    : logistics.mothballed
                                      ? 'Mothballed in Drydock'
                                      : ongoing
                                        ? 'Battle in Progress'
                                        : usedThisYear
                                          ? 'Battle Logged'
                                          : lowReady
                                            ? 'Needs Repairs (<40%)'
                                            : noActions
                                              ? '0 AP Left'
                                              : 'Launch Tactical Command'}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={disabled}
                                data-testid={`start-battle-${theater.id}`}
                                onClick={() =>
                                  commitFleetAction(
                                    onCommitState,
                                    startTacticalNavalBattle(state, theater.id, catalog),
                                    'confirm'
                                  )
                                }
                                className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                                  disabled
                                    ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                                    : 'border border-white/[0.14] bg-[#121923] text-[#CBD5E1] hover:border-[#D98A2B] hover:text-white'
                                }`}
                              >
                                Phase Deck
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CollapsibleSection>

                  {/* QUICK SORTIES (FAST 1-TAP) */}
                  <CollapsibleSection
                    sectionKey="path_fleet_quick_sorties"
                    defaultOpen
                    compact
                    testId="fleet-quick-sorties-section"
                    title="Quick Sector Sorties"
                    subtitle="Fast one-tap annual fleet dispatches with combat telemetry & officer XP (1/yr)"
                    meta={`${fleet.missionsCompleted} Sorties`}
                    metaAccentClass="text-[#7DD3FC]"
                    icon={<Swords className="w-4 h-4 text-[#6BA8D9]" aria-hidden="true" />}
                    borderClass="border-white/[0.1]"
                    bgClass="bg-[#0D131B]"
                  >
                    <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {quickSorties.map((op) => {
                        const usedThisYear = fleet.lastMissionYear === state.currentYear;
                        const lowReady = fleet.readiness < 35;
                        const disabled =
                          locked ||
                          ageLocked ||
                          logistics.mothballed ||
                          noActions ||
                          usedThisYear ||
                          lowReady;
                        const scaledReward = Math.round(
                          op.reward * formationBonuses.fleetRewardMultiplier
                        );
                        return (
                          <div
                            key={op.id}
                            className="rounded-lg border border-white/[0.08] bg-[#0A0F16] p-3 flex flex-col justify-between gap-2.5"
                          >
                            <div className="space-y-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <div className="text-sm font-semibold text-[#ECEFF4]">
                                  {op.title}
                                </div>
                                <span className="font-mono-tabular text-[11px] text-[#96A3B3] shrink-0">
                                  Diff {op.difficulty}
                                </span>
                              </div>
                              <p className="text-xs text-[#8FA0B5] leading-snug">{op.detail}</p>
                              <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
                                +{scaledReward.toLocaleString()} cr · +{op.rep} Rep · +{op.xpReward}{' '}
                                Staff XP
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={disabled}
                              data-testid={`launch-sortie-${op.id}`}
                              onClick={() =>
                                commitFleetAction(
                                  onCommitState,
                                  executeFleetOperation(state, op.id),
                                  'victory'
                                )
                              }
                              className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                                disabled
                                  ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                                  : 'bg-[#4EA8DE] text-[#090B0E] hover:bg-[#7DD3FC]'
                              }`}
                            >
                              {ageLocked
                                ? 'Requires Age 18+'
                                : logistics.mothballed
                                  ? 'Mothballed in Drydock'
                                  : usedThisYear
                                    ? 'Sortie Logged'
                                    : lowReady
                                      ? 'Needs Repairs'
                                      : 'Launch Sortie'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </CollapsibleSection>

                  {/* SYNCED TACTICAL FLEET FORMATION SELECTOR */}
                  <CollapsibleSection
                    sectionKey="path_fleet_formation_selector"
                    defaultOpen={false}
                    compact
                    testId="path-fleet-formation-section"
                    title="Tactical Fleet Formation"
                    subtitle="Synced with Ship Quarters — Task Force escorts unlock advanced naval doctrines"
                    meta={`${activeFormation?.name ?? 'Default'} · ${complementCount} Units`}
                    metaAccentClass="text-[#D98A2B]"
                    icon={<Navigation className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
                    borderClass="border-white/[0.1]"
                    bgClass="bg-[#0D131B]"
                  >
                    <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {formations.map((f) => {
                        const unlock = isFleetFormationUnlocked(state, f);
                        const isSelected = activeFormation?.id === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            disabled={!unlock.unlocked || locked || ageLocked}
                            data-testid={`path-select-formation-${f.id}`}
                            onClick={() =>
                              commitFleetAction(
                                onCommitState,
                                selectFleetFormation(state, f.id, catalog),
                                'confirm'
                              )
                            }
                            className={`min-h-[48px] text-left rounded-lg border px-3 py-2.5 transition-colors space-y-1 ${
                              isSelected
                                ? 'border-[#D98A2B] bg-[#1A150E]'
                                : unlock.unlocked
                                  ? 'border-white/[0.1] bg-[#0A0F16] hover:border-[#D98A2B]/60'
                                  : 'border-white/[0.06] bg-[#0A0F16]/60 opacity-60 cursor-not-allowed'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#ECEFF4]">{f.name}</span>
                              <span className="font-mono-tabular text-[10px] text-[#D98A2B] shrink-0">
                                {isSelected
                                  ? 'Active'
                                  : unlock.unlocked
                                    ? f.doctrineTag
                                    : `${f.minFleetUnits}+ Units`}
                              </span>
                            </div>
                            <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                              {f.effectSummary}
                            </div>
                            {!unlock.unlocked && unlock.reason && (
                              <div className="text-[10px] text-[#96A3B3] inline-flex items-center gap-1">
                                <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>{unlock.reason}</span>
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </CollapsibleSection>

                  {/* PASSIVE ANNUAL SECTOR PATROL DIRECTIVE */}
                  <CollapsibleSection
                    sectionKey="path_fleet_patrol_directive"
                    defaultOpen={false}
                    compact
                    testId="fleet-patrol-section"
                    title="Standing Sector Patrol"
                    subtitle="Passive annual assignment generating credits, standing, or drydock recovery on Age Up"
                    meta={activePatrolDef.name}
                    metaAccentClass="text-[#4EBA87]"
                    icon={<Shield className="w-4 h-4 text-[#4EBA87]" aria-hidden="true" />}
                    borderClass="border-white/[0.1]"
                    bgClass="bg-[#0D131B]"
                  >
                    <div className="p-3.5 space-y-2.5">
                      <div className="font-mono-tabular text-xs text-[#96A3B3]">
                        Assigned Sector: <span className="text-[#ECEFF4]">{fleet.patrol?.sectorName ?? currentPlanetName}</span>{' '}
                        · Projected Patrol Yield:{' '}
                        <span className="text-[#4EBA87]">
                          +{agg.annualPatrolIncome.toLocaleString()} cr/yr
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {patrolDirectives.map((dir) => {
                          const selected = activePatrolId === dir.id;
                          const projected = Math.round(
                            (dir.baseAnnualIncome + escorts.length * dir.perEscortIncome) *
                              agg.patrolIncomeMultiplier
                          );
                          return (
                            <button
                              key={dir.id}
                              type="button"
                              disabled={locked || ageLocked}
                              data-testid={`set-patrol-${dir.id}`}
                              onClick={() =>
                                commitFleetAction(
                                  onCommitState,
                                  setFleetPatrolDirective(state, dir.id, currentPlanetName),
                                  'confirm'
                                )
                              }
                              className={`min-h-[48px] text-left rounded-lg border px-3 py-2.5 transition-colors space-y-1 ${
                                selected
                                  ? 'border-[#4EBA87] bg-[#0C1915]'
                                  : 'border-white/[0.1] bg-[#0A0F16] hover:border-[#4EBA87]/60'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[#ECEFF4]">{dir.name}</span>
                                <span className="font-mono-tabular text-[11px] text-[#4EBA87] shrink-0">
                                  {selected ? 'Active' : `+${projected.toLocaleString()} cr/yr`}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#8FA0B5] leading-snug">
                                {dir.summary}
                              </p>
                              <div className="font-mono-tabular text-[10px] text-[#96A3B3]">
                                Standing {dir.annualRepDelta >= 0 ? `+${dir.annualRepDelta}` : dir.annualRepDelta}/yr ·
                                Readiness {dir.annualReadinessDelta >= 0 ? `+${dir.annualReadinessDelta}` : dir.annualReadinessDelta}%/yr
                                {dir.annualHeatDelta !== 0
                                  ? ` · Heat ${dir.annualHeatDelta > 0 ? `+${dir.annualHeatDelta}` : dir.annualHeatDelta}`
                                  : ''}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </CollapsibleSection>
                </div>
              )}
              {tacticalTheaterId && (
                <FleetTacticalBattleModal
                  state={state}
                  catalog={catalog}
                  theaterId={tacticalTheaterId}
                  onCommitState={onCommitState}
                  onClose={() => setTacticalTheaterId(null)}
                />
              )}
    </>
  );
}
