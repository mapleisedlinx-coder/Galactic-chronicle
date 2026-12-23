import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  CornerUpLeft,
  Crosshair,
  FastForward,
  HelpCircle,
  Pause,
  Play,
  PlusCircle,
  Radio,
  Rocket,
  Shield,
  ShieldAlert,
  Target,
  Users,
  Zap,
} from 'lucide-react';
import type { EawHardpointId, EawPowerMode } from '../../engine/empireAtWarEngine';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../engine/eraLoreProfile';
import { playDatapadTone, playEraCombatSfx } from '../../engine/sound';
import {
  advanceMomentum,
  consumeOverdriveMomentum,
  createInitialMomentumState,
  generateArenaHazards,
  getCombatPhaseTwist,
  type CombatArenaHazard,
  type CombatMomentumState,
} from '../../engine/combatOverhaul';
import {
  CombatArenaHazardStrip,
  CombatClashCutIn,
  CombatMomentumBar,
  phaseTwistToCutIn,
  type ClashCutInBanner,
} from '../CombatOverhaulUI';
import {
  activateGravityWellOverload,
  activateShieldOvercharge,
  autoResolveSpaceRts,
  callRtsReinforcement,
  createSpaceRtsState,
  cycleSpaceRtsSpeed,
  equalizeCapitalShields,
  fireConcentratedFleetBarrage,
  fireIonCannonOverload,
  getFlagshipUnit,
  getHardpointHostUnit,
  getHardpointWorldPos,
  getSpaceRtsLiveObjective,
  getSpaceTaskForceCounts,
  initiateHyperspaceRetreat,
  issueRtsAttackOrder,
  issueRtsMoveOrder,
  launchProtonTorpedoRun,
  RTS_WORLD_H,
  RTS_WORLD_W,
  scrambleInterceptorWing,
  selectAllAlliedRtsUnits,
  selectRtsTaskForceGroup,
  selectRtsUnits,
  setCapitalShieldFocus,
  setRtsFormation,
  setRtsPowerMode,
  setSpaceRtsAutoPause,
  setSpaceRtsPaused,
  setWingStance,
  stepSpaceRtsTick,
  type FleetFormationId,
  type ShieldArcQuadrant,
  type SpaceRtsAcePerkModifiers,
  type SpaceRtsShipModuleModifiers,
  type SpaceRtsSpeedMultiplier,
  type SpaceRtsState,
  type SpaceRtsUnit,
  type SpaceRtsUnitClass,
  type WingStance,
} from '../../engine/spaceRtsEngine';
import type { SpaceTaskForceGroupId } from '../../engine/combatEchelons';
import {
  createStarfield,
  drawGlowBolt,
  drawHoloScanlinesAndBrackets,
  drawPlayerStarfighterSprite,
  drawSpaceBackdrop,
  drawTieFighterSprite,
  prefersReducedMotion,
} from './shared';
import {
  drawArenaPropNode,
  drawEraCapitalShip,
  drawHullDamageSmokeAndSparks,
  drawShieldImpactRipple,
  spawnBurstParticles,
  updateAndDrawCombatVfx,
  type CombatParticle,
  type CombatShockwave,
  type FloatingCanvasCallout,
} from './combatCanvasShared';

import { getSpaceCombatMapById } from '../../engine/combatMaps';

export interface SpaceRtsArenaProps {
  lore?: ResolvedEraCombatLore;
  difficulty?: 'standard' | 'veteran' | 'elite';
  rankTier?: number;
  unitDesignation?: string;
  enemyForceName?: string;
  attackBonus?: number;
  defenseBonus?: number;
  ionCooldownScale?: number;
  shipModuleModifiers?: SpaceRtsShipModuleModifiers;
  acePerkModifiers?: SpaceRtsAcePerkModifiers;
  startPaused?: boolean;
  initialSpeed?: SpaceRtsSpeedMultiplier;
  autoPauseOnAlerts?: boolean;
  mapId?: string;
  planetName?: string | null;
  locationName?: string | null;
  scenarioTitle?: string | null;
  canvasTestId?: string;
  externalQuickPlaySignal?: number;
  initialRtsState?: SpaceRtsState;
  onWithdraw?: () => void;
  onStateChange?: (state: SpaceRtsState) => void;
  onFinish: (result: { won: boolean; summary: string; state: SpaceRtsState }) => void;
}

function drawRtsEscortShip(
  ctx: CanvasRenderingContext2D,
  u: SpaceRtsUnit,
  accentColor: string,
  time: number
): void {
  ctx.save();
  ctx.translate(u.x, u.y);
  ctx.rotate(u.angle);

  const isFrigate = u.unitClass === 'frigate';
  const len = isFrigate ? 24 : 17;
  const halfW = isFrigate ? 9 : 6.5;

  // Dynamic velocity-scaled ion thruster plumes
  const speedRatio = Math.min(1.6, Math.hypot(u.vx, u.vy) / Math.max(12, u.speed));
  const plumeLen = (isFrigate ? 12 : 9) * (0.65 + speedRatio * 0.55) + Math.sin(time * 24 + u.x) * 2.2;
  const thrusterCol = u.side === 'allied' ? 'rgba(56, 189, 248, 0.78)' : 'rgba(248, 113, 113, 0.78)';
  ctx.fillStyle = thrusterCol;
  for (const ty of [-halfW * 0.42, halfW * 0.42]) {
    ctx.beginPath();
    ctx.moveTo(-len, ty - 2.3);
    ctx.lineTo(-len - plumeLen, ty);
    ctx.lineTo(-len, ty + 2.3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-len - 1.5, -halfW * 0.42, 1.8, 0, Math.PI * 2);
  ctx.arc(-len - 1.5, halfW * 0.42, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Hull wedge / cruiser silhouette
  ctx.fillStyle = u.side === 'allied' ? '#1E293B' : '#2A181D';
  ctx.strokeStyle = u.side === 'allied' ? '#94A3B8' : '#F87171';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(len, 0);
  ctx.lineTo(len * 0.2, -halfW);
  ctx.lineTo(-len, -halfW * 0.8);
  ctx.lineTo(-len * 0.85, 0);
  ctx.lineTo(-len, halfW * 0.8);
  ctx.lineTo(len * 0.2, halfW);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bridge accent stripe
  ctx.fillStyle = accentColor;
  ctx.fillRect(-len * 0.35, -2, len * 0.75, 4);

  if (u.shield > 0) {
    ctx.strokeStyle = u.side === 'allied' ? 'rgba(56, 189, 248, 0.36)' : 'rgba(248, 113, 113, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, len + 5, halfW + 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export const SpaceRtsArena: React.FC<SpaceRtsArenaProps> = ({
  lore: providedLore,
  difficulty = 'standard',
  rankTier,
  unitDesignation = 'Allied Task Force',
  enemyForceName = 'Hostile Armada',
  attackBonus = 0,
  defenseBonus = 0,
  ionCooldownScale = 1,
  shipModuleModifiers,
  acePerkModifiers,
  startPaused = true,
  initialSpeed = 0.5,
  autoPauseOnAlerts = true,
  mapId,
  planetName,
  locationName,
  scenarioTitle,
  canvasTestId = 'military-battlefield-canvas',
  externalQuickPlaySignal = 0,
  initialRtsState,
  onWithdraw,
  onStateChange,
  onFinish,
}) => {
  const lore = useMemo(() => providedLore ?? getEraCombatLore(), [providedLore]);

  const initialState = useMemo(
    () =>
      initialRtsState ??
      createSpaceRtsState(lore, {
        difficulty,
        rankTier,
        attackBonus,
        defenseBonus,
        enemyForceName,
        ionCooldownScale,
        shipModuleModifiers,
        acePerkModifiers,
        startPaused,
        initialSpeed,
        autoPauseOnAlerts,
        mapId,
        planetName,
        locationName,
        scenarioTitle,
      }),
    [
      initialRtsState,
      lore,
      difficulty,
      rankTier,
      attackBonus,
      defenseBonus,
      enemyForceName,
      ionCooldownScale,
      shipModuleModifiers,
      acePerkModifiers,
      startPaused,
      initialSpeed,
      autoPauseOnAlerts,
      mapId,
      planetName,
      locationName,
      scenarioTitle,
    ]
  );

  // Live simulation runs in a ref at 60fps; HUD syncs cleanly at ~10Hz or immediately on commands
  const simRef = useRef<SpaceRtsState>(initialState);
  const [hudState, setHudState] = useState<SpaceRtsState>(initialState);
  const [showLegend, setShowLegend] = useState(false);
  const [momentum, setMomentum] = useState<CombatMomentumState>(() => createInitialMomentumState());
  const [hazards, setHazards] = useState<CombatArenaHazard[]>(() =>
    generateArenaHazards('space_fleet', lore.eraLabel, Date.now())
  );
  const [cutIn, setCutIn] = useState<ClashCutInBanner | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishedReportedRef = useRef(false);
  const lastQuickSignalRef = useRef(externalQuickPlaySignal);
  const hazardsRef = useRef<CombatArenaHazard[]>(hazards);
  hazardsRef.current = hazards;
  const momentumRef = useRef<CombatMomentumState>(momentum);
  momentumRef.current = momentum;
  const fleetTwistFiredRef = useRef(false);
  const shakeRef = useRef(0);
  const hitstopRef = useRef(0);

  const vfxRef = useRef<{
    particles: CombatParticle[];
    shockwaves: CombatShockwave[];
    callouts: FloatingCanvasCallout[];
    shieldRipples: Array<{
      x: number;
      y: number;
      radius: number;
      angle: number;
      life: number;
      maxLife: number;
      color: string;
    }>;
  }>({
    particles: [],
    shockwaves: [],
    callouts: [],
    shieldRipples: [],
  });

  const syncHudNow = (next: SpaceRtsState) => {
    simRef.current = next;
    setHudState(next);
    onStateChange?.(next);
  };

  const handleTriggerHazard = (hazard: CombatArenaHazard) => {
    const cur = simRef.current;
    if (cur.finished || hazard.used) return;
    setHazards((prev) => prev.map((h) => (h.id === hazard.id ? { ...h, used: true } : h)));
    playEraCombatSfx('hazard_blast', lore.eraLabel);
    shakeRef.current = 9;
    hitstopRef.current = 0.06;

    const hx = hazard.stageX * RTS_WORLD_W;
    const hy = hazard.stageY * RTS_WORLD_H;
    const vfx = vfxRef.current;
    spawnBurstParticles(vfx.particles, hx, hy, hazard.accentHex, 28, 190);
    vfx.shockwaves.push({
      x: hx,
      y: hy,
      radius: 12,
      maxRadius: 92,
      life: 0.48,
      maxLife: 0.48,
      color: hazard.accentHex,
    });
    vfx.callouts.push({
      x: hx,
      y: Math.max(30, hy - 18),
      vy: -26,
      text: `${hazard.name.toUpperCase()}!`,
      color: hazard.accentHex,
      life: 1.25,
      maxLife: 1.25,
      scale: 1.25,
    });

    setMomentum((prev) => advanceMomentum(prev, hazard.momentumGain, true));

    let extraDmgDealt = 0;
    let extraShieldRestored = 0;
    const nextUnits = cur.units.map((u) => {
      if (!u.alive) return u;
      if (hazard.enemyDamage > 0 && u.side === 'enemy') {
        const dmg = u.unitClass === 'capital' ? hazard.enemyDamage * 2.4 : hazard.enemyDamage * 1.4;
        extraDmgDealt += dmg;
        const shieldHit = Math.min(u.shield, dmg);
        const hullHit = Math.max(0, dmg - shieldHit);
        const nextHp = Math.max(1, u.hp - hullHit);
        return { ...u, shield: Math.max(0, u.shield - shieldHit), hp: nextHp };
      }
      if (hazard.playerRestore > 0 && u.side === 'allied') {
        const heal = u.unitClass === 'capital' ? hazard.playerRestore * 2.2 : hazard.playerRestore;
        const nextShield = Math.min(u.maxShield, u.shield + heal);
        extraShieldRestored += Math.max(0, nextShield - u.shield);
        return { ...u, shield: nextShield };
      }
      return u;
    });

    syncHudNow({
      ...cur,
      units: nextUnits,
      commandPoints: Math.min(cur.maxCommandPoints, cur.commandPoints + (hazard.playerRestore > 0 ? 18 : 10)),
      totalDamageDealt: cur.totalDamageDealt + extraDmgDealt,
      totalShieldsRestored: cur.totalShieldsRestored + extraShieldRestored,
      lastCallout: `Tactical Prop: ${hazard.name} deployed across the sector!`,
    });
  };

  const handleTriggerOverdrive = () => {
    const cur = simRef.current;
    if (cur.finished || !momentumRef.current.overdriveReady) return;
    setMomentum((prev) => consumeOverdriveMomentum(prev));
    playEraCombatSfx('crit_finisher', lore.eraLabel);
    shakeRef.current = 12;
    hitstopRef.current = 0.12;

    const vfx = vfxRef.current;
    const enemyCap = cur.units.find((u) => u.side === 'enemy' && u.unitClass === 'capital' && u.alive);
    const tx = enemyCap?.x ?? RTS_WORLD_W * 0.78;
    const ty = enemyCap?.y ?? RTS_WORLD_H * 0.5;

    spawnBurstParticles(vfx.particles, tx, ty, '#FDE047', 40, 220);
    vfx.shockwaves.push({
      x: tx,
      y: ty,
      radius: 14,
      maxRadius: 115,
      life: 0.55,
      maxLife: 0.55,
      color: '#FDE047',
    });
    vfx.callouts.push({
      x: tx,
      y: Math.max(36, ty - 28),
      vy: -30,
      text: 'FLAGSHIP OVERDRIVE SALVO!',
      color: '#FDE047',
      life: 1.4,
      maxLife: 1.4,
      scale: 1.35,
    });

    setCutIn({
      id: `fleet_overdrive_${Date.now()}`,
      headline: 'FLAGSHIP OVERDRIVE SALVO!',
      speaker: unitDesignation,
      narrative: `All broadside turbolaser batteries and torpedo tubes lock onto ${enemyForceName} in a blinding synchronized volley!`,
      effectTag: '100% Fleet Momentum Unleashed',
      accentHex: '#FDE047',
    });

    let dealt = 0;
    const nextUnits = cur.units.map((u) => {
      if (!u.alive || u.side !== 'enemy') return u;
      const dmg = u.unitClass === 'capital' ? 145 : 65;
      dealt += dmg;
      const sh = Math.min(u.shield, dmg);
      const hull = Math.max(0, dmg - sh);
      const hpLeft = Math.max(0, u.hp - hull);
      return {
        ...u,
        shield: Math.max(0, u.shield - sh),
        hp: hpLeft,
        alive: hpLeft > 0,
      };
    });

    const enemyCapAfter = nextUnits.find((u) => u.side === 'enemy' && u.unitClass === 'capital');
    const victoryNow = Boolean(enemyCapAfter && !enemyCapAfter.alive);
    const updated: SpaceRtsState = {
      ...cur,
      units: nextUnits,
      totalDamageDealt: cur.totalDamageDealt + dealt,
      highestSingleHit: Math.max(cur.highestSingleHit, 145),
      finished: victoryNow ? true : cur.finished,
      won: victoryNow ? true : cur.won,
      lastCallout: victoryNow
        ? `FLAGSHIP OVERDRIVE SALVO shattered ${enemyForceName}! Victory!`
        : `FLAGSHIP OVERDRIVE SALVO hammered ${enemyForceName} for ${dealt} total damage!`,
    };
    syncHudNow(updated);
    if (victoryNow) {
      triggerFinishIfNeeded(updated);
    }
  };

  const triggerFinishIfNeeded = (next: SpaceRtsState) => {
    if (next.finished && !finishedReportedRef.current) {
      finishedReportedRef.current = true;
      playDatapadTone(next.won ? 'victory' : 'alert');
      window.setTimeout(() => {
        onFinish({
          won: next.won,
          summary: next.lastCallout,
          state: next,
        });
      }, 420);
    }
  };

  // External Quick Play support (from modal header)
  useEffect(() => {
    if (
      externalQuickPlaySignal > 0 &&
      externalQuickPlaySignal !== lastQuickSignalRef.current &&
      !simRef.current.finished
    ) {
      lastQuickSignalRef.current = externalQuickPlaySignal;
      const resolved = autoResolveSpaceRts(simRef.current, lore);
      syncHudNow(resolved);
      triggerFinishIfNeeded(resolved);
    }
  }, [externalQuickPlaySignal, lore]);

  // Spacebar Tactical Pause shortcut on desktop keyboards
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.code !== 'Space') return;
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (simRef.current.finished) return;
      ev.preventDefault();
      playDatapadTone('nav');
      syncHudNow(setSpaceRtsPaused(simRef.current, !simRef.current.paused));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Main 60fps Real-Time Simulation & Star Wars Space Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = prefersReducedMotion();
    const stars = createStarfield(RTS_WORLD_W, RTS_WORLD_H, 105);
    let lastNow = performance.now();
    let hudSyncAccum = 0;
    let pausedDrawAccum = 0;
    let lastDrawnState: SpaceRtsState | null = null;
    let time = 0;
    let rafId = 0;

    const loop = (now: number) => {
      const rawDt = reduced ? 0.016 : Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      let dt = rawDt;
      if (hitstopRef.current > 0) {
        hitstopRef.current = Math.max(0, hitstopRef.current - rawDt);
        dt = rawDt * 0.2;
      }

      // Advance Real-Time Simulation
      const prev = simRef.current;
      const isPausedOrDone = prev.paused || prev.finished;
      if (isPausedOrDone) {
        pausedDrawAccum += rawDt;
        const needsDraw = lastDrawnState !== prev || pausedDrawAccum >= 0.25;
        if (!needsDraw) {
          rafId = window.requestAnimationFrame(loop);
          return;
        }
        pausedDrawAccum = 0;
        lastDrawnState = prev;
      } else {
        time += dt;
      }

      const next = stepSpaceRtsTick(prev, dt, lore);
      simRef.current = next;
      const stateChanged = next !== prev;

      // Check Mid-Battle Fleet Twist when enemy flagship <= 60% HP
      if (!fleetTwistFiredRef.current && !next.finished) {
        const eCap = next.units.find((u) => u.side === 'enemy' && u.unitClass === 'capital' && u.alive);
        if (eCap && eCap.hp <= eCap.maxHp * 0.6) {
          fleetTwistFiredRef.current = true;
          const twist = getCombatPhaseTwist('space_fleet', 2, enemyForceName, lore.eraLabel);
          setCutIn(phaseTwistToCutIn(twist));
          setMomentum((m) => advanceMomentum(m, twist.playerBonusMomentum, true));
          playEraCombatSfx('turbolaser', lore.eraLabel);
        }
      }

      // Consume pending simulation VFX events
      const vfx = vfxRef.current;
      let momentumGainThisTick = 0;
      if (next.pendingEvents.length > 0) {
        for (const ev of next.pendingEvents) {
          if (ev.kind === 'hit') {
            spawnBurstParticles(vfx.particles, ev.x, ev.y, ev.color, ev.shieldAbsorbed ? 5 : 8, 95);
            if (ev.shieldAbsorbed && ev.targetUnitId) {
              const tgt = next.units.find((u) => u.id === ev.targetUnitId);
              if (tgt) {
                vfx.shieldRipples.push({
                  x: tgt.x,
                  y: tgt.y,
                  radius: tgt.radius,
                  angle: ev.impactAngle ?? 0,
                  life: 0.34,
                  maxLife: 0.34,
                  color: tgt.side === 'allied' ? '#38BDF8' : '#FCA5A5',
                });
              }
            }
          } else if (ev.kind === 'explosion' || ev.kind === 'hardpoint_destroyed') {
            shakeRef.current = Math.max(shakeRef.current, ev.kind === 'hardpoint_destroyed' ? 8.5 : 5);
            if (ev.kind === 'hardpoint_destroyed') {
              hitstopRef.current = 0.06;
              momentumGainThisTick += 24;
            } else {
              momentumGainThisTick += 12;
            }
            spawnBurstParticles(
              vfx.particles,
              ev.x,
              ev.y,
              ev.color,
              ev.kind === 'hardpoint_destroyed' ? 32 : 22,
              175
            );
            vfx.shockwaves.push({
              x: ev.x,
              y: ev.y,
              radius: 8,
              maxRadius: ev.kind === 'hardpoint_destroyed' ? 62 : 42,
              life: 0.45,
              maxLife: 0.45,
              color: ev.color,
            });
            if (ev.text) {
              vfx.callouts.push({
                x: ev.x,
                y: ev.y - 16,
                vy: -24,
                text: ev.text,
                color: ev.kind === 'hardpoint_destroyed' ? '#FDE047' : '#FCA5A5',
                life: 1.2,
                maxLife: 1.2,
                scale: ev.kind === 'hardpoint_destroyed' ? 1.3 : 1.05,
              });
            }
            if (ev.kind === 'hardpoint_destroyed') {
              playEraCombatSfx('crit_finisher', lore.eraLabel);
            }
          } else if (ev.kind === 'hyperspace' || ev.kind === 'barrage') {
            if (ev.kind === 'barrage') {
              shakeRef.current = Math.max(shakeRef.current, 6);
              momentumGainThisTick += 16;
            }
            spawnBurstParticles(vfx.particles, ev.x, ev.y, ev.color, 20, 135);
            vfx.shockwaves.push({
              x: ev.x,
              y: ev.y,
              radius: 10,
              maxRadius: 52,
              life: 0.42,
              maxLife: 0.42,
              color: ev.color,
            });
            if (ev.text) {
              vfx.callouts.push({
                x: ev.x,
                y: ev.y - 18,
                vy: -22,
                text: ev.text,
                color: ev.color,
                life: 1.15,
                maxLife: 1.15,
                scale: 1.15,
              });
            }
          } else if (ev.kind === 'intercept') {
            spawnBurstParticles(vfx.particles, ev.x, ev.y, '#7DD3FC', 9, 115);
            vfx.callouts.push({
              x: ev.x,
              y: ev.y - 14,
              vy: -20,
              text: ev.text ?? 'INTERCEPTED',
              color: '#7DD3FC',
              life: 0.9,
              maxLife: 0.9,
              scale: 0.95,
            });
          }
        }
        simRef.current = { ...next, pendingEvents: [] };
      }

      if (momentumGainThisTick > 0) {
        setMomentum((m) => advanceMomentum(m, momentumGainThisTick, true));
      }

      // Sync React HUD cleanly at ~10Hz ONLY when simulation actually progressed (or auto-paused / finished)
      if (stateChanged) {
        hudSyncAccum += dt;
        if (hudSyncAccum >= 0.1 || next.finished || next.paused) {
          hudSyncAccum = 0;
          setHudState(simRef.current);
          onStateChange?.(simRef.current);
        }
      }
      if (next.finished) {
        triggerFinishIfNeeded(next);
      }

      ctx.save();
      if (shakeRef.current > 0.15) {
        ctx.translate(
          (Math.random() - 0.5) * shakeRef.current * 2,
          (Math.random() - 0.5) * shakeRef.current * 2
        );
        shakeRef.current *= Math.pow(0.03, rawDt);
      } else {
        shakeRef.current = 0;
      }

      // 1. Space Nebula & Drifting Starfield
      if (!next.paused) {
        for (const s of stars) {
          s.x -= s.speed * 0.35 * next.speedMultiplier * dt;
          if (s.x < 0) {
            s.x = RTS_WORLD_W;
            s.y = Math.random() * RTS_WORLD_H;
          }
        }
      }
      drawSpaceBackdrop(ctx, RTS_WORLD_W, RTS_WORLD_H, stars, time, [56, 189, 248], [240, 113, 113]);

      // Map-specific Nebula Atmosphere Wash
      const activeSpaceMap = getSpaceCombatMapById(next.mapId);
      ctx.save();
      ctx.fillStyle = activeSpaceMap.palette.nebulaTint;
      ctx.fillRect(0, 0, RTS_WORLD_W, RTS_WORLD_H);
      ctx.restore();

      // Subtle RTS Tactical Sector Grid
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 90; gx < RTS_WORLD_W; gx += 90) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, RTS_WORLD_H);
        ctx.stroke();
      }
      for (let gy = 80; gy < RTS_WORLD_H; gy += 80) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(RTS_WORLD_W, gy);
        ctx.stroke();
      }
      ctx.restore();

      // 1b. Draw Glowing Animated Tactical Space Map Zones (Asteroids, Ion Nebulae, Relays, Debris, Gravity, Pylons)
      for (const z of next.mapZones ?? []) {
        ctx.save();
        if (z.kind === 'nebula') {
          const pulse = reduced ? 0.32 : 0.28 + Math.sin(time * 2.6 + z.x) * 0.08;
          const grad = ctx.createRadialGradient(z.x, z.y, 8, z.x, z.y, z.radius);
          grad.addColorStop(0, `rgba(192, 132, 252, ${pulse + 0.12})`);
          grad.addColorStop(0.6, `rgba(56, 189, 248, ${pulse * 0.6})`);
          grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
          ctx.fill();

          // Rotating ion cloud perimeter
          ctx.strokeStyle = 'rgba(216, 180, 254, 0.62)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          const rot = reduced ? 0 : time * 0.35;
          ctx.arc(z.x, z.y, z.radius * 0.92, rot, rot + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Crackling animated ion lightning arcs inside the nebula
          if (!reduced && Math.sin(time * 8.5 + z.y) > 0.25) {
            ctx.strokeStyle = 'rgba(233, 213, 255, 0.85)';
            ctx.lineWidth = 1.5;
            ctx.shadowColor = '#C084FC';
            ctx.shadowBlur = 8;
            const a0 = (Math.floor(time * 3.5) * 1.9 + z.x) % (Math.PI * 2);
            const r0 = z.radius * 0.25;
            const r1 = z.radius * 0.72;
            ctx.beginPath();
            ctx.moveTo(z.x + Math.cos(a0) * r0, z.y + Math.sin(a0) * r0);
            ctx.lineTo(z.x + Math.cos(a0 + 0.28) * (z.radius * 0.48), z.y + Math.sin(a0 + 0.28) * (z.radius * 0.48));
            ctx.lineTo(z.x + Math.cos(a0 - 0.1) * r1, z.y + Math.sin(a0 - 0.1) * r1);
            ctx.stroke();
            ctx.shadowBlur = 0;
          }
        } else if (z.kind === 'asteroid') {
          // Outer tactical cover ring
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
          ctx.lineWidth = 1.1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Slowly tumbling faceted iron-core asteroid silhouette
          const spin = reduced ? 0.25 : time * 0.16 + z.x * 0.01;
          ctx.fillStyle = '#334155';
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          const sides = 8;
          for (let i = 0; i < sides; i += 1) {
            const a = (i / sides) * Math.PI * 2 + spin;
            const r = z.radius * (i % 2 === 0 ? 0.62 : 0.48);
            const px = z.x + Math.cos(a) * r;
            const py = z.y + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
          ctx.beginPath();
          ctx.arc(z.x + Math.cos(spin) * z.radius * 0.16, z.y + Math.sin(spin) * z.radius * 0.14, z.radius * 0.14, 0, Math.PI * 2);
          ctx.arc(z.x - Math.cos(spin) * z.radius * 0.18, z.y - Math.sin(spin) * z.radius * 0.14, z.radius * 0.1, 0, Math.PI * 2);
          ctx.fill();
        } else if (z.kind === 'debris') {
          ctx.strokeStyle = 'rgba(224, 164, 62, 0.36)';
          ctx.lineWidth = 1.1;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Gently drifting broken warship hulk plates + glowing reactor sparks
          ctx.save();
          ctx.translate(z.x, z.y);
          ctx.rotate(0.45 + (reduced ? 0 : Math.sin(time * 0.5 + z.y) * 0.06));
          ctx.fillStyle = '#29201A';
          ctx.strokeStyle = '#E0A43E';
          ctx.lineWidth = 1.5;
          ctx.fillRect(-z.radius * 0.58, -z.radius * 0.24, z.radius * 1.16, z.radius * 0.48);
          ctx.strokeRect(-z.radius * 0.58, -z.radius * 0.24, z.radius * 1.16, z.radius * 0.48);
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(-z.radius * 0.2, -z.radius * 0.42, z.radius * 0.42, z.radius * 0.84);
          if (!reduced && Math.sin(time * 9 + z.x) > 0.4) {
            ctx.fillStyle = '#FDE047';
            ctx.beginPath();
            ctx.arc(z.radius * 0.18, -z.radius * 0.06, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (z.kind === 'relay') {
          const owner = next.relayOwners?.[z.id] ?? 'neutral';
          const col = owner === 'allied' ? '#38BDF8' : owner === 'enemy' ? '#F87171' : '#E0A43E';
          const fillCol =
            owner === 'allied'
              ? 'rgba(56, 189, 248, 0.18)'
              : owner === 'enemy'
                ? 'rgba(248, 113, 113, 0.18)'
                : 'rgba(224, 164, 62, 0.14)';
          ctx.fillStyle = fillCol;
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Expanding radar pulse ring
          if (!reduced) {
            const pulseR = ((time * 24 + z.x) % z.radius);
            ctx.strokeStyle = col;
            ctx.globalAlpha = Math.max(0, 0.65 * (1 - pulseR / z.radius));
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(z.x, z.y, pulseR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }

          // Central comms diamond
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(z.x, z.y - 9);
          ctx.lineTo(z.x + 9, z.y);
          ctx.lineTo(z.x, z.y + 9);
          ctx.lineTo(z.x - 9, z.y);
          ctx.closePath();
          ctx.fill();
        } else if (z.kind === 'defense_pylon') {
          const cd = next.pylonCooldowns?.[z.id] ?? 1.5;
          const chargeRatio = Math.max(0, Math.min(1, 1 - cd / 3.4));
          ctx.fillStyle = 'rgba(45, 212, 191, 0.14)';
          ctx.strokeStyle = 'rgba(45, 212, 191, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Charging ion fire progress arc
          ctx.strokeStyle = '#5EEAD4';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(z.x, z.y, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * chargeRatio);
          ctx.stroke();

          ctx.fillStyle = '#0F766E';
          ctx.strokeStyle = '#99F6E4';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          for (let i = 0; i < 6; i += 1) {
            const a = (i / 6) * Math.PI * 2 + (reduced ? 0 : time * 0.4);
            const px = z.x + Math.cos(a) * 15;
            const py = z.y + Math.sin(a) * 15;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (z.kind === 'gravity') {
          const grad = ctx.createRadialGradient(z.x, z.y, 6, z.x, z.y, z.radius * 1.25);
          grad.addColorStop(0, 'rgba(9, 4, 13, 0.96)');
          grad.addColorStop(0.35, 'rgba(244, 63, 94, 0.38)');
          grad.addColorStop(0.7, 'rgba(251, 146, 60, 0.18)');
          grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.radius * 1.25, 0, Math.PI * 2);
          ctx.fill();

          // Rotating accretion arcs
          const rot = reduced ? 0 : time;
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.72)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.radius * 0.56, rot * 1.1, rot * 1.1 + Math.PI * 1.25);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(253, 186, 116, 0.6)';
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.radius * 0.86, -rot * 0.7, -rot * 0.7 + Math.PI * 1.15);
          ctx.stroke();

          // Dark singularity core
          ctx.fillStyle = '#050208';
          ctx.strokeStyle = '#FB7185';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(z.x, z.y, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // High-contrast non-hue-only tactical zone tag below center
        ctx.font = 'bold 8.5px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
        const zoneTag =
          z.kind === 'relay'
            ? next.relayOwners?.[z.id] === 'allied'
              ? '◎ +2 CP/s'
              : next.relayOwners?.[z.id] === 'enemy'
                ? '◎ HOSTILE'
                : '◎ CAPTURE'
            : z.kind === 'nebula'
              ? '⚡ -SHIELDS'
              : z.kind === 'gravity'
                ? '◎ +35% SPD'
                : z.kind === 'defense_pylon'
                  ? '✦ ION TURRET'
                  : '◼ COVER';
        ctx.fillText(`${z.label.toUpperCase()} · ${zoneTag}`, z.x, z.y + z.radius * 0.72 + 11);
        ctx.restore();
      }

      const selSet = new Set(next.selectedUnitIds);
      const enemyCap = next.units.find((u) => u.side === 'enemy' && u.unitClass === 'capital' && u.alive);

      // 1c. Draw Interdictor Hyperdrive Blockade Gravity Well Perimeter
      if (next.blockade && next.blockade.gravityWellActive) {
        ctx.save();
        const gx = next.blockade.gravityWellX;
        const gy = next.blockade.gravityWellY;
        const gr = next.blockade.gravityWellRadius;
        const wellGrad = ctx.createRadialGradient(gx, gy, 24, gx, gy, gr);
        wellGrad.addColorStop(0, 'rgba(244, 63, 94, 0.08)');
        wellGrad.addColorStop(0.75, 'rgba(217, 138, 43, 0.06)');
        wellGrad.addColorStop(1, 'rgba(244, 63, 94, 0.14)');
        ctx.fillStyle = wellGrad;
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = next.blockade.hyperspaceLocked
          ? 'rgba(251, 146, 60, 0.72)'
          : 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        const wellLabel = next.blockade.hyperspaceLocked
          ? 'GRAVITY WELL · HYPERSPACE LOCKED'
          : 'GRAVITY WELL FIELD';
        ctx.font = 'bold 8.5px monospace';
        ctx.textAlign = 'center';
        const wlWidth = ctx.measureText(wellLabel).width + 12;
        const wlX = Math.max(wlWidth / 2 + 10, Math.min(RTS_WORLD_W - wlWidth / 2 - 10, gx));
        const wlY = Math.min(RTS_WORLD_H - 14, Math.max(56, gy + gr * 0.78));
        ctx.fillStyle = 'rgba(18, 10, 14, 0.86)';
        ctx.fillRect(wlX - wlWidth / 2, wlY - 9, wlWidth, 13);
        ctx.fillStyle = 'rgba(253, 186, 116, 0.95)';
        ctx.fillText(wellLabel, wlX, wlY);
        ctx.restore();
      }

      if (next.blockade && next.blockade.alliedOverloadTimer > 0) {
        const allyLeadVfx = getFlagshipUnit(next.units, 'allied');
        if (allyLeadVfx && allyLeadVfx.alive) {
          ctx.save();
          const pulseR = 72 + Math.sin(time * 7) * 8;
          ctx.strokeStyle = 'rgba(217, 138, 43, 0.78)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(allyLeadVfx.x, allyLeadVfx.y, pulseR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 2. Draw RTS Move Waypoints & Attack Lock Vectors for Selected Allied Ships
      for (const u of next.units) {
        if (!u.alive || u.side !== 'allied' || !selSet.has(u.id)) continue;

        if (u.moveTarget) {
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(u.x, u.y);
          ctx.lineTo(u.moveTarget.x, u.moveTarget.y);
          ctx.stroke();
          ctx.setLineDash([]);

          const pulseR = 6 + Math.sin(time * 8) * 2;
          ctx.strokeStyle = '#7DD3FC';
          ctx.beginPath();
          ctx.arc(u.moveTarget.x, u.moveTarget.y, pulseR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (u.targetUnitId) {
          const tgt = next.units.find((t) => t.id === u.targetUnitId && t.alive);
          if (tgt) {
            let tx = tgt.x;
            let ty = tgt.y;
            if (tgt.unitClass === 'capital' && u.targetHardpointId) {
              const hp = next.enemyHardpoints.find((h) => h.id === u.targetHardpointId && !h.destroyed);
              if (hp) {
                const hpHost = getHardpointHostUnit(hp.id, next.units, enemyCap) ?? tgt;
                const pos = getHardpointWorldPos(hpHost, hp);
                tx = pos.x;
                ty = pos.y;
              }
            }
            ctx.save();
            ctx.strokeStyle = 'rgba(248, 113, 113, 0.35)';
            ctx.lineWidth = 1.1;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(u.x, u.y);
            ctx.lineTo(tx, ty);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // 3. Draw All Living Fleet Units
      for (const u of next.units) {
        if (!u.alive) continue;

        // Hyperspace Drop-in Streak Trail
        if (u.hyperspaceTimer > 0) {
          ctx.save();
          const a = Math.min(1, u.hyperspaceTimer / 0.75);
          ctx.strokeStyle = u.side === 'allied' ? `rgba(125, 211, 252, ${a})` : `rgba(248, 113, 113, ${a})`;
          ctx.lineWidth = 5 * a + 1;
          ctx.beginPath();
          ctx.moveTo(u.side === 'allied' ? 0 : RTS_WORLD_W, u.y);
          ctx.lineTo(u.x, u.y);
          ctx.stroke();
          ctx.restore();
        }

        // Selection Ring for Allied Units
        if (u.side === 'allied' && selSet.has(u.id)) {
          ctx.save();
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(u.x, u.y, u.radius + 7 + Math.sin(time * 6) * 1.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        if (u.unitClass === 'capital') {
          drawEraCapitalShip(
            ctx,
            u.x,
            u.y,
            u.isDreadnought ? 1.38 : u.isInterdictor ? 0.96 : 1.14,
            u.side === 'allied',
            u.side === 'allied' ? lore.allied.capitalArchetype : lore.enemy.capitalArchetype,
            u.side === 'allied' ? lore.allied.boltColor : lore.enemy.boltColor,
            u.shield > 0,
            time
          );

          // Draw 4-Arc Directional Shield Quadrants (Fore, Port, Starboard, Aft)
          if (u.shieldArcs) {
            const arcR = u.radius + 10;
            const arcs: Array<{ key: ShieldArcQuadrant; start: number; end: number }> = [
              { key: 'fore', start: -Math.PI / 4, end: Math.PI / 4 },
              { key: 'starboard', start: Math.PI / 4, end: (3 * Math.PI) / 4 },
              { key: 'aft', start: (3 * Math.PI) / 4, end: (5 * Math.PI) / 4 },
              { key: 'port', start: -(3 * Math.PI) / 4, end: -Math.PI / 4 },
            ];
            for (const aDef of arcs) {
              const val = u.shieldArcs[aDef.key];
              const ratio = u.shieldArcs.maxPerArc > 0 ? val / u.shieldArcs.maxPerArc : 0;
              const isFocused = u.shieldArcs.focusedArc === aDef.key;
              ctx.save();
              ctx.beginPath();
              ctx.arc(u.x, u.y, arcR, u.angle + aDef.start + 0.08, u.angle + aDef.end - 0.08);
              if (val <= 0.5) {
                ctx.setLineDash([3, 3]);
                ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
                ctx.lineWidth = 1.6;
              } else {
                ctx.strokeStyle = isFocused
                  ? '#FDE047'
                  : u.side === 'allied'
                    ? `rgba(56, 189, 248, ${0.32 + ratio * 0.62})`
                    : `rgba(248, 113, 113, ${0.28 + ratio * 0.56})`;
                ctx.lineWidth = isFocused ? 3.4 : 2.1;
              }
              ctx.stroke();
              ctx.restore();
            }
          }
        } else if (u.unitClass === 'frigate' || u.unitClass === 'corvette') {
          drawRtsEscortShip(
            ctx,
            u,
            u.side === 'allied' ? lore.allied.boltColor : lore.enemy.boltColor,
            time
          );
        } else if (u.side === 'allied') {
          drawPlayerStarfighterSprite(
            ctx,
            u.x,
            u.y,
            u.unitClass === 'bomber' ? 0.68 : 0.56,
            true,
            u.angle + Math.PI / 2
          );
        } else {
          drawTieFighterSprite(
            ctx,
            u.x,
            u.y,
            u.unitClass === 'bomber' ? 0.72 : 0.6,
            u.unitClass === 'bomber' ? 'bomber' : 'interceptor'
          );
        }

        // Animated Hull Damage Smoke & Breach Embers (< 48% HP)
        if (u.hp < u.maxHp * 0.48) {
          drawHullDamageSmokeAndSparks(ctx, u.x, u.y, u.radius, u.hp / Math.max(1, u.maxHp), time, reduced);
        }

        // Unit Hull + Shield Micro Bars (non-capital units)
        if (u.unitClass !== 'capital') {
          const bw = u.unitClass === 'frigate' ? 36 : u.unitClass === 'corvette' ? 30 : 22;
          const by = u.y - u.radius - 10;
          ctx.fillStyle = 'rgba(11, 17, 26, 0.85)';
          ctx.fillRect(u.x - bw / 2, by, bw, 5.5);
          ctx.fillStyle = u.side === 'allied' ? '#4EBA87' : '#EF4444';
          ctx.fillRect(u.x - bw / 2, by, bw * Math.max(0, u.hp / u.maxHp), 3);
          if (u.maxShield > 0) {
            ctx.fillStyle = '#38BDF8';
            ctx.fillRect(u.x - bw / 2, by + 3.2, bw * Math.max(0, u.shield / u.maxShield), 2.2);
          }
        }

        // Clear Tactical Side & Role Callout Tags (always know who is yours!)
        if (
          u.isFlagship ||
          u.isInterdictor ||
          u.unitClass === 'capital' ||
          u.unitClass === 'bomber' ||
          u.unitClass === 'frigate'
        ) {
          ctx.save();
          ctx.font = u.isFlagship || u.isInterdictor ? 'bold 9px monospace' : 'bold 8px monospace';
          ctx.textAlign = 'center';
          const roleTag = u.isInterdictor
            ? u.side === 'allied'
              ? 'ALLY INTERDICTOR'
              : 'INTERDICTOR'
            : u.isFlagship
              ? u.side === 'allied'
                ? '★ YOUR FLAGSHIP'
                : '✕ ENEMY FLAGSHIP'
              : u.unitClass === 'capital'
                ? u.side === 'allied'
                  ? 'ALLY CRUISER'
                  : 'HOSTILE CRUISER'
                : u.unitClass === 'bomber'
                  ? u.side === 'allied'
                    ? 'BOMBER'
                    : 'E-BOMBER'
                  : u.side === 'allied'
                    ? 'FRIGATE'
                    : 'E-FRIGATE';
          const tagY = u.unitClass === 'capital' ? u.y - u.radius - 13 : u.y + u.radius + 12;
          const textW = ctx.measureText(roleTag).width + 8;
          ctx.fillStyle = u.side === 'allied' ? 'rgba(7, 25, 42, 0.84)' : 'rgba(42, 12, 18, 0.84)';
          ctx.fillRect(u.x - textW / 2, tagY - 8, textW, 11);
          ctx.fillStyle = u.isInterdictor
            ? '#FDE68A'
            : u.side === 'allied'
              ? '#7DD3FC'
              : '#FCA5A5';
          ctx.fillText(roleTag, u.x, tagY);
          ctx.restore();
        }
      }

      // 3b. Render Directional Shield Impact Ripples
      for (let i = vfx.shieldRipples.length - 1; i >= 0; i -= 1) {
        const sr = vfx.shieldRipples[i];
        sr.life -= dt;
        if (sr.life <= 0) {
          vfx.shieldRipples.splice(i, 1);
          continue;
        }
        drawShieldImpactRipple(ctx, sr.x, sr.y, sr.radius, sr.angle, sr.life / sr.maxLife, sr.color);
      }

      // 4. Draw Targetable Empire at War Hardpoints on Enemy Capital / Interdictor Ships
      if (next.enemyHardpoints.length > 0) {
        for (const hp of next.enemyHardpoints) {
          const hpHost = getHardpointHostUnit(hp.id, next.units, enemyCap);
          if (!hpHost || !hpHost.alive) continue;
          const pos = getHardpointWorldPos(hpHost, hp);
          const ratio = hp.maxHp > 0 ? hp.hp / hp.maxHp : 0;
          const focused = next.focusedHardpointId === hp.id && !hp.destroyed;

          ctx.save();
          ctx.fillStyle = hp.destroyed ? 'rgba(15, 23, 42, 0.7)' : focused ? '#2E1A0C' : '#1E1117';
          ctx.strokeStyle = hp.destroyed ? '#334155' : focused ? '#FDE047' : '#F07171';
          ctx.lineWidth = focused ? 2.4 : 1.5;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          if (!hp.destroyed) {
            ctx.strokeStyle = focused ? '#4EBA87' : '#F87171';
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
            ctx.stroke();

            if (focused) {
              const pulse = 23 + Math.sin(time * 8) * 2.4;
              ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.arc(pos.x, pos.y, pulse, 0, Math.PI * 2);
              ctx.stroke();
            }
          }

          ctx.font = 'bold 7.5px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = hp.destroyed ? '#64748B' : '#FFFFFF';
          const tag =
            hp.id === 'shields'
              ? 'SHLD'
              : hp.id === 'turbolasers'
                ? 'TURBO'
                : hp.id === 'hangar'
                  ? 'HNGR'
                  : hp.id === 'gravity_well'
                    ? 'GRAV'
                    : 'ENGN';
          ctx.fillText(hp.destroyed ? 'DEAD' : tag, pos.x, pos.y + 3);
          ctx.restore();
        }
      }

      // 5. Draw Active Laser Bolts, Turbolasers & Proton Torpedoes
      for (const p of next.projectiles) {
        const tailLen = p.kind === 'turbolaser' || p.kind === 'ion' ? 18 : p.kind === 'torpedo' ? 12 : 10;
        const speed = Math.max(1, Math.hypot(p.vx, p.vy));
        const tx = p.x - (p.vx / speed) * tailLen;
        const ty = p.y - (p.vy / speed) * tailLen;
        drawGlowBolt(
          ctx,
          tx,
          ty,
          p.x,
          p.y,
          p.color,
          p.kind === 'ion' ? 5.2 : p.kind === 'turbolaser' ? 4.2 : p.kind === 'torpedo' ? 4.8 : 2.6
        );
      }

      // 5b. Draw Interactive Orbital Arena Props on Canvas
      for (const hz of hazardsRef.current) {
        drawArenaPropNode(
          ctx,
          hz.stageX * RTS_WORLD_W,
          hz.stageY * RTS_WORLD_H,
          hz.name.split(' ')[0].toUpperCase(),
          hz.accentHex,
          hz.used,
          time
        );
      }

      // 5c. Draw 3-Second Advance Incoming Threat Telegraph Rings on Canvas
      for (const alert of next.incomingAlerts ?? []) {
        ctx.save();
        const pulse = 26 + Math.sin(time * 9) * 6;
        ctx.strokeStyle = alert.color;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(alert.x, alert.y, pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        const badgeText = `⚠ ${alert.kind === 'broadside' ? 'BROADSIDE' : 'DROP-IN'} ${Math.ceil(alert.countdownSec)}s`;
        ctx.font = 'bold 9.5px monospace';
        ctx.textAlign = 'center';
        const bw = ctx.measureText(badgeText).width + 12;
        const by = Math.max(24, alert.y - 38);
        ctx.fillStyle = 'rgba(28, 12, 12, 0.9)';
        ctx.fillRect(alert.x - bw / 2, by - 10, bw, 15);
        ctx.strokeStyle = alert.color;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(alert.x - bw / 2, by - 10, bw, 15);
        ctx.fillStyle = '#FDE68A';
        ctx.fillText(badgeText, alert.x, by + 1);
        ctx.restore();
      }

      updateAndDrawCombatVfx(ctx, dt, vfx.particles, vfx.shockwaves, vfx.callouts);
      drawHoloScanlinesAndBrackets(
        ctx,
        RTS_WORLD_W,
        RTS_WORLD_H,
        next.paused ? 'rgba(224, 164, 62, 0.75)' : 'rgba(56, 189, 248, 0.4)'
      );

      // Tactical Pause Watermark Banner
      if (next.paused && !next.finished) {
        ctx.save();
        ctx.fillStyle = 'rgba(12, 16, 26, 0.86)';
        ctx.fillRect(RTS_WORLD_W / 2 - 205, 10, 410, 28);
        ctx.strokeStyle = '#E0A43E';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(RTS_WORLD_W / 2 - 205, 10, 410, 28);
        ctx.fillStyle = '#FDE68A';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('TACTICAL PAUSE — TAP SHIPS OR HARDPOINTS TO QUEUE ORDERS', RTS_WORLD_W / 2, 28);
        ctx.restore();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [lore]);

  // Direct Canvas Touch / Click RTS Command Handler
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cur = simRef.current;
    if (cur.finished) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * RTS_WORLD_W) / Math.max(1, rect.width);
    const y = ((e.clientY - rect.top) * RTS_WORLD_H) / Math.max(1, rect.height);

    // 0. Check if player tapped an unused Orbital Arena Prop on Canvas
    const tappedProp = hazardsRef.current.find(
      (h) => !h.used && Math.hypot(x - h.stageX * RTS_WORLD_W, y - h.stageY * RTS_WORLD_H) <= 28
    );
    if (tappedProp) {
      handleTriggerHazard(tappedProp);
      return;
    }

    // 1. Check if player tapped a glowing Enemy Capital / Interdictor Hardpoint
    const enemyCap = cur.units.find((u) => u.side === 'enemy' && u.unitClass === 'capital' && u.alive);
    for (const hp of cur.enemyHardpoints) {
      if (hp.destroyed) continue;
      const hpHost = getHardpointHostUnit(hp.id, cur.units, enemyCap);
      if (!hpHost || !hpHost.alive) continue;
      const pos = getHardpointWorldPos(hpHost, hp);
      if (Math.hypot(x - pos.x, y - pos.y) <= 26) {
        playDatapadTone('laser');
        syncHudNow(issueRtsAttackOrder(cur, hpHost.id, hp.id));
        return;
      }
    }

    // 2. Check if player tapped an Enemy Ship -> Attack / Focus Fire
    const tappedEnemy = cur.units.find(
      (u) => u.side === 'enemy' && u.alive && Math.hypot(x - u.x, y - u.y) <= Math.max(24, u.radius + 10)
    );
    if (tappedEnemy) {
      playDatapadTone('laser');
      syncHudNow(issueRtsAttackOrder(cur, tappedEnemy.id));
      return;
    }

    // 3. Check if player tapped an Allied Ship -> Select it
    const tappedAlly = cur.units.find(
      (u) => u.side === 'allied' && u.alive && Math.hypot(x - u.x, y - u.y) <= Math.max(24, u.radius + 8)
    );
    if (tappedAlly) {
      playDatapadTone('nav');
      syncHudNow(selectRtsUnits(cur, [tappedAlly.id]));
      return;
    }

    // 4. Otherwise tap open space -> Plot Move Waypoint for Selected Ships!
    playDatapadTone('nav');
    syncHudNow(issueRtsMoveOrder(cur, x, y));
  };

  const handleTogglePause = () => {
    const cur = simRef.current;
    playDatapadTone('nav');
    syncHudNow(setSpaceRtsPaused(cur, !cur.paused));
  };

  const handleToggleSpeed = () => {
    const cur = simRef.current;
    playDatapadTone('nav');
    syncHudNow({ ...cur, speedMultiplier: cycleSpaceRtsSpeed(cur.speedMultiplier) });
  };

  const handleToggleAutoPause = () => {
    const cur = simRef.current;
    playDatapadTone('nav');
    syncHudNow(setSpaceRtsAutoPause(cur, !cur.autoPauseOnAlerts));
  };

  const handleSelectHardpoint = (hpId: EawHardpointId) => {
    const cur = simRef.current;
    const enemyCap = cur.units.find((u) => u.side === 'enemy' && u.unitClass === 'capital' && u.alive);
    const hpHost = getHardpointHostUnit(hpId, cur.units, enemyCap);
    if (!hpHost || !hpHost.alive) return;
    playDatapadTone('laser');
    syncHudNow(issueRtsAttackOrder(cur, hpHost.id, hpId));
  };

  const handlePowerMode = (mode: EawPowerMode) => {
    playDatapadTone('nav');
    syncHudNow(setRtsPowerMode(simRef.current, mode));
  };

  const handleCallReinforcement = (unitClass: SpaceRtsUnitClass) => {
    const res = callRtsReinforcement(simRef.current, unitClass, lore);
    if (!res.deployed) {
      playDatapadTone('alert');
      syncHudNow({ ...simRef.current, lastCallout: res.message });
      return;
    }
    playDatapadTone('hyperspace');
    syncHudNow(res.state);
  };

  const handleConcentrateFire = () => {
    const res = fireConcentratedFleetBarrage(simRef.current, lore);
    if (!res.fired) {
      playDatapadTone('alert');
      return;
    }
    playEraCombatSfx('turbolaser', lore.eraLabel);
    syncHudNow(res.state);
  };

  const handleSetFormation = (formation: FleetFormationId) => {
    playDatapadTone('nav');
    syncHudNow(setRtsFormation(simRef.current, formation));
  };

  const alliedCap = getFlagshipUnit(hudState.units, 'allied');
  const enemyCap = getFlagshipUnit(hudState.units, 'enemy');
  const alliedFleet = hudState.units.filter((u) => u.side === 'allied' && u.alive);
  const enemyCount = hudState.units.filter((u) => u.side === 'enemy' && u.alive).length;
  const liveObjective = getSpaceRtsLiveObjective(hudState);

  const allyHullPct = alliedCap ? Math.max(0, Math.round((alliedCap.hp / alliedCap.maxHp) * 100)) : 0;
  const allyShieldPct = alliedCap && alliedCap.maxShield > 0
    ? Math.max(0, Math.round((alliedCap.shield / alliedCap.maxShield) * 100))
    : 0;
  const enemyHullPct = enemyCap ? Math.max(0, Math.round((enemyCap.hp / enemyCap.maxHp) * 100)) : 0;
  const enemyShieldPct = enemyCap && enemyCap.maxShield > 0
    ? Math.max(0, Math.round((enemyCap.shield / enemyCap.maxShield) * 100))
    : 0;

  const speedLabel =
    hudState.speedMultiplier === 0.5
      ? '0.5× SLOW'
      : hudState.speedMultiplier === 2
        ? '2× FAST'
        : '1× NORM';

  const powerOptions: Array<{ id: EawPowerMode; label: string; effect: string }> = [
    { id: 'balanced', label: 'Balanced', effect: 'Standard Grid' },
    { id: 'weapons', label: 'Weapons', effect: '+25% Damage' },
    { id: 'shields', label: 'Shields', effect: '2× Regen' },
    { id: 'engines', label: 'Engines', effect: '+30% Speed' },
  ];

  return (
    <div
      className="space-y-2.5 w-full"
      data-testid="space-rts-arena"
      data-map-id={hudState.mapId}
      data-paused={String(hudState.paused)}
      data-speed={String(hudState.speedMultiplier)}
    >
      <CombatClashCutIn banner={cutIn} onDismiss={() => setCutIn(null)} />

      {/* Live Tactical Objective & Pause Banner */}
      <div
        data-testid="space-rts-objective-bar"
        className={`rounded-xl border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
          liveObjective.urgency === 'warning'
            ? 'border-[#FB923C]/70 bg-[#26140D]'
            : hudState.paused
              ? 'border-[#E0A43E]/70 bg-[#1F180B]'
              : 'border-[#253B54] bg-[#0B1523]'
        }`}
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-white">
            {liveObjective.urgency === 'warning' ? (
              <AlertTriangle className="w-4 h-4 text-[#FB923C] shrink-0" aria-hidden="true" />
            ) : (
              <Target className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">
              {hudState.paused && hudState.pauseReason ? hudState.pauseReason : liveObjective.step}
            </span>
          </div>
          <p className="text-[11px] text-[#CBD5E1] leading-snug">
            {liveObjective.detail}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {hudState.paused && !hudState.finished && (
            <button
              type="button"
              data-testid="space-rts-resume-primary-btn"
              onClick={handleTogglePause}
              className="min-h-[44px] px-4 rounded-lg bg-[#E0A43E] text-[#090C12] text-xs font-bold hover:bg-[#F1B752] inline-flex items-center gap-1.5 shrink-0"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>Resume ({hudState.speedMultiplier}×)</span>
            </button>
          )}
          <button
            type="button"
            data-testid="space-rts-legend-btn"
            aria-expanded={showLegend}
            onClick={() => setShowLegend((v) => !v)}
            className="min-h-[44px] px-3 rounded-lg border border-[#2C4059] bg-[#101C2C] text-xs font-semibold text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 shrink-0"
          >
            <HelpCircle className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />
            <span>Guide</span>
          </button>
        </div>
      </div>

      {/* Collapsible Inline Battlefield Guide & Visual Legend */}
      {showLegend && (
        <div
          data-testid="space-rts-legend-panel"
          className="rounded-xl border border-[#2C4663] bg-[#0B1626] p-3 text-xs text-[#CBD5E1] space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white">Tactical Battle Guide &amp; Unit Counters</span>
            <button
              type="button"
              onClick={() => setShowLegend(false)}
              className="min-h-[44px] px-3 rounded-lg border border-[#2A3F57] bg-[#101D2D] text-[11px] font-semibold text-[#94A3B8] hover:text-white"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
            <div className="rounded-lg border border-[#1E3147] bg-[#0E1929] p-2.5 space-y-1">
              <div className="font-semibold text-[#7DD3FC]">1. Reading the Map</div>
              <p className="text-[#94A3B8]">
                <strong className="text-[#7DD3FC]">Blue/Cyan</strong> ships on the left are yours.{' '}
                <strong className="text-[#FCA5A5]">Red</strong> ships on the right are hostiles. Dashed lines show active orders.
              </p>
            </div>
            <div className="rounded-lg border border-[#1E3147] bg-[#0E1929] p-2.5 space-y-1">
              <div className="font-semibold text-[#FDE68A]">2. Tactical Pause &amp; 0.5×</div>
              <p className="text-[#94A3B8]">
                Tap <strong>Pause</strong> anytime (or Spacebar) to issue moves, switch hardpoints, and call reinforcements with zero rush.
              </p>
            </div>
            <div className="rounded-lg border border-[#1E3147] bg-[#0E1929] p-2.5 space-y-1">
              <div className="font-semibold text-[#86EFAC]">3. Ship Counters</div>
              <p className="text-[#94A3B8]">
                <strong>Bombers</strong> pierce shields (2× vs Hardpoints). <strong>Corvettes</strong> shred Fighters. Destroy <strong>Shields</strong> hardpoint first!
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Echelon Info + Mobile-Friendly Formations Row */}
      <div className="rounded-xl border border-[#22344A] bg-[#0B1421] px-3 py-2.5 space-y-2 text-[11px] font-mono-tabular">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-[#7DD3FC] font-bold">{hudState.echelonLabel}</span>
            <span aria-hidden="true" className="text-[#475569]">·</span>
            <span className="text-[#E0A43E] font-semibold">{hudState.mapName}</span>
            <span aria-hidden="true" className="text-[#475569]">·</span>
            <span className="text-[#94A3B8]">{hudState.mapBiome}</span>
          </div>
          {hudState.activeAcePerkNames.length > 0 && (
            <span className="text-[11px] text-[#86EFAC]">
              Ace Perks: {hudState.activeAcePerkNames.join(' · ')}
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {([
            { id: 'wedge', label: 'Wedge', hint: '+15% Wpn' },
            { id: 'screen', label: 'Screen', hint: '+18% Shld' },
            { id: 'broadside', label: 'Broadside', hint: '+22% Cap' },
            { id: 'swarm', label: 'Swarm', hint: '+25% Wing' },
          ] as Array<{ id: FleetFormationId; label: string; hint: string }>).map((form) => (
            <button
              key={form.id}
              type="button"
              data-testid={`space-rts-formation-${form.id}`}
              onClick={() => handleSetFormation(form.id)}
              className={`min-h-[44px] px-2.5 rounded-lg border text-[11px] font-semibold flex items-center justify-between gap-1 transition-colors ${
                hudState.formation === form.id
                  ? 'border-[#38BDF8] bg-[#112A42] text-white'
                  : 'border-[#233246] bg-[#0E1622] text-[#94A3B8] hover:text-white'
              }`}
            >
              <span>{form.label}</span>
              <span className="text-[10px] opacity-80">{form.hint}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Live Dual Flagship Hull/Shield Telemetry */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div
          data-testid="military-player-force-card"
          className="rounded-xl border border-[#243449] bg-[#101824] p-2.5 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-white truncate">
              {alliedCap?.name ?? lore.allied.capitalShip} · {unitDesignation}
            </span>
            <span className="font-mono-tabular text-[11px] text-[#7DD3FC] shrink-0">
              Hull {Math.ceil(alliedCap?.hp ?? 0)}/{alliedCap?.maxHp ?? 0}
            </span>
          </div>
          <div className="space-y-1">
            <div className="h-2 w-full rounded-full bg-[#1B2534] overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${allyHullPct < 30 ? 'bg-[#F87171]' : 'bg-[#4EBA87]'}`}
                style={{ width: `${allyHullPct}%` }}
              />
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#131C29] overflow-hidden">
              <div
                className="h-full bg-[#38BDF8] transition-all duration-150"
                style={{ width: `${allyShieldPct}%` }}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px] text-[#94A3B8]">
            <span>
              CP: <strong className="text-[#E0A43E]">{Math.floor(hudState.commandPoints)}/{hudState.maxCommandPoints}</strong>
            </span>
            <span>
              Pop: <strong className="text-[#7DD3FC]">{hudState.popUsed}/{hudState.popCap}</strong>
            </span>
            <span>
              Fleet: <strong className="text-[#86EFAC]">{alliedFleet.length} Active</strong>
            </span>
          </div>
          {alliedCap?.shieldArcs && (
            <div className="pt-1.5 border-t border-white/[0.06] space-y-1" data-testid="space-rts-shield-wheel">
              <div className="flex items-center justify-between text-[10px] font-mono-tabular text-[#94A3B8]">
                <span className="inline-flex items-center gap-1 text-[#7DD3FC] font-semibold">
                  <Compass className="w-3 h-3" aria-hidden="true" />
                  <span>Shield Arcs (Tap to Reinforce)</span>
                </span>
                <button
                  type="button"
                  data-testid="space-rts-equalize-shields-btn"
                  disabled={hudState.finished}
                  onClick={() => {
                    playDatapadTone('nav');
                    syncHudNow(equalizeCapitalShields(simRef.current));
                  }}
                  className="min-h-[30px] px-2 rounded border border-[#2C425E] bg-[#0B1422] text-[10px] font-semibold text-[#FDE68A] hover:border-[#E0A43E] disabled:opacity-40"
                >
                  Equalize
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1 font-mono-tabular text-[10px]">
                {([
                  { id: 'fore', label: 'Fore' },
                  { id: 'port', label: 'Port' },
                  { id: 'starboard', label: 'Stbd' },
                  { id: 'aft', label: 'Aft' },
                ] as Array<{ id: ShieldArcQuadrant; label: string }>).map((arc) => {
                  const arcs = alliedCap.shieldArcs!;
                  const pct =
                    arcs.maxPerArc > 0
                      ? Math.max(0, Math.round((arcs[arc.id] / arcs.maxPerArc) * 100))
                      : 0;
                  const focused = arcs.focusedArc === arc.id;
                  return (
                    <button
                      key={arc.id}
                      type="button"
                      data-testid={`space-rts-arc-${arc.id}`}
                      aria-pressed={focused}
                      disabled={hudState.finished}
                      onClick={() => {
                        playDatapadTone('nav');
                        syncHudNow(setCapitalShieldFocus(simRef.current, focused ? null : arc.id));
                      }}
                      className={`min-h-[44px] px-1.5 py-1 rounded border text-center transition-colors ${
                        focused
                          ? 'border-[#E0A43E] bg-[#261D0E] text-[#FDE68A]'
                          : pct <= 0
                            ? 'border-[#5C2229] bg-[#1A0D11] text-[#FCA5A5]'
                            : 'border-[#223449] bg-[#0B131F] text-[#CBD5E1] hover:border-[#38BDF8]'
                      }`}
                    >
                      <div className="font-semibold leading-tight">{arc.label}</div>
                      <div className={pct <= 0 ? 'text-[#FCA5A5]' : focused ? 'text-[#FDE047]' : 'text-[#7DD3FC]'}>
                        {pct}%
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div
          data-testid="military-enemy-force-card"
          className="rounded-xl border border-[#47222A] bg-[#161016] p-2.5 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#FCA5A5] truncate">
              {enemyCap?.name ?? lore.enemy.capitalShip} · {enemyForceName}
            </span>
            <span className="font-mono-tabular text-[11px] text-[#FCA5A5] shrink-0">
              Hull {Math.ceil(enemyCap?.hp ?? 0)}/{enemyCap?.maxHp ?? 0}
            </span>
          </div>
          <div className="space-y-1">
            <div className="h-2 w-full rounded-full bg-[#24141A] overflow-hidden">
              <div
                className="h-full bg-[#EF4444] transition-all duration-150"
                style={{ width: `${enemyHullPct}%` }}
              />
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#1B1117] overflow-hidden">
              <div
                className="h-full bg-[#7DD3FC] transition-all duration-150"
                style={{ width: `${enemyShieldPct}%` }}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px] text-[#94A3B8]">
            <span>
              {hudState.enemyHardpoints.length > 0 ? (
                <>
                  Hardpoints:{' '}
                  <strong className="text-[#FDE68A]">
                    {hudState.enemyHardpoints.filter((h) => !h.destroyed).length}/{hudState.enemyHardpoints.length}
                  </strong>
                </>
              ) : (
                <>
                  Class: <strong className="text-[#FDE68A]">Skirmish</strong>
                </>
              )}
            </span>
            <span>
              Hostiles: <strong className="text-[#FCA5A5]">{enemyCount}</strong>
            </span>
            <span>
              Time: <strong className="text-[#CBD5E1]">{Math.floor(hudState.elapsed)}s</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Main 60fps Star Wars: Empire at War RTS Space Sector Canvas */}
      <div
        className={`rounded-xl border p-2 space-y-2 transition-colors ${
          hudState.paused ? 'border-[#E0A43E]/70 bg-[#0A0E17]' : 'border-[#28394E] bg-[#070C14]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs px-0.5">
          <div className="flex items-center gap-1.5 min-w-0 text-[11px] text-[#CBD5E1]">
            <Radio className="h-3.5 w-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
            <span className="truncate">{hudState.lastCallout}</span>
          </div>
          <div className="grid grid-cols-3 sm:flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="space-rts-pause-btn"
              onClick={handleTogglePause}
              className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                hudState.paused
                  ? 'border-[#E0A43E] bg-[#291F0C] text-[#FDE68A]'
                  : 'border-[#2B3D54] bg-[#101926] text-[#CBD5E1]'
              }`}
            >
              {hudState.paused ? (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pause</span>
                </>
              )}
            </button>
            <button
              type="button"
              data-testid="space-rts-speed-btn"
              onClick={handleToggleSpeed}
              className={`min-h-[44px] px-3 rounded-lg border font-mono-tabular text-xs font-bold inline-flex items-center justify-center gap-1.5 ${
                hudState.speedMultiplier === 0.5
                  ? 'border-[#86EFAC]/70 bg-[#0D231B] text-[#86EFAC]'
                  : hudState.speedMultiplier === 2
                    ? 'border-[#38BDF8] bg-[#0F2436] text-[#7DD3FC]'
                    : 'border-[#2B3D54] bg-[#101926] text-[#CBD5E1]'
              }`}
            >
              <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{speedLabel}</span>
            </button>
            <button
              type="button"
              data-testid="space-rts-autopause-btn"
              aria-pressed={hudState.autoPauseOnAlerts}
              onClick={handleToggleAutoPause}
              className={`min-h-[44px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center justify-center gap-1 ${
                hudState.autoPauseOnAlerts
                  ? 'border-[#E0A43E]/65 bg-[#1F180D] text-[#FDE68A]'
                  : 'border-[#2B3D54] bg-[#101926] text-[#94A3B8]'
              }`}
            >
              <span>Auto-Pause {hudState.autoPauseOnAlerts ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>

        <canvas
          ref={canvasRef}
          width={RTS_WORLD_W}
          height={RTS_WORLD_H}
          data-testid={canvasTestId}
          onPointerDown={handleCanvasPointerDown}
          className="w-full rounded-lg border border-[#233246] bg-[#050911] cursor-crosshair block touch-none"
        />

        {/* One-Tap Mobile Task-Force Command Bar (Effortless Armada Control) */}
        {(() => {
          const tfCounts = getSpaceTaskForceCounts(hudState.units);
          const selSetHud = new Set(hudState.selectedUnitIds);
          const isGroupSelected = (grp: SpaceTaskForceGroupId) => {
            if (grp === 'all') return tfCounts.all > 0 && hudState.selectedUnitIds.length === tfCounts.all;
            const grpIds = alliedFleet
              .filter((u) =>
                grp === 'capitals'
                  ? u.unitClass === 'capital'
                  : grp === 'escorts'
                    ? u.unitClass === 'frigate' || u.unitClass === 'corvette'
                    : u.unitClass === 'fighter' || u.unitClass === 'bomber'
              )
              .map((u) => u.id);
            return grpIds.length > 0 && grpIds.length === selSetHud.size && grpIds.every((id) => selSetHud.has(id));
          };

          const taskGroups: Array<{ id: SpaceTaskForceGroupId; label: string; count: number; testId: string }> = [
            { id: 'all', label: 'All Fleet', count: tfCounts.all, testId: 'space-rts-select-all-btn' },
            { id: 'capitals', label: 'Capitals', count: tfCounts.capitals, testId: 'space-rts-tf-capitals-btn' },
            { id: 'escorts', label: 'Escorts', count: tfCounts.escorts, testId: 'space-rts-tf-escorts-btn' },
            { id: 'strike', label: 'Strike Wings', count: tfCounts.strike, testId: 'space-rts-tf-strike-btn' },
          ];

          const visibleShips = alliedFleet.slice(0, 6);
          const extraShips = Math.max(0, alliedFleet.length - visibleShips.length);

          return (
            <div className="space-y-1.5 pt-0.5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5" data-testid="space-rts-task-force-bar">
                {taskGroups.map((tg) => {
                  const active = isGroupSelected(tg.id);
                  return (
                    <button
                      key={tg.id}
                      type="button"
                      data-testid={tg.testId}
                      disabled={tg.count === 0}
                      onClick={() => {
                        playDatapadTone('nav');
                        syncHudNow(
                          tg.id === 'all'
                            ? selectAllAlliedRtsUnits(simRef.current)
                            : selectRtsTaskForceGroup(simRef.current, tg.id)
                        );
                      }}
                      className={`min-h-[44px] px-2.5 rounded-lg border text-[11px] font-mono-tabular font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-35 ${
                        active
                          ? 'border-[#38BDF8] bg-[#102840] text-white'
                          : 'border-[#233246] bg-[#0D1522] text-[#CBD5E1] hover:border-[#3A5270]'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                      <span className="truncate">{tg.label}</span>
                      <span className="text-[#E0A43E] shrink-0">({tg.count})</span>
                    </button>
                  );
                })}
              </div>

              {/* Compact Flagship & Key Vessel Quick-Tap Strip */}
              <div className="flex flex-wrap items-center gap-1.5">
                {visibleShips.map((ship) => {
                  const isSel = selSetHud.has(ship.id);
                  const pct = Math.max(0, Math.round((ship.hp / ship.maxHp) * 100));
                  return (
                    <button
                      key={ship.id}
                      type="button"
                      onClick={() => {
                        playDatapadTone('nav');
                        syncHudNow(selectRtsUnits(simRef.current, [ship.id]));
                      }}
                      className={`min-h-[44px] px-2.5 py-1 rounded-lg border text-[11px] font-mono-tabular inline-flex items-center gap-1.5 ${
                        isSel
                          ? 'border-[#38BDF8] bg-[#102438] text-white'
                          : 'border-[#1E2C3E] bg-[#0D1522] text-[#94A3B8]'
                      }`}
                    >
                      <span className="font-semibold truncate max-w-[96px]">
                        {ship.isDreadnought ? 'Dreadnought' : ship.isFlagship ? 'Flagship' : ship.name.split(' ')[0]}
                      </span>
                      <span className={pct < 35 ? 'text-[#FCA5A5]' : 'text-[#86EFAC]'}>{pct}%</span>
                    </button>
                  );
                })}
                {extraShips > 0 && (
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8] px-1">
                    +{extraShips} more in Task Forces
                  </span>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Fleet Momentum Overdrive & Interactive Orbital Hazards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
        <CombatMomentumBar
          momentum={momentum}
          onTriggerOverdrive={handleTriggerOverdrive}
          overdriveLabel="Flagship Overdrive Salvo"
          disabled={hudState.finished}
        />
        <CombatArenaHazardStrip
          hazards={hazards}
          onTrigger={handleTriggerHazard}
          disabled={hudState.finished}
        />
      </div>

      {/* RTS Tactical Command Deck: Hardpoints + Reactor Power + Abilities | Hyperspace Reinforcements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
        {/* Left: Target Hardpoints, Plain-English Reactor Power & Fleet Abilities */}
        <div className="rounded-xl border border-[#1E2C3E] bg-[#0D1522] p-3 space-y-2.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
              <span className="font-semibold text-[#7DD3FC] inline-flex items-center gap-1">
                <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Target Enemy Hardpoint</span>
              </span>
              <span className="text-[#94A3B8]">Tap to Focus Fire</span>
            </div>

            {hudState.enemyHardpoints.length > 0 ? (
              <div className="grid grid-cols-2 gap-1.5">
                {hudState.enemyHardpoints.map((hp) => {
                  const active = hudState.focusedHardpointId === hp.id && !hp.destroyed;
                  return (
                    <button
                      key={hp.id}
                      type="button"
                      disabled={hp.destroyed}
                      onClick={() => handleSelectHardpoint(hp.id)}
                      className={`min-h-[48px] px-2.5 py-1.5 rounded-lg border text-left font-mono-tabular text-[11px] ${
                        hp.destroyed
                          ? 'border-[#1B2534] bg-[#0A0F18] text-[#475569] line-through'
                          : active
                            ? 'border-[#FDE047] bg-[#241D0C] text-[#FDE68A]'
                            : 'border-[#253549] bg-[#101824] text-[#CBD5E1]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 font-bold">
                        <span className="truncate">{hp.label}</span>
                        <span className="shrink-0">{hp.destroyed ? 'OUT' : `${Math.ceil(hp.hp)}/${hp.maxHp}`}</span>
                      </div>
                      <div className="text-[10px] opacity-80 truncate">{hp.effectText}</div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-lg border border-[#1E2C3E] bg-[#101824] px-3 py-2 text-[11px] text-[#94A3B8]">
                Skirmish engagement — tap hostile ships directly on the radar to concentrate fire.
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-mono-tabular text-[#94A3B8]">
              Reactor Power Grid
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {powerOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`space-rts-power-${opt.id}`}
                  onClick={() => handlePowerMode(opt.id)}
                  className={`min-h-[44px] px-2 py-1 rounded-lg text-left border transition-colors ${
                    hudState.powerMode === opt.id
                      ? 'border-[#E0A43E] bg-[#261D0E] text-[#FDE68A]'
                      : 'border-[#233246] bg-[#101824] text-[#CBD5E1]'
                  }`}
                >
                  <div className="text-[11px] font-bold leading-tight">{opt.label}</div>
                  <div className="font-mono-tabular text-[10px] opacity-80">{opt.effect}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="space-rts-barrage-btn"
              disabled={hudState.barrageCooldown > 0 || hudState.finished}
              onClick={handleConcentrateFire}
              className={`min-h-[44px] px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                hudState.barrageCooldown <= 0
                  ? 'border-[#E0A43E] bg-[#2B1F0C] text-[#FDE68A] hover:bg-[#3A2A10]'
                  : 'border-[#1E2B3B] bg-[#0B121D] text-[#64748B]'
              }`}
            >
              <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {hudState.barrageCooldown <= 0
                  ? 'Concentrate Fire'
                  : `Barrage (${Math.ceil(hudState.barrageCooldown)}s)`}
              </span>
            </button>

            <button
              type="button"
              data-testid="space-rts-ion-btn"
              disabled={hudState.ionCooldown > 0 || hudState.finished}
              onClick={() => {
                const res = fireIonCannonOverload(simRef.current, lore);
                if (res.fired) {
                  playDatapadTone('hyperspace');
                  syncHudNow(res.state);
                }
              }}
              className={`min-h-[44px] px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                hudState.ionCooldown <= 0
                  ? 'border-[#38BDF8] bg-[#0F2438] text-[#7DD3FC] hover:bg-[#16334F]'
                  : 'border-[#1E2B3B] bg-[#0B121D] text-[#64748B]'
              }`}
            >
              <Radio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {hudState.ionCooldown <= 0
                  ? 'Ion Overload'
                  : `Ion (${Math.ceil(hudState.ionCooldown)}s)`}
              </span>
            </button>

            <button
              type="button"
              data-testid="space-rts-torpedo-btn"
              disabled={hudState.torpedoRunCooldown > 0 || hudState.finished}
              onClick={() => {
                const res = launchProtonTorpedoRun(simRef.current, lore);
                if (res.fired) {
                  playDatapadTone('confirm');
                  syncHudNow(res.state);
                }
              }}
              className={`min-h-[44px] px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                hudState.torpedoRunCooldown <= 0
                  ? 'border-[#F59E0B] bg-[#291B0C] text-[#FCD34D] hover:bg-[#3A2711]'
                  : 'border-[#1E2B3B] bg-[#0B121D] text-[#64748B]'
              }`}
            >
              <Rocket className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {hudState.torpedoRunCooldown <= 0
                  ? 'Torpedo Run (4×)'
                  : `Torps (${Math.ceil(hudState.torpedoRunCooldown)}s)`}
              </span>
            </button>

            <button
              type="button"
              data-testid="space-rts-shield-boost-btn"
              disabled={hudState.shieldOverchargeCooldown > 0 || hudState.finished}
              onClick={() => {
                const res = activateShieldOvercharge(simRef.current);
                if (res.activated) {
                  playDatapadTone('victory');
                  syncHudNow(res.state);
                }
              }}
              className={`min-h-[44px] px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                hudState.shieldOverchargeCooldown <= 0
                  ? 'border-[#10B981] bg-[#0D251E] text-[#86EFAC] hover:bg-[#13362B]'
                  : 'border-[#1E2B3B] bg-[#0B121D] text-[#64748B]'
              }`}
            >
              <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {hudState.shieldOverchargeCooldown <= 0
                  ? 'Shield Overcharge'
                  : `Shields (${Math.ceil(hudState.shieldOverchargeCooldown)}s)`}
              </span>
            </button>
          </div>
        </div>

        {/* Right: Hyperspace Reinforcements Call-In */}
        <div className="rounded-xl border border-[#1E2C3E] bg-[#0D1522] p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#94A3B8]">
            <span className="font-semibold text-[#E0A43E] inline-flex items-center gap-1">
              <Rocket className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hyperspace Reinforcements</span>
            </span>
            <span>
              {hudState.blockade?.gravityWellActive && hudState.blockade.hyperspaceLocked
                ? 'LOCKED BY GRAVITY WELL'
                : `CP ${Math.floor(hudState.commandPoints)} · Pop ${hudState.popUsed}/${hudState.popCap}`}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {hudState.reinforcementCatalog.map((opt) => {
              const hyperspaceLocked = Boolean(
                hudState.blockade?.gravityWellActive && hudState.blockade.hyperspaceLocked
              );
              const affordable =
                !hyperspaceLocked &&
                hudState.commandPoints >= opt.cpCost &&
                hudState.popUsed + opt.popCost <= hudState.popCap &&
                !hudState.finished;
              return (
                <button
                  key={opt.unitClass}
                  type="button"
                  data-testid={`space-rts-reinforce-${opt.unitClass}`}
                  disabled={!affordable}
                  onClick={() => handleCallReinforcement(opt.unitClass)}
                  className={`min-h-[48px] px-2.5 py-1.5 rounded-lg border text-left transition-colors ${
                    affordable
                      ? 'border-[#38BDF8]/65 bg-[#0F2235] text-white hover:bg-[#15314B]'
                      : 'border-[#1B2534] bg-[#0A0F18] text-[#64748B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-semibold">
                    <span className="truncate inline-flex items-center gap-1">
                      <PlusCircle className="w-3 h-3 text-[#38BDF8] shrink-0" aria-hidden="true" />
                      {opt.name}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-[#E0A43E] shrink-0">
                      {opt.cpCost} CP
                    </span>
                  </div>
                  <div className="font-mono-tabular text-[10px] opacity-80 flex items-center justify-between gap-1 mt-0.5">
                    <span className="truncate">{opt.role}</span>
                    <span className="shrink-0">{opt.popCost} Pop</span>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono-tabular text-[#64748B]">
            <span className="inline-flex items-center gap-1">
              <Shield className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
              Bombers pierce Shields (2× Hardpoints)
            </span>
            <span>Corvettes shred Fighters</span>
          </div>
        </div>
      </div>

      {/* Fleet Command Wing Scramble & Hyperdrive Blockade Controls */}
      {(hudState.wingCommand || hudState.blockade) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
          {hudState.wingCommand && (
            <div
              data-testid="space-rts-wing-panel"
              className="rounded-xl border border-[#1E2C3E] bg-[#0D1522] p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                <span className="font-semibold text-[#7DD3FC]">
                  Interceptor Wing Hangar
                </span>
                <span className="text-[#94A3B8]">
                  Reserves {hudState.wingCommand.hangarReserves}/{hudState.wingCommand.maxReserves}
                  {hudState.wingCommand.torpedoesIntercepted > 0
                    ? ` · ${hudState.wingCommand.torpedoesIntercepted} Intercepted`
                    : ''}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-1.5">
                <button
                  type="button"
                  data-testid="space-rts-scramble-wing-btn"
                  disabled={
                    hudState.finished ||
                    hudState.wingCommand.hangarReserves <= 0 ||
                    hudState.wingCommand.scrambleCooldown > 0
                  }
                  onClick={() => {
                    const res = scrambleInterceptorWing(simRef.current, lore);
                    if (res.launched) {
                      playDatapadTone('hyperspace');
                      syncHudNow(res.state);
                    } else {
                      playDatapadTone('alert');
                      syncHudNow({ ...simRef.current, lastCallout: res.message });
                    }
                  }}
                  className={`min-h-[44px] px-2.5 rounded-lg border text-[11px] font-bold transition-colors ${
                    hudState.wingCommand.hangarReserves > 0 && hudState.wingCommand.scrambleCooldown <= 0
                      ? 'border-[#38BDF8] bg-[#102840] text-white hover:bg-[#173657]'
                      : 'border-[#1E2B3B] bg-[#0B121D] text-[#64748B]'
                  }`}
                >
                  {hudState.wingCommand.hangarReserves <= 0
                    ? 'Empty'
                    : hudState.wingCommand.scrambleCooldown > 0
                      ? `Deck (${Math.ceil(hudState.wingCommand.scrambleCooldown)}s)`
                      : 'Scramble Wing'}
                </button>
                {([
                  { id: 'intercept', label: 'Intercept' },
                  { id: 'escort', label: 'Escort' },
                  { id: 'flank', label: 'Flank' },
                ] as Array<{ id: WingStance; label: string }>).map((st) => {
                  const active = hudState.wingCommand!.wingStance === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      data-testid={`space-rts-wing-stance-${st.id}`}
                      aria-pressed={active}
                      disabled={hudState.finished}
                      onClick={() => {
                        playDatapadTone('nav');
                        syncHudNow(setWingStance(simRef.current, st.id));
                      }}
                      className={`min-h-[44px] px-2 rounded-lg border text-[11px] font-semibold transition-colors ${
                        active
                          ? 'border-[#4EBA87] bg-[#0D251E] text-[#86EFAC]'
                          : 'border-[#233246] bg-[#101824] text-[#CBD5E1]'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {hudState.blockade && (
            <div
              data-testid="space-rts-blockade-panel"
              className="rounded-xl border border-[#1E2C3E] bg-[#0D1522] p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                <span className="font-semibold text-[#FDE68A] inline-flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                  <span>Hyperdrive Blockade Grid</span>
                </span>
                <span
                  data-testid="space-rts-blockade-status"
                  className={
                    hudState.blockade.gravityWellActive && hudState.blockade.hyperspaceLocked
                      ? 'text-[#FCA5A5] font-semibold'
                      : 'text-[#86EFAC] font-semibold'
                  }
                >
                  {hudState.blockade.gravityWellActive && hudState.blockade.hyperspaceLocked
                    ? 'HYPERSPACE LOCKED'
                    : 'HYPERSPACE CLEAR'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="space-rts-gravity-overload-btn"
                  disabled={
                    hudState.finished || hudState.blockade.alliedOverloadCooldown > 0
                  }
                  onClick={() => {
                    const res = activateGravityWellOverload(simRef.current);
                    if (res.activated) {
                      playDatapadTone('hyperspace');
                      syncHudNow(res.state);
                    } else {
                      playDatapadTone('alert');
                      syncHudNow({ ...simRef.current, lastCallout: res.message });
                    }
                  }}
                  className={`min-h-[44px] px-2.5 rounded-lg border text-[11px] font-bold transition-colors ${
                    hudState.blockade.alliedOverloadCooldown <= 0
                      ? 'border-[#E0A43E] bg-[#261D0E] text-[#FDE68A] hover:bg-[#352812]'
                      : 'border-[#1E2B3B] bg-[#0B121D] text-[#64748B]'
                  }`}
                >
                  {hudState.blockade.alliedOverloadTimer > 0
                    ? `Gravity Surge (${Math.ceil(hudState.blockade.alliedOverloadTimer)}s)`
                    : hudState.blockade.alliedOverloadCooldown > 0
                      ? `Projectors (${Math.ceil(hudState.blockade.alliedOverloadCooldown)}s)`
                      : 'Gravity Surge'}
                </button>
                <button
                  type="button"
                  data-testid="space-rts-withdraw-btn"
                  disabled={
                    hudState.finished ||
                    (hudState.blockade.gravityWellActive && hudState.blockade.hyperspaceLocked)
                  }
                  onClick={() => {
                    const res = initiateHyperspaceRetreat(simRef.current);
                    if (res.retreated) {
                      playDatapadTone('hyperspace');
                      syncHudNow(res.state);
                      onWithdraw?.();
                      triggerFinishIfNeeded(res.state);
                    } else {
                      playDatapadTone('alert');
                      syncHudNow(res.state);
                    }
                  }}
                  className={`min-h-[44px] px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                    hudState.blockade.gravityWellActive && hudState.blockade.hyperspaceLocked
                      ? 'border-[#47222A] bg-[#190D12] text-[#94A3B8] cursor-not-allowed'
                      : 'border-[#38BDF8]/65 bg-[#0F2235] text-[#7DD3FC] hover:bg-[#173452]'
                  }`}
                >
                  <CornerUpLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {hudState.blockade.gravityWellActive && hudState.blockade.hyperspaceLocked
                      ? 'Jump Locked'
                      : 'Hyperspace Withdraw'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
