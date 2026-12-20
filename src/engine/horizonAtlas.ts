import sites from '../data/horizons.json';
import type { CharacterState as Life } from './types';
import { localShift } from './pulseModel';

// Travel, the local economy and the field journal read the same live disruption.
export function underBlockade(s: Life, id=s.currentPlanetId) {
  const condition=s.livingGalaxy5?.worldConditions?.[id];
  return !!(s.activeSieges?.some(v=>v.planetId===id && v.blockadeActive) ||
    s.galacticState?.activeCrises?.some(v=>v.category==='blockade' && v.worldsAtStake?.some(w=>w.planetId===id)) ||
    (condition?.kind==='blockade' && condition.startedYear<=s.currentYear && condition.expiresYear>s.currentYear) || localShift(s,id)==='Blockade');
}

export const terrain = {
  city: ['City lights','Restore a transit line','a power cut','Locals leave the first lift empty for night workers.',
    'A faded address on the back matches a door that no longer appears on city maps.',
    'When the doors open again, three generations step out onto their old street.'],
  dune: ['Sand country','Repair sun shields','a wall of dust','At first light, every visitor pours a cup into the communal cistern.',
    'A line scratched beneath the sand points to a caravan shelter.',
    'The shelter opens again. Someone leaves a full water flask for the next traveler.'],
  lake: ['Tidewater','Guide the ferries','a surge tide','Passengers tie a blue thread to the rail for each safe crossing.',
    'The maker used an old tide code. It marks a landing that vanishes under high water.',
    'Children paint the steps blue so the ferries can find their way back.'],
  ridge: ['High passes','Maintain the cable lifts','a rock slide','On the last ascent, passengers call the names of the builders.',
    'A row of tiny notches records a missing section of the old mountain trail.',
    'Two villages meet on the pass for the first time in years.'],
  green: ['Canopy','Map pollinator trails','a falling bough','The first harvest of the season stays on the branch.',
    'Pollen in a seam belongs to a grove that disappeared from the survey charts.',
    'The first blossoms return. A keeper sends you a pressed petal.'],
  ice: ['Winter frontier','Reopen a heat station','a whiteout','Families keep a window lit until the last shift is home.',
    'Under the frost is a row of numbers. They match a buried heating line.',
    'At dusk the windows thaw from the inside. The entire block is warm.'],
  storm: ['Storm belt','Calibrate storm sirens','a lightning front','When thunder sounds, neighbors tap twice on each other’s shutters.',
    'A pattern in the scorch marks matches the signal from a lost weather station.',
    'The restored siren sounds a minute before the squall. Every roof is clear.'],
  forge: ['Industrial belt','Refit a cooling loop','a pressure leak','The last crew leaves a warm meal for the first crew.',
    'A hand stamp under the grime identifies a shift erased from the payroll.',
    'The union hangs the missing names over the gate. The families receive back pay.'],
  ruin: ['Old stones','Catalogue inscriptions','a collapsing arch','Visitors carry loose stone back to the foot of the steps.',
    'Beneath the official inscription is a dedication to the people who cut the stone.',
    'A mason reads the dedication aloud as the scaffolding comes down.'],
  orbit: ['Orbital works','Tend docking beacons','a debris shower','Pilots blink their running lights twice for the dockhands.',
    'An obsolete berth code leads to a dark section of the passenger ring.',
    'The ring lights up again. The first arrivals ask for you by name.'],
  marsh: ['Wetlands','Rebuild the footbridges','a sinkhole','Reed bundles left at a doorway mean the path beyond is safe.',
    'Traces of pale silt mark the course of a spring underneath the settlement.',
    'A new boardwalk follows the spring. The old school is within walking distance again.'],
  plain: ['Open country','Survey irrigation lines','a grass fire','Farmers leave the first row standing for anyone passing through.',
    'A maker’s mark matches a deed for a field long thought abandoned.',
    'The field becomes a public garden. Your name goes on the first seed packet.'],
} as const;

export function landmark(id:string) {
  if (!Object.hasOwn(sites,id)) return;
  const [kind,place,find]=sites[id as keyof typeof sites];
  const [zone,job,hazard,custom,clue,ending]=terrain[kind as keyof typeof terrain];
  return {kind,place,find,zone,job,hazard,custom,clue,ending};
}

export type Page = {
  shift?:number; guide?:number; attempt?:number; found?:number;
  choice?:'public'|'sold'; settled?:number;
};
export interface Horizons {
  pages: Record<string,Page>;
  inherited: string[];
  log: { planet:string; year:number; title:string; body:string }[];
}

export function readHorizons(raw?:Horizons):Horizons|undefined {
  if (!raw || !raw.pages || typeof raw.pages!=='object' || !Array.isArray(raw.log) || !Array.isArray(raw.inherited)) return;
  const pages:Record<string,Page>={};
  const year=(v:unknown):v is number=>Number.isSafeInteger(v);
  const known=(id:unknown):id is string=>typeof id==='string' && Object.hasOwn(sites,id);
  for(const [id,p] of Object.entries(raw.pages)){
    if(!known(id) || !p || typeof p!=='object') continue;
    const page:Page={};
    if(year(p.shift)) page.shift=p.shift;
    if(year(p.guide)) page.guide=p.guide;
    if(year(p.attempt)) page.attempt=p.attempt;
    if(year(p.found) && p.attempt===p.found){
      page.found=p.found;
      if(year(p.settled) && p.settled>p.found && (p.choice==='public'||p.choice==='sold')){
        page.choice=p.choice;
        page.settled=p.settled;
      }
    }
    pages[id]=page;
  }
  return {pages,inherited:[...new Set(raw.inherited.filter(known))],
    log:raw.log.filter(m=>m && known(m.planet) && year(m.year) && typeof m.title==='string' &&
      m.title.length<180 && typeof m.body==='string' && m.body.length<1100).slice(0,36)};
}

export function album(h?:Horizons) {
  return new Set([...(h?.inherited??[]),...Object.entries(h?.pages??{}).filter(([,v])=>v.found!=null).map(([id])=>id)]);
}
export function inheritHorizons(parent: Life, heir: Life):Life {
  const inherited=[...album(parent.horizons)];
  return inherited.length ? {...heir,horizons:{pages:{},inherited,log:[]}} : heir;
}
export function horizonPriority(s:Life) {
  const p=s.horizons?.pages[s.currentPlanetId];
  const site=landmark(s.currentPlanetId);
  if(!s.alive || s.prison || s.age<16 || !site || !p || p.found==null || p.choice ||
    p.found>=s.currentYear || s.frontier?.pendingTransit || s.worldStory?.pendingArrival) return;
  return {title:'Return to '+site.place,detail:'Decide who keeps the '+site.find,urgent:false};
}

export function fieldRank(h?:Horizons) {
  const kinds=new Set([...album(h)].map(id=>landmark(id)?.kind).filter(Boolean));
  const count=kinds.size;
  const title=count>=12?'Master cartographer':count>=6?'Pathfinder':count>=3?'Wayfarer':'Traveler';
  return {count,title,guideFee:count>=3?0:35,surveyBonus:count>=6?15:0,payBonus:count>=12?10:0};
}
