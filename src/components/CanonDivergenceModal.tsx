import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  GitBranch,
  Lock,
  Radio,
  Sparkles,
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
} from '../engine/types';
import {
  formatGalacticYear,
  getCanonDivergenceBonusSummary,
  getCanonFlashpointsForCharacter,
  triggerCanonDivergence,
} from '../engine/engine';
import {
  DIVERGENCE_THREAD_CATEGORIES,
  DIVERGENCE_THREAD_META,
  enactReactiveDivergenceFork,
  ensureReactiveDivergenceState,
  filterThreadsByCategory,
  getPinnedActiveThreads,
  getReactiveDivergenceGateSummary,
  getThreadCategoryCounts,
  getThreadCategoryForId,
} from '../engine/divergenceEngine';
import {
  buildDivergenceNarrationScript,
  consultLoreMasterOnDivergence,
  getLoreMasterStrategicForecast,
  speakLocalHolocronNarration,
  stopLocalHolocronNarration,
} from '../engine/localLoreMaster';
import { playDatapadTone } from '../engine/sound';

interface CanonDivergenceViewProps {
  state: CharacterState;
  catalog: GameCatalog;
  inline?: boolean;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onOpenLocalLoreMaster?: () => void;
  onClose?: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const CanonDivergenceView: React.FC<CanonDivergenceViewProps> = ({
  state,
  catalog,
  inline = false,
  onCommitState,
  onOpenLocalLoreMaster,
  onClose,
  breadcrumbBar,
}) => {
  const [notice, setNotice] = useState<string | null>(null);
  const [oracleInput, setOracleInput] = useState('');
  const [oracleThread, setOracleThread] = useState<DivergenceThreadId | 'auto'>('auto');
  const [activeCategory, setActiveCategory] = useState<DivergenceThreadCategory | 'all'>('all');
  const [flashpointScope, setFlashpointScope] = useState<'era' | 'all'>('era');
  const [speaking, setSpeaking] = useState(false);

  const flashpoints = useMemo(
    () => getCanonFlashpointsForCharacter(state, catalog),
    [state, catalog]
  );
  const eraFlashpoints = useMemo(
    () => flashpoints.filter((fp) => fp.eraMatches || fp.enacted),
    [flashpoints]
  );
  const visibleFlashpoints = useMemo(() => {
    if (flashpointScope === 'all' || eraFlashpoints.length === 0) return flashpoints;
    return eraFlashpoints;
  }, [flashpointScope, eraFlashpoints, flashpoints]);
  const bonusSummary = useMemo(() => getCanonDivergenceBonusSummary(state), [state]);
  const divState = useMemo(() => ensureReactiveDivergenceState(state), [state]);
  const gateSummary = useMemo(
    () => getReactiveDivergenceGateSummary(state, catalog),
    [state, catalog]
  );
  const forecast = useMemo(
    () => getLoreMasterStrategicForecast(state, catalog),
    [state, catalog]
  );
  const narrationScript = useMemo(
    () => buildDivergenceNarrationScript(state, catalog),
    [state, catalog]
  );
  const pinnedThreads = useMemo(
    () => getPinnedActiveThreads(divState.threads, 3),
    [divState.threads]
  );
  const categoryCounts = useMemo(
    () => getThreadCategoryCounts(divState.threads),
    [divState.threads]
  );
  const visibleThreads = useMemo(
    () => filterThreadsByCategory(divState.threads, activeCategory),
    [divState.threads, activeCategory]
  );
  const quickOraclePrompts = useMemo(() => {
    const pool =
      activeCategory === 'all'
        ? [
            DIVERGENCE_THREAD_META.find((m) => m.id === 'lost_jedi_archives')?.quickPrompt,
            DIVERGENCE_THREAD_META.find((m) => m.id === 'forbidden_sith_archives')?.quickPrompt,
            DIVERGENCE_THREAD_META.find((m) => m.id === 'hapes_corellian_fringe')?.quickPrompt,
            DIVERGENCE_THREAD_META.find((m) => m.id === 'warlord_splinter_factions')?.quickPrompt,
            DIVERGENCE_THREAD_META.find((m) => m.id === 'fringe_corsair_armadas')?.quickPrompt,
            DIVERGENCE_THREAD_META.find((m) => m.id === 'ancient_fringe_enclaves')?.quickPrompt,
          ].filter((p): p is string => Boolean(p))
        : DIVERGENCE_THREAD_META.filter((m) => m.category === activeCategory).map(
            (m) => m.quickPrompt
          );
    return pool;
  }, [activeCategory]);

  useEffect(() => {
    return () => {
      stopLocalHolocronNarration();
    };
  }, []);

  const handleEnact = (flashpointId: string) => {
    const res = triggerCanonDivergence(state, catalog, flashpointId);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('holonet');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  const handleConsultOracle = (promptOverride?: string) => {
    const speech = (promptOverride ?? oracleInput).trim();
    const res = consultLoreMasterOnDivergence(state, catalog, speech, oracleThread);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('holonet');
      setOracleInput('');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  const handleFork = (threadId: DivergenceThreadId, forkChoice: DivergenceForkChoice) => {
    const res = enactReactiveDivergenceFork(state, catalog, threadId, forkChoice);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('hyperspace');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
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
      playDatapadTone('holonet');
    } else {
      setNotice('Offline speech synthesis unavailable here; check Holocron briefing text.');
    }
  };

  return (
    <div
      data-testid={inline ? 'canon-divergence-inline' : undefined}
      className={
        inline
          ? 'w-full flex flex-col rounded-2xl border border-[#2A3B52] bg-[#0B111A] text-white overflow-hidden'
          : 'w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#2A3B52] bg-[#0B111A] text-white overflow-hidden'
      }
    >
      {breadcrumbBar}
      <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono-tabular text-[11px] text-[#7DD3FC] truncate">
            {divState.timelineBranchTitle} · {divState.divergenceIndex}% Divergence · +
            {bonusSummary.annualDividend.toLocaleString()} cr/yr
          </div>
          <h2 className="font-display text-lg font-bold tracking-wide text-white truncate">
            Reactive Divergence Engine & Flashpoints
          </h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onOpenLocalLoreMaster && (
            <button
              type="button"
              data-testid="divergence-open-lore-master-btn"
              onClick={onOpenLocalLoreMaster}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/45 bg-[#0E2236] px-3 text-xs font-semibold text-[#BAE6FD] hover:bg-[#16314B]"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Consult Lore Master</span>
              <span className="sm:hidden">Lore AI</span>
            </button>
          )}
          {!inline && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Canon Divergence Nexus"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      <div
        className={
          inline
            ? 'p-4 sm:p-5 space-y-4'
            : 'flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-4 sm:p-5 space-y-4'
        }
      >
        {/* Local AI Lore Master Reactive Oracle Box */}
        <section className="rounded-xl border border-[#23354C] bg-gradient-to-br from-[#101A2B] to-[#0B1018] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono-tabular text-[10px] uppercase text-[#7DD3FC]">
                Local AI Lore Master × Causal Engine · Age {gateSummary.age} · Tier {gateSummary.rankTier} ({gateSummary.scopeLabel})
              </div>
              <div className="text-xs font-bold text-white">
                {divState.timelineBranchTitle} ({divState.divergenceIndex}%)
              </div>
              <div className="text-[11px] text-[#94A3B8] mt-0.5">{gateSummary.authorityNotice}</div>
            </div>
            <button
              type="button"
              onClick={handleToggleNarration}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#29405C] bg-[#0F1B2B] px-2.5 text-[11px] font-semibold text-[#BAE6FD]"
            >
              {speaking ? (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-[#FCA5A5]" aria-hidden="true" />
                  <span>Stop Audio</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
                  <span>Holocron Audio</span>
                </>
              )}
            </button>
          </div>

          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#E0A43E] transition-all"
              style={{ width: `${divState.divergenceIndex}%` }}
            />
          </div>

          <div
            data-testid="divergence-strategic-forecast"
            className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]"
          >
            <div className="rounded-lg border border-white/[0.08] bg-[#0A1019] px-2.5 py-2">
              <span className="font-mono-tabular text-[10px] uppercase text-[#FCD34D]">
                Counter-Current: {forecast.counterThread.label}
              </span>
              <p className="text-[#94A3B8] mt-0.5 leading-snug">{forecast.counterThread.warning}</p>
            </div>
            <div className="rounded-lg border border-white/[0.08] bg-[#0A1019] px-2.5 py-2">
              <span className="font-mono-tabular text-[10px] uppercase text-[#7DD3FC]">
                Recommended Move{forecast.nearestFlashpoint ? ` · ${forecast.nearestFlashpoint.title}` : ''}
              </span>
              <p className="text-[#CBD5E1] mt-0.5 leading-snug">{forecast.recommendedNextStep}</p>
            </div>
          </div>

          {!gateSummary.canConsultOracle && (
            <div
              data-testid="divergence-oracle-lock-banner"
              className="rounded-lg border border-[#EF4444]/40 bg-[#1B0F14] px-3 py-2 text-[11px] text-[#FCA5A5] flex items-center gap-2"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{gateSummary.authorityNotice}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              data-testid="divergence-oracle-input"
              value={oracleInput}
              disabled={!gateSummary.canConsultOracle}
              onChange={(e) => setOracleInput(e.target.value)}
              placeholder="Issue directive or ask Lore Master how history shifts..."
              className="flex-1 min-h-[44px] rounded-xl border border-[#27384F] bg-[#080D15] px-3 text-xs text-white placeholder-[#64748B] focus:border-[#38BDF8] focus:outline-none disabled:opacity-50"
            />
            <select
              aria-label="Target Causal Thread"
              value={oracleThread}
              disabled={!gateSummary.canConsultOracle}
              onChange={(e) => setOracleThread(e.target.value as DivergenceThreadId | 'auto')}
              className="min-h-[44px] rounded-xl border border-[#27384F] bg-[#080D15] px-2.5 text-xs text-[#CBD5E1] disabled:opacity-50"
            >
              <option value="auto">Auto Thread</option>
              {DIVERGENCE_THREAD_CATEGORIES.map((cat) => (
                <optgroup key={cat.id} label={cat.fullLabel}>
                  {DIVERGENCE_THREAD_META.filter((t) => t.category === cat.id).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <button
              type="button"
              data-testid="divergence-oracle-submit"
              disabled={!gateSummary.canConsultOracle}
              onClick={() => handleConsultOracle()}
              className="min-h-[44px] rounded-xl bg-[#38BDF8] px-4 text-xs font-bold text-[#071018] hover:bg-[#5CD0FF] shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Shift Timeline
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {quickOraclePrompts.map((q) => (
              <button
                key={q}
                type="button"
                disabled={!gateSummary.canConsultOracle}
                onClick={() => handleConsultOracle(q)}
                className="min-h-[36px] rounded-lg border border-[#243449] bg-[#101824] px-2.5 text-[10px] text-[#CBD5E1] hover:border-[#38BDF8]/55 hover:text-white text-left disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {q.slice(0, 50)}…
              </button>
            ))}
          </div>
        </section>

        {notice && (
          <div
            data-testid="canon-divergence-notice"
            className="rounded-xl border border-[#38BDF8]/45 bg-[#0C1D2E] px-3.5 py-2.5 text-xs text-[#BAE6FD]"
          >
            {notice}
          </div>
        )}

        {/* Galactic Historical Threads: Pinned Top Active + Category Filter Bar */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold tracking-wide text-[#CBD5E1]">
              {divState.threads.length} Galactic Historical Threads
            </h3>
            <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
              65%+ unlocks 3-Way Fork
            </span>
          </div>

          {/* Pinned Top Active Threads Strip */}
          <div
            data-testid="divergence-pinned-threads"
            className="rounded-xl border border-[#243449] bg-[#0B121C] p-2.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
              <span className="font-semibold text-[#CBD5E1]">Pinned Top Active Threads</span>
              <span className="font-mono-tabular">Tap to focus</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {pinnedThreads.map((t) => {
                const meta = DIVERGENCE_THREAD_META.find((m) => m.id === t.id)!;
                const catMeta = DIVERGENCE_THREAD_CATEGORIES.find((c) => c.id === meta.category);
                const ready = t.progress >= 65 && t.forkChoice === null;
                return (
                  <button
                    key={t.id}
                    type="button"
                    data-testid={`divergence-pinned-${t.id}`}
                    onClick={() => {
                      playDatapadTone('nav');
                      setOracleThread(t.id);
                      setActiveCategory(meta.category);
                    }}
                    className={`min-h-[48px] rounded-lg border px-2.5 py-2 text-left transition-colors ${
                      ready
                        ? 'border-[#E0A43E]/65 bg-[#1B170D]'
                        : 'border-white/[0.08] bg-[#0E1623] hover:border-[#38BDF8]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-white truncate">
                        {t.label}
                      </span>
                      <span
                        className={`font-mono-tabular text-[11px] font-bold shrink-0 ${
                          ready ? 'text-[#FDE68A]' : 'text-[#7DD3FC]'
                        }`}
                      >
                        {t.progress}%
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[10px] font-mono-tabular text-[#94A3B8]">
                      <span className="truncate">
                        {catMeta?.label ?? meta.category} · {ready ? 'Fork Ready' : t.stage}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Category Filter Controls (44px mobile touch targets) */}
          <div
            data-testid="divergence-category-filter"
            role="tablist"
            aria-label="Filter historical threads by galactic domain"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'all'}
              data-testid="divergence-filter-all"
              onClick={() => {
                playDatapadTone('nav');
                setActiveCategory('all');
              }}
              className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold font-mono-tabular whitespace-nowrap shrink-0 transition-colors ${
                activeCategory === 'all'
                  ? 'border-[#38BDF8] bg-[#0F2438] text-white'
                  : 'border-[#1E2B3B] bg-[#0C131E] text-[#94A3B8] hover:text-white'
              }`}
            >
              All ({categoryCounts.all})
            </button>
            {DIVERGENCE_THREAD_CATEGORIES.map((cat) => {
              const selected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-testid={`divergence-filter-${cat.id}`}
                  onClick={() => {
                    playDatapadTone('nav');
                    setActiveCategory(cat.id);
                  }}
                  className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold font-mono-tabular whitespace-nowrap shrink-0 transition-colors ${
                    selected
                      ? 'border-[#38BDF8] bg-[#0F2438] text-white'
                      : 'border-[#1E2B3B] bg-[#0C131E] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {cat.label} ({categoryCounts[cat.id]})
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {visibleThreads.map((t) => {
              const meta = DIVERGENCE_THREAD_META.find((m) => m.id === t.id)!;
              const catMeta = DIVERGENCE_THREAD_CATEGORIES.find(
                (c) => c.id === getThreadCategoryForId(t.id)
              );
              const canFork = t.progress >= 65 && t.forkChoice === null;
              return (
                <div
                  key={t.id}
                  data-testid={`divergence-thread-${t.id}`}
                  className={`rounded-xl border p-3 space-y-2 ${
                    t.stage === 'fractured'
                      ? 'border-[#4EBA87]/55 bg-[#0D1E19]'
                      : canFork
                        ? 'border-[#E0A43E]/60 bg-[#151822]'
                        : 'border-[#1E2B3B] bg-[#0D131D]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white">{t.label}</div>
                      <div className="text-[10px] font-mono-tabular text-[#94A3B8] mt-0.5">
                        {catMeta?.fullLabel ?? meta.category} · {canFork ? 'Fork Ready' : t.stage}
                      </div>
                      <div className="text-[11px] text-[#94A3B8] line-clamp-2 mt-1">
                        {t.keynoteShift}
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-[#7DD3FC] shrink-0">
                      {t.progress}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${t.progress}%`,
                        backgroundColor: meta.accentHex,
                      }}
                    />
                  </div>
                  {t.forkChoice ? (
                    <div className="text-[10px] font-mono-tabular text-[#6EE7B7]">
                      Locked Fork: {t.forkChoice.replace('_', ' ')} · {t.forkYear ? formatGalacticYear(t.forkYear) : 'Active'}
                    </div>
                  ) : canFork ? (
                    <div className="space-y-1.5 pt-1">
                      {!gateSummary.canEnactCanonFork && (
                        <div className="text-[10px] font-mono-tabular text-[#FCA5A5] flex items-center gap-1">
                          <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>
                            {gateSummary.canStabilizeFork
                              ? 'Sector Tier 12+: Stabilize unlocked · Canon Fracture requires Tier 14+'
                              : 'Requires Tier 12+ (Stabilize) / Tier 14+ (Canon Fracture)'}
                          </span>
                        </div>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          data-testid={`fork-fracture-${t.id}`}
                          disabled={!gateSummary.canEnactCanonFork}
                          onClick={() => handleFork(t.id, 'fracture_open')}
                          className="min-h-[40px] rounded-lg bg-[#E0A43E] px-2.5 text-[11px] font-bold text-[#090D12] disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Fracture Open (T14+)
                        </button>
                        <button
                          type="button"
                          data-testid={`fork-compromise-${t.id}`}
                          disabled={!gateSummary.canEnactCanonFork}
                          onClick={() => handleFork(t.id, 'shadow_compromise')}
                          className="min-h-[40px] rounded-lg border border-[#38BDF8]/50 bg-[#0E2236] px-2.5 text-[11px] font-bold text-[#BAE6FD] disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Shadow Accord (T14+)
                        </button>
                        <button
                          type="button"
                          data-testid={`fork-stabilize-${t.id}`}
                          disabled={!gateSummary.canStabilizeFork}
                          onClick={() => handleFork(t.id, 'stabilize_canon')}
                          className="min-h-[40px] rounded-lg border border-white/15 bg-white/[0.05] px-2.5 text-[11px] font-semibold text-[#CBD5E1] disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Stabilize (T12+)
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        {/* Enacted Timeline Ripples */}
        {divState.ripples.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#6EE7B7]">
              Active Historical Ripples ({divState.ripples.length})
            </h3>
            <div className="space-y-1.5">
              {divState.ripples.slice(0, 6).map((r) => (
                <div
                  key={r.id}
                  className="rounded-lg border border-[#4EBA87]/35 bg-[#091612] px-3 py-2 text-xs text-[#D1FAE5]"
                >
                  <span className="font-bold">{r.title}</span> — {r.summary}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Major Era Canon Flashpoints */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
              Major Era Canon Flashpoints ({visibleFlashpoints.length}/{flashpoints.length})
            </h3>
            <div
              role="tablist"
              aria-label="Filter canon flashpoints by era"
              data-testid="flashpoint-scope-filter"
              className="flex items-center gap-1.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={flashpointScope === 'era'}
                data-testid="flashpoint-filter-era"
                onClick={() => {
                  playDatapadTone('nav');
                  setFlashpointScope('era');
                }}
                className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold font-mono-tabular whitespace-nowrap transition-colors ${
                  flashpointScope === 'era'
                    ? 'border-[#E0A43E] bg-[#1F180D] text-[#FDE68A]'
                    : 'border-[#1E2B3B] bg-[#0C131E] text-[#94A3B8] hover:text-white'
                }`}
              >
                This Era ({eraFlashpoints.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={flashpointScope === 'all'}
                data-testid="flashpoint-filter-all"
                onClick={() => {
                  playDatapadTone('nav');
                  setFlashpointScope('all');
                }}
                className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold font-mono-tabular whitespace-nowrap transition-colors ${
                  flashpointScope === 'all'
                    ? 'border-[#38BDF8] bg-[#0F2438] text-white'
                    : 'border-[#1E2B3B] bg-[#0C131E] text-[#94A3B8] hover:text-white'
                }`}
              >
                All Eras ({flashpoints.length})
              </button>
            </div>
          </div>
          {visibleFlashpoints.map((fp) => {
            const { def, enacted, enactedRecord, eligible, unmetReasons, eraMatches } = fp;
            const linkedMeta = def.linkedThreadId
              ? DIVERGENCE_THREAD_META.find((m) => m.id === def.linkedThreadId)
              : null;
            return (
              <div
                key={def.id}
                data-testid={`canon-flashpoint-${def.id}`}
                className={`rounded-xl border p-4 space-y-2.5 ${
                  enacted
                    ? 'border-[#4EBA87]/60 bg-[#0D1E19]'
                    : eligible
                      ? 'border-[#E0A43E]/60 bg-[#151822]'
                      : 'border-[#1E2B3B] bg-[#0D131D]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-2 font-mono-tabular text-[10px] uppercase">
                      <span
                        className={
                          enacted
                            ? 'text-[#6EE7B7] font-bold'
                            : eligible
                              ? 'text-[#E0A43E] font-bold'
                              : 'text-[#8C9BAE]'
                        }
                      >
                        {enacted
                          ? `Enacted ${formatGalacticYear(enactedRecord!.enactedYear)} · Gen ${enactedRecord!.enactedByGeneration}`
                          : eraMatches
                            ? 'Era Flashpoint Open'
                            : 'Different Era Window'}
                      </span>
                      <span className="text-[#475569]">·</span>
                      <span className="text-[#94A3B8]">Tier {def.minRankTier}+</span>
                      {linkedMeta && (
                        <>
                          <span className="text-[#475569]">·</span>
                          <span className="text-[#7DD3FC]">{linkedMeta.label}</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-base font-bold text-white">{def.title}</h3>
                  </div>

                  <div className="text-right font-mono-tabular shrink-0">
                    <div className="text-xs font-bold text-[#6EE7B7]">
                      +{def.annualCreditDividend.toLocaleString()} cr/yr
                    </div>
                    <div className="text-[10px] text-[#E0A43E]">
                      Cost: {def.costCredits.toLocaleString()} cr
                    </div>
                  </div>
                </div>

                <p className="text-xs text-[#CBD5E1] leading-relaxed">{def.summary}</p>

                <ul className="space-y-1 text-[11px] text-[#94A3B8]">
                  {def.butterflyEffects.map((eff, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <Sparkles className="w-3 h-3 text-[#7DD3FC] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{eff}</span>
                    </li>
                  ))}
                </ul>

                {enacted && enactedRecord ? (
                  <div className="rounded-lg border border-[#4EBA87]/35 bg-[#081411] p-2.5 text-[11px] text-[#A7F3D0] flex items-start gap-2">
                    <Radio className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#6EE7B7]" aria-hidden="true" />
                    <div>
                      <div className="font-bold">{enactedRecord.holoNetHeadline}</div>
                      <div className="text-[#94A3B8] mt-0.5">{enactedRecord.holoNetBureau}</div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/[0.06]">
                    <div className="text-[11px] font-mono-tabular text-[#9FB0C3]">
                      {unmetReasons.length > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[#FCA5A5]">
                          <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{unmetReasons[0]}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#6EE7B7]">
                          <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>All timeline triggers satisfied</span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!eligible}
                      data-testid={`trigger-canon-${def.id}`}
                      onClick={() => handleEnact(def.id)}
                      className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg bg-[#E0A43E] px-4 text-xs font-bold text-[#090D12] hover:bg-[#EEB854] disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Rewrite History</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
};

interface CanonDivergenceModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onOpenLocalLoreMaster?: () => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const CanonDivergenceModal: React.FC<CanonDivergenceModalProps> = ({
  open,
  state,
  catalog,
  onCommitState,
  onOpenLocalLoreMaster,
  onClose,
  breadcrumbBar,
}) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Butterfly-Effect Canon Divergence War Table"
      data-testid="canon-divergence-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <CanonDivergenceView
        state={state}
        catalog={catalog}
        onCommitState={onCommitState}
        onOpenLocalLoreMaster={onOpenLocalLoreMaster}
        onClose={onClose}
        breadcrumbBar={breadcrumbBar}
      />
    </div>
  );
};
