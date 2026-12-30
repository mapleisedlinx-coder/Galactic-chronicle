import { StarshipBlueprintSvg } from './StarshipBlueprintSvg';
import { FleetReadiness } from './FleetReadiness';
import React from 'react';
import { Anchor, Check, Edit3, Rocket, Swords, Users, Wrench } from 'lucide-react';
import { CollapsibleSection } from './CollapsibleSection';
import {
  checkFactionRequisitionEligibility,
  commissionFleetCommand,
  renameFleetCallsign,
  repairFleetDrydock,
} from '../engine/engine';
import { restoreFleetCombatReadiness, toggleFleetMothball } from '../engine/chronicleSystems';
import { ConceptToken } from './HolocronConceptPopover';
import { commitFleetAction, useFleetCommandDeck } from './fleet/useFleetCommandDeck';
import type { FleetCommandDeckProps } from './fleet/useFleetCommandDeck';
import { OperationsView } from './fleet/OperationsView';
import { ArmadaView } from './fleet/ArmadaView';
import { OfficersView } from './fleet/OfficersView';
import { DrydockView } from './fleet/DrydockView';

export type { FleetDeckCommitFn } from './fleet/useFleetCommandDeck';

export const FleetCommandDeck: React.FC<FleetCommandDeckProps> = React.memo(
  (props) => {
  const panel = useFleetCommandDeck(props);
  const {
    state,
    onCommitState,
    defaultOpen,
    subView,
    setSubView,
    callsignInput,
    setCallsignInput,
    renaming,
    setRenaming,
    renameDraft,
    setRenameDraft,
    fleet,
    locked,
    ageLocked,
    fleetCatalog,
    fleetPower,
    repairQuote,
    logistics,
    activeFormation,
    escorts,
    officers,
    effectiveMaxWingmen,
    battleStats,
    netAnnualFleetFlow,
    flagshipCommissionHulls,
  } = panel;

  return (
      <CollapsibleSection
        sectionKey="path_fleet_command"
        defaultOpen={defaultOpen}
        testId="career-fleet-command-section"
        title="Naval Fleet Command"
        subtitle="Build a multi-ship task force, appoint bridge officers, refit subsystems, and command tactical naval battles"
        meta={
          fleet
            ? `${fleet.callsign} · Power ${fleetPower} · ${1 + escorts.length} Hull${1 + escorts.length === 1 ? '' : 's'}`
            : 'No Commission'
        }
        metaAccentClass={fleet ? 'text-[#7DD3FC]' : 'text-[#94A3B8]'}
        icon={<Rocket className="w-5 h-5 text-[#6BA8D9]" aria-hidden="true" />}
        borderClass="border-white/[0.11]"
        bgClass="bg-[#11151B]"
      >
        <div className="p-4 space-y-4">
          <FleetReadiness state={state}/>
          {!fleet ? (
            /* ZERO-STATE COMMISSIONING BAY */
            <div className="space-y-3.5" data-testid="fleet-commission-bay">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <label htmlFor="fleet-callsign-input" className="sr-only">
                  Squadron or Flagship Callsign
                </label>
                <input
                  id="fleet-callsign-input"
                  type="text"
                  maxLength={28}
                  value={callsignInput}
                  onChange={(e) => setCallsignInput(e.target.value)}
                  placeholder="Optional Flagship Callsign (e.g. Rogue Squadron, Resolute)"
                  className="min-h-[44px] flex-1 rounded-lg border border-white/[0.12] bg-[#0A0F16] px-3 text-sm text-[#ECEFF4] placeholder-[#64748B] focus:border-[#D98A2B] focus:outline-none"
                />
              </div>
              <p className="text-xs text-[#96A3B3] leading-relaxed">
                Commission your first era-authentic flagship or squadron (Age 18+) using credits or a discounted Faction Requisition. Once commissioned, expand into a 7-ship Task Force, hire named bridge officers, and capture enemy ships in tactical naval battles.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {flagshipCommissionHulls.map((hull) => {
                  const reqCheck = checkFactionRequisitionEligibility(state, hull);
                  const canBuy = !locked && !ageLocked && state.credits >= hull.cost;
                  const canReq =
                    !locked && !ageLocked && reqCheck.eligible && state.credits >= reqCheck.cost;
                  return (
                    <div
                      key={hull.id}
                      data-testid={`commission-hull-${hull.id}`}
                      className="rounded-lg border border-white/[0.1] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <StarshipBlueprintSvg shipName={hull.name} shipId={hull.id} shipClass={hull.shipClass} compact />
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-sm font-semibold text-[#ECEFF4]">{hull.name}</div>
                          <span className="font-mono-tabular text-xs text-[#7DD3FC] shrink-0">
                            Power {hull.basePower}
                          </span>
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                          {hull.roleTag} · Max {hull.maxWingmen} Pilots · -
                          {hull.annualUpkeep.toLocaleString()} cr/yr
                        </div>
                        <p className="text-xs text-[#8FA0B5] leading-snug">{hull.flavor}</p>
                        {!reqCheck.eligible && (
                          <div className="text-[11px] text-[#7B8BA0] pt-0.5">
                            Requisition: {reqCheck.reason}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={!canBuy}
                          data-testid={`commission-buy-${hull.id}`}
                          onClick={() =>
                            commitFleetAction(
                              onCommitState,
                              commissionFleetCommand(state, hull.id, callsignInput, 'purchased'),
                              'victory'
                            )
                          }
                          className={`min-h-[44px] flex-1 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                            !canBuy
                              ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                              : 'bg-[#D98A2B] text-[#090B0E] hover:bg-[#E59C40]'
                          }`}
                        >
                          {ageLocked
                            ? 'Age 18+'
                            : `Buy (${hull.cost.toLocaleString()} cr)`}
                        </button>
                        <button
                          type="button"
                          disabled={!canReq}
                          data-testid={`commission-req-${hull.id}`}
                          onClick={() =>
                            commitFleetAction(
                              onCommitState,
                              commissionFleetCommand(state, hull.id, callsignInput, 'requisitioned'),
                              'victory'
                            )
                          }
                          className={`min-h-[44px] flex-1 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                            !canReq
                              ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                              : 'border border-[#6BA8D9]/60 bg-[#0F2233] text-[#7DD3FC] hover:bg-[#16314A]'
                          }`}
                        >
                          Requisition ({reqCheck.cost.toLocaleString()} cr)
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* ACTIVE ARMADA COMMAND DECK */
            <div className="space-y-4" data-testid="fleet-active-command-deck">
              {ageLocked && (
                <div
                  data-testid="fleet-family-trust-banner"
                  className="rounded-lg border border-[#38BDF8]/40 bg-[#0F2030] px-3.5 py-2.5 text-xs text-[#93D5FF]"
                >
                  Held in Orbital Family Trust until Age 18 · <strong>0 cr/yr Upkeep</strong> while
                  in trust. Escort expansion, officer hiring, drydock refits, and naval battles
                  unlock at Age 18.
                </div>
              )}

              {/* Instant Fleet Readiness & Drydock Repair Alert */}
              {!ageLocked && repairQuote.totalCost > 0 && (
                <div
                  data-testid="fleet-repair-alert-strip"
                  className="rounded-lg border border-[#D98A2B]/45 bg-[#1B150D] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-mono-tabular text-[11px] font-bold text-[#F4D18C] inline-flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5 text-[#D98A2B] shrink-0" aria-hidden="true" />
                      <span>
                        Fleet Hull Damage · Readiness {fleet.readiness}%
                        {repairQuote.damagedEscorts > 0
                          ? ` · ${repairQuote.damagedEscorts} Damaged Escort${repairQuote.damagedEscorts === 1 ? '' : 's'}`
                          : ''}
                      </span>
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#C5A467]">
                      {state.credits >= repairQuote.totalCost
                        ? `Full drydock overhaul: ${repairQuote.totalCost.toLocaleString()} cr${repairQuote.discountPct > 0 ? ` (${repairQuote.discountPct}% officer discount)` : ''}`
                        : `Overhaul costs ${repairQuote.totalCost.toLocaleString()} cr · Need +${(repairQuote.totalCost - state.credits).toLocaleString()} cr more`}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="fleet-quick-repair-btn"
                    disabled={locked || state.credits < repairQuote.totalCost}
                    onClick={() =>
                      commitFleetAction(onCommitState, repairFleetDrydock(state), 'confirm')
                    }
                    className="min-h-[40px] px-3 rounded-lg bg-[#D98A2B] text-[#090B0E] text-xs font-bold hover:bg-[#E59B3E] disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    Repair All ({repairQuote.totalCost.toLocaleString()} cr)
                  </button>
                </div>
              )}

              {/* Operational Logistics, Combat Readiness & Peacetime Mothballing (Starsector Loop) */}
              {!ageLocked && (
                <div
                  data-testid="fleet-logistics-mothball-card"
                  className={`rounded-lg border px-3.5 py-3 space-y-2.5 ${
                    logistics.mothballed
                      ? 'border-sky-400/45 bg-sky-950/25'
                      : 'border-white/[0.1] bg-[#0D141F]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <ConceptToken
                          termId="combat_readiness"
                          label={`Combat Readiness ${logistics.combatReadiness}%`}
                          className="font-bold"
                        />
                        <span className="text-slate-500">·</span>
                        <span
                          className={`font-mono-tabular text-[11px] font-semibold ${
                            logistics.mothballed
                              ? 'text-sky-300'
                              : logistics.combatReadiness >= 75
                                ? 'text-emerald-300'
                                : 'text-amber-300'
                          }`}
                        >
                          {logistics.readinessLabel}
                        </span>
                      </div>
                      <div className="font-mono-tabular text-[11px] text-slate-400">
                        Annual Upkeep:{' '}
                        <span className="text-slate-100 font-semibold">
                          {logistics.effectiveAnnualUpkeep.toLocaleString()} cr/yr
                        </span>
                        {logistics.mothballed && (
                          <span className="text-emerald-300 ml-1.5">
                            (-85% saved from {logistics.baseAnnualUpkeep.toLocaleString()} cr/yr)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!logistics.mothballed && logistics.combatReadiness < 100 && (
                        <button
                          type="button"
                          data-testid="fleet-refit-cr-btn"
                          disabled={locked || ageLocked || state.credits < logistics.refitToFullCost}
                          onClick={() =>
                            commitFleetAction(
                              onCommitState,
                              restoreFleetCombatReadiness(state),
                              'confirm'
                            )
                          }
                          className="min-h-[44px] px-3 rounded-lg border border-amber-400/50 bg-amber-950/35 text-amber-200 text-xs font-semibold hover:border-amber-300 disabled:opacity-45 active:scale-[0.97]"
                        >
                          Refit CR ({logistics.refitToFullCost.toLocaleString()} cr)
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid="fleet-mothball-toggle-btn"
                        disabled={
                          locked ||
                          ageLocked ||
                          (logistics.mothballed && state.credits < logistics.mobilizationCost)
                        }
                        onClick={() =>
                          commitFleetAction(onCommitState, toggleFleetMothball(state), 'confirm')
                        }
                        className={`min-h-[44px] px-3 rounded-lg text-xs font-bold transition-colors active:scale-[0.97] disabled:opacity-45 whitespace-nowrap ${
                          logistics.mothballed
                            ? 'bg-sky-400 text-slate-950 hover:bg-sky-300'
                            : 'border border-sky-400/50 bg-sky-950/40 text-sky-200 hover:border-sky-300'
                        }`}
                      >
                        {logistics.mothballed
                          ? `Mobilize Fleet (${logistics.mobilizationCost.toLocaleString()} cr)`
                          : 'Mothball in Drydock (-85%)'}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span>
                      Park capital hulls in{' '}
                      <ConceptToken termId="mothball_drydock" label="Orbital Drydock" /> during
                      peacetime Relief Years while flying your personal starship.
                    </span>
                  </div>
                </div>
              )}

              {/* Top Armada Summary Strip */}
              <div className="rounded-lg border border-white/[0.1] bg-[#0D131B] p-3.5 space-y-3">
                <StarshipBlueprintSvg shipName={fleet.hullName} shipId={fleet.hullId} shipClass={fleet.category} compact />
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {renaming ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          maxLength={28}
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          placeholder="Flagship Callsign"
                          className="min-h-[40px] flex-1 rounded-md border border-[#D98A2B]/60 bg-[#090B0E] px-2.5 text-sm text-[#ECEFF4] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const res = renameFleetCallsign(state, renameDraft);
                            commitFleetAction(onCommitState, res, 'confirm');
                            if (res.success) setRenaming(false);
                          }}
                          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md bg-[#D98A2B] text-[#090B0E] font-semibold px-2.5 text-xs"
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-[#ECEFF4] truncate">
                          {fleet.callsign}
                        </h3>
                        <button
                          type="button"
                          aria-label="Rename Flagship"
                          onClick={() => {
                            setRenameDraft(fleet.callsign);
                            setRenaming(true);
                          }}
                          className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded text-[#96A3B3] hover:text-[#ECEFF4]"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                    <div className="text-xs text-[#96A3B3] mt-0.5">
                      {fleet.hullName} ·{' '}
                      {fleet.category === 'capital_flagship'
                        ? 'Capital Flagship'
                        : 'Starfighter Wing'}
                      {fleet.inheritedFromGeneration
                        ? ` · Gen ${fleet.inheritedFromGeneration} Heirloom`
                        : ''}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      data-testid="fleet-combat-power-readout"
                      className="font-mono-tabular text-sm font-bold text-[#7DD3FC]"
                    >
                      Power {fleetPower}
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                      {activeFormation ? activeFormation.name : 'No Doctrine'}
                    </div>
                  </div>
                </div>

                {/* 4-Column Tabular Telemetry Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/[0.08] font-mono-tabular text-xs">
                  <div>
                    <div className="text-[10px] text-[#7B8BA0]">Task Force</div>
                    <div className="text-[#ECEFF4] font-semibold mt-0.5">
                      {1 + escorts.length}/{1 + fleetCatalog.maxEscorts} Hulls ·{' '}
                      {fleet.wingmenCount}/{effectiveMaxWingmen} Pilots
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#7B8BA0]">Readiness & Refit</div>
                    <div className="font-semibold mt-0.5">
                      <span
                        className={
                          fleet.readiness >= 60
                            ? 'text-[#4EBA87]'
                            : fleet.readiness >= 35
                              ? 'text-[#E0A43E]'
                              : 'text-[#F07171]'
                        }
                      >
                        {fleet.readiness}%
                      </span>
                      <span className="text-[#96A3B3]"> · Mk {fleet.upgradeLevel}/III</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#7B8BA0]">Annual Net Flow</div>
                    <div
                      className={`font-semibold mt-0.5 ${
                        ageLocked
                          ? 'text-[#4EBA87]'
                          : netAnnualFleetFlow >= 0
                            ? 'text-[#4EBA87]'
                            : 'text-[#D68989]'
                      }`}
                    >
                      {ageLocked
                        ? '0 cr/yr (In Trust)'
                        : `${netAnnualFleetFlow >= 0 ? '+' : ''}${netAnnualFleetFlow.toLocaleString()} cr/yr`}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#7B8BA0]">Combat Record</div>
                    <div className="text-[#ECEFF4] font-semibold mt-0.5">
                      {battleStats.sortiesWon + battleStats.majorBattlesWon} Won ·{' '}
                      {battleStats.shipsCaptured} Prizes
                    </div>
                  </div>
                </div>
              </div>

              {/* 4-Button Segmented Sub-View Switcher */}
              <div
                role="tablist"
                aria-label="Fleet Command Sections"
                className="grid grid-cols-4 gap-1 p-1 rounded-lg border border-white/[0.08] bg-[#0A0F16]"
              >
                {(
                  [
                    { id: 'ops', label: 'Ops', icon: Swords },
                    { id: 'armada', label: `Armada (${1 + escorts.length})`, icon: Anchor },
                    { id: 'officers', label: `Staff (${officers.length})`, icon: Users },
                    { id: 'drydock', label: 'Drydock', icon: Wrench },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = subView === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`fleet-subtab-${tab.id}`}
                      onClick={() => setSubView(tab.id)}
                      className={`min-h-[44px] rounded-md px-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#D98A2B] text-[#090B0E]'
                          : 'text-[#96A3B3] hover:text-[#ECEFF4] hover:bg-white/[0.04]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* ============================================================
                  SUB-VIEW 1: OPS (3-PHASE BATTLES, SORTIES, FORMATIONS, PATROL)
                 ============================================================ */}
              <OperationsView panel={panel} />

              {/* ============================================================
                  SUB-VIEW 2: ARMADA (TASK FORCE ESCORTS + SHIPYARD / REQUISITION)
                 ============================================================ */}
              <ArmadaView panel={panel} />

              {/* ============================================================
                  SUB-VIEW 3: OFFICERS & SQUADRON ACES
                 ============================================================ */}
              <OfficersView panel={panel} />

              {/* ============================================================
                  SUB-VIEW 4: DRYDOCK (REPAIRS, WINGMEN, REFIT, MODULAR LOADOUTS)
                 ============================================================ */}
              <DrydockView panel={panel} />
            </div>
          )}
        </div>
      </CollapsibleSection>
    );
  }
);
