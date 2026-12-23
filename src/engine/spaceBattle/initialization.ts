import type { ResolvedEraCombatLore } from '../eraLoreProfile';
import type { EawHardpoint } from '../empireAtWarEngine';
import { getSpaceCombatMapById, selectAutoSpaceCombatMap } from '../combatMaps';
import { resolveSpaceDifficultyConfig } from '../combatEchelons';
import {
  RTS_WORLD_H,
  RTS_WORLD_W,
  buildFormationSlots,
  getFlagshipUnit,
  getPopCost,
  makeFleetUnit,
  resolveTierFleetOrderOfBattle,
} from './units';
import type {
  BlockadeMode,
  HyperdriveBlockadeState,
  SpaceRtsReinforcementOption,
  SpaceRtsSpeedMultiplier,
  SpaceRtsState,
  SpaceRtsUnit,
  WingCommandState,
} from './units';

export interface SpaceRtsShipModuleModifiers {
  firepowerBonus?: number;
  shieldCapacityBonus?: number;
  mitigationPct?: number;
  shieldRegenBonusPct?: number;
  hullIntegrityBonus?: number;
  ionDisableBonusPct?: number;
  hardpointBreachPct?: number;
}

export interface SpaceRtsAcePerkModifiers {
  damagePct?: number;
  hardpointDamagePct?: number;
  shieldCapacityPct?: number;
  shieldRegenPct?: number;
  cooldownReductionPct?: number;
  cpRateBonus?: number;
  activePerkNames?: string[];
}

export function createSpaceRtsState(
  lore: ResolvedEraCombatLore,
  options?: {
    difficulty?: 'standard' | 'veteran' | 'elite';
    rankTier?: number;
    attackBonus?: number;
    defenseBonus?: number;
    enemyForceName?: string;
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
    blockadeMode?: BlockadeMode;
    wingReserves?: number;
    wingMaxReserves?: number;
    customAlliedUnits?: SpaceRtsUnit[];
    customEnemyUnits?: SpaceRtsUnit[];
    customPopCap?: number;
    customStartingCp?: number;
    customMaxCp?: number;
    customEchelonLabel?: string;
    alliedInterdictorUnitId?: string | null;
  }
): SpaceRtsState {
  const difficulty = options?.difficulty ?? 'standard';
  const selectedMap = options?.mapId
    ? getSpaceCombatMapById(options.mapId)
    : selectAutoSpaceCombatMap({
        planetName: options?.planetName,
        locationName: options?.locationName,
        scenarioTitle: options?.scenarioTitle ?? options?.enemyForceName,
        seed: `${lore.eraLabel}:${options?.enemyForceName ?? difficulty}`,
      });
  const oob = resolveTierFleetOrderOfBattle(options?.rankTier, difficulty, lore);
  const diffCfg = resolveSpaceDifficultyConfig(difficulty);
  const allyScale = 1 + Math.min(0.35, ((options?.attackBonus ?? 0) + (options?.defenseBonus ?? 0)) * 0.012);
  const enemyScale = diffCfg.enemyStatScale;
  const mods = options?.shipModuleModifiers;
  const ace = options?.acePerkModifiers;

  const aceDmgMult = 1 + Math.min(0.55, (ace?.damagePct ?? 0) * 0.01);
  const aceShdMult = 1 + Math.min(0.55, (ace?.shieldCapacityPct ?? 0) * 0.01);
  const aceHardpointMult = 1 + Math.min(0.65, (ace?.hardpointDamagePct ?? 0) * 0.01);
  const aceCooldownScale = Math.max(0.55, 1 - Math.min(45, ace?.cooldownReductionPct ?? 0) * 0.01);

  const alliedUnits = options?.customAlliedUnits
    ? options.customAlliedUnits
    : (() => {
        const alliedUnitsRaw = buildFormationSlots(
          oob.alliedClasses,
          'allied',
          lore,
          allyScale,
          oob.hasDreadnought
        );
        const dmgMult = (1 + Math.min(0.45, (mods?.firepowerBonus ?? 0) * 0.014)) * aceDmgMult;
        const shdMult = (1 + Math.min(0.55, (mods?.shieldCapacityBonus ?? 0) * 0.0075)) * aceShdMult;
        const hullMult = 1 + Math.min(0.35, ((mods?.hullIntegrityBonus ?? 0) + (mods?.mitigationPct ?? 0) * 0.5) * 0.01);
        return alliedUnitsRaw.map((u) => {
          const nextMaxHp = Math.round(u.maxHp * hullMult);
          const nextMaxShield = Math.round(u.maxShield * shdMult);
          if (u.shieldArcs) {
            const nextArcMax = Math.max(1, Math.round(nextMaxShield / 4));
            return {
              ...u,
              damage: Math.round(u.damage * dmgMult),
              hp: nextMaxHp,
              maxHp: nextMaxHp,
              shield: nextArcMax * 4,
              maxShield: nextArcMax * 4,
              shieldArcs: {
                fore: nextArcMax,
                port: nextArcMax,
                starboard: nextArcMax,
                aft: nextArcMax,
                maxPerArc: nextArcMax,
                focusedArc: u.shieldArcs.focusedArc,
              },
            };
          }
          return {
            ...u,
            damage: Math.round(u.damage * dmgMult),
            hp: nextMaxHp,
            maxHp: nextMaxHp,
            shield: nextMaxShield,
            maxShield: nextMaxShield,
          };
        });
      })();

  const enemyUnits = options?.customEnemyUnits
    ? options.customEnemyUnits
    : (() => {
        const built = buildFormationSlots(
          oob.enemyClasses,
          'enemy',
          lore,
          enemyScale,
          oob.hasDreadnought && difficulty === 'elite'
        );
        if (options?.blockadeMode === 'break_blockade' && !built.some((u) => u.isInterdictor)) {
          const interdictor = makeFleetUnit(
            'enemy',
            'capital',
            RTS_WORLD_W - 156,
            RTS_WORLD_H * 0.24,
            lore,
            enemyScale,
            0,
            { isInterdictor: true }
          );
          built.push(interdictor);
        }
        return built;
      })();

  const hasEnemyCapital = enemyUnits.some((u) => u.unitClass === 'capital');
  const enemyInterdictor = enemyUnits.find((u) => u.isInterdictor);
  const hpBase = Math.round(78 * enemyScale * (oob.rankTier >= 17 ? 1.25 : 1));
  const enemyHardpoints: EawHardpoint[] = hasEnemyCapital
    ? [
        {
          id: 'shields',
          label: 'Shield Generator',
          effectText: 'Drops deflectors (+30% hull DMG)',
          hp: hpBase,
          maxHp: hpBase,
          destroyed: false,
          relX: -0.04,
          relY: -0.34,
        },
        {
          id: 'turbolasers',
          label: 'Heavy Turbolasers',
          effectText: 'Halves enemy broadside fire rate',
          hp: Math.round(hpBase * 1.05),
          maxHp: Math.round(hpBase * 1.05),
          destroyed: false,
          relX: -0.32,
          relY: 0,
        },
        {
          id: 'hangar',
          label: 'Hangar Bay',
          effectText: 'Stops enemy fighter launches',
          hp: Math.round(hpBase * 0.9),
          maxHp: Math.round(hpBase * 0.9),
          destroyed: false,
          relX: 0.02,
          relY: 0.32,
        },
        {
          id: 'engines',
          label: 'Ion Engines',
          effectText: 'Immobilizes enemy flagship',
          hp: Math.round(hpBase * 0.85),
          maxHp: Math.round(hpBase * 0.85),
          destroyed: false,
          relX: 0.34,
          relY: 0.02,
        },
      ]
    : [];

  if (enemyInterdictor || options?.blockadeMode === 'break_blockade') {
    enemyHardpoints.push({
      id: 'gravity_well',
      label: 'Gravity Well Projector',
      effectText: 'Lifts hyperspace blockade',
      hp: Math.round(hpBase * 0.95),
      maxHp: Math.round(hpBase * 0.95),
      destroyed: false,
      relX: 0.06,
      relY: -0.02,
    });
  }

  const reinforcementCatalog: SpaceRtsReinforcementOption[] = [
    {
      unitClass: 'fighter',
      name: lore.allied.starfighter,
      role: 'Anti-Fighter Interceptor',
      cpCost: 30,
      popCost: 1,
    },
    {
      unitClass: 'bomber',
      name: lore.allied.bomber,
      role: 'Hardpoint Torpedoes (2×)',
      cpCost: 40,
      popCost: 2,
    },
    {
      unitClass: 'corvette',
      name: lore.allied.corvette,
      role: 'Flak Point-Defense Screen',
      cpCost: 50,
      popCost: 2,
    },
    {
      unitClass: 'frigate',
      name: lore.allied.frigate,
      role: 'Heavy Broadside Escort',
      cpCost: 70,
      popCost: 3,
    },
  ];

  if (oob.canCallCapitalReinforcement) {
    reinforcementCatalog.push({
      unitClass: 'capital',
      name: lore.allied.capitalShip,
      role: 'Line-of-Battle Warship',
      cpCost: 110,
      popCost: 5,
    });
  }

  const units = [...alliedUnits, ...enemyUnits];
  const initialSelected = alliedUnits
    .filter((u) => !u.isFlagship || alliedUnits.length === 1)
    .map((u) => u.id);
  const popUsed = alliedUnits.reduce((sum, u) => sum + getPopCost(u.unitClass), 0);
  const popCap = Math.max(oob.popCap, options?.customPopCap ?? 0, popUsed + 6);

  const relayOwners: Record<string, 'allied' | 'enemy' | 'neutral'> = {};
  const pylonCooldowns: Record<string, number> = {};
  for (const z of selectedMap.zones) {
    if (z.kind === 'relay') relayOwners[z.id] = 'neutral';
    if (z.kind === 'defense_pylon') pylonCooldowns[z.id] = 2.4;
  }

  const allyLead = getFlagshipUnit(alliedUnits, 'allied');
  const gwRadius = 470;
  const gwActive = Boolean(enemyInterdictor && options?.blockadeMode === 'break_blockade');
  const hyperspaceLocked = Boolean(
    gwActive &&
      enemyInterdictor &&
      allyLead &&
      Math.hypot(allyLead.x - enemyInterdictor.x, allyLead.y - enemyInterdictor.y) <= gwRadius
  );

  const blockade: HyperdriveBlockadeState | undefined = options?.blockadeMode
    ? {
        mode: options.blockadeMode,
        interdictorUnitId: enemyInterdictor?.id ?? null,
        alliedInterdictorUnitId: options.alliedInterdictorUnitId ?? null,
        gravityWellX: enemyInterdictor?.x ?? RTS_WORLD_W - 156,
        gravityWellY: enemyInterdictor?.y ?? RTS_WORLD_H * 0.5,
        gravityWellRadius: gwRadius,
        gravityWellActive: gwActive,
        hyperspaceLocked,
        alliedOverloadCooldown: 0,
        alliedOverloadMaxCooldown: 24,
        alliedOverloadTimer: 0,
      }
    : undefined;

  const wingCommand: WingCommandState | undefined =
    options?.wingReserves !== undefined
      ? {
          wingStance: 'intercept',
          hangarReserves: Math.max(0, options.wingReserves),
          maxReserves: Math.max(options.wingReserves, options.wingMaxReserves ?? options.wingReserves),
          scrambleCooldown: 0,
          scrambleMaxCooldown: 10,
          interceptorsLaunched: 0,
          torpedoesIntercepted: 0,
        }
      : undefined;

  const echelonLabel = options?.customEchelonLabel ?? oob.echelonLabel;

  return {
    width: RTS_WORLD_W,
    height: RTS_WORLD_H,
    mapId: selectedMap.id,
    mapName: selectedMap.name,
    mapBiome: selectedMap.biome,
    mapTacticalSummary: selectedMap.tacticalSummary,
    mapZones: selectedMap.zones,
    relayOwners,
    pylonCooldowns,
    rankTier: oob.rankTier,
    difficulty,
    echelonLabel,
    formation: 'wedge',
    elapsed: 0,
    paused: Boolean(options?.startPaused),
    pauseReason: options?.startPaused
      ? 'OPENING TACTICAL PAUSE — Review fleet positions, lock targets, then tap Resume.'
      : null,
    autoPauseOnAlerts: Boolean(options?.autoPauseOnAlerts),
    flagshipLowShieldAlerted: false,
    speedMultiplier: options?.initialSpeed ?? 1,
    incomingAlerts: [],
    activeAcePerkNames: ace?.activePerkNames ? [...ace.activePerkNames] : [],
    aceDamageMult: aceDmgMult,
    aceHardpointMult: aceHardpointMult,
    aceCpRateBonus: ace?.cpRateBonus ?? 0,
    powerMode: 'balanced',
    commandPoints: options?.customStartingCp ?? oob.startingCommandPoints,
    maxCommandPoints: options?.customMaxCp ?? oob.maxCommandPoints,
    popUsed,
    popCap,
    units,
    projectiles: [],
    enemyHardpoints,
    selectedUnitIds: initialSelected,
    focusedHardpointId: 'shields',
    barrageCooldown: 0,
    barrageMaxCooldown: Math.max(8, Math.round(14 * aceCooldownScale)),
    ionCooldown: 0,
    ionMaxCooldown: Math.max(
      7,
      Math.round(
        18 *
          (options?.ionCooldownScale ?? 1) *
          (1 - Math.min(0.35, (mods?.ionDisableBonusPct ?? 0) * 0.01)) *
          aceCooldownScale
      )
    ),
    torpedoRunCooldown: 0,
    torpedoRunMaxCooldown: Math.max(
      8,
      Math.round(
        16 *
          (1 - Math.min(0.35, (mods?.hardpointBreachPct ?? 0) * 0.01)) *
          aceCooldownScale
      )
    ),
    shieldOverchargeCooldown: 0,
    shieldOverchargeMaxCooldown: Math.max(
      12,
      Math.round(
        diffCfg.shieldOverchargeBaseCooldown *
          (1 - Math.min(0.35, ((mods?.shieldRegenBonusPct ?? 0) + (ace?.shieldRegenPct ?? 0)) * 0.008)) *
          aceCooldownScale
      )
    ),
    enemyHangarTimer: diffCfg.enemyHangarInterval * 1.15,
    enemyReinforceTimer: 21.0,
    enemyReinforcementsLeft: diffCfg.enemyReinforceCount,
    enemyBroadsideTimer: diffCfg.enemyBroadsideCooldown * 1.25,
    finished: false,
    won: false,
    totalDamageDealt: 0,
    totalDamageTaken: 0,
    totalShieldsRestored: 0,
    hardpointsDestroyed: 0,
    enemyShipsDestroyed: 0,
    alliedShipsLost: 0,
    highestSingleHit: 0,
    lastCallout: options?.startPaused
      ? `${echelonLabel} ready in Tactical Pause — select a hardpoint or plot moves, then Resume!`
      : `${echelonLabel} deployed! Use Task-Force groups or tap space to maneuver.`,
    pendingEvents: [],
    reinforcementCatalog,
    wingCommand,
    blockade,
  };
}
