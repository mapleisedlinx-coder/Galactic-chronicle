import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  GitBranch,
  Radio,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  CharacterState,
  DivergenceInputSource,
  DivergenceThreadCategory,
  GameCatalog,
} from '../engine/types';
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
  ensureReactiveDivergenceState,
  filterThreadsByCategory,
  getPinnedActiveThreads,
  getReactiveDivergenceGateSummary,
  getThreadCategoryCounts,
  getThreadCategoryForId,
} from '../engine/divergenceEngine';
import {
  buildDivergenceNarrationScript,
  getLoreMasterStrategicForecast,
  speakLocalHolocronNarration,
  stopLocalHolocronNarration,
} from '../engine/localLoreMaster';
import { playDatapadTone } from '../engine/sound';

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
  lore_master: 'Lore Archive',
  age_pulse: 'Galactic Drift',
  auto_tipping: 'Tipping Point',
};

interface CanonDivergenceViewProps {
  state: CharacterState;
  catalog: GameCatalog;
  inline?: boolean;
  onOpenLocalLoreMaster?: () => void;
  onClose?: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const CanonDivergenceView: React.FC<CanonDivergenceViewProps> = ({
  state,
  catalog,
  inline = false,
  onOpenLocalLoreMaster,
  onClose,
  breadcrumbBar,
}) => {
  const [activeCategory, setActiveCategory] = useState<DivergenceThreadCategory | 'all'>('all');
  const [flashpointScope, setFlashpointScope] = useState<'era' | 'all'>('era');
  const [speaking, setSpeaking] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);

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
  const worldEffects = useMemo(() => computeActiveDivergenceWorldEffects(state), [state]);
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
  const recentGameplayDeeds = useMemo(
    () => divState.inputLog.filter((item) => item.source !== 'age_pulse').slice(0, 6),
    [divState.inputLog]
  );

  const totalAnnualDividend = bonusSummary.annualDividend + worldEffects.annualRippleDividend;

  useEffect(() => {
    return () => {
      stopLocalHolocronNarration();
    };
  }, []);

  const handleToggleNarration = () => {
    if (speaking) {
      stopLocalHolocronNarration();
      setSpeaking(false);
      return;
    }
    const res = speakLocalHolocronNarration(narrationScript, () => setSpeaking(false));
    if (res.supported) {
      setSpeaking(true);
      setAudioNotice(null);
      playDatapadTone('holonet');
    } else {
      setAudioNotice('Offline speech synthesis is unavailable in this browser.');
    }
  };

  return (
    <div
      data-testid={inline ? 'canon-divergence-inline' : 'canon-divergence-observatory'}
      className={
        inline
          ? 'w-full flex flex-col rounded-2xl border border-[#243347] bg-[#0A1018] text-white overflow-hidden'
          : 'datapad-sheet-card w-full max-w-4xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243347] bg-[#0A1018] text-white overflow-hidden pb-safe-bottom'
      }
    >
      {!inline && <SheetGrabHandle className="bg-[#0E1520]" onDismiss={onClose} />}
      {breadcrumbBar}

      <header className="shrink-0 border-b border-white/[0.08] bg-[#0E1520] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono-tabular text-[11px] text-[#7DD3FC] truncate">
            {divState.timelineBranchTitle} · {divState.divergenceIndex}% Divergence · +
            {totalAnnualDividend.toLocaleString()} cr/yr
          </div>
          <h2 className="font-display text-lg font-bold tracking-wide text-white truncate">
            Timeline &amp; Divergence Observatory
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleNarration}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#111B29] px-3 text-xs font-semibold text-[#BAE6FD] hover:border-[#38BDF8]/55 whitespace-nowrap shrink-0"
          >
            {speaking ? (
              <>
                <VolumeX className="w-3.5 h-3.5 text-[#FCA5A5]" aria-hidden="true" />
                <span className="hidden sm:inline">Stop Audio</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
                <span className="hidden sm:inline">Listen</span>
              </>
            )}
          </button>

          {onOpenLocalLoreMaster && (
            <button
              type="button"
              data-testid="divergence-open-lore-master-btn"
              onClick={onOpenLocalLoreMaster}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#0E2236] px-3 text-xs font-semibold text-[#BAE6FD] hover:bg-[#16314B] whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Lore Archives</span>
              <span className="sm:hidden">Archives</span>
            </button>
          )}

          {!inline && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Timeline Observatory"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-white/[0.12] bg-[#101824] text-[#94A3B8] hover:text-white shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      <div
        className={
          inline
            ? 'p-4 sm:p-5 space-y-6'
            : 'flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-4 sm:p-5 space-y-6'
        }
      >
        {/* Automated Engine Overview & Live World Impact */}
        <section
          data-testid="divergence-autonomous-summary"
          className="rounded-xl border border-white/[0.09] bg-[#0F1724] p-4 space-y-4"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <div className="font-mono-tabular text-xs text-[#E0A43E]">
                Autonomous Timeline Tracking · Tier {gateSummary.rankTier} ({gateSummary.scopeLabel}) ·{' '}
                {divState.ripples.length} Ripples · {bonusSummary.count} Flashpoints
              </div>
              <h3 className="font-display text-xl font-bold text-white leading-tight">
                {divState.timelineBranchTitle}
              </h3>
            </div>
            <div className="font-mono-tabular text-2xl font-bold text-[#7DD3FC] shrink-0">
              {divState.divergenceIndex}%
            </div>
          </div>

          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#E0A43E] transition-all"
              style={{ width: `${divState.divergenceIndex}%` }}
            />
          </div>

          <p className="text-xs text-[#B4C3D4] leading-relaxed">
            This observatory runs automatically in the background. Your elections, Senate laws, planetary conquests,
            underworld heists, Force rites, and story choices steadily bend galactic currents. When a major thread
            reaches 65%+ or a canon flashpoint aligns, a Turning-Point Story Event fires directly in your Story feed—and
            any thread hitting 100% tips on its own.
          </p>

          {audioNotice && (
            <div className="text-xs text-[#FDE68A]">{audioNotice}</div>
          )}

          {/* Live Butterfly-Effect Modifiers + Forecast */}
          <div
            data-testid="divergence-strategic-forecast"
            className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-white/[0.08]"
          >
            <div className="space-y-1.5">
              <div className="font-mono-tabular text-xs font-semibold text-[#6EE7B7]">
                Live World Effects
              </div>
              {worldEffects.activeModifiers.length > 0 || bonusSummary.annualDividend > 0 ? (
                <ul className="space-y-1 text-xs text-[#CBD5E1]">
                  {bonusSummary.annualDividend > 0 && (
                    <li className="font-mono-tabular">
                      +{bonusSummary.annualDividend.toLocaleString()} cr/yr Enacted Canon Flashpoint Dividends
                    </li>
                  )}
                  {worldEffects.activeModifiers.map((mod) => (
                    <li key={mod} className="font-mono-tabular">
                      {mod}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#8C9EB2] leading-relaxed">
                  No permanent timeline modifiers yet. As your career, legislation, and conquests build pressure,
                  active world bonuses and shifts will appear here automatically.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="font-mono-tabular text-xs font-semibold text-[#FCD34D]">
                Horizon Watch · {forecast.counterThread.label}
              </div>
              <p className="text-xs text-[#B4C3D4] leading-relaxed">
                {forecast.counterThread.warning}
              </p>
              <p className="text-xs text-[#7DD3FC] leading-relaxed">
                {forecast.nearestFlashpoint
                  ? `Next era flashpoint on the horizon: ${forecast.nearestFlashpoint.title}.`
                  : forecast.recommendedNextStep}
              </p>
            </div>
          </div>
        </section>

        {/* Recent Deeds Bending History */}
        {recentGameplayDeeds.length > 0 && (
          <section data-testid="divergence-deed-feed" className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">Recent Deeds Shaping History</h3>
              <span className="font-mono-tabular text-xs text-[#8C9EB2]">
                Auto-logged from gameplay
              </span>
            </div>
            <div className="divide-y divide-white/[0.07] border-y border-white/[0.08]">
              {recentGameplayDeeds.map((entry) => {
                const threadMeta = DIVERGENCE_THREAD_META.find((m) => m.id === entry.threadId);
                return (
                  <div
                    key={entry.id}
                    className="py-2.5 flex flex-wrap items-baseline justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[#E6EDF5] font-medium">{entry.summary}</div>
                      <div className="font-mono-tabular text-[11px] text-[#8C9EB2]">
                        {SOURCE_LABELS[entry.source] ?? entry.source} · {threadMeta?.label ?? entry.threadId} ·{' '}
                        {formatGalacticYear(entry.year)}
                      </div>
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#7DD3FC] shrink-0">
                      +{entry.pressureDelta}% pressure
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Active Historical Ripples */}
        {divState.ripples.length > 0 && (
          <section data-testid="divergence-active-ripples" className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#6EE7B7]">
                Active Historical Ripples ({divState.ripples.length})
              </h3>
              {(divState.autoResolvedCount ?? 0) > 0 && (
                <span className="font-mono-tabular text-xs text-[#94A3B8]">
                  {divState.autoResolvedCount} Autonomous Tipping Point
                  {divState.autoResolvedCount === 1 ? '' : 's'}
                </span>
              )}
            </div>
            <div className="divide-y divide-white/[0.07] border-y border-[#4EBA87]/25">
              {divState.ripples.slice(0, 8).map((r) => (
                <div key={r.id} className="py-2.5 space-y-0.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#D1FAE5]">{r.title}</span>
                    <span className="font-mono-tabular text-[11px] text-[#86EFAC]">
                      {r.automated ? 'Autonomous Tipping Point' : 'Story Turning Point'} ·{' '}
                      {formatGalacticYear(r.enactedYear)}
                    </span>
                  </div>
                  <p className="text-xs text-[#A7C4B8] leading-relaxed">{r.summary}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Galactic Historical Threads Telemetry (Read-Only) */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">
              {divState.threads.length} Galactic Historical Currents
            </h3>
            <span className="font-mono-tabular text-xs text-[#94A3B8]">
              65%+ Story Turning Point · 100% Autonomous Tipping Point
            </span>
          </div>

          {/* Pinned Top 3 Active Currents */}
          <div
            data-testid="divergence-pinned-threads"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
          >
            {pinnedThreads.map((t) => {
              const meta = DIVERGENCE_THREAD_META.find((m) => m.id === t.id)!;
              const catMeta = DIVERGENCE_THREAD_CATEGORIES.find((c) => c.id === meta.category);
              const turningPointPending = t.progress >= 65 && t.forkChoice === null;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`divergence-pinned-${t.id}`}
                  onClick={() => {
                    playDatapadTone('nav');
                    setActiveCategory(meta.category);
                  }}
                  className={`min-h-[56px] rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    turningPointPending
                      ? 'border-[#E0A43E]/60 bg-[#19150C]'
                      : 'border-white/[0.09] bg-[#0E1622] hover:border-[#38BDF8]/45'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-white truncate">{t.label}</span>
                    <span
                      className={`font-mono-tabular text-xs font-bold shrink-0 ${
                        turningPointPending ? 'text-[#FDE68A]' : 'text-[#7DD3FC]'
                      }`}
                    >
                      {t.progress}%
                    </span>
                  </div>
                  <div className="mt-1 font-mono-tabular text-[11px] text-[#94A3B8] truncate">
                    {catMeta?.label ?? meta.category} ·{' '}
                    {t.forkChoice
                      ? 'Resolved'
                      : turningPointPending
                        ? 'Turning Point Imminent'
                        : t.stage}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Interactive Category Filter Controls */}
          <div
            data-testid="divergence-category-filter"
            role="tablist"
            aria-label="Filter historical currents by galactic domain"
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

          {/* Read-Only Thread Telemetry Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {visibleThreads.map((t) => {
              const meta = DIVERGENCE_THREAD_META.find((m) => m.id === t.id)!;
              const catMeta = DIVERGENCE_THREAD_CATEGORIES.find(
                (c) => c.id === getThreadCategoryForId(t.id)
              );
              const turningPointPending = t.progress >= 65 && t.forkChoice === null;
              return (
                <div
                  key={t.id}
                  data-testid={`divergence-thread-${t.id}`}
                  className={`rounded-xl border p-3.5 space-y-2 ${
                    t.stage === 'fractured'
                      ? 'border-[#4EBA87]/45 bg-[#0C1B17]'
                      : turningPointPending
                        ? 'border-[#E0A43E]/55 bg-[#15151C]'
                        : 'border-white/[0.08] bg-[#0D131D]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white">{t.label}</div>
                      <div className="font-mono-tabular text-[11px] text-[#94A3B8] mt-0.5">
                        {catMeta?.fullLabel ?? meta.category} ·{' '}
                        {t.forkChoice
                          ? `${t.forkChoice.replaceAll('_', ' ')} (${t.forkYear ? formatGalacticYear(t.forkYear) : 'Active'})`
                          : turningPointPending
                            ? 'Turning Point Pending'
                            : t.stage}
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

                  <p className="text-xs text-[#9FB0C3] leading-snug line-clamp-2">
                    {t.keynoteShift}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Era Canon Flashpoints Ledger (Read-Only) */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">
              Era Canon Flashpoints ({visibleFlashpoints.length}/{flashpoints.length})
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
                className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold font-mono-tabular whitespace-nowrap transition-colors ${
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
                className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold font-mono-tabular whitespace-nowrap transition-colors ${
                  flashpointScope === 'all'
                    ? 'border-[#38BDF8] bg-[#0F2438] text-white'
                    : 'border-[#1E2B3B] bg-[#0C131E] text-[#94A3B8] hover:text-white'
                }`}
              >
                All Eras ({flashpoints.length})
              </button>
            </div>
          </div>

          <div className="space-y-3">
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
                      ? 'border-[#4EBA87]/55 bg-[#0C1B17]'
                      : eligible
                        ? 'border-[#E0A43E]/55 bg-[#161720]'
                        : 'border-white/[0.08] bg-[#0D131D]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        <span
                          className={
                            enacted
                              ? 'text-[#6EE7B7] font-semibold'
                              : eligible
                                ? 'text-[#FDE68A] font-semibold'
                                : 'text-[#8C9BAE]'
                          }
                        >
                          {enacted
                            ? `Enacted ${formatGalacticYear(enactedRecord!.enactedYear)} · Gen ${enactedRecord!.enactedByGeneration}`
                            : eligible
                              ? 'Turning Point Imminent (Auto-triggers in Story)'
                              : eraMatches
                                ? 'Era Window Active'
                                : 'Different Era Window'}
                        </span>
                        <span> · Tier {def.minRankTier}+</span>
                        {linkedMeta && <span> · {linkedMeta.label}</span>}
                      </div>
                      <h4 className="font-display text-base font-bold text-white">{def.title}</h4>
                    </div>

                    <div className="font-mono-tabular text-xs font-semibold text-[#6EE7B7] shrink-0">
                      +{def.annualCreditDividend.toLocaleString()} cr/yr
                    </div>
                  </div>

                  <p className="text-xs text-[#CBD5E1] leading-relaxed">{def.summary}</p>

                  <ul className="space-y-1 text-xs text-[#94A3B8] list-disc pl-4">
                    {def.butterflyEffects.map((eff, i) => (
                      <li key={i}>{eff}</li>
                    ))}
                  </ul>

                  {enacted && enactedRecord ? (
                    <div className="pt-2.5 border-t border-[#4EBA87]/25 flex items-start gap-2 text-xs text-[#A7F3D0]">
                      <Radio className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#6EE7B7]" aria-hidden="true" />
                      <div>
                        <div className="font-semibold">{enactedRecord.holoNetHeadline}</div>
                        <div className="text-[#94A3B8] mt-0.5">{enactedRecord.holoNetBureau}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2.5 border-t border-white/[0.07] font-mono-tabular text-xs">
                      {eligible ? (
                        <span className="inline-flex items-center gap-1.5 text-[#FDE68A]">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            Ready — will surface automatically as a Turning-Point Story Event on age-up
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[#9FB0C3]">
                          <GitBranch className="w-3.5 h-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
                          <span>Trigger condition: {unmetReasons[0] ?? 'Progress through this era'}</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};

interface CanonDivergenceModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  onOpenLocalLoreMaster?: () => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const CanonDivergenceModal: React.FC<CanonDivergenceModalProps> = ({
  open,
  state,
  catalog,
  onOpenLocalLoreMaster,
  onClose,
  breadcrumbBar,
}) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Timeline and Divergence Observatory"
      data-testid="canon-divergence-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <CanonDivergenceView
        state={state}
        catalog={catalog}
        onOpenLocalLoreMaster={onOpenLocalLoreMaster}
        onClose={onClose}
        breadcrumbBar={breadcrumbBar}
      />
    </div>
  );
};
