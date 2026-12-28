import data from '../data/faction_visual_catalog.json';
const crests=new Map(data.map(x=>[x.id,x]));
export const factionLoreVisual=(id:string)=>crests.get(id);
