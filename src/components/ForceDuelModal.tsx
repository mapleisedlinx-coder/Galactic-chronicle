import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Flame, Lock, Shield, Sparkles, Swords, X } from 'lucide-react';
import type { CharacterState, ForceDuelSession } from '../engine/types';
import { checkForceDuelAccess } from '../engine/ageAndRoleGates';
import {
  commitForceDuelOutcome,
  createForceDuelSession,
  ensureGalacticExpansionState,
  EXPANSION_CATALOG,
  getEraDuelOpponents,
  resolveForceDuelRound,
} from '../engine/galacticExpansion';
import { playDatapadTone } from '../engine/sound';

interface ForceDuelModalProps {
  open: boolean;
  state: CharacterState;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose: () => void;
}

interface DuelFeedbackFx {
  seq: number;
  damageDealt: number;
  damageTaken: number;
  countered: boolean;
  playerCritical: boolean;
  enemyCritical: boolean;
}

export const ForceDuelModal: React.FC<ForceDuelModalProps> = ({
  open,
  state,
  onCommitState,
  onClose,
}) => {
  const [session, setSession] = useState<ForceDuelSession | null>(null);
  const [committedResultMsg, setCommittedResultMsg] = useState<string | null>(null);
  const [fx, setFx] = useState<DuelFeedbackFx | null>(null);
  const [shakeMode, setShakeMode] = useState<'crit' | 'heavy' | null>(null);

  const fxSeqRef = useRef(0);
  const fxTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (fxTimerRef.current !== null) window.clearTimeout(fxTimerRef.current);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      setSession(null);
      setCommittedResultMsg(null);
      setFx(null);
      setShakeMode(null);
    }
  }, [open, state.id]);

  if (!open) return null;

  const exp = ensureGalacticExpansionState(state);
  const eraOpponents = getEraDuelOpponents(state.eraId);
  const duelGate = checkForceDuelAccess(state);

  const startDuel = (opponentId: string) => {
    if (!duelGate.allowed) {
      playDatapadTone('alert');
      return;
    }
    playDatapadTone('confirm');
    setCommittedResultMsg(null);
    setSession(createForceDuelSession(state, opponentId));
  };

  const handleAction = (kind: 'form' | 'power', id: string) => {
    if (!session || session.outcome !== 'ongoing') return;
    const next = resolveForceDuelRound(session, kind, id);
    setSession(next);

    const latest = next.log[0];
    if (latest) {
      fxSeqRef.current += 1;
      const seq = fxSeqRef.current;
      setFx({
        seq,
        damageDealt: latest.damageDealt,
        damageTaken: latest.damageTaken,
        countered: latest.countered,
        playerCritical: latest.playerCritical,
        enemyCritical: latest.enemyCritical,
      });
      if (fxTimerRef.current !== null) window.clearTimeout(fxTimerRef.current);
      fxTimerRef.current = window.setTimeout(() => {
        setFx((prev) => (prev?.seq === seq ? null : prev));
      }, 760);

      if (latest.playerCritical || latest.enemyCritical) {
        const mode = latest.enemyCritical ? 'heavy' : 'crit';
        setShakeMode(null);
        window.requestAnimationFrame(() => setShakeMode(mode));
        if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
        shakeTimerRef.current = window.setTimeout(() => setShakeMode(null), 440);
      }

      playDatapadTone(
        latest.playerCritical || latest.countered
          ? 'victory'
          : latest.enemyCritical
            ? 'alert'
            : 'confirm'
      );
    }

    if (next.outcome !== 'ongoing') {
      const committed = commitForceDuelOutcome(state, next);
      setCommittedResultMsg(committed.message);
      onCommitState(committed.state, committed.message);
      playDatapadTone(next.outcome === 'victory' ? 'victory' : 'alert');
    }
  };

  const containerShakeClass =
    shakeMode === 'heavy'
      ? 'combat-shake-heavy'
      : shakeMode === 'crit'
        ? 'combat-shake-crit'
        : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Lightsaber and Force Duel Arena"
      data-testid="force-duel-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && (!session || session.outcome !== 'ongoing')) {
          onClose();
        }
      }}
    >
      <div
        className={`w-full max-w-3xl max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden transition-transform duration-150 ${containerShakeClass}`}
      >
        {/* Header */}
        <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              Forms I–VII · Duels Won: {exp.duelStats.duelsWon}/{exp.duelStats.duelsFought} · Mastered Forms:{' '}
              {exp.duelStats.masteredFormIds.length}/7
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-white truncate">
              Lightsaber &amp; Force Duel Arena
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setSession(null);
              onClose();
            }}
            aria-label="Close Force Duel Arena"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 max-h-[calc(94dvh-5rem)] overflow-y-auto overscroll-y-contain touch-pan-y px-4 py-4 sm:px-5 space-y-4">
          {!session && (
            <div className="space-y-4">
              {!duelGate.allowed && (
                <div
                  data-testid="force-duel-locked-banner"
                  className="rounded-lg border border-[#7F2929] bg-[#211116] px-3.5 py-2.5 text-xs text-[#FCA5A5] flex items-start gap-2"
                >
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{duelGate.reason}</span>
                </div>
              )}

              <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 space-y-1.5">
                <div className="text-sm font-semibold text-white">Choose Your Era Duelist</div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Read your rival&rsquo;s telegraphed guard each round and answer with the countering Lightsaber Form (I–VII) or unleash active Force Powers. Forged lightsabers and Force-sensitive crew boost your clash power.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {eraOpponents.map((opp) => (
                  <div
                    key={opp.id}
                    className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-sm font-semibold text-white">{opp.name}</h3>
                        <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                          +{opp.rewardCredits.toLocaleString()} cr
                        </span>
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {opp.title} · {opp.maxHp} Vitality · {opp.alignmentFlavor === 'dark' ? 'Dark Side' : 'Light Side'}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`start-duel-${opp.id}`}
                      disabled={!duelGate.allowed}
                      onClick={() => startDuel(opp.id)}
                      className="min-h-[44px] w-full rounded-lg bg-[#E0A43E] text-[#0B0F14] text-xs font-bold hover:bg-[#EBBA61] disabled:bg-[#192330] disabled:text-[#64748B] disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5"
                    >
                      {duelGate.allowed ? (
                        <Swords className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Lock className="w-4 h-4" aria-hidden="true" />
                      )}
                      {duelGate.allowed ? 'Ignite Blade & Challenge' : `Requires Age ${duelGate.minAge ?? 16}+`}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {session && (
            <div data-testid="force-duel-arena" className="space-y-3.5">
              {/* Dual Combatant Telemetry Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Player Card */}
                <div
                  className={`relative rounded-xl border border-[#243449] bg-[#101824] p-3.5 space-y-2 transition-colors duration-200 ${
                    fx && fx.damageTaken > 0 ? 'combat-flash-incoming' : ''
                  }`}
                >
                  {fx && fx.damageTaken > 0 && (
                    <span
                      key={`duel-p-fx-${fx.seq}`}
                      className="combat-popup-float pointer-events-none absolute -top-2.5 right-3 font-mono-tabular text-xs font-bold px-2 py-0.5 rounded bg-[#2A1015]/95 border border-[#F87171] text-[#FCA5A5]"
                    >
                      {fx.enemyCritical ? `CRIT -${fx.damageTaken}` : `-${fx.damageTaken}`}
                    </span>
                  )}
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: session.bladeHex }}
                      />
                      {session.weaponName}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                      HP {session.playerHp}/{session.playerMaxHp}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#1B2534] overflow-hidden">
                    <div
                      className="h-full bg-[#38BDF8] transition-all duration-200"
                      style={{ width: `${Math.round((session.playerHp / session.playerMaxHp) * 100)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between font-mono-tabular text-[11px] text-[#94A3B8]">
                    <span>
                      Force Pool:{' '}
                      <strong className="text-[#C4B5FD]">
                        {session.forcePool}/{session.maxForcePool}
                      </strong>
                    </span>
                    <span>
                      Round {session.round}/{session.maxRounds}
                    </span>
                  </div>
                </div>

                {/* Opponent Card */}
                <div
                  className={`relative rounded-xl border border-[#243449] bg-[#101824] p-3.5 space-y-2 transition-colors duration-200 ${
                    fx
                      ? fx.playerCritical
                        ? 'combat-flash-crit'
                        : fx.damageDealt > 0
                          ? 'combat-flash-outgoing'
                          : ''
                      : ''
                  }`}
                >
                  {fx && fx.damageDealt > 0 && (
                    <span
                      key={`duel-e-fx-${fx.seq}`}
                      className={`combat-popup-float pointer-events-none absolute -top-2.5 right-3 font-mono-tabular text-xs font-bold px-2 py-0.5 rounded border ${
                        fx.playerCritical
                          ? 'bg-[#2A1F0A]/95 border-[#E0A43E] text-[#FDE68A]'
                          : fx.countered
                            ? 'bg-[#0C261C]/95 border-[#4EBA87] text-[#86EFAC]'
                            : 'bg-[#101E2E]/95 border-[#38BDF8]/60 text-[#BAE6FD]'
                      }`}
                    >
                      {fx.playerCritical
                        ? `CRIT -${fx.damageDealt}`
                        : fx.countered
                          ? `COUNTER -${fx.damageDealt}`
                          : `-${fx.damageDealt}`}
                    </span>
                  )}
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#FCA5A5]">{session.opponentName}</span>
                    <span className="font-mono-tabular text-[11px] text-[#FCA5A5]">
                      HP {session.enemyHp}/{session.enemyMaxHp}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#1B2534] overflow-hidden">
                    <div
                      className="h-full bg-[#EF4444] transition-all duration-200"
                      style={{ width: `${Math.round((session.enemyHp / session.enemyMaxHp) * 100)}%` }}
                    />
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    {session.opponentTitle}
                  </div>
                </div>
              </div>

              {session.outcome === 'ongoing' ? (
                <>
                  {/* Enemy Stance Telegraph */}
                  <div className="rounded-xl border border-[#28394E] bg-[#0D1521] p-3.5 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#FBBF24]">
                      <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Enemy Guard Telegraph: {session.enemyStanceLabel}</span>
                    </div>
                    <p className="text-xs text-[#CBD5E1]">{session.enemyStanceWarning}</p>
                  </div>

                  {/* Forms I-VII Grid */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                      <span>Lightsaber Forms (I–VII)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {EXPANSION_CATALOG.lightsaberForms.map((form) => {
                        const affordable =
                          form.forceDelta >= 0 || session.forcePool >= Math.abs(form.forceDelta);
                        const isCounter = form.countersStance === session.enemyStance;
                        return (
                          <button
                            key={form.id}
                            type="button"
                            data-testid={`duel-form-${form.id}`}
                            disabled={!affordable}
                            onClick={() => handleAction('form', form.id)}
                            className={`min-h-[54px] p-2.5 rounded-xl border text-left transition-all active:scale-[0.99] ${
                              !affordable
                                ? 'border-[#1B2534] bg-[#0D131D] opacity-50 cursor-not-allowed'
                                : isCounter
                                  ? 'border-[#E0A43E] bg-[#1B1A12] hover:bg-[#242116]'
                                  : 'border-[#233246] bg-[#101824] hover:border-[#3A5270]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-white">
                                {form.numeral} · {form.name}
                              </span>
                              <span className="font-mono-tabular text-[11px] text-[#C4B5FD]">
                                {form.forceDelta >= 0
                                  ? `+${form.forceDelta} Force`
                                  : `${form.forceDelta} Force`}
                              </span>
                            </div>
                            <div className="font-mono-tabular text-[10px] text-[#94A3B8] mt-0.5">
                              Dmg ~{form.baseDamage + session.playerBonusAttack} · Mit {form.defenseMitigation}%
                              {isCounter ? ' · COUNTER ADVANTAGE' : ''}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Active Force Powers */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#C4B5FD]" aria-hidden="true" />
                      <span>Active Force Powers</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {EXPANSION_CATALOG.duelForcePowers.map((power) => {
                        const affordable = session.forcePool >= power.cost;
                        return (
                          <button
                            key={power.id}
                            type="button"
                            data-testid={`duel-power-${power.id}`}
                            disabled={!affordable}
                            onClick={() => handleAction('power', power.id)}
                            className={`min-h-[56px] p-2.5 rounded-xl border text-left transition-colors ${
                              affordable
                                ? 'border-[#4C3A72] bg-[#161228] hover:border-[#A855F7]'
                                : 'border-[#1B2534] bg-[#0D131D] opacity-45 cursor-not-allowed'
                            }`}
                          >
                            <div className="text-xs font-semibold text-white">{power.name}</div>
                            <div className="font-mono-tabular text-[10px] text-[#C4B5FD] mt-0.5">
                              -{power.cost} Force · {power.damage} Dmg
                              {power.heal > 0 ? ` · +${power.heal} HP` : ''}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div
                  data-testid="force-duel-aar"
                  className={`rounded-xl border p-4 space-y-3 ${
                    session.outcome === 'victory'
                      ? 'border-[#2E6F52] bg-[#0D1E19]'
                      : 'border-[#7F2929] bg-[#211116]'
                  }`}
                >
                  <div className="font-mono-tabular text-xs font-semibold text-[#E0A43E] inline-flex items-center gap-1.5">
                    <Flame className="w-4 h-4" aria-hidden="true" />
                    {session.outcome === 'victory' ? 'DUEL VICTORIOUS' : 'DUEL DEFEATED'}
                  </div>
                  <p className="text-sm font-semibold text-white">
                    {committedResultMsg ?? 'Duel resolved.'}
                  </p>
                  <div className="font-mono-tabular text-xs text-[#CBD5E1] flex flex-wrap gap-x-4 gap-y-1">
                    <span>Dealt: {session.totalDamageDealt}</span>
                    <span>Taken: {session.totalDamageTaken}</span>
                    <span>Counters: {session.countersLanded}</span>
                    <span>Crits: {session.criticalHitsLanded}</span>
                    <span>
                      Alignment Shift:{' '}
                      {session.alignmentShiftTotal >= 0
                        ? `+${session.alignmentShiftTotal} Light`
                        : `${session.alignmentShiftTotal} Dark`}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSession(null)}
                      className="min-h-[44px] px-4 rounded-lg bg-[#E0A43E] text-[#0B0F14] text-xs font-bold"
                    >
                      Challenge Another Duelist
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSession(null);
                        onClose();
                      }}
                      className="min-h-[44px] px-4 rounded-lg border border-[#243449] bg-[#101824] text-xs font-semibold text-[#CBD5E1]"
                    >
                      Return to Datapad
                    </button>
                  </div>
                </div>
              )}

              {/* Duel Log */}
              {session.log.length > 0 && (
                <div className="rounded-xl border border-[#1B2635] bg-[#0E1520] p-3 space-y-1.5 max-h-28 overflow-y-auto overscroll-y-contain touch-pan-y">
                  {session.log.slice(0, 4).map((entry) => (
                    <div
                      key={`duel-log-${entry.round}-${entry.actionName}`}
                      className="text-xs text-[#CBD5E1] border-b last:border-b-0 border-[#182230] pb-1 last:pb-0"
                    >
                      <span className="font-mono-tabular text-[11px] text-[#64748B] mr-1.5">
                        R{entry.round}
                      </span>
                      {entry.summary}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
