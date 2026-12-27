import type { RngFn } from './enginePrimitives';
import { clampRange as clamp } from './limits';
import { spendActionPoint } from './actionPoints';
import { bactaRecoveryNote } from './bactaRecovery';
import shipOpsJson from '../data/ship_operations.json';
import { makeMonotonicChronicleId } from './chronicleIds';
import { applyScaledStatMods, enforceAttributeHardCaps } from './statGrowth';
import type {
  CharacterState,
  ShipDutyStationDef,
  ShipDutyStationId,
  ShipErrandDef,
  ShipInteriorState,
  ShipRoomId,
  ShipRoomUpgradeDef,
  ShipTrophyRecord,
} from './types';

interface ShipOperationsCatalogFile {
  roomUpgrades: ShipRoomUpgradeDef[];
  dutyStations: ShipDutyStationDef[];
  errands: ShipErrandDef[];
}

const SHIP_OPS_CATALOG = shipOpsJson as ShipOperationsCatalogFile;

export const SHIP_ROOM_UPGRADES: ShipRoomUpgradeDef[] = SHIP_OPS_CATALOG.roomUpgrades;
export const SHIP_DUTY_STATIONS: ShipDutyStationDef[] = SHIP_OPS_CATALOG.dutyStations;
export const SHIP_ERRANDS: ShipErrandDef[] = SHIP_OPS_CATALOG.errands;

export interface ShipRoomBlueprint {
  id: ShipRoomId;
  title: string;
  deckLabel: string;
  actionLabel: string;
  description: string;
  accentHex: string;
}

export const SHIP_ROOM_BLUEPRINTS: ShipRoomBlueprint[] = [
  {
    id: 'cockpit',
    title: 'Forward Cockpit',
    deckLabel: 'Deck 01 · Astrogation',
    actionLabel: 'Plot Hyperlane Shortcuts',
    description: 'Calibrate navicomputer vectors, scan local transponders, and check hyperspace lanes.',
    accentHex: '#38BDF8',
  },
  {
    id: 'holotable',
    title: 'Crew Lounge & Dejarik Table',
    deckLabel: 'Deck 01 · Commons',
    actionLabel: 'Play Dejarik & Crew Briefing',
    description: 'Challenge companions at holographic dejarik and share stories over caf and corellian ale.',
    accentHex: '#E0A43E',
  },
  {
    id: 'engineering',
    title: 'Hyperdrive Engineering',
    deckLabel: 'Deck 02 · Reactor Core',
    actionLabel: 'Overclock Hyperdrive Coils',
    description: 'Tune motivator coils, silence rattles in the sublight vents, and boost starship reliability.',
    accentHex: '#F97316',
  },
  {
    id: 'medbay',
    title: 'Bacta Med-Bay',
    deckLabel: 'Deck 02 · Medical',
    actionLabel: 'Run Bacta Treatment',
    description: 'Clear an active injury and restore Health and Morale once per year.',
    accentHex: '#3FA372',
  },
  {
    id: 'quarters',
    title: "Captain's Quarters & Trophy Wall",
    deckLabel: 'Deck 01 · Private',
    actionLabel: 'Reflect on Legacy Relics',
    description: 'Inspect holocrons, defeated nemesis emblems, and trophies mounted along the bulkhead.',
    accentHex: '#A78BFA',
  },
  {
    id: 'cargo_hold',
    title: 'Armory & Smuggler Hold',
    deckLabel: 'Deck 03 · Lower Bay',
    actionLabel: 'Audit Secret Compartments',
    description: 'Check shielded floor panels, service blasters, and verify off-ledger salvage crates.',
    accentHex: '#F472B6',
  },
];

function formatPlanetLabel(planetId: string): string {
  return planetId
    .split(/[_-]/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

export function deriveSyncedShipTrophies(state: CharacterState): ShipTrophyRecord[] {
  const trophies: ShipTrophyRecord[] = [];
  const planetName = formatPlanetLabel(state.currentPlanetId);

  const forgedSaber = (state.expansionState?.forgedArsenal ?? []).find(
    (item) => item.category === 'lightsaber'
  );
  if (forgedSaber) {
    trophies.push({
      id: 'trophy_saber',
      title: `${forgedSaber.customName} Hilt Rack`,
      origin: `Forged on ${planetName}`,
      yearEarned: forgedSaber.forgedYear ?? state.currentYear,
      accentHex: '#38BDF8',
    });
  }

  if (state.beskarArmorForge) {
    trophies.push({
      id: 'trophy_beskar',
      title: `Clan ${state.beskarArmorForge.signetId ?? state.dynastyName ?? 'Mandalore'} Pauldron`,
      origin: 'Forged in pure Beskar',
      yearEarned: state.currentYear,
      accentHex: '#E0A43E',
    });
  }

  const defeatedCount = state.shadowRivals?.totalRivalsDefeated ?? 0;
  if (defeatedCount > 0) {
    trophies.push({
      id: 'trophy_nemesis',
      title: `Shadow Nemesis Signet (${defeatedCount} Defeated)`,
      origin: 'Claimed in Tactical Showdowns',
      yearEarned: state.currentYear,
      accentHex: '#EF4444',
    });
  }

  if (state.legacyInstitution) {
    trophies.push({
      id: 'trophy_institution',
      title: `${state.legacyInstitution.name} Charter Seal`,
      origin: state.legacyInstitution.planetName,
      yearEarned: state.legacyInstitution.foundedYear,
      accentHex: '#A78BFA',
    });
  }

  const divergenceCount = state.canonDivergences?.length ?? 0;
  if (divergenceCount > 0 || (state.divergenceEngine?.divergenceIndex ?? 0) >= 25) {
    trophies.push({
      id: 'trophy_divergence',
      title: `Chronicle Prism: ${state.divergenceEngine?.timelineBranchTitle ?? 'Divergent Axis'}`,
      origin: `Divergence Index ${state.divergenceEngine?.divergenceIndex ?? 25}%`,
      yearEarned: state.currentYear,
      accentHex: '#7DD3FC',
    });
  }

  const heirlooms = state.sagaExpansion?.livingHeirlooms ?? [];
  for (const h of heirlooms.slice(0, 3)) {
    trophies.push({
      id: `trophy_relic_${h.id}`,
      title: h.customName,
      origin: `Living Heirloom · Tier ${h.tier}`,
      yearEarned: state.currentYear,
      accentHex: '#F59E0B',
    });
  }

  if (trophies.length === 0) {
    trophies.push({
      id: 'trophy_compass',
      title: 'Weathered Astrogation Star-Chart',
      origin: `First departure from ${planetName}`,
      yearEarned: state.currentYear,
      accentHex: '#94A3B8',
    });
  }

  return trophies;
}

export function ensureShipInteriorState(state: CharacterState): ShipInteriorState {
  const existing = state.shipInterior;
  const syncedTrophies = deriveSyncedShipTrophies(state);
  return {
    cabinLight: existing?.cabinLight === 'aurora' || existing?.cabinLight === 'midnight' ? existing.cabinLight : 'amber',
    displayTrophy: syncedTrophies.find(t => t.id === existing?.displayTrophy)?.id,
    activeRoomId: existing?.activeRoomId ?? 'holotable',
    lastRoomActionYear: existing?.lastRoomActionYear ? { ...existing.lastRoomActionYear } : {},
    trophies: syncedTrophies,
    dejarikWins: existing?.dejarikWins ?? 0,
    hyperdriveTunedYear: existing?.hyperdriveTunedYear ?? null,
    roomTiers: existing?.roomTiers ? { ...existing.roomTiers } : {},
    dutyStations: existing?.dutyStations ? { ...existing.dutyStations } : {},
    lastErrandYear: existing?.lastErrandYear ?? null,
    errandsCompleted: existing?.errandsCompleted ?? 0,
    lastErrandSummary: existing?.lastErrandSummary ?? null,
  };
}

export function getShipRoomTier(state: CharacterState, roomId: ShipRoomId): 1 | 2 | 3 {
  const t = state.shipInterior?.roomTiers?.[roomId];
  return t === 2 || t === 3 ? t : 1;
}

export interface AssignableCrewOption {
  id: string;
  name: string;
  roleLabel: string;
}

export function getAssignableShipRoster(state: CharacterState): AssignableCrewOption[] {
  const options: AssignableCrewOption[] = [];
  for (const c of state.shipCrew ?? []) {
    options.push({ id: `crew:${c.id}`, name: c.name, roleLabel: c.role });
  }
  for (const rel of state.relationships ?? []) {
    if (rel.alive === false || rel.detained) continue;
    if (rel.married || rel.affinity >= 65 || /\b(apprentice|companion|ally)\b/i.test(rel.role)) {
      options.push({ id: `rel:${rel.id}`, name: rel.name, roleLabel: rel.role });
    }
  }
  if (state.mentorship?.apprentice && state.mentorship.apprentice.status === 'training') {
    options.push({
      id: `app:${state.mentorship.apprentice.id}`,
      name: state.mentorship.apprentice.name,
      roleLabel: 'Apprentice',
    });
  }
  return options;
}

export function getShipDeckOperationalBonuses(state: CharacterState): {
  errandYieldMult: number;
  errandSafetyBonus: number;
  annualHealthBonus: number;
  annualMoraleBonus: number;
  annualHeatReduction: number;
  cargoHoldBonus: number;
  staffedStationCount: number;
} {
  const interior = ensureShipInteriorState(state);
  const cockpitTier = getShipRoomTier(state, 'cockpit');
  const holoTier = getShipRoomTier(state, 'holotable');
  const engTier = getShipRoomTier(state, 'engineering');
  const medTier = getShipRoomTier(state, 'medbay');
  const quartersTier = getShipRoomTier(state, 'quarters');
  const cargoTier = getShipRoomTier(state, 'cargo_hold');

  const stations = interior.dutyStations ?? {};
  const rosterIds = new Set(getAssignableShipRoster(state).map((r) => r.id));
  const staffedCount = Object.values(stations).filter((id) => Boolean(id && rosterIds.has(id))).length;

  const pilotStaffed = Boolean(stations.pilot && rosterIds.has(stations.pilot));
  const engStaffed = Boolean(stations.chief_engineer && rosterIds.has(stations.chief_engineer));
  const medStaffed = Boolean(stations.ship_medic && rosterIds.has(stations.ship_medic));
  const qmStaffed = Boolean(stations.quartermaster && rosterIds.has(stations.quartermaster));
  const gunnerStaffed = Boolean(stations.gunner && rosterIds.has(stations.gunner));

  const errandYieldMult =
    1 +
    (cockpitTier === 3 ? 0.22 : cockpitTier === 2 ? 0.1 : 0) +
    (cargoTier === 3 ? 0.18 : 0) +
    (qmStaffed ? 0.12 : 0) +
    (pilotStaffed ? 0.08 : 0);

  const errandSafetyBonus =
    (engTier === 3 ? 0.25 : engTier === 2 ? 0.12 : 0) +
    (engStaffed ? 0.12 : 0) +
    (gunnerStaffed ? 0.12 : 0);

  const annualHealthBonus =
    (medTier === 3 ? 5 : medTier === 2 ? 2 : 0) + (medStaffed ? 2 : 0);
  const annualMoraleBonus =
    (holoTier === 3 ? 4 : holoTier === 2 ? 2 : 0) +
    (quartersTier === 3 ? 3 : quartersTier === 2 ? 1 : 0) +
    (qmStaffed ? 2 : 0);
  const annualHeatReduction =
    (cockpitTier === 3 ? 3 : 0) + (cargoTier >= 2 ? 2 : 0);
  const cargoHoldBonus = cargoTier === 3 ? 10 : cargoTier === 2 ? 4 : 0;

  return {
    errandYieldMult,
    errandSafetyBonus,
    annualHealthBonus,
    annualMoraleBonus,
    annualHeatReduction,
    cargoHoldBonus,
    staffedStationCount: staffedCount,
  };
}

export interface ShipConquestReadinessBonuses {
  rtsFleetAttackPct: number;
  rtsFleetDefensePct: number;
  rtsIonCooldownScale: number;
  xcomAimBonus: number;
  xcomHpBonus: number;
  xcomDamageBonus: number;
  xcomExtraMedkits: number;
  xcomExtraGrenades: number;
  staffedStationsCount: number;
  upgradedRoomsCount: number;
}

export function getShipConquestReadinessBonuses(state: CharacterState): ShipConquestReadinessBonuses {
  if ((state.ownedStarshipIds ?? []).length === 0) {
    return {
      rtsFleetAttackPct: 0,
      rtsFleetDefensePct: 0,
      rtsIonCooldownScale: 1,
      xcomAimBonus: 0,
      xcomHpBonus: 0,
      xcomDamageBonus: 0,
      xcomExtraMedkits: 0,
      xcomExtraGrenades: 0,
      staffedStationsCount: 0,
      upgradedRoomsCount: 0,
    };
  }

  const interior = ensureShipInteriorState(state);
  const cockpitTier = getShipRoomTier(state, 'cockpit');
  const holoTier = getShipRoomTier(state, 'holotable');
  const engTier = getShipRoomTier(state, 'engineering');
  const medTier = getShipRoomTier(state, 'medbay');
  const quartersTier = getShipRoomTier(state, 'quarters');
  const cargoTier = getShipRoomTier(state, 'cargo_hold');

  const upgradedRoomsCount = [cockpitTier, holoTier, engTier, medTier, quartersTier, cargoTier].filter(
    (t) => t >= 2
  ).length;

  const stations = interior.dutyStations ?? {};
  const rosterIds = new Set(getAssignableShipRoster(state).map((r) => r.id));
  const pilotStaffed = Boolean(stations.pilot && rosterIds.has(stations.pilot));
  const engStaffed = Boolean(stations.chief_engineer && rosterIds.has(stations.chief_engineer));
  const medStaffed = Boolean(stations.ship_medic && rosterIds.has(stations.ship_medic));
  const qmStaffed = Boolean(stations.quartermaster && rosterIds.has(stations.quartermaster));
  const gunnerStaffed = Boolean(stations.gunner && rosterIds.has(stations.gunner));

  const staffedStationsCount = [
    pilotStaffed,
    engStaffed,
    medStaffed,
    qmStaffed,
    gunnerStaffed,
  ].filter(Boolean).length;

  return {
    rtsFleetAttackPct: (cockpitTier - 1) * 4 + (gunnerStaffed ? 6 : 0) + (pilotStaffed ? 4 : 0),
    rtsFleetDefensePct: (engTier - 1) * 4 + (engStaffed ? 6 : 0),
    rtsIonCooldownScale:
      cockpitTier === 3 && pilotStaffed ? 0.85 : cockpitTier >= 2 || pilotStaffed ? 0.92 : 1,
    xcomAimBonus: (cockpitTier - 1) * 3 + (holoTier - 1) * 2 + (gunnerStaffed ? 4 : 0),
    xcomHpBonus: (medTier - 1) * 2 + (medStaffed ? 2 : 0),
    xcomDamageBonus: (cargoTier === 3 ? 2 : cargoTier === 2 ? 1 : 0) + (qmStaffed ? 1 : 0),
    xcomExtraMedkits: medTier === 3 || medStaffed ? 1 : 0,
    xcomExtraGrenades: cargoTier === 3 && gunnerStaffed ? 1 : 0,
    staffedStationsCount,
    upgradedRoomsCount,
  };
}

export function upgradeShipRoom(
  state: CharacterState,
  roomId: ShipRoomId
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if ((state.ownedStarshipIds ?? []).length === 0) {
    return { state, success: false, message: 'Acquire a personal starship before refitting deck rooms.' };
  }

  const interior = ensureShipInteriorState(state);
  const currentTier = getShipRoomTier(state, roomId);
  if (currentTier >= 3) {
    return { state, success: false, message: 'This deck compartment is already at Tier III.' };
  }
  const upgradeDef = SHIP_ROOM_UPGRADES.find((u) => u.roomId === roomId);
  if (!upgradeDef) return { state, success: false, message: 'Room upgrade blueprint unavailable.' };

  const nextTier = (currentTier + 1) as 2 | 3;
  const cost = upgradeDef.upgradeCosts[currentTier as 1 | 2];
  if (state.credits < cost) {
    return {
      state,
      success: false,
      message: `Need ${cost.toLocaleString()} cr to upgrade to ${upgradeDef.tierNames[nextTier - 1]}.`,
    };
  }

  const nextRoomName = upgradeDef.tierNames[nextTier - 1];
  return {
    success: true,
    message: `Upgraded compartment to ${nextRoomName}!`,
    state: {
      ...state,
      credits: state.credits - cost,
      shipInterior: {
        ...interior,
        roomTiers: {
          ...(interior.roomTiers ?? {}),
          [roomId]: nextTier,
        },
      },
      chronicle: [
        {
          id: makeMonotonicChronicleId('ship_upg', state.currentYear, state.age, state.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: 'life' as const,
          title: `Starship Refit: ${nextRoomName}`,
          body: `Installed Tier ${nextTier} upgrades for ${cost.toLocaleString()} cr (${upgradeDef.passiveSummaries[nextTier - 1]}).`,
        },
        ...state.chronicle,
      ].slice(0, 150),
    },
  };
}

export function assignCrewDutyStation(
  state: CharacterState,
  stationId: ShipDutyStationId,
  assigneeId: string | null
): { state: CharacterState; success: boolean; message: string } {
  const interior = ensureShipInteriorState(state);
  const station = SHIP_DUTY_STATIONS.find((s) => s.id === stationId);
  if (!station) return { state, success: false, message: 'Duty station not found.' };

  const nextStations = { ...(interior.dutyStations ?? {}) };
  if (!assigneeId) {
    delete nextStations[stationId];
    return {
      success: true,
      message: `Cleared ${station.title} assignment.`,
      state: {
        ...state,
        shipInterior: {
          ...interior,
          dutyStations: nextStations,
        },
      },
    };
  }

  const roster = getAssignableShipRoster(state);
  const assignee = roster.find((r) => r.id === assigneeId);
  if (!assignee) return { state, success: false, message: 'Crew or companion not available on manifest.' };

  nextStations[stationId] = assignee.id;
  return {
    success: true,
    message: `Assigned ${assignee.name} as ${station.title}.`,
    state: {
      ...state,
      shipInterior: {
        ...interior,
        dutyStations: nextStations,
      },
    },
  };
}

export function launchShipErrand(
  state: CharacterState,
  errandId: string,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot fly ship errands while detained.' };
  if ((state.ownedStarshipIds ?? []).length === 0) {
    return { state, success: false, message: 'Acquire a personal starship to dispatch ship errands.' };
  }

  const interior = ensureShipInteriorState(state);
  if (interior.lastErrandYear === state.currentYear) {
    return { state, success: false, message: 'Already completed a ship errand this year.' };
  }

  const errand = SHIP_ERRANDS.find((e) => e.id === errandId);
  if (!errand) return { state, success: false, message: 'Ship errand not found.' };
  if (state.credits < errand.costCredits) {
    return {
      state,
      success: false,
      message: `Fuel & clearance fees require ${errand.costCredits.toLocaleString()} cr.`,
    };
  }
  const apSpend = spendActionPoint(state, `ship_errand:${errand.id}`, errand.apCost);
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message };
  }

  const bonuses = getShipDeckOperationalBonuses(state);
  const hazardThreshold =
    errand.riskLevel === 'high' ? 0.42 : errand.riskLevel === 'medium' ? 0.22 : 0.08;
  const effectiveHazard = Math.max(0.02, hazardThreshold - bonuses.errandSafetyBonus * 0.65);
  const hitSnag = rng() < effectiveHazard;

  const basePayout =
    errand.rewardCreditsMin +
    Math.round(rng() * (errand.rewardCreditsMax - errand.rewardCreditsMin));
  const scaledPayout = Math.round(
    basePayout * bonuses.errandYieldMult * (hitSnag ? 0.72 : 1.0)
  );
  const netHealth = hitSnag ? errand.healthDelta - 4 : Math.max(0, errand.healthDelta);
  const netHeat = Math.max(0, errand.heatDelta + (hitSnag && errand.riskLevel === 'high' ? 4 : 0));

  const scaled = applyScaledStatMods(apSpend.state, {
    morale: errand.moraleDelta,
    health: netHealth,
    intellect: errand.id === 'salvage_sweep' ? 1 : 0,
    combat: errand.id === 'contraband_sweep' || errand.id === 'distress_beacon' ? 1 : 0,
  });

  const outcomeSummary = hitSnag
    ? `${errand.title} hit orbital turbulence (+${scaledPayout.toLocaleString()} cr earned, minor hull wear).`
    : `${errand.title} completed cleanly (+${scaledPayout.toLocaleString()} cr, +${errand.meritDelta} Merit).`;

  return {
    success: true,
    message: outcomeSummary,
    state: enforceAttributeHardCaps({
      ...apSpend.state,
      credits: state.credits - errand.costCredits + scaledPayout,
      galactic_heat: clamp((state.galactic_heat ?? 0) + netHeat, 0, 100),
      promotionMerit: clamp((state.promotionMerit ?? 0) + errand.meritDelta, 0, 100),
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      annualStatGains: scaled.annualStatGains,
      shipInterior: {
        ...interior,
        lastErrandYear: state.currentYear,
        errandsCompleted: (interior.errandsCompleted ?? 0) + 1,
        lastErrandSummary: outcomeSummary,
      },
      chronicle: [
        {
          id: makeMonotonicChronicleId('ship_err', state.currentYear, state.age, state.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: hitSnag ? ('warning' as const) : ('life' as const),
          title: `Ship Errand: ${errand.title}`,
          body: outcomeSummary,
        },
        ...state.chronicle,
      ].slice(0, 150),
    }),
  };
}

export function tickAnnualShipOperations(state: CharacterState): CharacterState {
  if (!state.alive || (state.ownedStarshipIds ?? []).length === 0 || !state.shipInterior) {
    return state;
  }
  const bonuses = getShipDeckOperationalBonuses(state);
  if (
    bonuses.annualHealthBonus === 0 &&
    bonuses.annualMoraleBonus === 0 &&
    bonuses.annualHeatReduction === 0
  ) {
    return state;
  }
  const interior = ensureShipInteriorState(state);
  return {
    ...state,
    galactic_heat: Math.max(0, (state.galactic_heat ?? 0) - bonuses.annualHeatReduction),
    stats: {
      ...state.stats,
      health: clamp(state.stats.health + bonuses.annualHealthBonus, 0, 100),
      morale: clamp(state.stats.morale + bonuses.annualMoraleBonus, 0, 100),
    },
    shipInterior: interior,
  };
}

export function getShipRoomCompanionVignette(state: CharacterState, roomId: ShipRoomId): string {
  const crew = state.expansionState?.crew ?? [];
  const spouse = (state.relationships ?? []).find((r) => r.married && r.alive !== false);
  const companionName = crew[0]?.name ?? spouse?.name ?? 'your astromech droid';
  const planetName = formatPlanetLabel(state.currentPlanetId);
  const branch = state.divergenceEngine?.timelineBranchTitle ?? 'the shifting galaxy';

  switch (roomId) {
    case 'cockpit':
      return `${companionName} is comparing encrypted beacon chatter from ${planetName} against ${branch}.`;
    case 'holotable':
      return `${companionName} just slid a holographic Kintan Strider across the dejarik board and raised an eyebrow.`;
    case 'engineering':
      return `Steam hisses beside the hyperdrive motivator as ${companionName} calibrates power relays for a quick jump.`;
    case 'medbay':
      return `The bacta tank hums quietly in blue luminescence while diagnostic drones scan your vitals.`;
    case 'quarters':
      return `Soft viewport starlight illuminates your bulkhead trophy rack and personal holo-journals.`;
    case 'cargo_hold':
      return `${companionName} checks the magnetic locks on the smuggling deck plates before the next customs sweep.`;
    default:
      return `${companionName} checks status consoles across the ${planetName} approach corridor.`;
  }
}

export function performShipRoomAction(
  state: CharacterState,
  roomId: ShipRoomId,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  const interior = ensureShipInteriorState(state);
  if (interior.lastRoomActionYear[roomId] === state.currentYear) {
    return {
      state,
      success: false,
      message: 'You already tended to this ship compartment this year. Check another room or age up.',
    };
  }

  const tier = getShipRoomTier(state, roomId);
  const tierMult = tier === 3 ? 1.5 : tier === 2 ? 1.25 : 1;

  let healthDelta = 0;
  let happinessDelta = 0;
  let intellectDelta = 0;
  let charismaDelta = 0;
  let combatDelta = 0;
  let creditsDelta = 0;
  let dejarikWins = interior.dejarikWins;
  let hyperdriveTunedYear = interior.hyperdriveTunedYear;
  let summary = '';

  switch (roomId) {
    case 'cockpit': {
      intellectDelta = Math.round(2 * tierMult);
      creditsDelta = Math.round(650 * tierMult);
      summary = `Plotted a high-efficiency hyperlane shortcut through local gravity wells (+${intellectDelta} Intellect, +${creditsDelta.toLocaleString()} cr fuel savings).`;
      break;
    }
    case 'holotable': {
      const wonDejarik = rng() < 0.62;
      happinessDelta = Math.round((wonDejarik ? 7 : 4) * tierMult);
      charismaDelta = Math.round(2 * tierMult);
      if (wonDejarik) dejarikWins += 1;
      summary = wonDejarik
        ? `Outmaneuvered the crew in a tense holographic Dejarik match! (${dejarikWins} career wins · +${happinessDelta} Morale, +${charismaDelta} Charisma).`
        : `Shared banter and a close Dejarik defeat around the crew holotable (+${happinessDelta} Morale, +${charismaDelta} Charisma).`;
      break;
    }
    case 'engineering': {
      intellectDelta = Math.round(2 * tierMult);
      hyperdriveTunedYear = state.currentYear;
      summary = `Overclocked the hyperdrive motivator coils and balanced inertial dampeners (+${intellectDelta} Intellect, hyperdrive tuned).`;
      break;
    }
    case 'medbay': {
      healthDelta = Math.round(8 * tierMult);
      happinessDelta = Math.round(2 * tierMult);
      summary = `Completed a bacta flush and cellular scan in the onboard med-bay (+${healthDelta} Health, +${happinessDelta} Morale).${bactaRecoveryNote(state)}`;
      break;
    }
    case 'quarters': {
      happinessDelta = Math.round(5 * tierMult);
      intellectDelta = Math.round(1 * tierMult);
      summary = `Reflected beside your ${interior.trophies.length} mounted bulkhead relics and updated your personal log (+${happinessDelta} Morale, +${intellectDelta} Intellect).`;
      break;
    }
    case 'cargo_hold': {
      combatDelta = Math.round(2 * tierMult);
      creditsDelta = Math.round(900 * tierMult);
      summary = `Serviced armory blasters and liquidated forgotten salvage crates in the lower cargo bay (+${combatDelta} Combat, +${creditsDelta.toLocaleString()} cr).`;
      break;
    }
  }

  const nextInterior: ShipInteriorState = {
    ...interior,
    activeRoomId: roomId,
    dejarikWins,
    hyperdriveTunedYear,
    lastRoomActionYear: {
      ...interior.lastRoomActionYear,
      [roomId]: state.currentYear,
    },
  };

  const nextState: CharacterState = {
    ...state,
    activeInjury: roomId === 'medbay' ? null : state.activeInjury,
    credits: state.credits + creditsDelta,
    stats: {
      ...state.stats,
      health: clamp(state.stats.health + healthDelta, 0, 100),
      morale: clamp(state.stats.morale + happinessDelta, 0, 100),
      intellect: clamp(state.stats.intellect + intellectDelta, 0, 100),
      charisma: clamp(state.stats.charisma + charismaDelta, 0, 100),
      combat: clamp(state.stats.combat + combatDelta, 0, 100),
    },
    shipInterior: nextInterior,
    chronicle: [
      {
        id: makeMonotonicChronicleId('ship_room', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'life' as const,
        title: `Starship Deck Log: ${SHIP_ROOM_BLUEPRINTS.find((r) => r.id === roomId)?.title ?? roomId}`,
        body: summary,
      },
      ...state.chronicle,
    ].slice(0, 150),
  };

  return { state: nextState, success: true, message: summary };
}

