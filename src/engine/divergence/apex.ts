import type { CharacterState, DivergenceForkChoice, DivergenceThreadId, GameCatalog, ReactiveDivergenceRipple } from '../types';
import { clampRange as clamp } from '../limits';
import { resolvePlanetFactionController } from '../galacticCrises';

export const APEX_MANDATES = [
  {tier:15,label:'Coalition settlement',worlds:2,years:12,cooldown:3,fee:2800,steer:18,counter:12,index:4,scale:1.25},
  {tier:16,label:'Regional charter',worlds:4,years:15,cooldown:4,fee:4200,steer:21,counter:14,index:5,scale:1.5},
  {tier:17,label:'Multi-sector accord',worlds:7,years:18,cooldown:5,fee:5700,steer:24,counter:16,index:6,scale:1.75},
  {tier:18,label:'Institutional realignment',worlds:12,years:21,cooldown:6,fee:7600,steer:27,counter:18,index:7,scale:2},
  {tier:19,label:'Imperium-wide mandate',worlds:20,years:24,cooldown:7,fee:10100,steer:30,counter:20,index:8,scale:2.25},
  {tier:20,label:'Epoch settlement',worlds:32,years:27,cooldown:8,fee:13500,steer:34,counter:22,index:9,scale:2.5},
] as const;

export function apexMandate(rank:number){
  return Number.isInteger(rank)&&rank>=15&&rank<=20 ? APEX_MANDATES[rank-15] : undefined;
}
export function rippleMandate(r:ReactiveDivergenceRipple){
  if(r.automated||!r.actorId)return undefined;
  const m=/^rip_apex(1[5-9]|20)_/.exec(r.id);
  return m?apexMandate(Number(m[1])):undefined;
}
export function mandateIsEnforced(s:CharacterState,r:ReactiveDivergenceRipple){
  const mandate=rippleMandate(r);
  return !!mandate&&r.active!==false&&s.currentYear>=r.enactedYear&&s.currentYear-r.enactedYear<mandate.years;
}
export function mandateLocalImpact(threadId:DivergenceThreadId,choice:DivergenceForkChoice,category:string,scale=1) {
  let base:{pay:number;cost:number;business:number;cargo:number};
  if(choice==='stabilize_canon')base={pay:4,cost:-4,business:5,cargo:-3};
  else if(choice==='shadow_compromise')base=category==='commerce'?{pay:2,cost:3,business:7,cargo:5}:{pay:2,cost:2,business:3,cargo:2};
  else if(['syndicate_dominance','imperial_doctrine','warlord_splinter_factions','fringe_corsair_armadas','corporate_hegemony','sith_ascendancy','forbidden_sith_archives'].includes(threadId))base={pay:-6,cost:9,business:-8,cargo:7};
  else base={pay:5,cost:-3,business:6,cargo:-2};
  return {pay:Math.round(base.pay*scale),cost:Math.round(base.cost*scale),business:Math.round(base.business*scale),cargo:Math.round(base.cargo*scale)};
}
export function historicalWorldIsInScope(s:CharacterState,c:GameCatalog,planetId:string):boolean{
  const p=c.planets.find(w=>w.id===planetId);
  if(!p||(!Object.hasOwn(p.controlling_faction_by_era??{},s.eraId)&&!Object.hasOwn(s.galacticState?.planetControlOverrides??{},p.id)))return false;
  const controller=resolvePlanetFactionController(p,s.eraId,s.sandboxRules?.history==='fixed'?undefined:s.galacticState?.planetControlOverrides);
  if(controller===s.factionId)return true;
  return !!s.galacticState?.activeCrises?.some(cr=>cr.eraId===s.eraId&&Number.isSafeInteger(cr.startedYear)&&Number.isSafeInteger(cr.totalYears)&&
    cr.startedYear<=s.currentYear&&cr.startedYear+cr.totalYears>s.currentYear&&
    (cr.challengerFactionId===s.factionId||cr.defenderFactionId===s.factionId)&&cr.worldsAtStake.some(w=>w.planetId===planetId));
}
export function mandateWorlds(s:CharacterState,c:GameCatalog,anchorId:string|undefined,rank:number){
  const m=apexMandate(rank);if(!m)return [];
  const available=c.planets.filter(p=>historicalWorldIsInScope(s,c,p.id));
  const anchor=available.find(p=>p.id===anchorId)??available.find(p=>p.id===s.currentPlanetId);
  const controller=(p:GameCatalog['planets'][number])=>resolvePlanetFactionController(p,s.eraId,s.galacticState?.planetControlOverrides);
  return [...available].sort((a,b)=>Number(b.id===anchor?.id)-Number(a.id===anchor?.id)||Number(controller(b)===s.factionId)-Number(controller(a)===s.factionId)||Number(b.region===anchor?.region)-Number(a.region===anchor?.region)||a.id.localeCompare(b.id))
    .slice(0,m.worlds).map(p=>p.id);
}
export function mandateYearEffects(rank:number,choice:DivergenceForkChoice,threadId:DivergenceThreadId){
  const scale=1+Math.floor((rank-15)/2);
  const disruptive=mandateLocalImpact(threadId,choice,'').cost>=0;
  if(choice==='stabilize_canon')return {stability:1+scale,heat:-scale,standing:scale};
  if(choice==='shadow_compromise')return {stability:0,heat:scale,standing:scale};
  return {stability:disruptive?-scale:scale,heat:scale,standing:disruptive?-scale:scale};
}
export function mandateImmediate(s:CharacterState,rank:number,choice:DivergenceForkChoice,threadId:DivergenceThreadId){
  const scale=rank-14;
  const disruptive=mandateLocalImpact(threadId,choice,'').cost>=0;
  const stability=choice==='stabilize_canon'?4+scale*2:choice==='shadow_compromise'?1:-2-scale*2;
  const heat=choice==='stabilize_canon'?-2-scale:choice==='shadow_compromise'?2+scale:4+scale*2;
  const standing=choice==='stabilize_canon'?2+scale:choice==='shadow_compromise'?1+scale:disruptive?-scale:scale;
  const power=choice==='stabilize_canon'?1+scale:choice==='shadow_compromise'?2+scale:4+scale*2;
  const oldStability=s.galacticState?.galacticStability??70,oldHeat=s.galactic_heat??0,oldRep=s.factionRep?.[s.factionId]??0,oldPower=s.galacticState?.factionPowerBalance[s.factionId]??0;
  return {
    stability:clamp(oldStability+stability,0,100)-oldStability,
    heat:clamp(oldHeat+heat,0,100)-oldHeat,
    standing:clamp(oldRep+standing,-100,100)-oldRep,
    power:s.factionId==='independent_civilian'?0:clamp(oldPower+power,0,100)-oldPower,
  };
}
