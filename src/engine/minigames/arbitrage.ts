import type { RngFn } from '../enginePrimitives';
// ============================================================================
// GALACTIC EXCHANGE TRADE ARBITRAGE (Live Catalysts & Portfolio Margin)
// ============================================================================
export type TradeCommodity = 'coaxium' | 'bacta';

export interface TradeNewsEvent {
  headline: string;
  coaxiumBias: number;
  bactaBias: number;
}

export interface TradeArbitrageState {
  /** Optional profession-specific commodity market (same real trading rules). */
  goods?: readonly [string, string];
  tick: number;
  maxTicks: number;
  credits: number;
  targetCredits: number;
  coaxiumPrice: number;
  bactaPrice: number;
  coaxiumQty: number;
  bactaQty: number;
  coaxiumHistory: number[];
  bactaHistory: number[];
  upcomingNews: TradeNewsEvent;
  lastActionNote: string;
  finished: boolean;
  won: boolean;
}

const NEWS_DECK: TradeNewsEvent[] = [
  { headline: 'Hydian Way blockade tightens coaxium tankers (+Coaxium)', coaxiumBias: 48, bactaBias: -6 },
  { headline: 'Manaan & Thyferra announce record bacta harvest (-Bacta)', coaxiumBias: 8, bactaBias: -38 },
  { headline: 'Outer Rim border clashes surge fleet & med-bay demand (+Both)', coaxiumBias: 28, bactaBias: 36 },
  { headline: 'Corellian fuel guild releases reserve coaxium canisters (-Coaxium)', coaxiumBias: -44, bactaBias: 14 },
  { headline: 'Sector quarantine drives emergency bacta orders (+Bacta)', coaxiumBias: -8, bactaBias: 46 },
  { headline: 'Free-trade summit stabilizes hyperlane tariffs (Mild Shift)', coaxiumBias: 12, bactaBias: 10 },
];

function marketNews(goods?: readonly [string,string]): TradeNewsEvent[] {
  if (!goods) return NEWS_DECK;
  const [a,b]=goods;
  return [
    {headline:`Delayed deliveries reduce available ${a} (+${a})`,coaxiumBias:48,bactaBias:-6},
    {headline:`Suppliers release extra ${b} (-${b})`,coaxiumBias:8,bactaBias:-38},
    {headline:`Regional orders increase demand for ${a} and ${b} (+Both)`,coaxiumBias:28,bactaBias:36},
    {headline:`New warehouse stock brings ${a} prices down (-${a})`,coaxiumBias:-44,bactaBias:14},
    {headline:`Rush orders raise demand for ${b} (+${b})`,coaxiumBias:-8,bactaBias:46},
    {headline:'Stable shipping rates and mild demand growth (Mild Shift)',coaxiumBias:12,bactaBias:10},
  ];
}
function commodityName(commodity: TradeCommodity, goods?: readonly [string,string]) {
  return commodity==='coaxium' ? goods?.[0] ?? 'Coaxium' : goods?.[1] ?? 'Bacta';
}

export function createTradeArbitrageState(rng: RngFn = Math.random, goods?: readonly [string,string]): TradeArbitrageState {
  const deck=marketNews(goods);
  const newsIdx = Math.floor(rng() * deck.length);
  return {
    goods,
    tick: 1,
    maxTicks: 10,
    credits: 2000,
    targetCredits: 3100,
    coaxiumPrice: 220,
    bactaPrice: 160,
    coaxiumQty: 0,
    bactaQty: 0,
    coaxiumHistory: [205, 212, 220],
    bactaHistory: [172, 165, 160],
    upcomingNews: deck[newsIdx],
    lastActionNote: 'Analyze HoloNet Wire catalysts, buy low, and beat 3,100 cr by Tick 10!',
    finished: false,
    won: false,
  };
}

export function getTradeNetWorth(state: TradeArbitrageState): number {
  return (
    state.credits +
    state.coaxiumQty * state.coaxiumPrice +
    state.bactaQty * state.bactaPrice
  );
}

export function executeTradeOrder(
  state: TradeArbitrageState,
  commodity: TradeCommodity,
  action: 'buy' | 'sell',
  qty = 1
): TradeArbitrageState {
  if (state.finished || qty <= 0) return state;
  const price = commodity === 'coaxium' ? state.coaxiumPrice : state.bactaPrice;
  const held = commodity === 'coaxium' ? state.coaxiumQty : state.bactaQty;

  if (action === 'buy') {
    const affordable = Math.min(qty, Math.floor(state.credits / price));
    if (affordable <= 0) {
      return { ...state, lastActionNote: 'Insufficient trading credits for order.' };
    }
    const cost = affordable * price;
    return {
      ...state,
      credits: state.credits - cost,
      coaxiumQty: commodity === 'coaxium' ? state.coaxiumQty + affordable : state.coaxiumQty,
      bactaQty: commodity === 'bacta' ? state.bactaQty + affordable : state.bactaQty,
      lastActionNote: `Bought ${affordable}× ${commodityName(commodity,state.goods)} @ ${price} cr.`,
    };
  }

  const sellQty = Math.min(qty, held);
  if (sellQty <= 0) {
    return { ...state, lastActionNote: `No ${commodityName(commodity,state.goods)} units held to liquidate.` };
  }
  const proceeds = sellQty * price;
  return {
    ...state,
    credits: state.credits + proceeds,
    coaxiumQty: commodity === 'coaxium' ? state.coaxiumQty - sellQty : state.coaxiumQty,
    bactaQty: commodity === 'bacta' ? state.bactaQty - sellQty : state.bactaQty,
    lastActionNote: `Sold ${sellQty}× ${commodityName(commodity,state.goods)} @ ${price} cr.`,
  };
}

export function stepTradeMarket(
  state: TradeArbitrageState,
  rng: RngFn = Math.random
): TradeArbitrageState {
  if (state.finished) return state;
  const noiseC = Math.round((rng() - 0.45) * 26);
  const noiseB = Math.round((rng() - 0.45) * 22);
  const nextCoaxium = Math.max(95, Math.min(460, state.coaxiumPrice + state.upcomingNews.coaxiumBias + noiseC));
  const nextBacta = Math.max(75, Math.min(360, state.bactaPrice + state.upcomingNews.bactaBias + noiseB));

  const nextTick = state.tick + 1;
  const deck=marketNews(state.goods);
  const nextNewsIdx = Math.floor(rng() * deck.length);

  if (nextTick > state.maxTicks) {
    const liquidatedWorth =
      state.credits + state.coaxiumQty * nextCoaxium + state.bactaQty * nextBacta;
    const won = liquidatedWorth >= state.targetCredits;
    return {
      ...state,
      tick: state.maxTicks,
      credits: liquidatedWorth,
      coaxiumQty: 0,
      bactaQty: 0,
      coaxiumPrice: nextCoaxium,
      bactaPrice: nextBacta,
      coaxiumHistory: [...state.coaxiumHistory, nextCoaxium],
      bactaHistory: [...state.bactaHistory, nextBacta],
      finished: true,
      won,
      lastActionNote: won
        ? `Closing Bell! Liquidated portfolio at ${liquidatedWorth.toLocaleString()} cr!`
        : `Closing Bell: Final worth ${liquidatedWorth.toLocaleString()} cr (target ${state.targetCredits.toLocaleString()} cr).`,
    };
  }

  return {
    ...state,
    tick: nextTick,
    coaxiumPrice: nextCoaxium,
    bactaPrice: nextBacta,
    coaxiumHistory: [...state.coaxiumHistory, nextCoaxium],
    bactaHistory: [...state.bactaHistory, nextBacta],
    upcomingNews: deck[nextNewsIdx],
    lastActionNote: `Tick ${nextTick}: ${commodityName('coaxium',state.goods)} ${nextCoaxium} cr · ${commodityName('bacta',state.goods)} ${nextBacta} cr.`,
  };
}

export function scoreTradeArbitrage(netWorth: number, targetCredits = 3100): number {
  if (netWorth >= targetCredits) {
    const surplus = netWorth - targetCredits;
    return Math.min(100, Math.round(76 + surplus / 45));
  }
  return Math.max(18, Math.round((netWorth / targetCredits) * 68));
}
