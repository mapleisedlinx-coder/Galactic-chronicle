import { prependChronicle } from '../chronicle/entries';
import type { CharacterState, ChronicleEntry, GameCatalog, LifeAsset } from '../types';
import { applyScaledStatMods } from '../statGrowth';
import { makeLogId } from '../enginePrimitives';
import { checkAssetEligibility } from '../catalogIndex';

export function purchaseAsset(
  state: CharacterState,
  assetId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  const asset: LifeAsset | undefined = catalog.life.assets.find((a) => a.id === assetId);
  if (!asset) return { state, success: false, message: 'Asset not found.' };

  const eligibility = checkAssetEligibility(state, asset);
  if (!eligibility.eligible) {
    return {
      state,
      success: false,
      message: eligibility.reasons[0] ?? 'Cannot purchase asset.',
    };
  }

  const entry: ChronicleEntry = {
    id: makeLogId('asset', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Acquired ${asset.name}`,
    body: `Purchased ${asset.name} for ${asset.price.toLocaleString()} credits.`,
  };

  const sb = asset.statBonus ?? {};
  const assetScaled = applyScaledStatMods(state, { ...sb, morale: 6 + (sb.morale ?? 0) });
  return {
    success: true,
    message: `Acquired ${asset.name}.`,
    state: {
      ...state,
      credits: state.credits - asset.price,
      ownedAssetIds: [...state.ownedAssetIds, asset.id],
      stats: assetScaled.stats,
      statProgress: assetScaled.statProgress,
      forceLevel: assetScaled.forceLevel,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

// ============================================================================
// FAMILY, CHILDREN & DYNASTY CONTINUATION ("PLAY AS YOUR CHILD")
// ============================================================================

// Family creation, child heir succession, and will reconciliation live in ./dynastySuccession.



// ============================================================================
// EXPANSION SYSTEMS: BITLIFE, SHOP SELLING, PETS, EDUCATION, EXCHANGE,
// DEEP CRIME & PRISON, ENDGAME MEGASTRUCTURES & LIFE RIBBONS
// ============================================================================
export function sellAsset(
  state: CharacterState,
  assetId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string; salePrice: number } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot sell assets right now.', salePrice: 0 };
  }
  if (!state.ownedAssetIds.includes(assetId)) {
    return { state, success: false, message: 'You do not own this asset.', salePrice: 0 };
  }
  const asset = catalog.life.assets.find((a) => a.id === assetId);
  if (!asset || asset.price <= 0) {
    return { state, success: false, message: 'Basic quarters cannot be sold.', salePrice: 0 };
  }
  const minAge = asset.minAge ?? 0;
  if (state.age < minAge) return { state, success: false, message: `Inherited ${asset.name} stays in family trust until Age ${minAge}+.`, salePrice: 0 };
  const salePrice = Math.round(asset.price * 0.72);
  const nextCredits = state.credits + salePrice;
  const entry: ChronicleEntry = {
    id: makeLogId('sell_asset', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Sold Asset: ${asset.name}`,
    body: `Liquidated ${asset.name} on the sector exchange for ${salePrice.toLocaleString()} credits.`,
  };
  return {
    success: true,
    salePrice,
    message: `Sold ${asset.name} for +${salePrice.toLocaleString()} cr.`,
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      ownedAssetIds: state.ownedAssetIds.filter((id) => id !== assetId),
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
