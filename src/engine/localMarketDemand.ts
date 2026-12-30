import { adjustment, percent, regionAt } from './regions';
import { settlementEconomy } from './settlements/model';
import type {
  CharacterState,
  GameCatalog,
  OwnedVenueRecord,
  PlanetData,
  VenueTypeId,
} from './types';
import { getActivePlanetFestival } from './dailyLife';

export type MarketDemandTier =
  | 'booming'
  | 'elevated'
  | 'steady'
  | 'strained'
  | 'depressed';

export interface PlanetMarketDemand {
  planetId: string;
  planetName: string;
  overallMultiplier: number;
  tier: MarketDemandTier;
  tierLabel: string;
  colorHex: string;
  strokeHex: string;
  venueMultipliers: Record<VenueTypeId, number>;
  bestVenueTypeId: VenueTypeId;
  bestVenueLabel: string;
  ledgerMultiplier: number;
  drivers: string[];
}

export const VENUE_SHORT_LABELS: Record<VenueTypeId, string> = {
  spaceport_cantina: 'Spaceport Cantina',
  nar_shaddaa_casino: 'Sabacc Casino',
  corellian_drydock: 'Orbital Drydock',
  spice_bacta_refinery: 'Bacta & Spice Refinery',
};

interface EraMarketProfile {
  label: string;
  mods: Record<VenueTypeId, number>;
  regionFocus?: string;
}

const ERA_MARKET_PROFILES: Record<string, EraMarketProfile> = {
  dawn_of_jedi: {
    label: 'Frontier Settler Surge',
    mods: {
      spaceport_cantina: 0.14,
      nar_shaddaa_casino: -0.06,
      corellian_drydock: 0.08,
      spice_bacta_refinery: 0.12,
    },
  },
  mandalorian_wars: {
    label: 'Mandalorian War Front',
    mods: {
      spaceport_cantina: 0.02,
      nar_shaddaa_casino: -0.04,
      corellian_drydock: 0.22,
      spice_bacta_refinery: 0.24,
    },
    regionFocus: 'Outer Rim',
  },
  old_republic: {
    label: 'Cold War Proxy Spending',
    mods: {
      spaceport_cantina: 0.1,
      nar_shaddaa_casino: 0.16,
      corellian_drydock: 0.12,
      spice_bacta_refinery: 0.08,
    },
  },
  high_republic: {
    label: 'High Republic Frontier Boom',
    mods: {
      spaceport_cantina: 0.2,
      nar_shaddaa_casino: 0.12,
      corellian_drydock: 0.16,
      spice_bacta_refinery: 0.1,
    },
    regionFocus: 'Outer Rim',
  },
  late_republic: {
    label: 'Trade Federation Tariff Era',
    mods: {
      spaceport_cantina: 0.08,
      nar_shaddaa_casino: 0.15,
      corellian_drydock: 0.06,
      spice_bacta_refinery: 0.04,
    },
    regionFocus: 'Core Worlds',
  },
  clone_wars: {
    label: 'Clone Wars Fleet Mobilization',
    mods: {
      spaceport_cantina: 0.04,
      nar_shaddaa_casino: -0.03,
      corellian_drydock: 0.24,
      spice_bacta_refinery: 0.22,
    },
  },
  reign_of_empire: {
    label: 'Imperial Customs & Black-Market Boom',
    mods: {
      spaceport_cantina: -0.04,
      nar_shaddaa_casino: 0.16,
      corellian_drydock: 0.12,
      spice_bacta_refinery: 0.18,
    },
    regionFocus: 'Outer Rim',
  },
  age_of_rebellion: {
    label: 'Galactic Civil War Supply Rush',
    mods: {
      spaceport_cantina: 0.08,
      nar_shaddaa_casino: 0.06,
      corellian_drydock: 0.22,
      spice_bacta_refinery: 0.25,
    },
  },
  new_republic: {
    label: 'New Republic Reconstruction Boom',
    mods: {
      spaceport_cantina: 0.18,
      nar_shaddaa_casino: 0.14,
      corellian_drydock: 0.1,
      spice_bacta_refinery: 0.06,
    },
    regionFocus: 'Mid Rim',
  },
  rise_of_first_order: {
    label: 'Cold War Rearmament & Canto High-Rollers',
    mods: {
      spaceport_cantina: 0.06,
      nar_shaddaa_casino: 0.22,
      corellian_drydock: 0.16,
      spice_bacta_refinery: 0.1,
    },
  },
  new_jedi_order: {
    label: 'Post-Crisis Rim Rebuilding',
    mods: {
      spaceport_cantina: 0.14,
      nar_shaddaa_casino: 0.08,
      corellian_drydock: 0.18,
      spice_bacta_refinery: 0.16,
    },
  },
};

const SHIPYARD_PLANETS = new Set([
  'kuat',
  'corellia',
  'mon_cala',
  'fondor',
  'rothana',
  'bilbringi',
  'rendili',
  'humbarine',
  'nubia',
  'sullust',
  'anaxes',
  'balmorra',
  'bracca',
  'ojom',
  'gyndine',
  'ring_of_kafrene',
]);

const UNDERWORLD_GAMING_PLANETS = new Set([
  'nar_shaddaa',
  'nal_hutta',
  'cantonica',
  'canto_bight',
  'tatooine',
  'ord_mantell',
  'nevarro',
  'takodana',
  'batuu',
  'florrum',
  'daiyu',
  'toydaria',
  'zeltros',
  'trandosha',
]);

const MEDICAL_SPICE_PLANETS = new Set([
  'thyferra',
  'kessel',
  'ryloth',
  'manaan',
  'felucia',
  'kamino',
  'polus',
  'khomm',
  'arkania',
  'polis_massa',
  'waylands',
  'wayland',
  'cerea',
  'ithor',
]);

const UNDERWORLD_CONTROLLER_FACTIONS = new Set([
  'hutt_cartel',
  'crimson_dawn',
  'pyke_syndicate',
  'black_sun',
  'bounty_hunters_guild',
]);

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function hashStringToUnit(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

function normalizePlanetNameKey(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function getMarketDemandVisuals(tier: MarketDemandTier): {
  tierLabel: string;
  colorHex: string;
  strokeHex: string;
} {
  switch (tier) {
    case 'booming':
      return { tierLabel: 'Booming', colorHex: '#4EBA87', strokeHex: '#B7F0D3' };
    case 'elevated':
      return { tierLabel: 'High Demand', colorHex: '#38BDF8', strokeHex: '#BAE6FD' };
    case 'steady':
      return { tierLabel: 'Steady', colorHex: '#E0A43E', strokeHex: '#FDE68A' };
    case 'strained':
      return { tierLabel: 'Strained', colorHex: '#E07A3E', strokeHex: '#FED7AA' };
    case 'depressed':
    default:
      return { tierLabel: 'Depressed', colorHex: '#D65A5A', strokeHex: '#FCA5A5' };
  }
}

export function classifyMarketDemandTier(multiplier: number): MarketDemandTier {
  if (multiplier >= 1.24) return 'booming';
  if (multiplier >= 1.1) return 'elevated';
  if (multiplier >= 0.94) return 'steady';
  if (multiplier >= 0.82) return 'strained';
  return 'depressed';
}

interface RecentEventPulse {
  warPulse: number;
  syndicatePulse: number;
  tradePulse: number;
  medicalPulse: number;
  headlineDriver: string | null;
}

function deriveRecentEventPulse(state: CharacterState): RecentEventPulse {
  const recentChronicle = (state.chronicle ?? []).filter(
    (entry) => Math.abs(state.currentYear - entry.year) <= 1
  );
  const recentNews = (state.holoNetNews ?? []).filter(
    (item) => Math.abs(state.currentYear - item.year) <= 1
  );

  const combinedText = [
    ...recentChronicle.slice(0, 8).map((c) => `${c.title} ${c.body}`),
    ...recentNews.slice(0, 6).map((n) => `${n.headline} ${n.summary}`),
  ]
    .join(' ')
    .toLowerCase();

  let warPulse = 0;
  let syndicatePulse = 0;
  let tradePulse = 0;
  let medicalPulse = 0;
  let headlineDriver: string | null = null;

  if (/\b(siege|blockade|battle|invasion|war|bombard|skirmish|armada|offensive)\b/.test(combinedText)) {
    warPulse = 0.1;
    headlineDriver = 'Recent Wartime Fronts (+Drydocks & Bacta)';
  }
  if (/\b(cartel|syndicate|smuggl|heist|sabacc|spice|bounty|black market|underworld)\b/.test(combinedText)) {
    syndicatePulse = 0.1;
    if (!headlineDriver) headlineDriver = 'Underworld Syndicate Surge (+Casinos & Spice)';
  }
  if (/\b(trade|treaty|charter|senate|prosperity|commerce|expo|festival|summit|alliance)\b/.test(combinedText)) {
    tradePulse = 0.1;
    if (!headlineDriver) headlineDriver = 'Galactic Commerce Wave (+Cantinas & Trade)';
  }
  if (/\b(plague|bacta|medical|refugee|relief|famine|outbreak|crisis)\b/.test(combinedText)) {
    medicalPulse = 0.12;
    if (!headlineDriver) headlineDriver = 'Humanitarian Relief Spike (+Bacta Refineries)';
  }

  return { warPulse, syndicatePulse, tradePulse, medicalPulse, headlineDriver };
}

/**
 * Computes deterministic, dynamic Local Market Demand for a specific charted planet
 * based on era economic climate, planetary traits, active sieges/blockades, diplomatic
 * wars/trade pacts, recent Chronicle/Holo-Net events, and annual galactic trade waves.
 */
export function computePlanetMarketDemand(
  planet: PlanetData,
  state: CharacterState,
  catalog?: GameCatalog
): PlanetMarketDemand {
  const eraProfile = ERA_MARKET_PROFILES[state.eraId] ?? ERA_MARKET_PROFILES.clone_wars;
  const drivers: string[] = [];

  const mods: Record<VenueTypeId, number> = {
    spaceport_cantina: 1.0 + eraProfile.mods.spaceport_cantina,
    nar_shaddaa_casino: 1.0 + eraProfile.mods.nar_shaddaa_casino,
    corellian_drydock: 1.0 + eraProfile.mods.corellian_drydock,
    spice_bacta_refinery: 1.0 + eraProfile.mods.spice_bacta_refinery,
  };

  drivers.push(eraProfile.label);
  const demand = adjustment(regionAt(state, planet.region)).business;
  if (demand) {
    for (const type of Object.keys(mods) as VenueTypeId[]) mods[type] += demand / 100;
    drivers.push(`${planet.region} hiring ${percent(demand)}`);
  }

  // Completed community infrastructure benefits actual venue demand once.
  // The HQ's core company revenue uses planetEconomy separately from site net receipts.
  const localDevelopment=settlementEconomy(state,planet.id).business;
  if(localDevelopment>0){
    for(const id of Object.keys(mods) as VenueTypeId[])mods[id]+=localDevelopment/100;
    drivers.push(`Completed local infrastructure (+${localDevelopment}% site demand)`);
  }

  // 1. Era Regional Focus
  if (eraProfile.regionFocus && planet.region === eraProfile.regionFocus) {
    mods.spaceport_cantina += 0.06;
    mods.corellian_drydock += 0.05;
  }

  // 2. Planetary Specialization & Crime / Living Economics
  if (SHIPYARD_PLANETS.has(planet.id)) {
    mods.corellian_drydock += 0.18;
    drivers.push('Major Orbital Shipyard Hub (+Drydocks)');
  }
  if (UNDERWORLD_GAMING_PLANETS.has(planet.id)) {
    mods.spaceport_cantina += 0.12;
    mods.nar_shaddaa_casino += 0.2;
    drivers.push('Spacers & High-Roller Destination (+Cantinas & Casinos)');
  }
  if (MEDICAL_SPICE_PLANETS.has(planet.id)) {
    mods.spice_bacta_refinery += 0.2;
    drivers.push('Prime Bacta & Spice Corridor (+Refineries)');
  }

  if (planet.crime_rate >= 60) {
    mods.nar_shaddaa_casino += 0.1;
    mods.spice_bacta_refinery += 0.08;
    mods.spaceport_cantina += 0.05;
  } else if (planet.crime_rate <= 25 && planet.cost_of_living >= 2200) {
    mods.spaceport_cantina += 0.08;
    mods.corellian_drydock += 0.06;
  }

  if (planet.region === 'Unknown Regions') {
    mods.spaceport_cantina -= 0.08;
    mods.nar_shaddaa_casino -= 0.06;
    mods.corellian_drydock += 0.1;
    mods.spice_bacta_refinery += 0.06;
  }

  // Controller faction flavor (uses dynamic conquered overrides when present)
  const effectiveController =
    state.galacticState?.planetControlOverrides?.[planet.id] ??
    planet.controlling_faction_by_era[state.eraId] ??
    'independent_civilian';
  if (UNDERWORLD_CONTROLLER_FACTIONS.has(effectiveController)) {
    mods.nar_shaddaa_casino += 0.09;
    mods.spice_bacta_refinery += 0.08;
  } else if (effectiveController === 'galactic_empire' || effectiveController === 'first_order') {
    mods.corellian_drydock += 0.08;
    mods.spaceport_cantina -= 0.05;
  }

  // 3. Active Orbital Siege / Blockade on this planet
  const localSiege = (state.activeSieges ?? []).find((s) => s.planetId === planet.id);
  if (localSiege) {
    mods.corellian_drydock += localSiege.blockadeActive ? 0.34 : 0.24;
    mods.spice_bacta_refinery += localSiege.blockadeActive ? 0.4 : 0.28;
    mods.spaceport_cantina -= localSiege.blockadeActive ? 0.24 : 0.16;
    mods.nar_shaddaa_casino -= localSiege.blockadeActive ? 0.28 : 0.18;
    drivers.unshift(
      localSiege.blockadeActive
        ? 'Active Blockade Crisis (+Refineries & Drydocks, -Hospitality)'
        : 'Orbital Siege Front (+Refineries & Drydocks)'
    );
  }

  // 4. Galactic Diplomacy, Wars, Decrees & Alternate Era Wartime Intensity
  const pacts = Object.entries(state.galacticState?.diplomaticPacts ?? {})
    .filter(([fid]) => fid !== state.factionId)
    .map(([, posture]) => posture);
  const activeWars = pacts.filter((p) => p === 'war').length;
  const activeTradePacts = pacts.filter((p) => p === 'trade_pact' || p === 'allied').length;
  const isTotalWar =
    state.galacticState?.activeAlternateEra?.wartimeIntensity === 'total_galactic_war';

  if (activeWars > 0 || isTotalWar) {
    const warLift = Math.min(0.22, (activeWars + (isTotalWar ? 1 : 0)) * 0.08);
    mods.corellian_drydock += warLift;
    mods.spice_bacta_refinery += warLift;
    mods.nar_shaddaa_casino -= Math.min(0.1, warLift * 0.4);
    drivers.push(`Galactic War Economy (+${Math.round(warLift * 100)}% Military & Bacta)`);
  }
  if (activeTradePacts > 0) {
    const tradeLift = Math.min(0.18, activeTradePacts * 0.07);
    mods.spaceport_cantina += tradeLift;
    mods.nar_shaddaa_casino += tradeLift * 0.8;
    drivers.push(`Active Trade Pacts (+${Math.round(tradeLift * 100)}% Hospitality)`);
  }

  // 5. Recent Galactic Events (Chronicle + Holo-Net News from current/previous year)
  const eventPulse = deriveRecentEventPulse(state);
  if (eventPulse.warPulse > 0) {
    mods.corellian_drydock += eventPulse.warPulse;
    mods.spice_bacta_refinery += eventPulse.warPulse;
  }
  if (eventPulse.syndicatePulse > 0) {
    mods.nar_shaddaa_casino += eventPulse.syndicatePulse;
    mods.spice_bacta_refinery += eventPulse.syndicatePulse * 0.8;
  }
  if (eventPulse.tradePulse > 0) {
    mods.spaceport_cantina += eventPulse.tradePulse;
    mods.nar_shaddaa_casino += eventPulse.tradePulse * 0.6;
  }
  if (eventPulse.medicalPulse > 0) {
    mods.spice_bacta_refinery += eventPulse.medicalPulse;
  }
  if (eventPulse.headlineDriver) {
    drivers.push(eventPulse.headlineDriver);
  }

  // 5b. Active Planetary Festival Demand Pulse (Boonta Eve, Life Day, Empire Day, etc.)
  const activeFestival = getActivePlanetFestival(planet, state, catalog);
  if (activeFestival) {
    mods.spaceport_cantina += activeFestival.marketCantinaBoost;
    mods.nar_shaddaa_casino += activeFestival.marketCasinoBoost;
    mods.corellian_drydock += activeFestival.marketDrydockBoost;
    // Keep the era context visible first; a regular local celebration is a
    // secondary demand driver, unlike a genuine emergency.
    drivers.splice(1,0,`Festival Surge: ${activeFestival.name}`);
  }

  // 6. Deterministic Annual Market Wave per Planet (smoothly fluctuates year-to-year)
  const phaseSeed = hashStringToUnit(`${planet.id}:${state.eraId}`) * Math.PI * 2;
  const annualWave = Math.sin(state.currentYear * 0.65 + phaseSeed) * 0.14;
  const venueOffsets: Record<VenueTypeId, number> = {
    spaceport_cantina: Math.sin(state.currentYear * 0.52 + phaseSeed + 0.5) * 0.07,
    nar_shaddaa_casino: Math.cos(state.currentYear * 0.58 + phaseSeed + 1.3) * 0.08,
    corellian_drydock: Math.sin(state.currentYear * 0.47 + phaseSeed + 2.1) * 0.07,
    spice_bacta_refinery: Math.cos(state.currentYear * 0.61 + phaseSeed + 2.9) * 0.08,
  };

  // Optional milestone year boost if an era milestone occurs this year
  const activeEra = catalog?.eras.find((e) => e.id === state.eraId);
  const activeMilestone = activeEra?.galacticMilestones.find(
    (ms) => Math.abs(ms.year - state.currentYear) <= 1
  );
  const milestoneShift = activeMilestone ? 0.06 : 0;
  if (activeMilestone) {
    drivers.push(`Era Event: ${activeMilestone.title}`);
  }

  const venueMultipliers: Record<VenueTypeId, number> = {
    spaceport_cantina: Number(
      clamp(
        mods.spaceport_cantina + annualWave + venueOffsets.spaceport_cantina + milestoneShift * 0.5,
        0.65,
        1.65
      ).toFixed(2)
    ),
    nar_shaddaa_casino: Number(
      clamp(
        mods.nar_shaddaa_casino + annualWave + venueOffsets.nar_shaddaa_casino + milestoneShift * 0.5,
        0.65,
        1.65
      ).toFixed(2)
    ),
    corellian_drydock: Number(
      clamp(
        mods.corellian_drydock + annualWave + venueOffsets.corellian_drydock + milestoneShift,
        0.65,
        1.65
      ).toFixed(2)
    ),
    spice_bacta_refinery: Number(
      clamp(
        mods.spice_bacta_refinery + annualWave + venueOffsets.spice_bacta_refinery + milestoneShift,
        0.65,
        1.65
      ).toFixed(2)
    ),
  };

  const allValues = Object.values(venueMultipliers);
  const avgMultiplier = allValues.reduce((sum, v) => sum + v, 0) / allValues.length;
  const overallMultiplier = Number(clamp(avgMultiplier, 0.68, 1.52).toFixed(2));
  const tier = classifyMarketDemandTier(overallMultiplier);
  const visuals = getMarketDemandVisuals(tier);

  let bestVenueTypeId: VenueTypeId = 'spaceport_cantina';
  let bestVal = -1;
  (Object.entries(venueMultipliers) as Array<[VenueTypeId, number]>).forEach(([vType, mult]) => {
    if (mult > bestVal) {
      bestVal = mult;
      bestVenueTypeId = vType;
    }
  });

  // Business Owner ledger multiplier blends overall local demand + peak niche opportunity
  const ledgerMultiplier = Number(
    clamp(overallMultiplier * 0.7 + bestVal * 0.3, 0.72, 1.55).toFixed(2)
  );

  // Deduplicate and cap top 3 concise drivers
  const uniqueDrivers = Array.from(new Set(drivers)).slice(0, 3);

  return {
    planetId: planet.id,
    planetName: planet.name,
    overallMultiplier,
    tier,
    tierLabel: visuals.tierLabel,
    colorHex: visuals.colorHex,
    strokeHex: visuals.strokeHex,
    venueMultipliers,
    bestVenueTypeId,
    bestVenueLabel: VENUE_SHORT_LABELS[bestVenueTypeId],
    ledgerMultiplier,
    drivers: uniqueDrivers,
  };
}

export function getPlanetMarketDemandByIdOrName(
  planetRef: string,
  state: CharacterState,
  catalog?: GameCatalog
): PlanetMarketDemand | null {
  if (!catalog || !catalog.planets || catalog.planets.length === 0) return null;
  const norm = normalizePlanetNameKey(planetRef);
  const planet = catalog.planets.find(
    (p) =>
      p.id === planetRef ||
      p.id === norm ||
      normalizePlanetNameKey(p.name) === norm
  );
  if (!planet) return null;
  return computePlanetMarketDemand(planet, state, catalog);
}

export function computeAllPlanetsMarketDemand(
  state: CharacterState,
  catalog: GameCatalog
): Map<string, PlanetMarketDemand> {
  const result = new Map<string, PlanetMarketDemand>();
  for (const planet of catalog.planets ?? []) {
    result.set(planet.id, computePlanetMarketDemand(planet, state, catalog));
  }
  return result;
}

export function getVenueMarketDemandMultiplier(
  venue: Pick<OwnedVenueRecord, 'planet' | 'planetId' | 'typeId'>,
  state?: CharacterState,
  catalog?: GameCatalog
): number {
  if (!state || !catalog) return 1.0;
  const demand = getPlanetMarketDemandByIdOrName(venue.planetId ?? venue.planet, state, catalog);
  if (!demand) return 1.0;
  return demand.venueMultipliers[venue.typeId] ?? demand.overallMultiplier;
}

export function formatMarketMultiplierPct(multiplier: number): string {
  const deltaPct = Math.round((multiplier - 1) * 100);
  if (deltaPct > 0) return `+${deltaPct}%`;
  if (deltaPct < 0) return `${deltaPct}%`;
  return '0%';
}
