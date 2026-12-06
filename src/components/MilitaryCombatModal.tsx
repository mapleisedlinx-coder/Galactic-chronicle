import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Crosshair,
  Flag,
  Rocket,
  Shield,
  Swords,
  Zap,
} from 'lucide-react';
import {
  getCommandScaleLabel,
  resolveBattleRound,
  retreatFromMilitaryBattle,
} from '../engine/militaryCombat';
import { playDatapadTone } from '../engine/sound';
import type {
  MilitaryBattleCommitSummary,
  MilitaryBattleSession,
  MilitaryOrderOption,
} from '../engine/types';

interface MilitaryCombatModalProps {
  initialSession: MilitaryBattleSession;
  onFinishBattle: (finalSession: MilitaryBattleSession) => MilitaryBattleCommitSummary;
  onClose: () => void;
}

interface CombatRoundFeedback {
  seq: number;
  damageDealt: number;
  damageTaken: number;
  restored: number;
  countered: boolean;
  playerCritical: boolean;
  enemyCritical: boolean;
}

function getIntegrityStatus(current: number, max: number, theater: 'space' | 'ground'): string {
  const pct = max > 0 ? current / max : 0;
  if (pct <= 0) return theater === 'space' ? 'HULL LOST' : 'OVERRUN';
  if (pct < 0.3) return 'CRITICAL';
  if (pct < 0.65) return theater === 'space' ? 'DAMAGED' : 'CONTESTED';
  return theater === 'space' ? 'SHIELDS HOLDING' : 'COMBAT READY';
}

function getOrderRoleIcon(role: MilitaryOrderOption['role']) {
  switch (role) {
    case 'strike':
      return <Crosshair className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'defend':
      return <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'flank':
      return <Swords className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'special':
      return <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
}

export const MilitaryCombatModal: React.FC<MilitaryCombatModalProps> = ({
  initialSession,
  onFinishBattle,
  onClose,
}) => {
  const [phase, setPhase] = useState<'briefing' | 'playing' | 'aar'>('briefing');
  const [session, setSession] = useState<MilitaryBattleSession>(initialSession);
  const [commitSummary, setCommitSummary] = useState<MilitaryBattleCommitSummary | null>(null);
  const [feedback, setFeedback] = useState<CombatRoundFeedback | null>(null);
  const [shakeMode, setShakeMode] = useState<'crit' | 'heavy' | null>(null);

  const feedbackSeqRef = useRef(0);
  const feedbackTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  const isSpace = session.theater === 'space';
  const scaleLabel = getCommandScaleLabel(session.scale, session.theater);
  const resourceName = isSpace ? 'Tactical Power' : 'Fire-Support';
  const playerBarLabel = isSpace ? 'Hull & Shields' : 'Unit Readiness';
  const enemyBarLabel = isSpace ? 'Enemy Fleet' : 'Enemy Garrison';
  const restoreShortLabel = isSpace ? 'SHIELD' : 'READY';

  const playerPct = useMemo(
    () => Math.max(0, Math.min(100, Math.round((session.playerIntegrity / session.playerMaxIntegrity) * 100))),
    [session.playerIntegrity, session.playerMaxIntegrity]
  );
  const enemyPct = useMemo(
    () => Math.max(0, Math.min(100, Math.round((session.enemyIntegrity / session.enemyMaxIntegrity) * 100))),
    [session.enemyIntegrity, session.enemyMaxIntegrity]
  );

  const triggerRoundAnimations = (entry: MilitaryBattleSession['log'][number]) => {
    feedbackSeqRef.current += 1;
    const seq = feedbackSeqRef.current;

    setFeedback({
      seq,
      damageDealt: entry.damageDealt,
      damageTaken: entry.damageTaken,
      restored: entry.restored,
      countered: entry.countered,
      playerCritical: entry.playerCritical,
      enemyCritical: entry.enemyCritical,
    });

    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback((prev) => (prev?.seq === seq ? null : prev));
    }, 780);

    if (entry.enemyCritical || entry.playerCritical) {
      const nextShake: 'crit' | 'heavy' = entry.enemyCritical ? 'heavy' : 'crit';
      // Clear first if already shaking so consecutive critical hits cleanly re-trigger the CSS keyframe
      setShakeMode(null);
      window.requestAnimationFrame(() => {
        setShakeMode(nextShake);
      });
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = window.setTimeout(() => {
        setShakeMode(null);
      }, 440);
    }
  };

  const finalizeSession = (completed: MilitaryBattleSession) => {
    const summary = onFinishBattle(completed);
    setCommitSummary(summary);
    setPhase('aar');
    playDatapadTone(completed.outcome === 'victory' ? 'victory' : 'alert');
  };

  const handleBeginBattle = () => {
    playDatapadTone('confirm');
    setPhase('playing');
  };

  const handleIssueOrder = (orderId: string) => {
    if (session.outcome !== 'ongoing') return;
    const next = resolveBattleRound(session, orderId);
    setSession(next);

    const latest = next.log[0];
    if (latest) {
      triggerRoundAnimations(latest);
      if (latest.playerCritical || latest.countered) {
        playDatapadTone('victory');
      } else if (latest.enemyCritical) {
        playDatapadTone('alert');
      } else {
        playDatapadTone('confirm');
      }
    }

    if (next.outcome !== 'ongoing') {
      finalizeSession(next);
    }
  };

  const handleRetreat = () => {
    if (session.outcome !== 'ongoing') return;
    const retreated = retreatFromMilitaryBattle(session);
    setSession(retreated);
    finalizeSession(retreated);
  };

  // Schematic marker position (shifts right as allied momentum rises or enemy weakens)
  const frontLineX = Math.max(
    18,
    Math.min(82, Math.round(50 + session.momentum * 0.2 + (playerPct - enemyPct) * 0.22))
  );

  const battleStats = commitSummary?.battleStats ?? session.stats;
  const counterRatePct =
    battleStats.countersAttempted > 0
      ? Math.round((battleStats.countersLanded / battleStats.countersAttempted) * 100)
      : 0;

  const containerShakeClass =
    shakeMode === 'heavy'
      ? 'combat-shake-heavy'
      : shakeMode === 'crit'
        ? 'combat-shake-crit'
        : '';

  const playerCardFlashClass = feedback
    ? feedback.restored > feedback.damageTaken
      ? 'combat-flash-restore'
      : feedback.damageTaken > 0
        ? 'combat-flash-incoming'
        : ''
    : '';

  const enemyCardFlashClass = feedback
    ? feedback.playerCritical
      ? 'combat-flash-crit'
      : feedback.damageDealt > 0
        ? 'combat-flash-outgoing'
        : ''
    : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="military-combat-title"
      data-testid="military-combat-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
    >
      <div
        data-testid="military-combat-container"
        className={`w-full max-w-3xl max-h-[94dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden transition-transform duration-150 ${containerShakeClass}`}
      >
        {/* Top Unobtrusive Battle Header */}
        <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-mono-tabular text-[11px] text-[#94A3B8] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className={isSpace ? 'text-[#38BDF8] font-semibold' : 'text-[#4EBA87] font-semibold'}>
                  {isSpace ? 'Space Combat' : 'Ground Combat'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{scaleLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{session.deployment.locationName}</span>
              </div>
              <h2
                id="military-combat-title"
                className="text-base sm:text-lg font-semibold text-white leading-snug mt-0.5"
              >
                {session.deployment.title}
              </h2>
            </div>

            <div className="font-mono-tabular text-xs text-[#E0A43E] shrink-0 text-right">
              {phase === 'aar'
                ? `Resolved · Round ${session.round}/${session.maxRounds}`
                : `Round ${session.round} / ${session.maxRounds}`}
            </div>
          </div>
        </header>

        {/* Scrollable Battle Content */}
        <div className="flex-1 min-h-0 max-h-[calc(94dvh-5.5rem)] overflow-y-auto overscroll-y-contain touch-pan-y px-4 py-4 sm:px-5 space-y-4">
          {phase === 'briefing' && (
            <div data-testid="military-combat-briefing" className="space-y-4">
              <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#E0A43E]">
                  {isSpace ? (
                    <Rocket className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Swords className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>Tactical Deployment Briefing</span>
                </div>
                <p className="text-sm text-[#CBD5E1] leading-relaxed">
                  {session.deployment.briefing}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-[#1C2736] pt-3 text-xs">
                  <div>
                    <div className="text-[#64748B]">Your Command</div>
                    <div className="font-semibold text-white mt-0.5">{session.unitDesignation}</div>
                    <div className="font-mono-tabular text-[11px] text-[#86EFAC] mt-0.5">
                      {session.statBonusesSummary}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Hostile Force</div>
                    <div className="font-semibold text-[#FCA5A5] mt-0.5">
                      {session.deployment.enemyForceName}
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#94A3B8] mt-0.5">
                      {session.deployment.enemyFactionName} · {session.enemyMaxIntegrity} Integrity
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#1E2C3E] bg-[#0F1622] p-3.5 text-xs text-[#9FB0C3] space-y-1.5">
                <div className="font-semibold text-white">Combat Doctrine</div>
                <p className="leading-relaxed">
                  Watch the enemy intent telegraph each round. Matching the counter order deals{' '}
                  <span className="text-[#86EFAC] font-semibold">+35% damage</span>, cuts incoming fire by{' '}
                  <span className="text-[#86EFAC] font-semibold">32%</span>, elevates{' '}
                  <span className="text-[#E0A43E] font-semibold">Critical Hit</span> odds (+25% damage),
                  and builds Momentum and {resourceName} for your high-impact tactical strike.
                </p>
              </div>
            </div>
          )}

          {phase === 'playing' && (
            <div data-testid="military-combat-arena" className="space-y-3.5">
              {/* Dual Force Telemetry HUD with Keyed Impact Flashes & Floating Damage Popups */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Player Force Card */}
                <div
                  data-testid="military-player-force-card"
                  className={`relative rounded-xl border border-[#243449] bg-[#101824] p-3.5 space-y-2 transition-colors duration-200 ${playerCardFlashClass}`}
                >
                  {/* Floating Incoming Damage / Shield Restore Popups */}
                  {feedback && (
                    <div
                      key={`player-fx-${feedback.seq}`}
                      className="pointer-events-none absolute -top-2.5 right-3 z-10 flex items-center gap-1.5"
                    >
                      {feedback.damageTaken > 0 && (
                        <span
                          data-testid="player-damage-popup"
                          className={`combat-popup-float font-mono-tabular text-xs font-bold px-2 py-0.5 rounded bg-[#2A1015]/95 border ${
                            feedback.enemyCritical
                              ? 'border-[#F87171] text-[#FCA5A5]'
                              : 'border-[#7F2929] text-[#F87171]'
                          }`}
                        >
                          {feedback.enemyCritical ? `CRIT -${feedback.damageTaken}` : `-${feedback.damageTaken}`}
                        </span>
                      )}
                      {feedback.restored > 0 && (
                        <span
                          data-testid="player-restore-popup"
                          className="combat-popup-float font-mono-tabular text-xs font-bold px-2 py-0.5 rounded bg-[#0D2131]/95 border border-[#38BDF8] text-[#7DD3FC]"
                        >
                          +{feedback.restored} {restoreShortLabel}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white">{playerBarLabel}</span>
                    <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                      {session.playerIntegrity}/{session.playerMaxIntegrity} ·{' '}
                      {getIntegrityStatus(session.playerIntegrity, session.playerMaxIntegrity, session.theater)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#1B2534] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${
                        playerPct < 30 ? 'bg-[#F87171]' : isSpace ? 'bg-[#38BDF8]' : 'bg-[#4EBA87]'
                      }`}
                      style={{ width: `${playerPct}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px] text-[#94A3B8]">
                    <span>
                      {resourceName}:{' '}
                      <strong className="text-[#E0A43E]">
                        {session.tacticalResource}/{session.maxTacticalResource}
                      </strong>
                    </span>
                    <span>
                      Momentum: <strong className="text-[#86EFAC]">+{session.momentum}%</strong>
                    </span>
                  </div>
                </div>

                {/* Enemy Force Card */}
                <div
                  data-testid="military-enemy-force-card"
                  className={`relative rounded-xl border border-[#243449] bg-[#101824] p-3.5 space-y-2 transition-colors duration-200 ${enemyCardFlashClass}`}
                >
                  {/* Floating Outgoing Attack / Critical Hit Popups */}
                  {feedback && feedback.damageDealt > 0 && (
                    <div
                      key={`enemy-fx-${feedback.seq}`}
                      className="pointer-events-none absolute -top-2.5 right-3 z-10 flex items-center gap-1.5"
                    >
                      <span
                        data-testid="enemy-damage-popup"
                        className={`combat-popup-float font-mono-tabular text-xs font-bold px-2 py-0.5 rounded border ${
                          feedback.playerCritical
                            ? 'bg-[#2A1F0A]/95 border-[#E0A43E] text-[#FDE68A]'
                            : feedback.countered
                              ? 'bg-[#0C261C]/95 border-[#4EBA87] text-[#86EFAC]'
                              : 'bg-[#101E2E]/95 border-[#38BDF8]/60 text-[#BAE6FD]'
                        }`}
                      >
                        {feedback.playerCritical
                          ? `CRIT -${feedback.damageDealt}`
                          : feedback.countered
                            ? `COUNTER -${feedback.damageDealt}`
                            : `-${feedback.damageDealt}`}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#FCA5A5]">{enemyBarLabel}</span>
                    <span className="font-mono-tabular text-[11px] text-[#FCA5A5]">
                      {session.enemyIntegrity}/{session.enemyMaxIntegrity} ·{' '}
                      {getIntegrityStatus(session.enemyIntegrity, session.enemyMaxIntegrity, session.theater)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#1B2534] overflow-hidden">
                    <div
                      className="h-full bg-[#EF4444] transition-all duration-200"
                      style={{ width: `${enemyPct}%` }}
                    />
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
                    {session.deployment.enemyForceName}
                  </div>
                </div>
              </div>

              {/* Compact Live Battle Statistics Telemetry Strip */}
              <div
                data-testid="military-live-battle-stats"
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-[#1A2636] bg-[#0D1420] px-3 py-2 font-mono-tabular text-[11px] text-[#94A3B8]"
              >
                <span className="inline-flex items-center gap-1.5 text-[#CBD5E1] font-semibold">
                  <BarChart3 className="h-3.5 w-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                  <span>Battle Telemetry</span>
                </span>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  <span>
                    Dealt <strong className="text-[#86EFAC]">{session.stats.damageDealt}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Taken <strong className="text-[#FCA5A5]">{session.stats.damageTaken}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Counters{' '}
                    <strong className="text-[#7DD3FC]">
                      {session.stats.countersLanded}/{session.stats.countersAttempted}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Crits <strong className="text-[#E0A43E]">{session.stats.criticalHitsLanded}</strong>
                  </span>
                </div>
              </div>

              {/* Schematic Tactical Radar / Frontline SVG + Enemy Telegraph */}
              <div className="rounded-xl border border-[#28394E] bg-[#0D1521] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-[#FBBF24] font-semibold">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Enemy Intent: {session.enemyIntentLabel}</span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    {isSpace ? 'Orbital Vector' : 'Sector Frontline'}
                  </span>
                </div>

                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  {session.enemyIntentWarning}
                </p>

                {/* Crisp Inline Tactical Holotable Schematic */}
                <svg
                  viewBox="0 0 400 54"
                  className="w-full h-12 rounded-lg bg-[#080D15] border border-[#1A2636]"
                  role="img"
                  aria-label={isSpace ? 'Orbital engagement vector display' : 'Ground battlefront line display'}
                >
                  <line x1="0" y1="27" x2="400" y2="27" stroke="#1A2636" strokeWidth="1" strokeDasharray="4 4" />
                  <line x1="100" y1="0" x2="100" y2="54" stroke="#152030" strokeWidth="1" />
                  <line x1="200" y1="0" x2="200" y2="54" stroke="#152030" strokeWidth="1" />
                  <line x1="300" y1="0" x2="300" y2="54" stroke="#152030" strokeWidth="1" />

                  <rect
                    x="10"
                    y="23"
                    width={Math.max(20, (frontLineX / 100) * 380)}
                    height="8"
                    rx="4"
                    fill={isSpace ? '#38BDF8' : '#4EBA87'}
                    fillOpacity="0.35"
                  />
                  <rect
                    x={10 + (frontLineX / 100) * 380}
                    y="23"
                    width={Math.max(20, ((100 - frontLineX) / 100) * 380)}
                    height="8"
                    rx="4"
                    fill="#EF4444"
                    fillOpacity="0.35"
                  />

                  <polygon
                    points="26,27 16,20 16,34"
                    fill={isSpace ? '#38BDF8' : '#4EBA87'}
                  />
                  <circle
                    cx={10 + (frontLineX / 100) * 380}
                    cy="27"
                    r="6"
                    fill="#E0A43E"
                    stroke="#080D15"
                    strokeWidth="2"
                  />
                  <polygon
                    points="374,27 384,20 384,34"
                    fill="#EF4444"
                  />
                </svg>
              </div>

              {/* Latest Combat Log */}
              {session.log.length > 0 && (
                <div
                  data-testid="military-combat-log"
                  className="rounded-xl border border-[#1B2635] bg-[#0E1520] p-3 space-y-1.5 max-h-28 overflow-y-auto overscroll-y-contain touch-pan-y"
                >
                  {session.log.slice(0, 3).map((entry) => (
                    <div
                      key={`${entry.round}_${entry.orderTitle}`}
                      className="text-xs leading-relaxed border-b last:border-b-0 border-[#182230] pb-1.5 last:pb-0"
                    >
                      <span className="font-mono-tabular text-[11px] text-[#64748B] mr-1.5">
                        R{entry.round}
                      </span>
                      <span
                        className={
                          entry.playerCritical
                            ? 'text-[#FDE68A]'
                            : entry.countered
                              ? 'text-[#86EFAC]'
                              : entry.enemyCritical
                                ? 'text-[#FCA5A5]'
                                : 'text-[#CBD5E1]'
                        }
                      >
                        {entry.summary}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Bottom Thumb-Zone 4-Order Command Deck */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                  <span className="font-semibold text-white">Issue Tactical Order</span>
                  <span className="font-mono-tabular text-[11px]">
                    {resourceName}: {session.tacticalResource}/{session.maxTacticalResource}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {session.orders.map((order) => {
                    const affordable = session.tacticalResource >= order.resourceCost;
                    const isCounter =
                      order.countersIntent === session.enemyIntent ||
                      (order.role === 'special' && session.enemyIntent === 'vulnerable_opening');

                    return (
                      <button
                        key={order.id}
                        type="button"
                        data-testid={`military-order-btn-${order.id}`}
                        disabled={!affordable}
                        onClick={() => handleIssueOrder(order.id)}
                        className={`min-h-[56px] w-full text-left rounded-xl border p-3 transition-all active:scale-[0.99] ${
                          !affordable
                            ? 'border-[#1B2534] bg-[#0D131D] text-[#64748B] cursor-not-allowed opacity-70'
                            : isCounter
                              ? 'border-[#E0A43E] bg-[#161F2D] hover:bg-[#1B2637] text-white'
                              : 'border-[#243449] bg-[#101824] hover:border-[#3A5270] hover:bg-[#152030] text-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={isCounter ? 'text-[#E0A43E]' : 'text-[#7DD3FC]'}>
                              {getOrderRoleIcon(order.role)}
                            </span>
                            <span className="text-xs sm:text-sm font-semibold truncate">
                              {order.title}
                            </span>
                          </div>
                          <span className="font-mono-tabular text-[11px] shrink-0 text-[#E0A43E]">
                            {order.resourceCost > 0
                              ? `-${order.resourceCost} ${isSpace ? 'Pwr' : 'Sup'}`
                              : `+${order.resourceGain} ${isSpace ? 'Pwr' : 'Sup'}`}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#9FB0C3] leading-snug">
                          {order.subtitle}
                        </p>
                        <div className="mt-1.5 font-mono-tabular text-[11px] flex flex-wrap items-center gap-x-2 text-[#8C9BAE]">
                          <span>Dmg ~{order.baseDamage}</span>
                          {order.selfRestore > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#86EFAC]">+{order.selfRestore} Restore</span>
                            </>
                          )}
                          {isCounter && affordable && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#E0A43E] font-semibold">Counter Advantage</span>
                            </>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {phase === 'aar' && commitSummary && (
            <div data-testid="military-combat-aar" className="space-y-4">
              <div
                className={`rounded-xl border p-4 space-y-2 ${
                  commitSummary.outcome === 'victory'
                    ? 'border-[#2E6F52] bg-[#0D1E19]'
                    : commitSummary.outcome === 'retreat'
                      ? 'border-[#475569] bg-[#121A26]'
                      : 'border-[#7F2929] bg-[#211116]'
                }`}
              >
                <div className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                  {commitSummary.outcome === 'victory'
                    ? 'OPERATION VICTORIOUS'
                    : commitSummary.outcome === 'retreat'
                      ? 'TACTICAL EXTRACTION COMPLETE'
                      : 'OPERATION DEFEATED'}
                </div>
                <h3 className="text-base font-semibold text-white">{commitSummary.headline}</h3>
                {commitSummary.warfrontNote && (
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    {commitSummary.warfrontNote}
                  </p>
                )}
              </div>

              {/* Reward & Standing Summary */}
              <div className="grid grid-cols-3 gap-2.5 text-center font-mono-tabular">
                <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-3">
                  <div className="text-[11px] text-[#64748B]">Stipend</div>
                  <div className="text-sm font-semibold text-[#86EFAC] mt-0.5">
                    +{commitSummary.creditsDelta.toLocaleString()} cr
                  </div>
                </div>
                <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-3">
                  <div className="text-[11px] text-[#64748B]">Duty Merit</div>
                  <div
                    className={`text-sm font-semibold mt-0.5 ${
                      commitSummary.meritDelta >= 0 ? 'text-[#7DD3FC]' : 'text-[#FCA5A5]'
                    }`}
                  >
                    {commitSummary.meritDelta >= 0 ? '+' : ''}
                    {commitSummary.meritDelta}
                  </div>
                </div>
                <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-3">
                  <div className="text-[11px] text-[#64748B]">Standing</div>
                  <div
                    className={`text-sm font-semibold mt-0.5 ${
                      commitSummary.repDelta >= 0 ? 'text-[#E0A43E]' : 'text-[#FCA5A5]'
                    }`}
                  >
                    {commitSummary.repDelta >= 0 ? '+' : ''}
                    {commitSummary.repDelta}
                  </div>
                </div>
              </div>

              {/* Full After-Action Battle Statistics */}
              <div
                data-testid="military-aar-battle-stats"
                className="rounded-xl border border-[#1E2C3E] bg-[#0F1622] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                    <BarChart3 className="h-3.5 w-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                    <span>After-Action Battle Statistics</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    {battleStats.roundsFought} Round{battleStats.roundsFought === 1 ? '' : 's'} Fought
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono-tabular text-xs">
                  <div className="rounded-lg border border-[#1A2636] bg-[#101824] px-3 py-2">
                    <div className="text-[10px] text-[#64748B]">Damage Dealt</div>
                    <div className="text-sm font-semibold text-[#86EFAC] mt-0.5">
                      {battleStats.damageDealt}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#101824] px-3 py-2">
                    <div className="text-[10px] text-[#64748B]">Damage Taken</div>
                    <div className="text-sm font-semibold text-[#FCA5A5] mt-0.5">
                      {battleStats.damageTaken}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#101824] px-3 py-2">
                    <div className="text-[10px] text-[#64748B]">Counter Accuracy</div>
                    <div className="text-sm font-semibold text-[#7DD3FC] mt-0.5">
                      {counterRatePct}% ({battleStats.countersLanded}/{battleStats.countersAttempted})
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#101824] px-3 py-2">
                    <div className="text-[10px] text-[#64748B]">Critical Hits</div>
                    <div className="text-sm font-semibold text-[#E0A43E] mt-0.5">
                      {battleStats.criticalHitsLanded} Landed · {battleStats.criticalHitsTaken} Taken
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#101824] px-3 py-2">
                    <div className="text-[10px] text-[#64748B]">Peak Single Hit</div>
                    <div className="text-sm font-semibold text-white mt-0.5">
                      {battleStats.highestSingleHit} dmg
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#101824] px-3 py-2">
                    <div className="text-[10px] text-[#64748B]">
                      {isSpace ? 'Shields Restored' : 'Readiness Restored'}
                    </div>
                    <div className="text-sm font-semibold text-[#7DD3FC] mt-0.5">
                      +{battleStats.integrityRestored}
                    </div>
                  </div>
                </div>
              </div>

              {commitSummary.newMedal && (
                <div className="rounded-xl border border-[#8A6525] bg-[#1C160C] p-3.5 flex items-start gap-3">
                  <Award className="h-5 w-5 text-[#E0A43E] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="text-xs font-semibold text-[#E0A43E]">
                      New Campaign Medal Awarded
                    </div>
                    <div className="text-sm font-semibold text-white mt-0.5">
                      {commitSummary.newMedal.name}
                    </div>
                    <p className="text-xs text-[#CBD5E1] mt-0.5">
                      {commitSummary.newMedal.description}
                    </p>
                  </div>
                </div>
              )}

              {commitSummary.injurySustained && (
                <div className="rounded-xl border border-[#7F2929] bg-[#211116] p-3.5 flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-[#F87171] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="text-xs font-semibold text-[#FCA5A5]">
                      Combat Injury Sustained ({commitSummary.injurySustained.severity})
                    </div>
                    <div className="text-sm font-semibold text-white mt-0.5">
                      {commitSummary.injurySustained.name}
                    </div>
                    <p className="text-xs text-[#CBD5E1] mt-0.5">
                      {commitSummary.injurySustained.description} Visit Medical Bay for Bacta Therapy or Cybernetics.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Bottom Action Footer */}
        <footer className="shrink-0 border-t border-[#1C2736] bg-[#0F1622] px-4 py-3 sm:px-5 flex flex-wrap items-center justify-between gap-2.5">
          {phase === 'briefing' && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-[#243449] bg-[#101824] text-xs font-medium text-[#CBD5E1] hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="military-begin-battle-btn"
                onClick={handleBeginBattle}
                className="min-h-[44px] flex-1 sm:flex-none sm:min-w-[200px] px-5 py-2.5 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs sm:text-sm font-semibold hover:bg-[#EBBA61] active:scale-[0.98] transition-all"
              >
                Begin {isSpace ? 'Space Battle' : 'Ground Assault'}
              </button>
            </>
          )}

          {phase === 'playing' && (
            <>
              <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                {session.unitDesignation}
              </span>
              <button
                type="button"
                data-testid="military-retreat-btn"
                onClick={handleRetreat}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-[#3B4D64] bg-[#131D2B] text-xs font-medium text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 transition-colors"
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tactical Retreat</span>
              </button>
            </>
          )}

          {phase === 'aar' && (
            <button
              type="button"
              data-testid="military-aar-close-btn"
              onClick={onClose}
              className="w-full min-h-[44px] px-5 py-2.5 rounded-lg bg-[#E0A43E] text-[#090D12] text-sm font-semibold hover:bg-[#EBBA61] active:scale-[0.98] transition-all"
            >
              Return to Duty
            </button>
          )}
        </footer>
      </div>
    </div>
  );
};
