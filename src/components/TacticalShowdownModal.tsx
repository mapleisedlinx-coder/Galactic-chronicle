import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Dices,
  Flame,
  Gavel,
  Lock,
  Rocket,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import { checkForceDuelAccess } from '../engine/ageAndRoleGates';
import type {
  CharacterState,
  GameCatalog,
  HallOfFameEntry,
  ShadowRivalDossier,
  TacticalShowdownMode,
} from '../engine/types';
import {
  applyTacticalShowdownOutcome,
  createTacticalShowdownSession,
  ensureShadowGalaxyRivals,
  exportCharacterAsShadowRivalCode,
  importShadowRivalCode,
  loadHallOfFame,
  recordShadowRivalShowdownResult,
  resolveTacticalShowdownRound,
  TACTICAL_SHOWDOWN_MOVES,
} from '../engine/engine';
import type { TacticalShowdownSession } from '../engine/forgeAndShowdowns';
import { playDatapadTone, playEraCombatSfx } from '../engine/sound';
import { awardCombatProgression } from '../engine/acePerksEngine';
import {
  advanceMomentum,
  applyCombatLootToCharacter,
  consumeOverdriveMomentum,
  createInitialMomentumState,
  evaluateTimingStrike,
  generateArenaHazards,
  getCombatPhaseTwist,
  isCombatTimingBarEnabled,
  rollCombatLoot,
  setCombatTimingBarEnabled,
  type CombatArenaHazard,
  type CombatArenaMode,
  type CombatLootDrop,
  type CombatMomentumState,
  type TimingStrikeResult,
} from '../engine/combatOverhaul';
import {
  CombatArenaHazardStrip,
  CombatClashCutIn,
  CombatLootCard,
  CombatMomentumBar,
  CombatTimingBar,
  phaseTwistToCutIn,
  ShowdownBattleCanvas,
  type ClashCutInBanner,
  type ShowdownCanvasPulse,
} from './CombatOverhaulUI';
import { SheetGrabHandle } from './UnifiedSheetModal';

interface TacticalShowdownModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  initialMode?: TacticalShowdownMode;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

const MODE_META: Record<
  TacticalShowdownMode,
  {
    label: string;
    short: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    accentText: string;
    accentBorder: string;
  }
> = {
  duel: {
    label: 'Stance Duel',
    short: 'Duel',
    subtitle: '3-round Lightsaber & Vibroblade Form counter clash',
    icon: Swords,
    accentText: 'text-[#38BDF8]',
    accentBorder: 'border-[#38BDF8]/50',
  },
  senate: {
    label: 'Senate Debate',
    short: 'Senate',
    subtitle: 'Filibusters, Shadow Dossiers & Coalition Whips on the Senate floor',
    icon: Gavel,
    accentText: 'text-[#E0A43E]',
    accentBorder: 'border-[#E0A43E]/50',
  },
  blockade: {
    label: 'Blockade Run',
    short: 'Blockade',
    subtitle: 'Punch past orbital cordons using Ship Deck Mods & micro-jumps',
    icon: Rocket,
    accentText: 'text-[#6EE7B7]',
    accentBorder: 'border-[#4EBA87]/50',
  },
  sabacc: {
    label: 'High-Stakes Sabacc',
    short: 'Sabacc',
    subtitle: 'Read the table, drop Shift-Tokens, and push Shadow Bluffs',
    icon: Dices,
    accentText: 'text-[#FDBA74]',
    accentBorder: 'border-[#E07A3E]/50',
  },
};

export const TacticalShowdownModal: React.FC<TacticalShowdownModalProps> = ({
  open,
  state,
  catalog,
  initialMode = 'duel',
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  const duelGate = checkForceDuelAccess(state);
  const [view, setView] = useState<'arena' | 'rivals'>('arena');
  const [mode, setMode] = useState<TacticalShowdownMode>(
    initialMode === 'duel' && !duelGate.allowed ? 'blockade' : initialMode
  );
  const [session, setSession] = useState<TacticalShowdownSession | null>(null);
  const [importInput, setImportInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [timingEnabled, setTimingEnabled] = useState<boolean>(() => isCombatTimingBarEnabled());
  const [lastTiming, setLastTiming] = useState<TimingStrikeResult | null>(null);
  const [comboMomentum, setComboMomentum] = useState<CombatMomentumState>(() =>
    createInitialMomentumState()
  );
  const [hazards, setHazards] = useState<CombatArenaHazard[]>([]);
  const [cutIn, setCutIn] = useState<ClashCutInBanner | null>(null);
  const [lootDrops, setLootDrops] = useState<CombatLootDrop[]>([]);
  const [canvasPulse, setCanvasPulse] = useState<ShowdownCanvasPulse | null>(null);
  const [shakeMode, setShakeMode] = useState<'crit' | 'heavy' | null>(null);

  const timingCursorRef = useRef<number>(50);
  const pulseSeqRef = useRef<number>(0);
  const twistFiredRef = useRef<boolean>(false);

  const hofEntries: HallOfFameEntry[] = useMemo(() => (open ? loadHallOfFame() : []), [open]);
  const rivalState = useMemo(
    () => ensureShadowGalaxyRivals(state, hofEntries),
    [state, hofEntries]
  );
  const myExportCode = useMemo(
    () => exportCharacterAsShadowRivalCode(state, catalog),
    [state, catalog]
  );

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setSession(null);
      setNotice(null);
      setCopiedCode(false);
      setLastTiming(null);
      setComboMomentum(createInitialMomentumState());
      setHazards([]);
      setCutIn(null);
      setLootDrops([]);
      setCanvasPulse(null);
      setShakeMode(null);
      twistFiredRef.current = false;
    }
  }, [open, initialMode, state.id]);

  if (!open) return null;

  const toArenaMode = (m: TacticalShowdownMode): CombatArenaMode =>
    m === 'duel'
      ? 'showdown_duel'
      : m === 'blockade'
        ? 'showdown_blockade'
        : m === 'senate'
          ? 'showdown_senate'
          : 'showdown_sabacc';

  const firePulse = (p: Omit<ShowdownCanvasPulse, 'seq'>) => {
    pulseSeqRef.current += 1;
    setCanvasPulse({ ...p, seq: pulseSeqRef.current });
  };

  const triggerShake = (kind: 'crit' | 'heavy') => {
    setShakeMode(null);
    window.requestAnimationFrame(() => setShakeMode(kind));
    window.setTimeout(() => setShakeMode(null), 440);
  };

  const finalizeShowdown = (completed: TacticalShowdownSession, usedOverdrive: boolean) => {
    const applied = applyTacticalShowdownOutcome(state, completed);
    let finalState = applied.state;
    let finalSummary = applied.summary;

    if (completed.rivalId) {
      finalState = recordShadowRivalShowdownResult(
        finalState,
        completed.rivalId,
        Boolean(completed.won),
        hofEntries
      );
    }

    if (completed.won) {
      const drops = rollCombatLoot({
        mode: toArenaMode(completed.mode),
        eraId: state.eraId,
        enemyName: completed.opponentName,
        crushingVictory: completed.playerMomentum >= 72,
        overdriveUsed: usedOverdrive || comboMomentum.overdriveUsedCount > 0,
        forceSensitive: state.forceSensitive,
      });
      const lootRes = applyCombatLootToCharacter(finalState, drops);
      finalState = lootRes.state;
      setLootDrops(drops);
      if (lootRes.summary) {
        finalSummary = `${applied.summary} ${lootRes.summary}`;
      }
      playEraCombatSfx('loot_drop', state.eraId);
    } else {
      setLootDrops([]);
      playDatapadTone('alert');
    }

    const progRes = awardCombatProgression(finalState, {
      won: Boolean(completed.won),
      theater: 'showdown',
      difficulty: 'standard',
    });
    finalState = progRes.state;
    finalSummary = `${finalSummary} ${progRes.summary}`;

    setNotice(finalSummary);
    onCommitState(finalState, finalSummary);
  };

  const startShowdown = (targetMode: TacticalShowdownMode, rival?: ShadowRivalDossier) => {
    if (!state.alive || state.prison) {
      setNotice(state.prison ? 'Cannot enter showdowns while imprisoned.' : 'Character is deceased.');
      return;
    }
    if (targetMode === 'duel' && !duelGate.allowed) {
      setNotice(duelGate.reason ?? 'Requires Force sensitivity to fight a lightsaber duel.');
      playDatapadTone('alert');
      return;
    }
    setMode(targetMode);
    setView('arena');
    setNotice(null);
    setLastTiming(null);
    setComboMomentum(createInitialMomentumState());
    setCutIn(null);
    setLootDrops([]);
    setCanvasPulse(null);
    twistFiredRef.current = false;
    setHazards(generateArenaHazards(toArenaMode(targetMode), state.eraId, Date.now()));
    playEraCombatSfx(
      targetMode === 'duel'
        ? 'saber_ignite'
        : targetMode === 'blockade'
          ? 'turbolaser'
          : 'force_surge',
      state.eraId
    );
    setSession(createTacticalShowdownSession(state, targetMode, rival ?? null));
  };

  const handleTriggerHazard = (hazard: CombatArenaHazard) => {
    if (!session || session.finished || hazard.used) return;
    setHazards((prev) => prev.map((h) => (h.id === hazard.id ? { ...h, used: true } : h)));
    playEraCombatSfx('hazard_blast', state.eraId);
    triggerShake('crit');

    const boost = Math.max(10, Math.round((hazard.enemyDamage + hazard.playerRestore) * 0.65));
    const nextMom = Math.min(100, session.playerMomentum + boost);
    setComboMomentum((prev) => advanceMomentum(prev, hazard.momentumGain, true));
    firePulse({
      actor: 'hazard',
      damage: boost,
      label: `${hazard.name.split(' ')[0].toUpperCase()} +${boost}%`,
      color: hazard.accentHex,
      stageX: hazard.stageX,
      stageY: hazard.stageY,
    });

    const updated: TacticalShowdownSession = {
      ...session,
      playerMomentum: nextMom,
      roundLog: [
        ...session.roundLog,
        {
          round: session.round,
          playerMoveLabel: hazard.name,
          enemyMoveLabel: 'Caught Off-Guard',
          advantage: 'counter',
          momentumDelta: boost,
          narration: `Arena Prop triggered: ${hazard.name} shifted momentum by +${boost}%!`,
        },
      ],
    };
    setSession(updated);
  };

  const handleTriggerOverdrive = () => {
    if (!session || session.finished || !comboMomentum.overdriveReady) return;
    setComboMomentum((prev) => consumeOverdriveMomentum(prev));
    playEraCombatSfx('crit_finisher', state.eraId);
    triggerShake('heavy');

    const swing = 26;
    const nextMom = Math.min(100, session.playerMomentum + swing);
    firePulse({
      actor: 'overdrive',
      damage: swing,
      label: `OVERDRIVE +${swing}%!`,
      color: '#FDE047',
    });
    setCutIn({
      id: `showdown_overdrive_${Date.now()}`,
      headline: 'ARENA OVERDRIVE FINISHER!',
      speaker: state.name,
      narrative: `You unleash 100% combo momentum in a decisive signature surge against ${session.opponentName}!`,
      effectTag: `+${swing}% Momentum Surge`,
      accentHex: '#FDE047',
    });

    const finishesNow = nextMom >= 90;
    const updated: TacticalShowdownSession = {
      ...session,
      playerMomentum: nextMom,
      finished: finishesNow ? true : session.finished,
      won: finishesNow ? true : session.won,
      roundLog: [
        ...session.roundLog,
        {
          round: session.round,
          playerMoveLabel: 'Arena Overdrive Finisher',
          enemyMoveLabel: 'Staggered',
          advantage: 'counter',
          momentumDelta: swing,
          narration: `OVERDRIVE FINISHER surged momentum by +${swing}%${finishesNow ? ' — decisive victory!' : '!'}`,
        },
      ],
    };
    setSession(updated);
    if (finishesNow) {
      finalizeShowdown(updated, true);
    }
  };

  const handleChooseMove = (moveId: string) => {
    if (!session || session.finished) return;
    const timing = timingEnabled ? evaluateTimingStrike(timingCursorRef.current) : null;
    if (timing) setLastTiming(timing);

    let next = resolveTacticalShowdownRound(session, moveId);
    const latest = next.roundLog[next.roundLog.length - 1];

    // Apply Timing Bar momentum bonus
    const timingSwing = timing?.grade === 'perfect' ? 12 : timing?.grade === 'focused' ? 6 : 0;
    if (timingSwing > 0 && latest) {
      const boostedMom = Math.min(100, next.playerMomentum + timingSwing);
      const patchedLog = [...next.roundLog];
      patchedLog[patchedLog.length - 1] = {
        ...latest,
        momentumDelta: latest.momentumDelta + timingSwing,
        narration: `${latest.narration} [${timing?.label} +${timingSwing}%]`,
      };
      next = {
        ...next,
        playerMomentum: boostedMom,
        won: next.finished ? boostedMom >= 50 : next.won,
        roundLog: patchedLog,
      };
    }

    setSession(next);

    const finalLatest = next.roundLog[next.roundLog.length - 1];
    if (finalLatest) {
      const playerWonExchange = finalLatest.momentumDelta >= 0;
      const momGain =
        (timing?.bonusMomentum ?? 16) + (finalLatest.advantage === 'counter' ? 16 : 6);
      setComboMomentum((prev) => advanceMomentum(prev, momGain, playerWonExchange));

      firePulse({
        actor: playerWonExchange ? 'player' : 'enemy',
        damage: Math.abs(finalLatest.momentumDelta),
        label:
          timing?.grade === 'perfect'
            ? `CRIT +${Math.abs(finalLatest.momentumDelta)}%`
            : playerWonExchange
              ? `+${finalLatest.momentumDelta}%`
              : `${finalLatest.momentumDelta}%`,
        color:
          timing?.grade === 'perfect'
            ? '#FDE047'
            : playerWonExchange
              ? '#38BDF8'
              : '#EF4444',
      });

      if (timing?.grade === 'perfect' || finalLatest.advantage === 'counter') {
        triggerShake('crit');
      } else if (finalLatest.advantage === 'countered') {
        triggerShake('heavy');
      }

      playEraCombatSfx(
        timing?.grade === 'perfect'
          ? 'timing_perfect'
          : session.mode === 'duel'
            ? 'saber_clash'
            : session.mode === 'blockade'
              ? 'turbolaser'
              : 'blaster',
        state.eraId
      );
    }

    // Trigger Round 2 Mid-Match Story Twist once
    if (!next.finished && next.round === 2 && !twistFiredRef.current) {
      twistFiredRef.current = true;
      const twist = getCombatPhaseTwist(
        toArenaMode(next.mode),
        2,
        next.opponentName,
        state.eraId
      );
      setCutIn(phaseTwistToCutIn(twist));
      setComboMomentum((prev) => advanceMomentum(prev, twist.playerBonusMomentum, true));
    }

    if (next.finished) {
      finalizeShowdown(next, false);
    }
  };

  const handleCopyRivalCode = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(myExportCode);
      }
      setCopiedCode(true);
      playDatapadTone('confirm');
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      setNotice('Copy the SW-RIVAL code directly from the dossier box below.');
    }
  };

  const handleImportRival = () => {
    const res = importShadowRivalCode(state, importInput, hofEntries);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('victory');
      setImportInput('');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  const activeMoves = TACTICAL_SHOWDOWN_MOVES[session?.mode ?? mode];
  const stats = state.tacticalShowdownStats;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="30-Second Tactical Showdowns and Shadow Galaxy Rivals"
      data-testid="tactical-showdown-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <CombatClashCutIn banner={cutIn} onDismiss={() => setCutIn(null)} />
      <div
        className={`datapad-sheet-card w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden pb-safe-bottom ${
          shakeMode === 'heavy'
            ? 'combat-shake-heavy'
            : shakeMode === 'crit'
              ? 'combat-shake-crit'
              : ''
        }`}
      >
        <SheetGrabHandle className="bg-[#0F1622]" />
        {breadcrumbBar}
        <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              30-Second Tactical Showdowns · {stats?.totalWins ?? 0}W–{stats?.totalLosses ?? 0}L ·{' '}
              {rivalState.totalRivalsDefeated} Rivals Defeated
            </div>
            <h2 className="font-display text-lg font-bold tracking-wide text-white truncate">
              Tactical Arena &amp; Shadow Galaxy Rivals
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Tactical Showdown"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Top Switcher */}
        <div className="shrink-0 px-4 py-2.5 border-b border-[#182230] grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="showdown-tab-arena"
            onClick={() => setView('arena')}
            className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors ${
              view === 'arena'
                ? 'bg-[#E0A43E] text-[#090D12]'
                : 'border border-[#233246] bg-[#101824] text-[#CBD5E1]'
            }`}
          >
            Tactical Showdowns (4 Modes)
          </button>
          <button
            type="button"
            data-testid="showdown-tab-rivals"
            onClick={() => setView('rivals')}
            className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors ${
              view === 'rivals'
                ? 'bg-[#E07A3E] text-[#090D12]'
                : 'border border-[#233246] bg-[#101824] text-[#CBD5E1]'
            }`}
          >
            Shadow Galaxy Rivals ({rivalState.rivals.length})
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-4 sm:p-5 space-y-4">
          {notice && (
            <div
              data-testid="showdown-notice"
              className="rounded-xl border border-[#2B435E] bg-[#101C2B] px-3.5 py-2.5 text-xs text-[#E2E8F0] leading-relaxed"
            >
              {notice}
            </div>
          )}

          {view === 'arena' && !session && (
            <div className="space-y-3">
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Pick a 3-round tactical clash. Each move counters another in a tight Star Wars duel loop—boosted by your forged Beskar armor, Starship Deck Mods, and Canon Divergence clout.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(['duel', 'senate', 'blockade', 'sabacc'] as TacticalShowdownMode[]).map((m) => {
                  const meta = MODE_META[m];
                  const Icon = meta.icon;
                  const duelLocked = m === 'duel' && !duelGate.allowed;
                  return (
                    <button
                      key={m}
                      type="button"
                      data-testid={`start-showdown-${m}`}
                      disabled={duelLocked}
                      title={duelLocked ? duelGate.reason ?? undefined : undefined}
                      onClick={() => startShowdown(m)}
                      className={`min-h-[88px] rounded-xl border ${
                        duelLocked ? 'border-white/[0.08] opacity-55 cursor-not-allowed' : `${meta.accentBorder} hover:bg-[#142033]`
                      } bg-[#0F1724] p-3.5 text-left transition-colors space-y-1.5`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`inline-flex items-center gap-1.5 text-sm font-bold ${duelLocked ? 'text-[#8C9BAE]' : meta.accentText}`}>
                          {duelLocked ? (
                            <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                          ) : (
                            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                          )}
                          <span>{meta.label}</span>
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[#8C9BAE]">
                          {duelLocked ? 'Force only' : `${stats?.winsByMode?.[m] ?? 0} wins`}
                        </span>
                      </div>
                      <p className="text-xs text-[#94A3B8] leading-snug">
                        {duelLocked ? duelGate.reason : meta.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {view === 'arena' && session && (
            <div className="space-y-4" data-testid="active-showdown-board">
              <div className="rounded-xl border border-[#243449] bg-[#0F1724] p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
                      {MODE_META[session.mode].label} · Round {session.round}/{session.maxRounds}
                    </div>
                    <h3 className="font-display text-lg font-bold text-white">
                      vs. {session.opponentName}
                    </h3>
                    <div className="text-xs text-[#94A3B8]">
                      {session.opponentTitle} · Power {session.opponentPower} · Stake{' '}
                      {session.stakeCredits.toLocaleString()} cr
                    </div>
                  </div>
                  <div className="text-right font-mono-tabular">
                    <div className="text-xs text-[#8C9BAE]">Momentum</div>
                    <div
                      data-testid="showdown-momentum"
                      className={`text-xl font-bold ${
                        session.playerMomentum >= 50 ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
                      }`}
                    >
                      {session.playerMomentum}%
                    </div>
                  </div>
                </div>

                {/* Momentum Bar */}
                <div className="h-2.5 w-full rounded-full bg-[#1C2838] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      session.playerMomentum >= 50
                        ? 'bg-gradient-to-r from-[#38BDF8] to-[#4EBA87]'
                        : 'bg-[#D65A5A]'
                    }`}
                    style={{ width: `${session.playerMomentum}%` }}
                  />
                </div>

                {session.activeGearPerks.length > 0 && (
                  <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                    Active Edge ({session.playerEdgeBonus >= 0 ? `+${session.playerEdgeBonus}` : session.playerEdgeBonus}):{' '}
                    {session.activeGearPerks.join(' · ')}
                  </div>
                )}

                {/* Animated 60fps Battle Stage Canvas */}
                <ShowdownBattleCanvas
                  mode={session.mode}
                  playerName={state.name}
                  enemyName={session.opponentName}
                  playerHpPct={Math.max(0.15, session.playerMomentum / 100)}
                  enemyHpPct={Math.max(0.15, (100 - session.playerMomentum) / 100)}
                  hazards={hazards}
                  pulse={canvasPulse}
                  darkTheme={state.forceAlignment < -15}
                  onHazardCanvasTap={handleTriggerHazard}
                />
              </div>

              {!session.finished ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <CombatTimingBar
                      enabled={timingEnabled}
                      onToggle={(next) => {
                        setTimingEnabled(next);
                        setCombatTimingBarEnabled(next);
                      }}
                      cursorRef={timingCursorRef}
                      lastResult={lastTiming}
                      label="Action Timing"
                    />
                    <CombatMomentumBar
                      momentum={comboMomentum}
                      onTriggerOverdrive={handleTriggerOverdrive}
                      overdriveLabel="Arena Overdrive Finisher"
                    />
                  </div>
                  <CombatArenaHazardStrip
                    hazards={hazards}
                    onTrigger={handleTriggerHazard}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeMoves.map((mv) => (
                      <button
                        key={mv.id}
                        type="button"
                        data-testid={`showdown-move-${mv.id}`}
                        onClick={() => handleChooseMove(mv.id)}
                        className="min-h-[76px] rounded-xl border border-[#28394F] bg-[#101926] p-3 text-left hover:border-[#E0A43E] hover:bg-[#162235] transition-colors space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">{mv.label}</span>
                          <span className="font-mono-tabular text-[10px] text-[#E0A43E] uppercase">
                            {mv.tag}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#94A3B8] leading-snug">{mv.summary}</p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-[#2B435E] bg-[#0F1B2B] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-2 text-sm font-bold text-white">
                      <Trophy
                        className={`w-5 h-5 ${session.won ? 'text-[#E0A43E]' : 'text-[#FCA5A5]'}`}
                        aria-hidden="true"
                      />
                      <span>{session.won ? 'Showdown Victory!' : 'Showdown Defeat'}</span>
                    </div>
                    <button
                      type="button"
                      data-testid="showdown-play-again"
                      onClick={() => setSession(null)}
                      className="min-h-[44px] rounded-lg bg-[#E0A43E] px-4 text-xs font-bold text-[#090D12]"
                    >
                      Choose Another Showdown
                    </button>
                  </div>
                  {lootDrops.length > 0 && <CombatLootCard drops={lootDrops} />}
                </div>
              )}

              {session.roundLog.length > 0 && (
                <div className="space-y-2">
                  {session.roundLog.map((entry, idx) => (
                    <div
                      key={`${entry.round}-${idx}`}
                      className="rounded-lg border border-[#1E2C3E] bg-[#0B1018] px-3 py-2 text-xs text-[#CBD5E1]"
                    >
                      <span className="font-mono-tabular text-[#E0A43E] mr-2">R{entry.round}</span>
                      {entry.narration}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {view === 'rivals' && (
            <div className="space-y-4" data-testid="shadow-galaxy-rivals-panel">
              {/* Share / Import Async Shadow Rival Codes */}
              <div className="rounded-xl border border-[#25364B] bg-[#0F1724] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white">
                      Async Shadow Galaxy Dossier Exchange
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      Export your character as a shareable rival code or import a friend’s retired legend to challenge offline.
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="copy-shadow-rival-code"
                    onClick={handleCopyRivalCode}
                    className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-[#E0A43E]/50 bg-[#E0A43E]/15 px-3 text-xs font-bold text-[#FDE68A]"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? 'Copied Code' : 'Copy My Rival Code'}</span>
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={importInput}
                    onChange={(e) => setImportInput(e.target.value)}
                    placeholder="Paste SW-RIVAL:{...} dossier code..."
                    aria-label="Import Shadow Rival Dossier Code"
                    className="flex-1 min-h-[44px] rounded-lg border border-[#243449] bg-[#090F17] px-3 text-xs text-white placeholder:text-[#64748B]"
                  />
                  <button
                    type="button"
                    data-testid="import-shadow-rival-btn"
                    onClick={handleImportRival}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#E07A3E] px-4 text-xs font-bold text-[#090D12] shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Import Rival</span>
                  </button>
                </div>
              </div>

              {/* Active Roster of Curated, Hall of Legends & Imported Rivals */}
              <div className="space-y-2.5">
                {rivalState.rivals.map((rival) => {
                  const meta = MODE_META[rival.specialty];
                  return (
                    <div
                      key={rival.id}
                      data-testid={`shadow-rival-${rival.id}`}
                      className="rounded-xl border border-[#223146] bg-[#0E1520] p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-x-2 font-mono-tabular text-[10px] uppercase">
                            <span className={meta.accentText}>{meta.label}</span>
                            <span className="text-[#475569]">·</span>
                            <span className="text-[#E0A43E]">Tier {rival.rankTier}</span>
                            <span className="text-[#475569]">·</span>
                            <span className="text-[#94A3B8]">
                              {rival.source === 'hall_of_legends'
                                ? 'Your Retired Legend'
                                : rival.source === 'imported'
                                  ? 'Imported Shadow Rival'
                                  : 'Galactic Nemesis'}
                            </span>
                            {rival.bloodFeudGeneration && (
                              <>
                                <span className="text-[#475569]">·</span>
                                <span className="text-[#FCA5A5] font-bold">
                                  Gen {rival.bloodFeudGeneration} Blood Feud
                                </span>
                              </>
                            )}
                          </div>
                          <div className="font-display text-base font-bold text-white">
                            {rival.name}
                          </div>
                          <div className="text-xs text-[#94A3B8]">{rival.title}</div>
                        </div>
                        <div className="text-right font-mono-tabular shrink-0">
                          <div className="text-xs font-bold text-[#6EE7B7]">
                            +{rival.bountyReward.toLocaleString()} cr
                          </div>
                          <div className="text-[10px] text-[#8C9BAE]">
                            Power {rival.powerRating} · Defeated {rival.defeatedCount}x
                          </div>
                        </div>
                      </div>

                      <p className="text-xs italic text-[#CBD5E1]">“{rival.taunt}”</p>

                      {((rival.grudgeIntensity ?? 0) > 0 || (rival.cyberneticUpgrades?.length ?? 0) > 0) && (
                        <div className="rounded-lg border border-[#F87171]/30 bg-[#1B0D12] px-3 py-2 space-y-1 text-[11px]">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular">
                            <span className="text-[#FCA5A5] font-bold">
                              Nemesis Grudge: {rival.grudgeIntensity ?? 0}%
                            </span>
                            {(rival.cyberneticUpgrades?.length ?? 0) > 0 && (
                              <span className="text-[#7DD3FC]">
                                Cybernetics: {rival.cyberneticUpgrades!.join(' · ')}
                              </span>
                            )}
                          </div>
                          {rival.grudgeHistory && rival.grudgeHistory[0] && (
                            <div className="text-[#FECACA]/90">{rival.grudgeHistory[0]}</div>
                          )}
                        </div>
                      )}

                      <div className="flex justify-end">
                        <button
                          type="button"
                          data-testid={`challenge-rival-${rival.id}`}
                          onClick={() => startShowdown(rival.specialty, rival)}
                          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg bg-[#E0A43E] px-4 text-xs font-bold text-[#090D12] hover:bg-[#EEB854]"
                        >
                          <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Challenge ({meta.short})</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
