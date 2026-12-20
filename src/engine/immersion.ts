import { landmark, type terrain } from './horizonAtlas';
import type { CharacterState as Life, GameCatalog } from './types';

export const skies = {
  rain: ['Rain', 'The gutters drum against the railings.'],
  squall: ['Squall', 'Water streams sideways across the landing lights.'],
  snow: ['Snowfall', 'Footprints fill in before the next shift arrives.'],
  frost: ['Ice crystals', 'A halo of ice glitters around each lamp.'],
  dust: ['Dust wind', 'Fine sand hisses along the seams of the doors.'],
  ash: ['Cinder fall', 'Embers rise on the updraft from the furnaces.'],
  pollen: ['Bloom', 'Pale seeds drift above the footpaths.'],
  mist: ['Low fog', 'The last marker disappears into the mist.'],
  traffic: ['Clear lanes', 'Pairs of lights follow the curve of the upper lanes.'],
  stars: ['Orbital drift', 'The docking beacons trace a slow arc overhead.'],
  fair: ['Fair skies', 'A distant contrail hangs over the horizon.'],
} as const;
export type Sky = keyof typeof skies;
const seasons: Record<keyof typeof terrain, readonly Sky[]> = {
  storm: ['squall','rain','squall','mist'], city: ['traffic','rain','mist','traffic'],
  ice: ['snow','frost','snow','frost'], dune: ['dust','fair','dust','fair'],
  lake: ['rain','fair','mist','fair'], green: ['pollen','mist','rain','pollen'],
  plain: ['fair','pollen','rain','mist'], marsh: ['mist','rain','pollen','mist'],
  forge: ['ash','dust','ash','mist'], orbit: ['stars'], ridge: ['fair','mist','snow','fair'],
  ruin: ['dust','mist','fair','dust'],
};

export const lights = ['Dawn','Day','Dusk','Night'] as const;
export type Light = typeof lights[number];
export type Room = 'Surface' | 'Home' | 'Ship';
export type Stage = Room | 'Travel' | 'Ceremony' | 'Ground' | 'Orbit' | 'Victory' | 'Return';
export type Cue = { stage:Stage; sky:Sky; light:Light };

// Independent of the simulation RNG. A forecast seen in the atlas must match landing and reload.
export function conditions(id:string, year:number) {
  const site = landmark(id);
  const cycle = seasons[site?.kind as keyof typeof terrain] ?? seasons.plain;
  let seed = 13;
  for (const letter of id) seed = (Math.imul(seed,31) + letter.charCodeAt(0)) >>> 0;
  const index = seed + year + 100000;
  return { sky:cycle[Math.abs(index % cycle.length)], light:lights[Math.abs((index + (seed >>> 6)) % 4)],
    place:site?.place ?? 'Landing field', seed };
}

export const descriptions: Record<Stage,string> = {
  Surface:'Open air', Home:'Behind glass', Ship:'Flight deck', Travel:'In transit',
  Ceremony:'Honor guard', Ground:'Ground approach', Orbit:'Orbital approach', Victory:'Colors raised', Return:'Return flight',
};
export function battleCue(space:boolean, planet:string, year:number, result?:string):Cue {
  const {sky,light}=conditions(planet,year);
  return { sky:space ? 'stars' : sky, light:space ? 'Night' : light,
    stage:result ? result === 'victory' ? 'Victory' : 'Return' : space ? 'Orbit' : 'Ground' };
}

export type Postcard = { planet:string; year:number; room:Room; label:string; light:Light; sky:Sky };
export const cardKey = (v:Postcard) => JSON.stringify([v.planet,v.year,v.room,v.label,v.light,v.sky]);
export const MAX_CARDS = 12;
export function readCards(input?:Postcard[]) {
  if (!Array.isArray(input)) return [];
  const cards:Postcard[]=[];
  for (const item of input) {
    if (!item || typeof item.planet!=='string' || !landmark(item.planet) || !Number.isSafeInteger(item.year) ||
        !['Surface','Home','Ship'].includes(item.room) || typeof item.label!=='string' || item.label.length>96 ||
        !lights.includes(item.light) || typeof item.sky!=='string' || !Object.hasOwn(skies,item.sky)) continue;
    const {planet,year,room,label,light,sky}=item;
    const card={planet,year,room,label,light,sky};
    if (!cards.some(v=>cardKey(v)===cardKey(card))) cards.push(card);
    if (cards.length===MAX_CARDS) break;
  }
  return cards;
}
export function keepCard(s:Life, c:GameCatalog, card:Postcard) {
  const existing=s.postcards ?? [];
  if (!s.alive || card.planet!==s.currentPlanetId || card.year!==s.currentYear ||
      card.sky!==conditions(card.planet,card.year).sky || !readCards([card]).length ||
      !c.planets.some(p=>p.id===card.planet) || existing.length>=MAX_CARDS ||
      existing.some(v=>cardKey(v)===cardKey(card))) return s;
  return {...s,postcards:[card,...existing]};
}
