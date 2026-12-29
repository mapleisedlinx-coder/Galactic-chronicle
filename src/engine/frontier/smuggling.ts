import { getBestHyperdriveShip } from '../catalogIndex';
import { getEffectiveShipStats } from '../sandbox/starships';
import { UNKNOWN_REGIONS_MAX_HYPERDRIVE } from '../enginePrimitives';
import { venuePlanetId } from '../venuePortfolio';
import { prependChronicle } from '../chronicle/entries';
import { clampInteger as clamp } from '../limits';
import type { ActiveSmugglingContract, CharacterState, GameCatalog, HyperlaneRouteId } from '../types';
import { computePlanetMarketDemand } from '../localMarketDemand';
import { checkSmugglingContractAccess } from '../ageAndRoleGates';
import {
  ensureFrontierState,
  getActiveCabinAmenity,
  getActiveFleetFormationBonuses,
  getFrontierData,
  getHyperlaneRoutes,
  getMaxActiveContracts,
  hashSeed,
  makeChronicle,
  resolveCurrentPlanet,
} from './state';

// ============================================================================
// 2. SMUGGLING & FREIGHT CONTRACTS (PRICED BY LOCAL MARKET DEMAND)
// ============================================================================
export function getAvailableSmugglingContracts(
  state: CharacterState,
  catalog: GameCatalog
): ActiveSmugglingContract[] {
  const data = getFrontierData(catalog);
  const origin = resolveCurrentPlanet(state, catalog);
  if (!data || !origin || catalog.planets.length < 2) return [];

  const ship = getBestHyperdriveShip(state,catalog);
  const hyperdrive = ship ? getEffectiveShipStats(state,ship).hyperdriveRating : null;
  const fastEnough = hyperdrive !== null && hyperdrive <= UNKNOWN_REGIONS_MAX_HYPERDRIVE;
  const candidates = catalog.planets.filter(p => p.id !== origin.id && (fastEnough || !p.region.toLowerCase().includes('unknown')));
  const templates = data.smugglingTemplates.filter(tpl => checkSmugglingContractAccess(state,tpl.isContraband).allowed &&
    (!tpl.isContraband || !!state.ownedStarshipIds?.length));
  if (!templates.length || !candidates.length) return [];
  const seed = hashSeed(`${state.id}:${origin.id}:${state.currentYear}:contracts`);
  const contracts: ActiveSmugglingContract[] = [];
  const usedDestIds = new Set<string>();

  for (let i = 0; i < Math.min(4, templates.length, candidates.length); i += 1) {
    const tpl = templates[(seed + i * 3) % templates.length];
    let dest = candidates[(seed + i * 11 + 5) % candidates.length];
    if (usedDestIds.has(dest.id)) {
      dest = candidates.find(p=>!usedDestIds.has(p.id))!;
    }
    usedDestIds.add(dest.id);

    const demand = computePlanetMarketDemand(dest, state, catalog);
    const marketMult = demand.venueMultipliers[tpl.venueSynergy] ?? demand.overallMultiplier;
    const regionMultiplier =
      dest.region === origin.region ? 1.0 : dest.region === 'Unknown Regions' ? 1.38 : 1.18;
    const payout = Math.round(tpl.basePayout * marketMult * regionMultiplier);

    contracts.push({
      id: `ct_${origin.id}_${dest.id}_${tpl.id}_${state.currentYear}`,
      templateId: tpl.id,
      cargoName: tpl.cargoName,
      isContraband: tpl.isContraband,
      venueSynergy: tpl.venueSynergy,
      originPlanetId: origin.id,
      originPlanetName: origin.name,
      destinationPlanetId: dest.id,
      destinationPlanetName: dest.name,
      payoutCredits: payout,
      marketMultiplier: Number(marketMult.toFixed(2)),
      heatOnComplete: tpl.heatOnComplete,
      acceptedYear: state.currentYear,
      expiresYear: state.currentYear + 4,
    });
  }

  return contracts;
}

export function acceptSmugglingContract(
  state: CharacterState,
  contract: ActiveSmugglingContract,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot sign freight manifests while detained.' };
  }
  const contractGate = checkSmugglingContractAccess(state, contract.isContraband);
  if (!contractGate.allowed) {
    return { state, success: false, message: contractGate.reason! };
  }
  if (contract.isContraband && (state.ownedStarshipIds ?? []).length === 0) {
    return {
      state,
      success: false,
      message: 'Contraband smuggling runs require owning a personal starship.',
    };
  }
  if (catalog) {
    const dest = catalog.planets.find(p=>p.id===contract.destinationPlanetId);
    if (!dest || contract.originPlanetId !== state.currentPlanetId || dest.id === state.currentPlanetId)
      return { state, success:false, message:'This manifest is no longer offered from your current port.' };
    if (dest.region.toLowerCase().includes('unknown')) {
      const ship=getBestHyperdriveShip(state,catalog);
      const hyperdrive=ship?getEffectiveShipStats(state,ship).hyperdriveRating:null;
      if (hyperdrive===null || hyperdrive > UNKNOWN_REGIONS_MAX_HYPERDRIVE)
        return { state, success:false, message:'This destination requires a faster hyperdrive.' };
    }
  }
  const frontier = ensureFrontierState(state);
  const maxSlots = getMaxActiveContracts(state, catalog);
  if (frontier.activeContracts.length >= maxSlots) {
    return {
      state,
      success: false,
      message: `Cargo manifest full (${maxSlots}/${maxSlots} active contracts). Deliver or abandon one first.`,
    };
  }
  if (frontier.activeContracts.some((c) => c.id === contract.id)) {
    return { state, success: false, message: 'Manifest already loaded into your hold.' };
  }

  const msg = `Loaded ${contract.cargoName} bound for ${contract.destinationPlanetName} (${contract.payoutCredits.toLocaleString()} cr payout).`;
  return {
    state: {
      ...state,
      frontier: {
        ...frontier,
        activeContracts: [...frontier.activeContracts, contract],
      },
      chronicle: prependChronicle(makeChronicle(
          state,
          'contract_sign',
          contract.isContraband ? 'warning' : 'life',
          `${contract.isContraband ? 'Smuggling Run' : 'Freight Manifest'}: ${contract.destinationPlanetName}`,
          msg
        ), state.chronicle),
    },
    success: true,
    message: msg,
  };
}

export function abandonSmugglingContract(
  state: CharacterState,
  contractId: string
): { state: CharacterState; success: boolean; message: string } {
  const frontier = ensureFrontierState(state);
  const found = frontier.activeContracts.find((c) => c.id === contractId);
  if (!found) {
    return { state, success: false, message: 'Contract not found.' };
  }
  return {
    state: {
      ...state,
      frontier: {
        ...frontier,
        activeContracts: frontier.activeContracts.filter((c) => c.id !== contractId),
      },
    },
    success: true,
    message: `Jettisoned contract for ${found.cargoName} (${found.destinationPlanetName}).`,
  };
}

export function settleArrivingSmugglingContracts(
  state: CharacterState,
  destinationPlanetId: string,
  routeId: HyperlaneRouteId,
  catalog?: GameCatalog
): { state: CharacterState; deliveredCount: number; totalEarned: number; summaryNote: string } {
  const frontier = ensureFrontierState(state);
  const matching = frontier.activeContracts.filter(
    (c) => c.destinationPlanetId === destinationPlanetId
  );
  if (matching.length === 0) {
    return { state, deliveredCount: 0, totalEarned: 0, summaryNote: '' };
  }

  const route = getHyperlaneRoutes(catalog).find((r) => r.id === routeId);
  const amenity = getActiveCabinAmenity(state, catalog);
  const formationBonuses = getActiveFleetFormationBonuses(state, catalog);
  const ownedVenues = state.ownedVenues ?? [];
  const hasSmugglingBaffles = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('smuggling_baffles')
  );

  let totalEarned = 0;
  let totalHeat = 0;
  const notes: string[] = [];

  for (const c of matching) {
    let mult = 1;
    if (c.isContraband && route) {
      mult += route.smugglingBonusPct / 100;
    }
    if (c.isContraband && amenity?.id === 'smuggler_hold') {
      mult += 0.12;
    }
    if (c.isContraband && hasSmugglingBaffles) {
      mult += 0.1;
    }
    if (formationBonuses.smugglingPayoutBonusPct > 0) {
      mult += formationBonuses.smugglingPayoutBonusPct / 100;
    }
    const venueMatch = ownedVenues.some(
      (v) =>
        (venuePlanetId(v,catalog) === destinationPlanetId) &&
        v.typeId === c.venueSynergy
    );
    if (venueMatch) {
      mult += 0.2;
    }
    const earned = Math.round(c.payoutCredits * mult);
    totalEarned += earned;
    let contractHeat =
      c.isContraband && hasSmugglingBaffles
        ? Math.max(0, c.heatOnComplete - 2)
        : c.heatOnComplete;
    if (formationBonuses.heatDeltaOnRun !== 0) {
      contractHeat = Math.max(0, contractHeat + formationBonuses.heatDeltaOnRun);
    }
    totalHeat += contractHeat;
    notes.push(
      `${c.cargoName} (+${earned.toLocaleString()} cr${venueMatch ? ' · Venue Synergy' : ''})`
    );
  }

  const remaining = frontier.activeContracts.filter(
    (c) => c.destinationPlanetId !== destinationPlanetId
  );
  const summaryNote = `Delivered ${notes.join('; ')}.`;

  return {
    state: {
      ...state,
      credits: state.credits + totalEarned,
      peakCredits: Math.max(state.peakCredits, state.credits + totalEarned),
      galactic_heat: clamp(state.galactic_heat + totalHeat, 0, 100),
      frontier: {
        ...frontier,
        activeContracts: remaining,
        completedContractsCount: frontier.completedContractsCount + matching.length,
      },
      chronicle: prependChronicle(makeChronicle(
          state,
          'contract_deliver',
          'milestone',
          `Cargo Delivered on ${matching[0].destinationPlanetName}`,
          summaryNote
        ), state.chronicle),
    },
    deliveredCount: matching.length,
    totalEarned,
    summaryNote,
  };
}
