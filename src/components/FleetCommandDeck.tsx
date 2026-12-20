import { FleetReadiness } from './FleetReadiness';
import { isOutOfActions } from '../engine/actionPoints';
import React, { useMemo, useState } from 'react';
import {
  Anchor,
  Check,
  Crosshair,
  Crown,
  Edit3,
  Lock,
  Navigation,
  RefreshCw,
  Rocket,
  Shield,
  Swords,
  Users,
  Wrench,
} from 'lucide-react';
import { CollapsibleSection } from './CollapsibleSection';
import type { DatapadToneKind } from '../engine/sound';
import {
  OFFICER_RANK_LABELS,
  acquireTaskForceShip,
  checkFactionRequisitionEligibility,
  clearResolvedBattle,
  commissionFleetCommand,
  computeFleetAggregateModifiers,
  computeFleetCombatPower,
  computeFleetComplementCount,
  computeFleetRepairCost,
  dismissFleetOfficer,
  executeFleetOperation,
  getActiveFleetFormation,
  getActiveFleetFormationBonuses,
  getAvailableOfficerCandidates,
  getEffectiveMaxWingmen,
  getFleetCatalogData,
  getFleetFormations,
  getFleetHullCatalogForEra,
  getFleetLoadouts,
  getFleetPatrolDirectives,
  getFleetQuickSorties,
  getFleetTacticalTheaters,
  getTacticalPhaseOptions,
  installFleetLoadout,
  isFleetFormationUnlocked,
  normalizeFleetLoadouts,
  promoteEscortToFlagship,
  recruitFleetOfficer,
  recruitSquadronWingman,
  refreshOfficerRecruitPool,
  renameFleetCallsign,
  repairFleetDrydock,
  repairSingleEscortHull,
  resolveBattlePrizeDecision,
  resolveTacticalBattlePhase,
  scrapTaskForceEscort,
  selectFleetFormation,
  setFleetPatrolDirective,
  startTacticalNavalBattle,
  upgradeFleetHull,
} from '../engine/engine';
import type {
  CharacterState,
  FleetLoadoutSlot,
  FleetOfficerRole,
  GameCatalog,
} from '../engine/types';
import {
  getFleetLogisticsReport,
  recordNemesisEncounter,
  restoreFleetCombatReadiness,
  toggleFleetMothball,
} from '../engine/chronicleSystems';
import { ConceptToken } from './HolocronConceptPopover';

type FleetDeckSubView = 'ops' | 'armada' | 'officers' | 'drydock';

export type FleetDeckCommitFn = (
  next: CharacterState,
  message: string,
  tone?: DatapadToneKind
) => void;

interface FleetCommandDeckProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState?: FleetDeckCommitFn;
  defaultOpen?: boolean;
}

function commitFleetAction(
  onCommitState: FleetDeckCommitFn | undefined,
  res: { state: CharacterState; success: boolean; message: string },
  successTone: DatapadToneKind = 'confirm'
) {
  if (!onCommitState) return;
  onCommitState(res.state, res.message, res.success ? successTone : 'alert');
}

const LOADOUT_SLOT_LABELS: Record<FleetLoadoutSlot, string> = {
  weapons: 'Weapons Battery',
  defenses: 'Deflector & Hull',
  flightDeck: 'Flight Deck & Drive',
};

const OFFICER_ROLES_ORDER: { role: FleetOfficerRole; label: string }[] = [
  { role: 'tactician', label: 'Executive Tactician' },
  { role: 'wing_commander', label: 'Wing Commander' },
  { role: 'chief_engineer', label: 'Chief Engineer' },
  { role: 'boarding_captain', label: 'Boarding & Gunnery' },
];

export const FleetCommandDeck: React.FC<FleetCommandDeckProps> = React.memo(
  ({ state, catalog, onCommitState, defaultOpen = true }) => {
    const [subView, setSubView] = useState<FleetDeckSubView>('ops');
    const [callsignInput, setCallsignInput] = useState('');
    const [escortNameInput, setEscortNameInput] = useState('');
    const [renaming, setRenaming] = useState(false);
    const [renameDraft, setRenameDraft] = useState('');
    const [hullFilter, setHullFilter] = useState<'all' | 'escorts' | 'capitals'>('all');

    const fleet = state.fleetCommand;
    const locked = !state.alive || Boolean(state.prison);
    const ageLocked = state.age < 18;
    const noActions = isOutOfActions(state);

    const fleetCatalog = useMemo(() => getFleetCatalogData(), []);
    const eraHulls = useMemo(() => getFleetHullCatalogForEra(state.eraId), [state.eraId]);
    const fleetPower = useMemo(() => computeFleetCombatPower(state), [state]);
    const agg = useMemo(() => computeFleetAggregateModifiers(state), [state]);
    const repairQuote = useMemo(() => computeFleetRepairCost(state), [state]);
    const logistics = useMemo(() => getFleetLogisticsReport(state), [state]);
    const formations = useMemo(() => getFleetFormations(catalog), [catalog]);
    const activeFormation = useMemo(() => getActiveFleetFormation(state, catalog), [state, catalog]);
    const formationBonuses = useMemo(
      () => getActiveFleetFormationBonuses(state, catalog),
      [state, catalog]
    );
    const complementCount = useMemo(() => computeFleetComplementCount(state), [state]);
    const quickSorties = useMemo(() => getFleetQuickSorties(), []);
    const theaters = useMemo(() => getFleetTacticalTheaters(), []);
    const patrolDirectives = useMemo(() => getFleetPatrolDirectives(), []);
    const allLoadouts = useMemo(() => getFleetLoadouts(), []);
    const officerCandidates = useMemo(() => getAvailableOfficerCandidates(state), [state]);

    const currentPlanetName = useMemo(() => {
      return (
        catalog.planets?.find((p) => p.id === state.currentPlanetId)?.name ??
        state.homeworld ??
        'Local Sector'
      );
    }, [catalog.planets, state.currentPlanetId, state.homeworld]);

    const escorts = fleet?.escortShips ?? [];
    const officers = fleet?.officers ?? [];
    const loadouts = fleet ? normalizeFleetLoadouts(fleet) : null;
    const effectiveMaxWingmen = fleet ? getEffectiveMaxWingmen(fleet) : 0;
    const activeBattle = fleet?.activeBattle ?? null;
    const battleStats = fleet?.battleStats ?? {
      sortiesWon: fleet?.missionsCompleted ?? 0,
      majorBattlesWon: 0,
      shipsCaptured: 0,
    };

    const netAnnualFleetFlow = agg.annualPatrolIncome - agg.netAnnualFleetUpkeep;

    const filteredShipyardHulls = useMemo(() => {
      if (hullFilter === 'escorts') {
        return eraHulls.filter((h) => h.category === 'starfighter_squadron' || h.shipClass === 'corvette' || h.shipClass === 'frigate');
      }
      if (hullFilter === 'capitals') {
        return eraHulls.filter((h) => h.category === 'capital_flagship');
      }
      return eraHulls;
    }, [eraHulls, hullFilter]);

    const flagshipCommissionHulls = useMemo(
      () => eraHulls.filter((h) => h.canBeFlagship),
      [eraHulls]
    );

    const activePatrolId = fleet?.patrol?.directiveId ?? 'standby_reserve';
    const activePatrolDef =
      patrolDirectives.find((p) => p.id === activePatrolId) ?? patrolDirectives[0];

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
              {subView === 'ops' && (
                <div className="space-y-3" data-testid="fleet-view-ops">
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
                        <div className="font-mono-tabular text-xs text-[#7DD3FC]">
                          Tactical Edge {activeBattle.tacticalEdge >= 0 ? '+' : ''}
                          {activeBattle.tacticalEdge}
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
                              className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                                disabled
                                  ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                                  : 'bg-[#D98A2B] text-[#090B0E] hover:bg-[#E59C40]'
                              }`}
                            >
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
                                        : 'Start Battle'}
                            </button>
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

              {/* ============================================================
                  SUB-VIEW 2: ARMADA (TASK FORCE ESCORTS + SHIPYARD / REQUISITION)
                 ============================================================ */}
              {subView === 'armada' && (
                <div className="space-y-3" data-testid="fleet-view-armada">
                  {/* Active Task Force Escorts */}
                  <div className="rounded-lg border border-white/[0.1] bg-[#0D131B] p-3.5 space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-[#ECEFF4]">
                          Task Force Escort Roster ({escorts.length}/{fleetCatalog.maxEscorts})
                        </h4>
                        <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                          Escort Power +{agg.escortPowerTotal} · Escort Upkeep -
                          {agg.totalEscortUpkeep.toLocaleString()} cr/yr
                        </div>
                      </div>
                    </div>

                    {escorts.length === 0 ? (
                      <p className="text-xs text-[#8FA0B5] py-2">
                        No escort vessels assigned yet. Purchase or requisition era hulls below, or capture enemy ships during Tactical Naval Battles.
                      </p>
                    ) : (
                      <div className="divide-y divide-white/[0.08]">
                        {escorts.map((ship) => {
                          const hullDef = eraHulls.find((h) => h.id === ship.hullId);
                          const canPromote = Boolean(hullDef?.canBeFlagship);
                          return (
                            <div
                              key={ship.id}
                              data-testid={`escort-row-${ship.id}`}
                              className="py-2.5 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-[#ECEFF4] truncate">
                                  {ship.name}
                                </div>
                                <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                                  {ship.hullName} · Power +{ship.power} · Integrity{' '}
                                  <span
                                    className={
                                      ship.integrity >= 70
                                        ? 'text-[#4EBA87]'
                                        : ship.integrity >= 40
                                          ? 'text-[#E0A43E]'
                                          : 'text-[#F07171]'
                                    }
                                  >
                                    {ship.integrity}%
                                  </span>{' '}
                                  · -{ship.annualUpkeep.toLocaleString()} cr/yr ·{' '}
                                  {ship.acquiredVia === 'captured'
                                    ? 'Captured Prize'
                                    : ship.acquiredVia === 'requisitioned'
                                      ? 'Requisitioned'
                                      : 'Purchased'}
                                </div>
                              </div>
                              <div className="flex flex-wrap gap-1.5 shrink-0">
                                {ship.integrity < 100 && (
                                  <button
                                    type="button"
                                    disabled={locked || ageLocked}
                                    onClick={() =>
                                      commitFleetAction(
                                        onCommitState,
                                        repairSingleEscortHull(state, ship.id),
                                        'confirm'
                                      )
                                    }
                                    className="min-h-[40px] rounded-md border border-[#4EBA87]/50 bg-[#0C1915] px-2.5 text-xs font-semibold text-[#9BEBC5] whitespace-nowrap disabled:opacity-45"
                                  >
                                    Repair
                                  </button>
                                )}
                                {canPromote && (
                                  <button
                                    type="button"
                                    disabled={locked || ageLocked}
                                    onClick={() =>
                                      commitFleetAction(
                                        onCommitState,
                                        promoteEscortToFlagship(state, ship.id),
                                        'victory'
                                      )
                                    }
                                    className="min-h-[40px] rounded-md border border-[#6BA8D9]/50 bg-[#0F2233] px-2.5 text-xs font-semibold text-[#7DD3FC] whitespace-nowrap inline-flex items-center gap-1 disabled:opacity-45"
                                  >
                                    <Crown className="w-3 h-3" aria-hidden="true" />
                                    <span>Set Flagship</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={locked || ageLocked}
                                  onClick={() =>
                                    commitFleetAction(
                                      onCommitState,
                                      scrapTaskForceEscort(state, ship.id),
                                      'confirm'
                                    )
                                  }
                                  className="min-h-[40px] rounded-md border border-[#F07171]/40 bg-[#1F1215] px-2.5 text-xs font-semibold text-[#F5A3A3] whitespace-nowrap"
                                >
                                  Scrap
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Era Shipyard & Faction Requisition Bay */}
                  <CollapsibleSection
                    sectionKey="path_fleet_shipyard_bay"
                    defaultOpen
                    compact
                    testId="fleet-shipyard-bay"
                    title="Era Shipyard & Requisition Bay"
                    subtitle="Expand your Task Force by purchasing hulls or submitting faction requisitions"
                    meta={`${eraHulls.length} Era Hulls`}
                    metaAccentClass="text-[#D98A2B]"
                    icon={<Anchor className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
                    borderClass="border-white/[0.1]"
                    bgClass="bg-[#0D131B]"
                  >
                    <div className="p-3.5 space-y-3">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          maxLength={24}
                          value={escortNameInput}
                          onChange={(e) => setEscortNameInput(e.target.value)}
                          placeholder="Optional Escort Vessel Name (e.g. Tantive V)"
                          className="min-h-[44px] flex-1 rounded-lg border border-white/[0.1] bg-[#0A0F16] px-3 text-xs text-[#ECEFF4] placeholder-[#64748B] focus:border-[#D98A2B] focus:outline-none"
                        />
                        <div className="flex gap-1 p-1 rounded-lg border border-white/[0.08] bg-[#0A0F16]">
                          {(
                            [
                              { id: 'all', label: 'All' },
                              { id: 'escorts', label: 'Escorts' },
                              { id: 'capitals', label: 'Capitals' },
                            ] as const
                          ).map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setHullFilter(f.id)}
                              className={`min-h-[36px] rounded px-3 text-xs font-semibold whitespace-nowrap ${
                                hullFilter === f.id
                                  ? 'bg-[#D98A2B] text-[#090B0E]'
                                  : 'text-[#96A3B3] hover:text-[#ECEFF4]'
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {filteredShipyardHulls.map((hull) => {
                          const full = escorts.length >= fleetCatalog.maxEscorts;
                          const reqCheck = checkFactionRequisitionEligibility(state, hull);
                          const canBuy = !locked && !ageLocked && !full && state.credits >= hull.cost;
                          const canReq =
                            !locked &&
                            !ageLocked &&
                            !full &&
                            reqCheck.eligible &&
                            state.credits >= reqCheck.cost;
                          return (
                            <div
                              key={hull.id}
                              className="rounded-lg border border-white/[0.08] bg-[#0A0F16] p-3 flex flex-col justify-between gap-2.5"
                            >
                              <div className="space-y-1">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="text-sm font-semibold text-[#ECEFF4]">
                                    {hull.name}
                                  </div>
                                  <span className="font-mono-tabular text-xs text-[#7DD3FC] shrink-0">
                                    +{hull.escortPower} Pwr
                                  </span>
                                </div>
                                <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                                  {hull.roleTag} · -
                                  {Math.round(hull.annualUpkeep * 0.75).toLocaleString()} cr/yr
                                </div>
                                <p className="text-xs text-[#8FA0B5] leading-snug">{hull.flavor}</p>
                                {!reqCheck.eligible && (
                                  <div className="text-[10px] text-[#7B8BA0]">
                                    Requisition: {reqCheck.reason}
                                  </div>
                                )}
                              </div>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={!canBuy}
                                  data-testid={`buy-escort-${hull.id}`}
                                  onClick={() => {
                                    const res = acquireTaskForceShip(
                                      state,
                                      hull.id,
                                      'purchased',
                                      escortNameInput
                                    );
                                    commitFleetAction(onCommitState, res, 'victory');
                                    if (res.success) setEscortNameInput('');
                                  }}
                                  className={`min-h-[44px] flex-1 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap ${
                                    !canBuy
                                      ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                                      : 'bg-[#D98A2B] text-[#090B0E] hover:bg-[#E59C40]'
                                  }`}
                                >
                                  {full ? 'Armada Full' : `Buy (${hull.cost.toLocaleString()})`}
                                </button>
                                <button
                                  type="button"
                                  disabled={!canReq}
                                  data-testid={`req-escort-${hull.id}`}
                                  onClick={() => {
                                    const res = acquireTaskForceShip(
                                      state,
                                      hull.id,
                                      'requisitioned',
                                      escortNameInput
                                    );
                                    commitFleetAction(onCommitState, res, 'victory');
                                    if (res.success) setEscortNameInput('');
                                  }}
                                  className={`min-h-[44px] flex-1 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap ${
                                    !canReq
                                      ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                                      : 'border border-[#6BA8D9]/60 bg-[#0F2233] text-[#7DD3FC] hover:bg-[#16314A]'
                                  }`}
                                >
                                  Req ({reqCheck.cost.toLocaleString()})
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </CollapsibleSection>
                </div>
              )}

              {/* ============================================================
                  SUB-VIEW 3: OFFICERS & SQUADRON ACES
                 ============================================================ */}
              {subView === 'officers' && (
                <div className="space-y-3" data-testid="fleet-view-officers">
                  <div className="rounded-lg border border-white/[0.1] bg-[#0D131B] p-3.5 space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-[#ECEFF4]">
                          Bridge Officers & Squadron Aces ({officers.length}/{fleetCatalog.maxOfficers})
                        </h4>
                        <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                          Staff Power +{agg.officerPowerTotal} · Edge +{agg.tacticalEdgeBonus} ·
                          Salaries -{agg.totalOfficerSalaries.toLocaleString()} cr/yr
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {OFFICER_ROLES_ORDER.map((slot) => {
                        const assigned = officers.find((o) => o.role === slot.role);
                        return (
                          <div
                            key={slot.role}
                            className="rounded-lg border border-white/[0.08] bg-[#0A0F16] p-3 flex flex-col justify-between gap-2"
                          >
                            <div>
                              <div className="font-mono-tabular text-[10px] text-[#D98A2B]">
                                {slot.label}
                              </div>
                              {assigned ? (
                                <>
                                  <div className="text-sm font-bold text-[#ECEFF4] mt-0.5">
                                    {OFFICER_RANK_LABELS[assigned.rank]} {assigned.name}
                                  </div>
                                  <div className="text-xs text-[#96A3B3]">
                                    {assigned.species} · {assigned.traitName}
                                  </div>
                                  <div className="font-mono-tabular text-[11px] text-[#7DD3FC] mt-1">
                                    XP {assigned.xp} · {assigned.battlesFought} Actions · -
                                    {assigned.annualSalary.toLocaleString()} cr/yr
                                  </div>
                                </>
                              ) : (
                                <div className="text-xs text-[#64748B] mt-1">
                                  Billet Vacant — Recruit from Academy Dossiers below.
                                </div>
                              )}
                            </div>
                            {assigned && (
                              <button
                                type="button"
                                disabled={locked || ageLocked}
                                onClick={() =>
                                  commitFleetAction(
                                    onCommitState,
                                    dismissFleetOfficer(state, assigned.id),
                                    'confirm'
                                  )
                                }
                                className="min-h-[40px] w-full rounded-md border border-white/[0.1] bg-[#141C26] text-xs font-semibold text-[#CBD5E1] hover:border-[#F07171] disabled:opacity-45"
                              >
                                Relieve Officer
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Candidate Pool */}
                  <CollapsibleSection
                    sectionKey="path_fleet_officer_pool"
                    defaultOpen
                    compact
                    testId="fleet-officer-pool-section"
                    title="Officer Academy Recruitment Pool"
                    subtitle="Officers gain veteran ranks through sorties and battles, scaling all passive bonuses"
                    meta={`${officerCandidates.length} Dossiers`}
                    metaAccentClass="text-[#7DD3FC]"
                    icon={<Users className="w-4 h-4 text-[#6BA8D9]" aria-hidden="true" />}
                    borderClass="border-white/[0.1]"
                    bgClass="bg-[#0D131B]"
                  >
                    <div className="p-3.5 space-y-3">
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={
                            locked ||
                            ageLocked ||
                            fleet.lastOfficerRefreshYear === state.currentYear ||
                            state.credits < 800
                          }
                          onClick={() =>
                            commitFleetAction(
                              onCommitState,
                              refreshOfficerRecruitPool(state),
                              'confirm'
                            )
                          }
                          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#0A0F16] px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[#D98A2B] disabled:opacity-45 whitespace-nowrap"
                        >
                          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {fleet.lastOfficerRefreshYear === state.currentYear
                              ? 'Refreshed This Year'
                              : 'Refresh Pool (800 cr)'}
                          </span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {officerCandidates.map((cand) => {
                          const roleTaken = officers.some((o) => o.role === cand.role);
                          const canHire =
                            !locked &&
                            !ageLocked &&
                            !roleTaken &&
                            officers.length < fleetCatalog.maxOfficers &&
                            state.credits >= cand.hireCost;
                          return (
                            <div
                              key={cand.id}
                              className="rounded-lg border border-white/[0.08] bg-[#0A0F16] p-3 flex flex-col justify-between gap-2.5"
                            >
                              <div className="space-y-1">
                                <div className="flex items-baseline justify-between gap-2">
                                  <div className="text-sm font-semibold text-[#ECEFF4]">
                                    {cand.name}
                                  </div>
                                  <span className="font-mono-tabular text-[10px] text-[#D98A2B] shrink-0">
                                    {cand.roleLabel}
                                  </span>
                                </div>
                                <div className="text-xs text-[#96A3B3]">
                                  {cand.species} · {cand.traitName}
                                </div>
                                <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                                  +{cand.combatPowerBonus} Power · +{cand.tacticalEdgeBonus} Edge
                                  {cand.repairDiscountPct > 0
                                    ? ` · -${cand.repairDiscountPct}% Repairs`
                                    : ''}
                                  {cand.captureChanceBonus > 0
                                    ? ` · +${cand.captureChanceBonus}% Capture`
                                    : ''}
                                  {cand.upkeepDiscountPct > 0
                                    ? ` · -${cand.upkeepDiscountPct}% Upkeep`
                                    : ''}
                                </div>
                                <div className="font-mono-tabular text-[10px] text-[#8FA0B5]">
                                  Salary -{cand.annualSalary.toLocaleString()} cr/yr
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={!canHire}
                                data-testid={`hire-officer-${cand.role}`}
                                onClick={() =>
                                  commitFleetAction(
                                    onCommitState,
                                    recruitFleetOfficer(state, cand.id),
                                    'victory'
                                  )
                                }
                                className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                                  !canHire
                                    ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                                    : 'bg-[#D98A2B] text-[#090B0E] hover:bg-[#E59C40]'
                                }`}
                              >
                                {roleTaken
                                  ? 'Billet Filled'
                                  : `Hire Officer (${cand.hireCost.toLocaleString()} cr)`}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </CollapsibleSection>
                </div>
              )}

              {/* ============================================================
                  SUB-VIEW 4: DRYDOCK (REPAIRS, WINGMEN, REFIT, MODULAR LOADOUTS)
                 ============================================================ */}
              {subView === 'drydock' && (
                <div className="space-y-3" data-testid="fleet-view-drydock">
                  {/* Repairs, Wingmen & Hull Refit */}
                  <div className="rounded-lg border border-white/[0.1] bg-[#0D131B] p-3.5 space-y-3">
                    <div>
                      <h4 className="text-sm font-bold text-[#ECEFF4]">
                        Orbital Drydock & Squadron Replenishment
                      </h4>
                      <div className="font-mono-tabular text-[11px] text-[#96A3B3] mt-0.5">
                        Readiness {fleet.readiness}% · Damaged Escorts {repairQuote.damagedEscorts}{' '}
                        {repairQuote.discountPct > 0
                          ? `· Engineer/Hangar Discount -${repairQuote.discountPct}%`
                          : ''}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        data-testid="drydock-repair-all-btn"
                        disabled={
                          locked ||
                          ageLocked ||
                          repairQuote.totalCost <= 0 ||
                          state.credits < repairQuote.totalCost
                        }
                        onClick={() =>
                          commitFleetAction(onCommitState, repairFleetDrydock(state), 'confirm')
                        }
                        className={`min-h-[44px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                          locked ||
                          ageLocked ||
                          repairQuote.totalCost <= 0 ||
                          state.credits < repairQuote.totalCost
                            ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                            : 'bg-[#4EBA87] text-[#090B0E] hover:bg-[#66CC9B]'
                        }`}
                      >
                        {repairQuote.totalCost <= 0
                          ? 'Fleet at 100%'
                          : `Repair Fleet (${repairQuote.totalCost.toLocaleString()} cr)`}
                      </button>

                      <button
                        type="button"
                        data-testid="drydock-recruit-wingman-btn"
                        disabled={
                          locked ||
                          ageLocked ||
                          fleet.wingmenCount >= effectiveMaxWingmen ||
                          state.credits < 2400
                        }
                        onClick={() =>
                          commitFleetAction(onCommitState, recruitSquadronWingman(state), 'confirm')
                        }
                        className={`min-h-[44px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                          locked ||
                          ageLocked ||
                          fleet.wingmenCount >= effectiveMaxWingmen ||
                          state.credits < 2400
                            ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                            : 'border border-[#6BA8D9]/60 bg-[#0F2233] text-[#7DD3FC] hover:bg-[#16314A]'
                        }`}
                      >
                        {fleet.wingmenCount >= effectiveMaxWingmen
                          ? `Full Pilots (${fleet.wingmenCount}/${effectiveMaxWingmen})`
                          : 'Recruit Wingman (2,400 cr)'}
                      </button>

                      <button
                        type="button"
                        data-testid="drydock-upgrade-hull-btn"
                        disabled={
                          locked ||
                          ageLocked ||
                          fleet.upgradeLevel >= 3 ||
                          state.credits < (fleet.upgradeLevel === 1 ? 12000 : 26000)
                        }
                        onClick={() =>
                          commitFleetAction(onCommitState, upgradeFleetHull(state), 'victory')
                        }
                        className={`min-h-[44px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                          locked ||
                          ageLocked ||
                          fleet.upgradeLevel >= 3 ||
                          state.credits < (fleet.upgradeLevel === 1 ? 12000 : 26000)
                            ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                            : 'bg-[#D98A2B] text-[#090B0E] hover:bg-[#E59C40]'
                        }`}
                      >
                        {fleet.upgradeLevel >= 3
                          ? 'Hull Maxed (Mk III)'
                          : `Refit Mk ${fleet.upgradeLevel + 1} (${(
                              fleet.upgradeLevel === 1 ? 12000 : 26000
                            ).toLocaleString()} cr)`}
                      </button>
                    </div>
                  </div>

                  {/* 3 Modular Loadout Slots */}
                  <CollapsibleSection
                    sectionKey="path_fleet_modular_loadouts"
                    defaultOpen
                    compact
                    testId="fleet-loadouts-section"
                    title="Modular Capital & Squadron Subsystems"
                    subtitle="Buy once and swap freely across Weapons, Deflector & Flight Deck bays"
                    meta={`+${agg.loadoutPowerTotal} Power`}
                    metaAccentClass="text-[#7DD3FC]"
                    icon={<Wrench className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
                    borderClass="border-white/[0.1]"
                    bgClass="bg-[#0D131B]"
                  >
                    <div className="p-3.5 space-y-4">
                      {(['weapons', 'defenses', 'flightDeck'] as FleetLoadoutSlot[]).map((slot) => {
                        const slotItems = allLoadouts.filter((l) => l.slot === slot);
                        const equippedId = loadouts?.[slot] ?? null;
                        return (
                          <div key={slot} className="space-y-2">
                            <div className="font-mono-tabular text-xs font-semibold text-[#D98A2B]">
                              {LOADOUT_SLOT_LABELS[slot]}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              {slotItems.map((item) => {
                                const isEquipped = equippedId === item.id;
                                const isOwned = loadouts?.ownedIds.includes(item.id) ?? false;
                                const cost = isOwned ? 0 : item.cost;
                                const canInstall =
                                  !locked && !ageLocked && !isEquipped && state.credits >= cost;
                                return (
                                  <div
                                    key={item.id}
                                    className={`rounded-lg border p-3 flex flex-col justify-between gap-2 ${
                                      isEquipped
                                        ? 'border-[#D98A2B] bg-[#1A150E]'
                                        : 'border-white/[0.08] bg-[#0A0F16]'
                                    }`}
                                  >
                                    <div className="space-y-1">
                                      <div className="text-xs font-bold text-[#ECEFF4]">
                                        {item.name}
                                      </div>
                                      <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                                        {item.summary}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      disabled={!canInstall}
                                      data-testid={`install-loadout-${item.id}`}
                                      onClick={() =>
                                        commitFleetAction(
                                          onCommitState,
                                          installFleetLoadout(state, item.id),
                                          'confirm'
                                        )
                                      }
                                      className={`min-h-[40px] w-full rounded-md px-2.5 text-xs font-semibold whitespace-nowrap ${
                                        isEquipped
                                          ? 'border border-[#D98A2B]/60 bg-[#261E13] text-[#F4D18C] cursor-default'
                                          : !canInstall
                                            ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                                            : isOwned
                                              ? 'border border-[#6BA8D9]/60 bg-[#0F2233] text-[#7DD3FC]'
                                              : 'bg-[#D98A2B] text-[#090B0E] hover:bg-[#E59C40]'
                                      }`}
                                    >
                                      {isEquipped
                                        ? 'Equipped'
                                        : isOwned
                                          ? 'Equip'
                                          : `Install (${cost.toLocaleString()} cr)`}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CollapsibleSection>
                </div>
              )}
            </div>
          )}
        </div>
      </CollapsibleSection>
    );
  }
);
