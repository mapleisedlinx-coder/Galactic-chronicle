import type { ResolvedEraCombatLore } from '../eraLoreProfile';
import { resolveSpaceDifficultyConfig } from '../combatEchelons';
import {
  RTS_WORLD_H,
  getFlagshipUnit,
  getHardpointHostUnit,
  getHardpointWorldPos,
  nextId,
  syncUnitTotalShieldFromArcs,
} from './units';
import type { SpaceRtsProjectile, SpaceRtsState } from './units';

/**
 * Active Fleet Ability 1: Ion Cannon Overload — strips 55% of enemy lead ship shields & stuns fire briefly.
 */
export function fireIonCannonOverload(
  state: SpaceRtsState,
  _lore: ResolvedEraCombatLore
): { state: SpaceRtsState; fired: boolean } {
  if (state.finished || state.ionCooldown > 0) return { state, fired: false };
  const allyLead = getFlagshipUnit(state.units, 'allied');
  const enemyLead = getFlagshipUnit(state.units, 'enemy');
  if (!allyLead || !allyLead.alive || !enemyLead || !enemyLead.alive) return { state, fired: false };

  const shieldBlast = Math.max(18, Math.round(enemyLead.shield * 0.55));
  const units = state.units.map((u) => {
    if (u.id !== enemyLead.id) return u;
    if (u.shieldArcs) {
      const ratio = u.shield > 0 ? Math.max(0, (u.shield - shieldBlast) / u.shield) : 0;
      const updated = syncUnitTotalShieldFromArcs({
        ...u,
        shieldArcs: {
          ...u.shieldArcs,
          fore: Math.round(u.shieldArcs.fore * ratio),
          port: Math.round(u.shieldArcs.port * ratio),
          starboard: Math.round(u.shieldArcs.starboard * ratio),
          aft: Math.round(u.shieldArcs.aft * ratio),
        },
        hp: Math.max(1, u.hp - (u.shield <= 0 ? 18 : 0)),
        fireCooldown: u.fireCooldown + 3.0,
      });
      return updated;
    }
    return {
      ...u,
      shield: Math.max(0, u.shield - shieldBlast),
      hp: Math.max(1, u.hp - (u.shield <= 0 ? 18 : 0)),
      fireCooldown: u.fireCooldown + 3.0,
    };
  });

  const dx = enemyLead.x - allyLead.x;
  const dy = enemyLead.y - allyLead.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const ionBolt: SpaceRtsProjectile = {
    id: nextId('ion_overload'),
    side: 'allied',
    kind: 'ion',
    x: allyLead.x,
    y: allyLead.y,
    tx: enemyLead.x,
    ty: enemyLead.y,
    vx: (dx / dist) * 340,
    vy: (dy / dist) * 340,
    color: '#38BDF8',
    damage: 14,
    bypassesShield: false,
    targetUnitId: enemyLead.id,
    targetHardpointId: enemyLead.unitClass === 'capital' ? 'shields' : null,
    life: dist / 340,
    maxLife: dist / 340,
  };

  return {
    fired: true,
    state: {
      ...state,
      units,
      projectiles: [...state.projectiles, ionBolt],
      ionCooldown: state.ionMaxCooldown,
      totalDamageDealt: state.totalDamageDealt + shieldBlast,
      lastCallout: `ION CANNON OVERLOAD! Stripped ${shieldBlast} hostile shields & disrupted enemy flagship batteries!`,
      pendingEvents: [
        ...state.pendingEvents,
        { kind: 'barrage', x: enemyLead.x, y: enemyLead.y, color: '#38BDF8', text: 'ION OVERLOAD!' },
      ],
    },
  };
}

/**
 * Active Fleet Ability 2: All-Wings Proton Torpedo Run — fires 4 shield-piercing torpedoes.
 */
export function launchProtonTorpedoRun(
  state: SpaceRtsState,
  _lore: ResolvedEraCombatLore
): { state: SpaceRtsState; fired: boolean } {
  if (state.finished || state.torpedoRunCooldown > 0) return { state, fired: false };
  const enemyLead = getFlagshipUnit(state.units, 'enemy');
  const shooters = state.units.filter((u) => u.side === 'allied' && u.alive);
  if (!enemyLead || !enemyLead.alive || shooters.length === 0) return { state, fired: false };

  const activeHp =
    enemyLead.unitClass === 'capital'
      ? state.enemyHardpoints.find((h) => h.id === state.focusedHardpointId && !h.destroyed) ??
        state.enemyHardpoints.find((h) => !h.destroyed) ??
        null
      : null;
  const hpHost = activeHp ? getHardpointHostUnit(activeHp.id, state.units, enemyLead) ?? enemyLead : enemyLead;
  const targetPos = activeHp ? getHardpointWorldPos(hpHost, activeHp) : { x: enemyLead.x, y: enemyLead.y };

  const torps: SpaceRtsProjectile[] = Array.from({ length: 4 }, (_, idx) => {
    const src = shooters[idx % shooters.length];
    const spreadY = (idx - 1.5) * 16;
    const dx = targetPos.x - src.x;
    const dy = targetPos.y + spreadY - src.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    return {
      id: nextId('torp_run'),
      side: 'allied',
      kind: 'torpedo',
      x: src.x,
      y: src.y,
      tx: targetPos.x,
      ty: targetPos.y,
      vx: (dx / dist) * 260,
      vy: (dy / dist) * 260,
      color: '#F59E0B',
      damage: 18,
      bypassesShield: true,
      targetUnitId: hpHost.id,
      targetHardpointId: activeHp?.id ?? null,
      life: dist / 260,
      maxLife: dist / 260,
    };
  });

  return {
    fired: true,
    state: {
      ...state,
      projectiles: [...state.projectiles, ...torps],
      torpedoRunCooldown: state.torpedoRunMaxCooldown,
      lastCallout: `ALL-WINGS PROTON TORPEDO RUN! 4 shield-piercing warheads locked onto ${activeHp?.label ?? hpHost.name}!`,
      pendingEvents: [
        ...state.pendingEvents,
        { kind: 'barrage', x: targetPos.x, y: targetPos.y, color: '#F59E0B', text: 'TORPEDO VOLLEY!' },
      ],
    },
  };
}

/**
 * Active Fleet Ability 3: Emergency Shield Overcharge — restores shields across all living allied vessels
 * scaled by difficulty (scarcer shield sustain on higher difficulties).
 */
export function activateShieldOvercharge(
  state: SpaceRtsState
): { state: SpaceRtsState; activated: boolean } {
  if (state.finished || state.shieldOverchargeCooldown > 0) return { state, activated: false };
  const diffCfg = resolveSpaceDifficultyConfig(state.difficulty ?? 'standard');
  const restorePct = diffCfg.shieldOverchargeRestorePct;
  let restored = 0;
  let anchorX = 120;
  let anchorY = RTS_WORLD_H * 0.5;
  const units = state.units.map((u) => {
    if (u.side !== 'allied' || !u.alive) return u;
    if (u.isFlagship || u.unitClass === 'capital') {
      anchorX = u.x;
      anchorY = u.y;
    }
    if (u.shieldArcs) {
      const a = u.shieldArcs;
      const arcSum = a.fore + a.port + a.starboard + a.aft;
      const syncRatio = arcSum > 0 && u.shield < arcSum - 0.5 ? Math.max(0, u.shield) / arcSum : 1;
      const baseFore = a.fore * syncRatio;
      const basePort = a.port * syncRatio;
      const baseStarboard = a.starboard * syncRatio;
      const baseAft = a.aft * syncRatio;

      const totalGain = Math.round(u.maxShield * restorePct);
      const weights = {
        fore: a.focusedArc === 'fore' ? 1.6 : 1,
        port: a.focusedArc === 'port' ? 1.6 : 1,
        starboard: a.focusedArc === 'starboard' ? 1.6 : 1,
        aft: a.focusedArc === 'aft' ? 1.6 : 1,
      };
      const weightSum = weights.fore + weights.port + weights.starboard + weights.aft;
      const nextFore = Math.min(a.maxPerArc, baseFore + (totalGain * weights.fore) / weightSum);
      const nextPort = Math.min(a.maxPerArc, basePort + (totalGain * weights.port) / weightSum);
      const nextStarboard = Math.min(
        a.maxPerArc,
        baseStarboard + (totalGain * weights.starboard) / weightSum
      );
      const nextAft = Math.min(a.maxPerArc, baseAft + (totalGain * weights.aft) / weightSum);

      const nextUnit = syncUnitTotalShieldFromArcs({
        ...u,
        shieldArcs: {
          ...a,
          fore: nextFore,
          port: nextPort,
          starboard: nextStarboard,
          aft: nextAft,
        },
      });
      restored += Math.max(0, nextUnit.shield - u.shield);
      return nextUnit;
    }
    const gain = Math.min(u.maxShield - u.shield, Math.round(u.maxShield * restorePct));
    restored += Math.max(0, gain);
    return { ...u, shield: Math.min(u.maxShield, u.shield + Math.round(u.maxShield * restorePct)) };
  });

  return {
    activated: true,
    state: {
      ...state,
      units,
      shieldOverchargeCooldown: state.shieldOverchargeMaxCooldown,
      totalShieldsRestored: state.totalShieldsRestored + restored,
      lastCallout: `EMERGENCY SHIELD OVERCHARGE! Allied fleet deflectors restored (+${restored} shield integrity)!`,
      pendingEvents: [
        ...state.pendingEvents,
        { kind: 'hyperspace', x: anchorX, y: anchorY, color: '#10B981', text: 'SHIELDS BOOSTED!' },
      ],
    },
  };
}

/**
 * Active Fleet Ability 4: Gravity Well Overload — projects a localized gravity surge
 * that stalls enemy hyperspace reinforcements and slows hostile vessels for 10s.
 */
export function activateGravityWellOverload(
  state: SpaceRtsState
): { state: SpaceRtsState; activated: boolean; message: string } {
  const blockade = state.blockade;
  if (state.finished || !blockade) {
    return { state, activated: false, message: 'No blockade projector array available.' };
  }
  if (blockade.alliedOverloadCooldown > 0) {
    return {
      state,
      activated: false,
      message: `Gravity projectors cycling (${Math.ceil(blockade.alliedOverloadCooldown)}s remaining).`,
    };
  }
  if (blockade.alliedInterdictorUnitId) {
    const projector = state.units.find(
      (u) => u.id === blockade.alliedInterdictorUnitId && u.alive
    );
    if (!projector) {
      return {
        state,
        activated: false,
        message: 'Allied Interdictor vessel destroyed — gravity surge unavailable.',
      };
    }
  }

  const allyLead = getFlagshipUnit(state.units, 'allied');
  const px = allyLead?.x ?? 140;
  const py = allyLead?.y ?? RTS_WORLD_H * 0.5;
  const msg = 'GRAVITY WELL OVERLOAD! Enemy hyperspace vectors locked & hostile sublight speed -35% for 10s!';

  return {
    activated: true,
    message: msg,
    state: {
      ...state,
      blockade: {
        ...blockade,
        alliedOverloadTimer: 10,
        alliedOverloadCooldown: blockade.alliedOverloadMaxCooldown,
      },
      lastCallout: msg,
      pendingEvents: [
        ...state.pendingEvents,
        { kind: 'barrage', x: px, y: py, color: '#D98A2B', text: 'GRAVITY WELL SURGE' },
      ],
    },
  };
}
