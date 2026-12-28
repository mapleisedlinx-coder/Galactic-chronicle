import ships from '../data/ship_visual_catalog.json';
export type ShipVisualStatus='reference'|'legends'|'concept';
export const shipLoreCatalog=ships;
const normal=(v:string)=>v.toLowerCase().replace(/[^a-z0-9]/g,'');
const models=new Map(ships.flatMap(x=>[[normal(x.name),x],[normal(x.id),x]]));
export function shipLoreVisual(name?:string|null,id?:string|null) {
  return (id&&models.get(normal(id)))||(name&&models.get(normal(name)))||undefined;
}
export const shipVisualStatus=(status:string)=>status==='reference'?'Lore-based artistic silhouette':status==='legends'?'Legends interpretation':'Game catalog concept; exact design unverified';
