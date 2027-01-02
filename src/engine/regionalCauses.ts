import type {CharacterState as Life, GameCatalog, PlanetData} from './types';
import {activeWorldCondition} from './livingGalaxy/world';
import {localShift,shifts} from './pulseModel';
import {foundingMarketShock} from './divergence/foundingScope';
import {localTimelineShock} from './divergence/context';

export type RegionalCauseKind='supply'|'civic'|'recovery';
export type RegionalCauseSource='condition'|'pulse'|'crisis'|'siege'|'border'|'timeline'|'region';
export type RegionalCause={
 id:string;kind:RegionalCauseKind;source:RegionalCauseSource;era:string;planet:string;startedYear?:number;endsYear?:number;
 label:string;severity:number;magnitude:number;region?:string;originPlanet?:string;originCauseId?:string;pay:number;cost:number;business:number;cargo:number;blockade:boolean;actorId?:string;
};
type Changes=Pick<RegionalCause,'pay'|'cost'|'business'|'cargo'>;
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
const year=(n:unknown):n is number=>Number.isSafeInteger(n);
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
const pressure=(d:Changes)=>Math.round(clamp(Math.max(0,-d.business)+Math.max(0,d.cost),0,100));
const magnitude=(d:Changes)=>Math.round(clamp(Math.abs(d.business)+Math.max(0,d.cost),0,100));
function make(s:Life,planet:string,source:RegionalCauseSource,kind:RegionalCauseKind,id:string,label:string,d:Changes,extra:Partial<Pick<RegionalCause,'startedYear'|'endsYear'|'blockade'|'actorId'|'severity'|'magnitude'>>={}):RegionalCause{
 const clean={pay:clamp(d.pay,-50,50),cost:clamp(d.cost,-35,80),business:clamp(d.business,-45,40),cargo:clamp(d.cargo,-50,80)};
 return {id,source,kind,era:s.eraId,planet,label:label.slice(0,180),...clean,severity:pressure(clean),magnitude:magnitude(clean),blockade:false,...extra};
}
const crisesAt=(s:Life,planet:string)=>(s.galacticState?.activeCrises??[]).filter(v=>v.eraId===s.eraId&&year(v.startedYear)&&v.startedYear<=s.currentYear&&year(v.yearsElapsed)&&v.yearsElapsed>=0&&year(v.totalYears)&&v.totalYears>0&&v.yearsElapsed<v.totalYears&&s.currentYear<v.startedYear+v.totalYears&&finite(v.escalation)&&v.worldsAtStake?.some(w=>w.planetId===planet));
const siegesAt=(s:Life,planet:string)=>(s.activeSieges??[]).filter(v=>v.planetId===planet&&(!v.eraId||v.eraId===s.eraId)&&year(v.startedYear)&&v.startedYear<=s.currentYear);
const shiftAt=(s:Life,planet:string)=>s.world?.pulse&&s.world.pulse.year<=s.currentYear?localShift(s,planet):undefined;
/** Actual finite sources, never news headlines, player rank or journal text.
 * The source id is stable for this episode and the affected world is explicit. */
export function regionalCausesAt(s:Life,planet:string):RegionalCause[]{
 const result:RegionalCause[]=[];
 const crisis=crisesAt(s,planet);
 for(const v of crisis){
  const severity=Math.max(5,Math.round(clamp(v.escalation,0,100)/5));
  result.push(make(s,planet,'crisis',v.category==='blockade'||v.category==='resource_war'?'supply':'civic','crisis/'+v.id,v.title,{pay:-Math.round(severity*.65),cost:severity,business:-severity,cargo:Math.round(severity*.7)},{startedYear:v.startedYear,endsYear:v.startedYear+v.totalYears,blockade:v.category==='blockade',actorId:v.challengerFactionId,severity:severity*2,magnitude:severity*2}));
 }
 for(const v of siegesAt(s,planet)){
  const intensity=finite(v.intensity)?clamp(v.intensity,0,100):0;
  // Native intensity is 2–5; old scenario fixtures sometimes used larger values.
  const scale=1+Math.min(.3,intensity*.02);
  const delta={pay:-Math.round(8*scale),cost:Math.round(12*scale),business:-Math.round(15*scale),cargo:Math.round(10*scale)};
  result.push(make(s,planet,'siege',v.blockadeActive?'supply':'civic','siege/'+v.id,v.blockadeActive?'Sector blockade':'Sector siege',delta,{startedYear:v.startedYear,blockade:!!v.blockadeActive,actorId:v.attackerFactionId}));
 }
 const condition=activeWorldCondition(s,planet);
 if(condition&&condition.kind!=='stable'&&(!condition.eraId||condition.eraId===s.eraId)&&finite(condition.salaryMultiplier)&&finite(condition.priceMultiplier)){
  const pay=Math.round(clamp((condition.salaryMultiplier-1)*100,-50,50)),cost=Math.round(clamp((condition.priceMultiplier-1)*100,-35,80));
  const kind:RegionalCauseKind=condition.kind==='boom'?'recovery':['blockade','shortage','famine'].includes(condition.kind)?'supply':'civic';
  const d={pay,cost,business:Math.round(pay-cost*.45),cargo:Math.round(cost*.8)};
  result.push(make(s,planet,'condition',kind,'condition/'+s.eraId+'/'+planet+'/'+condition.kind+'/'+condition.startedYear,condition.label,d,{startedYear:condition.startedYear,endsYear:condition.expiresYear,blockade:condition.kind==='blockade',actorId:['blockade','government_shift'].includes(condition.kind)?condition.rulingFactionId:undefined,magnitude:Math.min(100,Math.abs(pay)+Math.abs(cost)),severity:kind==='recovery'?0:pressure(d)}));
 }
 const p=s.world?.pulse;
 const shift=shiftAt(s,planet);
 const port=shift&&p?.ports.find(v=>v.id===planet&&v.kind===shift&&v.until>s.currentYear&&(!year(v.startedYear)||v.startedYear<=s.currentYear));
 if(shift&&port&&p&&!crisis.some(v=>v.id===port.source&&shift==='Blockade')){
  const delta=shifts[shift];
  const kind:RegionalCauseKind=['Boom','Recovery','Treaty'].includes(shift)?'recovery':['Famine','Blockade'].includes(shift)?'supply':'civic';
  const start=year(port.startedYear)?port.startedYear:undefined;
  const identity=start??'legacy-until-'+port.until;
  const sourceId=port.source??'port';
  result.push(make(s,planet,'pulse',kind,'pulse/'+s.eraId+'/'+planet+'/'+shift+'/'+identity+'/'+sourceId,shift,delta,{startedYear:start,endsYear:port.until,blockade:shift==='Blockade',severity:kind==='recovery'?0:pressure(delta)}));
 }
 const flipped=(s.sandboxRules?.history==='fixed'?[]:s.galacticState?.crisisHistory??[]).filter(v=>v.eraId===s.eraId&&year(v.resolvedYear)&&s.currentYear>=v.resolvedYear&&s.currentYear-v.resolvedYear<2&&v.flippedWorlds?.some(w=>w.planetId===planet)).sort((a,b)=>b.resolvedYear-a.resolvedYear||a.id.localeCompare(b.id))[0];
 if(flipped){const local=flipped.flippedWorlds.find(w=>w.planetId===planet)!;result.push(make(s,planet,'border','civic','border/'+flipped.id,'New administration',{pay:-4,cost:5,business:-8,cargo:5},{startedYear:flipped.resolvedYear,endsYear:flipped.resolvedYear+2,actorId:local.toFactionId}));}
 const founding=foundingMarketShock(s,planet);
 if(founding){const kind=founding.cost<=0&&founding.business>0?'recovery':'civic';result.push(make(s,planet,'timeline',kind,founding.id,founding.label,founding,{startedYear:founding.startedYear,endsYear:founding.endsYear,actorId:founding.actorId,severity:kind==='recovery'?0:pressure(founding)}));}
 const timeline=localTimelineShock(s,planet);
 if(timeline){
  const ripple=s.divergenceEngine?.ripples?.find(r=>'timeline/'+r.id===timeline.id);
  const movement=s.divergenceEngine?.splinters?.find(r=>'movement/'+r.id===timeline.id);
  const kind=timeline.cost<=0&&timeline.business>0?'recovery':'civic';
  result.push(make(s,planet,'timeline',kind,timeline.id,timeline.label,timeline,{startedYear:ripple?.enactedYear??movement?.foundedYear,actorId:ripple?.actorFactionId}));
 }
 // Deduplicate exact authoritative source ids; ties are deterministic.
 const unique=new Map<string,RegionalCause>();
 for(const v of result){const old=unique.get(v.id);if(!old||v.magnitude>old.magnitude)unique.set(v.id,v);}
 return [...unique.values()].sort((a,b)=>b.magnitude-a.magnitude||a.id.localeCompare(b.id));
}
/** Preserve an actual paid relief intervention as economic mitigation while the
 * authoritative conflict still restricts passage. Natural recovery cannot erase a war. */
export function activeRegionalCause(s:Life,planet:string):RegionalCause|undefined{
 const list=regionalCausesAt(s,planet);
 if(s.sandboxRules?.challenge!=null)return list.find(v=>v.source==='pulse');
 const recovery=list.find(v=>v.source==='pulse'&&v.kind==='recovery'&&(v.label==='Recovery'||v.label==='Treaty'));
 const p=s.world?.pulse,port=p?.ports.find(v=>v.id===planet&&v.until>s.currentYear);
 const paid=!!(recovery&&port&&(
   recovery.label==='Recovery'&&(port.source==='player-relief'||!port.source)&&year(p?.relief)&&p!.relief!<=s.currentYear&&p!.relief!+2===port.until&&(!year(port.startedYear)||port.startedYear===p!.relief)||
   recovery.label==='Treaty'&&!!p?.pacts.some(v=>v.port===planet&&v.stance==='Alliance'&&v.since<=s.currentYear&&v.until===port.until&&v.until>s.currentYear&&(!port.source||port.source===[v.a,v.b].sort().join('/')))
 ));
 if(paid)return recovery;
 const harm=list.find(v=>v.severity>0&&(v.blockade||v.source==='siege'||v.source==='crisis'));
 return harm&&list[0]?.kind==='recovery'?harm:list[0];
}
export function regionalBlockade(s:Life,planet=s.currentPlanetId):boolean{
 return siegesAt(s,planet).some(v=>v.blockadeActive)||crisesAt(s,planet).some(v=>v.category==='blockade')||activeWorldCondition(s,planet)?.kind==='blockade'||shiftAt(s,planet)==='Blockade';
}
export function regionalEmergency(s:Life,planet=s.currentPlanetId):boolean{return siegesAt(s,planet).length>0||regionalBlockade(s,planet);}

/** A known regional inventory contraction is already included in sector rates.
 * This is only provenance for the baseline, not a second economic adjustment. */
export function regionalBaselineCause(s:Life,planet:string,regionName:string|undefined,base:Changes):RegionalCause|undefined{
 const r=s.winds?.regions.find(x=>x.name===regionName);
 if(!regionName||!r||!year(s.winds?.year)||s.winds!.year>s.currentYear||s.sandboxRules?.challenge!=null)return;
 if(base.business>-12&&r.supply>30)return;
 return {...make(s,planet,'region','supply','region/'+s.eraId+'/'+regionName+'/'+s.winds!.year,'Regional supply and hiring strain',base,{startedYear:s.winds!.year}),region:regionName};
}

/** One annual step from the actual freight hub to another world in its region.
 * Only direct source records can propagate. Never read another planet's quote,
 * a headline, a stale survey, or the player's history as a market input.
 * Sieges already feed tickRegions, so never use them as a second price shock.
 */
function regionalRoutePressures(
  s: Life, c: GameCatalog, planet: PlanetData | undefined, port: string | undefined,
  observations = false,
): RegionalCause[] {
  if (!planet?.region || !port || planet.id === port || s.winds?.year !== s.currentYear ||
      s.sandboxRules?.challenge != null || s.sandboxRules?.instability === 0 ||
      !regionalBlockade(s, port)) return [];
  // opening() assigns the first catalog world in each region as its freight hub.
  const hub = c.planets.find(p => p.region === planet.region);
  if (hub?.id !== port || (!observations && siegesAt(s, port).length)) return [];
  // A siege is already reflected in inventory. An independently documented
  // non-siege episode can still be observed while that inventory effect masks it.
  const sources = regionalCausesAt(s, port).filter(cause =>
    cause.source !== 'siege' && cause.blockade && year(cause.startedYear) && cause.startedYear < s.currentYear);

  // One quarter of the hub pressure, capped at five points per channel.
  // Rates have no authority to close a route or transfer credits.
  const share = (value: number) => Math.sign(value) * Math.min(5, Math.round(Math.abs(value) / 4));
  return sources.flatMap(source => {
    if (!year(source.startedYear)) return [];
    const changes = {
      pay: share(source.pay), business: share(source.business),
      cost: share(source.cost), cargo: share(source.cargo),
    };
    const id = 'route/' + s.eraId + '/' + port + '/' + source.id;
    const label = 'Supply delays from ' + hub.name + ' · ' + source.label;
    return [{
      ...make(s, planet.id, 'region', 'supply', id, label, changes, {
        startedYear: source.startedYear + 1, endsYear: source.endsYear,
      }),
      region: planet.region, originPlanet: port, originCauseId: source.id,
    }];
  });
}
export function regionalRoutePressure(s: Life, c: GameCatalog, planet: PlanetData | undefined, port: string | undefined): RegionalCause | undefined {
  return regionalRoutePressures(s, c, planet, port)[0];
}
/** Observations can retain several actual episodes, but market selection prices
 * at most one. This does not give unselected observations economic authority. */
export function regionalRoutePressureFactsAt(s: Life, c: GameCatalog, planetId: string): RegionalCause[] {
  if (s.winds?.year !== s.currentYear) return [];
  const planet = c.planets.find(p => p.id === planetId);
  const port = s.winds.regions.find(r => r.name === planet?.region)?.port;
  return regionalRoutePressures(s, c, planet, port, true);
}
