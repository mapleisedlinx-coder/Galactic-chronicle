import { prependChronicle } from '../chronicle/entries';
import type { CharacterState, ChronicleEntry, GameCatalog, LifeAsset } from '../types';
import { applyScaledStatMods } from '../statGrowth';
import { makeLogId } from '../enginePrimitives';
import { activeAssetBuybacks } from '../assetBuybackQuote';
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
/** A current exact title lien is an encumbrance, not a free liquidation route. */
export function assetSaleQuote(state:CharacterState,assetId:string,catalog:GameCatalog){
 const asset=catalog.life.assets.find(a=>a.id===assetId),titleCount=state.ownedAssetIds.filter(id=>id===assetId).length;
 const lien=activeAssetBuybacks(state).find(l=>l.assetType==='asset'&&l.assetId===assetId);
 const minAge=asset?.minAge??0;
 const reason=!state.alive||state.prison?'Cannot sell assets right now.':titleCount!==1?'A unique owned title is required.':!asset||asset.price<=0?'Basic quarters cannot be sold.':state.age<minAge?`Inherited ${asset.name} stays in family trust until Age ${minAge}+.`:lien?`Title lien: redeem ${lien.buybackPrice.toLocaleString()} cr before disposal.`:'';
 return {asset,lien,eligible:!reason,reason,salePrice:asset&&asset.price>0?Math.round(asset.price*.72):0};
}
export function sellAsset(
  state: CharacterState,
  assetId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string; salePrice: number } {
  const q=assetSaleQuote(state,assetId,catalog),asset=q.asset;
  if(!q.eligible||!asset)return {state,success:false,message:q.reason,salePrice:0};
  const salePrice=q.salePrice;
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
