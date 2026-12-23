import type { ResolvedEraCombatLore } from './eraLoreProfile';
import type { MilitaryBattleSession } from './types';

// ============================================================================
// STAR WARS: EMPIRE AT WAR — SPACE & GROUND TACTICAL LAYER
// ============================================================================

export type EawHardpointId = 'shields' | 'hangar' | 'turbolasers' | 'engines' | 'gravity_well';
export type EawPowerMode = 'balanced' | 'weapons' | 'shields' | 'engines';
export type EawReinforcementUnitId = 'corvette' | 'bombers' | 'frigate' | 'gunship' | 'walker' | 'commandos';
export type EawBuildStructure = 'none' | 'anti_infantry_turret' | 'anti_vehicle_turret' | 'bacta_station';

export interface EawHardpoint {
  id: EawHardpointId;
  label: string;
  effectText: string;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  /** Normalized position relative to enemy flagship canvas anchor */
  relX: number;
  relY: number;
}

export interface EawReinforcementCard {
  id: EawReinforcementUnitId;
  name: string;
  role: string;
  popCost: number;
  deployed: boolean;
  bonusDamage: number;
  bonusShield: number;
}

export interface EawGroundPad {
  id: string;
  label: string;
  kind: 'reinforcement' | 'build';
  owner: 'allied' | 'neutral' | 'enemy';
  structure: EawBuildStructure;
  xNorm: number; // 0..1 across canvas
  yNorm: number; // 0..1 down canvas
}

export interface EawTacticalOverlayState {
  theater: 'space' | 'ground';
  powerMode: EawPowerMode;
  popUsed: number;
  popCap: number;
  hardpoints: EawHardpoint[];
  selectedHardpointId: EawHardpointId;
  reinforcements: EawReinforcementCard[];
  groundPads: EawGroundPad[];
  planetaryShieldActive: boolean;
  planetaryShieldHp: number;
  bombingRunCharge: number; // 0..100
  orbitalStrikeCharge: number; // 0..100
  lastTacticalCallout: string;
}

export function createInitialEawOverlay(
  session: MilitaryBattleSession,
  lore: ResolvedEraCombatLore
): EawTacticalOverlayState {
  const theater = session.theater;
  const hpUnit = Math.max(28, Math.round(session.enemyMaxIntegrity * 0.28));

  const hardpoints: EawHardpoint[] = [
    {
      id: 'shields',
      label: 'Shield Generator',
      effectText: 'Drops primary deflectors (+25% hull dmg)',
      hp: hpUnit,
      maxHp: hpUnit,
      destroyed: false,
      relX: -0.04,
      relY: -0.34,
    },
    {
      id: 'turbolasers',
      label: 'Heavy Turbolasers',
      effectText: 'Cuts hostile broadside DPS by 20%',
      hp: hpUnit,
      maxHp: hpUnit,
      destroyed: false,
      relX: -0.32,
      relY: 0.0,
    },
    {
      id: 'hangar',
      label: 'Hangar Bay',
      effectText: 'Halts enemy fighter squadron launches',
      hp: Math.round(hpUnit * 0.9),
      maxHp: Math.round(hpUnit * 0.9),
      destroyed: false,
      relX: 0.02,
      relY: 0.3,
    },
    {
      id: 'engines',
      label: 'Ion Engines',
      effectText: 'Immobilizes flagship & blocks evasion',
      hp: Math.round(hpUnit * 0.85),
      maxHp: Math.round(hpUnit * 0.85),
      destroyed: false,
      relX: 0.34,
      relY: 0.02,
    },
  ];

  const reinforcements: EawReinforcementCard[] =
    theater === 'space'
      ? [
          {
            id: 'bombers',
            name: lore.allied.bomber,
            role: 'Anti-Hardpoint Proton Torpedoes',
            popCost: 2,
            deployed: false,
            bonusDamage: 14,
            bonusShield: 0,
          },
          {
            id: 'corvette',
            name: lore.allied.corvette,
            role: 'Anti-Fighter Point Defense',
            popCost: 2,
            deployed: false,
            bonusDamage: 8,
            bonusShield: 10,
          },
          {
            id: 'frigate',
            name: lore.allied.frigate,
            role: 'Heavy Broadside Escort',
            popCost: 3,
            deployed: false,
            bonusDamage: 18,
            bonusShield: 12,
          },
        ]
      : [
          {
            id: 'commandos',
            name: lore.allied.squadUnit,
            role: 'Fast Pad Capture Infantry',
            popCost: 2,
            deployed: false,
            bonusDamage: 10,
            bonusShield: 6,
          },
          {
            id: 'walker',
            name: lore.allied.walker,
            role: 'Armored Assault & Shield Breaker',
            popCost: 3,
            deployed: false,
            bonusDamage: 18,
            bonusShield: 12,
          },
          {
            id: 'gunship',
            name: `${lore.allied.starfighter} CAS`,
            role: 'Close Air Support Strike',
            popCost: 2,
            deployed: false,
            bonusDamage: 14,
            bonusShield: 4,
          },
        ];

  const groundPads: EawGroundPad[] = [
    {
      id: 'lz_alpha',
      label: 'LZ Alpha (Allied)',
      kind: 'reinforcement',
      owner: 'allied',
      structure: 'none',
      xNorm: 0.2,
      yNorm: 0.52,
    },
    {
      id: 'pad_north',
      label: 'North Build Pad',
      kind: 'build',
      owner: 'neutral',
      structure: 'none',
      xNorm: 0.44,
      yNorm: 0.24,
    },
    {
      id: 'lz_center',
      label: 'Central Relay LZ',
      kind: 'reinforcement',
      owner: 'neutral',
      structure: 'none',
      xNorm: 0.52,
      yNorm: 0.68,
    },
    {
      id: 'pad_south',
      label: 'Forward Turret Pad',
      kind: 'build',
      owner: 'enemy',
      structure: 'anti_infantry_turret',
      xNorm: 0.72,
      yNorm: 0.34,
    },
  ];

  return {
    theater,
    powerMode: 'balanced',
    popUsed: 2,
    popCap: theater === 'space' ? 6 : 4, // Capturing Ground LZs raises popCap!
    hardpoints,
    selectedHardpointId: 'shields',
    reinforcements,
    groundPads,
    planetaryShieldActive: theater === 'ground' && session.deployment.difficulty !== 'standard',
    planetaryShieldHp: theater === 'ground' ? Math.round(session.enemyMaxIntegrity * 0.3) : 0,
    bombingRunCharge: theater === 'ground' ? 55 : 0,
    orbitalStrikeCharge: theater === 'ground' ? 35 : 0,
    lastTacticalCallout:
      theater === 'space'
        ? `Target ${lore.enemy.capitalShip} hardpoints or jump hyperspace reinforcements.`
        : `Capture Reinforcement Pads to expand Pop Cap, build Turrets, and charge Orbital Bombardment.`,
  };
}

export function setEawPowerMode(
  overlay: EawTacticalOverlayState,
  mode: EawPowerMode
): EawTacticalOverlayState {
  const labels: Record<EawPowerMode, string> = {
    balanced: 'Balanced power grid restored.',
    weapons: 'Power diverted to Weapons (+15% hardpoint damage).',
    shields: 'Power diverted to Deflector Shields (+15% mitigation).',
    engines: 'All Ahead Full (+evasion & cooldown recharge).',
  };
  return {
    ...overlay,
    powerMode: mode,
    lastTacticalCallout: labels[mode],
  };
}

export function selectEawHardpoint(
  overlay: EawTacticalOverlayState,
  hardpointId: EawHardpointId
): EawTacticalOverlayState {
  const hp = overlay.hardpoints.find((h) => h.id === hardpointId);
  if (!hp || hp.destroyed) return overlay;
  return {
    ...overlay,
    selectedHardpointId: hardpointId,
    lastTacticalCallout: `Weapons locked onto enemy ${hp.label}: ${hp.effectText}.`,
  };
}

export function deployEawReinforcement(
  overlay: EawTacticalOverlayState,
  unitId: EawReinforcementUnitId
): { overlay: EawTacticalOverlayState; deployed: boolean; bonusDamage: number; bonusShield: number; message: string } {
  const card = overlay.reinforcements.find((r) => r.id === unitId);
  if (!card) {
    return { overlay, deployed: false, bonusDamage: 0, bonusShield: 0, message: 'Unit unavailable.' };
  }
  if (card.deployed) {
    return { overlay, deployed: false, bonusDamage: 0, bonusShield: 0, message: `${card.name} already in theater.` };
  }
  if (overlay.popUsed + card.popCost > overlay.popCap) {
    return {
      overlay,
      deployed: false,
      bonusDamage: 0,
      bonusShield: 0,
      message: `Insufficient Pop Cap (${overlay.popUsed}/${overlay.popCap}). Capture a Reinforcement Pad!`,
    };
  }

  const next: EawTacticalOverlayState = {
    ...overlay,
    popUsed: overlay.popUsed + card.popCost,
    reinforcements: overlay.reinforcements.map((r) =>
      r.id === unitId ? { ...r, deployed: true } : r
    ),
    lastTacticalCallout:
      overlay.theater === 'space'
        ? `Hyperspace exit confirmed: ${card.name} joins the fleet!`
        : `Dropship touchdown at LZ: ${card.name} deployed!`,
  };

  return {
    overlay: next,
    deployed: true,
    bonusDamage: card.bonusDamage,
    bonusShield: card.bonusShield,
    message: next.lastTacticalCallout,
  };
}

export function captureOrBuildGroundPad(
  overlay: EawTacticalOverlayState,
  padId: string,
  buildStructure?: EawBuildStructure
): { overlay: EawTacticalOverlayState; changed: boolean; healDelta: number; bonusDamage: number; message: string } {
  const pad = overlay.groundPads.find((p) => p.id === padId);
  if (!pad) return { overlay, changed: false, healDelta: 0, bonusDamage: 0, message: 'Pad not found.' };

  if (pad.owner !== 'allied') {
    const capBoost = pad.kind === 'reinforcement' ? 3 : 1;
    const nextPads = overlay.groundPads.map((p) =>
      p.id === padId ? { ...p, owner: 'allied' as const, structure: 'none' as const } : p
    );
    const msg =
      pad.kind === 'reinforcement'
        ? `${pad.label} captured! Pop Cap raised +${capBoost} & Orbital charge +20%.`
        : `${pad.label} secured! Tap again to construct Turret or Bacta Pad.`;
    return {
      overlay: {
        ...overlay,
        popCap: overlay.popCap + capBoost,
        orbitalStrikeCharge: Math.min(100, overlay.orbitalStrikeCharge + 20),
        bombingRunCharge: Math.min(100, overlay.bombingRunCharge + 15),
        groundPads: nextPads,
        lastTacticalCallout: msg,
      },
      changed: true,
      healDelta: 0,
      bonusDamage: 6,
      message: msg,
    };
  }

  if (pad.kind === 'build' && buildStructure && buildStructure !== 'none') {
    const nextPads = overlay.groundPads.map((p) =>
      p.id === padId ? { ...p, structure: buildStructure } : p
    );
    const healDelta = buildStructure === 'bacta_station' ? 12 : 0;
    const bonusDamage = buildStructure === 'anti_vehicle_turret' ? 12 : buildStructure === 'anti_infantry_turret' ? 9 : 0;
    const labelMap: Record<EawBuildStructure, string> = {
      none: 'Cleared',
      anti_infantry_turret: 'Anti-Infantry Turret constructed — suppressing hostile squads!',
      anti_vehicle_turret: 'Anti-Vehicle Turbolaser built — tearing into enemy armor!',
      bacta_station: 'Bacta Repair Station online — restoring squad integrity (+12)!',
    };
    return {
      overlay: {
        ...overlay,
        groundPads: nextPads,
        lastTacticalCallout: labelMap[buildStructure],
      },
      changed: true,
      healDelta,
      bonusDamage,
      message: labelMap[buildStructure],
    };
  }

  return { overlay, changed: false, healDelta: 0, bonusDamage: 0, message: `${pad.label} already secured.` };
}

export function triggerGroundSupportStrike(
  overlay: EawTacticalOverlayState,
  kind: 'bombing_run' | 'orbital_bombardment'
): { overlay: EawTacticalOverlayState; fired: boolean; damage: number; brokeShield: boolean; message: string } {
  if (kind === 'bombing_run') {
    if (overlay.bombingRunCharge < 100) {
      return {
        overlay,
        fired: false,
        damage: 0,
        brokeShield: false,
        message: `Bombing Run recharging (${overlay.bombingRunCharge}%).`,
      };
    }
    const brokeShield = overlay.planetaryShieldActive;
    const nextOverlay: EawTacticalOverlayState = {
      ...overlay,
      bombingRunCharge: 0,
      planetaryShieldActive: false,
      planetaryShieldHp: 0,
      lastTacticalCallout: brokeShield
        ? 'Low-altitude Bombing Run slipped under the canopy and shattered the Planetary Shield Generator!'
        : 'Proton Bombing Run carpet-bombed enemy armor and entrenched bunkers!',
    };
    return {
      overlay: nextOverlay,
      fired: true,
      damage: brokeShield ? 18 : 26,
      brokeShield,
      message: nextOverlay.lastTacticalCallout,
    };
  }

  if (overlay.orbitalStrikeCharge < 100) {
    return {
      overlay,
      fired: false,
      damage: 0,
      brokeShield: false,
      message: `Orbital Bombardment charging (${overlay.orbitalStrikeCharge}%).`,
    };
  }
  if (overlay.planetaryShieldActive) {
    const nextShieldHp = Math.max(0, overlay.planetaryShieldHp - 25);
    const broken = nextShieldHp <= 0;
    const nextOverlay: EawTacticalOverlayState = {
      ...overlay,
      orbitalStrikeCharge: 35,
      planetaryShieldHp: nextShieldHp,
      planetaryShieldActive: !broken,
      lastTacticalCallout: broken
        ? 'Orbital turbolasers overloaded the enemy Planetary Shield Generator!'
        : 'Planetary Shield deflected orbital barrage! Use a low-altitude Bombing Run to shatter the generator first.',
    };
    return {
      overlay: nextOverlay,
      fired: true,
      damage: broken ? 14 : 6,
      brokeShield: broken,
      message: nextOverlay.lastTacticalCallout,
    };
  }

  const nextOverlay: EawTacticalOverlayState = {
    ...overlay,
    orbitalStrikeCharge: 0,
    lastTacticalCallout: 'ORBITAL BOMBARDMENT ON TARGET! Capital ship turbolasers obliterated the enemy line!',
  };
  return {
    overlay: nextOverlay,
    fired: true,
    damage: 34,
    brokeShield: false,
    message: nextOverlay.lastTacticalCallout,
  };
}

/**
 * Applies round combat damage into the currently targeted Empire at War Space hardpoint
 * (or advances Ground bombing/orbital recharge meters + Planetary Shield attrition).
 */
export function advanceEawOverlayAfterRound(
  overlay: EawTacticalOverlayState,
  dealtDamage: number
): { overlay: EawTacticalOverlayState; destroyedHardpoint: EawHardpoint | null } {
  if (overlay.theater === 'space') {
    const powerMult = overlay.powerMode === 'weapons' ? 1.18 : 1.0;
    const applied = Math.max(6, Math.round(dealtDamage * powerMult));
    let destroyedNow: EawHardpoint | null = null;
    const nextHardpoints = overlay.hardpoints.map((hp) => {
      if (hp.id !== overlay.selectedHardpointId || hp.destroyed) return hp;
      const nextHp = Math.max(0, hp.hp - applied);
      const isNowDestroyed = nextHp <= 0;
      const updated = { ...hp, hp: nextHp, destroyed: isNowDestroyed };
      if (isNowDestroyed) destroyedNow = updated;
      return updated;
    });
    const nextTarget =
      nextHardpoints.find((h) => !h.destroyed)?.id ?? overlay.selectedHardpointId;
    return {
      overlay: {
        ...overlay,
        hardpoints: nextHardpoints,
        selectedHardpointId: nextTarget,
        lastTacticalCallout: destroyedNow
          ? `${(destroyedNow as EawHardpoint).label} DESTROYED! ${(destroyedNow as EawHardpoint).effectText}.`
          : overlay.lastTacticalCallout,
      },
      destroyedHardpoint: destroyedNow,
    };
  }

  // Ground: recharge Bombing Run & Orbital Bombardment each round
  const speedBonus = overlay.powerMode === 'engines' ? 10 : 0;
  const alliedPads = overlay.groundPads.filter((p) => p.owner === 'allied').length;
  const nextBomb = Math.min(100, overlay.bombingRunCharge + 28 + speedBonus);
  const nextOrbital = Math.min(100, overlay.orbitalStrikeCharge + 22 + alliedPads * 6 + speedBonus);
  const nextShieldHp = overlay.planetaryShieldActive
    ? Math.max(0, overlay.planetaryShieldHp - Math.round(dealtDamage * 0.45))
    : 0;

  return {
    overlay: {
      ...overlay,
      bombingRunCharge: nextBomb,
      orbitalStrikeCharge: nextOrbital,
      planetaryShieldHp: nextShieldHp,
      planetaryShieldActive: nextShieldHp > 0,
    },
    destroyedHardpoint: null,
  };
}
