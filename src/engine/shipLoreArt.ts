import ships from '../data/ship_visual_catalog.json';
import fleet from '../data/fleet_ship_visual_catalog.json';
export type ShipVisualStatus='reference'|'legends'|'concept';
export interface ShipLoreArt { id:string; name:string; model:string; status:string; art:string; render?:string; renderStatus?:string }
export const shipLoreCatalog=ships;
export const fleetShipLoreCatalog: readonly ShipLoreArt[]=fleet;
const normal=(v:string)=>v.toLowerCase().replace(/[^a-z0-9]/g,'');
const all: readonly ShipLoreArt[]=[...fleetShipLoreCatalog,...shipLoreCatalog];
const models=new Map(all.flatMap(x=>[[normal(x.name),x],[normal(x.id),x]]));
export function shipLoreVisual(name?:string|null,id?:string|null):ShipLoreArt|undefined {
  return (id&&models.get(normal(id)))||(name&&models.get(normal(name)))||undefined;
}
export function shipArtCandidates(model:ShipLoreArt|undefined,mode:'cinematic'|'technical'):string[] {
  if (!model) return [];
  return mode==='cinematic'&&model.render ? [model.render,model.art] : [model.art];
}
export const shipVisualStatus=(status:string)=>status==='reference'?'Lore-based artistic silhouette':status==='legends'?'Legends interpretation':'Game catalog concept; exact design unverified';
