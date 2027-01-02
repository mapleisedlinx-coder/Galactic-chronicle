import {AGE_GATES} from '../ageAndRoleGates';
import {prependChronicle} from '../chronicle/entries';
import {clampInteger as clamp} from '../limits';
import {makeUniqueChronicleId} from '../chronicleIds';
import {spendActionPoint} from '../actionPoints';
import {lifeDecisionBusy} from '../lifeAvailability';
import type {CharacterState,GameCatalog,GalacticDirectiveResult,MythicSovereignActionId,MythicSovereignActionOption} from '../types';
import type {RngFn} from './rules';
import {governingAppointment,governingSiteIds,historicalApexGate} from './historicalAuthority';
import {ensureGalacticTimelineState} from './timeline';
import {quoteSovereignPublicExpense,spendSovereignPublicExpense} from '../sovereignScenario/treasury';

const mandates:readonly Omit<MythicSovereignActionOption,'unlocked'|'usedThisYear'|'lockReason'>[]=[
 {id:'multi_system_concord',title:'Regional Sector Concord',subtitle:'Fund a concord in documented current jurisdictions, without annexing a new world.',minTier:13,tierRoman:'XIII',costCredits:9000,rewardSummary:'Public concord · +4 local mandate stability · +3 faction standing'},
 {id:'dynastic_heir_investiture',title:'Lawful Succession (former Heir Investiture)',subtitle:'An heir inherits private family history, not an automatic public appointment. Use the lawful succession process.',minTier:14,tierRoman:'XIV',costCredits:12000,rewardSummary:'No automatic office or rank'},
 {id:'galactic_armada_mobilization',title:'Scoped Regional Mobilization',subtitle:'Fund relief to actual active sieges within your documented jurisdiction.',minTier:15,tierRoman:'XV',costCredits:18000,rewardSummary:'Resolve documented local sieges only · +5 mandate stability'},
 {id:'oversector_vassal_tribute',title:'Regional Trade and Service Concord',subtitle:'Fund regional service coordination; no tribute enters the household and no world is captured.',minTier:16,tierRoman:'XVI',costCredits:15000,rewardSummary:'Public service coordination · +5 mandate stability · +3 standing'},
 {id:'superweapon_orbital_deterrence',title:'Regional Defence Readiness',subtitle:'Support relief to documented active local siege sites, not a galaxy-wide sweep.',minTier:17,tierRoman:'XVII',costCredits:24000,rewardSummary:'Resolve documented local sieges only · +6 mandate stability'},
 {id:'galactic_force_conclave',title:'Jurisdictional Advisory Conclave',subtitle:'Convene a funded regional advisory dialogue; no automatic pardon or private tribute.',minTier:19,tierRoman:'XIX',costCredits:22000,rewardSummary:'Public dialogue · +7 mandate stability · +4 standing'},
 {id:'transcendent_eternal_pax',title:'Regional Peace Charter',subtitle:'Support a finite peace settlement within documented current jurisdiction; no universal control, inherited office or regalia.',minTier:20,tierRoman:'XX',costCredits:30000,rewardSummary:'Public peace charter · +8 mandate stability · +5 standing'},
];
const siegeMandates=new Set<MythicSovereignActionId>(['galactic_armada_mobilization','superweapon_orbital_deterrence']);
function localSiegeIds(s:CharacterState,c:GameCatalog):string[]{
 const a=governingAppointment(s,c),sites=new Set(governingSiteIds(s,c));if(!a)return [];
 const active=s.activeSieges??[];
 return active.filter(x=>typeof x.id==='string'&&!!x.id&&active.filter(y=>y.id===x.id).length===1&&x.eraId===s.eraId&&sites.has(x.planetId)&&x.defenderFactionId===a.polity&&Number.isSafeInteger(x.startedYear)&&x.startedYear<=s.currentYear&&Number.isSafeInteger(x.yearsActive)&&x.yearsActive>=0).map(x=>x.id);
}
export function getMythicSovereignActions(s:CharacterState,c:GameCatalog):MythicSovereignActionOption[]{
 const a=governingAppointment(s,c),tier=a?.tier??0;
 return mandates.map(m=>{
  const used=(s.mythicActionsUsedThisYear??[]).includes(m.id)||(s.annualApLedger?.actionUsage?.['mythic:'+m.id]??0)>0;
  const expense=quoteSovereignPublicExpense(s,c,'mythic:'+m.id);
  const reason=s.age<AGE_GATES.SENATE_FLOOR_POLITICS?`Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+`:
   !a?'A verified local governing appointment is required.':tier<m.minTier?`Requires actual Tier ${m.minTier}+ authority.`:
   m.id==='dynastic_heir_investiture'?'Public appointments cannot be granted through a family relationship.':lifeDecisionBusy(s)?'Resolve the pending decision first.':used?'Already enacted this year.':
   a.source==='earned'&&m.minTier>=15?historicalApexGate(s,c).lock:undefined;
  const ap=spendActionPoint(s,'mythic:'+m.id);
  const lock=reason??(!ap.allowed?ap.message:undefined)??(siegeMandates.has(m.id)&&!localSiegeIds(s,c).length?'No documented active siege in your jurisdiction.':undefined)??(!expense?.eligible?expense?.reason??'No verified public spending account.':undefined);
  const scoped=governingSiteIds(s,c);
  const affectedSiteIds=siegeMandates.has(m.id)?scoped.filter(site=>(s.activeSieges??[]).some(x=>x.planetId===site&&localSiegeIds(s,c).includes(x.id))):m.id==='dynastic_heir_investiture'?[]:scoped;
  return {...m,unlocked:!lock,usedThisYear:used,lockReason:lock??null,affectedSiteIds,actionCost:1,publicExpenseSignature:expense?JSON.stringify([expense.owner,expense.route,expense.year,expense.office,expense.siteId,expense.sourceId,expense.signature,affectedSiteIds,siegeMandates.has(m.id)?localSiegeIds(s,c):[],s.actionsRemaining]):undefined};
 });
}
export function executeMythicSovereignAction(s:CharacterState,id:MythicSovereignActionId,c:GameCatalog,_rng:RngFn=Math.random,expectedSignature?:string):GalacticDirectiveResult{
 const option=getMythicSovereignActions(s,c).find(x=>x.id===id),a=governingAppointment(s,c);
 if(!option?.unlocked||!a)return {state:s,success:false,outcome:'blocked',message:option?.lockReason??'Unknown or unavailable public mandate.'};
 const expense=quoteSovereignPublicExpense(s,c,'mythic:'+id);if(!expense?.eligible||expectedSignature!==undefined&&expectedSignature!==option.publicExpenseSignature)return {state:s,success:false,outcome:'blocked',message:expense?.eligible?'Public mandate quote changed; review current terms.':expense?.reason??'No lawful public expense.'};
 const paid=spendSovereignPublicExpense(s,c,expense);if(!paid.success)return {state:s,success:false,outcome:'blocked',message:paid.message};
 const ap=spendActionPoint(paid.state,'mythic:'+id);if(!ap.allowed)return {state:s,success:false,outcome:'blocked',message:ap.message};
 const effects:Record<MythicSovereignActionId,[number,number]>={multi_system_concord:[4,3],dynastic_heir_investiture:[0,0],galactic_armada_mobilization:[5,2],oversector_vassal_tribute:[5,3],superweapon_orbital_deterrence:[6,2],galactic_force_conclave:[7,4],transcendent_eternal_pax:[8,5]};
 const [stability,standing]=effects[id];const relieved=new Set(siegeMandates.has(id)?localSiegeIds(s,c):[]);
 const g=ensureGalacticTimelineState(s,c);
 const scope=governingSiteIds(s,c).map(site=>c.planets.find(p=>p.id===site)?.name??site);
 const entry={id:makeUniqueChronicleId('chron_mythic_public',s.currentYear,s.chronicle),year:s.currentYear,age:s.age,type:'milestone' as const,title:option.title,
 body:`Public mandate in ${scope.join(', ')}. Public expenditure ${option.costCredits.toLocaleString()} cr; no household transfer, new territory or inherited office.${relieved.size?' Relieved '+relieved.size+' documented siege(s).':''}`};
 const next={...ap.state,credits:s.credits,mythicActionsUsedThisYear:[...new Set([...(s.mythicActionsUsedThisYear??[]),id])],
  ...(relieved.size?{activeSieges:(s.activeSieges??[]).filter(x=>!relieved.has(x.id))}:{}),
  factionRep:{...s.factionRep,[a.polity]:clamp((s.factionRep[a.polity]??0)+standing,-100,100)},
  sovereignAgenda:ap.state.sovereignAgenda?{...ap.state.sovereignAgenda,stabilityScore:clamp(ap.state.sovereignAgenda.stabilityScore+stability,0,100)}:ap.state.sovereignAgenda,
  galacticState:g,chronicle:prependChronicle(entry,ap.state.chronicle)};
 return {state:next,success:true,outcome:'success',message:entry.body};
}
