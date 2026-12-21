import type { CharacterState, LifeAsset, LifeAssetType } from './types';
import { checkAssetEligibility } from './catalogIndex';

export type InventoryTarget = { itemId: string } | { category: LifeAssetType };

export const itemTypes = [
  ['housing', 'Housing', 'home'],
  ['vehicle', 'Vehicles', 'ships'],
  ['starship', 'Starships', 'ships'],
  ['droid', 'Droids', 'family'],
  ['cybernetic', 'Cybernetics', 'gear'],
  ['collectible', 'Collectibles', 'legacy'],
] as const satisfies ReadonlyArray<readonly [LifeAssetType, string, string]>;

interface Options {
  category: 'all' | LifeAssetType;
  mode: 'All' | 'Can buy' | 'Owned';
  query: string;
  order: 'Recommended' | 'Price' | 'Name';
}
export function inventoryItems(
  assets: LifeAsset[],
  state: CharacterState,
  { category, mode, query, order }: Options,
) {
  const words = query.toLowerCase().trim().split(/\s+/);
  const owned = new Set(state.ownedAssetIds);
  const matches = assets.flatMap((asset) => {
    if (category !== 'all' && category !== asset.type) return [];
    const text = [asset.name, asset.type, asset.description].join(' ').toLowerCase();
    if (!words.every((word) => text.includes(word))) return [];
    const eligible = checkAssetEligibility(state, asset).eligible;
    if ((mode === 'Can buy' && !eligible) || (mode === 'Owned' && !owned.has(asset.id))) return [];
    return [
      {
        asset,
        rank: owned.has(asset.id) ? 0 : eligible ? 1 : state.age >= (asset.minAge ?? 0) ? 2 : 3,
      },
    ];
  });
  return matches
    .sort((a, b) => {
      if (order === 'Recommended' && a.rank !== b.rank) return a.rank - b.rank;
      if (order !== 'Name' && a.asset.price !== b.asset.price) return a.asset.price - b.asset.price;
      return a.asset.name.localeCompare(b.asset.name);
    })
    .map((match) => match.asset);
}
