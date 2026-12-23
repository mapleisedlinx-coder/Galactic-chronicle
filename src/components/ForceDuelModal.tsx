import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, FastForward, Flame, Lock, Shield, Sparkles, Swords, X } from 'lucide-react';
import type { CharacterState, ForceDuelSession } from '../engine/types';
import { checkForceDuelAccess } from '../engine/ageAndRoleGates';
import {
  autoResolveForceDuel,
  classifyExpansionDuelSwipe,
} from '../engine/combatInteractive';
import { getEraCombatLore } from '../engine/eraLoreProfile';
import {
  commitForceDuelOutcome,
  computeForceDuelTrainingBonuses,
  createForceDuelSession,
  ensureGalacticExpansionState,
  EXPANSION_CATALOG,
  getEraDuelOpponents,
  resolveForceDuelRound,
} from '../engine/galacticExpansion';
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
  type ClashCutInBanner,
} from './CombatOverhaulUI';
import { TacticalStanceHud } from './TacticalStanceHud';
import { mapForceDuelStanceToTriangle } from '../engine/tacticalStance';
import { createStarfield, drawGlowBolt, drawHoloScanlinesAndBrackets, prefersReducedMotion } from './minigames/shared';
import {
  drawArenaPropNode,
  drawDuelistSprite,
  drawSlashArcs,
  drawTempleDuelBackdrop,
  spawnBurstParticles,
  updateAndDrawCombatVfx,
  type CombatParticle,
  type CombatShockwave,
  type CombatSlashArc,
  type DuelAnimStance,
  type FloatingCanvasCallout,
} from './minigames/combatCanvasShared';

interface ForceDuelModalProps {
  open: boolean;
  state: CharacterState;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

interface DuelFeedbackFx {
  seq: number;
  damageDealt: number;
  damageTaken: number;
  countered: boolean;
  playerCritical: boolean;
  enemyCritical: boolean;
}

function mapEnemyStanceToAnim(stance: ForceDuelSession['enemyStance']): DuelAnimStance {
  switch (stance) {
    case 'overhead':
      return 'high';
    case 'defensive_wall':
      return 'guard';
    case 'flurry':
      return 'whirl';
    case 'heavy_blow':
      return 'lunge';
    case 'force_surge':
      return 'force';
    default:
      return 'idle';
  }
}

export const ForceDuelModal: React.FC<ForceDuelModalProps> = ({
  open,
  state,
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  const [session, setSession] = useState<ForceDuelSession | null>(null);
  const [committedResultMsg, setCommittedResultMsg] = useState<string | null>(null);
  const [fx, setFx] = useState<DuelFeedbackFx | null>(null);
  const [shakeMode, setShakeMode] = useState<'crit' | 'heavy' | null>(null);
  const [saberLockActive, setSaberLockActive] = useState(false);
  const [saberLockProgress, setSaberLockProgress] = useState(50);
  const [timingEnabled, setTimingEnabled] = useState<boolean>(() => isCombatTimingBarEnabled());
  const [lastTiming, setLastTiming] = useState<TimingStrikeResult | null>(null);
  const [momentum, setMomentum] = useState<CombatMomentumState>(() => createInitialMomentumState());
  const [hazards, setHazards] = useState<CombatArenaHazard[]>([]);
  const [nextHitBonusPct, setNextHitBonusPct] = useState(0);
  const [cutIn, setCutIn] = useState<ClashCutInBanner | null>(null);
  const [lootDrops, setLootDrops] = useState<CombatLootDrop[]>([]);
  const [finisherFlash, setFinisherFlash] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sessionRef = useRef<ForceDuelSession | null>(null);
  sessionRef.current = session;
  const timingCursorRef = useRef<number>(50);
  const timingEnabledRef = useRef<boolean>(timingEnabled);
  timingEnabledRef.current = timingEnabled;
  const momentumRef = useRef<CombatMomentumState>(momentum);
  momentumRef.current = momentum;
  const hazardsRef = useRef<CombatArenaHazard[]>(hazards);
  hazardsRef.current = hazards;
  const nextHitBonusRef = useRef<number>(nextHitBonusPct);
  nextHitBonusRef.current = nextHitBonusPct;
  const hitstopRef = useRef<number>(0);
  const phaseTwistsRef = useRef<Set<number>>(new Set());
  const saberLockRef = useRef({ active: false, progress: 50, triggeredAtRound: -1 });
  saberLockRef.current.active = saberLockActive;
  saberLockRef.current.progress = saberLockProgress;

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    currX: number;
    currY: number;
    trail: Array<{ x: number; y: number }>;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    currX: 0,
    currY: 0,
    trail: [],
  });

  const animRef = useRef<{
    playerStance: DuelAnimStance;
    clashTimer: number;
    clashX: number;
    clashY: number;
    particles: CombatParticle[];
    shockwaves: CombatShockwave[];
    callouts: FloatingCanvasCallout[];
    slashArcs: CombatSlashArc[];
  }>({
    playerStance: 'guard',
    clashTimer: 0,
    clashX: 260,
    clashY: 118,
    particles: [],
    shockwaves: [],
    callouts: [],
    slashArcs: [],
  });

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
      setSaberLockActive(false);
      setSaberLockProgress(50);
      setLastTiming(null);
      setMomentum(createInitialMomentumState());
      setHazards([]);
      setNextHitBonusPct(0);
      setCutIn(null);
      setLootDrops([]);
      setFinisherFlash(false);
      phaseTwistsRef.current = new Set();
    }
  }, [open, state.id]);

  const duelPhaseMeta = useMemo(() => {
    if (!session) return { phase: 1, label: 'Stance Read', hint: '' };
    if (saberLockActive) {
      return {
        phase: 2,
        label: 'SABER LOCK CLASH!',
        hint: 'Drag right or swipe rapidly to overpower the rival blade!',
      };
    }
    const enemyPct = (session.enemyHp / Math.max(1, session.enemyMaxHp)) * 100;
    if (enemyPct <= 40 || session.forcePool >= 40) {
      return {
        phase: 3,
        label: 'Force Surge Finisher',
        hint: 'Swipe Left-to-Right to strike, Up to Parry, Down-Right to Riposte, or Left for Force Surge!',
      };
    }
    return {
      phase: 1,
      label: 'Blade Parry & Guard Break',
      hint: 'Swipe across the arena along the countering blade arc (or tap a Form below).',
    };
  }, [session, saberLockActive]);

  const duelGate = checkForceDuelAccess(state);
  const exp = ensureGalacticExpansionState(state);
  const eraOpponents = getEraDuelOpponents(state.eraId);
  const trainingBonuses = useMemo(() => computeForceDuelTrainingBonuses(state), [state]);
  const lore = useMemo(
    () => getEraCombatLore(state.eraId, state.factionId),
    [state.eraId, state.factionId]
  );

  const commitFinalSession = (completed: ForceDuelSession) => {
    const committed = commitForceDuelOutcome(state, completed);
    let finalState = committed.state;
    let finalMsg = committed.message;

    const won = completed.outcome === 'victory';
    if (won) {
      const drops = rollCombatLoot({
        mode: 'force_duel',
        eraId: state.eraId,
        enemyName: completed.opponentName,
        crushingVictory: completed.playerHp >= completed.playerMaxHp * 0.6,
        overdriveUsed: momentumRef.current.overdriveUsedCount > 0,
        forceSensitive: state.forceSensitive,
      });
      const lootRes = applyCombatLootToCharacter(finalState, drops);
      finalState = lootRes.state;
      setLootDrops(drops);
      if (lootRes.summary) {
        finalMsg = `${committed.message} ${lootRes.summary}`;
      }
      playEraCombatSfx('loot_drop', state.eraId);
    } else {
      setLootDrops([]);
      playDatapadTone('alert');
    }

    const progRes = awardCombatProgression(finalState, {
      won,
      theater: 'duel',
      difficulty: 'veteran',
    });
    finalState = progRes.state;
    finalMsg = `${finalMsg} ${progRes.summary}`;

    setCommittedResultMsg(finalMsg);
    onCommitState(finalState, finalMsg);
  };

  const startDuel = (opponentId: string) => {
    if (!duelGate.allowed) {
      playDatapadTone('alert');
      return;
    }
    playEraCombatSfx('saber_ignite', state.eraId);
    setCommittedResultMsg(null);
    setSaberLockActive(false);
    setSaberLockProgress(50);
    setLastTiming(null);
    setMomentum(createInitialMomentumState());
    setNextHitBonusPct(0);
    setCutIn(null);
    setLootDrops([]);
    setFinisherFlash(false);
    phaseTwistsRef.current = new Set();
    setHazards(generateArenaHazards('force_duel', state.eraId, Date.now()));
    saberLockRef.current = { active: false, progress: 50, triggeredAtRound: -1 };
    animRef.current.particles = [];
    animRef.current.shockwaves = [];
    animRef.current.callouts = [];
    animRef.current.slashArcs = [];
    setSession(createForceDuelSession(state, opponentId));
  };

  const triggerShake = (mode: 'crit' | 'heavy') => {
    setShakeMode(null);
    window.requestAnimationFrame(() => setShakeMode(mode));
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = window.setTimeout(() => setShakeMode(null), 460);
  };

  const checkBossPhaseTwists = (next: ForceDuelSession) => {
    if (next.outcome !== 'ongoing') return;
    const hpRatio = next.enemyHp / Math.max(1, next.enemyMaxHp);
    if (hpRatio <= 0.65 && !phaseTwistsRef.current.has(2)) {
      phaseTwistsRef.current.add(2);
      const twist = getCombatPhaseTwist('force_duel', 2, next.opponentName, state.eraId);
      setCutIn(phaseTwistToCutIn(twist));
      setMomentum((prev) => advanceMomentum(prev, twist.playerBonusMomentum, true));
      playEraCombatSfx('force_surge', state.eraId);
    } else if (hpRatio <= 0.35 && !phaseTwistsRef.current.has(3)) {
      phaseTwistsRef.current.add(3);
      const twist = getCombatPhaseTwist('force_duel', 3, next.opponentName, state.eraId);
      setCutIn(phaseTwistToCutIn(twist));
      setMomentum((prev) => advanceMomentum(prev, twist.playerBonusMomentum, true));
      playEraCombatSfx('force_surge', state.eraId);
    }
  };

  const handleTriggerHazard = (hazard: CombatArenaHazard) => {
    const cur = sessionRef.current;
    if (!cur || cur.outcome !== 'ongoing' || hazard.used) return;

    setHazards((prev) => prev.map((h) => (h.id === hazard.id ? { ...h, used: true } : h)));
    playEraCombatSfx('hazard_blast', state.eraId);
    hitstopRef.current = 0.08;
    triggerShake('crit');

    const canvas = canvasRef.current;
    const W = canvas?.width ?? 680;
    const H = canvas?.height ?? 300;
    const hx = hazard.stageX * W;
    const hy = hazard.stageY * H;

    const anim = animRef.current;
    spawnBurstParticles(anim.particles, hx, hy, hazard.accentHex, 26, 175);
    anim.shockwaves.push({
      x: hx,
      y: hy,
      radius: 10,
      maxRadius: 72,
      life: 0.42,
      maxLife: 0.42,
      color: hazard.accentHex,
    });
    anim.callouts.push({
      x: hx,
      y: Math.max(38, hy - 18),
      vy: -28,
      text: `${hazard.name.toUpperCase()}!`,
      color: hazard.accentHex,
      life: 1.15,
      maxLife: 1.15,
      scale: 1.25,
    });

    setMomentum((prev) => advanceMomentum(prev, hazard.momentumGain, true));
    if (hazard.nextHitBonusPct > 0) {
      setNextHitBonusPct((prev) => prev + hazard.nextHitBonusPct);
    }

    const nextEnemyHp = Math.max(0, cur.enemyHp - hazard.enemyDamage);
    const nextPlayerHp = Math.min(cur.playerMaxHp, cur.playerHp + hazard.playerRestore);
    const nextOutcome: ForceDuelSession['outcome'] = nextEnemyHp <= 0 ? 'victory' : cur.outcome;
    const updated: ForceDuelSession = {
      ...cur,
      enemyHp: nextEnemyHp,
      playerHp: nextPlayerHp,
      totalDamageDealt: cur.totalDamageDealt + hazard.enemyDamage,
      outcome: nextOutcome,
      log: [
        {
          round: cur.round,
          actionName: hazard.name,
          enemyStanceLabel: cur.enemyStanceLabel,
          damageDealt: hazard.enemyDamage,
          damageTaken: 0,
          countered: true,
          playerCritical: false,
          enemyCritical: false,
          summary: `Triggered ${hazard.name}: ${hazard.enemyDamage > 0 ? `${hazard.enemyDamage} dmg` : ''}${hazard.playerRestore > 0 ? ` +${hazard.playerRestore} HP` : ''}${hazard.nextHitBonusPct > 0 ? ` (Next hit +${hazard.nextHitBonusPct}%)` : ''}.`,
        },
        ...cur.log,
      ],
    };

    setSession(updated);
    if (nextOutcome !== 'ongoing') {
      setSaberLockActive(false);
      commitFinalSession(updated);
    } else {
      checkBossPhaseTwists(updated);
    }
  };

  const handleTriggerOverdrive = () => {
    const cur = sessionRef.current;
    if (!cur || cur.outcome !== 'ongoing' || !momentumRef.current.overdriveReady) return;

    setMomentum((prev) => consumeOverdriveMomentum(prev));
    playEraCombatSfx('crit_finisher', state.eraId);
    hitstopRef.current = 0.16;
    triggerShake('heavy');
    setFinisherFlash(true);
    window.setTimeout(() => setFinisherFlash(false), 620);

    const dmg = Math.round(cur.enemyMaxHp * 0.28) + 14;
    const anim = animRef.current;
    anim.playerStance = 'whirl';
    anim.clashTimer = 0.55;
    for (let k = 0; k < 3; k++) {
      anim.slashArcs.push({
        x: 470,
        y: 168 + (k - 1) * 18,
        radius: 44 + k * 9,
        startAngle: -Math.PI * 0.85 + k * 0.22,
        endAngle: Math.PI * 0.4 + k * 0.18,
        color: k === 1 ? '#FDE047' : cur.bladeHex || '#38BDF8',
        life: 0.48,
        maxLife: 0.48,
        lineWidth: 7.5,
      });
    }
    spawnBurstParticles(anim.particles, 470, 168, '#FDE047', 34, 210);
    anim.shockwaves.push({
      x: 470,
      y: 168,
      radius: 12,
      maxRadius: 96,
      life: 0.5,
      maxLife: 0.5,
      color: '#FDE047',
    });
    anim.callouts.push({
      x: 460,
      y: 95,
      vy: -34,
      text: `OVERDRIVE -${dmg}!`,
      color: '#FDE047',
      life: 1.3,
      maxLife: 1.3,
      scale: 1.45,
    });

    setCutIn({
      id: `overdrive_${Date.now()}`,
      headline: 'KYBER OVERDRIVE FINISHER!',
      speaker: state.name,
      narrative: `You channel maximum combo momentum into a blinding triple-arc kyber flourish that shatters ${cur.opponentName}’s guard for ${dmg} damage!`,
      effectTag: '100% Momentum Unleashed',
      accentHex: '#FDE047',
    });

    const nextEnemyHp = Math.max(0, cur.enemyHp - dmg);
    const nextOutcome: ForceDuelSession['outcome'] = nextEnemyHp <= 0 ? 'victory' : cur.outcome;
    const updated: ForceDuelSession = {
      ...cur,
      enemyHp: nextEnemyHp,
      forcePool: Math.min(cur.maxForcePool, cur.forcePool + 12),
      totalDamageDealt: cur.totalDamageDealt + dmg,
      criticalHitsLanded: cur.criticalHitsLanded + 1,
      outcome: nextOutcome,
      log: [
        {
          round: cur.round,
          actionName: 'Kyber Overdrive Finisher',
          enemyStanceLabel: cur.enemyStanceLabel,
          damageDealt: dmg,
          damageTaken: 0,
          countered: true,
          playerCritical: true,
          enemyCritical: false,
          summary: `KYBER OVERDRIVE FINISHER cleaved through ${cur.opponentName} for ${dmg} critical damage!`,
        },
        ...cur.log,
      ],
    };
    setSession(updated);

    if (nextOutcome !== 'ongoing') {
      setSaberLockActive(false);
      commitFinalSession(updated);
    } else {
      checkBossPhaseTwists(updated);
    }
  };

  const handleAction = (kind: 'form' | 'power', id: string) => {
    const cur = sessionRef.current;
    if (!cur || cur.outcome !== 'ongoing') return;

    const timing = timingEnabledRef.current
      ? evaluateTimingStrike(timingCursorRef.current)
      : null;
    if (timing) {
      setLastTiming(timing);
    }

    const baseNext = resolveForceDuelRound(cur, kind, id);
    if (baseNext === cur) return;

    // Apply Timing Bar & Arena Hazard next-hit bonuses cleanly
    const baseLatest = baseNext.log[0];
    let next = baseNext;
    const hazardBonus = nextHitBonusRef.current;
    if (hazardBonus > 0) setNextHitBonusPct(0);

    if (baseLatest && baseLatest.damageDealt > 0 && (timing || hazardBonus > 0)) {
      const mult = (timing?.multiplier ?? 1.0) + hazardBonus / 100;
      const boostedDmg = Math.max(baseLatest.damageDealt, Math.round(baseLatest.damageDealt * mult));
      const extraDmg = boostedDmg - baseLatest.damageDealt;
      const becameCrit = baseLatest.playerCritical || Boolean(timing?.guaranteedCrit);

      if (extraDmg > 0 || (becameCrit && !baseLatest.playerCritical)) {
        const nextEnemyHp = Math.max(0, baseNext.enemyHp - extraDmg);
        const nextOutcome: ForceDuelSession['outcome'] =
          nextEnemyHp <= 0 ? 'victory' : baseNext.outcome;
        const patchedLog = [
          {
            ...baseLatest,
            damageDealt: boostedDmg,
            playerCritical: becameCrit,
            summary: `${baseLatest.summary}${timing && timing.grade !== 'standard' ? ` [${timing.label}]` : ''}${hazardBonus > 0 ? ` [+${hazardBonus}% Prop Bonus]` : ''}`,
          },
          ...baseNext.log.slice(1),
        ];
        next = {
          ...baseNext,
          enemyHp: nextEnemyHp,
          totalDamageDealt: baseNext.totalDamageDealt + extraDmg,
          criticalHitsLanded:
            baseNext.criticalHitsLanded + (becameCrit && !baseLatest.playerCritical ? 1 : 0),
          outcome: nextOutcome,
          log: patchedLog,
        };
      }
    }

    setSession(next);

    // Update animated stance + VFX sparks + slash arcs + hitstop
    const anim = animRef.current;
    anim.playerStance =
      kind === 'power'
        ? 'force'
        : id === 'soresu'
          ? 'high'
          : id === 'makashi' || id === 'ataru'
            ? 'lunge'
            : id === 'vaapad' || id === 'shien'
              ? 'whirl'
              : 'guard';
    anim.clashTimer = 0.44;
    anim.clashX = 360;
    anim.clashY = 160;

    const latest = next.log[0];
    if (latest) {
      const sparkCol =
        timing?.grade === 'perfect'
          ? '#FDE047'
          : kind === 'power'
            ? '#C084FC'
            : latest.playerCritical
              ? '#FDE047'
              : cur.bladeHex;

      if (latest.playerCritical || timing?.grade === 'perfect') {
        hitstopRef.current = 0.085;
      }

      // Dynamic Glowing Saber Slash Arcs
      anim.slashArcs.push({
        x: 455,
        y: 170,
        radius: latest.playerCritical ? 46 : 36,
        startAngle: -Math.PI * 0.78,
        endAngle: Math.PI * 0.38,
        color: sparkCol,
        life: 0.34,
        maxLife: 0.34,
        lineWidth: latest.playerCritical ? 6.8 : 5.2,
      });
      if (latest.playerCritical || timing?.grade === 'perfect') {
        anim.slashArcs.push({
          x: 455,
          y: 170,
          radius: 52,
          startAngle: Math.PI * 0.25,
          endAngle: Math.PI * 1.15,
          color: '#FFFFFF',
          life: 0.3,
          maxLife: 0.3,
          lineWidth: 4.5,
        });
      }

      spawnBurstParticles(anim.particles, 360, 160, sparkCol, latest.playerCritical ? 30 : 18, 175);
      anim.shockwaves.push({
        x: 360,
        y: 160,
        radius: 10,
        maxRadius: latest.playerCritical || kind === 'power' ? 62 : 38,
        life: 0.38,
        maxLife: 0.38,
        color: sparkCol,
      });
      anim.callouts.push({
        x: 430,
        y: 88,
        vy: -28,
        text: latest.playerCritical
          ? `CRIT -${latest.damageDealt}!`
          : latest.countered
            ? `PARRY -${latest.damageDealt}`
            : `-${latest.damageDealt}`,
        color: latest.playerCritical ? '#FDE047' : latest.countered ? '#86EFAC' : '#BAE6FD',
        life: 1.0,
        maxLife: 1.0,
        scale: latest.playerCritical ? 1.32 : 1.08,
      });

      // Advance Combo Momentum Meter
      const momDelta =
        (timing?.bonusMomentum ?? 14) +
        (latest.countered ? 12 : 0) +
        (latest.playerCritical ? 8 : 0);
      setMomentum((prev) => advanceMomentum(prev, momDelta, latest.damageDealt > 0));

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

      if (latest.playerCritical || latest.enemyCritical || timing?.grade === 'perfect') {
        triggerShake(latest.enemyCritical ? 'heavy' : 'crit');
      }

      playEraCombatSfx(
        timing?.grade === 'perfect'
          ? 'timing_perfect'
          : kind === 'power'
            ? 'force_surge'
            : latest.playerCritical
              ? 'crit_finisher'
              : 'saber_clash',
        state.eraId
      );
    }

    // Trigger Phase 2 Saber Lock mid-duel when rival drops below 60% HP once
    if (
      next.outcome === 'ongoing' &&
      next.enemyHp <= next.enemyMaxHp * 0.6 &&
      saberLockRef.current.triggeredAtRound < 0
    ) {
      saberLockRef.current.triggeredAtRound = next.round;
      setSaberLockProgress(48);
      setSaberLockActive(true);
      playEraCombatSfx('saber_lock', state.eraId);
      anim.callouts.push({
        x: 340,
        y: 64,
        vy: -14,
        text: 'SABER LOCK!',
        color: '#FDE047',
        life: 1.15,
        maxLife: 1.15,
        scale: 1.3,
      });
    }

    if (next.outcome !== 'ongoing') {
      setSaberLockActive(false);
      commitFinalSession(next);
    } else {
      checkBossPhaseTwists(next);
    }
  };

  const handleQuickDuel = () => {
    const cur = sessionRef.current;
    if (!cur || cur.outcome !== 'ongoing') return;
    setSaberLockActive(false);
    const resolved = autoResolveForceDuel(cur);
    setSession(resolved);
    commitFinalSession(resolved);
  };

  // 60fps Animated Duel Arena Canvas
  useEffect(() => {
    if (!open || !session) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = prefersReducedMotion();
    const stars = createStarfield(canvas.width, canvas.height, 40);
    let time = 0;
    let lastNow = performance.now();
    let rafId = 0;

    const loop = (now: number) => {
      const rawDt = reduced ? 0.016 : Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      let dt = rawDt;
      if (hitstopRef.current > 0) {
        hitstopRef.current = Math.max(0, hitstopRef.current - rawDt);
        dt = rawDt * 0.16;
      }
      time += dt;

      const cur = sessionRef.current;
      if (!cur) return;
      const W = canvas.width;
      const H = canvas.height;
      const anim = animRef.current;

      if (anim.clashTimer > 0) {
        anim.clashTimer = Math.max(0, anim.clashTimer - dt);
      }

      // Passive enemy pushback during Saber Lock
      if (saberLockRef.current.active && cur.outcome === 'ongoing') {
        const nextLock = Math.max(0, saberLockRef.current.progress - 11 * dt);
        saberLockRef.current.progress = nextLock;
        setSaberLockProgress(Math.round(nextLock));
        if (nextLock <= 6) {
          setSaberLockActive(false);
          const fallbackForm = EXPANSION_CATALOG.lightsaberForms[0];
          handleAction('form', fallbackForm.id);
        }
      }

      drawTempleDuelBackdrop(ctx, W, H, stars, time, cur.opponentAlignment === 'dark');

      const clashShift = saberLockRef.current.active ? 54 : anim.clashTimer > 0 ? 48 : 0;
      const playerX = 128 + clashShift;
      const enemyX = W - 128 - clashShift;
      const duelistY = H - 72;

      const enemyAnim = mapEnemyStanceToAnim(cur.enemyStance);
      const rivalBladeHex = cur.opponentAlignment === 'dark' ? '#EF4444' : '#38BDF8';

      // Rival Attack Telegraph Vector Arc
      if (cur.outcome === 'ongoing' && !saberLockRef.current.active) {
        ctx.save();
        ctx.strokeStyle = 'rgba(240, 113, 113, 0.55)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        if (cur.enemyStance === 'overhead') {
          ctx.moveTo(enemyX - 24, duelistY - 56);
          ctx.quadraticCurveTo(W / 2, 24, playerX + 24, duelistY - 10);
        } else if (cur.enemyStance === 'flurry' || cur.enemyStance === 'heavy_blow') {
          ctx.moveTo(enemyX - 24, duelistY + 12);
          ctx.lineTo(playerX + 26, duelistY + 12);
        } else {
          ctx.moveTo(enemyX - 30, duelistY - 26);
          ctx.lineTo(playerX + 26, duelistY - 26);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      drawDuelistSprite(
        ctx,
        playerX,
        duelistY,
        1,
        cur.bladeHex || '#38BDF8',
        anim.clashTimer > 0 || saberLockRef.current.active ? anim.playerStance : 'guard',
        '#142C44',
        '#38BDF8',
        time
      );

      drawDuelistSprite(
        ctx,
        enemyX,
        duelistY,
        -1,
        rivalBladeHex,
        enemyAnim,
        cur.opponentAlignment === 'dark' ? '#2D1118' : '#1E293B',
        rivalBladeHex,
        time
      );

      // Center Saber Lock Energy Orb
      if (saberLockRef.current.active) {
        const lockX = playerX + 54 + ((saberLockRef.current.progress - 50) / 50) * 34;
        const lockY = duelistY - 18;
        const orbGrad = ctx.createRadialGradient(lockX, lockY, 2, lockX, lockY, 28);
        orbGrad.addColorStop(0, '#FFFFFF');
        orbGrad.addColorStop(0.45, '#FDE047');
        orbGrad.addColorStop(1, 'rgba(224, 164, 62, 0)');
        ctx.fillStyle = orbGrad;
        ctx.beginPath();
        ctx.arc(lockX, lockY, 28, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FEF08A';
        ctx.fillText(`PUSH RIGHT! ${Math.round(saberLockRef.current.progress)}%`, W / 2, 34);
      }

      // Live Finger Swipe Blade Trail
      const trail = dragRef.current.trail;
      if (dragRef.current.active && trail.length >= 2) {
        for (let i = 1; i < trail.length; i++) {
          drawGlowBolt(
            ctx,
            trail[i - 1].x,
            trail[i - 1].y,
            trail[i].x,
            trail[i].y,
            cur.bladeHex || '#38BDF8',
            4.5
          );
        }
      }

      // Interactive Arena Props drawn directly on Duel Canvas
      for (const hz of hazardsRef.current) {
        drawArenaPropNode(
          ctx,
          hz.stageX * W,
          hz.stageY * H,
          hz.name.split(' ')[0].toUpperCase(),
          hz.accentHex,
          hz.used,
          time
        );
      }

      drawSlashArcs(ctx, dt, anim.slashArcs);
      updateAndDrawCombatVfx(ctx, dt, anim.particles, anim.shockwaves, anim.callouts);
      drawHoloScanlinesAndBrackets(
        ctx,
        W,
        H,
        saberLockRef.current.active ? 'rgba(224, 164, 62, 0.55)' : 'rgba(56, 189, 248, 0.35)'
      );
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, session?.id]);

  const toCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * e.currentTarget.width) / Math.max(1, rect.width),
      y: ((e.clientY - rect.top) * e.currentTarget.height) / Math.max(1, rect.height),
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cur = sessionRef.current;
    if (!cur || cur.outcome !== 'ongoing') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toCanvasPoint(e);
    dragRef.current = {
      active: true,
      startX: pt.x,
      startY: pt.y,
      currX: pt.x,
      currY: pt.y,
      trail: [pt],
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const pt = toCanvasPoint(e);
    const prevX = dragRef.current.currX;
    dragRef.current.currX = pt.x;
    dragRef.current.currY = pt.y;
    dragRef.current.trail = [...dragRef.current.trail.slice(-10), pt];

    // During Saber Lock, swiping right rapidly pushes the beam orb!
    if (saberLockRef.current.active && pt.x - prevX > 4) {
      const nextLock = Math.min(100, saberLockRef.current.progress + (pt.x - prevX) * 0.48);
      saberLockRef.current.progress = nextLock;
      setSaberLockProgress(Math.round(nextLock));
      spawnBurstParticles(animRef.current.particles, 260, 128, '#FDE047', 4, 90);
      if (nextLock >= 100) {
        setSaberLockActive(false);
        playDatapadTone('victory');
        const cur = sessionRef.current;
        if (cur) {
          const counterForm =
            EXPANSION_CATALOG.lightsaberForms.find((f) => f.countersStance === cur.enemyStance) ??
            EXPANSION_CATALOG.lightsaberForms[6];
          handleAction('form', counterForm.id);
        }
      }
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const pt = toCanvasPoint(e);
    const dx = pt.x - dragRef.current.startX;
    const dy = pt.y - dragRef.current.startY;
    dragRef.current.active = false;
    dragRef.current.trail = [];
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const cur = sessionRef.current;
    if (!cur || cur.outcome !== 'ongoing') return;

    if (saberLockRef.current.active) {
      const boost = dx > 12 ? 22 : 12;
      const nextLock = Math.min(100, saberLockRef.current.progress + boost);
      saberLockRef.current.progress = nextLock;
      setSaberLockProgress(Math.round(nextLock));
      playDatapadTone('duel');
      if (nextLock >= 100) {
        setSaberLockActive(false);
        const counterForm =
          EXPANSION_CATALOG.lightsaberForms.find((f) => f.countersStance === cur.enemyStance) ??
          EXPANSION_CATALOG.lightsaberForms[6];
        handleAction('form', counterForm.id);
      }
      return;
    }

    // Check if the player tapped directly on an unused Arena Prop on the Canvas
    if (Math.hypot(dx, dy) < 22 && canvasRef.current) {
      const nx = pt.x / canvasRef.current.width;
      const ny = pt.y / canvasRef.current.height;
      const tappedProp = hazardsRef.current.find(
        (h) => !h.used && Math.hypot(nx - h.stageX, ny - h.stageY) <= 0.11
      );
      if (tappedProp) {
        handleTriggerHazard(tappedProp);
        return;
      }
    }

    const picked = classifyExpansionDuelSwipe(dx, dy, cur.enemyStance, cur.forcePool);
    handleAction(picked.kind, picked.id);
  };

  if (!open) return null;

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
      data-cinema-theme="force_vision"
      className="fixed inset-0 z-50 flex flex-col bg-[#05080F] text-white h-[100dvh] w-full overflow-hidden"
    >
      <CombatClashCutIn banner={cutIn} onDismiss={() => setCutIn(null)} />
      {finisherFlash && (
        <div className="combat-finisher-flash pointer-events-none fixed inset-0 z-[90] bg-amber-300/45" />
      )}
      <div
        className={`cinema-enter-force w-full max-w-6xl mx-auto h-full flex flex-col bg-[#080D16] sm:border-x sm:border-[#1E2B3D] overflow-hidden transition-transform duration-150 ${containerShakeClass}`}
      >
        {breadcrumbBar}
        {/* Header */}
        <header className="cinema-header-kyber shrink-0 border-b border-[#1C2736] bg-[#0C1320] px-3.5 py-2.5 sm:px-5 flex items-center justify-between gap-2.5 overflow-hidden">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              {lore.eraLabel} · {lore.duelArena} · Won {exp.duelStats.duelsWon}/{exp.duelStats.duelsFought} · Mastered{' '}
              {exp.duelStats.masteredFormIds.length}/7
            </div>
            <h2 className="text-sm sm:text-base font-semibold text-white truncate">
              {lore.duelWeaponTerm} &amp; Force Duel Arena
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {session && session.outcome === 'ongoing' && (
              <button
                type="button"
                data-testid="duel-quick-play-btn"
                onClick={handleQuickDuel}
                className="min-h-[36px] px-3 rounded-lg border border-[#38BDF8]/50 bg-[#102233] text-[#7DD3FC] text-[11px] font-semibold hover:bg-[#173047] inline-flex items-center gap-1.5"
              >
                <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Quick Duel</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSession(null);
                onClose();
              }}
              aria-label="Close Force Duel Arena"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y px-3.5 py-3.5 sm:px-5 space-y-3.5">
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
                  Swipe your lightsaber directly across the arena Canvas to parry incoming strikes, win mid-fight Saber Locks, and unleash Force Powers—or tap any Form directly.
                </p>
              </div>

              <div
                data-testid="force-duel-training-synergy"
                className="rounded-xl border border-[#24374F] bg-[#0B131F] p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-white">
                    Order, Trials &amp; Holocron Edge
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                    {trainingBonuses.summaryLabels.length > 0
                      ? [
                          trainingBonuses.hpBonus > 0 ? `+${trainingBonuses.hpBonus} HP` : null,
                          trainingBonuses.forcePoolBonus > 0
                            ? `+${trainingBonuses.forcePoolBonus} Force`
                            : null,
                          trainingBonuses.attackBonus > 0 ? `+${trainingBonuses.attackBonus} Atk` : null,
                          trainingBonuses.mitigationBonusPct > 0
                            ? `+${trainingBonuses.mitigationBonusPct}% Guard`
                            : null,
                          trainingBonuses.critBonusPct > 0
                            ? `+${trainingBonuses.critBonusPct}% Crit`
                            : null,
                          trainingBonuses.forceCostDiscount > 0
                            ? `-${trainingBonuses.forceCostDiscount} Power Cost`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      : 'No Force Order or Holocron perks active yet'}
                  </span>
                </div>
                <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                  {trainingBonuses.summaryLabels.length > 0
                    ? trainingBonuses.summaryLabels.join(' · ')
                    : 'Complete Jedi Trials, earn a Jedi/Sith title, choose a Force Specialization, master Forms, or attune a Holocron to gain passive duel edges.'}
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
            <div data-testid="force-duel-arena" className="space-y-3">
              {/* Dual Combatant Telemetry Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div
                  className={`relative rounded-xl border border-[#243449] bg-[#101824] p-3 space-y-1.5 transition-colors duration-200 ${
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
                  <div className="h-2 w-full rounded-full bg-[#1B2534] overflow-hidden">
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
                  {(session.trainingSummary?.length || trainingBonuses.summaryLabels.length > 0) && (
                    <div
                      data-testid="force-duel-active-training"
                      className="font-mono-tabular text-[10px] text-[#7DD3FC] truncate"
                    >
                      Order Edge:{' '}
                      {(session.trainingSummary?.length
                        ? session.trainingSummary
                        : trainingBonuses.summaryLabels
                      ).join(' · ')}
                    </div>
                  )}
                </div>

                <div
                  className={`relative rounded-xl border border-[#243449] bg-[#101824] p-3 space-y-1.5 transition-colors duration-200 ${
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
                  <div className="h-2 w-full rounded-full bg-[#1B2534] overflow-hidden">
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

              {/* Animated 60fps Star Wars Duel Canvas */}
              <div className="rounded-xl border border-[#28394E] bg-[#090F18] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono-tabular text-[11px] text-[#E0A43E] font-semibold">
                    PHASE {duelPhaseMeta.phase}/3 · {duelPhaseMeta.label}
                  </span>
                  {session.outcome === 'ongoing' && (
                    <span className="inline-flex items-center gap-1.5 text-[#FBBF24] text-[11px] font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{session.enemyStanceLabel}</span>
                    </span>
                  )}
                </div>

                <canvas
                  ref={canvasRef}
                  width={680}
                  height={300}
                  data-testid="force-duel-canvas"
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerCancel={() => {
                    dragRef.current.active = false;
                    dragRef.current.trail = [];
                  }}
                  className="w-full rounded-xl border border-[#253549] bg-[#060B12] cursor-crosshair block touch-none"
                />

                {saberLockActive && (
                  <div className="space-y-1">
                    <div className="h-2.5 w-full rounded-full bg-[#1B2534] overflow-hidden border border-[#E0A43E]/40">
                      <div
                        className="h-full bg-gradient-to-r from-[#38BDF8] to-[#FDE047] transition-all duration-75"
                        style={{ width: `${saberLockProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-[#CBD5E1]">
                  {session.outcome === 'ongoing'
                    ? `${duelPhaseMeta.hint} (${session.enemyStanceWarning})`
                    : 'Duel concluded.'}
                </p>
              </div>

              {session.outcome === 'ongoing' ? (
                <>
                  <TacticalStanceHud
                    tell={mapForceDuelStanceToTriangle(session.enemyStance)}
                    momentum={momentum.meter}
                  />
                  {/* Timing Bar, Combo Momentum / Overdrive & Interactive Arena Props */}
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <CombatTimingBar
                        enabled={timingEnabled}
                        onToggle={(next) => {
                          setTimingEnabled(next);
                          setCombatTimingBarEnabled(next);
                        }}
                        cursorRef={timingCursorRef}
                        lastResult={lastTiming}
                        paused={saberLockActive}
                        label="Blade Timing"
                      />
                      <CombatMomentumBar
                        momentum={momentum}
                        onTriggerOverdrive={handleTriggerOverdrive}
                        overdriveLabel="Kyber Overdrive Finisher"
                        disabled={saberLockActive}
                      />
                    </div>
                    <CombatArenaHazardStrip
                      hazards={hazards}
                      onTrigger={handleTriggerHazard}
                      disabled={saberLockActive}
                    />
                  </div>

                  {/* Compact Forms I-VII Grid (Accessible Fallback) */}
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                      <span>Lightsaber Forms (I–VII)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {EXPANSION_CATALOG.lightsaberForms.map((form) => {
                        const costDiscount = Math.max(
                          0,
                          session.forceCostDiscount ?? trainingBonuses.forceCostDiscount
                        );
                        const effectiveForceDelta =
                          form.forceDelta < 0
                            ? Math.min(0, form.forceDelta + costDiscount)
                            : form.forceDelta;
                        const affordable =
                          effectiveForceDelta >= 0 ||
                          session.forcePool >= Math.abs(effectiveForceDelta);
                        const isCounter = form.countersStance === session.enemyStance;
                        return (
                          <button
                            key={form.id}
                            type="button"
                            data-testid={`duel-form-${form.id}`}
                            disabled={!affordable}
                            onClick={() => handleAction('form', form.id)}
                            className={`min-h-[48px] p-2.5 rounded-xl border text-left transition-all active:scale-[0.99] ${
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
                                {effectiveForceDelta >= 0
                                  ? `+${effectiveForceDelta} Force`
                                  : `${effectiveForceDelta} Force`}
                              </span>
                            </div>
                            <div className="font-mono-tabular text-[10px] text-[#94A3B8] mt-0.5">
                              Dmg ~{form.baseDamage + session.playerBonusAttack} · Mit{' '}
                              {Math.min(
                                82,
                                form.defenseMitigation +
                                  (session.mitigationBonusPct ?? trainingBonuses.mitigationBonusPct)
                              )}
                              %{isCounter ? ' · COUNTER ADVANTAGE' : ''}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Active Force Powers */}
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#C4B5FD]" aria-hidden="true" />
                      <span>Active Force Powers</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {EXPANSION_CATALOG.duelForcePowers.map((power) => {
                        const costDiscount = Math.max(
                          0,
                          session.forceCostDiscount ?? trainingBonuses.forceCostDiscount
                        );
                        const effectiveCost = Math.max(4, power.cost - costDiscount);
                        const affordable = session.forcePool >= effectiveCost;
                        return (
                          <button
                            key={power.id}
                            type="button"
                            data-testid={`duel-power-${power.id}`}
                            disabled={!affordable}
                            onClick={() => handleAction('power', power.id)}
                            className={`min-h-[50px] p-2 rounded-xl border text-left transition-colors ${
                              affordable
                                ? 'border-[#4C3A72] bg-[#161228] hover:border-[#A855F7]'
                                : 'border-[#1B2534] bg-[#0D131D] opacity-45 cursor-not-allowed'
                            }`}
                          >
                            <div className="text-xs font-semibold text-white">{power.name}</div>
                            <div className="font-mono-tabular text-[10px] text-[#C4B5FD] mt-0.5">
                              -{effectiveCost} Force
                              {effectiveCost < power.cost ? ` (base -${power.cost})` : ''} ·{' '}
                              {power.damage} Dmg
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
                  {lootDrops.length > 0 && <CombatLootCard drops={lootDrops} />}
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
                <div className="rounded-xl border border-[#1B2635] bg-[#0E1520] p-2.5 space-y-1 max-h-24 overflow-y-auto overscroll-y-contain touch-pan-y">
                  {session.log.slice(0, 4).map((entry, idx) => (
                    <div
                      key={`duel-log-${entry.round}-${entry.actionName}-${idx}`}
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
