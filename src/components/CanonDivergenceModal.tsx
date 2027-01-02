import {HistoricalTimelineContext} from './HistoricalTimelineContext';
import {historicalApexGate} from '../engine/governance/historicalAuthority';
import {regionalCompactLock} from '../engine/divergence/signals';
import {previewReactiveApexFork} from '../engine/divergence/forks';
import {apexMandate} from '../engine/divergence/apex';
import { StoryDirectorArchive } from './StoryDirectorArchive';
import { localTimelineShock,threadExistsInEra } from '../engine/divergence/context';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  GitBranch,
  History,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  CharacterState,
  DivergenceForkChoice,
  DivergenceThreadCategory,
  DivergenceThreadId,
  GameCatalog,
  LoreMasterHearingMode,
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
  steerDivergenceLock,
} from '../engine/divergenceEngine';
import {
  buildLiveRippleTrace,
  type DivergencePreviewAction,
  type LiveRipplePulse,
} from '../engine/divergenceRippleTrace';
import {
  buildDivergenceNarrationScript,
  getLoreMasterModeStatuses,
  speakLocalHolocronNarration,
  stopLocalHolocronNarration,
} from '../engine/localLoreMaster';
import { playDatapadTone } from '../engine/sound';
import { CausalWebGraph } from './divergence/CausalWebGraph';
import { FlashpointsAndSplintersPane } from './divergence/FlashpointsAndSplintersPane';
import { LoreOraclePane } from './divergence/LoreOraclePane';
import { ButterflyTimelinesPane } from './Butterfly';

export type DivergenceHubTabId = 'threads' | 'flashpoints' | 'oracle' | 'timelines';

const ORACLE_MODE_PRIORITY: LoreMasterHearingMode[] = [
  'divergence_oracle',
  'senate_floor',
  'jedi_council',
  'cantina_rumor',
];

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
  const { commitState,latestStateRef } = useGameState();
  const [activeTab, setActiveTab] = useState<DivergenceHubTabId>(initialTab);
  const [activeCategory, setActiveCategory] = useState<DivergenceThreadCategory | 'all'>('all');
  const [speaking, setSpeaking] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Centralized cross-linked live ripple tracing state
  const divState = useMemo(() => ensureReactiveDivergenceState(state), [state]);
  const pinnedThreads = useMemo(
    () => getPinnedActiveThreads(divState.threads, 3),
    [divState.threads]
  );
  const [selectedThreadId, setSelectedThreadId] = useState<DivergenceThreadId>(
    () => pinnedThreads[0]?.id ?? divState.threads[0].id
  );
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  const [previewAction, setPreviewAction] = useState<DivergencePreviewAction | null>(null);
  const [previewFlashpointId, setPreviewFlashpointId] = useState<string | null>(null);
  const [recentPulse, setRecentPulse] = useState<LiveRipplePulse | null>(null);

  // Shared Lore Oracle draft state so typing previews ripples live on the Causal Web
  const oracleStatuses = useMemo(
    () => getLoreMasterModeStatuses(state, catalog),
    [state, catalog]
  );
  const [oracleMode, setOracleMode] = useState<LoreMasterHearingMode>(
    () => ORACLE_MODE_PRIORITY.find((m) => oracleStatuses[m].allowed) ?? 'divergence_oracle'
  );
  const [oracleThreadOverride, setOracleThreadOverride] = useState<DivergenceThreadId | 'auto'>(
    'auto'
  );
  const [draftOraclePrompt, setDraftOraclePrompt] = useState('');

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

  // Live Ripple Trace Snapshot shared across Graph, Thread Inspector, Flashpoints & Lore Oracle
  const liveTrace = useMemo(
    () =>
      buildLiveRippleTrace(state, catalog, {
        selectedThreadId,
        focusedNodeId,
        draftOraclePrompt,
        draftOracleMode: oracleMode,
        draftOracleThreadOverride: oracleThreadOverride,
        previewAction,
        previewFlashpointId,
        recentPulse,
      }),
    [
      state,
      catalog,
      selectedThreadId,
      focusedNodeId,
      draftOraclePrompt,
      oracleMode,
      oracleThreadOverride,
      previewAction,
      previewFlashpointId,
      recentPulse,
    ]
  );

  const selectedThread = useMemo(
    () => divState.threads.find((t) => t.id === selectedThreadId) ?? divState.threads[0],
    [divState.threads, selectedThreadId]
  );
  const selectedEraAvailable=threadExistsInEra(selectedThread.id,state.eraId);
  const selectedSettledThisYear=selectedThread.forkYear===state.currentYear;
  const selectedMeta = useMemo(
    () =>
      DIVERGENCE_THREAD_META.find((m) => m.id === selectedThread.id) ?? DIVERGENCE_THREAD_META[0],
    [selectedThread.id]
  );
  const counterThread = useMemo(
    () => divState.threads.find((t) => t.id === selectedMeta.counterThreadId),
    [divState.threads, selectedMeta.counterThreadId]
  );

  const totalAnnualDividend = bonusSummary.annualDividend + worldEffects.annualRippleDividend;
  const splinterCount = divState.splinters?.length ?? 0;
  const unlimitedAp = Boolean(state.sandboxRules?.unlimitedActions);
  const apex=apexMandate(gateSummary.rankTier);
  const historicalAuthority=historicalApexGate(state,catalog);
  const apexPreviews=apex?(['stabilize_canon','shadow_compromise','fracture_open'] as const).map(choice=>({choice,preview:previewReactiveApexFork(state,catalog,selectedThread.id,choice)})):[];
  const signed=(n:number)=>n>0?'+'+n:String(n);
  const steerLock=steerDivergenceLock(state,catalog,selectedThread.id);
  const compactLock=regionalCompactLock(state,catalog,selectedThread.id);
  const steeredThisYear = (!unlimitedAp||apex!=null) && divState.lastManeuverYear === state.currentYear;

  const commitHubState = (nextState: CharacterState, message: string) => {
    setFeedback(message);
    if (onCommitState) {
      onCommitState(nextState, message);
    } else {
      commitState(nextState);
    }
  };

  const handleSelectThread = (threadId: DivergenceThreadId) => {
    setSelectedThreadId(threadId);
    setFocusedNodeId(`th_${threadId}`);
    setPreviewFlashpointId(null);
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
    const latest=latestStateRef.current;if(!latest||latest!==state){setFeedback('This timeline changed. Review the current thread.');return;}
    const res = steerDivergenceThread(latest, catalog, selectedThread.id);
    if (res.success) {
      playDatapadTone('confirm');
      setPreviewAction(null);
      setRecentPulse({
        id: `pulse_steer_${selectedThread.id}_${Date.now()}`,
        kind: 'steer',
        label: `Thread Steered · ${selectedThread.label}`,
        summary: res.message,
        threadId: selectedThread.id,
        deltaText: signed((ensureReactiveDivergenceState(res.state).threads.find(t=>t.id===selectedThread.id)?.progress??selectedThread.progress)-selectedThread.progress)+' pressure',
      });
      commitHubState(res.state, res.message);
    } else {
      playDatapadTone('alert');
      setFeedback(res.message);
    }
  };

  const handleRegionalCompact = () => {
    const latest=latestStateRef.current;if(!latest||latest!==state){setFeedback('This timeline changed. Review the current thread.');return;}
    const res = enactRegionalCompact(latest,catalog,selectedThread.id);
    if (res.success) {
      playDatapadTone('holonet');
      setPreviewAction(null);
      setRecentPulse({
        id: `pulse_cmp_${selectedThread.id}_${Date.now()}`,
        kind: 'compact',
        label: `Regional Compact · ${selectedThread.label}`,
        summary: res.message,
        threadId: selectedThread.id,
      });
      commitHubState(res.state, res.message);
    } else {
      playDatapadTone('alert');
      setFeedback(res.message);
    }
  };

  const handleEnactFork = (choice: DivergenceForkChoice) => {
    const latest=latestStateRef.current;if(!latest||latest!==state){setFeedback('This timeline changed. Review the current terms.');return;}
    const res = enactReactiveDivergenceFork(latest,catalog,selectedThread.id,choice);
    if (res.success) {
      playDatapadTone('holonet');
      setPreviewAction(null);
      setRecentPulse({
        id: `pulse_fork_${selectedThread.id}_${Date.now()}`,
        kind: 'fork',
        label: `Canon Fork · ${selectedThread.label}`,
        summary: res.message,
        threadId: selectedThread.id,
      });
      commitHubState(res.state, res.message);
    } else {
      playDatapadTone('alert');
      setFeedback(res.message);
    }
  };

  const tabs: Array<{ id: DivergenceHubTabId; label: string; count?: string }> = [
    { id: 'threads', label: 'Command Hub' },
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

  const showLiveTracer = activeTab !== 'timelines';

  return (
    <div
      data-testid={inline ? 'canon-divergence-inline' : 'canon-divergence-observatory'}
      className={
        inline
          ? 'w-full flex flex-col rounded-2xl border border-white/10 bg-[#0A1018] text-white overflow-hidden'
          : 'datapad-sheet-card w-full max-w-6xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-white/10 bg-[#0A1018] text-white overflow-hidden pb-safe-bottom'
      }
    >
      {!inline && <SheetGrabHandle className="bg-[#0D1420]" onDismiss={onClose} />}
      {breadcrumbBar}
      <HistoricalTimelineContext state={state} catalog={catalog} showHistorical/>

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
              <span>
                {gateSummary.authorityTierLabel} (Tier {gateSummary.rankTier})
              </span>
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

        {/* Centralized View Switcher */}
        <div
          role="tablist"
          aria-label="Divergence Hub views"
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
        <section className="rounded-xl border border-sky-300/20 bg-[#0D1420] p-4 space-y-2" data-testid="divergence-personal-context">
          <h3 className="text-sm font-semibold text-[#E2EAF4]">Your place in history</h3>
          <p className="text-xs text-[#CBD5E1]">{gateSummary.scopeLabel} influence · {catalog.jobs.find(j=>j.id===state.currentJobId)?.title??'Private citizen'} · {catalog.planets.find(p=>p.id===state.currentPlanetId)?.name??state.homeworld}</p>
          <p className="text-xs text-[#94A3B8]">Other institutions act independently. Your choices can affect your own circle; regional and galactic authority require the appropriate age and standing. Historical testimony appears in My Life when it connects to your character.</p>
          {localTimelineShock(state,state.currentPlanetId)&&<p className="text-xs text-[#7DD3FC]">Local timeline pressure: {localTimelineShock(state,state.currentPlanetId)?.label}. This enters the same market quote as household, job and company conditions.</p>}
          <StoryDirectorArchive state={state} historyOnly/>
        </section>
        {/* Shared Live Ripple Tracer (stays live across Command Hub, Flashpoints, and Lore Oracle) */}
        {showLiveTracer && (
          <CausalWebGraph
            state={state}
            catalog={catalog}
            selectedThreadId={selectedThread.id}
            trace={liveTrace}
            recentPulse={recentPulse}
            onSelectThread={handleSelectThread}
            onFocusNode={setFocusedNodeId}
            onSelectFlashpoint={(fpId) => {
              setPreviewFlashpointId(fpId);
            }}
            onJumpToSplinters={() => {
              if (activeTab !== 'threads' && activeTab !== 'flashpoints') {
                setActiveTab('flashpoints');
              }
            }}
          />
        )}

        {/* Centralized Command Hub: Threads + Lore Oracle + Flashpoints & Splinters + Live Ripple Ledger */}
        {activeTab === 'threads' && (
          <div className="space-y-5" data-testid="divergence-threads-pane">
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
              {/* Left 7 Columns: Thread Command Deck + Live Lore Oracle */}
              <div className="xl:col-span-7 space-y-4 min-w-0">
                {/* Selected Thread Command Inspector */}
                <section
                  data-testid="divergence-thread-inspector"
                  className="rounded-xl border border-white/10 bg-[#0D1420] p-4 space-y-3.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-xs text-[#8FA0B5]">
                        Focused Current · {selectedMeta.category} · Branch target:{' '}
                        <span className="text-[#CBD5E1]">{selectedMeta.branchName}</span>
                      </div>
                      <h3 className="text-base font-bold text-[#F8FAFC]">
                        {selectedThread.label}
                      </h3>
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

                  {!selectedEraAvailable&&<p className="text-xs text-amber-200" data-testid="div-thread-era-lock">Archival current: this subject is outside the current era. You can inspect its record but not intervene.</p>}
                  {selectedSettledThisYear&&<p className="text-xs text-[#94A3B8]">This settlement was already decided this year.</p>}
                  {/* Opposing Counter-Thread Tension */}
                  {counterThread && (
                    <div className="rounded-lg border border-white/[0.08] bg-[#090E17] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-1.5 font-semibold text-[#FDA4AF]">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            Opposing current: {counterThread.label} (Counter-pressure{' '}
                            <span className="font-mono tabular-nums">
                              {counterThread.counterPressure ?? 0}%
                            </span>
                            )
                          </span>
                        </div>
                        <p className="text-[11px] text-[#94A3B8]">{selectedMeta.counterWarning}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectThread(counterThread.id)}
                        className="min-h-[44px] px-3 rounded-lg border border-white/15 bg-[#121D2D] hover:border-[#FDA4AF]/60 text-xs font-semibold text-[#E2EAF4] whitespace-nowrap shrink-0"
                      >
                        Trace Counter-Thread
                      </button>
                    </div>
                  )}

                  {/* Direct Maneuver & Fork Action Bar (hovering projects ripples live!) */}
                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-testid="divergence-steer-btn"
                        disabled={!!steerLock}
                        aria-describedby={steerLock?'historical-steer-lock':undefined}
                        onMouseEnter={() => setPreviewAction('steer')}
                        onMouseLeave={() => setPreviewAction(null)}
                        onFocus={() => setPreviewAction('steer')}
                        onBlur={() => setPreviewAction(null)}
                        onClick={handleSteerThread}
                        className="min-h-[44px] px-3 rounded-lg border border-[#38BDF8]/60 bg-[#0F2438] hover:border-[#7DD3FC] disabled:opacity-45 text-xs font-bold text-[#E0F2FE] whitespace-nowrap"
                      >
                        {steeredThisYear
                          ? 'Steered This Year'
                          : `Steer Thread (${unlimitedAp ? '0 AP' : '1 AP'})`}
                      </button>

                      <button
                        type="button"
                        data-testid="divergence-compact-btn"
                        disabled={!!compactLock}
                        aria-describedby={compactLock?'historical-compact-lock':undefined}
                        onMouseEnter={() => setPreviewAction('compact')}
                        onMouseLeave={() => setPreviewAction(null)}
                        onFocus={() => setPreviewAction('compact')}
                        onBlur={() => setPreviewAction(null)}
                        onClick={handleRegionalCompact}
                        className="min-h-[44px] px-3 rounded-lg border border-[#E0A43E]/60 bg-[#21180B] hover:border-[#FCD34D] disabled:opacity-45 text-xs font-bold text-[#FDE68A] whitespace-nowrap"
                      >
                        {selectedThread.regionalCompactYear != null
                          ? `Compact Signed (${formatGalacticYear(selectedThread.regionalCompactYear)})`
                          : 'Sign Regional Compact ('+(unlimitedAp?'0 AP':'1 AP')+')'}
                      </button>
                    </div>

                    {steerLock&&<p id="historical-steer-lock" className="text-xs text-[#CBD5E1]">Steer: {steerLock}</p>}{compactLock&&<p id="historical-compact-lock" className="text-xs text-[#CBD5E1]">Compact: {compactLock}</p>}
                    {apex&&<div className="rounded-lg border border-[#38BDF8]/30 p-3 text-xs text-[#BAE6FD]" data-testid="apex-mandate-preview">
                      <strong>Tier {apex.tier} · {apex.label}</strong><p data-testid="historical-apex-proof">Current-grade evidence: {historicalAuthority.count}/{historicalAuthority.required} distinct successful outcomes · {historicalAuthority.years}/{historicalAuthority.requiredYears} separate years · {historicalAuthority.substantial?'substantial work recorded':'substantial work required'}.</p>{historicalAuthority.lock&&<p className="text-[#F4D18C]">{historicalAuthority.lock}</p>}<p>Steering: up to +{apex.steer} pressure, +{apex.index} timeline index and −{apex.counter} opposing pressure. {apex.tier>=17?'Related threads may also respond.':''} One steering maneuver and one settlement per year.</p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-3">{apexPreviews.map(({choice,preview:p})=>p&&<div key={choice} className="rounded border border-white/10 p-2">
                        <strong className="block text-white">{choice==='stabilize_canon'?'Stabilize':choice==='shadow_compromise'?'Compromise':'Fracture'}</strong>
                        <p>{p.fee.toLocaleString()} cr · {p.actionCost} AP · {p.worldIds.length} worlds · {p.years} years</p>
                        <p>Immediate: stability {signed(p.immediate.stability)}, heat {signed(p.immediate.heat)}, standing {signed(p.immediate.standing)}, faction power {signed(p.immediate.power)}.</p>
                        <p>Timeline {signed(p.indexDelta)} · counter pressure {signed(p.counterDelta)}.</p>
                        <p>Annual influence (before global caps): stability {signed(p.yearly.stability)}, heat {signed(p.yearly.heat)}, standing {signed(p.yearly.standing)}; no personal dividend.</p>
                        {p.localEnabled?<p>Local market shock: wages {signed(p.local.pay)}%, living cost {signed(p.local.cost)}%, business {signed(p.local.business)}%, cargo {signed(p.local.cargo)}%.</p>:<p>Local market shocks disabled in this mode.</p>}
                        <p className="mt-1 text-[#94A3B8]">Worlds: {p.worldIds.map(id=>catalog.planets.find(w=>w.id===id)?.name??id).join(', ')||'No hydrated worlds'}. Reversal cooldown: {p.cooldown} years.</p>
                        {p.blocked&&<p className="mt-1 text-[#FDE68A]">{p.blocked}</p>}
                      </div>)}</div>
                    </div>}
                    {/* Tier 14 / 15 Three-Way Fork Controls */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 border-t border-white/[0.08]">
                      <button
                        type="button"
                        data-testid="divergence-fork-stabilize"
                        disabled={
                          apex? !apexPreviews[0]?.preview||!!apexPreviews[0].preview.blocked : !selectedEraAvailable || selectedSettledThisYear || !gateSummary.canStabilizeFork || selectedThread.progress < 65 || selectedThread.forkChoice === 'stabilize_canon'
                        }
                        onMouseEnter={() => setPreviewAction('stabilize')}
                        onMouseLeave={() => setPreviewAction(null)}
                        onFocus={() => setPreviewAction('stabilize')}
                        onBlur={() => setPreviewAction(null)}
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
                          !apexPreviews[1]?.preview||!!apexPreviews[1].preview.blocked
                        }
                        onMouseEnter={() => setPreviewAction('compromise')}
                        onMouseLeave={() => setPreviewAction(null)}
                        onFocus={() => setPreviewAction('compromise')}
                        onBlur={() => setPreviewAction(null)}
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
                          !apexPreviews[2]?.preview||!!apexPreviews[2].preview.blocked
                        }
                        onMouseEnter={() => setPreviewAction('fracture')}
                        onMouseLeave={() => setPreviewAction(null)}
                        onFocus={() => setPreviewAction('fracture')}
                        onBlur={() => setPreviewAction(null)}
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

                {/* Live Embedded Lore Oracle Console */}
                <section
                  aria-label="Live Lore Oracle Console"
                  className="rounded-xl border border-white/10 bg-[#0B121D] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                      <Compass className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                      <span>Lore Oracle &amp; Hearing Console</span>
                    </h3>
                    <span className="text-[11px] text-[#8FA0B5]">
                      Typing previews live ripples on the web above
                    </span>
                  </div>
                  <LoreOraclePane
                    state={state}
                    catalog={catalog}
                    selectedThreadId={selectedThread.id}
                    compact
                    draftPrompt={draftOraclePrompt}
                    onDraftPromptChange={setDraftOraclePrompt}
                    oracleMode={oracleMode}
                    onOracleModeChange={setOracleMode}
                    threadOverride={oracleThreadOverride}
                    onThreadOverrideChange={setOracleThreadOverride}
                    oraclePreview={liveTrace.oraclePreview}
                    onSelectThread={handleSelectThread}
                    onPulse={setRecentPulse}
                    onCommit={commitHubState}
                    onFeedback={setFeedback}
                  />
                </section>
              </div>

              {/* Right 5 Columns: Linked Flashpoints & Splinters + Unified Live Ripple Ledger */}
              <div className="xl:col-span-5 space-y-4 min-w-0">
                <section
                  aria-label="Linked Flashpoints and Splinters"
                  className="rounded-xl border border-white/10 bg-[#0B121D] p-4"
                >
                  <FlashpointsAndSplintersPane
                    state={state}
                    catalog={catalog}
                    compact
                    selectedThreadId={selectedThread.id}
                    highlightedFlashpointId={previewFlashpointId}
                    onSelectThread={handleSelectThread}
                    onHoverFlashpoint={setPreviewFlashpointId}
                    onPulse={setRecentPulse}
                    onCommit={commitHubState}
                    onFeedback={setFeedback}
                  />
                </section>

                {/* Unified Live Ripple Ledger & World Modifiers */}
                <section
                  data-testid="divergence-live-ledger"
                  className="rounded-xl border border-white/10 bg-[#0D1420] p-4 space-y-3"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                      <History className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                      <span>Live Ripple Trace Ledger</span>
                    </h3>
                    <span className="font-mono tabular-nums text-[11px] text-[#8FA0B5]">
                      {liveTrace.ledger.length} tracked
                    </span>
                  </div>

                  {worldEffects.activeModifiers.length > 0 && (
                    <div className="rounded-lg border border-white/[0.08] bg-[#090E17] p-2.5 space-y-1">
                      <div className="text-[11px] font-semibold text-[#7DD3FC]">
                        Active World Modifiers
                      </div>
                      <ul className="space-y-0.5 text-xs text-[#CBD5E1]">
                        {worldEffects.activeModifiers.map((mod) => (
                          <li key={mod}>{mod}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {liveTrace.ledger.length === 0 ? (
                    <p className="text-xs text-[#8FA0B5]">
                      Story decisions, Lore Oracle hearings, Regional Compacts, and Canon Flashpoints trace here automatically.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                      {liveTrace.ledger.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectThread(item.threadId)}
                          className={`w-full min-h-[44px] rounded-lg border p-2.5 text-left transition-colors ${
                            item.threadId === selectedThread.id
                              ? 'border-[#38BDF8]/45 bg-[#102033]'
                              : 'border-white/[0.08] bg-[#0A1019] hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-[#E2EAF4] truncate">
                              {item.sourceLabel} · {item.title}
                            </span>
                            <span className="font-mono tabular-nums text-[#7DD3FC] shrink-0">
                              {item.deltaLabel ??
                                (item.year != null ? formatGalacticYear(item.year) : 'Active')}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#94A3B8] truncate mt-0.5">
                            {item.detail}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>

            {/* All 18 Historical Currents Directory */}
            <section className="space-y-2.5 pt-2 border-t border-white/[0.08]">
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

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                {visibleThreads.map((th) => {
                  const meta = DIVERGENCE_THREAD_META.find((m) => m.id === th.id);
                  const isSelected = th.id === selectedThread.id;
                  return (
                    <button
                      key={th.id}
                      type="button"
                      data-testid={`thread-row-${th.id}`}
                      onClick={() => handleSelectThread(th.id)}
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

        {/* Focused Full-Width Flashpoints & Splinters View */}
        {activeTab === 'flashpoints' && (
          <FlashpointsAndSplintersPane
            state={state}
            catalog={catalog}
            selectedThreadId={selectedThread.id}
            highlightedFlashpointId={previewFlashpointId}
            onSelectThread={handleSelectThread}
            onHoverFlashpoint={setPreviewFlashpointId}
            onPulse={setRecentPulse}
            onCommit={commitHubState}
            onFeedback={setFeedback}
          />
        )}

        {/* Focused Full-Width Lore Oracle & Chronicle Plate Studio */}
        {activeTab === 'oracle' && (
          <LoreOraclePane
            state={state}
            catalog={catalog}
            selectedThreadId={selectedThread.id}
            draftPrompt={draftOraclePrompt}
            onDraftPromptChange={setDraftOraclePrompt}
            oracleMode={oracleMode}
            onOracleModeChange={setOracleMode}
            threadOverride={oracleThreadOverride}
            onThreadOverrideChange={setOracleThreadOverride}
            oraclePreview={liveTrace.oraclePreview}
            onSelectThread={handleSelectThread}
            onPulse={setRecentPulse}
            onCommit={commitHubState}
            onFeedback={setFeedback}
          />
        )}

        {/* Alternate Timelines Archive */}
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
      aria-label="Centralized Divergence Hub"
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
