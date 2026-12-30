import inventoryArt from '../data/inventory_visual_catalog.json';
import type { LifeAssetType } from './types';

export interface InventoryIllustration {
  art:string;
  fallback:string;
  family:string;
  source:string;
  category:string;
}
export const inventoryVisualCatalog:Readonly<Record<string,InventoryIllustration>>=inventoryArt;

/** Exact catalog key, never infer a different item from similar display names. */
export function inventoryIllustration(id:string|null|undefined):InventoryIllustration|undefined {
  return id&&Object.hasOwn(inventoryVisualCatalog,id)?inventoryVisualCatalog[id]:undefined;
}

/** Defensive category silhouette for a future added item; coverage tests ensure
 * all shipped entries have their own exact illustration before release. */
export const inventoryCategoryFallback:Record<LifeAssetType,string>={
  housing:'spaceport_bunk',vehicle:'landspeeder_x34',starship:'yt_light_freighter',
  droid:'droid_astromech_r2',cybernetic:'gear_beskar_cuirass',collectible:'collect_ancient_holocron',
};
