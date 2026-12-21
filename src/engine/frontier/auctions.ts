import { clampInteger as clamp } from '../limits';
import type { AuctionBidderDef, CharacterState, GameCatalog, ShadowRelicDef } from '../types';
import { checkShadowAuctionAccess } from '../ageAndRoleGates';
import {
  applyFactionRepDelta,
  ensureFrontierState,
  getAuctionBidders,
  getShadowRelics,
  hashSeed,
  makeChronicle,
} from './state';

// ============================================================================
// 4. SHADOW RELIC AUCTION HOUSE
// ============================================================================
export function getSeasonalAuctionLot(
  state: CharacterState,
  catalog?: GameCatalog
): {
  relic: ShadowRelicDef;
  bidders: [AuctionBidderDef, AuctionBidderDef];
  alreadyParticipatedThisYear: boolean;
} | null {
  const relics = getShadowRelics(catalog);
  const bidders = getAuctionBidders(catalog);
  if (relics.length === 0 || bidders.length < 2) return null;

  const frontier = ensureFrontierState(state);
  const unowned = relics.filter((r) => !frontier.ownedRelicIds.includes(r.id));
  if (unowned.length === 0) return null;

  const seed = hashSeed(`${state.id}:${state.currentYear}:shadow_auction`);
  const relic = unowned[seed % unowned.length];
  const b1 = bidders[seed % bidders.length];
  const b2 = bidders[(seed + 1 + (seed % (bidders.length - 1))) % bidders.length];

  return {
    relic,
    bidders: [b1, b2],
    alreadyParticipatedThisYear: frontier.lastAuctionYear === state.currentYear,
  };
}

export function commitShadowAuctionOutcome(
  state: CharacterState,
  relicId: string,
  finalBid: number,
  won: boolean,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  const auctionGate = checkShadowAuctionAccess(state.age);
  if (!auctionGate.allowed) {
    return { state, success: false, message: auctionGate.reason! };
  }
  const frontier = ensureFrontierState(state);
  const relic = getShadowRelics(catalog).find((r) => r.id === relicId);
  if (!relic) {
    return { state, success: false, message: 'Relic lot not found.' };
  }

  if (!won) {
    const msg = `Stepped back from the Shadow Auction for ${relic.name} at ${finalBid.toLocaleString()} cr.`;
    return {
      state: {
        ...state,
        frontier: {
          ...frontier,
          lastAuctionYear: state.currentYear,
        },
        chronicle: [
          makeChronicle(state, 'auction_pass', 'life', `Shadow Auction: ${relic.name}`, msg),
          ...state.chronicle,
        ].slice(0, 120),
      },
      success: true,
      message: msg,
    };
  }

  if (state.credits < finalBid) {
    return { state, success: false, message: `Need ${finalBid.toLocaleString()} credits to settle your winning bid.` };
  }

  const nextStats = { ...state.stats };
  if (relic.statBonus.combat) nextStats.combat = clamp(nextStats.combat + relic.statBonus.combat, 0, 100);
  if (relic.statBonus.intellect) nextStats.intellect = clamp(nextStats.intellect + relic.statBonus.intellect, 0, 100);
  if (relic.statBonus.charisma) nextStats.charisma = clamp(nextStats.charisma + relic.statBonus.charisma, 0, 100);
  if (relic.statBonus.morale) nextStats.morale = clamp(nextStats.morale + relic.statBonus.morale, 0, 100);

  let nextForceLevel = state.forceLevel;
  if (relic.id === 'relic_ilum_kyber_shard' && state.forceSensitive) {
    nextForceLevel = clamp(nextForceLevel + 6, 0, 100);
  }

  const body = `Won ${relic.name} at the Shadow Relic Auction for ${finalBid.toLocaleString()} cr! (${relic.bonusSummary})`;
  return {
    state: {
      ...state,
      credits: state.credits - finalBid,
      stats: nextStats,
      forceLevel: nextForceLevel,
      factionRep: applyFactionRepDelta(state.factionRep, state.factionId, 4),
      frontier: {
        ...frontier,
        ownedRelicIds: Array.from(new Set([...frontier.ownedRelicIds, relic.id])),
        lastAuctionYear: state.currentYear,
      },
      chronicle: [
        makeChronicle(state, 'auction_win', 'milestone', `Relic Acquired: ${relic.name}`, body),
        ...state.chronicle,
      ].slice(0, 120),
    },
    success: true,
    message: body,
  };
}
