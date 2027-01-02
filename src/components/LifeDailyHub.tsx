import {threadExistsInEra} from '../engine/divergence/context';
import {RecoveryOverview} from './RecoveryOverview';
import {LocalInterestsCard} from './LocalInterestsCard';
import { authorityAccountabilityStatus } from '../engine/powerAccountability';
import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  ChevronDown,
  ChevronUp,
  FastForward,
  Flame,
  GitBranch,
  Shield,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  getMomentumState,
  getNextYearHooks,
  getStreakTierInfo,
  spinYearlyGambit,
} from '../engine/simulation/addictiveLoops';
import { buildPreYearLedger } from '../engine/preYearLedger';
import { deriveCrossSystemRipples } from '../engine/crossSystemRipples';
import { deriveYearlyDispatches } from '../engine/livingDrama';
import { getActiveEraPrologue,getPendingEraPrologueCarryovers } from '../engine/eraPrologues';
import {EraPrologueModal} from './EraPrologueModal';
import {formatGalacticYear} from '../engine/enginePrimitives';
import { getForceChildEraPrompt } from '../engine/dynastyPactsAndMilestones';
import { getPromotionReviewSummary } from '../engine/workplaceStories';
import {
  ensureReactiveDivergenceState,
  getReactiveDivergenceGateSummary,
} from '../engine/divergenceEngine';
import { getCanonFlashpointsForCharacter } from '../engine/engine';
import { playDatapadTone } from '../engine/sound';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { QuickLifeStrip } from './QuickLifeStrip';
import { UnifiedYearBrief } from './UnifiedYearBrief';
import {
  buildQuietYearBeats,
  classifyYearCadence,
  type QuietYearBeat,
} from '../engine/dramaticPacing';

interface PriorityItem {
  key: string;
  title: string;
  detail: string;
  urgent?: boolean;
}

interface LifeDailyHubProps {
  state: CharacterState;
  catalog: GameCatalog;
  title: string;
  priorities: PriorityItem[];
  links: Map<string, () => void>;
  commit: ExpansionCommitFn;
  onRunRoutineAndAdvance?: () => void;
  onAgeUp?: () => void;
  onMedbayTreat?: () => void;
  onSwitchPrimaryTab?: (tab: 'self' | 'path' | 'galaxy' | 'assets' | 'chronicle', subTab?: string) => void;
  storyFocusMode?: boolean;
  onSwitchToFullDatapad?: () => void;
}

/**
 * v8.0 Line of Work: Merges Momentum/Holo-Spin, Quick Actions (plus Common Ground & Close Ties),
 * Workplace Alerts, and the Unified Year Brief into one streamlined My Life Daily Hub.
 */
export const LifeDailyHub: React.FC<LifeDailyHubProps> = ({
  state,
  catalog,
  title,
  priorities,
  links,
  commit,
  onRunRoutineAndAdvance,
  onAgeUp,
  onMedbayTreat,
  onSwitchPrimaryTab,
  storyFocusMode = false,
  onSwitchToFullDatapad,
}) => {
  const [spinning, setSpinning] = useState(false);
  const [prologueOpen,setPrologueOpen]=useState(false);

  const momentum = useMemo(() => getMomentumState(state), [state]);
  const tier = useMemo(() => getStreakTierInfo(momentum.streak), [momentum.streak]);
  const hooks = useMemo(() => getNextYearHooks(state, catalog), [state, catalog]);
  const ledger = useMemo(() => buildPreYearLedger(state, catalog), [state, catalog]);
  const ripples = useMemo(() => deriveCrossSystemRipples(state), [state]);
  const dispatches = useMemo(() => deriveYearlyDispatches(state), [state]);
  const activePrologue = useMemo(() => getActiveEraPrologue(state, catalog), [state, catalog]);
  const pendingCarryovers=useMemo(()=>getPendingEraPrologueCarryovers(state),[state]);
  const hasForceChildPrompt = useMemo(() => {
    for (const rel of state.relationships ?? []) {
      if (rel.alive === false) continue;
      if (!rel.isChild && !/child|son|daughter|heir/i.test(rel.role ?? '')) continue;
      const prompt = getForceChildEraPrompt(state, rel, catalog);
      if (prompt && !prompt.existingDecision) return true;
    }
    return false;
  }, [state, catalog]);

  const openDispatches = dispatches.filter((d) => !d.resolved).length;
  const readyRipples = ripples.availableCount;
  const urgentAlerts =
    (hasForceChildPrompt ? 1 : 0) +
    (ledger.courtMartial.pending ? 1 : 0) +
    ledger.buybacks.length;

  const [briefOpen, setBriefOpen] = useState<boolean>(() => urgentAlerts > 0);

  const promoSummary = useMemo(
    () => getPromotionReviewSummary(state, catalog),
    [state, catalog]
  );
  const openCareer = links.get('jump-role') ?? links.get('jump-jobs');
  const openDivergence = links.get('jump-canon_divergence') ?? links.get('jump-timeline');

  const divergenceSummary = useMemo(() => {
    if (state.age < 13) return null;
    const divState = ensureReactiveDivergenceState(state);
    const gates = getReactiveDivergenceGateSummary(state,catalog);
    const criticalThreads = divState.threads.filter(t=>threadExistsInEra(t.id,state.eraId)&&t.progress>=70).length;
    const compactThreads=divState.threads.filter(t=>threadExistsInEra(t.id,state.eraId)&&t.progress>=50&&t.regionalCompactYear==null).length;
    const activeSplinters = (divState.splinters ?? []).length;
    const eligibleFlashpoints = getCanonFlashpointsForCharacter(state, catalog).filter(
      (fp) => fp.eligible && fp.eraMatches
    ).length;

    const callouts: string[] = [];
    if (criticalThreads > 0) {
      callouts.push(`${criticalThreads} critical thread${criticalThreads > 1 ? 's' : ''}`);
    }
    if (eligibleFlashpoints > 0) {
      callouts.push(`${eligibleFlashpoints} flashpoint${eligibleFlashpoints > 1 ? 's' : ''} ready`);
    }
    if (activeSplinters > 0) {
      callouts.push(`${activeSplinters} splinter${activeSplinters > 1 ? 's' : ''} recorded`);
    }
    if (compactThreads > 0 && callouts.length < 2) {
      callouts.push(`${compactThreads} compact threshold${compactThreads > 1 ? 's' : ''} observed`);
    }
    return {
      branchTitle: divState.timelineBranchTitle,
      divergenceIndex: Math.round(divState.divergenceIndex),
      scopeLabel: gates.authorityTierLabel,
      calloutText: callouts.length > 0 ? callouts.join(' · ') : `${gates.authorityTierLabel} scope`,
      hasAlert: criticalThreads > 0 || eligibleFlashpoints > 0 || activeSplinters > 0,
    };
  }, [state, catalog]);

  if (!state.alive) return null;

  const alreadySpun = momentum.lastGambitYear === state.currentYear;
  const canSpin = !alreadySpun && !state.prison && !spinning;
  const stake =
    state.age < 18 || state.credits < 200
      ? 0
      : Math.min(Math.max(150, Math.round(state.credits * 0.08)), 3500);
  const lastResult = alreadySpun ? momentum.lastGambitResult : null;

  const netSigned =
    ledger.projectedNet >= 0
      ? `+${ledger.projectedNet.toLocaleString()} cr`
      : `−${Math.abs(ledger.projectedNet).toLocaleString()} cr`;

  const handleSpin = () => {
    if (!canSpin) return;
    setSpinning(true);
    playDatapadTone('nav');
    window.setTimeout(() => setSpinning(false), 280);
    const outcome = spinYearlyGambit(state);
    if (!outcome.success) return;
    if (outcome.tier === 'jackpot') {
      playDatapadTone('jackpot');
    } else if (outcome.tier === 'hot') {
      playDatapadTone('streak_up');
    } else if (outcome.tier === 'win') {
      playDatapadTone('confirm');
    } else {
      playDatapadTone('alert');
    }
    commit(
      outcome.state,
      outcome.message,
      outcome.tier === 'jackpot' || outcome.tier === 'hot'
        ? 'confirm'
        : outcome.tier === 'bust'
          ? 'alert'
          : 'nav'
    );
  };

  const cadence = useMemo(() => classifyYearCadence(state, catalog), [state, catalog]);
  const quietBeats = useMemo(
    () => (cadence === 'quiet' ? buildQuietYearBeats(state, catalog) : []),
    [cadence, state, catalog]
  );

  const handleExecuteBeat = (beat: QuietYearBeat) => {
    playDatapadTone('nav');
    if (beat.actionTarget === 'advance_routine') {
      if (onRunRoutineAndAdvance) onRunRoutineAndAdvance();
      else onAgeUp?.();
      return;
    }
    if (beat.actionTarget === 'advance_year') {
      onAgeUp?.();
      return;
    }
    if (beat.actionTarget === 'medbay') {
      onMedbayTreat?.();
      return;
    }
    if (beat.actionTarget === 'career') {
      if (openCareer) openCareer();
      else onSwitchPrimaryTab?.('path', 'duty');
      return;
    }
    if (beat.actionTarget === 'people') {
      const openFamily = links.get('jump-family') ?? links.get('jump-people');
      if (openFamily) openFamily();
      else onSwitchPrimaryTab?.('self', 'family');
      return;
    }
    onSwitchPrimaryTab?.('self', 'living');
  };

  return (
    <section
      data-testid="life-daily-hub"
      data-year-cadence={cadence}
      aria-label="Daily hub"
      className="col-span-full rounded-2xl border border-white/10 bg-[#0C1420]/95 p-3 sm:p-3.5 space-y-3"
      style={{ gridColumn: '1 / -1' }}
    >
      {activePrologue&&<section data-testid="brief-era-prologue-spotlight" className="rounded-xl border border-[#8A6525] bg-[#171209] p-3 text-xs text-[#CBD5E1] space-y-2">
        <h3 className="font-semibold text-[#F4D18C]">Historical turning point · {activePrologue.prologue.title}</h3><p>Optional personal response ends {formatGalacticYear(activePrologue.choices[0].deadlineYear)}. Free decline remains available.</p><button type="button" data-testid="open-era-prologue-modal" onClick={()=>setPrologueOpen(true)} className="min-h-[44px] w-full rounded border border-[#8A6525] px-3 text-left text-[#F4D18C] font-semibold">Review personal choices</button>
      </section>}
      {!activePrologue&&pendingCarryovers.length>0&&<p data-testid="brief-era-carryover-queued" className="rounded border border-[#4E82B3] p-2 text-xs text-[#CBD5E1]">Recorded personal response · reflection expected {formatGalacticYear(pendingCarryovers[0].carryoverYear)}; no cash or authority gain.</p>}
      {prologueOpen&&activePrologue&&<EraPrologueModal open={prologueOpen} state={state} catalog={catalog} activePrologue={activePrologue} onCommitState={commit} onClose={()=>setPrologueOpen(false)}/>}
      <RecoveryOverview state={state} catalog={catalog} ledger={ledger} links={links} scope="life"/>
      <LocalInterestsCard state={state} catalog={catalog} run={r=>commit(r.state,r.message,r.success?'confirm':'hazard')}/>
      {authorityAccountabilityStatus(state,catalog).map(review=>(
        <div key={review.kind} data-testid={'authority-status-'+review.kind} className="rounded-xl border border-white/10 bg-[#101b2a] p-3 space-y-1.5">
          <div className="flex flex-wrap justify-between gap-2 text-xs font-semibold">
            <span className="text-[#DFBC83]">{review.name} · Responsibility</span>
            <span className={review.pressure>=40?'text-[#F5B789]':'text-[#A4D4C3]'}>Opposition {review.pressure}/100</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden" aria-hidden="true"><div className="h-full bg-[#D99A65]" style={{width:review.pressure+'%'}} /></div>
          <p className="text-xs leading-relaxed text-[#B8C7D9]">{review.institution}: {review.reason}. Formal confidence review at 65. Record {review.performance}/100{review.qualification>0?' (includes specialist credential)':''}. {review.recovery}</p>
        </div>
      ))}
      {/* Crisp 1–2 Beat Quiet Routine Year Cadence */}
      {cadence === 'quiet' && quietBeats.length > 0 && (onRunRoutineAndAdvance || onAgeUp) && (
        <div
          data-testid="quiet-year-beats"
          className="rounded-xl border border-white/[0.11] bg-[#09101A] p-3 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#94A3B8]">
              <FastForward className="w-3.5 h-3.5 text-[#D98A2B] shrink-0" aria-hidden="true" />
              <span>Quiet Year Cadence · {quietBeats.length === 1 ? '1 Beat' : '2 Beats'}</span>
            </div>
            <span className="font-mono-tabular text-[11px] text-[#8FA0B5]">
              Projected net{' '}
              <strong className={ledger.projectedNet >= 0 ? 'text-[#4EBA87]' : 'text-[#FCA5A5]'}>
                {netSigned}
              </strong>
            </span>
          </div>
          <div className={`grid gap-2 ${quietBeats.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
            {quietBeats.map((beat, idx) => {
              const isPrimary = idx === 0;
              return (
                <button
                  key={beat.id}
                  type="button"
                  data-testid={`quiet-beat-${beat.id}`}
                  onClick={() => handleExecuteBeat(beat)}
                  className={`group w-full min-h-[52px] rounded-lg border px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    isPrimary
                      ? 'border-[#D98A2B]/65 bg-[#1B140A] hover:border-[#F5B942] hover:bg-[#231A0D] text-[#FDE68A]'
                      : 'border-white/10 bg-[#101826] hover:border-[#38BDF8]/50 hover:bg-[#142032] text-[#E2EAF4]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-[13px] font-semibold leading-snug break-words">
                      {beat.label}
                    </div>
                    <div
                      className={`text-[12px] leading-snug break-words mt-0.5 ${
                        isPrimary ? 'text-[#E7C68E]/85' : 'text-[#94A3B8]'
                      }`}
                    >
                      {beat.detail}
                    </div>
                  </div>
                  <ArrowRight
                    className={`w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                      isPrimary ? 'text-[#F5B942]' : 'text-[#7DD3FC]'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}
      {/* Compact Momentum & Holo-Spin Header Strip (hidden in Story Focus mode) */}
      {!storyFocusMode && (
      <div
        data-testid="momentum-hook-card"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-white/[0.08]"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span
              className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-bold uppercase tracking-wider whitespace-nowrap"
              style={{ color: tier.accentHex }}
              data-testid="momentum-streak-label"
            >
              <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {momentum.streak > 0
                  ? `${tier.label} · x${momentum.streak}`
                  : 'Daily Hub'}
              </span>
            </span>
            <span className="font-mono-tabular text-[11px] font-semibold text-[#CBD5E1] whitespace-nowrap">
              {tier.multiplier.toFixed(2)}x bonus
            </span>
            {momentum.shields > 0 && (
              <span
                className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold text-[#7DD3FC]"
                title="Automatically protects your streak against one hard setback"
              >
                <Shield className="w-3 h-3" aria-hidden="true" />
                {momentum.shields}
              </span>
            )}
            <span className="font-mono-tabular text-[11px] text-[#8FA0B5] whitespace-nowrap">
              Year net{' '}
              <strong className={ledger.projectedNet >= 0 ? 'text-[#4EBA87]' : 'text-[#FCA5A5]'}>
                {netSigned}
              </strong>
            </span>
          </div>

          {hooks.length > 0 && (
            <p className="text-[11px] text-[#96A6BA] truncate">
              <strong className="text-[#E2EAF4]">{hooks[0].label}:</strong> {hooks[0].detail}
            </p>
          )}
        </div>

        {!state.prison && (
          <button
            type="button"
            data-testid="holo-spin-btn"
            disabled={!canSpin}
            title={`Once per year · 0 AP · ${stake === 0 ? '0 cr stake' : `${stake.toLocaleString()} cr stake at risk`}`}
            onClick={handleSpin}
            className={`shrink-0 min-h-[44px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
              spinning
                ? 'border-[#FCD34D] bg-[#291F09] text-[#FEF08A] animate-pulse'
                : canSpin
                  ? 'border-[#E0A43E]/70 bg-[#231908] text-[#FDE68A] hover:border-[#FCD34D]'
                  : 'border-white/10 bg-[#0A1019] text-[#7B8BA0] cursor-not-allowed'
            }`}
          >
            {spinning ? (
              <>
                <Sparkles className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Spinning…</span>
              </>
            ) : alreadySpun ? (
              <>
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {lastResult
                    ? `${lastResult.label} (${lastResult.creditsDelta >= 0 ? '+' : ''}${lastResult.creditsDelta.toLocaleString()} cr)`
                    : 'Spun'}
                </span>
              </>
            ) : (
              <>
                <Zap className="w-3.5 h-3.5 text-[#FCD34D]" aria-hidden="true" />
                <span className="text-left leading-tight">Holo-Spin<small className="block text-[10px] font-normal">0 AP · {stake === 0 ? 'Free' : `${stake.toLocaleString()} cr stake`}</small></span>
              </>
            )}
          </button>
        )}
      </div>
      )}

      {/* Promotion review still uses the full checklist on Career. */}
      {!state.prison && promoSummary.eligible && openCareer && (
        <div
          data-testid="daily-hub-workplace-callout"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E0A43E]/40 bg-[#18130B] px-3 py-2"
        >
          <div className="flex items-center gap-2 min-w-0 text-xs text-[#F5E6C8]">
            <Briefcase className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
            <span className="truncate">
              Promotion Review ready · {promoSummary.nextJob?.title ?? 'Next Rank'}
            </span>
          </div>
          <button
            type="button"
            data-testid="daily-hub-open-career"
            onClick={openCareer}
            className="min-h-[44px] px-3 rounded-lg border border-[#E0A43E]/60 bg-[#261D0D] text-xs font-bold text-[#FDE68A] hover:border-[#FCD34D] whitespace-nowrap"
          >
            Open Workplace Desk
          </button>
        </div>
      )}

      {/* Compact Divergence Hub Quick-Launch Strip (hidden in Story Focus mode) */}
      {!storyFocusMode && !state.prison && divergenceSummary && openDivergence && (cadence !== 'quiet' || divergenceSummary.hasAlert) && (
        <div
          data-testid="daily-hub-divergence-strip"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.11] bg-[#0F1722] px-3 py-2"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <GitBranch
              className={`w-4 h-4 shrink-0 ${
                divergenceSummary.hasAlert ? 'text-[#D98A2B]' : 'text-[#38BDF8]'
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
                <span className="font-semibold text-[#ECEFF4] truncate">
                  {divergenceSummary.branchTitle}
                </span>
                <span className="font-mono-tabular text-[11px] font-bold text-[#38BDF8] whitespace-nowrap">
                  {divergenceSummary.divergenceIndex}% divergence
                </span>
              </div>
              <div className="text-[11px] text-[#94A3B8] truncate">
                {divergenceSummary.calloutText}
              </div>
            </div>
          </div>
          <button
            type="button"
            data-testid="daily-hub-open-divergence"
            onClick={() => {
              playDatapadTone('nav');
              openDivergence();
            }}
            className="min-h-[44px] px-3 rounded-lg border border-[#38BDF8]/40 bg-[#122234] hover:border-[#38BDF8]/80 text-xs font-semibold text-[#E0F2FE] whitespace-nowrap transition-colors"
          >
            Open Divergence Hub
          </button>
        </div>
      )}

      {/* Embedded Quick Actions + Common Ground + Close Ties */}
      <QuickLifeStrip
        key={state.id + '/' + state.age}
        state={state}
        catalog={catalog}
        commit={commit}
        embedded
      />

      {/* Unified Collapsible Year Brief (in Story Focus mode, only show if urgent alerts exist or offer 1-tap switch to Full Datapad) */}
      {storyFocusMode && urgentAlerts === 0 ? (
        <div
          data-testid="story-focus-footer"
          className="border-t border-white/[0.08] pt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]"
        >
          <span>
            Story Focus active · Year net{' '}
            <strong className={`font-mono-tabular ${ledger.projectedNet >= 0 ? 'text-[#4EBA87]' : 'text-[#FCA5A5]'}`}>
              {netSigned}
            </strong>
          </span>
          {onSwitchToFullDatapad && (
            <button
              type="button"
              data-testid="story-focus-open-full-btn"
              onClick={onSwitchToFullDatapad}
              className="min-h-[40px] px-3 rounded-lg border border-white/[0.12] bg-[#101927] hover:border-[#38BDF8]/60 text-xs font-semibold text-[#CBD5E1] hover:text-white transition-colors"
            >
              Open Full Datapad
            </button>
          )}
        </div>
      ) : (
        <div className="border-t border-white/[0.08] pt-2.5 space-y-2.5">
          <button
            type="button"
            data-testid="daily-hub-brief-toggle"
            aria-expanded={briefOpen}
            onClick={() => setBriefOpen((v) => !v)}
            className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#101927] hover:border-[#38BDF8]/50 px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors"
          >
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#EDF3FA]">
                Year Brief · Priorities, Ledger &amp; Ripples
              </div>
              <div className="text-[11px] text-[#96A6BA] truncate">
                {urgentAlerts > 0
                  ? `${urgentAlerts} urgent alert${urgentAlerts > 1 ? 's' : ''} · `
                  : ''}
                {openDispatches > 0
                  ? `${openDispatches} dispatch${openDispatches > 1 ? 'es' : ''}`
                  : 'No open dispatches'}
                {readyRipples > 0 ? ` · ${readyRipples} favor${readyRipples > 1 ? 's' : ''} ready` : ''}
                {priorities.length > 0 ? ` · ${priorities.length} priorities` : ''}
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#7DD3FC] shrink-0">
              <span>{briefOpen ? 'Hide' : 'Open'}</span>
              {briefOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </span>
          </button>

          {briefOpen && (
            <div data-testid="daily-hub-brief-pane">
              <UnifiedYearBrief
                state={state}
                catalog={catalog}
                title={title}
                priorities={priorities}
                links={links}
                commit={commit}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
};
