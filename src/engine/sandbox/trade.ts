import { prependChronicle } from '../chronicle/entries';
import { clampInteger as clamp, isPositiveWholeQuantity } from '../limits';
import { checkTradeCargoAccess } from '../ageAndRoleGates';
import { getWarAndDiplomacyEconomyModifiers } from '../economyModifiers';
import type {
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  PlanetCommodityQuote,
  TradeCommodityDef,
  TradeCommodityId,
  TradeManifestState,
} from '../types';
import { hashSeed, makeSandboxLogId } from './shared';
import type { RngFn } from './shared';

// ============================================================================
// 2. PLANETARY TRADE & CONTRABAND SMUGGLING
// ============================================================================
export const TRADE_COMMODITIES: readonly TradeCommodityDef[] = [
  {
    id: 'coaxium',
    name: 'Refined Coaxium Hyperfuel',
    basePrice: 280,
    unitMass: 1,
    contraband: false,
    description: 'High-energy starship hyperfuel prized on Core worlds and besieged shipyards.',
  },
  {
    id: 'bacta_vials',
    name: 'Thyferran Bacta Canisters',
    basePrice: 210,
    unitMass: 1,
    contraband: false,
    description: 'Essential trauma medicine commanding massive premiums in war zones.',
  },
  {
    id: 'tibanna_gas',
    name: 'Bespin Tibanna Gas',
    basePrice: 165,
    unitMass: 1,
    contraband: false,
    description: 'Blaster and repulsorlift plasma gas abundant near Cloud City and industrial rims.',
  },
  {
    id: 'beskar_ore',
    name: 'Raw Beskar Ingots',
    basePrice: 520,
    unitMass: 2,
    contraband: false,
    description: 'Rare Mandalorian alloy forged in armor foundries.',
  },
  {
    id: 'spice_ryll',
    name: 'Kessel Ryll Spice (Contraband)',
    basePrice: 360,
    unitMass: 1,
    contraband: true,
    description: 'Illegal syndicate spice carrying high smuggling profits—and customs inspection risks.',
  },
  {
    id: 'kyber_shards',
    name: 'Unregistered Kyber Shards (Contraband)',
    basePrice: 640,
    unitMass: 1,
    contraband: true,
    description: 'Restricted Force-attuned crystals sought by collectors and secret weapons labs.',
  },
];

export function ensureTradeManifest(state: CharacterState): TradeManifestState {
  return (
    state.tradeManifest ?? {
      cargo: {},
      avgCost: {},
      totalProfitEarned: 0,
      smugglingRunsCompleted: 0,
    }
  );
}

export function getMaxCargoCapacity(state: CharacterState, catalog: GameCatalog): number {
  let capacity = 6; // Personal shuttle courier locker baseline
  for (const sid of state.ownedStarshipIds ?? []) {
    const ship = catalog.starships.find((s) => s.id === sid);
    if (ship) {
      capacity += Math.max(4, ship.cargo_capacity);
    }
    const upgrades = state.shipUpgradesByShipId?.[sid] ?? [];
    if (upgrades.includes('smuggling_baffles')) {
      capacity += 12;
    }
  }
  const hangarLevel = state.stronghold?.wingLevels?.orbital_hangar ?? 0;
  capacity += hangarLevel * 10;
  return capacity;
}

export function getUsedCargoSpace(state: CharacterState): number {
  const manifest = ensureTradeManifest(state);
  let used = 0;
  for (const def of TRADE_COMMODITIES) {
    used += (manifest.cargo[def.id] ?? 0) * def.unitMass;
  }
  return used;
}

export function getPlanetCommodityQuotes(
  state: CharacterState,
  planetId: string,
  catalog: GameCatalog
): PlanetCommodityQuote[] {
  const planet = catalog.planets.find((p) => p.id === planetId);
  const siege = (state.activeSieges ?? []).find((s) => s.planetId === planetId);
  const regionLower = (planet?.region ?? '').toLowerCase();
  const isCore = regionLower.includes('core') || regionLower.includes('inner');
  const isOuter = regionLower.includes('outer') || regionLower.includes('hutt') || regionLower.includes('wild');

  return TRADE_COMMODITIES.map((def) => {
    const seed = hashSeed(`${planetId}:${def.id}:${state.currentYear}`);
    let multiplier = 0.84 + ((seed % 42) / 100); // 0.84 .. 1.25

    // Planetary regional lore specializations
    if (def.id === 'tibanna_gas' && (planetId === 'bespin' || planetId === 'kuat')) multiplier *= 0.68;
    if (def.id === 'coaxium' && (planetId === 'kessel' || planetId === 'corellia')) multiplier *= 0.72;
    if (def.id === 'beskar_ore' && planetId === 'mandalore') multiplier *= 0.66;
    if (def.id === 'spice_ryll' && (planetId === 'kessel' || planetId === 'nar_shaddaa')) multiplier *= 0.68;
    if (def.id === 'kyber_shards' && (planet?.force_nexus || planetId === 'ilum')) multiplier *= 0.72;

    if (isCore && (def.id === 'coaxium' || def.id === 'beskar_ore' || def.id === 'kyber_shards')) {
      multiplier *= 1.22;
    }
    if (isOuter && def.id === 'bacta_vials') {
      multiplier *= 1.18;
    }

    const warEcon = getWarAndDiplomacyEconomyModifiers(state,planetId,catalog);
    if (def.contraband) {
      multiplier *= warEcon.contrabandPriceMultiplier;
    } else {
      multiplier *= warEcon.legalCargoMultiplier;
    }

    let blockadeBoost = false;
    if (siege) {
      if (def.id === 'bacta_vials' || def.id === 'coaxium' || def.id === 'tibanna_gas') {
        multiplier *= siege.blockadeActive ? 1.55 : 1.32;
        blockadeBoost = true;
      } else if (def.contraband && siege.blockadeActive) {
        multiplier *= 1.45;
        blockadeBoost = true;
      }
    }

    const price = Math.max(40, Math.round(def.basePrice * multiplier));
    const deltaPct = Math.round(((price - def.basePrice) / def.basePrice) * 100);
    const trend: PlanetCommodityQuote['trend'] = blockadeBoost
      ? 'blockade_boom'
      : deltaPct >= 18
        ? 'shortage'
        : deltaPct <= -16
          ? 'surplus'
          : 'steady';

    return {
      commodityId: def.id,
      price,
      trend,
      deltaPct,
    };
  });
}

export function buyTradeCargo(
  state: CharacterState,
  commodityId: TradeCommodityId,
  qty: number,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  const tradeGate = checkTradeCargoAccess(state.age);
  if (!tradeGate.allowed) {
    return {
      state,
      success: false,
      message: tradeGate.reason ?? 'Interstellar commodity trading requires Age 18+.',
    };
  }
  if (!isPositiveWholeQuantity(qty)) return { state, success: false, message: 'Quantity must be a positive whole number.' };

  const def = TRADE_COMMODITIES.find((c) => c.id === commodityId);
  if (!def) return { state, success: false, message: 'Commodity not found.' };

  const quotes = getPlanetCommodityQuotes(state, state.currentPlanetId, catalog);
  const quote = quotes.find((q) => q.commodityId === commodityId);
  const price = quote?.price ?? def.basePrice;
  const totalCost = price * qty;
  if (state.credits < totalCost) {
    return {
      state,
      success: false,
      message: `Need ${totalCost.toLocaleString()} credits to purchase ${qty}× ${def.name}.`,
    };
  }

  const maxCap = getMaxCargoCapacity(state, catalog);
  const used = getUsedCargoSpace(state);
  const neededMass = qty * def.unitMass;
  if (used + neededMass > maxCap) {
    return {
      state,
      success: false,
      message: `Cargo hold full (${used}/${maxCap} tons). Need ${neededMass} tons free.`,
    };
  }

  const manifest = ensureTradeManifest(state);
  const prevQty = manifest.cargo[commodityId] ?? 0;
  const prevAvg = manifest.avgCost[commodityId] ?? price;
  const nextQty = prevQty + qty;
  const nextAvg = Math.round((prevQty * prevAvg + totalCost) / nextQty);

  return {
    success: true,
    message: `Loaded ${qty}× ${def.name} for ${totalCost.toLocaleString()} cr (${price} cr/u).`,
    state: {
      ...state,
      credits: state.credits - totalCost,
      tradeManifest: {
        ...manifest,
        cargo: {
          ...manifest.cargo,
          [commodityId]: nextQty,
        },
        avgCost: {
          ...manifest.avgCost,
          [commodityId]: nextAvg,
        },
      },
    },
  };
}

export function sellTradeCargo(
  state: CharacterState,
  commodityId: TradeCommodityId,
  qty: number,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  const tradeGate = checkTradeCargoAccess(state.age);
  if (!tradeGate.allowed) {
    return {
      state,
      success: false,
      message: tradeGate.reason ?? 'Interstellar commodity trading requires Age 18+.',
    };
  }
  if (!isPositiveWholeQuantity(qty)) return { state, success: false, message: 'Quantity must be a positive whole number.' };

  const def = TRADE_COMMODITIES.find((c) => c.id === commodityId);
  if (!def) return { state, success: false, message: 'Commodity not found.' };

  const manifest = ensureTradeManifest(state);
  const owned = manifest.cargo[commodityId] ?? 0;
  if (owned <= 0) return { state, success: false, message: `No ${def.name} in cargo hold.` };
  const sellQty = Math.min(owned, qty);

  const quotes = getPlanetCommodityQuotes(state, state.currentPlanetId, catalog);
  const quote = quotes.find((q) => q.commodityId === commodityId);
  const price = quote?.price ?? def.basePrice;
  const gross = sellQty * price;
  const avg = manifest.avgCost[commodityId] ?? price;
  const profit = (price - avg) * sellQty;

  // Contraband Customs Inspection Risk when unloading illegal freight
  let heatGain = 0;
  let customsPenalty = 0;
  if (def.contraband) {
    const bafflesCount = (state.ownedStarshipIds ?? []).filter((sid) =>
      (state.shipUpgradesByShipId?.[sid] ?? []).includes('smuggling_baffles')
    ).length;
    const shadowLevel = state.stronghold?.wingLevels?.shadow_relay ?? 0;
    const scanChance = Math.max(0.05, 0.28 - bafflesCount * 0.1 - shadowLevel * 0.04);
    if (rng() < scanChance) {
      customsPenalty = Math.round(gross * 0.22);
      heatGain = 8;
    } else {
      heatGain = 3;
    }
  }

  const netGain = Math.max(0, gross - customsPenalty);
  const nextCredits = state.credits + netGain;
  const remaining = owned - sellQty;
  const nextCargo = { ...manifest.cargo };
  const nextAvgCost = { ...manifest.avgCost };
  if (remaining <= 0) {
    delete nextCargo[commodityId];
    delete nextAvgCost[commodityId];
  } else {
    nextCargo[commodityId] = remaining;
  }

  const entry: ChronicleEntry = {
    id: makeSandboxLogId('trade_sell', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: customsPenalty > 0 ? 'warning' : 'life',
    title: `Cargo Sold: ${sellQty}× ${def.name}`,
    body: `Sold ${sellQty}× ${def.name} on ${
      catalog.planets.find((p) => p.id === state.currentPlanetId)?.name ?? state.currentPlanetId
    } for ${netGain.toLocaleString()} cr (${profit >= 0 ? `+${profit.toLocaleString()}` : profit.toLocaleString()} net profit${
      customsPenalty > 0 ? `, -${customsPenalty.toLocaleString()} customs bribe` : ''
    }).`,
  };

  return {
    success: true,
    message:
      customsPenalty > 0
        ? `Customs bribed (-${customsPenalty.toLocaleString()} cr)! Cleared ${netGain.toLocaleString()} cr.`
        : `Sold ${sellQty}× ${def.name} for +${netGain.toLocaleString()} cr (${profit >= 0 ? `+${profit.toLocaleString()} profit` : `${profit.toLocaleString()} loss`})!`,
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      galactic_heat: clamp((state.galactic_heat ?? 0) + heatGain, 0, 100),
      tradeManifest: {
        ...manifest,
        cargo: nextCargo,
        avgCost: nextAvgCost,
        totalProfitEarned: manifest.totalProfitEarned + Math.max(0, profit - customsPenalty),
        smugglingRunsCompleted: manifest.smugglingRunsCompleted + (def.contraband ? 1 : 0),
      },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
