import { RunMeter } from './RunMeter';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Eye,
  FastForward,
  Flame,
  HeartPulse,
  RefreshCw,
  ShieldAlert,
  SkipForward,
  Users,
  Zap,
} from 'lucide-react';
import {
  getGroundCombatMapById,
  rerollGroundCombatMap,
} from '../../engine/combatMaps';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../engine/eraLoreProfile';
import { playDatapadTone, playEraCombatSfx } from '../../engine/sound';
import {
  advanceMomentum,
  consumeOverdriveMomentum,
  createInitialMomentumState,
  evaluateTimingStrike,
  generateArenaHazards,
  getCombatPhaseTwist,
  isCombatTimingBarEnabled,
  setCombatTimingBarEnabled,
  type CombatArenaHazard,
  type CombatMomentumState,
  type TimingStrikeResult,
} from '../../engine/combatOverhaul';
import {
  CombatArenaHazardStrip,
  CombatClashCutIn,
  CombatMomentumBar,
  CombatTimingBar,
  phaseTwistToCutIn,
  type ClashCutInBanner,
} from '../CombatOverhaulUI';
import {
  autoResolveXcomSquad,
  callGroundAssaultAirStrike,
  computeShotTelemetry,
  createXcomSquadState,
  endAlliedTurnAndRunEnemyPhase,
  fireSquadWeapon,
  getBestAdjacentCover,
  getGroundForceSummary,
  getReachableTiles,
  GRID_H,
  GRID_W,
  moveSquadUnit,
  scoreXcomSquadOutcome,
  selectNextReadyAlliedUnit,
  setSquadOverwatch,
  suppressTargetUnit,
  throwThermalDetonator,
  useBactaMedkit,
  type SquadUnit,
  type TacticalActionEvent,
  type VeteranDeploymentSpec,
  type XcomSquadState,
} from '../../engine/xcomSquadEngine';
import { drawGlowBolt, drawHoloScanlinesAndBrackets, prefersReducedMotion } from './shared';
import {
  drawGroundTerrainHazardTile,
  drawOrbitalBeamStrike,
  drawXcomCoverObstacle,
  drawXcomSquadSoldier,
  spawnBurstParticles,
  updateAndDrawCombatVfx,
  type CombatParticle,
  type CombatShockwave,
  type FloatingCanvasCallout,
  type XcomSoldierAnimState,
} from './combatCanvasShared';

export interface XcomSquadArenaProps {
  lore?: ResolvedEraCombatLore;
  mode?: 'skirmish' | 'bounty' | 'ground_assault';
  difficulty?: 'standard' | 'veteran' | 'elite';
  rankTier?: number;
  quarryName?: string;
  rivalName?: string;
  enemyForceName?: string;
  includeRival?: boolean;
  playerCombatStat?: number;
  attackBonus?: number;
  defenseBonus?: number;
  orbitalStrikesBonus?: number;
  extraGrenades?: number;
  extraMedkits?: number;
  veteranRoster?: VeteranDeploymentSpec[];
  swornAllyHero?: { name: string; title: string } | null;
  mapId?: string;
  planetName?: string | null;
  locationName?: string | null;
  scenarioTitle?: string | null;
  allowTurn1MapReroll?: boolean;
  canvasTestId?: string;
  hideInternalQuickPlay?: boolean;
  externalQuickPlaySignal?: number;
  onStateChange?: (state: XcomSquadState) => void;
  onFinish: (result: {
    won: boolean;
    score: number;
    summary: string;
    state: XcomSquadState;
  }) => void;
}

interface TracerBolt {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

const CANVAS_W = 640;
const CANVAS_H = 420;
const MARGIN_X = 32;
const MARGIN_Y = 24;
const TILE_W = (CANVAS_W - MARGIN_X * 2) / GRID_W;
const TILE_H = (CANVAS_H - MARGIN_Y * 2) / GRID_H;

function tileCenter(gx: number, gy: number) {
  return {
    x: MARGIN_X + (gx + 0.5) * TILE_W,
    y: MARGIN_Y + (gy + 0.5) * TILE_H,
  };
}

export const XcomSquadArena: React.FC<XcomSquadArenaProps> = ({
  lore: providedLore,
  mode = 'skirmish',
  difficulty = 'standard',
  rankTier,
  quarryName,
  rivalName,
  enemyForceName,
  includeRival,
  playerCombatStat = 65,
  attackBonus = 0,
  defenseBonus = 0,
  orbitalStrikesBonus = 0,
  extraGrenades = 0,
  extraMedkits = 0,
  veteranRoster,
  swornAllyHero = null,
  mapId,
  planetName,
  locationName,
  scenarioTitle,
  allowTurn1MapReroll = false,
  canvasTestId = 'xcom-squad-canvas',
  hideInternalQuickPlay = false,
  externalQuickPlaySignal = 0,
  onStateChange,
  onFinish,
}) => {
  const lore = useMemo(() => providedLore ?? getEraCombatLore(), [providedLore]);

  const buildFreshState = (overrideMapId?: string) =>
    createXcomSquadState(lore, {
      mode,
      difficulty,
      rankTier,
      quarryName,
      rivalName,
      enemyForceName,
      includeRival,
      playerCombatStat,
      attackBonus,
      defenseBonus,
      orbitalStrikesBonus,
      extraGrenades,
      extraMedkits,
      veteranRoster,
      swornAllyHero,
      mapId: overrideMapId ?? mapId,
      planetName,
      locationName,
      scenarioTitle,
    });

  const [state, setState] = useState<XcomSquadState>(() => buildFreshState());
  const [actionMode, setActionMode] = useState<'default' | 'grenade' | 'suppress' | 'air_strike'>('default');
  const [hoverTile, setHoverTile] = useState<{ x: number; y: number } | null>(null);
  const [timingEnabled, setTimingEnabled] = useState<boolean>(() => isCombatTimingBarEnabled());
  const [lastTiming, setLastTiming] = useState<TimingStrikeResult | null>(null);
  const [momentum, setMomentum] = useState<CombatMomentumState>(() => createInitialMomentumState());
  const [hazards, setHazards] = useState<CombatArenaHazard[]>(() =>
    generateArenaHazards(mode === 'bounty' ? 'bounty_hunt' : 'ground_squad', lore.eraLabel, Date.now())
  );
  const [cutIn, setCutIn] = useState<ClashCutInBanner | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const actionModeRef = useRef(actionMode);
  actionModeRef.current = actionMode;
  const hoverTileRef = useRef(hoverTile);
  hoverTileRef.current = hoverTile;
  const timingCursorRef = useRef<number>(50);
  const timingEnabledRef = useRef<boolean>(timingEnabled);
  timingEnabledRef.current = timingEnabled;
  const momentumRef = useRef<CombatMomentumState>(momentum);
  momentumRef.current = momentum;
  const twistFiredRef = useRef(false);
  const shakeRef = useRef(0);
  const finishedReportedRef = useRef(false);
  const lastExternalQuickSignalRef = useRef(externalQuickPlaySignal);

  const vfxRef = useRef<{
    tracers: TracerBolt[];
    particles: CombatParticle[];
    shockwaves: CombatShockwave[];
    callouts: FloatingCanvasCallout[];
    orbitalBeam: { x: number; y: number; timer: number };
    unitAnims: Record<
      string,
      {
        renderX: number;
        renderY: number;
        recoilTimer: number;
        hitFlashTimer: number;
        aimAngle?: number;
      }
    >;
  }>({
    tracers: [],
    particles: [],
    shockwaves: [],
    callouts: [],
    orbitalBeam: { x: 0, y: 0, timer: 0 },
    unitAnims: {},
  });

  const selectedUnit = useMemo<SquadUnit | null>(
    () => state.units.find((u) => u.id === state.selectedUnitId && u.alive) ?? null,
    [state.units, state.selectedUnitId]
  );

  const reachableTiles = useMemo(
    () => (selectedUnit && selectedUnit.side === 'allied' ? getReachableTiles(state, selectedUnit) : []),
    [state, selectedUnit]
  );

  const reachableRef = useRef(reachableTiles);
  reachableRef.current = reachableTiles;

  const pushEventsVfx = (prevCount: number, nextState: XcomSquadState) => {
    const newEvents: TacticalActionEvent[] = nextState.recentEvents.slice(
      Math.max(0, nextState.recentEvents.length - Math.max(1, nextState.recentEvents.length - prevCount))
    );
    const vfx = vfxRef.current;

    for (const ev of newEvents) {
      const p1 = tileCenter(ev.fromX, ev.fromY);
      const p2 = tileCenter(ev.toX, ev.toY);
      const actor = nextState.units.find((u) => u.id === ev.actorId);
      const boltCol =
        actor?.side === 'enemy' ? lore.enemy.boltColor : lore.allied.boltColor;

      const ensureAnim = (uid: string, gx: number, gy: number) => {
        if (!vfx.unitAnims[uid]) {
          const pos = tileCenter(gx, gy);
          vfx.unitAnims[uid] = {
            renderX: pos.x,
            renderY: pos.y,
            recoilTimer: 0,
            hitFlashTimer: 0,
          };
        }
        return vfx.unitAnims[uid];
      };

      if (ev.kind === 'move') {
        const anim = ensureAnim(ev.actorId, ev.fromX, ev.fromY);
        anim.renderX = p1.x;
        anim.renderY = p1.y;
        anim.aimAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        spawnBurstParticles(vfx.particles, p1.x, p1.y + 10, '#94A3B8', 7, 48);
      } else if (ev.kind === 'fire' || ev.kind === 'overwatch_fire' || ev.kind === 'suppress') {
        const actorAnim = ensureAnim(ev.actorId, ev.fromX, ev.fromY);
        actorAnim.recoilTimer = 0.28;
        actorAnim.aimAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x);

        vfx.tracers.push({
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          color: ev.kind === 'suppress' ? '#FBBF24' : boltCol,
          life: 0.34,
          maxLife: 0.34,
        });
        if (ev.hit) {
          const targetUnit = nextState.units.find((u) => u.x === ev.toX && u.y === ev.toY && u.id !== ev.actorId);
          if (targetUnit) {
            const tgtAnim = ensureAnim(targetUnit.id, targetUnit.x, targetUnit.y);
            tgtAnim.hitFlashTimer = 0.32;
          }
          if (ev.crit) shakeRef.current = Math.max(shakeRef.current, 7);
          spawnBurstParticles(vfx.particles, p2.x, p2.y, ev.crit ? '#FDE047' : boltCol, ev.crit ? 26 : 14, 140);
          vfx.callouts.push({
            x: p2.x,
            y: p2.y - 18,
            vy: -26,
            text: ev.crit ? `CRIT -${ev.damage}!` : `-${ev.damage}`,
            color: ev.crit ? '#FDE047' : '#FCA5A5',
            life: 1.0,
            maxLife: 1.0,
            scale: ev.crit ? 1.3 : 1.05,
          });
        } else if (ev.kind !== 'suppress') {
          vfx.callouts.push({
            x: p2.x,
            y: p2.y - 16,
            vy: -20,
            text: 'MISS',
            color: '#94A3B8',
            life: 0.8,
            maxLife: 0.8,
          });
        } else {
          vfx.callouts.push({
            x: p2.x,
            y: p2.y - 18,
            vy: -20,
            text: 'SUPPRESSED!',
            color: '#FBBF24',
            life: 0.9,
            maxLife: 0.9,
          });
        }
      } else if (ev.kind === 'grenade') {
        shakeRef.current = Math.max(shakeRef.current, 8.5);
        spawnBurstParticles(vfx.particles, p2.x, p2.y, '#FB923C', 34, 190);
        for (const u of nextState.units) {
          if (Math.abs(u.x - ev.toX) <= 1 && Math.abs(u.y - ev.toY) <= 1) {
            ensureAnim(u.id, u.x, u.y).hitFlashTimer = 0.34;
          }
        }
        vfx.shockwaves.push({
          x: p2.x,
          y: p2.y,
          radius: 10,
          maxRadius: TILE_W * 1.45,
          life: 0.45,
          maxLife: 0.45,
          color: '#FB923C',
        });
        vfx.callouts.push({
          x: p2.x,
          y: p2.y - 20,
          vy: -24,
          text: 'THERMAL -4 AoE!',
          color: '#FDE047',
          life: 1.1,
          maxLife: 1.1,
          scale: 1.25,
        });
      } else if (ev.kind === 'air_strike') {
        shakeRef.current = Math.max(shakeRef.current, 10.5);
        vfx.orbitalBeam = { x: p2.x, y: p2.y, timer: 1.0 };
        spawnBurstParticles(vfx.particles, p2.x, p2.y, '#38BDF8', 40, 220);
        for (const u of nextState.units) {
          if (Math.abs(u.x - ev.toX) <= 1 && Math.abs(u.y - ev.toY) <= 1) {
            ensureAnim(u.id, u.x, u.y).hitFlashTimer = 0.38;
          }
        }
        vfx.shockwaves.push({
          x: p2.x,
          y: p2.y,
          radius: 12,
          maxRadius: TILE_W * 1.75,
          life: 0.55,
          maxLife: 0.55,
          color: '#38BDF8',
        });
        vfx.callouts.push({
          x: p2.x,
          y: p2.y - 24,
          vy: -26,
          text: 'ORBITAL STRIKE -6 AoE!',
          color: '#7DD3FC',
          life: 1.2,
          maxLife: 1.2,
          scale: 1.3,
        });
      } else if (ev.kind === 'medkit') {
        spawnBurstParticles(vfx.particles, p1.x, p1.y, '#4EBA87', 16, 85);
        vfx.callouts.push({
          x: p1.x,
          y: p1.y - 20,
          vy: -20,
          text: `+${ev.damage ?? nextState.bactaHealAmount ?? 4} BACTA`,
          color: '#86EFAC',
          life: 0.9,
          maxLife: 0.9,
        });
      } else if (ev.kind === 'hazard') {
        ensureAnim(ev.actorId, ev.fromX, ev.fromY).hitFlashTimer = 0.32;
        spawnBurstParticles(vfx.particles, p1.x, p1.y, '#F97316', 18, 95);
        vfx.callouts.push({
          x: p1.x,
          y: p1.y - 20,
          vy: -22,
          text: `HAZARD -${ev.damage ?? 2}`,
          color: '#FB923C',
          life: 1.0,
          maxLife: 1.0,
        });
      }
    }
  };

  const applyAndCheckFinish = (
    updater: (cur: XcomSquadState) => XcomSquadState,
    sound: 'laser' | 'nav' | 'victory' | 'alert' = 'laser',
    isOffensiveShot = false
  ) => {
    const prev = stateRef.current;
    const prevLen = prev.recentEvents.length;
    const timing =
      isOffensiveShot && timingEnabledRef.current
        ? evaluateTimingStrike(timingCursorRef.current)
        : null;
    if (timing) setLastTiming(timing);

    let next = updater(prev);
    if (next === prev) return;

    // Apply Precision Shot Timing bonus damage onto the last enemy hit!
    if (timing && timing.grade !== 'standard') {
      const bonusDmg = timing.grade === 'perfect' ? 2 : 1;
      const latestEv = next.recentEvents[next.recentEvents.length - 1];
      if (latestEv && latestEv.kind === 'fire' && latestEv.hit) {
        const updatedUnits = next.units.map((u) => {
          if (u.side === 'enemy' && u.alive && u.x === latestEv.toX && u.y === latestEv.toY) {
            const hpLeft = Math.max(0, u.hp - bonusDmg);
            return { ...u, hp: hpLeft, alive: hpLeft > 0 };
          }
          return u;
        });
        const anyEnemyLeft = updatedUnits.some((u) => u.side === 'enemy' && u.alive);
        const patchedEvs = [...next.recentEvents];
        patchedEvs[patchedEvs.length - 1] = {
          ...latestEv,
          damage: (latestEv.damage ?? 0) + bonusDmg,
          crit: latestEv.crit || timing.guaranteedCrit,
        };
        next = {
          ...next,
          units: updatedUnits,
          recentEvents: patchedEvs,
          totalDamageDealt: next.totalDamageDealt + bonusDmg,
          critsLanded: next.critsLanded + (timing.guaranteedCrit && !latestEv.crit ? 1 : 0),
          finished: !anyEnemyLeft ? true : next.finished,
          won: !anyEnemyLeft ? true : next.won,
          lastNote: `${next.lastNote} [${timing.label} +${bonusDmg} DMG]`,
        };
      }
    }

    pushEventsVfx(prevLen, next);

    if (isOffensiveShot) {
      const momDelta = timing?.bonusMomentum ?? 16;
      setMomentum((m) => advanceMomentum(m, momDelta, true));
    }

    // Trigger Turn 2 Tactical Twist once
    if (!next.finished && next.turnNumber >= 2 && !twistFiredRef.current) {
      twistFiredRef.current = true;
      const twist = getCombatPhaseTwist(
        mode === 'bounty' ? 'bounty_hunt' : 'ground_squad',
        2,
        enemyForceName ?? quarryName ?? 'Hostile Garrison',
        lore.eraLabel
      );
      setCutIn(phaseTwistToCutIn(twist));
      setMomentum((m) => advanceMomentum(m, twist.playerBonusMomentum, true));
    }

    // Auto-select next allied trooper with AP left if current trooper has 0 AP
    if (!next.finished) {
      const curSel = next.units.find((u) => u.id === next.selectedUnitId && u.alive);
      if (!curSel || curSel.ap <= 0) {
        const nextReady = next.units.find((u) => u.side === 'allied' && u.alive && u.ap > 0);
        if (nextReady) {
          next = { ...next, selectedUnitId: nextReady.id };
        }
      }
    }

    setState(next);
    onStateChange?.(next);
    setActionMode('default');

    if (next.finished) {
      playEraCombatSfx(next.won ? 'loot_drop' : 'blaster', lore.eraLabel);
    } else if (timing?.grade === 'perfect') {
      playEraCombatSfx('timing_perfect', lore.eraLabel);
    } else if (sound === 'laser') {
      playEraCombatSfx('blaster', lore.eraLabel);
    } else if (sound === 'victory') {
      playEraCombatSfx('hazard_blast', lore.eraLabel);
    } else {
      playDatapadTone(sound);
    }

    if (next.finished && !finishedReportedRef.current) {
      finishedReportedRef.current = true;
      const score = scoreXcomSquadOutcome(next);
      window.setTimeout(() => {
        onFinish({
          won: next.won,
          score,
          summary: next.lastNote,
          state: next,
        });
      }, 360);
    }
  };

  const handleTriggerHazard = (hazard: CombatArenaHazard) => {
    const cur = stateRef.current;
    if (cur.finished || hazard.used) return;
    setHazards((prev) => prev.map((h) => (h.id === hazard.id ? { ...h, used: true } : h)));
    playEraCombatSfx('hazard_blast', lore.eraLabel);
    shakeRef.current = 9;

    const vfx = vfxRef.current;
    const hx = hazard.stageX * CANVAS_W;
    const hy = hazard.stageY * CANVAS_H;
    spawnBurstParticles(vfx.particles, hx, hy, hazard.accentHex, 28, 175);
    vfx.shockwaves.push({
      x: hx,
      y: hy,
      radius: 10,
      maxRadius: 90,
      life: 0.48,
      maxLife: 0.48,
      color: hazard.accentHex,
    });
    vfx.callouts.push({
      x: hx,
      y: Math.max(30, hy - 16),
      vy: -24,
      text: `${hazard.name.toUpperCase()}!`,
      color: hazard.accentHex,
      life: 1.2,
      maxLife: 1.2,
      scale: 1.25,
    });

    setMomentum((m) => advanceMomentum(m, hazard.momentumGain, true));

    let totalDmg = 0;
    let totalHeal = 0;
    const nextUnits = cur.units.map((u) => {
      if (!u.alive) return u;
      if (hazard.enemyDamage > 0 && u.side === 'enemy') {
        const dmg = Math.min(4, Math.max(2, Math.round(hazard.enemyDamage / 4)));
        totalDmg += dmg;
        const hpLeft = Math.max(0, u.hp - dmg);
        const c = tileCenter(u.x, u.y);
        vfx.callouts.push({
          x: c.x,
          y: c.y - 20,
          vy: -24,
          text: `-${dmg} BLAST`,
          color: '#FDE047',
          life: 1.0,
          maxLife: 1.0,
          scale: 1.15,
        });
        return { ...u, hp: hpLeft, alive: hpLeft > 0 };
      }
      if (hazard.playerRestore > 0 && u.side === 'allied') {
        const heal = 4;
        const hpNext = Math.min(u.maxHp, u.hp + heal);
        totalHeal += Math.max(0, hpNext - u.hp);
        return { ...u, hp: hpNext, ap: Math.min(u.maxAp, u.ap + 1) };
      }
      return u;
    });

    const anyEnemyLeft = nextUnits.some((u) => u.side === 'enemy' && u.alive);
    const updated: XcomSquadState = {
      ...cur,
      units: nextUnits,
      totalDamageDealt: cur.totalDamageDealt + totalDmg,
      totalRestored: cur.totalRestored + totalHeal,
      finished: !anyEnemyLeft ? true : cur.finished,
      won: !anyEnemyLeft ? true : cur.won,
      lastNote: `Battlefield Prop triggered: ${hazard.name}!`,
    };
    setState(updated);
    onStateChange?.(updated);

    if (updated.finished && !finishedReportedRef.current) {
      finishedReportedRef.current = true;
      const score = scoreXcomSquadOutcome(updated);
      window.setTimeout(() => {
        onFinish({ won: updated.won, score, summary: updated.lastNote, state: updated });
      }, 360);
    }
  };

  const handleTriggerOverdrive = () => {
    const cur = stateRef.current;
    if (cur.finished || !momentumRef.current.overdriveReady) return;
    const livingAllies = cur.units.filter((u) => u.side === 'allied' && u.alive);
    const livingEnemies = cur.units.filter((u) => u.side === 'enemy' && u.alive);
    if (!livingAllies.length || !livingEnemies.length) return;

    setMomentum((m) => consumeOverdriveMomentum(m));
    playEraCombatSfx('crit_finisher', lore.eraLabel);
    shakeRef.current = 11;

    const target = [...livingEnemies].sort((a, b) => b.hp - a.hp)[0];
    const pTarget = tileCenter(target.x, target.y);
    const vfx = vfxRef.current;

    for (const ally of livingAllies) {
      const pAlly = tileCenter(ally.x, ally.y);
      vfx.tracers.push({
        x1: pAlly.x,
        y1: pAlly.y,
        x2: pTarget.x,
        y2: pTarget.y,
        color: '#FDE047',
        life: 0.45,
        maxLife: 0.45,
      });
    }
    const burstDmg = 5 + livingAllies.length * 2;
    spawnBurstParticles(vfx.particles, pTarget.x, pTarget.y, '#FDE047', 36, 200);
    vfx.shockwaves.push({
      x: pTarget.x,
      y: pTarget.y,
      radius: 10,
      maxRadius: 88,
      life: 0.5,
      maxLife: 0.5,
      color: '#FDE047',
    });
    vfx.callouts.push({
      x: pTarget.x,
      y: pTarget.y - 24,
      vy: -30,
      text: `FOCUS OVERDRIVE -${burstDmg}!`,
      color: '#FDE047',
      life: 1.35,
      maxLife: 1.35,
      scale: 1.35,
    });

    setCutIn({
      id: `squad_overdrive_${Date.now()}`,
      headline: 'SQUAD FOCUS-FIRE OVERDRIVE!',
      speaker: lore.allied.squadUnit,
      narrative: `Every trooper locks onto ${target.name} in a synchronized volley for ${burstDmg} critical damage!`,
      effectTag: '100% Squad Momentum',
      accentHex: '#FDE047',
    });

    const nextUnits = cur.units.map((u) => {
      if (u.id === target.id) {
        const hpLeft = Math.max(0, u.hp - burstDmg);
        return { ...u, hp: hpLeft, alive: hpLeft > 0 };
      }
      return u;
    });
    const anyEnemyLeft = nextUnits.some((u) => u.side === 'enemy' && u.alive);
    const updated: XcomSquadState = {
      ...cur,
      units: nextUnits,
      totalDamageDealt: cur.totalDamageDealt + burstDmg,
      critsLanded: cur.critsLanded + 1,
      finished: !anyEnemyLeft ? true : cur.finished,
      won: !anyEnemyLeft ? true : cur.won,
      lastNote: `SQUAD FOCUS-FIRE OVERDRIVE blasted ${target.name} for ${burstDmg} critical damage!`,
    };
    setState(updated);
    onStateChange?.(updated);

    if (updated.finished && !finishedReportedRef.current) {
      finishedReportedRef.current = true;
      const score = scoreXcomSquadOutcome(updated);
      window.setTimeout(() => {
        onFinish({ won: updated.won, score, summary: updated.lastNote, state: updated });
      }, 360);
    }
  };

  useEffect(() => {
    onStateChange?.(stateRef.current);
  }, [onStateChange]);

  useEffect(() => {
    if (
      externalQuickPlaySignal > 0 &&
      externalQuickPlaySignal !== lastExternalQuickSignalRef.current &&
      !stateRef.current.finished
    ) {
      lastExternalQuickSignalRef.current = externalQuickPlaySignal;
      applyAndCheckFinish((cur) => autoResolveXcomSquad(cur), 'victory');
    }
  }, [externalQuickPlaySignal]);

  const handleEndTurn = () => {
    applyAndCheckFinish((cur) => endAlliedTurnAndRunEnemyPhase(cur), 'nav');
  };

  const handleQuickPlay = () => {
    applyAndCheckFinish((cur) => autoResolveXcomSquad(cur), 'victory');
  };

  const handleOverwatch = () => {
    if (!selectedUnit || selectedUnit.ap <= 0) return;
    applyAndCheckFinish((cur) => setSquadOverwatch(cur, selectedUnit.id), 'nav');
  };

  const handleMedkit = () => {
    if (!selectedUnit || selectedUnit.ap <= 0 || selectedUnit.medkits <= 0) return;
    applyAndCheckFinish((cur) => useBactaMedkit(cur, selectedUnit.id), 'victory');
  };

  // 60fps XCOM 2 Tactical Grid Canvas Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = prefersReducedMotion();
    let time = 0;
    let lastNow = performance.now();
    let rafId = 0;

    const loop = (now: number) => {
      const dt = reduced ? 0.016 : Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      time += dt;

      const cur = stateRef.current;
      const modeNow = actionModeRef.current;
      const hover = hoverTileRef.current;
      const reach = reachableRef.current;
      const vfx = vfxRef.current;

      ctx.save();
      if (shakeRef.current > 0.15) {
        ctx.translate(
          (Math.random() - 0.5) * shakeRef.current * 2,
          (Math.random() - 0.5) * shakeRef.current * 2
        );
        shakeRef.current *= Math.pow(0.03, dt);
      } else {
        shakeRef.current = 0;
      }

      // Data-Driven Ground Map Biome Background
      const activeMap = getGroundCombatMapById(cur.mapId);
      const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
      bg.addColorStop(0, activeMap.palette.bgTop);
      bg.addColorStop(1, activeMap.palette.bgBottom);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Draw 8x6 Grid Cells + Terrain Effects
      for (let gy = 0; gy < GRID_H; gy++) {
        for (let gx = 0; gx < GRID_W; gx++) {
          const rx = MARGIN_X + gx * TILE_W;
          const ry = MARGIN_Y + gy * TILE_H;
          const tile = cur.tiles[gy][gx];

          ctx.fillStyle = (gx + gy) % 2 === 0 ? activeMap.palette.tileEven : activeMap.palette.tileOdd;
          ctx.fillRect(rx, ry, TILE_W, TILE_H);
          ctx.strokeStyle = activeMap.palette.gridLine;
          ctx.lineWidth = 1;
          ctx.strokeRect(rx, ry, TILE_W, TILE_H);

          // Glowing Animated Tactical Terrain Tiles (Vantage, Mist, Hazard)
          if (tile.obstacle === 'none' && tile.terrain !== 'normal') {
            drawGroundTerrainHazardTile(
              ctx,
              rx,
              ry,
              TILE_W,
              TILE_H,
              tile.terrain,
              gx,
              gy,
              time,
              reduced
            );
          }

          // Highlight Blue (1 AP) / Yellow (2 AP) movement tiles
          if (modeNow === 'default') {
            const moveSlot = reach.find((r) => r.x === gx && r.y === gy);
            if (moveSlot) {
              ctx.fillStyle =
                moveSlot.apCost === 1 ? 'rgba(56, 189, 248, 0.18)' : 'rgba(224, 164, 62, 0.16)';
              ctx.strokeStyle =
                moveSlot.apCost === 1 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(224, 164, 62, 0.55)';
              ctx.lineWidth = 1.4;
              ctx.fillRect(rx + 2, ry + 2, TILE_W - 4, TILE_H - 4);
              ctx.strokeRect(rx + 2, ry + 2, TILE_W - 4, TILE_H - 4);

              // Show cover pip preview on reachable tiles adjacent to cover
              const cov = getBestAdjacentCover(cur.tiles, gx, gy);
              if (cov !== 'none') {
                ctx.font = 'bold 9px monospace';
                ctx.textAlign = 'right';
                ctx.fillStyle = cov === 'full' ? '#7DD3FC' : '#FDE68A';
                ctx.fillText(cov === 'full' ? '◼' : '◩', rx + TILE_W - 5, ry + 13);
              }
            }
          }

          // Thermal Detonator or Orbital Air Strike 3x3 blast radius preview
          if (
            (modeNow === 'grenade' || modeNow === 'air_strike') &&
            hover &&
            Math.abs(gx - hover.x) <= 1 &&
            Math.abs(gy - hover.y) <= 1
          ) {
            ctx.fillStyle =
              modeNow === 'air_strike' ? 'rgba(56, 189, 248, 0.28)' : 'rgba(251, 146, 60, 0.28)';
            ctx.strokeStyle = modeNow === 'air_strike' ? '#38BDF8' : '#FB923C';
            ctx.lineWidth = 1.6;
            ctx.fillRect(rx + 1, ry + 1, TILE_W - 2, TILE_H - 2);
            ctx.strokeRect(rx + 1, ry + 1, TILE_W - 2, TILE_H - 2);
          }

          // Destructible Cover Obstacles (styled with active Ground Map biome palette)
          if (tile.obstacle !== 'none') {
            drawXcomCoverObstacle(
              ctx,
              rx,
              ry,
              TILE_W,
              TILE_H,
              tile.obstacle,
              tile.label,
              activeMap.palette.coverFill,
              activeMap.palette.coverStroke
            );
          }
        }
      }

      const activeAlly = cur.units.find((u) => u.id === cur.selectedUnitId && u.alive) ?? null;

      // Draw All Alive Units with Smooth Stride Interpolation, Platoon Clusters & Live Telemetry
      for (const u of cur.units) {
        if (!u.alive) continue;
        const targetPos = tileCenter(u.x, u.y);
        let uAnim = vfx.unitAnims[u.id];
        if (!uAnim) {
          uAnim = {
            renderX: targetPos.x,
            renderY: targetPos.y,
            recoilTimer: 0,
            hitFlashTimer: 0,
          };
          vfx.unitAnims[u.id] = uAnim;
        }

        const dx = targetPos.x - uAnim.renderX;
        const dy = targetPos.y - uAnim.renderY;
        const dist = Math.hypot(dx, dy);
        let isMoving = false;
        if (dist > 1.5 && !reduced) {
          isMoving = true;
          const step = Math.min(dist, 340 * dt);
          uAnim.renderX += (dx / dist) * step;
          uAnim.renderY += (dy / dist) * step;
          uAnim.aimAngle = Math.atan2(dy, dx);
        } else {
          uAnim.renderX = targetPos.x;
          uAnim.renderY = targetPos.y;
        }

        uAnim.recoilTimer = Math.max(0, uAnim.recoilTimer - dt);
        uAnim.hitFlashTimer = Math.max(0, uAnim.hitFlashTimer - dt);

        // Aim selected ally subtly toward hovered enemy or nearest enemy when idle
        let aimAngle = uAnim.aimAngle;
        if (!isMoving && uAnim.recoilTimer <= 0) {
          const hoveredEnemy =
            u.id === cur.selectedUnitId && hover
              ? cur.units.find((e) => e.side === 'enemy' && e.alive && e.x === hover.x && e.y === hover.y)
              : null;
          if (hoveredEnemy) {
            const ep = tileCenter(hoveredEnemy.x, hoveredEnemy.y);
            aimAngle = Math.atan2(ep.y - uAnim.renderY, ep.x - uAnim.renderX);
          } else {
            aimAngle = undefined;
          }
        }

        const c = { x: uAnim.renderX, y: uAnim.renderY };
        const cov = getBestAdjacentCover(cur.tiles, u.x, u.y);
        const armor = u.side === 'allied' ? lore.allied.armorColor : lore.enemy.armorColor;
        const visor = u.side === 'allied' ? lore.allied.visorColor : lore.enemy.visorColor;
        const boltCol = u.side === 'allied' ? lore.allied.boltColor : lore.enemy.boltColor;

        const animState: XcomSoldierAnimState = {
          isMoving,
          recoilTimer: uAnim.recoilTimer,
          hitFlashTimer: uAnim.hitFlashTimer,
          aimAngle,
          boltColor: boltCol,
          reducedMotion: reduced,
        };

        drawXcomSquadSoldier(
          ctx,
          c.x,
          c.y,
          u,
          u.id === cur.selectedUnitId,
          armor,
          visor,
          cov,
          time,
          animState
        );

        // Role / Name tag below tile
        ctx.font = 'bold 8.5px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = u.isBountyQuarry ? '#FDE047' : u.side === 'allied' ? '#BAE6FD' : '#FCA5A5';
        ctx.fillText(u.name.slice(0, 12), c.x, c.y + TILE_H * 0.42);

        // Live XCOM 2 Hit% / Flanked telemetry tag above enemy when ally has AP
        if (u.side === 'enemy' && activeAlly && activeAlly.ap > 0) {
          const tel = computeShotTelemetry(cur, activeAlly, u);
          ctx.save();
          ctx.fillStyle = tel.flanked ? 'rgba(224, 164, 62, 0.92)' : 'rgba(15, 23, 42, 0.92)';
          ctx.strokeStyle = tel.flanked ? '#FDE047' : '#38BDF8';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(c.x - 30, c.y - TILE_H * 0.56, 60, 15, 4);
          ctx.fill();
          ctx.stroke();

          ctx.font = 'bold 8.5px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = tel.flanked ? '#0B0F14' : '#E2E8F0';
          ctx.fillText(
            tel.flanked ? `FLANK ${tel.hitChance}%` : `HIT ${tel.hitChance}%`,
            c.x,
            c.y - TILE_H * 0.56 + 10.5
          );
          ctx.restore();
        }
      }

      // Draw Blaster Tracer Bolts
      for (let i = vfx.tracers.length - 1; i >= 0; i--) {
        const tr = vfx.tracers[i];
        tr.life -= dt;
        if (tr.life <= 0) {
          vfx.tracers.splice(i, 1);
          continue;
        }
        const prog = 1 - tr.life / tr.maxLife;
        const bx = tr.x1 + (tr.x2 - tr.x1) * prog;
        const by = tr.y1 + (tr.y2 - tr.y1) * prog;
        const tailP = Math.max(0, prog - 0.35);
        const tx = tr.x1 + (tr.x2 - tr.x1) * tailP;
        const ty = tr.y1 + (tr.y2 - tr.y1) * tailP;
        drawGlowBolt(ctx, tx, ty, bx, by, tr.color, 4.2);
      }

      if (vfx.orbitalBeam.timer > 0) {
        vfx.orbitalBeam.timer = Math.max(0, vfx.orbitalBeam.timer - dt);
        drawOrbitalBeamStrike(
          ctx,
          vfx.orbitalBeam.x,
          vfx.orbitalBeam.y,
          vfx.orbitalBeam.timer,
          lore.allied.boltColor
        );
      }

      updateAndDrawCombatVfx(ctx, dt, vfx.particles, vfx.shockwaves, vfx.callouts);
      drawHoloScanlinesAndBrackets(ctx, CANVAS_W, CANVAS_H, 'rgba(56, 189, 248, 0.36)');
      ctx.restore();
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [lore]);

  const toGridCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * CANVAS_W) / Math.max(1, rect.width);
    const y = ((e.clientY - rect.top) * CANVAS_H) / Math.max(1, rect.height);
    const gx = Math.floor((x - MARGIN_X) / TILE_W);
    const gy = Math.floor((y - MARGIN_Y) / TILE_H);
    if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return null;
    return { x: gx, y: gy };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    setHoverTile(toGridCoords(e));
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cur = stateRef.current;
    if (cur.finished) return;
    const cell = toGridCoords(e);
    if (!cell) return;

    const activeAlly = cur.units.find((u) => u.id === cur.selectedUnitId && u.alive);

    // Orbital Air Strike Call-In Mode
    if (
      actionModeRef.current === 'air_strike' &&
      activeAlly &&
      cur.airStrikesRemaining > 0 &&
      activeAlly.ap > 0
    ) {
      applyAndCheckFinish(
        (s) => callGroundAssaultAirStrike(s, activeAlly.id, cell.x, cell.y, `${lore.allied.starfighter} Wing`),
        'victory'
      );
      return;
    }

    // Thermal Detonator Throw Mode
    if (actionModeRef.current === 'grenade' && activeAlly && activeAlly.grenades > 0 && activeAlly.ap > 0) {
      applyAndCheckFinish((s) => throwThermalDetonator(s, activeAlly.id, cell.x, cell.y), 'victory');
      return;
    }

    // Check if tapped a unit
    const tappedUnit = cur.units.find((u) => u.alive && u.x === cell.x && u.y === cell.y);
    if (tappedUnit) {
      if (tappedUnit.side === 'allied') {
        setState((s) => ({ ...s, selectedUnitId: tappedUnit.id }));
        setActionMode('default');
        playDatapadTone('nav');
        return;
      }
      // Enemy tapped -> Suppress or Fire!
      if (activeAlly && activeAlly.ap > 0) {
        if (actionModeRef.current === 'suppress') {
          applyAndCheckFinish((s) => suppressTargetUnit(s, activeAlly.id, tappedUnit.id), 'laser', true);
        } else {
          applyAndCheckFinish((s) => fireSquadWeapon(s, activeAlly.id, tappedUnit.id), 'laser', true);
        }
      }
      return;
    }

    // Otherwise check if tapped a reachable movement tile
    if (activeAlly && activeAlly.ap > 0) {
      const slot = reachableRef.current.find((r) => r.x === cell.x && r.y === cell.y);
      if (slot) {
        applyAndCheckFinish((s) => moveSquadUnit(s, activeAlly.id, cell.x, cell.y), 'nav');
      }
    }
  };

  const alliedRoster = state.units.filter((u) => u.side === 'allied');
  const enemyAlive = state.units.filter((u) => u.side === 'enemy' && u.alive);
  const readyAllies = alliedRoster.filter((u) => u.alive && u.ap > 0);
  const anyAllyApLeft = readyAllies.length > 0;
  const forceSummary = useMemo(() => getGroundForceSummary(state), [state]);
  const canRerollMapNow =
    allowTurn1MapReroll && !state.finished && state.turnNumber === 1 && !state.actionsTakenOnTurn1;

  const inspectedTile =
    (hoverTile ? state.tiles[hoverTile.y]?.[hoverTile.x] : null) ??
    (selectedUnit ? state.tiles[selectedUnit.y]?.[selectedUnit.x] : null);
  const inspectedTerrainReadout =
    inspectedTile && inspectedTile.obstacle === 'none' && inspectedTile.terrain !== 'normal'
      ? inspectedTile.terrain === 'hazard'
        ? `! ${inspectedTile.terrainLabel ?? 'Thermal Hazard'}: Burns units standing here for -2 HP at turn end.`
        : inspectedTile.terrain === 'vantage'
          ? `▲ ${inspectedTile.terrainLabel ?? 'High Ground'}: Grants +15% Aim and +10% Crit chance.`
          : `≈ ${inspectedTile.terrainLabel ?? 'Concealing Mist'}: Imposes -15% enemy Hit chance.`
      : null;

  const handleTurn1RerollMap = () => {
    if (!canRerollMapNow) return;
    const nextMap = rerollGroundCombatMap(state.mapId);
    const fresh = buildFreshState(nextMap.id);
    playDatapadTone('nav');
    setState(fresh);
    onStateChange?.(fresh);
  };

  return (
    <div className="space-y-2.5 w-full" data-testid="xcom-squad-arena" data-map-id={state.mapId}>
      {mode === 'skirmish' && <RunMeter label="Ready" value={readyAllies.length} max={alliedRoster.length}
        cue={readyAllies.length ? enemyAlive.length + ' hostiles left' : 'No actions left · end turn'} />}
      <CombatClashCutIn banner={cutIn} onDismiss={() => setCutIn(null)} />
      {/* Compact Turn, Echelon Strength, Active Map & Lore Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1F2F42] bg-[#0D1522] px-3 py-1.5 text-xs">
        <div className="font-mono-tabular text-[11px] flex flex-wrap items-center gap-x-1.5 min-w-0">
          <span className="text-[#E0A43E] font-semibold">TURN {state.turnNumber}</span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span className="text-[#7DD3FC] font-semibold">{state.echelonLabel}</span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span className="text-white font-semibold truncate">{state.mapName}</span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span className="text-[#94A3B8]">{state.mapBiome}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
            Force:{' '}
            <strong className="text-[#86EFAC]">
              {forceSummary.alliedTroopsAlive.toLocaleString()}
            </strong>
            {' vs '}
            <strong className="text-[#FCA5A5]">
              {forceSummary.enemyTroopsAlive.toLocaleString()}
            </strong>
          </span>
          {canRerollMapNow && (
            <button
              type="button"
              data-testid="xcom-reroll-map-btn"
              onClick={handleTurn1RerollMap}
              className="min-h-[36px] px-2.5 rounded-lg border border-[#E0A43E]/45 bg-[#20190D] text-[#FDE68A] text-[11px] font-semibold hover:bg-[#2C2210] inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reroll Map</span>
            </button>
          )}
          {!hideInternalQuickPlay && (
            <button
              type="button"
              data-testid="xcom-quick-play-btn"
              disabled={state.finished}
              onClick={handleQuickPlay}
              className="min-h-[36px] px-2.5 rounded-lg border border-[#38BDF8]/50 bg-[#102233] text-[#7DD3FC] text-[11px] font-semibold hover:bg-[#173047] inline-flex items-center gap-1 disabled:opacity-40"
            >
              <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Quick Play</span>
            </button>
          )}
        </div>
      </div>

      {/* Main 60fps 8x6 Tactical Grid Canvas */}
      <div className="rounded-xl border border-[#28394E] bg-[#070C14] p-2 space-y-1.5">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          data-testid={canvasTestId}
          onPointerMove={handleCanvasPointerMove}
          onPointerDown={handleCanvasPointerDown}
          onPointerLeave={() => setHoverTile(null)}
          className="w-full rounded-lg border border-[#233246] bg-[#060B12] cursor-crosshair block touch-none"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#CBD5E1] px-1">
          <span>{state.lastNote}</span>
          <span className="font-mono-tabular text-[10px] text-[#94A3B8]">
            ▲ High (+15% Aim) · ≈ Mist (-15% Hit) · ! Burn (-2 HP) · ◼ Full · ◩ Half
          </span>
        </div>
        {inspectedTerrainReadout && (
          <div
            data-testid="xcom-terrain-hazard-readout"
            className="rounded-lg border border-[#2B3D54] bg-[#0D1624] px-2.5 py-1.5 font-mono-tabular text-[11px] text-[#FDE68A]"
          >
            {inspectedTerrainReadout}
          </div>
        )}

        {/* Touch-Friendly Hostile Target Strip (Tap to Fire or Suppress) */}
        {selectedUnit && selectedUnit.ap > 0 && enemyAlive.length > 0 && !state.finished && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#182334]">
            <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#94A3B8] mr-1">
              {actionMode === 'suppress' ? 'Suppress Target:' : 'Engage Target:'}
            </span>
            {enemyAlive.map((enemy) => {
              const tel = computeShotTelemetry(state, selectedUnit, enemy);
              const terrainTag = tel.attackerVantage
                ? ' · HIGH'
                : tel.targetInMist
                  ? ' · MIST'
                  : '';
              return (
                <button
                  key={enemy.id}
                  type="button"
                  onClick={() => {
                    if (actionMode === 'suppress') {
                      applyAndCheckFinish((s) => suppressTargetUnit(s, selectedUnit.id, enemy.id), 'laser', true);
                    } else if (actionMode === 'grenade' && selectedUnit.grenades > 0) {
                      applyAndCheckFinish((s) => throwThermalDetonator(s, selectedUnit.id, enemy.x, enemy.y), 'victory', true);
                    } else if (actionMode === 'air_strike' && state.airStrikesRemaining > 0) {
                      applyAndCheckFinish(
                        (s) => callGroundAssaultAirStrike(s, selectedUnit.id, enemy.x, enemy.y, `${lore.allied.starfighter} Wing`),
                        'victory',
                        true
                      );
                    } else {
                      applyAndCheckFinish((s) => fireSquadWeapon(s, selectedUnit.id, enemy.id), 'laser', true);
                    }
                  }}
                  className={`min-h-[38px] px-2.5 py-1 rounded-lg border text-[11px] font-mono-tabular font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    tel.flanked
                      ? 'border-[#E0A43E] bg-[#281E0C] text-[#FDE68A] hover:bg-[#362810]'
                      : 'border-[#7F2929] bg-[#1F1014] text-[#FCA5A5] hover:bg-[#2E161C]'
                  }`}
                >
                  <Crosshair className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{enemy.name}</span>
                  <span className="text-[10px] opacity-90">
                    {tel.flanked ? `FLANK ${tel.hitChance}%` : `${tel.hitChance}%`}
                    {terrainTag}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Precision Shot Timing, Squad Momentum Overdrive & Interactive Arena Props */}
      {!state.finished && (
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
              label="Precision Shot"
            />
            <CombatMomentumBar
              momentum={momentum}
              onTriggerOverdrive={handleTriggerOverdrive}
              overdriveLabel="Squad Focus-Fire Overdrive"
            />
          </div>
          <CombatArenaHazardStrip
            hazards={hazards}
            onTrigger={handleTriggerHazard}
          />
        </div>
      )}

      {/* Allied Squad / Platoon Selector Strip + One-Tap Next Ready */}
      <div className="space-y-1.5">
        {alliedRoster.length > 3 && !state.finished && (
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
            <span className="text-[#94A3B8]">
              {state.formationName} Units: <strong className="text-[#7DD3FC]">{readyAllies.length}/{forceSummary.alliedAlive}</strong> Ready
            </span>
            <button
              type="button"
              data-testid="xcom-next-ready-btn"
              disabled={readyAllies.length === 0}
              onClick={() => {
                playDatapadTone('nav');
                setState((s) => selectNextReadyAlliedUnit(s));
                setActionMode('default');
              }}
              className="min-h-[36px] px-3 rounded-lg border border-[#38BDF8]/60 bg-[#0F2438] text-[#7DD3FC] text-[11px] font-semibold disabled:opacity-40"
            >
              Next Ready ({readyAllies.length})
            </button>
          </div>
        )}
        <div
          className={`grid gap-1.5 ${
            alliedRoster.length > 4
              ? 'grid-cols-2 sm:grid-cols-4'
              : alliedRoster.length === 4
                ? 'grid-cols-2 sm:grid-cols-4'
                : 'grid-cols-3'
          }`}
        >
          {alliedRoster.map((u) => {
            const isSel = u.id === state.selectedUnitId;
            const liveTroops = u.alive
              ? Math.max(1, Math.ceil((u.hp / Math.max(1, u.maxHp)) * u.troopCount))
              : 0;
            return (
              <button
                key={u.id}
                type="button"
                disabled={!u.alive}
                onClick={() => {
                  setState((s) => ({ ...s, selectedUnitId: u.id }));
                  setActionMode('default');
                  playDatapadTone('nav');
                }}
                className={`min-h-[46px] px-2.5 py-1.5 rounded-xl border text-left transition-colors ${
                  !u.alive
                    ? 'border-[#1E293B] bg-[#0A0F18] opacity-40'
                    : isSel
                      ? 'border-[#38BDF8] bg-[#102438] text-white'
                      : 'border-[#233246] bg-[#101824] text-[#CBD5E1] hover:border-[#3A5270]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] font-semibold">
                  <span className="truncate inline-flex items-center gap-1">
                    <Users className="w-3 h-3 text-[#38BDF8] shrink-0" aria-hidden="true" />
                    {u.name}
                  </span>
                  <span className="font-mono-tabular text-[#E0A43E] shrink-0">{u.ap} AP</span>
                </div>
                <div className="font-mono-tabular text-[10px] text-[#94A3B8] mt-0.5 truncate">
                  HP {u.hp}/{u.maxHp}
                  {u.clusterSize > 1 ? ` · ${liveTroops} Trp` : ` · ${u.overwatching ? 'OW' : `${u.aim}%`}`}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Thumb-Zone XCOM Tactical Ability Bar */}
      <div
        className={`grid grid-cols-2 ${mode === 'ground_assault' ? 'sm:grid-cols-6' : 'sm:grid-cols-5'} gap-2`}
      >
        <button
          type="button"
          disabled={!selectedUnit || selectedUnit.ap <= 0 || state.finished}
          onClick={handleOverwatch}
          className="min-h-[44px] px-2.5 rounded-xl border border-[#38BDF8]/60 bg-[#0F2133] hover:bg-[#16304A] text-xs font-semibold text-[#7DD3FC] disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
        >
          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Overwatch</span>
        </button>

        <button
          type="button"
          disabled={!selectedUnit || selectedUnit.ap <= 0 || selectedUnit.grenades <= 0 || state.finished}
          onClick={() => setActionMode((m) => (m === 'grenade' ? 'default' : 'grenade'))}
          className={`min-h-[44px] px-2.5 rounded-xl border text-xs font-semibold disabled:opacity-40 inline-flex items-center justify-center gap-1.5 ${
            actionMode === 'grenade'
              ? 'border-[#FB923C] bg-[#381C0E] text-[#FDE68A]'
              : 'border-[#E0A43E]/60 bg-[#211A0E] text-[#FDE68A]'
          }`}
        >
          <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Thermal ({selectedUnit?.grenades ?? 0})</span>
        </button>

        {mode === 'ground_assault' && (
          <button
            type="button"
            data-testid="xcom-air-strike-btn"
            disabled={!selectedUnit || selectedUnit.ap <= 0 || state.airStrikesRemaining <= 0 || state.finished}
            onClick={() => setActionMode((m) => (m === 'air_strike' ? 'default' : 'air_strike'))}
            className={`min-h-[44px] px-2.5 rounded-xl border text-xs font-semibold disabled:opacity-40 inline-flex items-center justify-center gap-1.5 ${
              actionMode === 'air_strike'
                ? 'border-[#38BDF8] bg-[#102B42] text-white'
                : 'border-[#38BDF8]/60 bg-[#0C1E2E] text-[#7DD3FC]'
            }`}
          >
            <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Air Strike ({state.airStrikesRemaining})</span>
          </button>
        )}

        <button
          type="button"
          disabled={!selectedUnit || selectedUnit.ap <= 0 || state.finished}
          onClick={() => setActionMode((m) => (m === 'suppress' ? 'default' : 'suppress'))}
          className={`min-h-[44px] px-2.5 rounded-xl border text-xs font-semibold disabled:opacity-40 inline-flex items-center justify-center gap-1.5 ${
            actionMode === 'suppress'
              ? 'border-[#FBBF24] bg-[#2D220B] text-white'
              : 'border-[#334155] bg-[#101824] text-[#CBD5E1]'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Suppress</span>
        </button>

        <button
          type="button"
          disabled={!selectedUnit || selectedUnit.ap <= 0 || selectedUnit.medkits <= 0 || state.finished}
          onClick={handleMedkit}
          className="min-h-[44px] px-2.5 rounded-xl border border-[#4EBA87]/60 bg-[#0E241C] text-xs font-semibold text-[#86EFAC] disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
        >
          <HeartPulse className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Bacta ({selectedUnit?.medkits ?? 0})</span>
        </button>

        <button
          type="button"
          data-testid="xcom-end-turn-btn"
          disabled={state.finished}
          onClick={handleEndTurn}
          className={`min-h-[44px] px-3 rounded-xl text-xs font-bold ${mode === 'ground_assault' ? '' : 'col-span-2 sm:col-span-1'} inline-flex items-center justify-center gap-1.5 ${
            !anyAllyApLeft
              ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
              : 'border border-[#E0A43E]/70 bg-[#1F180D] text-[#FDE68A] hover:bg-[#2C2211]'
          }`}
        >
          {!anyAllyApLeft ? (
            <SkipForward className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <Crosshair className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>End Turn</span>
        </button>
      </div>
    </div>
  );
};
