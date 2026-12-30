import { eraLoreArt, LEGENDS_ERAS, storyIllustration, namedPlanetVisual } from './loreVisuals';
import { liveries, stations, type Station } from './flightDeck';

// Use catalog IDs, never a player-entered name or a translated label, for art.
export function factionArt(faction?: string, eraId?:string) {
  if(eraId&&LEGENDS_ERAS.has(eraId)&&['galactic_republic','jedi_order','sith_empire','mandalorians'].includes(faction??'')&&eraId!=='old_republic'){
    const historical=eraLoreArt(eraId);if(historical)return historical;
  }
  const id = faction && Object.hasOwn(liveries, faction) ? faction : 'independent_civilian';
  return './art/factions/' + id + '.webp';
}

export const moments = {
  family: 'First launch', health: 'In good hands', home: 'Windows over the city',
  social: 'One more round', memories: 'The ones we remember', learning: 'An extra pair of hands',
  promotion: 'A new commission', adventure: 'The lost stair', credits: 'Payday',
  gear: 'Ready for flight', ships: 'Repairs in bay three', trade: 'The cargo shift',
  map: 'A sea of stars', diplomacy: 'The accord', news: 'Live from orbit',
  archive: 'The records vault', battle: 'Fire in the nebula',
} as const;
export type Moment = keyof typeof moments;

export function momentArt(key: Moment) {
  return './art/moments/' + key + '.webp';
}

const views: Record<string, Moment> = {
  living: 'health', family: 'family', wealth: 'credits', gear: 'gear',
  holomap: 'map', factions: 'diplomacy', timeline: 'archive', senate: 'diplomacy',
  feed: 'memories', play: 'adventure', dispatch: 'news', archive: 'archive',
  year: 'memories', adventures: 'adventure', news: 'news', codex: 'archive',
  jobs: 'learning', missions: 'adventure', ops: 'battle',
};
export function viewArt(view: string) {
  return Object.hasOwn(views, view) ? momentArt(views[view]) : undefined;
}

const stories: Record<string, Moment> = {
  file:'archive', errand:'family', port:'trade', rescue:'ships', veteran:'memories',
  hearing:'diplomacy', inquiry:'archive', charts:'map', visit:'home', promise:'family',
  letter:'social', project:'learning', idea:'social', estate:'home', youth:'learning',
  commission:'promotion', squad:'battle', firm:'credits', business:'trade',
  warrant:'archive', intel:'news', sources:'social', council:'diplomacy', vote:'news',
  orders:'map', treaty:'diplomacy', world:'adventure', workshop:'learning', ground:'home',
  field:'adventure', award:'promotion', ambition:'memories',
};
export function chapterArt(id: string, faction?: string, station?: Station,eraId?:string,locationId?:string) {
  const individual=storyIllustration(id);if(individual)return individual;
  if(id.startsWith('unwritten-'))return namedPlanetVisual(locationId)?.art ?? momentArt('memories');
  if(id.startsWith('settlement-'))return namedPlanetVisual(locationId)?.art ?? momentArt('home');
  if(id.startsWith('people-'))return namedPlanetVisual(locationId)?.art ?? momentArt('social');
  if(id.startsWith('director-'))return namedPlanetVisual(locationId)?.art ?? momentArt('memories');
  if (id === 'world') return namedPlanetVisual(locationId)?.art ?? momentArt('news');
  if (id === 'saga-thread-business') return momentArt('trade');
  if (id === 'saga-thread-politics') return momentArt('diplomacy');
  if (id === 'dispatch') return factionArt(faction,eraId);
  if (id === 'shift' || id === 'vocation') return stations[station ?? 'work'].art;
  if (id.startsWith('turn-')) return momentArt('memories');
  return Object.hasOwn(stories, id) ? momentArt(stories[id]) : undefined;
}
