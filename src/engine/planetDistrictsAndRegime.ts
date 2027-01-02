import { prependChronicle } from './chronicle/entries';
import { hasActionPoints,scaleRewardByMultiplier, spendActionPoint } from './actionPoints';
import { checkSurfaceDistrictAccess } from './ageAndRoleGates';
import { getCurrentPlanet, getFactionById } from './catalogIndex';
import { clamp, makeLogId, type RngFn } from './enginePrimitives';
import { ensureGalacticTimelineState, getEffectivePlanetController } from './governance/timeline';
import { governingAppointment,isGoverningRuler } from './governance/historicalAuthority';
import {lifeDecisionBusy} from './lifeAvailability';
import {quoteSovereignPublicExpense,spendSovereignPublicExpense} from './sovereignScenario/treasury';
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
  const controlledPlanetsCount = planets.filter(p=>Object.hasOwn(p.controlling_faction_by_era??{},state.eraId)||Object.hasOwn(state.galacticState?.planetControlOverrides??{},p.id)).filter(p=>getEffectivePlanetController(state,p.id,catalog)===state.factionId).length;
  const gState = ensureGalacticTimelineState(state, catalog);
  const a=governingAppointment(state,catalog),ruler=isGoverningRuler(state,catalog);
  const alt=gState.timelineMode==='divergent'?gState.activeAlternateEra:null;
  const isPreservedRegime=!!a&&!!alt&&alt.rulingFactionId===a.polity&&alt.preservedOnly===true;
  const isSupremeSovereign=ruler;
  const rankTier=a?.tier??0,fortifyCost=2500;
  const q=quoteSovereignPublicExpense(state,catalog,'regime-fortify:local');
  const fortifyLockReason=!a||!ruler?'Requires a current lawful governing ruler at the verified seat.':lifeDecisionBusy(state)?'Resolve the pending life decision first.':!hasActionPoints(state)?'No annual actions remaining.':!q?.eligible?q?.reason??'No verified public account.':undefined;
  const canFortifySector=!fortifyLockReason;
  const fortifySignature=JSON.stringify([state.id,state.timeline?.id??state.id,state.currentYear,a?.job.id,a?.station.startedYear,a?.siteId,q?.signature,state.sovereignAgenda?.stabilityScore]);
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
    rankTier,siteId:a?.siteId,fortifySignature,fortifyLockReason,
  };
}

/**
 * Tier 6+ / Sovereign action to fortify sector garrisons, reinforce hegemony,
 * and stabilize contested worlds across the galaxy.
 */
export function executeRegimeStabilityAction(state:CharacterState,catalog:GameCatalog,_rng:RngFn=Math.random,signature?:string):{state:CharacterState;success:boolean;message:string}{
 const summary=getRegimeStabilitySummary(state,catalog);
 if(!summary.canFortifySector||!signature||signature!==summary.fortifySignature)return {state,success:false,message:summary.fortifyLockReason??'Fortification terms changed. Review the current public quote.'};
 const q=quoteSovereignPublicExpense(state,catalog,'regime-fortify:local');
 if(!q?.eligible)return {state,success:false,message:q?.reason??'No verified public account.'};
 const paid=spendSovereignPublicExpense(state,catalog,q);if(!paid.success)return {state,success:false,message:paid.message};
 const ap=spendActionPoint(paid.state,'regime:fortify_sector');if(!ap.allowed)return {state,success:false,message:ap.message};
 const next=applyRegimeStabilityBoost(ap.state,catalog,8),site=catalog.planets.find(p=>p.id===summary.siteId);
 const message=`Funded ${site?.name??summary.siteId} local security and supply readiness for ${q.cost.toLocaleString()} public credits; stability ${next.stabilityScore}%. No territorial claim or household transfer.`;
 const entry:ChronicleEntry={id:makeLogId('regime',state.currentYear,state.age,ap.state.chronicle.length+1),year:state.currentYear,age:state.age,type:'faction',title:'Local regime stability strengthened',body:message};
 return {state:{...ap.state,sovereignAgenda:next,chronicle:prependChronicle(entry,ap.state.chronicle)},success:true,message};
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
