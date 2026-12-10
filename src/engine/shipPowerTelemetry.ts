import type {
  HyperlaneRouteId,
  ShipReactorFocus,
  ShipShieldModuleDef,
  ShipWeaponModuleDef,
  StarshipData,
} from './types';

export interface ShipPowerBusReading {
  key: 'weapons' | 'shields' | 'engines';
  label: string;
  pct: number;
  megawatts: number;
  stateLabel: string;
  active: boolean;
  overcharged: boolean;
}

export interface ShipPowerAllocationSnapshot {
  focus: ShipReactorFocus;
  totalOutputMw: number;
  weapons: ShipPowerBusReading;
  shields: ShipPowerBusReading;
  engines: ShipPowerBusReading;
}

export interface ShipBayStatusTelemetry {
  bayNumber: 1 | 2;
  category: 'weapon' | 'shield';
  armed: boolean;
  statusCode: 'overcharged' | 'armed' | 'standby';
  statusLabel: string;
  cycleTag: string;
  chargePct: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export const SHIP_REACTOR_FOCUS_MODES: readonly {
  id: ShipReactorFocus;
  label: string;
  bonusSummary: string;
}[] = [
  {
    id: 'balanced',
    label: 'Balanced',
    bonusSummary: 'Even reactor split across batteries, deflectors, and sublight drives',
  },
  {
    id: 'weapons',
    label: 'Weapons',
    bonusSummary: '+4 Firepower · +3 Space Combat · +5% Encounter Strike',
  },
  {
    id: 'shields',
    label: 'Shields',
    bonusSummary: '+10 Shield Cap · +3% Mitigation · +8% Shield Regen',
  },
  {
    id: 'engines',
    label: 'Engines',
    bonusSummary: '-10% Jump Fuel Fare · -5% Patrol Interdiction Risk',
  },
];

export function computeShipPowerAllocation(params: {
  weaponModules: ShipWeaponModuleDef[];
  shieldModules: ShipShieldModuleDef[];
  ship?: StarshipData | null;
  routeId?: HyperlaneRouteId;
  reactorFocus?: ShipReactorFocus | null;
}): ShipPowerAllocationSnapshot {
  const focus: ShipReactorFocus = params.reactorFocus ?? 'balanced';
  const shipCombat = params.ship?.combat_rating ?? 40;
  const hyperRating = params.ship?.hyperdrive_rating ?? 2.0;

  const weaponDraw = params.weaponModules.reduce(
    (sum, w) => sum + 14 + w.firepowerBonus * 2.1 + w.spaceCombatBonus * 1.4,
    0
  );
  const shieldDraw = params.shieldModules.reduce(
    (sum, s) => sum + 14 + s.shieldCapacityBonus * 0.65 + s.mitigationPct * 1.5,
    0
  );

  // Baseline hull power buses
  let rawWeapons = 18 + Math.round(shipCombat * 0.25) + weaponDraw;
  let rawShields = 20 + Math.round(shipCombat * 0.2) + shieldDraw;
  let rawEngines =
    24 +
    Math.max(6, Math.round((4 - Math.min(3.5, hyperRating)) * 7)) +
    (params.routeId === 'shadow_run' ? 12 : params.routeId === 'rim_shortcut' ? 7 : 2);

  if (focus === 'weapons') {
    rawWeapons *= 1.42;
    rawShields *= 0.84;
    rawEngines *= 0.82;
  } else if (focus === 'shields') {
    rawShields *= 1.42;
    rawWeapons *= 0.84;
    rawEngines *= 0.82;
  } else if (focus === 'engines') {
    rawEngines *= 1.48;
    rawWeapons *= 0.82;
    rawShields *= 0.84;
  }

  const totalRaw = Math.max(1, rawWeapons + rawShields + rawEngines);
  let weaponsPct = clamp((rawWeapons / totalRaw) * 100, 12, 74);
  let shieldsPct = clamp((rawShields / totalRaw) * 100, 12, 74);
  let enginesPct = Math.max(10, 100 - weaponsPct - shieldsPct);

  // Re-normalize rounding remainder cleanly to sum strictly to 100
  const diff = 100 - (weaponsPct + shieldsPct + enginesPct);
  if (diff !== 0) {
    if (focus === 'shields') shieldsPct += diff;
    else if (focus === 'engines') enginesPct += diff;
    else weaponsPct += diff;
  }

  const totalOutputMw = Math.round(
    110 + shipCombat * 0.9 + params.weaponModules.length * 28 + params.shieldModules.length * 24
  );

  const hasWeapons = params.weaponModules.length > 0;
  const hasShields = params.shieldModules.length > 0;

  return {
    focus,
    totalOutputMw,
    weapons: {
      key: 'weapons',
      label: 'Weapons Bus',
      pct: weaponsPct,
      megawatts: Math.round((totalOutputMw * weaponsPct) / 100),
      stateLabel:
        focus === 'weapons'
          ? 'Overcharged'
          : hasWeapons
            ? 'Batteries Hot'
            : 'Hull Mounts',
      active: true,
      overcharged: focus === 'weapons',
    },
    shields: {
      key: 'shields',
      label: 'Deflector Grid',
      pct: shieldsPct,
      megawatts: Math.round((totalOutputMw * shieldsPct) / 100),
      stateLabel:
        focus === 'shields'
          ? 'Reinforced'
          : hasShields
            ? 'Emitters Up'
            : 'Baseline Screen',
      active: true,
      overcharged: focus === 'shields',
    },
    engines: {
      key: 'engines',
      label: 'Sublight & Hyper',
      pct: enginesPct,
      megawatts: Math.round((totalOutputMw * enginesPct) / 100),
      stateLabel:
        focus === 'engines'
          ? 'Overdrive'
          : params.routeId === 'shadow_run'
            ? 'Dark Vector'
            : 'Nav Ready',
      active: true,
      overcharged: focus === 'engines',
    },
  };
}

export function computeWeaponBayTelemetry(
  slotIndex: 0 | 1,
  moduleDef: ShipWeaponModuleDef | null | undefined,
  reactorFocus?: ShipReactorFocus | null
): ShipBayStatusTelemetry {
  const bayNumber: 1 | 2 = slotIndex === 0 ? 1 : 2;
  if (!moduleDef) {
    return {
      bayNumber,
      category: 'weapon',
      armed: false,
      statusCode: 'standby',
      statusLabel: 'Standby · Empty',
      cycleTag: 'Unmounted',
      chargePct: 0,
    };
  }

  const focus: ShipReactorFocus = reactorFocus ?? 'balanced';
  const overcharged = focus === 'weapons';
  const baseCharge = 68 + moduleDef.firepowerBonus * 1.4;
  const focusShift = focus === 'weapons' ? 14 : focus === 'balanced' ? 4 : -8;
  const chargePct = clamp(baseCharge + focusShift, 48, 100);

  let cycleTag = 'Laser Battery';
  if (moduleDef.ionDisableBonusPct >= 10) cycleTag = 'Ion Pulse';
  else if (moduleDef.hardpointBreachPct >= 15) cycleTag = 'Warhead Pod';
  else if (moduleDef.firepowerBonus >= 15) cycleTag = 'Heavy Flak';
  else if (moduleDef.firepowerBonus >= 11) cycleTag = 'Quad Turret';

  return {
    bayNumber,
    category: 'weapon',
    armed: true,
    statusCode: overcharged ? 'overcharged' : 'armed',
    statusLabel: overcharged ? 'Overcharged' : 'Armed · Online',
    cycleTag,
    chargePct,
  };
}

export function computeShieldBayTelemetry(
  slotIndex: 0 | 1,
  moduleDef: ShipShieldModuleDef | null | undefined,
  reactorFocus?: ShipReactorFocus | null
): ShipBayStatusTelemetry {
  const bayNumber: 1 | 2 = slotIndex === 0 ? 1 : 2;
  if (!moduleDef) {
    return {
      bayNumber,
      category: 'shield',
      armed: false,
      statusCode: 'standby',
      statusLabel: 'Offline · Empty',
      cycleTag: 'No Emitter',
      chargePct: 0,
    };
  }

  const focus: ShipReactorFocus = reactorFocus ?? 'balanced';
  const overcharged = focus === 'shields';
  const baseCharge = 66 + moduleDef.shieldCapacityBonus * 0.7;
  const focusShift = focus === 'shields' ? 14 : focus === 'balanced' ? 4 : -8;
  const chargePct = clamp(baseCharge + focusShift, 48, 100);

  let cycleTag = 'Ray Screen';
  if (moduleDef.encounterChanceDelta < 0) cycleTag = 'Thermal Cloak';
  else if (moduleDef.shieldRegenBonusPct >= 18) cycleTag = 'Redundant Array';
  else if (moduleDef.hullIntegrityBonus >= 15) cycleTag = 'Beskar Plating';
  else if (moduleDef.annualHealthDelta > 0) cycleTag = 'Shunt Bank';

  return {
    bayNumber,
    category: 'shield',
    armed: true,
    statusCode: overcharged ? 'overcharged' : 'armed',
    statusLabel: overcharged ? 'Reinforced' : 'Deflectors Up',
    cycleTag,
    chargePct,
  };
}
