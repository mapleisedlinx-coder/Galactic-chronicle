import { prependChronicle } from './chronicle/entries';
import { lifeDecisionBusy } from './lifeAvailability';
import { clampRange as clamp, isPositiveWholeQuantity } from './limits';
import { activeRegionalCause } from './regionalCauses';
import { adjustment, percent, regionAt,planetEconomy } from './regions';
import { market } from './livingWorld';
import commoditiesJson from '../data/galactic_commodities.json';
import { checkGalacticExchangeAccess, checkTradeCargoAccess } from './ageAndRoleGates';
import { makeMonotonicChronicleId } from './chronicleIds';
import { getStarshipDeckBonuses } from './forgeAndShowdowns';
import { getCanonDivergenceBonusSummary } from './canonDivergence';
import { getLivingCompanionBonuses } from './livingCompanions';
import { evaluateBorderShiftImpact } from './borderShiftImpact';
import type {
  CharacterState,
  GalacticCommodityDef,
  GalacticMarketPortfolio,
  GameCatalog,
} from './types';

const COMMODITIES: GalacticCommodityDef[] = (
  commoditiesJson as unknown as { commodities: GalacticCommodityDef[] }
).commodities;

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

export function getAllGalacticCommodities(): GalacticCommodityDef[] {
  return COMMODITIES;
}

export function ensureGalacticMarketPortfolio(state: CharacterState): GalacticMarketPortfolio {
  const raw = state.galacticMarket;
  if (!raw || typeof raw !== 'object') {
    return { cargo: {}, totalProfitEarned: 0, tradesCompleted: 0 };
  }
  const cleanCargo: GalacticMarketPortfolio['cargo'] = {};
  if (raw.cargo && typeof raw.cargo === 'object') {
    for (const [id, entry] of Object.entries(raw.cargo)) {
      if (!entry || !COMMODITIES.some((c) => c.id === id)) continue;
      const units = Math.max(0, Math.round(Number.isFinite(entry.units) ? entry.units : 0));
      if (units <= 0) continue;
      cleanCargo[id] = {
        commodityId: id,
        units,
        avgCostBasis: Math.max(100, Math.round(Number.isFinite(entry.avgCostBasis) ? entry.avgCostBasis : 1000)),
      };
    }
  }
  return {
    cargo: cleanCargo,
    totalProfitEarned: Number.isFinite(raw.totalProfitEarned) ? Math.round(raw.totalProfitEarned) : 0,
    tradesCompleted: Number.isFinite(raw.tradesCompleted) ? Math.max(0, Math.round(raw.tradesCompleted)) : 0,
    lastTradeYear: raw.lastTradeYear,
  };
}

export function getCargoHoldCapacity(state: CharacterState): {
  used: number;
  capacity: number;
  hasStarship: boolean;
} {
  const portfolio = ensureGalacticMarketPortfolio(state);
  const used = Object.values(portfolio.cargo).reduce((sum, e) => sum + e.units, 0);
  const ships = (state.ownedStarshipIds ?? []).length;
  const deck = getStarshipDeckBonuses(state);
  const hasHiddenHold = deck.installedIds.includes('hidden_smuggling_hold');
  const hasFastDrive = deck.installedIds.includes('class_05_hyperdrive');
  const baseCap = ships > 0 ? 12 + Math.min(24, (ships - 1) * 6) : 4;
  const capacity = baseCap + (hasHiddenHold ? 10 : 0) + (hasFastDrive ? 4 : 0);
  return { used, capacity, hasStarship: ships > 0 };
}

export function resolvePlanetMarketBiome(planetId: string, planetName?: string): string {
  const key = `${planetId} ${planetName ?? ''}`.toLowerCase();
  if (/coruscant|corellia|hosnian|kuati|kuat|alderaan|chandril|naboo|canto/.test(key)) return 'core';
  if (/tatooine|jakku|geonosis|ryloth|mandalore|jedha/.test(key)) return 'desert';
  if (/hoth|ilum|mygeeto|csilla|starkiller/.test(key)) return 'ice';
  if (/kashyyyk|endor|yavin|dagobah|felucia|dathomir|thyferra|takodana/.test(key)) return 'forest';
  if (/mustafar|sullust|kessel|malachor|exegol/.test(key)) return 'volcanic';
  if (/nar_shaddaa|nal_hutta|ord_mantell|cantina|batuu/.test(key)) return 'cantina';
  return 'unknown';
}

export interface CommodityMarketQuote {
  def: GalacticCommodityDef;
  unitPrice: number;
  deltaPct: number; // vs basePrice (-45..+85)
  trend: 'surge' | 'surplus' | 'steady';
  reason: string;
  ownedUnits: number;
  avgCostBasis: number;
  unrealizedProfitPerUnit: number;
}

export function getGalacticMarketQuotes(
  state: CharacterState,
  catalog?: GameCatalog | null
): CommodityMarketQuote[] {
  const planet = catalog?.planets.find((p) => p.id === state.currentPlanetId);
  const biome = resolvePlanetMarketBiome(state.currentPlanetId, planet?.name);
  const local=catalog?planetEconomy(state,catalog,state.currentPlanetId):undefined;
  const regional = local?.regional??adjustment(regionAt(state, planet?.region));
  const cause=local?.cause??activeRegionalCause(state,state.currentPlanetId);
  const portfolio = ensureGalacticMarketPortfolio(state);
  const canon = getCanonDivergenceBonusSummary(state);

  const isWartimeEra =
    state.eraId === 'clone_wars' ||
    state.eraId === 'galactic_civil_war' ||
    state.eraId === 'great_galactic_war' ||
    state.eraId === 'first_order_war' ||
    state.eraId === 'yuuzhan_vong_war' ||
    (state.militaryCombat?.deploymentsUsedThisYear ?? 0) > 0;

  const climate = state.world ? market(state) : null;
  const borderImpact = catalog ? evaluateBorderShiftImpact(state, catalog, state.currentPlanetId) : null;
  return COMMODITIES.map((def) => {
    let mult = 1.0;
    let reason = 'Standard sector exchange parity';

    if (def.cheapBiomes.includes(biome)) {
      mult *= 0.68;
      reason = `Local surplus on ${planet?.name ?? state.homeworld} — prime buy window`;
    } else if (def.expensiveBiomes.includes(biome)) {
      mult *= 1.38;
      reason = `High import demand on ${planet?.name ?? state.homeworld} — prime sell window`;
    }

    if (isWartimeEra && def.warMultiplier !== 1) {
      mult *= def.warMultiplier;
      if (def.warMultiplier > 1.25) {
        reason = `Wartime blockade shortage driving ${def.category.toLowerCase()} premiums`;
      }
    }

    // Canon divergence ripple: Rim Trade League boosts trade margins
    if (canon.smugglingYieldBonusPct > 0 && def.illegal) {
      mult *= 1.08;
    }

    if (climate && climate.price !== 1) {
      mult *= climate.price;
      reason = climate.name + ' · ' + reason;
    }
    if (!def.illegal) {
      const cargo=local?.cargo??(regional.cargo+(cause&&cause.source!=='region'?cause.cargo:0));
      if(cargo){mult*=1+cargo/100;reason=(cause?.label??planet?.region??'Sector inventory')+' '+percent(cargo)+' · '+reason;}
    }
    // Long-standing changed customs are distinct from the finite border incident.
    // Never stack the same siege/occupation price premium from borderImpact on
    // top of the canonical legal cargo signal. Contraband retains its own
    // lawful customs-risk pricing, not the household cost multiplier.
    if (borderImpact?.isFlipped&&cause?.source!=='border') {
      const borderMult=def.illegal?1.14:1.08;
      mult*=borderMult;reason=borderImpact.controllerName+' customs · '+reason;
    }
    const wave = (deterministicHash(`${state.currentPlanetId}:${state.currentYear}:${def.id}`) - 0.5) * 0.8 * def.volatility;
    mult = clamp(mult * (1 + wave), 0.52, 2.05);

    const unitPrice = Math.max(250, Math.round((def.basePrice * mult) / 50) * 50);
    const deltaPct = Math.round(((unitPrice - def.basePrice) / def.basePrice) * 100);
    const trend: CommodityMarketQuote['trend'] =
      deltaPct >= 14 ? 'surge' : deltaPct <= -14 ? 'surplus' : 'steady';

    const holding = portfolio.cargo[def.id];
    const ownedUnits = holding?.units ?? 0;
    const avgCostBasis = holding?.avgCostBasis ?? 0;
    const unrealizedProfitPerUnit = ownedUnits > 0 ? unitPrice - avgCostBasis : 0;

    return {
      def,
      unitPrice,
      deltaPct,
      trend,
      reason,
      ownedUnits,
      avgCostBasis,
      unrealizedProfitPerUnit,
    };
  });
}

export function buyGalacticCommodity(
  state: CharacterState,
  catalog: GameCatalog,
  commodityId: string,
  quantity: number
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Deceased characters cannot trade commodities.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Trading is locked while imprisoned.' };
  }
  if (lifeDecisionBusy(state)) {
    return { state, success: false, message: 'Complete the current decision or voyage before trading cargo.' };
  }
  const exchangeGate = checkGalacticExchangeAccess(state.age);
  if (!exchangeGate.allowed) {
    return {
      state,
      success: false,
      message: exchangeGate.reason ?? 'Requires Age 16+ to trade on the Galactic Exchange.',
    };
  }
  if (!isPositiveWholeQuantity(quantity)) return {state,success:false,message:'Enter a positive whole number of crates.'};
  const qty = quantity;
  const quotes = getGalacticMarketQuotes(state, catalog);
  const quote = quotes.find((q) => q.def.id === commodityId);
  if (!quote) {
    return { state, success: false, message: `Unknown commodity: ${commodityId}` };
  }
  if (quote.def.illegal) {
    const contrabandGate = checkTradeCargoAccess(state.age);
    if (!contrabandGate.allowed) {
      return {
        state,
        success: false,
        message: contrabandGate.reason ?? 'Contraband commodity trading requires Age 18+.',
      };
    }
  }
  const cap = getCargoHoldCapacity(state);
  if (cap.used + qty > cap.capacity) {
    return {
      state,
      success: false,
      message: `Cargo hold full (${cap.used}/${cap.capacity} crates). Acquire a starship or install a Hidden Smuggling Hold for more space.`,
    };
  }
  const totalCost = quote.unitPrice * qty;
  if (state.credits < totalCost) {
    return {
      state,
      success: false,
      message: `Need ${totalCost.toLocaleString()} cr to purchase ${qty}× ${quote.def.name}.`,
    };
  }

  const portfolio = ensureGalacticMarketPortfolio(state);
  const prev = portfolio.cargo[commodityId];
  const nextUnits = (prev?.units ?? 0) + qty;
  const nextBasis = Math.round(
    (((prev?.units ?? 0) * (prev?.avgCostBasis ?? 0)) + totalCost) / nextUnits
  );

  const shipDeck = getStarshipDeckBonuses(state);
  const compBonus = getLivingCompanionBonuses(state);
  const stealthShield = shipDeck.heatReduction + compBonus.heatReduction;
  const rawContrabandHeat = Math.min(8, qty * 2);
  const netContrabandHeat = quote.def.illegal
    ? Math.max(0, rawContrabandHeat - Math.floor(stealthShield / 6))
    : 0;

  const nextState: CharacterState = {
    ...state,
    credits: state.credits - totalCost,
    galactic_heat: netContrabandHeat > 0 ? clamp((state.galactic_heat ?? 0) + netContrabandHeat, 0, 100) : state.galactic_heat,
    galacticMarket: {
      ...portfolio,
      cargo: {
        ...portfolio.cargo,
        [commodityId]: {
          commodityId,
          units: nextUnits,
          avgCostBasis: nextBasis,
        },
      },
      lastTradeYear: state.currentYear,
    },
  };

  return {
    state: nextState,
    success: true,
    message: `Loaded ${qty}× ${quote.def.name} for ${totalCost.toLocaleString()} cr (${quote.unitPrice.toLocaleString()} cr/crate).`,
  };
}

export function sellGalacticCommodity(
  state: CharacterState,
  catalog: GameCatalog,
  commodityId: string,
  quantity: number
): { state: CharacterState; success: boolean; message: string; profit: number } {
  if (!state.alive) {
    return { state, success: false, message: 'Deceased characters cannot trade commodities.', profit: 0 };
  }
  if (state.prison) {
    return { state, success: false, message: 'Trading is locked while imprisoned.', profit: 0 };
  }
  if (lifeDecisionBusy(state)) {
    return { state, success: false, message: 'Complete the current decision or voyage before trading cargo.', profit: 0 };
  }
  const exchangeGate = checkGalacticExchangeAccess(state.age);
  if (!exchangeGate.allowed) {
    return {
      state,
      success: false,
      message: exchangeGate.reason ?? 'Requires Age 16+ to trade on the Galactic Exchange.',
      profit: 0,
    };
  }
  const portfolio = ensureGalacticMarketPortfolio(state);
  const holding = portfolio.cargo[commodityId];
  if (!holding || holding.units <= 0) {
    return { state, success: false, message: 'You do not hold any crates of this commodity.', profit: 0 };
  }
  if (!isPositiveWholeQuantity(quantity)) return {state,success:false,message:'Enter a positive whole number of crates.',profit:0};
  const qty = Math.min(quantity, holding.units);
  const quotes = getGalacticMarketQuotes(state, catalog);
  const quote = quotes.find((q) => q.def.id === commodityId);
  if (!quote) {
    return { state, success: false, message: `Unknown commodity: ${commodityId}`, profit: 0 };
  }
  if (quote.def.illegal) {
    const contrabandGate = checkTradeCargoAccess(state.age);
    if (!contrabandGate.allowed) {
      return {
        state,
        success: false,
        message: contrabandGate.reason ?? 'Contraband commodity trading requires Age 18+.',
        profit: 0,
      };
    }
  }

  const revenue = quote.unitPrice * qty;
  const costBasis = holding.avgCostBasis * qty;
  const profit = revenue - costBasis;

  const nextCargo = { ...portfolio.cargo };
  if (holding.units - qty <= 0) {
    delete nextCargo[commodityId];
  } else {
    nextCargo[commodityId] = {
      ...holding,
      units: holding.units - qty,
    };
  }

  const nextCredits = state.credits + revenue;
  const nextChronicle =
    profit >= 5000
      ? prependChronicle({
            id: makeMonotonicChronicleId('trade', state.currentYear, state.age, state.chronicle.length + 1),
            year: state.currentYear,
            age: state.age,
            type: 'career' as const,
            title: `Exchange Windfall: ${quote.def.name}`,
            body: `Sold ${qty}× ${quote.def.name} for ${revenue.toLocaleString()} cr (+${profit.toLocaleString()} cr net arbitrage profit).`,
          }, state.chronicle)
      : state.chronicle;

  const nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    galacticMarket: {
      cargo: nextCargo,
      totalProfitEarned: portfolio.totalProfitEarned + profit,
      tradesCompleted: portfolio.tradesCompleted + 1,
      lastTradeYear: state.currentYear,
    },
    stats: {
      ...state.stats,
      intellect: clamp(state.stats.intellect + (profit >= 6000 ? 1 : 0), 0, 100),
      morale: clamp(state.stats.morale + (profit > 0 ? 2 : -1), 0, 100),
    },
    chronicle: nextChronicle,
  };

  return {
    state: nextState,
    success: true,
    profit,
    message: `Sold ${qty}× ${quote.def.name} for ${revenue.toLocaleString()} cr (${profit >= 0 ? `+${profit.toLocaleString()}` : profit.toLocaleString()} cr profit).`,
  };
}

export function inheritGalacticMarketForHeir(parentState: CharacterState): GalacticMarketPortfolio {
  const prev = ensureGalacticMarketPortfolio(parentState);
  return {
    cargo: { ...prev.cargo },
    totalProfitEarned: 0,
    tradesCompleted: 0,
  };
}
