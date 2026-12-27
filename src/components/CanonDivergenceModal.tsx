import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  GitBranch,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  CharacterState,
  DivergenceForkChoice,
  DivergenceInputSource,
  DivergenceThreadCategory,
  DivergenceThreadId,
  GameCatalog,
} from '../engine/types';
import { useGameState } from '../context/GameStateContext';
import { SheetGrabHandle } from './UnifiedSheetModal';
import {
  computeActiveDivergenceWorldEffects,
  formatGalacticYear,
  getCanonDivergenceBonusSummary,
  getCanonFlashpointsForCharacter,
} from '../engine/engine';
import {
  DIVERGENCE_THREAD_CATEGORIES,
  DIVERGENCE_THREAD_META,
  enactReactiveDivergenceFork,
  enactRegionalCompact,
  ensureReactiveDivergenceState,
  filterThreadsByCategory,
  getPinnedActiveThreads,
  getReactiveDivergenceGateSummary,
  getThreadCategoryCounts,
  steerDivergenceThread,
} from '../engine/divergenceEngine';
import {
  buildDivergenceNarrationScript,
  speakLocalHolocronNarration,
  stopLocalHolocronNarration,
} from '../engine/localLoreMaster';
import { playDatapadTone } from '../engine/sound';
import { CausalWebGraph } from './divergence/CausalWebGraph';
import { FlashpointsAndSplintersPane } from './divergence/FlashpointsAndSplintersPane';
import { LoreOraclePane } from './divergence/LoreOraclePane';
import { ButterflyTimelinesPane } from './Butterfly';

export type DivergenceHubTabId = 'threads' | 'flashpoints' | 'oracle' | 'timelines';

const SOURCE_LABELS: Record<DivergenceInputSource, string> = {
  election: 'Election',
  legislation: 'Senate Law',
  conquest: 'Conquest',
  heist: 'Heist',
  force_trial: 'Force Rite',
  career: 'Career',
  diplomatic_summit: 'Summit',
  canon_flashpoint: 'Flashpoint',
  event: 'Story Event',
  skill_encounter: 'Showdown',
  decree: 'Decree',
  lore_master: 'Lore Oracle',
  age_pulse: 'Galactic Drift',
  auto_tipping: 'Tipping Point',
  regional_maneuver: 'Regional Maneuver',
  splinter_diplomacy: 'Splinter Diplomacy',
};

interface CanonDivergenceViewProps {
  state: CharacterState;
  catalog: GameCatalog;
  inline?: boolean;
  initialTab?: DivergenceHubTabId;
  onCommitState?: (nextState: CharacterState, toastMsg?: string) => void;
  onOpenLocalLoreMaster?: () => void;
  onClose?: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const CanonDivergenceView: React.FC<CanonDivergenceViewProps> = ({
  state,
  catalog,
  inline = false,
  initialTab = 'threads',
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  const { commitState } = useGameState();
  const [activeTab, setActiveTab] = useState<DivergenceHubTabId>(initialTab);
  const [activeCategory, setActiveCategory] = useState<DivergenceThreadCategory | 'all'>('all');
  const [speaking, setSpeaking] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const divState = useMemo(() => ensureReactiveDivergenceState(state), [state]);
  const pinnedThreads = useMemo(
    () => getPinnedActiveThreads(divState.threads, 3),
    [divState.threads]
  );
  const [selectedThreadId, setSelectedThreadId] = useState<DivergenceThreadId>(
    () => pinnedThreads[0]?.id ?? divState.threads[0].id
  );

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    return () => {
      stopLocalHolocronNarration();
    };
  }, []);

  const flashpoints = useMemo(
    () => getCanonFlashpointsForCharacter(state, catalog),
    [state, catalog]
  );
  const eligibleFlashpointCount = useMemo(
    () => flashpoints.filter((f) => f.eligible && f.eraMatches).length,
    [flashpoints]
  );
  const bonusSummary = useMemo(() => getCanonDivergenceBonusSummary(state), [state]);
  const worldEffects = useMemo(() => computeActiveDivergenceWorldEffects(state), [state]);
  const gateSummary = useMemo(
    () => getReactiveDivergenceGateSummary(state, catalog),
    [state, catalog]
  );
  const narrationScript = useMemo(
    () => buildDivergenceNarrationScript(state, catalog),
    [state, catalog]
  );
  const categoryCounts = useMemo(
    () => getThreadCategoryCounts(divState.threads),
    [divState.threads]
  );
  const visibleThreads = useMemo(
    () => filterThreadsByCategory(divState.threads, activeCategory),
    [divState.threads, activeCategory]
  );
  const recentGameplayDeeds = useMemo(
    () => divState.inputLog.filter((item) => item.source !== 'age_pulse').slice(0, 6),
    [divState.inputLog]
  );

  const selectedThread = useMemo(
    () => divState.threads.find((t) => t.id === selectedThreadId) ?? divState.threads[0],
    [divState.threads, selectedThreadId]
  );
  const selectedMeta = useMemo(
    () => DIVERGENCE_THREAD_META.find((m) => m.id === selectedThread.id) ?? DIVERGENCE_THREAD_META[0],
    [selectedThread.id]
  );
  const counterThread = useMemo(
    () => divState.threads.find((t) => t.id === selectedMeta.counterThreadId),
    [divState.threads, selectedMeta.counterThreadId]
  );

  const totalAnnualDividend = bonusSummary.annualDividend + worldEffects.annualRippleDividend;
  const splinterCount = divState.splinters?.length ?? 0;
  const unlimitedAp = Boolean(state.sandboxRules?.unlimitedActions);
  const steeredThisYear = !unlimitedAp && divState.lastManeuverYear === state.currentYear;

  const commitHubState = (nextState: CharacterState, message: string) => {
    setFeedback(message);
    if (onCommitState) {
      onCommitState(nextState, message);
    } else {
      commitState(nextState);
    }
  };

  const handleToggleNarration = () => {
    if (speaking) {
      stopLocalHolocronNarration();
      setSpeaking(false);
      return;
    }
    const res = speakLocalHolocronNarration(narrationScript, () => setSpeaking(false));
    if (res.supported) {
      setSpeaking(true);
      setFeedback(null);
      playDatapadTone('holonet');
    } else {
      setFeedback('Offline speech synthesis is unavailable in this browser.');
    }
  };

  const handleSteerThread = () => {
    const res = steerDivergenceThread(state, catalog, selectedThread.id);
    if (res.success) {
      playDatapadTone('confirm');
      commitHubState(res.state, res.message);
    } else {
      playDatapadTone('alert');
      setFeedback(res.message);
    }
  };

  const handleRegionalCompact = () => {
    const res = enactRegionalCompact(state, catalog, selectedThread.id);
    if (res.success) {
      playDatapadTone('holonet');
      commitHubState(res.state, res.message);
    } else {
      playDatapadTone('alert');
      setFeedback(res.message);
    }
  };

  const handleEnactFork = (choice: DivergenceForkChoice) => {
    const res = enactReactiveDivergenceFork(state, catalog, selectedThread.id, choice);
    if (res.success) {
      playDatapadTone('holonet');
      commitHubState(res.state, res.message);
    } else {
      playDatapadTone('alert');
      setFeedback(res.message);
    }
  };

  const tabs: Array<{ id: DivergenceHubTabId; label: string; count?: string }> = [
    { id: 'threads', label: 'Causal Web & Threads' },
    {
      id: 'flashpoints',
      label: 'Flashpoints & Splinters',
      count:
        eligibleFlashpointCount + splinterCount > 0
          ? `${splinterCount} · ${eligibleFlashpointCount}`
          : undefined,
    },
    { id: 'oracle', label: 'Lore Oracle' },
    { id: 'timelines', label: 'Timelines' },
  ];

  return (
    <div
      data-testid={inline ? 'canon-divergence-inline' : 'canon-divergence-observatory'}
      className={
        inline
          ? 'w-full flex flex-col rounded-2xl border border-white/10 bg-[#0A1018] text-white overflow-hidden'
          : 'datapad-sheet-card w-full max-w-5xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-white/10 bg-[#0A1018] text-white overflow-hidden pb-safe-bottom'
      }
    >
      {!inline && <SheetGrabHandle className="bg-[#0D1420]" onDismiss={onClose} />}
      {breadcrumbBar}

      {/* Telemetry Header Ribbon */}
      <div className="px-4 py-3.5 bg-[#0D1420] border-b border-white/[0.08] space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#8FA0B5]">
              <span className="inline-flex items-center gap-1 font-semibold text-[#38BDF8]">
                <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Divergence Hub</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>{gateSummary.authorityTierLabel} (Tier {gateSummary.rankTier})</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#E2EAF4]">
                {divState.divergenceIndex}% divergence
              </span>
              {totalAnnualDividend > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-[#4EBA87]">
                    +{totalAnnualDividend.toLocaleString()} cr/yr
                  </span>
                </>
              )}
            </div>
            <h2
              data-testid="divergence-branch-title"
              className="text-base sm:text-lg font-bold text-[#F8FAFC] leading-snug"
            >
              {divState.timelineBranchTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="divergence-narration-btn"
              onClick={handleToggleNarration}
              className="min-h-[44px] px-3 rounded-lg border border-white/15 bg-[#121D2D] hover:border-[#38BDF8]/60 text-xs font-semibold text-[#E2EAF4] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {speaking ? (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-[#FDA4AF]" aria-hidden="true" />
                  <span>Stop Audio</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                  <span>Listen</span>
                </>
              )}
            </button>
            {!inline && onClose && (
              <button
                type="button"
                aria-label="Close Divergence Hub"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] rounded-lg border border-white/15 bg-[#121D2D] hover:border-white/30 flex items-center justify-center text-[#CBD5E1]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <p className="text-xs text-[#94A3B8] leading-relaxed">{gateSummary.authorityNotice}</p>

        {/* Unified 4-Tab Bar */}
        <div
          role="tablist"
          aria-label="Divergence Hub sections"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`div-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] px-2.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap truncate ${
                  active
                    ? 'border-[#38BDF8] bg-[#112438] text-[#F8FAFC]'
                    : 'border-white/10 bg-[#0A1018] text-[#94A3B8] hover:text-[#E2EAF4]'
                }`}
              >
                {tab.label}
                {tab.count ? ` (${tab.count})` : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {feedback && (
        <div
          role="status"
          data-testid="divergence-hub-feedback"
          className="px-4 py-2.5 bg-[#0F2032] border-b border-[#38BDF8]/30 text-xs text-[#E0F2FE]"
        >
          {feedback}
        </div>
      )}

      {/* Main Content Body */}
      <div className={inline ? 'p-4 space-y-5' : 'flex-1 overflow-y-auto p-4 space-y-5'}>
        {activeTab === 'threads' && (
          <div className="space-y-5" data-testid="divergence-threads-pane">
            {/* Interactive Causal Web */}
            <CausalWebGraph
              state={state}
              catalog={catalog}
              selectedThreadId={selectedThread.id}
              onSelectThread={setSelectedThreadId}
              onJumpToSplinters={() => setActiveTab('flashpoints')}
            />

            {/* Selected Thread Command Inspector */}
            <section
              data-testid="divergence-thread-inspector"
              className="rounded-xl border border-white/10 bg-[#0D1420] p-4 space-y-3.5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs text-[#8FA0B5]">
                    Selected Thread · {selectedMeta.category} · Branch target:{' '}
                    <span className="text-[#CBD5E1]">{selectedMeta.branchName}</span>
                  </div>
                  <h3 className="text-base font-bold text-[#F8FAFC]">{selectedThread.label}</h3>
                </div>
                <div className="font-mono tabular-nums text-sm font-bold text-[#38BDF8]">
                  {selectedThread.progress}% · {selectedThread.stage}
                </div>
              </div>

              <div className="h-2 w-full rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${selectedThread.progress}%`,
                    backgroundColor: selectedMeta.accentHex,
                  }}
                />
              </div>

              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                {selectedThread.keynoteShift}
              </p>

              {/* Opposing Counter-Thread Tension */}
              {counterThread && (
                <div className="rounded-lg border border-white/[0.08] bg-[#090E17] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-1.5 font-semibold text-[#FDA4AF]">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Opposing current: {counterThread.label} (Counter-pressure{' '}
                        <span className="font-mono tabular-nums">{counterThread.counterPressure ?? 0}%</span>)
                      </span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8]">{selectedMeta.counterWarning}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedThreadId(counterThread.id)}
                    className="min-h-[40px] px-3 rounded-lg border border-white/15 bg-[#121D2D] hover:border-[#FDA4AF]/60 text-xs font-semibold text-[#E2EAF4] whitespace-nowrap shrink-0"
                  >
                    Inspect Counter-Thread
                  </button>
                </div>
              )}

              {/* Direct Maneuver & Fork Action Bar */}
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  <button
                    type="button"
                    data-testid="divergence-steer-btn"
                    disabled={!gateSummary.canSteerRegionalThreads || steeredThisYear || (!unlimitedAp && state.actionsRemaining < 1)}
                    onClick={handleSteerThread}
                    className="min-h-[44px] px-3 rounded-lg border border-[#38BDF8]/60 bg-[#0F2438] hover:border-[#7DD3FC] disabled:opacity-45 text-xs font-bold text-[#E0F2FE] whitespace-nowrap"
                  >
                    {steeredThisYear
                      ? 'Steered This Year'
                      : `Steer Thread (${unlimitedAp ? 'Free' : '1 AP'})`}
                  </button>

                  <button
                    type="button"
                    data-testid="divergence-compact-btn"
                    disabled={
                      !gateSummary.canEnactRegionalCompact ||
                      selectedThread.progress < 50 ||
                      selectedThread.regionalCompactYear != null
                    }
                    onClick={handleRegionalCompact}
                    className="min-h-[44px] px-3 rounded-lg border border-[#E0A43E]/60 bg-[#21180B] hover:border-[#FCD34D] disabled:opacity-45 text-xs font-bold text-[#FDE68A] whitespace-nowrap"
                  >
                    {selectedThread.regionalCompactYear != null
                      ? `Compact Signed (${formatGalacticYear(selectedThread.regionalCompactYear)})`
                      : 'Sign Regional Compact (50%+)'}
                  </button>

                  <button
                    type="button"
                    data-testid="divergence-open-oracle-btn"
                    onClick={() => setActiveTab('oracle')}
                    className="min-h-[44px] px-3 rounded-lg border border-white/15 bg-[#121D2D] hover:border-[#38BDF8]/60 text-xs font-semibold text-[#CBD5E1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Compass className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                    <span>Consult Lore Oracle</span>
                  </button>
                </div>

                {/* Tier 14 / 15 Three-Way Fork Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 border-t border-white/[0.08]">
                  <button
                    type="button"
                    data-testid="divergence-fork-stabilize"
                    disabled={
                      !gateSummary.canStabilizeFork ||
                      selectedThread.progress < 65 ||
                      selectedThread.forkChoice === 'stabilize_canon'
                    }
                    onClick={() => handleEnactFork('stabilize_canon')}
                    className="min-h-[44px] px-3 rounded-lg border border-[#4EBA87]/50 bg-[#0D1E18] hover:border-[#6EE7B7] disabled:opacity-40 text-xs font-semibold text-[#A7F3D0] text-left"
                  >
                    <div className="font-bold">Stabilize Canon (Tier 14+)</div>
                    <div className="text-[11px] text-[#86EFAC]/80 truncate">
                      {selectedMeta.stabilizeTitle}
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid="divergence-fork-compromise"
                    disabled={
                      !gateSummary.canEnactCanonFork ||
                      selectedThread.progress < 65 ||
                      selectedThread.forkChoice === 'shadow_compromise'
                    }
                    onClick={() => handleEnactFork('shadow_compromise')}
                    className="min-h-[44px] px-3 rounded-lg border border-[#E0A43E]/50 bg-[#1D160B] hover:border-[#FCD34D] disabled:opacity-40 text-xs font-semibold text-[#FDE68A] text-left"
                  >
                    <div className="font-bold">Shadow Compromise (Tier 15+)</div>
                    <div className="text-[11px] text-[#FDE68A]/80 truncate">
                      {selectedMeta.compromiseTitle}
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid="divergence-fork-fracture"
                    disabled={
                      !gateSummary.canEnactCanonFork ||
                      selectedThread.progress < 65 ||
                      selectedThread.forkChoice === 'fracture_open'
                    }
                    onClick={() => handleEnactFork('fracture_open')}
                    className="min-h-[44px] px-3 rounded-lg border border-[#F43F5E]/50 bg-[#1E0F16] hover:border-[#FDA4AF] disabled:opacity-40 text-xs font-semibold text-[#FECDD3] text-left"
                  >
                    <div className="font-bold">Fracture Canon (Tier 15+)</div>
                    <div className="text-[11px] text-[#FDA4AF]/80 truncate">
                      {selectedMeta.fractureTitle}
                    </div>
                  </button>
                </div>
              </div>
            </section>

            {/* Live World Effects & Recent Catalysts */}
            {(worldEffects.activeModifiers.length > 0 || recentGameplayDeeds.length > 0) && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <section className="rounded-xl border border-white/10 bg-[#0D1420] p-3.5 space-y-2">
                  <h3 className="text-xs font-semibold text-[#E2EAF4]">Active World Modifiers</h3>
                  {worldEffects.activeModifiers.length === 0 ? (
                    <p className="text-xs text-[#8FA0B5]">
                      No active ripple modifiers yet. Sign a Regional Compact or enact a Fork to shift annual dividends, heat, and stability.
                    </p>
                  ) : (
                    <ul className="space-y-1 text-xs text-[#CBD5E1]">
                      {worldEffects.activeModifiers.map((mod) => (
                        <li key={mod}>{mod}</li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="rounded-xl border border-white/10 bg-[#0D1420] p-3.5 space-y-2">
                  <h3 className="text-xs font-semibold text-[#E2EAF4]">Recent Causal Catalysts</h3>
                  {recentGameplayDeeds.length === 0 ? (
                    <p className="text-xs text-[#8FA0B5]">
                      Elections, laws, conquests, heists, Force trials, careers, and Lore hearings log here automatically.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 text-xs">
                      {recentGameplayDeeds.map((d) => (
                        <li key={d.id} className="text-[#CBD5E1]">
                          <span className="font-mono tabular-nums text-[11px] text-[#7DD3FC]">
                            {formatGalacticYear(d.year)} · {SOURCE_LABELS[d.source] ?? d.source} (+{d.pressureDelta}%)
                          </span>{' '}
                          — {d.summary}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            )}

            {/* 18-Thread Directory */}
            <section className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#F8FAFC]">
                  All 18 Historical Currents
                </h3>
                <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0D1420] border border-white/10">
                  <button
                    type="button"
                    onClick={() => setActiveCategory('all')}
                    className={`min-h-[36px] px-2.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                      activeCategory === 'all'
                        ? 'bg-[#1A2940] text-[#F8FAFC]'
                        : 'text-[#8FA0B5] hover:text-[#E2EAF4]'
                    }`}
                  >
                    All ({categoryCounts.all})
                  </button>
                  {DIVERGENCE_THREAD_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategory(cat.id)}
                      className={`min-h-[36px] px-2.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                        activeCategory === cat.id
                          ? 'bg-[#1A2940] text-[#F8FAFC]'
                          : 'text-[#8FA0B5] hover:text-[#E2EAF4]'
                      }`}
                    >
                      {cat.label} ({categoryCounts[cat.id]})
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {visibleThreads.map((th) => {
                  const meta = DIVERGENCE_THREAD_META.find((m) => m.id === th.id);
                  const isSelected = th.id === selectedThread.id;
                  return (
                    <button
                      key={th.id}
                      type="button"
                      data-testid={`thread-row-${th.id}`}
                      onClick={() => setSelectedThreadId(th.id)}
                      className={`min-h-[56px] rounded-xl border p-3 text-left transition-colors space-y-1.5 ${
                        isSelected
                          ? 'border-[#38BDF8] bg-[#102033]'
                          : 'border-white/10 bg-[#0D1420] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#F8FAFC] truncate">{th.label}</span>
                        <span className="font-mono tabular-nums text-[#CBD5E1] shrink-0">
                          {th.progress}% · {th.stage}
                        </span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${th.progress}%`,
                            backgroundColor: meta?.accentHex ?? '#38BDF8',
                          }}
                        />
                      </div>
                      <div className="text-[11px] text-[#8FA0B5] truncate">
                        {th.forkChoice
                          ? `Forked: ${th.forkChoice.replace('_', ' ')}`
                          : th.regionalCompactYear != null
                            ? `Regional Compact active (${formatGalacticYear(th.regionalCompactYear)})`
                            : (th.counterPressure ?? 0) >= 20
                              ? `Counter-pressure ${th.counterPressure}%`
                              : th.domainSummary}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'flashpoints' && (
          <FlashpointsAndSplintersPane
            state={state}
            catalog={catalog}
            onCommit={commitHubState}
            onFeedback={setFeedback}
          />
        )}

        {activeTab === 'oracle' && (
          <LoreOraclePane
            state={state}
            catalog={catalog}
            selectedThreadId={selectedThread.id}
            onCommit={commitHubState}
            onFeedback={setFeedback}
          />
        )}

        {activeTab === 'timelines' && (
          <div className="rounded-xl border border-white/10 bg-[#0D1420] p-3">
            <ButterflyTimelinesPane life={state} inline />
          </div>
        )}
      </div>
    </div>
  );
};

interface CanonDivergenceModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  initialTab?: DivergenceHubTabId;
  onCommitState?: (nextState: CharacterState, toastMsg?: string) => void;
  onOpenLocalLoreMaster?: () => void;
  breadcrumbBar?: React.ReactNode;
  onClose: () => void;
}

export const CanonDivergenceModal: React.FC<CanonDivergenceModalProps> = ({
  open,
  state,
  catalog,
  initialTab = 'threads',
  onCommitState,
  onOpenLocalLoreMaster,
  breadcrumbBar,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Unified Divergence Hub"
    >
      <CanonDivergenceView
        state={state}
        catalog={catalog}
        initialTab={initialTab}
        onCommitState={onCommitState}
        onOpenLocalLoreMaster={onOpenLocalLoreMaster}
        breadcrumbBar={breadcrumbBar}
        onClose={onClose}
      />
    </div>
  );
};
