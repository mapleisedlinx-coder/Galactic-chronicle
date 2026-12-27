import { prependChronicle } from './chronicle/entries';
import { scaleRewardByMultiplier, spendActionPoint } from './actionPoints';
import { AGE_GATES, checkSurfaceDistrictAccess } from './ageAndRoleGates';
import { getCurrentPlanet, getFactionById } from './catalogIndex';
import { clamp, makeLogId, type RngFn } from './enginePrimitives';
import { ensureGalacticTimelineState, getEffectivePlanetController } from './governance/timeline';
import { getTierAuthorityProfile } from './governance/authority';
import { applyRegimeStabilityBoost } from './sovereignAgenda';
import { applyScaledStatMods } from './statGrowth';
import type {
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  PlanetDistrictExpedition,
  RegimeStabilitySummary,
  StatModifiers,
} from './types';

/**
 * Computes regime control, hegemony, and garrison fortification availability
 * for the Sovereignty War Room header.
 */
export function getRegimeStabilitySummary(
  state: CharacterState,
  catalog: GameCatalog
): RegimeStabilitySummary {
  const planets = catalog.planets ?? [];
  const controlledPlanetsCount = planets.filter(
    (p) => getEffectivePlanetController(state, p.id, catalog) === state.factionId
  ).length;
  const gState = ensureGalacticTimelineState(state, catalog);
  const profile = getTierAuthorityProfile(state, catalog);
  const altEra =
    gState.timelineMode === 'divergent' ? gState.activeAlternateEra ?? null : null;
  const isPreservedRegime = Boolean(altEra);
  const isSupremeSovereign = Boolean(
    profile.rankTier >= 12 || profile.isTrackApex || (altEra && altEra.sovereignClaimed !== false)
  );
  const rankTier = Math.max(profile.rankTier, profile.effectiveAuthorityTier);
  const canFortifySector = rankTier >= 6 || isPreservedRegime || isSupremeSovereign;
  const fortifyCost = isSupremeSovereign ? 2500 : 1200;
  const activePoliciesCount = state.commandState?.activePolicyIds?.length ?? 0;

  return {
    controlledPlanetsCount,
    totalPlanetsCount: planets.length,
    hegemonyPct: gState.factionPowerBalance[state.factionId] ?? 50,
    isPreservedRegime,
    isSupremeSovereign,
    canFortifySector,
    fortifyCost,
    activePoliciesCount,
    rankTier: profile.rankTier,
  };
}

/**
 * Tier 6+ / Sovereign action to fortify sector garrisons, reinforce hegemony,
 * and stabilize contested worlds across the galaxy.
 */
export function executeRegimeStabilityAction(
  state: CharacterState,
  catalog: GameCatalog,
  _rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
    return {
      state,
      success: false,
      message: `Sector fortification requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+.`,
    };
  }
  const summary = getRegimeStabilitySummary(state, catalog);
  if (!summary.canFortifySector) {
    return {
      state,
      success: false,
      message: 'Requires Rank Tier VI+ or Preserved Regime leadership to fortify sectors.',
    };
  }
  if (state.credits < summary.fortifyCost) {
    return {
      state,
      success: false,
      message: `Requires ${summary.fortifyCost.toLocaleString()} credits to deploy sector garrisons.`,
    };
  }
  const apFortify = spendActionPoint(state, 'regime:fortify_sector');
  if (!apFortify.allowed) {
    return { state, success: false, message: apFortify.message };
  }

  const gState = ensureGalacticTimelineState(state, catalog);
  const hegemonyBoost = summary.isSupremeSovereign ? 9 : 6;
  const repBoost = summary.isSupremeSovereign ? 7 : 5;
  const meritBoost = state.currentJobId ? 8 : 0;

  const nextPower = {
    ...gState.factionPowerBalance,
    [state.factionId]: clamp((gState.factionPowerBalance[state.factionId] ?? 50) + hegemonyBoost, 5, 100),
  };

  // If stationed on a planet not currently held by our faction and Tier 12+, bring it under garrison charter
  const curPlanet = getCurrentPlanet(state, catalog);
  const nextPlanetControllers = { ...(gState.planetControlOverrides ?? {}) };
  let garrisonPlanetNote = '';
  if (
    state.sandboxRules?.history !== 'fixed' &&
    curPlanet &&
    getEffectivePlanetController(state, curPlanet.id, catalog) !== state.factionId &&
    summary.isSupremeSovereign
  ) {
    nextPlanetControllers[curPlanet.id] = state.factionId;
    garrisonPlanetNote = ` Brought ${curPlanet.name} under loyal garrison control.`;
  }

  const nextCredits = state.credits - summary.fortifyCost;
  const factionName = getFactionById(catalog, state.factionId)?.name ?? state.factionId;
  const nextRep = {
    ...state.factionRep,
    [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + repBoost, -100, 100),
  };

  const entry: ChronicleEntry = {
    id: makeLogId('regime', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title: `Sector Stability Fortified (${factionName})`,
    body: `Deployed ${summary.fortifyCost.toLocaleString()} credits to reinforce regional garrisons and supply corridors (+${hegemonyBoost}% ${factionName} Hegemony, +${repBoost} Standing).${garrisonPlanetNote}`,
  };

  return {
    success: true,
    message: `Sector fortified (+${hegemonyBoost}% Hegemony, +${repBoost} Standing).${garrisonPlanetNote}`,
    state: {
      ...apFortify.state,
      credits: nextCredits,
      promotionMerit: clamp((state.promotionMerit ?? 0) + meritBoost, 0, 100),
      factionRep: nextRep,
      stats: {
        ...apFortify.state.stats,
        morale: clamp(apFortify.state.stats.morale + 4, 0, 100),
      },
      galacticState: {
        ...gState,
        factionPowerBalance: nextPower,
        planetControlOverrides: nextPlanetControllers,
      },
      sovereignAgenda: applyRegimeStabilityBoost(state, catalog, 8),
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

/**
 * Dynamically generates 3 planet-biome & lore-driven local district expeditions
 * for any of the 178 charted worlds in planets.json.
 */
export function getPlanetDistrictExpeditions(
  state: CharacterState,
  catalog: GameCatalog
): PlanetDistrictExpedition[] {
  const planet = getCurrentPlanet(state, catalog) ?? catalog.planets[0];
  if (!planet) return [];

  const controllerId = getEffectivePlanetController(state, planet.id, catalog);
  const controllerName = getFactionById(catalog, controllerId)?.shortName ?? controllerId;
  const services = new Set(planet.available_services ?? []);
  const regionLower = planet.region.toLowerCase();
  const isCore = regionLower.includes('core');
  const isUnknown = regionLower.includes('unknown');
  const highCrime = planet.crime_rate >= 55;

  const civicTitle = services.has('senate_access') || isCore
    ? `${planet.name} Senate & Civic Concourse`
    : services.has('research_labs') || services.has('medical_center')
      ? `${planet.name} Scholarly & Med-Lab Quarter`
      : `${planet.name} Governor's Citadel & Guild Hall`;

  const marketTitle = highCrime || services.has('black_market')
    ? `${planet.name} Shadow Cantina & Smuggler Docks`
    : services.has('shipyard')
      ? `${planet.name} Orbital Shipyard Ring`
      : `${planet.name} Starport Bazaar & Exchange`;

  const frontierTitle = planet.force_nexus
    ? `${planet.name} Ancient Force Vergence Ruins`
    : isUnknown
      ? `${planet.name} Uncharted Hyperlane Observatory`
      : `${planet.name} Outer Garrison & Frontier Sector`;

  return [
    {
      id: `district:${planet.id}:civic_hub`,
      planetId: planet.id,
      planetName: planet.name,
      districtType: 'civic_hub',
      title: civicTitle,
      subtitle: `Network with ${controllerName} administrators, archive clerks, and local dignitaries.`,
      loreTag: `${planet.region} · ${controllerName} Hub`,
      actionCost: 1,
      creditCost: 0,
      recommendedStat: 'charisma',
      rewardSummary: `+4–8 ${controllerName} Rep · +2 Charisma/Intellect · +250–650 cr`,
    },
    {
      id: `district:${planet.id}:spaceport_market`,
      planetId: planet.id,
      planetName: planet.name,
      districtType: 'spaceport_market',
      title: marketTitle,
      subtitle: highCrime
        ? `Run freelance freight brokering and hazard salvage along ${planet.name}'s crime-ridden docks (${planet.crime_rate}% crime).`
        : `Haggle with starport traders, shipwrights, and off-world merchants on ${planet.name}.`,
      loreTag: highCrime ? `Crime ${planet.crime_rate}% · Underworld Docks` : 'Trade & Shipyard Ring',
      actionCost: 1,
      creditCost: 0,
      recommendedStat: highCrime ? 'combat' : 'intellect',
      rewardSummary: `+550–1,450 cr · +2 ${highCrime ? 'Combat' : 'Intellect'} · Local Intel`,
    },
    {
      id: `district:${planet.id}:nexus_frontier`,
      planetId: planet.id,
      planetName: planet.name,
      districtType: 'nexus_frontier',
      title: frontierTitle,
      subtitle: planet.force_nexus
        ? `Meditate amid living Force echoes and explore ancient stone shrines unique to ${planet.name}.`
        : `Scout ${planet.name}'s wild outer reaches and uncharted perimeter ruins for relics.`,
      loreTag: planet.force_nexus ? 'Force Nexus Vergence' : `${planet.region} Frontier`,
      actionCost: 1,
      creditCost: 0,
      recommendedStat: planet.force_nexus ? 'forceLevel' : 'combat',
      rewardSummary: planet.force_nexus
        ? '+4 Force/Morale · +2 Intellect · Codex Echo'
        : '+3 Combat · +4 Morale · +350–900 cr',
    },
  ];
}

/**
 * Resolves a local planetary surface district expedition on the character's current world.
 */
export function explorePlanetDistrict(
  state: CharacterState,
  districtId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  const districtGate = checkSurfaceDistrictAccess(state.age);
  if (!districtGate.allowed) {
    return { state, success: false, message: districtGate.reason! };
  }
  const options = getPlanetDistrictExpeditions(state, catalog);
  const chosen = options.find((o) => o.id === districtId);
  if (!chosen) {
    return { state, success: false, message: 'Selected planetary district not found on your current world.' };
  }
  const apDist = spendActionPoint(state, `district:${districtId}`);
  if (!apDist.allowed) {
    return { state, success: false, message: apDist.message };
  }

  const planet = getCurrentPlanet(state, catalog);
  const controllerId = planet ? getEffectivePlanetController(state, planet.id, catalog) : state.factionId;
  const controllerName = getFactionById(catalog, controllerId)?.shortName ?? controllerId;

  let creditsGain = 0;
  let repGain = 0;
  let forceGain = 0;
  const statMods: StatModifiers = { morale: 4 };

  if (chosen.districtType === 'civic_hub') {
    creditsGain = 250 + Math.floor(rng() * 400);
    repGain = 4 + Math.floor(rng() * 5);
    statMods.charisma = 2;
    statMods.intellect = 1;
  } else if (chosen.districtType === 'spaceport_market') {
    const highCrime = (planet?.crime_rate ?? 20) >= 55;
    creditsGain = 550 + Math.floor(rng() * 900);
    if (highCrime) {
      statMods.combat = 2;
      statMods.charisma = 1;
    } else {
      statMods.intellect = 2;
      statMods.charisma = 1;
    }
    repGain = 2;
  } else {
    if (planet?.force_nexus) {
      creditsGain = 200 + Math.floor(rng() * 350);
      statMods.intellect = 2;
      statMods.morale = 6;
      if (state.forceSensitive) {
        forceGain = 4;
      } else {
        statMods.charisma = 2;
      }
    } else {
      creditsGain = 350 + Math.floor(rng() * 550);
      statMods.combat = 3;
      statMods.morale = 4;
    }
  }

  const vitals = applyScaledStatMods(apDist.state, {
    ...statMods,
    forceLevel: forceGain > 0 ? Math.max(1, scaleRewardByMultiplier(forceGain, apDist.multiplier)) : 0,
  });
  const scaledDistCredits = scaleRewardByMultiplier(creditsGain, apDist.multiplier);
  const nextCredits = state.credits + scaledDistCredits;
  const nextRep = {
    ...state.factionRep,
    [controllerId]: clamp((state.factionRep[controllerId] ?? 0) + repGain, -100, 100),
  };

  const parts = [`+${scaledDistCredits.toLocaleString()} cr`];
  if (repGain > 0) parts.push(`+${repGain} ${controllerName} Rep`);
  if (forceGain > 0) parts.push(`+${forceGain} Force`);

  const entry: ChronicleEntry = {
    id: makeLogId('district', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Explored ${chosen.title}`,
    body: `Spent time navigating ${chosen.planetName}'s ${chosen.title} (${chosen.loreTag}), earning ${parts.join(', ')}.`,
  };

  return {
    success: true,
    message: `Explored ${chosen.title} (${parts.join(' · ')}).`,
    state: {
      ...apDist.state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      factionRep: nextRep,
      stats: vitals.stats,
      statProgress: vitals.statProgress,
      forceLevel: vitals.forceLevel,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
