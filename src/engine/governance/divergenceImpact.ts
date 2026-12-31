import type { AlternateEraState, CharacterState, GameCatalog } from '../types';
import { getTierImpactPercentage } from './authority';
import { getEffectivePlanetController } from './timeline';
/** A new era is a bounded, player-visible historical settlement, not flat income. */
export function foundingImpact(state:CharacterState,catalog:GameCatalog,alt:AlternateEraState,tier:number) {
  const rank=Math.max(15,Math.min(20,tier)), scale=rank-15;
  const targetCount=3+scale;
  const home=catalog.planets.find(p=>p.id===state.currentPlanetId);
  const contested=new Set((state.galacticState?.activeCrises??[]).flatMap(c=>c.worldsAtStake.map(w=>w.planetId)));
  const priority=(p:GameCatalog['planets'][number])=>p.id===state.currentPlanetId?0:contested.has(p.id)?1:p.region===home?.region?2:3;
  const distance=(p:GameCatalog['planets'][number])=>home?.mapX!=null&&home.mapY!=null&&p.mapX!=null&&p.mapY!=null?Math.hypot(home.mapX-p.mapX,home.mapY-p.mapY):Infinity;
  const candidates=catalog.planets.filter(p=>getEffectivePlanetController(state,p.id,catalog)!==state.factionId)
    .sort((a,b)=>priority(a)-priority(b)||(distance(a)-distance(b))||a.id.localeCompare(b.id));
  const worlds=candidates.slice(0,targetCount);
  const war=alt.wartimeIntensity==='total_galactic_war', peace=alt.wartimeIntensity==='peacetime_golden_age';
  const power=12+scale*3;
  const stability=peace?12+scale:war?-(8+scale*2):-(3+scale);
  const annual=peace?5500+scale*2500:war?-(5500+scale*2500):1500+scale*1200;
  const price=Math.max(.65,Math.min(1.6,alt.livingCostModifier+(war?.025*scale:0)));
  const salary=Math.max(.75,Math.min(1.75,alt.salaryMultiplier+(peace?.025*scale:0)));
  const names=worlds.map(p=>p.name);
  const summary=`Founding consequences (Tier ${rank}): ${names.length?names.join(', '):'no additional worlds'} realigned; ${power} hegemony potential; ${stability>=0?'+':''}${stability} immediate stability; ${annual>=0?'+':''}${annual.toLocaleString()} cr annual charter ${annual<0?'obligation':'revenue'}; salary ×${salary.toFixed(2)}, living costs ×${price.toFixed(2)}.`;
  return {worlds,names,power,stability,annual,impactPct:getTierImpactPercentage(rank),alt:{...alt, salaryMultiplier:salary,livingCostModifier:price,summary:`${alt.summary} ${summary}`},summary};
}
