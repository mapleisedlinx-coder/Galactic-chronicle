import { isPositiveWholeQuantity } from '../limits';
import type { CharacterState, GalacticMarketSecurity, GameCatalog, PortfolioHolding } from '../types';
import { checkGalacticExchangeAccess } from '../ageAndRoleGates';
import { evaluateLifeRibbons } from '../legacyAndCharity';

export function getMarketPrice(state: CharacterState, sec: GalacticMarketSecurity): number {
  return state.marketPrices?.[sec.id] ?? sec.basePrice;
}

export function buyMarketAsset(
  state: CharacterState,
  securityId: string,
  shares: number,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison || !isPositiveWholeQuantity(shares)) {
    return { state, success: false, message: 'Trade unavailable.' };
  }
  const marketGate = checkGalacticExchangeAccess(state.age);
  if (!marketGate.allowed) {
    return { state, success: false, message: marketGate.reason! };
  }
  const sec = (catalog.life.galacticMarket ?? []).find((s) => s.id === securityId);
  if (!sec) return { state, success: false, message: 'Security not found.' };
  const price = getMarketPrice(state, sec);
  const totalCost = price * shares;
  if (state.credits < totalCost) {
    return { state, success: false, message: `Requires ${totalCost.toLocaleString()} cr.` };
  }
  const prev = state.portfolio?.[sec.id] ?? { shares: 0, avgCost: 0 };
  const newShares = prev.shares + shares;
  const newAvg = Math.round((prev.shares * prev.avgCost + totalCost) / newShares);
  const boughtState: CharacterState = {
    ...state,
    credits: state.credits - totalCost,
    portfolio: {
      ...(state.portfolio ?? {}),
      [sec.id]: { shares: newShares, avgCost: newAvg },
    },
    marketPrices: {
      ...(state.marketPrices ?? {}),
      [sec.id]: price,
    },
  };
  boughtState.unlockedRibbonIds = evaluateLifeRibbons(boughtState, catalog).unlockedRibbonIds;
  return {
    success: true,
    message: `Bought ${shares} ${sec.ticker} @ ${price.toLocaleString()} cr.`,
    state: boughtState,
  };
}

export function sellMarketAsset(
  state: CharacterState,
  securityId: string,
  shares: number,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison || !isPositiveWholeQuantity(shares)) {
    return { state, success: false, message: 'Trade unavailable.' };
  }
  const marketGate = checkGalacticExchangeAccess(state.age);
  if (!marketGate.allowed) {
    return { state, success: false, message: marketGate.reason! };
  }
  const sec = (catalog.life.galacticMarket ?? []).find((s) => s.id === securityId);
  if (!sec) return { state, success: false, message: 'Security not found.' };
  const prev = state.portfolio?.[sec.id];
  if (!prev || prev.shares <= 0) {
    return { state, success: false, message: 'No shares owned.' };
  }
  const qty = Math.min(shares, prev.shares);
  const price = getMarketPrice(state, sec);
  const proceeds = qty * price;
  const nextCredits = state.credits + proceeds;
  const nextPortfolio: Record<string, PortfolioHolding> = { ...(state.portfolio ?? {}) };
  if (prev.shares - qty <= 0) {
    delete nextPortfolio[sec.id];
  } else {
    nextPortfolio[sec.id] = { shares: prev.shares - qty, avgCost: prev.avgCost };
  }
  return {
    success: true,
    message: `Sold ${qty} ${sec.ticker} for +${proceeds.toLocaleString()} cr.`,
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      portfolio: nextPortfolio,
    },
  };
}
