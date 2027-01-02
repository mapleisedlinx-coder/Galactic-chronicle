import {useGameState} from '../context/GameStateContext';
import {governingAppointment} from '../engine/governance/historicalAuthority';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  FileSignature,
  Handshake,
  Landmark,
  Lock,
  RefreshCw,
  Scale,
  ShieldAlert,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import type {
  CharacterState,
  DiplomaticSummitSession,
  DiplomaticTacticId,
  GameCatalog,
  TreatyPillar,
} from '../engine/types';
import { checkDiplomaticSummitAccess } from '../engine/ageAndRoleGates';
import { SheetGrabHandle } from './UnifiedSheetModal';
import {
  DIPLOMATIC_TACTICS,
  MAX_SELECTED_CLAUSES,
  MAX_SUMMITS_PER_YEAR,
  abrogateActiveTreaty,
  autoResolveDiplomaticSummit,
  canUseHighMandateTactic,
  commitDiplomaticSummitOutcome,
  createDiplomaticSummitSession,
  quoteDiplomaticSummitHost,
  ensureDiplomaticSummitState,
  getAllTreatyBlueprints,
  getAllTreatyClauses,
  getAnnualTreatyDividendTotal,
  getDiplomaticSummitRankTitle,
  getDiplomaticVenueForEra,
  getEligibleSummitCounterparts,
  playDiplomaticSummitRound,
  renewActiveTreaty,
} from '../engine/diplomaticSummit';
import { DIVERGENCE_THREAD_META } from '../engine/divergenceEngine';
import { formatGalacticYear } from '../engine/engine';
import { playDatapadTone } from '../engine/sound';
import { FactionCrestSvg } from './FactionAndRankSvg';

export interface DiplomaticSummitModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

const PILLAR_LABELS: Record<TreatyPillar | 'all', string> = {
  all: 'All',
  trade: 'Trade',
  security: 'Security',
  sovereignty: 'Sovereignty',
  humanitarian: 'Humanitarian',
};

const POSTURE_LABELS: Record<string, string> = {
  war: 'At War',
  neutral: 'Neutral',
  ceasefire: 'Ceasefire',
  trade_pact: 'Trade Pact',
  allied: 'Allied',
};

export const DiplomaticSummitModal: React.FC<DiplomaticSummitModalProps> = ({
  open,
  state,
  catalog,
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  const {latestStateRef}=useGameState();
  const publicAppointment=governingAppointment(state,catalog);
  const [activeTab, setActiveTab] = useState<'negotiate' | 'treaties' | 'archive'>('negotiate');
  const [pillarFilter, setPillarFilter] = useState<TreatyPillar | 'all'>('all');
  const [selectedFactionId, setSelectedFactionId] = useState<string>('');
  const [selectedTreatyId, setSelectedTreatyId] = useState<string>('hyperlane_free_trade_accord');
  const [selectedClauseIds, setSelectedClauseIds] = useState<string[]>([
    'tariff_reciprocity',
    'escort_corridor',
  ]);
  const [session, setSession] = useState<DiplomaticSummitSession | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmAbrogateId, setConfirmAbrogateId] = useState<string | null>(null);

  const summitGate = useMemo(
    () => checkDiplomaticSummitAccess(state, catalog),
    [state, catalog]
  );
  const summitState = useMemo(() => ensureDiplomaticSummitState(state), [state]);
  const venue = useMemo(() => getDiplomaticVenueForEra(state.eraId), [state.eraId]);
  const counterparts = useMemo(
    () => getEligibleSummitCounterparts(state, catalog),
    [state, catalog]
  );
  const allTreaties = useMemo(() => getAllTreatyBlueprints(), []);
  const allClauses = useMemo(() => getAllTreatyClauses(), []);
  const annualDividend = useMemo(() => getAnnualTreatyDividendTotal(state), [state]);
  const envoyRankTitle = useMemo(
    () => getDiplomaticSummitRankTitle(summitState),
    [summitState]
  );
  const highMandateUnlocked = useMemo(
    () => canUseHighMandateTactic(state, catalog),
    [state, catalog]
  );

  const activeJob = useMemo(
    () => catalog.jobs.find((j) => j.id === state.currentJobId),
    [catalog, state.currentJobId]
  );
  const playerRankTier=publicAppointment?.tier??Math.max(state.highestRankTier??1,activeJob?.rankTier??0);

  // Sync default counterpart when modal opens or era factions change
  useEffect(() => {
    if (!open) return;
    if (!selectedFactionId || !counterparts.some((c) => c.faction.id === selectedFactionId)) {
      if (counterparts.length > 0) {
        setSelectedFactionId(counterparts[0].faction.id);
      }
    }
  }, [open, counterparts, selectedFactionId]);

  const selectedTreaty = useMemo(
    () => allTreaties.find((t) => t.id === selectedTreatyId) ?? allTreaties[0],
    [allTreaties, selectedTreatyId]
  );
  const selectedCounterpart = useMemo(
    () => counterparts.find((c) => c.faction.id === selectedFactionId) ?? counterparts[0] ?? null,
    [counterparts, selectedFactionId]
  );

  const hostQuote=selectedCounterpart&&selectedTreaty?quoteDiplomaticSummitHost(state,catalog,selectedCounterpart.faction.id,selectedTreaty.id,selectedClauseIds):undefined;
  const publicHost=!!hostQuote?.publicOffice||!!publicAppointment;
  const projectedDividendQuote=hostQuote?.projectedAnnualDividend;
  const visibleTreaties = useMemo(() => {
    if (pillarFilter === 'all') return allTreaties;
    return allTreaties.filter((t) => t.pillar === pillarFilter);
  }, [allTreaties, pillarFilter]);

  const draftPreview = useMemo(() => {
    if (!selectedTreaty || !selectedCounterpart) return null;
    const chosen = allClauses.filter((c) => selectedClauseIds.includes(c.id));
    const targetConsensus = Math.max(
      62,
      Math.min(
        94,
        selectedTreaty.baseTargetConsensus +
          selectedCounterpart.targetModifier +
          chosen.reduce((s, c) => s + c.targetDelta, 0)
      )
    );
    const startingGoodwill = Math.max(
      28,
      Math.min(
        92,
        selectedCounterpart.startingGoodwill + chosen.reduce((s, c) => s + c.goodwillDelta, 0)
      )
    );
    const divergenceWeight = 6 + chosen.reduce((s, c) => s + c.divergenceBonus, 0);
    return {
      targetConsensus,
      startingGoodwill,
      projectedDividend:projectedDividendQuote??0,
      divergenceWeight,
    };
  }, [selectedTreaty, selectedCounterpart, allClauses, selectedClauseIds,publicHost,projectedDividendQuote]);

  if (!open) return null;

  const handleSelectTreaty = (treatyId: string) => {
    playDatapadTone('nav');
    setSelectedTreatyId(treatyId);
    const tpl = allTreaties.find((t) => t.id === treatyId);
    if (tpl) {
      setSelectedClauseIds(tpl.recommendedClauseIds.slice(0, 2));
    }
  };

  const handleToggleClause = (clauseId: string) => {
    playDatapadTone('nav');
    setSelectedClauseIds((prev) => {
      if (prev.includes(clauseId)) {
        return prev.filter((id) => id !== clauseId);
      }
      if (prev.length >= MAX_SELECTED_CLAUSES) {
        return [...prev.slice(1), clauseId];
      }
      return [...prev, clauseId];
    });
  };

  const handleConveneSummit = () => {
    if (!selectedCounterpart || !selectedTreaty) return;
    const latest=latestStateRef.current;if(latest!==state||!hostQuote?.eligible){setNotice('Terms changed. Review the current summit terms.');return;}
    const res = createDiplomaticSummitSession(
      latest,
      catalog,
      selectedCounterpart.faction.id,
      selectedTreaty.id,
      selectedClauseIds
    );
    if (res.error || !res.session) {
      playDatapadTone('alert');
      setNotice(res.error ?? 'Unable to convene diplomatic summit.');
      return;
    }
    playDatapadTone('holonet');
    setNotice(null);
    setSession(res.session);
  };

  const handlePlayTactic = (tacticId: DiplomaticTacticId) => {
    if (!session || session.status !== 'in_progress') return;
    const latest=latestStateRef.current;if(!latest)return;
    const res = playDiplomaticSummitRound(session,tacticId,latest,catalog);
    if (res.error) {
      playDatapadTone('alert');
      setNotice(res.error);
      return;
    }
    setNotice(null);
    setSession(res.session);
    const lastEntry = res.session.roundLog[res.session.roundLog.length - 1];
    if (res.session.status === 'historic_accord' || res.session.status === 'ratified') {
      playDatapadTone('victory');
    } else if (res.session.status === 'walkout' || res.session.status === 'deadlock') {
      playDatapadTone('alert');
    } else if (lastEntry?.counteredCrisis) {
      playDatapadTone('promote');
    } else {
      playDatapadTone('nav');
    }
  };

  const handleAutoResolve = () => {
    if (!session || session.status !== 'in_progress') return;
    const latest=latestStateRef.current;if(!latest)return;
    const resolved = autoResolveDiplomaticSummit(session,latest,catalog);
    setSession(resolved);
    setNotice(null);
    if (resolved.status === 'historic_accord' || resolved.status === 'ratified') {
      playDatapadTone('victory');
    } else {
      playDatapadTone('alert');
    }
  };

  const handleCommitOutcome = () => {
    if (!session || session.status === 'in_progress') return;
    const latest=latestStateRef.current;if(!latest)return;
    const res = commitDiplomaticSummitOutcome(latest,catalog,session);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('hyperspace');
      onCommitState(res.state, res.message);
      setSession(null);
      setActiveTab('treaties');
    } else {
      playDatapadTone('alert');
      onCommitState(res.state, res.message);
      setSession(null);
    }
  };

  const handleRenewTreaty = (treatyRecordId: string) => {
    const res = renewActiveTreaty(state, catalog, treatyRecordId);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('promote');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  const handleAbrogateTreaty = (treatyRecordId: string) => {
    const res = abrogateActiveTreaty(state, treatyRecordId);
    setNotice(res.message);
    setConfirmAbrogateId(null);
    if (res.success) {
      playDatapadTone('alert');
      onCommitState(res.state, res.message);
    }
  };

  const canConveneNow=!!hostQuote?.eligible;
  const conveneButtonLabel=canConveneNow&&hostQuote?'Convene Summit ('+(publicHost?'Public ':'Private ')+hostQuote.cost.toLocaleString()+' cr · '+hostQuote.actionCost+' AP)':hostQuote?.reason??'No verified summit terms';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Diplomatic Summit & Treaty Negotiation Chamber"
      data-testid="diplomatic-summit-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !session) onClose();
      }}
    >
      <div className="datapad-sheet-card w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#2A3B52] bg-[#0B111A] text-white overflow-hidden pb-safe-bottom">
        <SheetGrabHandle className="bg-[#0F1622]" onDismiss={!session ? onClose : undefined} />
        {breadcrumbBar}

        <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#E0A43E] truncate">
              {envoyRankTitle} · {summitState.activeTreaties.length} active treaties · Actual private dividend {annualDividend.toLocaleString()} cr/yr
            </div>
            <h2 className="font-display text-lg font-bold tracking-wide text-white truncate">
              Diplomatic Summit &amp; Treaty Chamber
            </h2>
          </div>
          <button
            type="button"
            data-testid="diplomatic-summit-close-btn"
            onClick={onClose}
            aria-label="Close Diplomatic Summit Chamber"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Primary Chamber Tabs */}
        {!session && (
          <div
            role="tablist"
            aria-label="Diplomatic summit sections"
            className="shrink-0 border-b border-[#1B2636] bg-[#0C131E] px-4 py-2 flex items-center gap-1.5 overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'negotiate'}
              data-testid="summit-tab-negotiate"
              onClick={() => {
                playDatapadTone('nav');
                setActiveTab('negotiate');
              }}
              className={`min-h-[44px] px-3.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'negotiate'
                  ? 'border-[#E0A43E] bg-[#1E170D] text-[#FDE68A]'
                  : 'border-[#1E2B3B] bg-[#0E1622] text-[#94A3B8] hover:text-white'
              }`}
            >
              Negotiate Summit ({MAX_SUMMITS_PER_YEAR - summitState.summitsHostedThisYear} left/yr)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'treaties'}
              data-testid="summit-tab-treaties"
              onClick={() => {
                playDatapadTone('nav');
                setActiveTab('treaties');
              }}
              className={`min-h-[44px] px-3.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'treaties'
                  ? 'border-[#38BDF8] bg-[#0E2236] text-white'
                  : 'border-[#1E2B3B] bg-[#0E1622] text-[#94A3B8] hover:text-white'
              }`}
            >
              Active Treaties ({summitState.activeTreaties.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'archive'}
              data-testid="summit-tab-archive"
              onClick={() => {
                playDatapadTone('nav');
                setActiveTab('archive');
              }}
              className={`min-h-[44px] px-3.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'archive'
                  ? 'border-[#38BDF8] bg-[#0E2236] text-white'
                  : 'border-[#1E2B3B] bg-[#0E1622] text-[#94A3B8] hover:text-white'
              }`}
            >
              Summit Archive ({summitState.history.length})
            </button>
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-4 sm:p-5 space-y-4">
          {notice && (
            <div
              data-testid="diplomatic-summit-notice"
              className="rounded-xl border border-[#38BDF8]/45 bg-[#0C1D2E] px-3.5 py-2.5 text-xs text-[#BAE6FD]"
            >
              {notice}
            </div>
          )}

          {/* ================================================================
              ACTIVE LIVE SUMMIT MINI-GAME (4-ROUND NEGOTIATION)
             ================================================================ */}
          {session ? (
            <div data-testid="summit-live-arena" className="space-y-4">
              {/* Venue & Envoy Briefing Header */}
              <section className="rounded-xl border border-[#283B54] bg-[#0E1624] p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                      {session.venue.name} · Round {session.round}/{session.maxRounds} ·{' '}
                      {session.targetFactionName}
                    </div>
                    <h3 className="font-display text-base font-bold text-white mt-0.5">
                      {session.treatyTitle}
                    </h3>
                    <p className="text-xs text-[#9FB0C3] mt-1">
                      Counterpart: <strong className="text-white">{session.envoyName}</strong> ·{' '}
                      {session.envoyArchetype.title}
                    </p>
                  </div>

                  {session.status === 'in_progress' && (
                    <button
                      type="button"
                      data-testid="summit-auto-resolve-btn"
                      onClick={handleAutoResolve}
                      className="min-h-[44px] px-3 rounded-lg border border-[#38BDF8]/45 bg-[#0E2236] text-xs font-semibold text-[#BAE6FD] hover:bg-[#16314B] whitespace-nowrap shrink-0"
                    >
                      Auto-Resolve
                    </button>
                  )}
                </div>

                <p className="text-xs italic text-[#CBD5E1] border-t border-white/[0.07] pt-2.5">
                  “{session.envoyArchetype.openingLine}”
                </p>

                {/* Live Gauges: Consensus, Goodwill, Leverage */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {/* Consensus Gauge */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono-tabular text-xs">
                      <span className="text-[#CBD5E1] font-semibold">Treaty Consensus</span>
                      <span
                        data-testid="summit-consensus-value"
                        className={
                          session.consensus >= session.targetConsensus
                            ? 'text-[#6EE7B7] font-bold'
                            : 'text-[#FDE68A] font-bold'
                        }
                      >
                        {session.consensus}% / {session.targetConsensus}% Target
                      </span>
                    </div>
                    <div className="relative h-3 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          session.consensus >= session.targetConsensus
                            ? 'bg-[#4EBA87]'
                            : 'bg-[#E0A43E]'
                        }`}
                        style={{ width: `${session.consensus}%` }}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-white"
                        style={{ left: `${session.targetConsensus}%` }}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                      Historic Accord at {Math.min(100, session.targetConsensus + 10)}%+ (50+ Goodwill)
                    </div>
                  </div>

                  {/* Goodwill Gauge */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono-tabular text-xs">
                      <span className="text-[#CBD5E1] font-semibold">Delegation Goodwill</span>
                      <span
                        data-testid="summit-goodwill-value"
                        className={
                          session.goodwill <= 28
                            ? 'text-[#FCA5A5] font-bold'
                            : session.goodwill >= 60
                              ? 'text-[#6EE7B7] font-bold'
                              : 'text-[#7DD3FC] font-bold'
                        }
                      >
                        {session.goodwill}% ·{' '}
                        {session.goodwill <= 28
                          ? 'Walkout Risk'
                          : session.goodwill >= 60
                            ? 'Receptive'
                            : 'Cautious'}
                      </span>
                    </div>
                    <div className="h-3 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          session.goodwill <= 28
                            ? 'bg-[#EF4444]'
                            : session.goodwill >= 60
                              ? 'bg-[#38BDF8]'
                              : 'bg-[#F59E0B]'
                        }`}
                        style={{ width: `${session.goodwill}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between font-mono-tabular text-[10px] text-[#94A3B8]">
                      <span>
                        Diplomatic Leverage:{' '}
                        <strong className="text-[#FDE68A]">
                          {session.leverage}/{session.maxLeverage}
                        </strong>
                      </span>
                      <span>
                        No private dividend{session.publicOffice?' · public hosting':''}
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Active Crisis & Tactics OR Final Outcome Verdict */}
              {session.status === 'in_progress' ? (
                <>
                  <section
                    data-testid="summit-crisis-card"
                    className="rounded-xl border border-[#E0A43E]/50 bg-[#1A150D] p-3.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#FDE68A]">
                        <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Round {session.round} Floor Crisis: {session.currentCrisis.title}</span>
                      </div>
                      <span className="font-mono-tabular text-[11px] text-[#FCA5A5]">
                        Risk: -{session.currentCrisis.goodwillPressure} Goodwill
                      </span>
                    </div>
                    <p className="text-xs text-[#E2E8F0] leading-relaxed">
                      {session.currentCrisis.description}
                    </p>
                    <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                      Best Counter:{' '}
                      <strong>
                        {DIPLOMATIC_TACTICS.find(
                          (t) => t.id === session.currentCrisis.counterTactic
                        )?.label ?? 'Principled Persuasion'}
                      </strong>{' '}
                      · Envoy Favors:{' '}
                      <strong>
                        {DIPLOMATIC_TACTICS.find(
                          (t) => t.id === session.envoyArchetype.preferredTactic
                        )?.shortLabel ?? 'Persuade'}
                      </strong>
                    </div>
                  </section>

                  <section className="space-y-2">
                    <h4 className="text-xs font-bold text-[#CBD5E1]">
                      Choose Diplomatic Response (Round {session.round} of {session.maxRounds})
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {DIPLOMATIC_TACTICS.map((tactic) => {
                        const isCounter = session.currentCrisis.counterTactic === tactic.id;
                        const isPreferred = session.envoyArchetype.preferredTactic === tactic.id;
                        const needsLeverage = session.leverage < tactic.leverageCost;
                        const mandateBlocked =
                          tactic.id === 'executive_force_command' && !highMandateUnlocked;
                        const disabled = needsLeverage || mandateBlocked;

                        return (
                          <button
                            key={tactic.id}
                            type="button"
                            data-testid={`summit-tactic-${tactic.id}`}
                            disabled={disabled}
                            onClick={() => handlePlayTactic(tactic.id)}
                            className={`min-h-[64px] rounded-xl border p-3 text-left transition-colors active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed ${
                              isCounter && !disabled
                                ? 'border-[#4EBA87]/70 bg-[#0D1E18] hover:border-[#6EE7B7]'
                                : 'border-[#25364C] bg-[#101824] hover:border-[#38BDF8]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                                {mandateBlocked ? (
                                  <Lock className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" aria-hidden="true" />
                                ) : isCounter ? (
                                  <Zap className="w-3.5 h-3.5 text-[#6EE7B7] shrink-0" aria-hidden="true" />
                                ) : null}
                                <span>{tactic.label}</span>
                              </span>
                              <span className="font-mono-tabular text-[10px] text-[#7DD3FC] shrink-0">
                                {tactic.statHint}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#9FB0C3] mt-1 leading-snug">
                              {tactic.description}
                            </p>
                            {(isCounter || isPreferred || needsLeverage || mandateBlocked) && (
                              <div className="mt-1.5 font-mono-tabular text-[10px] text-[#6EE7B7]">
                                {mandateBlocked
                                  ? 'Locked: Requires Force 45+ or Rank Tier 10+'
                                  : needsLeverage
                                    ? 'Need 1 Leverage (Concede or Counter Crisis to earn)'
                                    : [
                                        isCounter ? 'Counters Active Crisis (+8% & +1 Leverage)' : '',
                                        isPreferred ? 'Envoy Favored (+4% & +5 Goodwill)' : '',
                                      ]
                                        .filter(Boolean)
                                        .join(' · ')}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                </>
              ) : (
                <section
                  data-testid="summit-verdict-card"
                  className={`rounded-xl border p-4 space-y-3 ${
                    session.status === 'historic_accord'
                      ? 'border-[#E0A43E] bg-[#1D160A]'
                      : session.status === 'ratified'
                        ? 'border-[#4EBA87] bg-[#0C1D17]'
                        : 'border-[#EF4444]/60 bg-[#1C0F14]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {session.status === 'historic_accord' ? (
                      <Award className="w-5 h-5 text-[#FDE68A] shrink-0" aria-hidden="true" />
                    ) : session.status === 'ratified' ? (
                      <CheckCircle2 className="w-5 h-5 text-[#6EE7B7] shrink-0" aria-hidden="true" />
                    ) : (
                      <ShieldAlert className="w-5 h-5 text-[#FCA5A5] shrink-0" aria-hidden="true" />
                    )}
                    <div>
                      <h4 className="font-display text-base font-bold text-white">
                        {session.status === 'historic_accord'
                          ? 'Historic Accord Achieved — Permanent Treaty'
                          : session.status === 'ratified'
                            ? 'Treaty Ratified by Both Delegations'
                            : session.status === 'walkout'
                              ? 'Delegation Walkout — Summit Collapsed'
                              : 'Floor Deadlock — Ratification Shortfall'}
                      </h4>
                      <div className="font-mono-tabular text-xs text-[#CBD5E1]">
                        Final Consensus {session.consensus}% (Target {session.targetConsensus}%) ·
                        Goodwill {session.goodwill}%
                      </div>
                    </div>
                  </div>

                  {session.status === 'historic_accord' || session.status === 'ratified' ? (
                    <div className="border-t border-white/10 pt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono-tabular text-xs text-[#D1FAE5]">
                      <div>
                        <strong>{session.publicOffice?'Public treaty · ':''}No private dividend</strong>
                      </div>
                      <div>
                        Term:{' '}
                        <strong>
                          {session.status === 'historic_accord'&&!session.publicOffice
                            ? 'Permanent (Dynastic)'
                            : `${selectedTreaty?.durationYears ?? 8} Galactic Years`}
                        </strong>
                      </div>
                      <div>
                        Standing Gain:{' '}
                        <strong>
                          +
                          {Math.round(
                            session.projectedRepBonus *
                              (session.status === 'historic_accord' ? 1.25 : 1)
                          )}{' '}
                          {session.targetFactionName} Rep
                        </strong>
                      </div>
                      <div>
                        Divergence Ripple:{' '}
                        <strong>
                          +
                          {session.status === 'historic_accord'
                            ? session.projectedDivergenceBonus + 6
                            : session.projectedDivergenceBonus}
                          % Thread Pressure
                        </strong>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[#FECACA] leading-relaxed">
                      Talks concluded without a signed treaty. Your delegation retains +1 Charisma
                      from chamber negotiations, though counterpart standing suffered.
                    </p>
                  )}

                  <button
                    type="button"
                    data-testid="summit-commit-outcome-btn"
                    onClick={handleCommitOutcome}
                    className="w-full min-h-[48px] rounded-xl bg-[#E0A43E] px-4 text-sm font-bold text-[#090D12] hover:bg-[#EEB854] inline-flex items-center justify-center gap-2"
                  >
                    <FileSignature className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {session.status === 'historic_accord' || session.status === 'ratified'
                        ? 'Sign & Seal Treaty'
                        : 'Adjourn Summit'}
                    </span>
                  </button>
                </section>
              )}

              {/* Round Exchange Log */}
              {session.roundLog.length > 0 && (
                <section className="space-y-2">
                  <h4 className="text-xs font-bold text-[#94A3B8]">Chamber Minutes</h4>
                  <div className="space-y-1.5">
                    {[...session.roundLog].reverse().map((entry) => (
                      <div
                        key={entry.round}
                        className="rounded-lg border border-white/[0.08] bg-[#0D141F] p-2.5 space-y-1 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px]">
                          <span className="font-semibold text-white">
                            R{entry.round} · {entry.tacticLabel}
                          </span>
                          <span className="text-[#94A3B8]">
                            <span
                              className={
                                entry.consensusDelta >= 0 ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
                              }
                            >
                              {entry.consensusDelta >= 0 ? '+' : ''}
                              {entry.consensusDelta}% Consensus
                            </span>
                            {' · '}
                            <span
                              className={
                                entry.goodwillDelta >= 0 ? 'text-[#7DD3FC]' : 'text-[#FCA5A5]'
                              }
                            >
                              {entry.goodwillDelta >= 0 ? '+' : ''}
                              {entry.goodwillDelta} Goodwill
                            </span>
                          </span>
                        </div>
                        <p className="text-[11px] text-[#CBD5E1] leading-snug">{entry.narration}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          ) : activeTab === 'negotiate' ? (
            /* ================================================================
               STAGE A: CONVENE & DRAFT TREATY
               ================================================================ */
            <div className="space-y-4">
              {!summitGate.allowed && summitGate.reason && (
                <div
                  data-testid="summit-gate-lock-banner"
                  className="rounded-xl border border-[#E0A43E]/45 bg-[#1B150B] p-3.5 text-xs text-[#FDE68A] flex items-start gap-2.5"
                >
                  <Lock className="w-4 h-4 shrink-0 mt-0.5 text-[#E0A43E]" aria-hidden="true" />
                  <div>
                    <div className="font-bold">High-Ranking Political Credentials Required</div>
                    <p className="text-[#F4D18C] mt-0.5 leading-relaxed">{summitGate.reason}</p>
                  </div>
                </div>
              )}

              {/* Era Diplomatic Venue */}
              <section className="rounded-xl border border-[#22344B] bg-[#0E1624] p-3.5 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px] text-[#7DD3FC]">
                  <span className="inline-flex items-center gap-1.5">
                    <Landmark className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{publicHost?'Actual governing chamber':venue.name}</span>
                  </span>
                  <span>
                    {publicHost&&hostQuote?.siteId?(catalog.planets.find(p=>p.id===hostQuote.siteId)?.name??hostQuote.siteId):venue.planetName} · Tier {playerRankTier} · {state.actionsRemaining} Actions
                  </span>
                </div>
                <p className="text-xs text-[#9FB0C3] leading-relaxed">{publicHost?'Current verified public appointment; host expenses are institutional.':venue.atmosphere}</p>
              </section>

              {/* Step 1: Select Counterpart Delegation */}
              <section className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[#CBD5E1]">
                    1. Select Counterpart Delegation ({counterparts.length})
                  </h3>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    Era Active Powers
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {counterparts.map((cp) => {
                    const selected = selectedCounterpart?.faction.id === cp.faction.id;
                    return (
                      <button
                        key={cp.faction.id}
                        type="button"
                        data-testid={`summit-counterpart-${cp.faction.id}`}
                        onClick={() => {
                          playDatapadTone('nav');
                          setSelectedFactionId(cp.faction.id);
                        }}
                        className={`min-h-[56px] rounded-xl border p-2.5 text-left flex items-center gap-2.5 transition-colors ${
                          selected
                            ? 'border-[#E0A43E] bg-[#1B160C]'
                            : 'border-[#1E2B3B] bg-[#0D131D] hover:border-[#38BDF8]/50'
                        }`}
                      >
                        <FactionCrestSvg
                          factionId={cp.faction.id}
                          factionName={cp.faction.shortName ?? cp.faction.name}
                          size={30}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white truncate">
                              {cp.faction.shortName ?? cp.faction.name}
                            </span>
                            <span
                              className={`font-mono-tabular text-[11px] font-semibold shrink-0 ${
                                cp.difficultyLabel === 'Receptive'
                                  ? 'text-[#6EE7B7]'
                                  : cp.difficultyLabel === 'Hostile'
                                    ? 'text-[#FCA5A5]'
                                    : 'text-[#FDE68A]'
                              }`}
                            >
                              {cp.difficultyLabel}
                            </span>
                          </div>
                          <div className="font-mono-tabular text-[10px] text-[#94A3B8] truncate mt-0.5">
                            {POSTURE_LABELS[cp.posture] ?? cp.posture} · Rep {cp.reputation} ·{' '}
                            {cp.archetype.title}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Step 2: Select Treaty Blueprint */}
              <section className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[#CBD5E1]">2. Select Treaty Agenda</h3>
                  <div
                    role="tablist"
                    aria-label="Filter treaties by pillar"
                    className="flex flex-wrap items-center gap-1"
                  >
                    {(['all', 'trade', 'security', 'sovereignty', 'humanitarian'] as const).map(
                      (p) => (
                        <button
                          key={p}
                          type="button"
                          role="tab"
                          aria-selected={pillarFilter === p}
                          onClick={() => {
                            playDatapadTone('nav');
                            setPillarFilter(p);
                          }}
                          className={`min-h-[36px] px-2.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                            pillarFilter === p
                              ? 'border-[#38BDF8] bg-[#0F2438] text-white'
                              : 'border-[#1E2B3B] bg-[#0C131E] text-[#94A3B8] hover:text-white'
                          }`}
                        >
                          {PILLAR_LABELS[p]}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {visibleTreaties.map((t) => {
                    const selected = selectedTreaty?.id === t.id;
                    const tierLocked = playerRankTier < t.minRankTier;
                    const linkedThread = DIVERGENCE_THREAD_META.find(
                      (m) => m.id === t.linkedDivergenceThreadId
                    );
                    return (
                      <button
                        key={t.id}
                        type="button"
                        data-testid={`summit-treaty-${t.id}`}
                        onClick={() => handleSelectTreaty(t.id)}
                        className={`rounded-xl border p-3 text-left space-y-1.5 transition-colors ${
                          selected
                            ? 'border-[#E0A43E] bg-[#1B160C]'
                            : tierLocked
                              ? 'border-[#1B2432] bg-[#0B1018] opacity-70'
                              : 'border-[#1E2B3B] bg-[#0D131D] hover:border-[#38BDF8]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-mono-tabular text-[10px]">
                          <span className={tierLocked ? 'text-[#FCA5A5]' : 'text-[#7DD3FC]'}>
                            {PILLAR_LABELS[t.pillar]} · Tier {t.minRankTier}+ ·{' '}
                            {POSTURE_LABELS[t.postureUpgrade]}
                          </span>
                          <span className="text-[#6EE7B7] font-bold">
                            No private dividend
                          </span>
                        </div>
                        <div className="text-xs font-bold text-white">{t.title}</div>
                        <p className="text-[11px] text-[#94A3B8] leading-snug line-clamp-2">
                          {publicHost?'Review this finite negotiated agreement. Actual public implementation is quoted separately.':t.summary}
                        </p>
                        <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                          {publicHost?'Public host terms confirmed on selection':'Private cost '+t.costCredits.toLocaleString()+' cr'} · {t.durationYears} yr
                          {linkedThread ? ` · Feeds ${linkedThread.label}` : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Step 3: Modular Treaty Clauses */}
              <section className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[#CBD5E1]">
                    3. Customize Treaty Clauses ({selectedClauseIds.length}/{MAX_SELECTED_CLAUSES})
                  </h3>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    Balance negotiated tradeoffs and actual consent
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {allClauses.map((clause) => {
                    const active = selectedClauseIds.includes(clause.id);
                    return (
                      <button
                        key={clause.id}
                        type="button"
                        data-testid={`summit-clause-${clause.id}`}
                        onClick={() => handleToggleClause(clause.id)}
                        className={`min-h-[52px] rounded-xl border p-2.5 text-left space-y-1 transition-colors ${
                          active
                            ? 'border-[#38BDF8] bg-[#0D2134]'
                            : 'border-[#1E2B3B] bg-[#0C121B] hover:border-[#38BDF8]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white">{clause.label}</span>
                          <span className="font-mono-tabular text-[10px] text-[#7DD3FC] shrink-0">
                            {clause.targetDelta <= 0 ? `${clause.targetDelta}% Target` : `+${clause.targetDelta}% Target`}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#94A3B8] leading-snug">{clause.summary}</p>
                        <div className="font-mono-tabular text-[10px] text-[#CBD5E1]">
                          {!publicHost&&clause.annualDividendDelta !== 0 &&
                            `${clause.annualDividendDelta > 0 ? '+' : ''}${clause.annualDividendDelta.toLocaleString()} cr/yr · `}
                          {clause.goodwillDelta !== 0 &&
                            `${clause.goodwillDelta > 0 ? '+' : ''}${clause.goodwillDelta} Goodwill · `}
                          +{clause.divergenceBonus}% Divergence
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Live Summit Summary & Convene CTA */}
              {draftPreview && selectedCounterpart && selectedTreaty && (
                <section className="rounded-xl border border-[#2B3F59] bg-[#0F1826] p-4 space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-tabular text-xs">
                    <div>
                      <div className="text-[10px] text-[#94A3B8]">Ratify Target</div>
                      <div className="font-bold text-[#FDE68A]">
                        {draftPreview.targetConsensus}% Consensus
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#94A3B8]">Opening Goodwill</div>
                      <div className="font-bold text-[#7DD3FC]">
                        {draftPreview.startingGoodwill}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#94A3B8]">{publicHost?'Household dividend':'Private annual dividend'}</div>
                      <div className="font-bold text-[#6EE7B7]">
                        {draftPreview.projectedDividend>0?draftPreview.projectedDividend.toLocaleString()+' cr/yr':'None'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#94A3B8]">{publicHost?'Actual venue':'Canon Ripple'}</div>
                      <div className="font-bold text-[#C4B5FD]">
                        {publicHost?(catalog.planets.find(p=>p.id===hostQuote?.siteId)?.name??'No verified site'):'+'+draftPreview.divergenceWeight+'% Pressure'}
                      </div>
                    </div>
                  </div>

                  {hostQuote&&<p data-testid="summit-exact-host-terms" className="text-xs text-[#CBD5E1]">{publicHost?'Public treasury':'Personal cash'} · {hostQuote.cost.toLocaleString()} cr · {hostQuote.actionCost} AP. {hostQuote.reason}</p>}
                  <button
                    type="button"
                    data-testid="summit-convene-btn"
                    disabled={!canConveneNow}
                    onClick={handleConveneSummit}
                    className="w-full min-h-[48px] rounded-xl bg-[#E0A43E] px-4 text-sm font-bold text-[#090D12] hover:bg-[#EEB854] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Handshake className="w-4 h-4" aria-hidden="true" />
                    <span>{conveneButtonLabel}</span>
                  </button>
                </section>
              )}
            </div>
          ) : activeTab === 'treaties' ? (
            /* ================================================================
               ACTIVE TREATIES LEDGER
               ================================================================ */
            <div data-testid="summit-active-treaties-list" className="space-y-3">
              {summitState.activeTreaties.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#26364D] p-5 text-center space-y-2">
                  <Scale className="w-6 h-6 text-[#64748B] mx-auto" aria-hidden="true" />
                  <div className="text-sm font-semibold text-white">No Active Treaties Ratified</div>
                  <p className="text-xs text-[#94A3B8]">
                    Convene a Diplomatic Summit to negotiate trade, defense, armistice, or
                    sovereignty accords with rival galactic powers.
                  </p>
                </div>
              ) : (
                summitState.activeTreaties.map((tr) => {
                  const confirming = confirmAbrogateId === tr.id;
                  return (
                    <article
                      key={tr.id}
                      data-testid={`active-treaty-${tr.treatyId}`}
                      className={`rounded-xl border p-4 space-y-2.5 ${
                        tr.grade === 'historic_accord'
                          ? 'border-[#E0A43E]/60 bg-[#17130B]'
                          : 'border-[#25364C] bg-[#0F1622]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                            {tr.grade === 'historic_accord'
                              ? 'Permanent Historic Accord'
                              : `${tr.remainingYears} yr remaining`}
                            {' · '}
                            {tr.targetFactionName}
                            {' · '}
                            {POSTURE_LABELS[tr.postureGranted] ?? tr.postureGranted}
                            {tr.inherited ? ' · Dynastic Accord' : ''}
                          </div>
                          <h4 className="font-display text-base font-bold text-white mt-0.5">
                            {tr.title}
                          </h4>
                        </div>
                        <div className="font-mono-tabular text-right shrink-0">
                          <div className="text-xs font-bold text-[#6EE7B7]">
                            {tr.publicSource?'Public treaty · ':''}No private dividend
                          </div>
                          <div className="text-[10px] text-[#94A3B8]">
                            Signed {formatGalacticYear(tr.signedYear)}
                          </div>
                        </div>
                      </div>

                      {tr.clauseLabels.length > 0 && (
                        <div className="text-xs text-[#CBD5E1]">
                          Clauses: {tr.clauseLabels.join(' · ')}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
                        <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                          Venue: {tr.venueName}
                        </span>
                        <div className="flex items-center gap-2">
                          {tr.remainingYears!==null&&!tr.publicSource&&!publicHost&& (
                            <button
                              type="button"
                              data-testid={`renew-treaty-${tr.treatyId}`}
                              disabled={!summitGate.allowed || state.credits < 3500}
                              onClick={() => handleRenewTreaty(tr.id)}
                              className="min-h-[40px] px-3 rounded-lg border border-[#38BDF8]/50 bg-[#0E2236] text-xs font-semibold text-[#BAE6FD] hover:bg-[#16314B] disabled:opacity-40 inline-flex items-center gap-1.5"
                            >
                              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Renew (+6 yr · 3,500 cr)</span>
                            </button>
                          )}
                          {tr.publicSource||publicHost?<span className="text-xs text-[#CBD5E1]">Public treaty: use actual summit for renegotiation.</span>:confirming ? (
                            <button
                              type="button"
                              data-testid={`confirm-abrogate-${tr.treatyId}`}
                              onClick={() => handleAbrogateTreaty(tr.id)}
                              className="min-h-[40px] px-3 rounded-lg bg-[#DC4C4C] text-xs font-bold text-white"
                            >
                              Confirm Breach (-14 Rep)
                            </button>
                          ) : (
                            <button
                              type="button"
                              data-testid={`abrogate-treaty-${tr.treatyId}`}
                              onClick={() => setConfirmAbrogateId(tr.id)}
                              className="min-h-[40px] px-3 rounded-lg border border-[#DC4C4C]/45 bg-[#211115] text-xs font-semibold text-[#FCA5A5] hover:border-[#DC4C4C]"
                            >
                              Abrogate
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          ) : (
            /* ================================================================
               SUMMIT ARCHIVE
               ================================================================ */
            <div data-testid="summit-archive-list" className="space-y-2.5">
              {summitState.history.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#26364D] p-5 text-center text-xs text-[#94A3B8]">
                  No diplomatic summits recorded yet. Convene your first summit to build a
                  senatorial treaty record.
                </div>
              ) : (
                summitState.history.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border border-[#1E2B3B] bg-[#0D141F] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{h.treatyTitle}</div>
                      <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {formatGalacticYear(h.year)} · {h.targetFactionName} · Consensus{' '}
                        {h.finalConsensus}%/{h.targetConsensus}%
                      </div>
                    </div>
                    <div className="font-mono-tabular text-right shrink-0">
                      <div
                        className={`text-xs font-bold ${
                          h.grade === 'historic_accord'
                            ? 'text-[#FDE68A]'
                            : h.grade === 'ratified'
                              ? 'text-[#6EE7B7]'
                              : 'text-[#FCA5A5]'
                        }`}
                      >
                        {h.grade === 'historic_accord'
                          ? 'Historic Accord'
                          : h.grade === 'ratified'
                            ? 'Ratified'
                            : h.grade === 'walkout'
                              ? 'Walkout'
                              : 'Deadlock'}
                      </div>
                      {h.annualDividend > 0 && (
                        <div className="text-[10px] text-[#6EE7B7]">
                          Historical recorded amount {h.annualDividend.toLocaleString()} cr/yr · not future income
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Diplomatic Prestige Footer Note */}
          {!session && (
            <div className="rounded-xl border border-white/[0.06] bg-[#090F18] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px] text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                <span>
                  {summitState.treatiesRatifiedCount} Ratified · {summitState.historicAccordsCount}{' '}
                  Historic Accords
                </span>
              </span>
              <span>Signed diplomatic terms and local implementation, never automatic private dividends.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
