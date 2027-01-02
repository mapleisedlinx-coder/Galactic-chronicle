import {governingAppointment,governingContestedSiteIds} from '../engine/governance/historicalAuthority';
import {publicDirective,getDirectivePublicExpenseSignature} from '../engine/governance/directives';
import {getMythicSovereignActions} from '../engine/engine';
import {useGameState} from '../context/GameStateContext';
import { AGE_GATES } from '../engine/ageAndRoleGates';
import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Crown,
  Lock,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { CollapsibleSection } from './CollapsibleSection';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import type { ExpansionCommitFn } from './ExpansionPanels';
import type {
  CharacterState,
  CommandPolicyId,
  ConflictInstigationVectorId,
  FactionData,
  GalacticDirectiveExecutionOptions,
  GalacticDirectiveId,
  GameCatalog,
  JobData,
  MythicSovereignActionId,
  SubordinateDelegationTask,
  SubordinateDirectOrderId,
} from '../engine/types';
import {
  COMMAND_POLICY_CATALOG,
  CONFLICT_INSTIGATION_CATALOG,
  DOCTRINE_PILLAR_LABELS,
  MIN_POLICY_AND_CONFLICT_TIER,
  MIN_SUBORDINATE_COMMAND_TIER,
  SUBORDINATE_TASK_META,
  assignSubordinateTask,
  ensureCommandHierarchyState,
  getApexJobLadderForCharacter,
  getAvailableDecreeDoctrines,
  getAvailableDivergenceScenarios,
  getDoctrineCabinetSummary,
  getEffectiveCommandTier,
  getEffectivePlanetController,
  getFactionById,
  getSovereigntySummaryForCharacter,
  getTierAuthorityProfile,
  instigateGalacticConflict,
  issueSubordinateOrder,
  recruitSubordinate,
  repealGalacticDecree,
  toggleCommandPolicy,
} from '../engine/engine';

interface CareerSovereigntySectionProps {
  state: CharacterState;
  catalog: GameCatalog;
  currentJob: JobData | undefined;
  currentFaction: FactionData | undefined;
  dutyDisabled: boolean;
  sovereigntySummary: ReturnType<typeof getSovereigntySummaryForCharacter>;
  tierAuthority: ReturnType<typeof getTierAuthorityProfile>;
  apexJobLadder: ReturnType<typeof getApexJobLadderForCharacter>;
  divergenceScenarios: ReturnType<typeof getAvailableDivergenceScenarios>;
  selectedScenarioId: string;
  onSelectScenarioId: (scenarioId: string) => void;
  activeScenarioId: string;
  activeScenario: ReturnType<typeof getAvailableDivergenceScenarios>[number] | undefined;
  onOpenSupremacy: () => void;
  onExecuteDirective: (
    directiveId: GalacticDirectiveId,
    options?: GalacticDirectiveExecutionOptions
  ) => void;
  onCommitExpansionState?: ExpansionCommitFn;
  onMythicAction: (actionId: MythicSovereignActionId,signature?:string) => void;
  /** When embedded inside SovereignCommandRoom, omits outer collapsible wrapper and duplicate sovereignty banner */
  embedded?: boolean;
}

export const CareerSovereigntySection: React.FC<CareerSovereigntySectionProps> = ({
  state,
  catalog,
  currentJob,
  currentFaction,
  dutyDisabled,
  sovereigntySummary,
  tierAuthority,
  apexJobLadder,
  divergenceScenarios,
  activeScenarioId,
  activeScenario,
  onSelectScenarioId,
  onOpenSupremacy,
  onExecuteDirective,
  onCommitExpansionState,
  onMythicAction,
  embedded = false,
}) => {
  const {latestStateRef}=useGameState();
  const governing=governingAppointment(state,catalog);
  const [openSovereignty, toggleSovereignty] = useCollapsiblePreference('path_career_sovereignty', true);
  const [openCommandHierarchy, toggleCommandHierarchy] = useCollapsiblePreference(
    'path_career_command_hierarchy',
    false
  );
  const [sovereigntyFilter, setSovereigntyFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [selectedAnnexPlanetId, setSelectedAnnexPlanetId] = useState<string>('');
  const [selectedDoctrineId, setSelectedDoctrineId] = useState<string>('');
  const [replaceDecreeId, setReplaceDecreeId] = useState<string>('');
  const [selectedConflictPlanetId, setSelectedConflictPlanetId] = useState<string>('');

  const decreeDoctrines = useMemo(
    () => getAvailableDecreeDoctrines(state, catalog),
    [state, catalog]
  );
  const doctrineCabinet = useMemo(
    () => getDoctrineCabinetSummary(state, catalog),
    [state, catalog]
  );
  const annexablePlanets = useMemo(
    () =>
      (catalog.planets??[]).filter(p=>governingContestedSiteIds(state,catalog).includes(p.id)),
    [catalog, state]
  );

  const commandHierarchy = useMemo(() => ensureCommandHierarchyState(state), [state]);
  const commandProfile = useMemo(
    () => getEffectiveCommandTier(state, catalog),
    [state, catalog]
  );
  const effectiveCommandTier = commandProfile.activeTier;
  const maxSubordinates = commandProfile.maxSubordinates;
  const maxCommandPolicies = commandProfile.maxPolicies;

  const activeConflictPlanetId =
    selectedConflictPlanetId && (catalog.planets ?? []).some((p) => p.id === selectedConflictPlanetId)
      ? selectedConflictPlanetId
      : annexablePlanets[0]?.id ?? state.currentPlanetId ?? catalog.planets[0]?.id ?? 'coruscant';

  const activeAnnexPlanetId =
    selectedAnnexPlanetId && annexablePlanets.some((p) => p.id === selectedAnnexPlanetId)
      ? selectedAnnexPlanetId
      : annexablePlanets[0]?.id??'';

  const activeDoctrineId =
    selectedDoctrineId && decreeDoctrines.some((d) => d.id === selectedDoctrineId)
      ? selectedDoctrineId
      : (decreeDoctrines.find((d) => d.unlocked) ?? decreeDoctrines[0])?.id ?? '';

  const activeDoctrine =
    decreeDoctrines.find((d) => d.id === activeDoctrineId) ?? decreeDoctrines[0];

  const activeReplaceDecreeId = doctrineCabinet.isFull
    ? replaceDecreeId && doctrineCabinet.activeDoctrines.some((d) => d.id === replaceDecreeId)
      ? replaceDecreeId
      : doctrineCabinet.activeDoctrines[0]?.id ?? ''
    : '';

  const filteredSovereigntyActions = useMemo(() => {
    if (sovereigntyFilter === 'unlocked') {
      return sovereigntySummary.tierActions.filter((a) => a.unlocked);
    }
    if (sovereigntyFilter === 'locked') {
      return sovereigntySummary.tierActions.filter((a) => !a.unlocked);
    }
    return sovereigntySummary.tierActions;
  }, [sovereigntySummary.tierActions, sovereigntyFilter]);

  const handleRepealDecree = (decreeId: string) => {
    if (!onCommitExpansionState) return;
    const res = repealGalacticDecree(state, decreeId, catalog);
    onCommitExpansionState(res.state, res.message, 'alert');
  };

  const handleRecruitSubordinate = () => {
    if (!onCommitExpansionState) return;
    const res = recruitSubordinate(state, catalog);
    onCommitExpansionState(res.state, res.message, res.success ? 'victory' : 'alert');
  };

  const handleAssignSubordinateTask = (
    subordinateId: string,
    task: SubordinateDelegationTask
  ) => {
    if (!onCommitExpansionState) return;
    const res = assignSubordinateTask(state, subordinateId, task);
    onCommitExpansionState(res.state, res.message, res.success ? 'victory' : 'alert');
  };

  const handleIssueSubordinateOrder = (
    subordinateId: string,
    orderId: SubordinateDirectOrderId
  ) => {
    if (!onCommitExpansionState) return;
    const res = issueSubordinateOrder(state, subordinateId, orderId, catalog);
    onCommitExpansionState(res.state, res.message, res.success ? 'victory' : 'alert');
  };

  const handleToggleCommandPolicy = (policyId: CommandPolicyId) => {
    if (!onCommitExpansionState) return;
    const res = toggleCommandPolicy(state, policyId, catalog);
    onCommitExpansionState(res.state, res.message, res.success ? 'victory' : 'alert');
  };

  const handleInstigateConflict = (vectorId: ConflictInstigationVectorId) => {
    if (!onCommitExpansionState) return;
    const res = instigateGalacticConflict(state, vectorId, activeConflictPlanetId, catalog);
    onCommitExpansionState(res.state, res.message, res.success ? 'hazard' : 'alert');
  };

  const body = (
    <div className="space-y-4" data-testid="sovereignty-visual-summary">
      {embedded ? (
        <div className="rounded-xl border border-[#243245] bg-[#0D131D] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#CBD5E1]">
            <span>
              Staff <strong className="text-[#E0A43E]">{commandHierarchy.subordinates.length}/{maxSubordinates}</strong>
            </span>
            <span className="text-[#475569]" aria-hidden="true">·</span>
            <span>
              Doctrines <strong className="text-[#7DD3FC]">{doctrineCabinet.occupiedSlots}/{doctrineCabinet.maxSlots}</strong>
            </span>
            <span className="text-[#475569]" aria-hidden="true">·</span>
            <span>
              Policies <strong className="text-[#4EBA87]">{commandHierarchy.activePolicyIds.length}/{maxCommandPolicies}</strong>
            </span>
            <span className="text-[#475569]" aria-hidden="true">·</span>
            <span>
              Directives <strong className="text-white">{sovereigntySummary.unlockedCount}/{sovereigntySummary.totalDirectives}</strong>
            </span>
          </div>
          <span className="text-[11px] text-[#94A3B8]">
            Scrutiny {doctrineCabinet.scrutinyScore}/100 ({doctrineCabinet.scrutinyLabel})
          </span>
        </div>
      ) : (
        /* Leadership Overview Banner & 4 Command Telemetry Cards */
        <div className="rounded-xl border border-[#2C3A4E] bg-gradient-to-br from-[#141D29] via-[#111722] to-[#0D121A] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono-tabular text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#E0A43E]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  Command &amp; Cabinet · Tier {sovereigntySummary.rankTierRoman} ({sovereigntySummary.rankTier}/20)
                </span>
                <span className="text-[#475569]">·</span>
                <span className="text-[#94A3B8]">{sovereigntySummary.trackTitle}</span>
              </div>
              <h4
                data-testid="leadership-level-title"
                className="mt-2 font-display text-lg font-bold tracking-wide text-white"
              >
                {sovereigntySummary.jobTitle} — Command Council
              </h4>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                Commission high-echelon Governors, Grand Admirals, and Shadow Vigos, enact 5-slot Constitutional Doctrines, and issue tier-scaled strategic directives.
              </p>
            </div>

            <button
              type="button"
              data-testid="leadership-open-supremacy-btn"
              onClick={onOpenSupremacy}
              className="min-h-[44px] rounded-lg border border-[#38BDF8]/55 bg-[#0E2438] px-3.5 py-2 text-xs font-bold text-[#BAE6FD] hover:bg-[#143552] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Crown className="h-3.5 w-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
              <span>Open Supremacy (Echelon {sovereigntySummary.sovereigntyRoman})</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3.5 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="rounded-lg border border-[#222D3D] bg-[#0D1219]/90 p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[#8C9BAE]">Subordinate Council</div>
              <div className="mt-0.5 font-mono-tabular text-base font-bold text-[#E0A43E]">
                {commandHierarchy.subordinates.length}/{maxSubordinates} Seats
              </div>
              <div className="text-[10px] text-[#64748B]">
                {effectiveCommandTier >= 18
                  ? 'Full 6-Seat Inner Circle'
                  : effectiveCommandTier >= 14
                    ? '5 Seats · T18+ adds 6th'
                    : 'T14 unlocks 5th · T18 adds 6th'}
              </div>
            </div>
            <div className="rounded-lg border border-[#222D3D] bg-[#0D1219]/90 p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[#8C9BAE]">Doctrine Chamber</div>
              <div className="mt-0.5 font-mono-tabular text-base font-bold text-[#7DD3FC]">
                {doctrineCabinet.occupiedSlots}/{doctrineCabinet.maxSlots} Slots
              </div>
              <div className="text-[10px] text-[#64748B]">
                Scrutiny {doctrineCabinet.scrutinyScore}/100 ({doctrineCabinet.scrutinyLabel})
              </div>
            </div>
            <div className="rounded-lg border border-[#222D3D] bg-[#0D1219]/90 p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[#8C9BAE]">Policy Charters</div>
              <div className="mt-0.5 font-mono-tabular text-base font-bold text-[#4EBA87]">
                {commandHierarchy.activePolicyIds.length}/{maxCommandPolicies} Enacted
              </div>
              <div className="text-[10px] text-[#64748B]">
                {commandHierarchy.conflictsInstigated} Proxy Wars · T18+ unlocks 6
              </div>
            </div>
            <div className="rounded-lg border border-[#222D3D] bg-[#0D1219]/90 p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[#8C9BAE]">Directives Ready</div>
              <div className="mt-0.5 font-mono-tabular text-base font-bold text-white">
                {sovereigntySummary.unlockedCount}/{sovereigntySummary.totalDirectives}
              </div>
              <div className="text-[10px] text-[#64748B]">
                Authority Tier {sovereigntySummary.effectiveAuthorityTier}/20
              </div>
            </div>
          </div>

          {apexJobLadder.length > 0 && (
            <div
              data-testid="leadership-apex-preview-strip"
              className="mt-3 pt-3 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="min-w-0 font-mono-tabular text-[11px] text-[#CBD5E1] space-y-0.5">
                <div className="text-[#F4D18C] font-semibold">
                  Tier XVI–XX Supremacy Track · {currentFaction?.name ?? state.factionId}
                </div>
                <div className="text-[#94A3B8] truncate">
                  {apexJobLadder.map((s) => `${s.roman}: ${s.job.title}`).join(' → ')}
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenSupremacy}
                className="min-h-[40px] px-3 rounded-lg border border-[#E0A43E]/55 bg-[#1B170F] text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] hover:text-white whitespace-nowrap shrink-0"
              >
                Inspect Tier XVI–XX Ladder
              </button>
            </div>
          )}
        </div>
      )}

        {/* 1. Expanded Subordinate Council & Delegation Desk */}
        {onCommitExpansionState&&!governing&& (
          <div
            data-testid="command-hierarchy-section"
            className="rounded-xl border border-[#263547] bg-[#0D141E] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#F4D18C]">
                  <Crown className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
                  Subordinate Council &amp; Delegation Desk ({commandHierarchy.subordinates.length}/{maxSubordinates})
                </div>
                <p className="text-[11px] text-[#94A3B8]">
                  Tier {MIN_SUBORDINATE_COMMAND_TIER}+ unlocks 2 seats · T6: 3 · T10: 4 · T14: 5 (Governors, Grand Admirals, Shadow Vigos) · T18–20: 6 Seats.
                </p>
              </div>
              <button
                type="button"
                onClick={toggleCommandHierarchy}
                className="min-h-[36px] rounded-lg border border-[#2C3A4F] bg-[#131C28] px-2.5 py-1 font-mono-tabular text-[11px] font-semibold text-[#CBD5E1] hover:border-[#E0A43E] hover:text-white"
              >
                {openCommandHierarchy ? 'Collapse Council' : 'Expand Council'} ({commandHierarchy.subordinates.length}/{maxSubordinates})
              </button>
            </div>

            {openCommandHierarchy && (
              <div
                data-testid="subordinate-delegation-desk"
                className="rounded-xl border border-[#223044] bg-[#0A1018] p-3.5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-white">
                      Active Command Roster ({commandHierarchy.subordinates.length}/{maxSubordinates})
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#8C9BAE]">
                      Delegated Operations Completed:{' '}
                      <span className="text-[#38BDF8]">{commandHierarchy.delegatedOpsCompleted}</span>
                      {' · '}Effective Command Tier:{' '}
                      <span className="text-[#4EBA87]">Tier {effectiveCommandTier}</span>
                    </div>
                  </div>

                  {effectiveCommandTier >= MIN_SUBORDINATE_COMMAND_TIER ? (
                    <button
                      type="button"
                      data-testid="recruit-subordinate-btn"
                      disabled={
                        dutyDisabled ||
                        commandHierarchy.subordinates.length >= maxSubordinates ||
                        state.credits < 1000
                      }
                      onClick={handleRecruitSubordinate}
                      className="min-h-[44px] rounded-xl border border-[#E0A43E]/60 bg-[#E0A43E]/15 px-3.5 py-2 font-mono-tabular text-xs font-bold text-[#F4D18C] hover:bg-[#E0A43E] hover:text-[#090D12] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                    >
                      {commandHierarchy.subordinates.length >= maxSubordinates
                        ? `Council Full (${maxSubordinates}/${maxSubordinates})`
                        : effectiveCommandTier >= 14
                          ? 'Commission High Councilor (-1,000 cr)'
                          : 'Commission Subordinate (-1,000 cr)'}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-[#2C3A4F] bg-[#131C28] px-2.5 py-1 font-mono-tabular text-[11px] text-[#94A3B8]">
                      <Lock className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                      Unlocks at Rank Tier {MIN_SUBORDINATE_COMMAND_TIER}+ (Current: Tier {effectiveCommandTier})
                    </span>
                  )}
                </div>

                {commandHierarchy.subordinates.length === 0 ? (
                  <div className="rounded-lg border border-[#1E2937] bg-[#0B1018] p-3 text-xs text-[#94A3B8]">
                    {effectiveCommandTier >= MIN_SUBORDINATE_COMMAND_TIER
                      ? 'No councilors or field subordinates commissioned yet. Commission staff to delegate field operations, intelligence networks, revenue logistics, or garrison security details.'
                      : `Advance to Rank Tier ${MIN_SUBORDINATE_COMMAND_TIER} (Manager / Officer / Knight / Capo) to commission subordinates and delegate annual operations.`}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {commandHierarchy.subordinates.map((sub) => {
                      const taskMeta = SUBORDINATE_TASK_META[sub.standingTask];
                      return (
                        <div
                          key={sub.id}
                          data-testid={`subordinate-card-${sub.id}`}
                          className="rounded-xl border border-[#253346] bg-[#121A26] p-3 space-y-2.5 flex flex-col justify-between"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-sm font-bold text-white">{sub.name}</div>
                                <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                                  {sub.title} · {sub.species}
                                </div>
                              </div>
                              <div className="text-right font-mono-tabular text-[11px]">
                                <div className="text-[#38BDF8]">Skill {sub.skill}</div>
                                <div
                                  className={
                                    sub.loyalty >= 70
                                      ? 'text-[#4EBA87]'
                                      : sub.loyalty >= 45
                                        ? 'text-[#E0A43E]'
                                        : 'text-[#F07171]'
                                  }
                                >
                                  Loyalty {sub.loyalty}%
                                </div>
                              </div>
                            </div>

                            <div className="space-y-1 pt-1">
                              <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#8C9BAE]">
                                Standing Delegation:{' '}
                                <strong className="text-[#F4D18C]">{taskMeta.shortLabel}</strong> (
                                {taskMeta.annualEffectLabel})
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {(Object.keys(SUBORDINATE_TASK_META) as SubordinateDelegationTask[]).map(
                                  (taskKey) => {
                                    const active = sub.standingTask === taskKey;
                                    return (
                                      <button
                                        key={taskKey}
                                        type="button"
                                        onClick={() => handleAssignSubordinateTask(sub.id, taskKey)}
                                        className={`min-h-[34px] rounded-md px-2 py-1 font-mono-tabular text-[10px] font-semibold transition-colors ${
                                          active
                                            ? 'bg-[#38BDF8] text-[#090D12]'
                                            : 'border border-[#273548] bg-[#0E1520] text-[#9FB0C3] hover:border-[#38BDF8] hover:text-white'
                                        }`}
                                      >
                                        {SUBORDINATE_TASK_META[taskKey].shortLabel}
                                      </button>
                                    );
                                  }
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[#1E2A3A]">
                            <button
                              type="button"
                              data-testid={`sub-order-field-op-${sub.id}`}
                              disabled={dutyDisabled}
                              onClick={() => handleIssueSubordinateOrder(sub.id, 'delegate_field_op')}
                              className="min-h-[44px] rounded-lg border border-[#2C3E55] bg-[#162231] px-2.5 py-1.5 text-left font-mono-tabular text-[11px] font-semibold text-[#7DD3FC] hover:border-[#38BDF8] hover:bg-[#1B2A3C] disabled:opacity-45"
                            >
                              Delegate Op (1 Act)
                            </button>
                            <button
                              type="button"
                              data-testid={`sub-order-drill-${sub.id}`}
                              disabled={dutyDisabled}
                              onClick={() => handleIssueSubordinateOrder(sub.id, 'inspect_and_drill')}
                              className="min-h-[44px] rounded-lg border border-[#2C3E55] bg-[#162231] px-2.5 py-1.5 text-left font-mono-tabular text-[11px] font-semibold text-[#4EBA87] hover:border-[#4EBA87] hover:bg-[#1A2923] disabled:opacity-45"
                            >
                              Inspect &amp; Drill (1 Act)
                            </button>
                            <button
                              type="button"
                              data-testid={`sub-order-bonus-${sub.id}`}
                              disabled={state.credits < 600}
                              onClick={() => handleIssueSubordinateOrder(sub.id, 'commend_bonus')}
                              className="min-h-[44px] rounded-lg border border-[#4A3820] bg-[#1D1812] px-2.5 py-1.5 text-left font-mono-tabular text-[11px] font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-45"
                            >
                              Bonus (-600 cr)
                            </button>
                            <button
                              type="button"
                              data-testid={`sub-order-dismiss-${sub.id}`}
                              onClick={() => handleIssueSubordinateOrder(sub.id, 'dismiss_subordinate')}
                              className="min-h-[44px] rounded-lg border border-[#4E2529] bg-[#1E1215] px-2.5 py-1.5 text-left font-mono-tabular text-[11px] font-semibold text-[#F4A6A6] hover:border-[#D65A5A]"
                            >
                              Relieve Staff
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 2. Sovereign Doctrine Chamber & Active Cabinet Slots */}
        {(tierAuthority.effectiveAuthorityTier >= 7 ||
          doctrineCabinet.activeDoctrines.length > 0 ||
          doctrineCabinet.activeInstitutions.length > 0) && (
          <div
            data-testid="doctrine-cabinet-panel"
            className="rounded-xl border border-[#243449] bg-[#0B121C] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1A2636] pb-2.5">
              <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#F4D18C]">
                <Scale className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
                Sovereign Doctrine Chamber (Up to 5 Slots)
              </div>
              <div className="font-mono-tabular text-[11px] text-[#9FB0C3] flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>
                  Slots{' '}
                  <strong className="text-white">
                    {doctrineCabinet.occupiedSlots}/{doctrineCabinet.maxSlots}
                  </strong>
                </span>
                <span className="text-[#475569]">·</span>
                <span
                  className={
                    doctrineCabinet.cooldownRemainingYears > 0
                      ? 'text-[#F4D18C] font-semibold'
                      : 'text-[#4EBA87]'
                  }
                >
                  {doctrineCabinet.cooldownRemainingYears > 0
                    ? `Cooldown ${doctrineCabinet.cooldownRemainingYears} yr`
                    : 'Chamber Ready'}
                </span>
                <span className="text-[#475569]">·</span>
                <span
                  data-testid="doctrine-scrutiny-readout"
                  className={
                    doctrineCabinet.scrutinyLabel === 'Critical'
                      ? 'text-[#F87171] font-semibold'
                      : doctrineCabinet.scrutinyLabel === 'High'
                        ? 'text-[#FB923C] font-semibold'
                        : doctrineCabinet.scrutinyLabel === 'Elevated'
                          ? 'text-[#F4D18C]'
                          : 'text-[#4EBA87]'
                  }
                >
                  Scrutiny {doctrineCabinet.scrutinyScore}/100 ({doctrineCabinet.scrutinyLabel})
                </span>
              </div>
            </div>

            {doctrineCabinet.activeDoctrines.length > 0 ? (
              <div className="space-y-2">
                {doctrineCabinet.activeDoctrines.map((dec) => {
                  const signedMod = dec.annualCreditModifier ?? 0;
                  const pillarText = dec.pillar
                    ? DOCTRINE_PILLAR_LABELS[dec.pillar]
                    : 'Doctrine';
                  return (
                    <div
                      key={dec.id}
                      data-testid={`active-doctrine-slot-${dec.id}`}
                      className="rounded-lg border border-[#223044] bg-[#101926] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-xs font-semibold text-white truncate">
                          {dec.title}
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                          <span>{pillarText}</span>
                          {' · '}
                          <span className={signedMod >= 0 ? 'text-[#4EBA87]' : 'text-[#FCA5A5]'}>
                            {signedMod >= 0
                              ? `+${signedMod.toLocaleString()} cr/yr`
                              : `${signedMod.toLocaleString()} cr/yr upkeep`}
                          </span>
                          {(dec.annualHeatDelta ?? 0) !== 0 && (
                            <>
                              {' · '}
                              <span className="text-[#F4D18C]">
                                {(dec.annualHeatDelta ?? 0) > 0 ? '+' : ''}
                                {dec.annualHeatDelta} Heat/yr
                              </span>
                            </>
                          )}
                          {(dec.annualCorruptionDelta ?? 0) !== 0 && (
                            <>
                              {' · '}
                              <span className="text-[#FB923C]">
                                {(dec.annualCorruptionDelta ?? 0) > 0 ? '+' : ''}
                                {dec.annualCorruptionDelta} Corrupt/yr
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      {onCommitExpansionState && (
                        <button
                          type="button"
                          data-testid={`repeal-decree-${dec.id}`}
                          disabled={dutyDisabled || state.age < AGE_GATES.SENATE_FLOOR_POLITICS}
                          onClick={() => handleRepealDecree(dec.id)}
                          className="min-h-[44px] shrink-0 rounded-lg border border-[#5C2D36] bg-[#211319] px-3 text-xs font-semibold text-[#FCA5A5] hover:border-[#F87171] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Repeal (-5 Stab)
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[#8C9BAE]">
                No active Supreme Doctrines in Cabinet. Tier 7 unlocks 1 slot, Tier 9 unlocks 2, Tier 12 unlocks 3, Tier 15 unlocks 4, and Tier 18–20 unlocks all 5 Cabinet Slots.
              </p>
            )}

            {(doctrineCabinet.synergies.length > 0 || doctrineCabinet.frictions.length > 0) && (
              <div className="space-y-1 border-t border-[#182230] pt-2 text-[11px]">
                {doctrineCabinet.synergies.map((syn) => (
                  <div key={syn.id} className="text-[#86EFAC]">
                    Synergy — <strong>{syn.title}:</strong> {syn.effectSummary}
                  </div>
                ))}
                {doctrineCabinet.frictions.map((fric) => (
                  <div key={fric.id} className="text-[#FCA5A5]">
                    Friction — <strong>{fric.title}:</strong> {fric.penaltySummary}
                  </div>
                ))}
              </div>
            )}

            {doctrineCabinet.activeInstitutions.length > 0 && (
              <div className="border-t border-[#182230] pt-2 font-mono-tabular text-[11px] text-[#7DD3FC]">
                Institutional Charters (Slot-Free):{' '}
                {doctrineCabinet.activeInstitutions
                  .slice(0, 3)
                  .map((inst) => `${inst.title} (+${inst.annualCreditModifier.toLocaleString()} cr/yr)`)
                  .join(' · ')}
              </div>
            )}

            {tierAuthority.effectiveAuthorityTier >= 7 && activeDoctrine && (
              <div
                data-testid="doctrine-ledger-panel"
                className="rounded-lg border border-[#2A394D] bg-[#0F1722] p-3 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="decree-doctrine-select"
                    className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#E0A43E] font-semibold"
                  >
                    Supreme Decree Doctrine Ledger ({DOCTRINE_PILLAR_LABELS[activeDoctrine.pillar]})
                  </label>
                  <span className="font-mono-tabular text-xs font-bold text-[#7DD3FC]">
                    {activeDoctrine.ratificationOdds}% Ratification Odds
                  </span>
                </div>

                <select
                  id="decree-doctrine-select"
                  data-testid="decree-doctrine-select"
                  value={activeDoctrineId}
                  onChange={(e) => setSelectedDoctrineId(e.target.value)}
                  className="min-h-[44px] w-full rounded-md border border-[#2C3A4F] bg-[#0B1018] px-2.5 py-2 text-xs text-white focus:border-[#E0A43E] focus:outline-none"
                >
                  {decreeDoctrines.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.title} ({doc.annualCreditModifier >= 0 ? `+${doc.annualCreditModifier.toLocaleString()}` : doc.annualCreditModifier.toLocaleString()} cr/yr · {doc.ratificationOdds}% odds{doc.unlocked ? '' : ' · Locked'})
                    </option>
                  ))}
                </select>

                <p className="text-xs text-[#CBD5E1] leading-snug">{activeDoctrine.summary}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-lg border border-[#1E332B] bg-[#0C1714] p-2.5 space-y-1">
                    <div className="font-mono-tabular text-[11px] font-semibold text-[#4EBA87]">
                      Projected Gains
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#D1FAE5]">
                      Hegemony +{activeDoctrine.hegemonyBoost}% · Stability{' '}
                      {activeDoctrine.stabilityShift >= 0
                        ? `+${activeDoctrine.stabilityShift}`
                        : activeDoctrine.stabilityShift}
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#A7F3D0]">
                      {activeDoctrine.annualCreditModifier >= 0
                        ? `Public annual revenue: +${activeDoctrine.annualCreditModifier.toLocaleString()} cr/yr`
                        : `Public annual upkeep: ${activeDoctrine.annualCreditModifier.toLocaleString()} cr/yr`}
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#3B262B] bg-[#160F13] p-2.5 space-y-1">
                    <div className="font-mono-tabular text-[11px] font-semibold text-[#FCA5A5]">
                      Trade-Offs &amp; Backlash Risk
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#FECACA]">
                      Treasury Cost: {activeDoctrine.enactmentCostCredits.toLocaleString()} cr
                      {activeDoctrine.heatDelta !== 0 &&
                        ` · ${activeDoctrine.heatDelta > 0 ? '+' : ''}${activeDoctrine.heatDelta} Heat`}
                      {activeDoctrine.corruptionDelta !== 0 &&
                        ` · ${activeDoctrine.corruptionDelta > 0 ? '+' : ''}${activeDoctrine.corruptionDelta} Corrupt`}
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#FDA4AF]">
                      Retaliation Risk {activeDoctrine.rivalRetaliationChance}%
                      {activeDoctrine.annualHeatDelta !== 0 &&
                        ` · ${activeDoctrine.annualHeatDelta > 0 ? '+' : ''}${activeDoctrine.annualHeatDelta} Heat/yr`}
                      {activeDoctrine.annualCorruptionDelta !== 0 &&
                        ` · ${activeDoctrine.annualCorruptionDelta > 0 ? '+' : ''}${activeDoctrine.annualCorruptionDelta} Corrupt/yr`}
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-[#1E2B3D] bg-[#0B111A] p-2.5 space-y-1.5 text-[11px]">
                  <div className="font-mono-tabular text-[#CBD5E1]">
                    Gates:{' '}
                    <span
                      className={
                        tierAuthority.effectiveAuthorityTier >= activeDoctrine.minTier
                          ? 'text-[#4EBA87]'
                          : 'text-[#F87171]'
                      }
                    >
                      Tier {activeDoctrine.minTier}+ ({tierAuthority.effectiveAuthorityTier})
                    </span>
                    {' · '}
                    <span
                      className={
                        (state.factionRep[state.factionId] ?? 0) >= activeDoctrine.minFactionRep
                          ? 'text-[#4EBA87]'
                          : 'text-[#F87171]'
                      }
                    >
                      Rep +{activeDoctrine.minFactionRep} ({state.factionRep[state.factionId] ?? 0})
                    </span>
                    {' · '}
                    <span
                      className={
                        activeDoctrine.effectiveStatValue >= activeDoctrine.minStat.value
                          ? 'text-[#4EBA87]'
                          : 'text-[#F87171]'
                      }
                    >
                      {activeDoctrine.minStat.stat.toUpperCase()} {activeDoctrine.minStat.value}+ w/ gear ({activeDoctrine.effectiveStatValue})
                    </span>
                  </div>
                  <div className="font-mono-tabular text-[#94A3B8]">
                    Odds Drivers:{' '}
                    {activeDoctrine.oddsBreakdown
                      .map((b) => `${b.label} ${b.delta >= 0 ? `+${b.delta}` : b.delta}%`)
                      .join(' · ')}
                  </div>
                  {!activeDoctrine.unlocked && activeDoctrine.lockReasons.length > 0 && (
                    <div className="flex items-center gap-1.5 text-[#FCA5A5] font-medium">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{activeDoctrine.lockReasons.join(' · ')}</span>
                    </div>
                  )}
                </div>

                {doctrineCabinet.isFull && doctrineCabinet.activeDoctrines.length > 0 && (
                  <div className="space-y-1">
                    <label
                      htmlFor="replace-doctrine-select"
                      className="block font-mono-tabular text-[11px] text-[#FCA5A5]"
                    >
                      Cabinet Full — Select Slot to Repeal &amp; Swap (-5 Stability, -5 Standing, 2-yr CD):
                    </label>
                    <select
                      id="replace-doctrine-select"
                      data-testid="replace-doctrine-select"
                      value={activeReplaceDecreeId}
                      onChange={(e) => setReplaceDecreeId(e.target.value)}
                      className="min-h-[44px] w-full rounded-md border border-[#5C2D36] bg-[#160D12] px-2.5 py-2 text-xs text-white focus:border-[#F87171] focus:outline-none"
                    >
                      {doctrineCabinet.activeDoctrines.map((dec) => (
                        <option key={dec.id} value={dec.id}>
                          Replace: {dec.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="button"
                  data-testid="propose-doctrine-btn"
                  disabled={
                    dutyDisabled ||
                    !activeDoctrine.unlocked ||
                    doctrineCabinet.cooldownRemainingYears > 0 ||
                    (doctrineCabinet.isFull && !activeReplaceDecreeId)
                  }
                  onClick={() =>
                    onExecuteDirective('supreme_decree', {
                      doctrineId: activeDoctrine.id,
                      replaceDecreeId: doctrineCabinet.isFull ? activeReplaceDecreeId : undefined,
                      publicExpenseSignature:getDirectivePublicExpenseSignature(state,catalog,'supreme_decree',{doctrineId:activeDoctrine.id,replaceDecreeId:doctrineCabinet.isFull?activeReplaceDecreeId:undefined}),
                    })
                  }
                  className="min-h-[44px] w-full rounded-lg bg-[#E0A43E] px-4 py-2 text-xs font-bold text-[#090D12] hover:bg-[#EBBA61] disabled:bg-[#1A212B] disabled:text-[#64748B] disabled:cursor-not-allowed"
                >
                  {doctrineCabinet.cooldownRemainingYears > 0
                    ? `Constitutional Cooldown (${doctrineCabinet.cooldownRemainingYears} yr remaining)`
                    : !activeDoctrine.unlocked
                      ? activeDoctrine.lockReasons[0] ?? 'Requirements Not Met'
                      : doctrineCabinet.isFull
                          ? 'Swap Slot & Propose ('+activeDoctrine.ratificationOdds+'% odds · Public '+activeDoctrine.enactmentCostCredits.toLocaleString()+' cr)'
                          : 'Propose Decree ('+activeDoctrine.ratificationOdds+'% odds · Public '+activeDoctrine.enactmentCostCredits.toLocaleString()+' cr)'}
                </button>
              </div>
            )}
          </div>
        )}

        {governing&&<p data-testid="sovereign-legacy-command-suspended" className="rounded border border-white/15 p-3 text-xs text-[#CBD5E1]">Private command policies and subordinate payouts are suspended during an active governing term. Use the actual public agenda, council and signed Statecraft decisions.</p>}
        {/* 3. High-Command Policy Charters & Conflict Instigation Console */}
        {onCommitExpansionState&&!governing&& (
          <div
            data-testid="policy-and-conflict-console"
            className="rounded-xl border border-[#2B374B] bg-[#0D141E] p-4 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-white">
                  High-Command Policy Charters &amp; Conflict Instigation
                </h4>
                <div className="font-mono-tabular text-[11px] text-[#8C9BAE]">
                  Active Policies:{' '}
                  <span className="text-[#E0A43E]">
                    {commandHierarchy.activePolicyIds.length}/{maxCommandPolicies}
                  </span>{' '}
                  · Conflicts Instigated:{' '}
                  <span className="text-[#F07171]">{commandHierarchy.conflictsInstigated}</span>
                  {' · '}T6: 2 · T8: 3 · T12: 4 · T16: 5 · T18+: 6
                </div>
              </div>
              {state.age < AGE_GATES.SENATE_FLOOR_POLITICS && <span className="text-xs text-[#94A3B8]">Requires age {AGE_GATES.SENATE_FLOOR_POLITICS}+</span>}
              {effectiveCommandTier < MIN_POLICY_AND_CONFLICT_TIER && (
                <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-[#94A3B8]">
                  <Lock className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                  Unlocks at Rank Tier {MIN_POLICY_AND_CONFLICT_TIER}+ (Current: Tier {effectiveCommandTier})
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {COMMAND_POLICY_CATALOG.map((policy) => {
                const isActive = commandHierarchy.activePolicyIds.includes(policy.id);
                const canToggle =
                  state.age >= AGE_GATES.SENATE_FLOOR_POLITICS &&
                  effectiveCommandTier >= policy.minRankTier &&
                  (isActive ||
                    (!dutyDisabled &&
                      state.credits >= policy.enactCostCredits &&
                      commandHierarchy.activePolicyIds.length < maxCommandPolicies));
                return (
                  <div
                    key={policy.id}
                    data-testid={`command-policy-card-${policy.id}`}
                    className={`rounded-xl border p-3 flex flex-col justify-between gap-2 ${
                      isActive
                        ? 'border-[#E0A43E] bg-[#1E1912]'
                        : 'border-[#222E3E] bg-[#111823]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{policy.title}</span>
                        <span
                          className={`font-mono-tabular text-[10px] font-semibold ${
                            isActive ? 'text-[#F4D18C]' : 'text-[#8C9BAE]'
                          }`}
                        >
                          {isActive ? 'Enacted' : `Tier ${policy.minRankTier}+`}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#9FB0C3] leading-snug">
                        {policy.description}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#1E2937] flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-[10px] text-[#CBD5E1]">
                        {policy.annualCreditsDelta >= 0 ? '+' : ''}
                        {policy.annualCreditsDelta} cr/yr · {policy.annualHegemonyDelta >= 0 ? '+' : ''}
                        {policy.annualHegemonyDelta}% Pwr
                      </span>
                      <button
                        type="button"
                        data-testid={`toggle-policy-btn-${policy.id}`}
                        disabled={!canToggle}
                        onClick={() => handleToggleCommandPolicy(policy.id)}
                        className={`min-h-[44px] rounded-lg px-3 py-1 font-mono-tabular text-[11px] font-bold whitespace-nowrap transition-colors disabled:opacity-40 ${
                          isActive
                            ? 'border border-[#D65A5A]/70 bg-[#2A1418] text-[#F4A6A6] hover:bg-[#D65A5A] hover:text-white'
                            : 'border border-[#E0A43E]/60 bg-[#E0A43E]/15 text-[#F4D18C] hover:bg-[#E0A43E] hover:text-[#090D12]'
                        }`}
                      >
                        {isActive ? 'Repeal' : `Enact (-${policy.enactCostCredits} cr)`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-[#1E2937] pt-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#F4A6A6]">
                  Instigate Galactic Sector Conflict or Proxy War (Spawns Live Sector Siege)
                </div>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="conflict-target-planet-select"
                    className="font-mono-tabular text-[11px] text-[#94A3B8]"
                  >
                    Target World:
                  </label>
                  <select
                    id="conflict-target-planet-select"
                    data-testid="conflict-target-planet-select"
                    value={activeConflictPlanetId}
                    onChange={(e) => setSelectedConflictPlanetId(e.target.value)}
                    className="min-h-[44px] rounded-lg border border-[#2C3A4F] bg-[#131C28] px-2.5 py-1 font-mono-tabular text-xs text-white"
                  >
                    {(catalog.planets ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.region})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CONFLICT_INSTIGATION_CATALOG.map((vec) => {
                  const canLaunch =
                    state.age >= AGE_GATES.SENATE_FLOOR_POLITICS &&
                    effectiveCommandTier >= vec.minRankTier &&
                    !dutyDisabled &&
                    state.credits >= vec.costCredits;
                  return (
                    <div
                      key={vec.id}
                      data-testid={`conflict-vector-card-${vec.id}`}
                      className="rounded-xl border border-[#4D252B] bg-[#191115] p-3 flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#FFE4E6]">{vec.title}</span>
                          <span className="font-mono-tabular text-[10px] text-[#F4D18C]">
                            -{vec.costCredits.toLocaleString()} cr · 1 Act
                          </span>
                        </div>
                        <p className="text-[11px] text-[#D8B4B8] leading-snug">
                          {vec.subtitle}
                        </p>
                      </div>
                      <div className="pt-2 border-t border-[#2E181C] flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-[10px] text-[#94A3B8]">
                          +{vec.hegemonyGain}% Hegemony · +{vec.meritGain} Merit · +{vec.rewardCredits.toLocaleString()} cr
                        </span>
                        <button
                          type="button"
                          data-testid={`instigate-conflict-btn-${vec.id}`}
                          disabled={!canLaunch}
                          onClick={() => handleInstigateConflict(vec.id)}
                          className="min-h-[44px] rounded-lg border border-[#D65A5A] bg-[#D65A5A]/20 px-3 py-1 font-mono-tabular text-[11px] font-bold text-[#FFD1D1] hover:bg-[#D65A5A] hover:text-white disabled:opacity-40 transition-colors"
                        >
                          Instigate
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 4. Tier-Scaled Strategic Directives Grid */}
        <div className="rounded-xl border border-[#222D3D] bg-[#0D1219] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#1E2734]">
            <div>
              <h5 className="text-xs font-bold uppercase tracking-wider text-white">
                Tier-Scaled Strategic Directives ({sovereigntySummary.unlockedCount}/{sovereigntySummary.totalDirectives})
              </h5>
              <p className="text-[11px] text-[#8C9BAE]">
                Exclusive {sovereigntySummary.trackTitle.toLowerCase()} strategic objectives unlocked across all 20 tiers (Tier I through Tier XX Cosmic Apex).
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSovereigntyFilter('all')}
                className={`min-h-[36px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  sovereigntyFilter === 'all'
                    ? 'bg-[#E0A43E] text-[#090D12]'
                    : 'border border-[#253142] bg-[#131A24] text-[#94A3B8] hover:text-white'
                }`}
              >
                All ({sovereigntySummary.totalDirectives})
              </button>
              <button
                type="button"
                onClick={() => setSovereigntyFilter('unlocked')}
                className={`min-h-[36px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  sovereigntyFilter === 'unlocked'
                    ? 'bg-[#4EBA87] text-[#090D12]'
                    : 'border border-[#253142] bg-[#131A24] text-[#94A3B8] hover:text-white'
                }`}
              >
                Unlocked ({sovereigntySummary.unlockedCount})
              </button>
              <button
                type="button"
                onClick={() => setSovereigntyFilter('locked')}
                className={`min-h-[36px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  sovereigntyFilter === 'locked'
                    ? 'bg-[#38BDF8] text-[#090D12]'
                    : 'border border-[#253142] bg-[#131A24] text-[#94A3B8] hover:text-white'
                }`}
              >
                Locked ({sovereigntySummary.totalDirectives - sovereigntySummary.unlockedCount})
              </button>
            </div>
          </div>

          {tierAuthority.effectiveAuthorityTier >= 5 && (
            <div
              data-testid="procedural-directive-options-bar"
              className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
            >
              <div className="rounded-lg border border-[#243449] bg-[#101824] p-2.5 space-y-1">
                <label
                  htmlFor="annex-planet-select"
                  className="block font-mono-tabular text-[10px] uppercase tracking-wider text-[#E0A43E]"
                >
                  Target World for Annexation
                </label>
                <select
                  id="annex-planet-select"
                  data-testid="annex-planet-select"
                  value={activeAnnexPlanetId}
                  onChange={(e) => setSelectedAnnexPlanetId(e.target.value)}
                  className="min-h-[44px] w-full rounded-md border border-[#2C3A4F] bg-[#0B1018] px-2.5 py-2 text-xs text-white focus:border-[#E0A43E] focus:outline-none"
                >
                  {annexablePlanets.map((p) => {
                    const ctrl = getEffectivePlanetController(state, p.id, catalog);
                    const ctrlFac = getFactionById(catalog, ctrl);
                    return (
                      <option key={p.id} value={p.id}>
                        {p.name} ({ctrlFac?.shortName ?? ctrl})
                      </option>
                    );
                  })}
                </select>
                <p className="text-[11px] text-[#94A3B8] leading-tight">
                  Used by System Annexation / Liberation directive (Tier 5+).
                </p>
              </div>

              <div className="rounded-lg border border-[#243449] bg-[#101824] p-2.5 space-y-1">
                <label
                  htmlFor="divergence-scenario-select"
                  className="block font-mono-tabular text-[10px] uppercase tracking-wider text-[#38BDF8]"
                >
                  Sovereign Throne Blueprint (Tier 15+)
                </label>
                <select
                  id="divergence-scenario-select"
                  data-testid="divergence-scenario-select"
                  value={activeScenarioId}
                  onChange={(e) => onSelectScenarioId(e.target.value)}
                  className="min-h-[44px] w-full rounded-md border border-[#2C3A4F] bg-[#0B1018] px-2.5 py-2 text-xs text-white focus:border-[#38BDF8] focus:outline-none"
                >
                  {divergenceScenarios.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.name} (Salary ×{sc.salaryMultiplier.toFixed(2)})
                    </option>
                  ))}
                </select>
                {activeScenario && (
                  <p className="text-[11px] text-[#BAE6FD] leading-tight">
                    Crisis: {activeScenario.crisisVector}
                  </p>
                )}
              </div>
            </div>
          )}

          <div
            data-testid="sovereignty-tier-actions-grid"
            className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3"
          >
            {filteredSovereigntyActions.map((item) => {
              const isMythic = item.actionSource === 'mythic' && Boolean(item.mythicActionId);
              const isDynasty = item.actionSource === 'dynasty';
              const isSupremeDecree = !isMythic && !isDynasty && item.id === 'supreme_decree';
              const effectiveCost =
                isSupremeDecree && activeDoctrine
                  ? activeDoctrine.enactmentCostCredits
                  : item.costCredits;
              const effectiveOdds =
                isSupremeDecree && activeDoctrine
                  ? activeDoctrine.ratificationOdds
                  : item.successChance;
              const doctrineReady =
                !isSupremeDecree ||
                (Boolean(activeDoctrine?.unlocked) &&
                  doctrineCabinet.cooldownRemainingYears === 0 &&
                  (!doctrineCabinet.isFull || Boolean(activeReplaceDecreeId)));
              const publicMoney=isMythic||(!isDynasty&&publicDirective((item.directiveId??item.id) as GalacticDirectiveId));
              const mythicQuote=isMythic?getMythicSovereignActions(state,catalog).find(q=>q.id===item.mythicActionId):undefined;
              const canAfford=publicMoney||state.credits>=effectiveCost;
              const canExecuteNow=isDynasty?Boolean(currentJob)&&item.unlocked:
                isMythic?!!mythicQuote?.unlocked&&!!mythicQuote.publicExpenseSignature:
                item.unlocked&&canAfford&&doctrineReady&&(item.id!=='annex_planet'||!!activeAnnexPlanetId)&&(!publicMoney?!dutyDisabled:true);
              return (
                <div
                  key={item.id}
                  data-testid={`sovereignty-action-card-${item.id}`}
                  className={`flex flex-col justify-between rounded-lg border p-2.5 transition ${
                    item.unlocked
                      ? 'border-[#2B3B4E] bg-[#131B26]'
                      : 'border-[#1B2330] bg-[#0B0F16] opacity-65'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase ${
                            item.unlocked
                              ? 'border border-[#E0A43E]/40 bg-[#E0A43E]/15 text-[#E0A43E]'
                              : 'border border-[#253142] bg-[#151C26] text-[#64748B]'
                          }`}
                        >
                          {item.tierRoman}+
                        </span>
                        <span className="rounded bg-[#1A2330] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[#94A3B8]">
                          {item.categoryLabel}
                        </span>
                      </div>

                      {item.unlocked ? (
                        <span className="rounded bg-[#4EBA87]/15 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase text-[#4EBA87]">
                          {item.unlockedBySupremeOverride ? 'Supreme Access' : 'Unlocked'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded bg-[#D65A5A]/15 px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#D65A5A]">
                          <Lock className="h-2.5 w-2.5" />
                          {item.tierRoman} Req
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 text-xs font-bold text-white">{item.title}</div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] text-[#8C9BAE]">
                      {item.subtitle}
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#1D2634] pt-2">
                    <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                      <span className="text-[#38BDF8]">+{item.factionPowerShift}% Hegemony</span>
                      {' · '}
                      <span>
                        {effectiveCost > 0
                          ? (publicMoney?'Public ':'Private ')+effectiveCost.toLocaleString()+' cr'
                          : publicMoney?'No household payout':'Private '+item.rewardCredits.toLocaleString()+' cr'}
                      </span>
                    </div>

                    {item.unlocked && currentJob ? (
                      <button
                        type="button"
                        data-testid={`sovereignty-quick-exec-${item.id}`}
                        disabled={!canExecuteNow}
                        onClick={() => {
                          if(latestStateRef.current!==state)return;
                          if (isDynasty) {
                            onOpenSupremacy();
                            return;
                          }
                          if (isMythic && item.mythicActionId) {
                            onMythicAction(item.mythicActionId,mythicQuote?.publicExpenseSignature);
                            return;
                          }
                          const id=(item.directiveId??item.id) as GalacticDirectiveId;
                          const terms:GalacticDirectiveExecutionOptions={targetPlanetId:item.id==='annex_planet'?activeAnnexPlanetId:undefined,doctrineId:isSupremeDecree?activeDoctrineId:undefined,replaceDecreeId:isSupremeDecree&&doctrineCabinet.isFull?activeReplaceDecreeId:undefined,scenarioId:item.id==='diverge_timeline'?activeScenarioId:undefined};
                          if(publicMoney)terms.publicExpenseSignature=getDirectivePublicExpenseSignature(state,catalog,id,terms);
                          if(publicMoney&&!terms.publicExpenseSignature)return;
                          onExecuteDirective(id,terms);
                        }}
                        className="min-h-[44px] rounded border border-[#E0A43E]/50 bg-[#E0A43E]/15 px-2.5 py-1 font-mono-tabular text-[10px] font-bold text-[#E0A43E] hover:bg-[#E0A43E] hover:text-[#090D12] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {isDynasty
                          ? item.enacted
                            ? 'Manage Laws'
                            : embedded
                              ? 'Open Dynasty Lens'
                              : 'Enact in Supremacy'
                          : isMythic
                            ? item.usedThisYear
                              ? 'Enacted'
                              : 'Authorize (100%)'
                            : isSupremeDecree && doctrineCabinet.cooldownRemainingYears > 0
                              ? `CD ${doctrineCabinet.cooldownRemainingYears}y`
                              : `Authorize (${effectiveOdds}%)`}
                      </button>
                    ) : (
                      <span className="font-mono-tabular text-[10px] text-[#64748B]">
                        {item.impactScaleLabel}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
  );

  if (embedded) {
    return body;
  }

  return (
    <CollapsibleSection
      testId="sovereignty-summary-section"
      title="Leadership — Command & Cabinet"
      subtitle={`Subordinate Council (${commandHierarchy.subordinates.length}/${maxSubordinates}) · ${doctrineCabinet.occupiedSlots}/${doctrineCabinet.maxSlots} Doctrine Slots · Tier ${sovereigntySummary.rankTierRoman} Command`}
      meta={`${sovereigntySummary.unlockedCount}/${sovereigntySummary.totalDirectives} Directives`}
      icon={<ShieldCheck className="h-4 w-4 text-[#E0A43E]" />}
      open={openSovereignty}
      onToggle={toggleSovereignty}
    >
      {body}
    </CollapsibleSection>
  );
};
