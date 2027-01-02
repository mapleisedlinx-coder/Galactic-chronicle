import React, { useMemo, useState } from 'react';
import {
  Archive,
  BookOpen,
  Briefcase,
  ChevronRight,
  FastForward,
  HeartPulse,
  History,
  Mail,
  Orbit,
  Radio,
  RadioTower,
  Rocket,
  Scale,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { getJobById } from '../engine/catalogIndex';
import { formatGalacticYear } from '../engine/enginePrimitives';
import { buildPreYearLedger } from '../engine/preYearLedger';
import { deriveCrossSystemRipples, redeemCrossSystemFavor } from '../engine/crossSystemRipples';
import { claimArcadeFocusSurge, getArcadeMasterySummary } from '../engine/arcadeMastery';
import { getForceChildEraPrompt } from '../engine/dynastyPactsAndMilestones';
import { fastForwardToYouthMilestone } from '../engine/youthFastTrack';
import {
  deriveYearlyDispatches,
  readSovereignHorizon,
  resolveYearlyDispatch,
  type YearlyDispatch,
} from '../engine/livingDrama';
import type { CharacterState, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { PortraitStudio } from './PortraitStudio';
import {
  getActiveEraPrologue,
  getPendingEraPrologueCarryovers,
} from '../engine/eraPrologues';
import { PreYearLedgerModal } from './PreYearLedgerModal';
import { RivalShowdownModal } from './RivalShowdownModal';
import { LivingTestamentModal } from './LivingTestamentModal';
import { EraPrologueModal } from './EraPrologueModal';
import './unifiedHorizon.css';

interface PriorityItem {
  key: string;
  title: string;
  detail: string;
  urgent?: boolean;
}

interface Props {
  state: CharacterState;
  catalog: GameCatalog;
  title: string;
  priorities: PriorityItem[];
  links: Map<string, () => void>;
  commit: ExpansionCommitFn;
}

const PRIORITY_ICONS: Record<string, typeof Users> = {
  beacon: RadioTower,
  tribunal: Scale,
  ships: Rocket,
  bacta: HeartPulse,
  health: HeartPulse,
  letters: Mail,
  role: Briefcase,
  jobs: Briefcase,
  youth: BookOpen,
  recorder: Archive,
  debt: Wallet,
  winds: Orbit,
  'last-seat': Radio,
  log: BookOpen,
  dispatch: Radio,
  wars: Orbit,
  'living-galaxy': Orbit,
};

export const UnifiedYearBrief: React.FC<Props> = ({
  state,
  catalog,
  title,
  priorities,
  links,
  commit,
}) => {
  const [activeTab, setActiveTab] = useState<'drama' | 'ripples' | 'arcade'>('drama');
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [testamentOpen, setTestamentOpen] = useState(false);
  const [prologueOpen, setPrologueOpen] = useState(false);
  const [activeShowdown, setActiveShowdown] = useState<YearlyDispatch | null>(null);

  const ledger = useMemo(() => buildPreYearLedger(state, catalog), [state, catalog]);
  const ripples = useMemo(() => deriveCrossSystemRipples(state), [state]);
  const mastery = useMemo(() => getArcadeMasterySummary(state), [state]);
  const dispatches = useMemo(() => deriveYearlyDispatches(state), [state]);
  const sh = useMemo(() => readSovereignHorizon(state.sovereignHorizon), [state.sovereignHorizon]);
  const activePrologue = useMemo(() => getActiveEraPrologue(state, catalog), [state, catalog]);
  const pendingCarryovers = useMemo(() => getPendingEraPrologueCarryovers(state), [state]);

  const openDispatchCount = dispatches.filter((d) => !d.resolved).length;

  const netSigned =
    ledger.projectedNet >= 0
      ? `+${ledger.projectedNet.toLocaleString()} cr`
      : `−${Math.abs(ledger.projectedNet).toLocaleString()} cr`;

  const urgentRecoveryCount =
    (ledger.courtMartial.pending ? 1 : 0) + ledger.buybacks.length;

  const handleRedeemFavor = (favorId: string) => {
    const res = redeemCrossSystemFavor(state, favorId);
    commit(res.state, res.message, res.success ? 'confirm' : 'alert');
  };

  const handleFocusSurge = () => {
    const res = claimArcadeFocusSurge(state);
    commit(res.state, res.message, res.success ? 'confirm' : 'alert');
  };

  const pendingForceChildPrompt = useMemo(() => {
    for (const rel of state.relationships ?? []) {
      if (rel.alive === false) continue;
      if (!rel.isChild && !/child|son|daughter|heir/i.test(rel.role ?? '')) continue;
      const prompt = getForceChildEraPrompt(state, rel, catalog);
      if (prompt && !prompt.existingDecision) return prompt;
    }
    return null;
  }, [state, catalog]);

  const handleYouthFastTrack = (targetAge: 12 | 16) => {
    const res = fastForwardToYouthMilestone(state, catalog, targetAge);
    commit(res.state, res.stoppedReason, res.reachedTarget ? 'confirm' : 'nav');
  };

  const handleResolveDispatch = (dispatch: YearlyDispatch, optionId: 'primary' | 'secondary' | 'showdown') => {
    if (optionId === 'showdown') {
      setActiveShowdown(dispatch);
      return;
    }
    const res = resolveYearlyDispatch(state, dispatch.id, optionId);
    commit(res.state, res.message, res.success ? 'confirm' : 'alert');
  };

  return (
    <>
      <section className="uh-brief" data-testid="unified-year-brief" aria-label="Unified Year Brief">
        <header className="uh-brief-head">
          <div>
            <div className="uh-kicker">
              <span>Year brief</span>
              <span aria-hidden="true">·</span>
              <span>Age {state.age}</span>
              <span aria-hidden="true">·</span>
              <span>{formatGalacticYear(state.currentYear)}</span>
              <span aria-hidden="true">·</span>
              <span>
                {state.sandboxRules?.unlimitedActions
                  ? 'Unlimited AP'
                  : `${state.actionsRemaining} AP left`}
              </span>
            </div>
            <h2 className="uh-brief-title">Priorities, Ledger &amp; Connections</h2>
          </div>

          <button
            type="button"
            className="uh-ledger-trigger"
            data-testid="open-pre-year-ledger"
            data-deficit={ledger.deficitWarning ? 'true' : 'false'}
            onClick={() => setLedgerOpen(true)}
          >
            <Wallet size={16} aria-hidden="true" />
            <span>
              Pre-Year Ledger ·{' '}
              <span className={`uh-num ${ledger.projectedNet >= 0 ? 'uh-pos' : 'uh-neg'}`}>
                {netSigned}
              </span>
            </span>
          </button>
        </header>

        <div className="uh-brief-grid">
          {/* Left column: Identity, Vitals & Actionable Priorities */}
          <div className="uh-col">
            <PortraitStudio key={state.id} state={state} commit={commit} title={title} job={getJobById(catalog,state.currentJobId)} />

            <button
              type="button"
              className="lc-vitals"
              onClick={links.get('jump-health')}
              aria-label="Open health and wellness"
            >
              {(
                [
                  ['Health', state.stats.health],
                  ['Morale', state.stats.morale],
                  ['Stress', state.deepLife?.stress ?? 0],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <small>
                    {label} <b className="uh-num">{value}</b>
                  </small>
                  <div>
                    <i
                      style={{
                        width: value + '%',
                        background:
                          (label === 'Stress' ? value >= 65 : value < 40) ? '#ff9379' : undefined,
                      }}
                    />
                  </div>
                </div>
              ))}
            </button>

            {activePrologue && (
              <div
                className="uh-alert-strip"
                data-testid="brief-era-prologue-spotlight"
                style={{ borderColor: 'rgba(224, 164, 62, 0.5)', background: '#171209' }}
              >
                <div className="min-w-0">
                  <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#E0A43E] inline-flex items-center gap-1">
                    <History size={12} aria-hidden="true" />
                    <span>
                      {activePrologue.prologue.kicker} · {activePrologue.careerLensLabel}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-white">
                    {activePrologue.prologue.title}
                  </div>
                </div>
                <button
                  type="button"
                  className="uh-action-btn uh-primary"
                  data-testid="open-era-prologue-modal"
                  onClick={() => setPrologueOpen(true)}
                >
                  Make Turning-Point Choice
                </button>
              </div>
            )}

            {!activePrologue && pendingCarryovers.length > 0 && (
              <div
                className="uh-alert-strip"
                data-testid="brief-era-carryover-queued"
                style={{ borderColor: 'rgba(78, 168, 222, 0.45)', background: '#0E1722' }}
              >
                <span className="text-xs text-[#CBD5E1]">
                  <strong className="text-[#7DD3FC]">Turning-Point Echo Queued:</strong>{' '}
                  {pendingCarryovers[0].choiceLabel} resolves in{' '}
                  {formatGalacticYear(pendingCarryovers[0].carryoverYear)}.
                </span>
              </div>
            )}

            {pendingForceChildPrompt && (
              <div
                className="uh-alert-strip"
                data-testid="brief-force-child-dilemma"
                style={{ borderColor: 'rgba(192, 132, 252, 0.5)', background: '#161026' }}
              >
                <div className="min-w-0">
                  <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#C084FC] inline-flex items-center gap-1">
                    <Sparkles size={12} aria-hidden="true" />
                    <span>Force-Sensitive Heir · {pendingForceChildPrompt.eraContextLabel}</span>
                  </div>
                  <div className="text-xs font-semibold text-white">
                    {pendingForceChildPrompt.childName} (Age {pendingForceChildPrompt.childAge}) prefers:{' '}
                    {pendingForceChildPrompt.childPreferenceLabel}
                  </div>
                </div>
                <button
                  type="button"
                  className="uh-action-btn"
                  onClick={links.get('jump-family')}
                >
                  Decide in Family
                </button>
              </div>
            )}

            {state.age < 16 &&
              state.alive &&
              !state.prison &&
              !state.pendingEventId &&
              !state.pendingTransitionId &&
              !state.pendingCareerMilestoneId && (
                <div
                  className="uh-alert-strip"
                  data-testid="brief-youth-fast-track"
                  style={{ borderColor: 'rgba(224, 164, 62, 0.35)', background: '#13110C' }}
                >
                  <div className="min-w-0">
                    <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#E0A43E] inline-flex items-center gap-1">
                      <FastForward size={12} aria-hidden="true" />
                      <span>Childhood Fast-Track</span>
                    </div>
                    <div className="text-xs text-[#CBD5E1]">
                      Skip routine early years (pauses automatically for major events).
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 shrink-0">
                    {state.age < 12 && (
                      <button
                        type="button"
                        className="uh-action-btn"
                        data-testid="brief-skip-age-12"
                        onClick={() => handleYouthFastTrack(12)}
                      >
                        To Age 12
                      </button>
                    )}
                    <button
                      type="button"
                      className="uh-action-btn uh-primary"
                      data-testid="brief-skip-age-16"
                      onClick={() => handleYouthFastTrack(16)}
                    >
                      To Age 16
                    </button>
                  </div>
                </div>
              )}

            {(ledger.deficitWarning || urgentRecoveryCount > 0) && (
              <div className="uh-alert-strip" data-testid="brief-recovery-banner">
                <span>
                  {urgentRecoveryCount > 0
                    ? `${urgentRecoveryCount} urgent tribunal or impound notice open.`
                    : ledger.projectedClosing<0 ? `Projected closing deficit: ${Math.abs(ledger.projectedClosing).toLocaleString()} cr. Annual change: ${ledger.projectedNet.toLocaleString()} cr.` : `Projected annual loss: ${Math.abs(ledger.projectedNet).toLocaleString()} cr; closing balance remains ${ledger.projectedClosing.toLocaleString()} cr.`}
                </span>
                <button
                  type="button"
                  className="uh-action-btn"
                  onClick={() => setLedgerOpen(true)}
                >
                  Inspect Ledger
                </button>
              </div>
            )}

            <div className="lc-list" style={{ padding: 0 }}>
              <span className="lc-kicker">
                This year
                <em>
                  {state.sandboxRules?.unlimitedActions
                    ? 'Unlimited AP'
                    : `${state.actionsRemaining} AP left`}
                </em>
              </span>
              {priorities.map((v) => {
                const Icon = PRIORITY_ICONS[v.key] ?? Users;
                return (
                  <button
                    type="button"
                    key={v.key}
                    data-testid={'priority-' + v.key}
                    onClick={links.get('jump-' + v.key)}
                    className={v.urgent ? 'lc-warn' : ''}
                  >
                    <Icon size={18} aria-hidden="true" />
                    <div>
                      <b>{v.title}</b>
                      <small>{v.detail}</small>
                    </div>
                    <ChevronRight size={15} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right column: Proactive Drama, Cross-System Ripples & Arcade Mastery */}
          <div className="uh-col">
            <div className="uh-seg uh-seg-3" role="tablist" aria-label="Progression links">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'drama'}
                data-testid="brief-tab-drama"
                onClick={() => setActiveTab('drama')}
              >
                Drama{openDispatchCount > 0 ? ` (${openDispatchCount})` : ''}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'ripples'}
                data-testid="brief-tab-ripples"
                onClick={() => setActiveTab('ripples')}
              >
                Ripples{ripples.availableCount > 0 ? ` (${ripples.availableCount})` : ''}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'arcade'}
                data-testid="brief-tab-arcade"
                onClick={() => setActiveTab('arcade')}
              >
                Arcade{mastery.wins > 0 ? ` (${mastery.wins})` : ''}
              </button>
            </div>

            {activeTab === 'drama' ? (
              <div role="tabpanel" aria-label="Proactive yearly dispatches and living drama">
                <div className="uh-kpi-strip">
                  <div>
                    <small>Open dispatches</small>
                    <strong className="uh-num">{openDispatchCount}</strong>
                  </div>
                  <div>
                    <small>Showdowns</small>
                    <strong className="uh-num">
                      {sh.showdownsWon}/{sh.showdownsFought}
                    </strong>
                  </div>
                  <div>
                    <small>Heir trust</small>
                    <strong className="uh-num uh-pos">
                      {(sh.testament?.trustReserveCredits ?? 0).toLocaleString()} cr
                    </strong>
                  </div>
                </div>

                {(sh.inheritedMotto || (sh.inheritedTrustCredits ?? 0) > 0) && (
                  <div className="uh-row" data-testid="brief-inherited-charter">
                    <div className="uh-row-main">
                      <div className="uh-row-meta">
                        Generation {state.generation ?? 1} · Inherited Dynasty Charter
                      </div>
                      <h3 className="uh-row-title">
                        {sh.inheritedMotto ? `“${sh.inheritedMotto}”` : 'Ancestral Trust Carryover'}
                      </h3>
                      <p className="uh-row-desc">
                        {(sh.inheritedTrustCredits ?? 0) > 0
                          ? `Inherited +${sh.inheritedTrustCredits!.toLocaleString()} cr escrowed trust reserve from the previous generation.`
                          : 'Your dynasty motto guides yearly Gen 2+ Succession & Legacy dispatches.'}
                      </p>
                    </div>
                  </div>
                )}

                {dispatches.length > 0 ? (
                  <div className="uh-list">
                    {dispatches.map((d) => (
                      <article className="uh-row" key={d.id} data-testid={`drama-${d.id}`}>
                        <div className="uh-row-main">
                          <div className="uh-row-meta">
                            {d.senderName} · {d.senderRole}
                            {d.resolved ? ' · Answered' : d.urgent ? ' · Urgent' : ' · Open'}
                          </div>
                          <h3 className="uh-row-title">{d.title}</h3>
                          <p className="uh-row-desc">{d.body}</p>
                          {!d.resolved && (
                            <div className="uh-dispatch-actions">
                              {d.options.map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  className={`uh-action-btn ${opt.launchesShowdown ? 'uh-primary' : ''}`}
                                  data-testid={`drama-opt-${d.kind}-${opt.id}`}
                                  disabled={
                                    Boolean(opt.costCredits && state.credits < opt.costCredits) ||
                                    !state.alive
                                  }
                                  onClick={() => handleResolveDispatch(d, opt.id)}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="uh-empty" data-testid="drama-empty">
                    Rivals, family members, and heirs reach out here each year as your ties and
                    standing grow.
                  </p>
                )}

                <div className="uh-dispatch-actions">
                  <button
                    type="button"
                    className="uh-action-btn"
                    data-testid="open-living-testament-brief"
                    onClick={() => setTestamentOpen(true)}
                  >
                    {sh.testament ? 'Edit Living Testament' : 'Draft Living Testament'}
                  </button>
                </div>
              </div>
            ) : activeTab === 'ripples' ? (
              <div role="tabpanel" aria-label="Cross-system ripples and favors">
                <div className="uh-kpi-strip">
                  <div>
                    <small>Favors ready</small>
                    <strong className="uh-num">{ripples.availableCount}</strong>
                  </div>
                  <div>
                    <small>Active links</small>
                    <strong className="uh-num">{ripples.echoCount}</strong>
                  </div>
                  <div>
                    <small>Redeemed</small>
                    <strong className="uh-num">{ripples.redeemedCount}</strong>
                  </div>
                </div>

                {ripples.ripples.length > 0 ? (
                  <div className="uh-list">
                    {ripples.ripples.map((item) => (
                      <article className="uh-row" key={item.id} data-testid={`ripple-${item.id}`}>
                        <div className="uh-row-main">
                          <div className="uh-row-meta">
                            {item.sourceSystem} → {item.targetSystem}
                            {item.status === 'redeemed'
                              ? ' · Redeemed'
                              : item.status === 'active_echo'
                                ? ' · Passive link'
                                : ' · Ready'}
                          </div>
                          <h3 className="uh-row-title">{item.title}</h3>
                          <p className="uh-row-desc">{item.payoffSummary}</p>
                        </div>
                        {item.status === 'available' && item.actionLabel && (
                          <button
                            type="button"
                            className="uh-action-btn"
                            data-testid={`redeem-${item.id}`}
                            disabled={!state.alive || Boolean(state.prison)}
                            onClick={() => handleRedeemFavor(item.id)}
                          >
                            {item.actionLabel}
                          </button>
                        )}
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="uh-empty" data-testid="ripples-empty">
                    Choices you make in Tycoon, Dockside, Lantern Station, Letters, Service, and
                    Horizons unlock one-time cross-system favors here so progress in one mode pays
                    off across your whole life.
                  </p>
                )}
              </div>
            ) : (
              <div role="tabpanel" aria-label="Arcade mastery progression">
                <div className="uh-kpi-strip">
                  <div>
                    <small>Mastery rank</small>
                    <strong>{mastery.rankLabel}</strong>
                  </div>
                  <div>
                    <small>Duty (+{mastery.dutyMeritBonus} merit)</small>
                    <strong className="uh-num uh-pos">
                      +{mastery.dutyCreditBonusPct}% cr
                    </strong>
                  </div>
                  <div>
                    <small>Annual stipend</small>
                    <strong className="uh-num">
                      {mastery.annualStipend > 0 ? `+${mastery.annualStipend} cr` : 'At Ace'}
                    </strong>
                  </div>
                </div>

                <div className="uh-row">
                  <div className="uh-row-main">
                    <div className="uh-row-meta uh-num">
                      {mastery.wins} wins · {mastery.masteries} masteries (90+) ·{' '}
                      {mastery.unlockedWingCount}/6 wings unlocked
                    </div>
                    <h3 className="uh-row-title">Annual Focus Surge (+1 AP)</h3>
                    <p className="uh-row-desc">
                      {mastery.canClaimFocusSurge
                        ? 'Your career minigame mastery grants +1 bonus action and +4 morale once per year.'
                        : mastery.focusSurgeUsedThisYear
                          ? 'Already claimed this year. Refreshes next year.'
                          : mastery.nextRequirementText
                            ? `Next rank (${mastery.nextRankLabel}): ${mastery.nextRequirementText}. Unlocks Focus Surge at Specialist.`
                            : 'Maximum Arcade Mastery rank reached.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="uh-action-btn"
                    data-testid="claim-focus-surge"
                    disabled={!mastery.canClaimFocusSurge}
                    onClick={handleFocusSurge}
                  >
                    {mastery.focusSurgeUsedThisYear ? 'Claimed' : 'Surge +1 AP'}
                  </button>
                </div>

                <div className="uh-wing-grid" aria-label="Arcade wing mastery">
                  {mastery.wings.map((w) => (
                    <div className="uh-wing-item" key={w.wing}>
                      <span>
                        {w.unlocked ? '◆ ' : '◇ '}
                        {w.label}
                      </span>
                      <span className="uh-num uh-row-meta">
                        {w.masteredGames}/{w.totalGames}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {ledgerOpen && (
        <PreYearLedgerModal
          state={state}
          catalog={catalog}
          commit={commit}
          onClose={() => setLedgerOpen(false)}
        />
      )}

      {activeShowdown && (
        <RivalShowdownModal
          state={state}
          dispatch={activeShowdown}
          commit={commit}
          onClose={() => setActiveShowdown(null)}
        />
      )}

      {testamentOpen && (
        <LivingTestamentModal
          state={state}
          commit={commit}
          onClose={() => setTestamentOpen(false)}
        />
      )}

      {prologueOpen && activePrologue && (
        <EraPrologueModal
          open={prologueOpen}
          state={state}
          catalog={catalog}
          activePrologue={activePrologue}
          onCommitState={commit}
          onClose={() => setPrologueOpen(false)}
        />
      )}
    </>
  );
};
