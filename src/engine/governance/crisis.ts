import {prependChronicle} from '../chronicle/entries';
import {clampInteger as clamp} from '../limits';
import {makeUniqueChronicleId} from '../chronicleIds';
import {spendActionPoint} from '../actionPoints';
import {lifeDecisionBusy} from '../lifeAvailability';
import type {AlternateEraCrisisCampaign,CharacterState,ChronicleEntry,CrisisApproach,GalacticDirectiveResult,GameCatalog} from '../types';
import {formatYear} from './rules';
import type {RngFn} from './rules';
import {ensureGalacticTimelineState} from './timeline';
import {governingAppointment,governingSiteIds} from './historicalAuthority';
import {quoteSovereignPublicExpense,spendSovereignPublicExpense} from '../sovereignScenario/treasury';

function crisisContext(s:CharacterState,c:GameCatalog){
 const a=governingAppointment(s,c),g=ensureGalacticTimelineState(s,c),alt=g.activeAlternateEra;
 if(!a||a.source!=='earned'||a.tier<15||!alt||g.timelineMode!=='divergent'||alt.sovereignClaimed===false||alt.preservedOnly||alt.rulingFactionId!==a.polity||!alt.proceduralJobs?.some(j=>j.id===a.job.id))return;
 const scope=alt.foundingScope,sites=governingSiteIds(s,c).filter(id=>scope?.sourceId===alt.id&&scope.worldIds.includes(id));
 if(!sites.length||!sites.includes(a.siteId))return;
 const campaign:AlternateEraCrisisCampaign=alt.crisisCampaign??{stage:0,maxStages:3,status:'active',stageLog:[]};
 if(!Number.isInteger(campaign.stage)||campaign.stage<0||campaign.stage>3||!Array.isArray(campaign.stageLog)||campaign.maxStages!==3)return;
 return {a,g,alt,sites,campaign};
}
export function getAlternateEraCrisisSignature(s:CharacterState,c:GameCatalog):string|undefined{
 const ctx=crisisContext(s,c);if(!ctx||ctx.campaign.stage>=3)return;
 const q=quoteSovereignPublicExpense(s,c,`crisis:${ctx.alt.id}:stage:${ctx.campaign.stage+1}`);if(!q?.eligible)return;
 return JSON.stringify([q.owner,q.route,q.year,q.office,q.siteId,q.sourceId,q.signature,ctx.sites,ctx.alt.divergedYear,ctx.campaign.stage,s.actionsRemaining]);
}
export function getAlternateEraCrisisBlockReason(s:CharacterState,c:GameCatalog):string|null{
 if(lifeDecisionBusy(s))return 'Resolve the active decision first.';
 const ctx=crisisContext(s,c);if(!ctx)return 'Requires the actual current sovereign appointment and retained founding jurisdiction of this active alternate era.';
 if(ctx.campaign.status==='resolved'||ctx.campaign.stage>=3)return `${ctx.alt.crisisVector} has already been resolved.`;
 if(Object.entries(s.annualApLedger?.actionUsage??{}).some(([k,n])=>k.startsWith('crisis:')&&n>0))return 'One crisis campaign decision per year.';
 const ap=spendActionPoint(s,'crisis:diplomatic');if(!ap.allowed)return ap.message;
 const q=quoteSovereignPublicExpense(s,c,`crisis:${ctx.alt.id}:stage:${ctx.campaign.stage+1}`);
 return q?.eligible?null:q?.reason??'No verified public spending account.';
}
/** The campaign belongs to the active sovereign mandate, not a lifetime title.
 * Every stage, including a setback, spends finite public funds once per year. */
export function advanceAlternateEraCrisis(s:CharacterState,approach:CrisisApproach,c:GameCatalog,rng:RngFn=Math.random,expectedSignature?:string):GalacticDirectiveResult{
 const blocked=getAlternateEraCrisisBlockReason(s,c),ctx=crisisContext(s,c);
 if(blocked||!ctx)return {state:s,success:false,outcome:'blocked',message:blocked??'Crisis unavailable.'};
 if(!['military','diplomatic','covert'].includes(approach))return {state:s,success:false,outcome:'blocked',message:'Unknown crisis approach.'};
 const {a,g,alt,sites,campaign}=ctx,nextStage=(campaign.stage+1) as 1|2|3;
 const q=quoteSovereignPublicExpense(s,c,`crisis:${alt.id}:stage:${nextStage}`);
 if(!q?.eligible||expectedSignature!==undefined&&expectedSignature!==getAlternateEraCrisisSignature(s,c))return {state:s,success:false,outcome:'blocked',message:q?.eligible?'Public crisis quote changed; review current terms.':q?.reason??'Public expense unavailable.'};
 const paid=spendSovereignPublicExpense(s,c,q);if(!paid.success)return {state:s,success:false,outcome:'blocked',message:paid.message};
 const ap=spendActionPoint(paid.state,`crisis:${approach}`);if(!ap.allowed)return {state:s,success:false,outcome:'blocked',message:ap.message};
 const statScore=approach==='military'?s.stats.combat:approach==='diplomatic'?s.stats.charisma:s.stats.intellect;
 const odds=clamp(56+Math.round(statScore*.42),55,96),won=Math.round(rng()*100)<=odds;
 const names=sites.map(id=>c.planets.find(p=>p.id===id)?.name??id).join(', ');
 const final=won&&nextStage===3;
 const stageSummary=`Stage ${nextStage}/3 (${approach}) ${won?'completed':'met a setback'} at ${names} in ${formatYear(s.currentYear)}; public expenditure ${q.cost.toLocaleString()} cr.`;
 const nextCampaign:AlternateEraCrisisCampaign=won?{stage:nextStage,maxStages:3,status:final?'resolved':'active',stageLog:[...campaign.stageLog,stageSummary],...(final?{rewardTitle:`Crisis settlement of ${alt.shortName}`}:{})}:campaign;
 const entry:ChronicleEntry={id:makeUniqueChronicleId('chron_crisis_public',s.currentYear,s.chronicle),year:s.currentYear,age:s.age,type:won?'milestone':'warning',title:final?'Crisis resolved: '+alt.crisisVector:won?'Crisis stage '+nextStage+' completed':'Crisis setback',body:stageSummary+' No household payment, inherited title or private flagship.'};
 const next={...ap.state,credits:s.credits,stats:{...ap.state.stats,morale:clamp(ap.state.stats.morale+(won?(final?8:3):-5),0,100)},
  factionRep:{...s.factionRep,[a.polity]:clamp((s.factionRep[a.polity]??0)+(won?(final?5:2):-3),-100,100)},
  sovereignAgenda:ap.state.sovereignAgenda?{...ap.state.sovereignAgenda,stabilityScore:clamp(ap.state.sovereignAgenda.stabilityScore+(won?(final?10:4):-4),0,100)}:ap.state.sovereignAgenda,
  galacticState:{...g,activeAlternateEra:{...alt,wartimeIntensity:final?'peacetime_golden_age' as const:alt.wartimeIntensity,crisisCampaign:nextCampaign}},
  chronicle:prependChronicle(entry,ap.state.chronicle)};
 return {state:next,success:won,outcome:won?'success':'fail',message:stageSummary};
}
