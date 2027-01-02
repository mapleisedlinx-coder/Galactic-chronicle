import type { AlternateEraState, CharacterState, GameCatalog } from '../types';
import { getTierImpactPercentage } from './authority';
import { getEffectivePlanetController } from './timeline';
function foundingSites(state:CharacterState,catalog:GameCatalog,tier:number){
  const rank=Math.max(15,Math.min(20,tier)), scale=rank-15;
  const targetCount=3+scale;
  const home=catalog.planets.find(p=>p.id===state.currentPlanetId);
  // Only a documented local jurisdiction and active faction-connected crisis
  // can be included; never fill a mandate quota from unrelated catalog worlds.
  const contested=new Set((state.galacticState?.activeCrises??[]).filter(c=>c.eraId===state.eraId&&Number.isSafeInteger(c.startedYear)&&c.startedYear<=state.currentYear&&Number.isSafeInteger(c.totalYears)&&c.totalYears>0&&state.currentYear<c.startedYear+c.totalYears&&c.yearsElapsed<c.totalYears&&(c.challengerFactionId===state.factionId||c.defenderFactionId===state.factionId)).flatMap(c=>c.worldsAtStake.map(w=>w.planetId)));
  const known=(p:GameCatalog['planets'][number])=>Object.hasOwn(p.controlling_faction_by_era??{},state.eraId)||Object.hasOwn(state.galacticState?.planetControlOverrides??{},p.id);
  const retained=home&&known(home)&&getEffectivePlanetController(state,home.id,catalog)===state.factionId?[home]:[];
  const priority=(p:GameCatalog['planets'][number])=>p.id===state.currentPlanetId?0:contested.has(p.id)?1:p.region===home?.region?2:3;
  const distance=(p:GameCatalog['planets'][number])=>home?.mapX!=null&&home.mapY!=null&&p.mapX!=null&&p.mapY!=null?Math.hypot(home.mapX-p.mapX,home.mapY-p.mapY):Infinity;
  const candidates=catalog.planets.filter(p=>known(p)&&getEffectivePlanetController(state,p.id,catalog)!==state.factionId&&contested.has(p.id))
    .sort((a,b)=>priority(a)-priority(b)||(distance(a)-distance(b))||a.id.localeCompare(b.id));
  const worlds=candidates.slice(0,targetCount-retained.length);
  return {retained,worlds};
}
/** Exact scope available before generating a procedural era or consuming RNG. */
export function foundingSiteIds(state:CharacterState,catalog:GameCatalog,tier:number){const {retained,worlds}=foundingSites(state,catalog,tier);return [...retained,...worlds].map(p=>p.id);}
/** A new era is a bounded, player-visible historical settlement, not flat income. */
export function foundingImpact(state:CharacterState,catalog:GameCatalog,alt:AlternateEraState,tier:number){
  const rank=Math.max(15,Math.min(20,tier)),scale=rank-15,{retained,worlds}=foundingSites(state,catalog,tier);
  const foundingScope={sourceId:alt.id,year:alt.divergedYear,endsYear:alt.divergedYear+12+scale*3,eraId:alt.baseEraId,factionId:alt.rulingFactionId,worldIds:[...retained,...worlds].map(p=>p.id)};
  const war=alt.wartimeIntensity==='total_galactic_war', peace=alt.wartimeIntensity==='peacetime_golden_age';
  const power=12+scale*3;
  const stability=peace?12+scale:war?-(8+scale*2):-(3+scale);
  // The founding does not own a finite public treasury in this legacy route.
  // Political and market consequences remain, not private charter dividends.
  const annual=0;
  const price=Math.max(.65,Math.min(1.6,alt.livingCostModifier+(war?.025*scale:0)));
  const salary=Math.max(.75,Math.min(1.5,alt.salaryMultiplier+(peace?.025*scale:0)));
  const names=worlds.map(p=>p.name),retainedNames=retained.map(p=>p.name);
  const summary=`Founding consequences (Tier ${rank}): ${names.length?names.join(', '):'no additional worlds'} realigned; ${retainedNames.length?'existing jurisdiction retained: '+retainedNames.join(', ')+'; ':''} ${power} hegemony potential; ${stability>=0?'+':''}${stability} immediate stability; no household treasury revenue; ${foundingScope.worldIds.length?`local salary ×${salary.toFixed(2)}, living costs ×${price.toFixed(2)} only in the recorded founding jurisdictions for up to ${foundingScope.endsYear-foundingScope.year} years (subject to current control and local conditions).`:'no documented local market jurisdiction.'}`;
  return {worlds,names,power,stability,annual,impactPct:getTierImpactPercentage(rank),alt:{...alt, salaryMultiplier:salary,livingCostModifier:price,foundingScope,summary:`${alt.summary} ${summary}`},summary};
}
