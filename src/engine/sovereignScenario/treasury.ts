import type {CharacterState as Life,GameCatalog,GalacticTimelineState,GalacticDecreeRecord} from '../types';
import {getLifeDifficulty} from '../difficulty';
import {lifeDecisionBusy} from '../lifeAvailability';
import {makeChronicle,prependChronicle} from '../chronicle/entries';
import {sovereignAppointment} from './model';
import {settlementView,applyPublicClinicGrant} from '../settlements';
import {clampRange as clamp} from '../limits';
import {governingAppointment,governingSiteIds,governingContestedSiteIds,historicalApexGate,isGoverningRuler} from '../governance/historicalAuthority';
import {buildAvailableDecreeDoctrines} from '../doctrineChamber';
import {ensureGalacticTimelineState} from '../governance/timeline';
import {currentCouncilRoster,sovereignCouncilApproval,initializeSovereignCouncil} from '../sovereignCouncil';
import {activeCounterpart} from '../governance/diplomaticScope';
import {actionMath,annualFrom,approvalValid,cfg,clone,currentFiscal,equalReceipt,expenseMath,ids,initial,mythicTerms,hasSovereignRatifiedDoctrine,readSovereignTreasury,sameExpenseYear,sourceCost,yearActions,type CouncilApproval,type PublicAction,type PublicActionReceipt,type PublicAnnualReceipt,type PublicExpenseReceipt,type PublicExpenseQuote,type SovereignTreasury,type TreasuryQuote} from './treasuryModel';
export type {PublicBalance,PublicAction,PublicAnnualReceipt,PublicActionReceipt,PublicExpenseReceipt,PublicReceipt,PublicExpenseQuote,SovereignTreasury,TreasuryQuote} from './treasuryModel';
export {readSovereignTreasury,hasSovereignPublicExpenseReceipt,hasSovereignRatifiedDoctrine,sovereignRestitutionDue} from './treasuryModel';

export function initializeSovereignTreasury(s:Life):Life{
 const q=cfg(s);if(!q||s.sovereignTreasury!==undefined||s.currentYear!==q.r.startedYear)return s;
 return {...s,sovereignTreasury:{version:1,owner:s.id,route:s.timeline?.id??s.id,jobId:q.r.jobId,polity:q.r.factionId,siteId:q.r.siteId,startedYear:q.r.startedYear,difficulty:q.mode,initialCash:q.cash,balance:initial(q.cash),history:[]}};
}
export function forkSovereignTreasury(before:Life,after:Life):SovereignTreasury|undefined{
 const t=readSovereignTreasury(before.sovereignTreasury,before);
 if(!t||before.id!==after.id)return;
 return {...t,route:after.timeline?.id??after.id,prior:t.prior?.map(p=>({...p,route:after.timeline?.id??after.id}))};
}
function liveAccount(s:Life,c:GameCatalog):SovereignTreasury|undefined{
 const existing=readSovereignTreasury(s.sovereignTreasury,s);
 if(s.sovereignTreasury!==undefined&&!existing)return;
 const a=governingAppointment(s,c);
 if(!a||!isGoverningRuler(s,c))return;
 if(a.source==='scenario'){
   return existing&&existing.source===undefined&&existing.jobId===a.job.id&&(existing.officeSalary===undefined||existing.officeSalary===a.job.salary)?existing:undefined;
 }
 const row=s.careerHistory.find(x=>x.jobId===a.job.id&&x.endYear===null&&x.factionId===a.polity);
 if(!row)return;
 const last=existing?.history.filter(r=>r.kind==='annual').at(-1)?.year??existing?.startedYear;
 if(existing?.source==='earned'&&existing.officeSalary===a.job.salary&&existing.jobId===a.job.id&&existing.polity===a.polity&&existing.siteId===a.siteId&&existing.appointmentYear===row.startYear&&last===s.currentYear&&existing.closedYear===undefined)return existing;
 if(existing&&existing.prior?.length===8)return;
 const previous=existing?{...existing,prior:undefined,...(existing.source==='earned'?{closedYear:last}: {})}:undefined;
 const created:SovereignTreasury={version:1,owner:s.id,route:s.timeline?.id??s.id,jobId:a.job.id,polity:a.polity,siteId:a.siteId,startedYear:s.currentYear,difficulty:getLifeDifficulty(s),initialCash:0,balance:initial(0),history:[],source:'earned',appointmentYear:row.startYear,rankTier:a.tier,officeSalary:a.job.salary,eraId:s.eraId,prior:previous?[...(existing!.prior??[]),previous]:undefined};
 return cfg(s,created)?created:undefined;
}
// The institution's fiscal year continues during temporary absence or detention,
// but no ordinary personal compensation is paid without actual service at its seat.
function fiscalAccount(s:Life,c:GameCatalog):SovereignTreasury|undefined{
 const active=liveAccount(s,c);if(active)return active;
 const t=readSovereignTreasury(s.sovereignTreasury,s);if(!t||t.closedYear!==undefined)return;
 const atSeat={...s,currentPlanetId:t.siteId,prison:null};
 if(t.source==='earned'){
  const a=governingAppointment(atSeat,c);
  if(!a||!isGoverningRuler(atSeat,c)||a.job.id!==t.jobId||a.polity!==t.polity||a.siteId!==t.siteId||a.job.salary!==t.officeSalary)return;
  const actualRow=s.careerHistory.find(x=>x.endYear===null&&x.jobId===t.jobId&&x.factionId===t.polity);
  if(actualRow?.startYear!==t.appointmentYear)return;
 }else if(!sovereignAppointment(atSeat,c))return;
 return t;
}
export function quoteSovereignAnnual(s:Life,c:GameCatalog,year=s.currentYear+1,detained=false):PublicAnnualReceipt|undefined{
 const t=fiscalAccount(s,c);
 if(!t||year!==s.currentYear+1)return;
 const last=t.history.filter(r=>r.kind==='annual').at(-1)?.year??t.startedYear;
 return last===s.currentYear?annualFrom(s,t.balance,year,t.history,detained||!!s.prison,cfg(s,t),currentFiscal(s,t,year),s.currentPlanetId!==t.siteId):undefined;
}
export function settleSovereignAnnual(before:Life,after:Life,c:GameCatalog,receipt:PublicAnnualReceipt|undefined):Life{
 if(!receipt||after.id!==before.id||(after.timeline?.id??after.id)!==(before.timeline?.id??before.id)||after.currentYear!==before.currentYear+1||receipt.year!==after.currentYear)return after;
 const t=fiscalAccount(before,c),expected=quoteSovereignAnnual(before,c,receipt.year,receipt.detained);
 if(!t||!expected||!equalReceipt(expected,receipt))return after;
 return {...after,sovereignTreasury:{...t,balance:clone(receipt.closing),history:[...t.history,receipt]}};
}
const labels:Record<PublicAction,string>={'clinic-support':'Fund Coruscant clinic services','pay-arrears':'Pay outstanding public service bills','approve-compensation':'Seek approved supplemental compensation','divert':'Divert public funds (unlawful)','restitute':'Repay diverted funds','fiscal-reform':'Adopt emergency fiscal reform'};
function councilProof(s:Life,c:GameCatalog,q:NonNullable<ReturnType<typeof cfg>>):CouncilApproval|undefined{
 const selected=sovereignCouncilApproval(s,c);if(!selected)return;
 const proof:CouncilApproval={...selected,standing:s.factionRep[q.r.factionId]??0,stability:s.sovereignAgenda?.stabilityScore??0,corruption:s.politicalCorruption};
 return approvalValid(q,proof)?proof:undefined;
}
function actionQuote(s:Life,c:GameCatalog,id:PublicAction,t=readSovereignTreasury(s.sovereignTreasury,s),q=cfg(s)):TreasuryQuote|undefined{
 if(!t||!q||t.source==='earned'&&id!=='fiscal-reform')return;
 const view=settlementView(s,c,q.r.siteId),clinic=view?.institutions.find(i=>i.kind==='clinic');
 const facility=c.planets.find(p=>p.id===q.r.siteId)?.available_services?.includes('medical_bay');
 const effect=facility&&clinic?Math.min(8,100-clinic.score):0;
 const approval=id==='approve-compensation'?councilProof(s,c,q):undefined;
 const r=actionMath(s,t.balance,s.currentYear,id,effect,q,approval);
 // Restitution is still a real obligation after losing office; no other discretionary control survives.
 const active=!!liveAccount(s,c);
 let reason=!active&&id!=='restitute'?'No current lawful appointment.':(lifeDecisionBusy(s)||s.pendingProceduralEvent)?'Resolve the pending decision first.':id==='fiscal-reform'&&t.history.some(x=>x.kind==='action'&&x.id===id)?'Already adopted for this office.':yearActions(t.history,s.currentYear).some(x=>x.id===id)?'Already completed this year.':!r?'Insufficient uncommitted public reserve or no outstanding obligation.':'';
 if(active&&id==='approve-compensation'&&!approval)reason='Actual local council and comptroller approval are required; legitimacy and clean accounts matter.';
 if(!reason&&id==='divert'&&!q.imperial&&q.mode==='casual')reason='This polity and difficulty disallow discretionary diversion.';
 if(!reason&&id==='restitute'&&s.credits<-(r?.privateDelta??0))reason='Insufficient personal cash to repay restitution.';
 if(!reason&&id==='clinic-support'&&!facility)reason='No actual clinic facility here.';
 const detail=id==='fiscal-reform'?'One-time institutional restructuring: future baseline public revenue +15%, essential service outlay −40%, ordinary salary unchanged; old arrears remain. Legitimacy and stability fall.':id==='clinic-support'?'Public service expenditure increases existing local clinic capacity.':id==='pay-arrears'?'Actual public obligations are paid; no personal cash moves.':id==='approve-compensation'?'Council authorization only; any actual amount is paid from available public cash at the next annual settlement.':id==='divert'?'Illegal personal transfer: creates restitution liability, corruption and legitimacy harm.': 'Pay restitution from actual personal cash; public reserve receives exactly that amount.';
 return {owner:s.id,route:t.route,year:s.currentYear,office:t.jobId,id,label:labels[id],reason:reason||detail,eligible:!reason,cost:r?.publicDebit??0,privateDelta:r?.privateDelta??0,approved:r?.approved??0,serviceEffect:r?.serviceEffect??0,publicDelta:r?r.closing.cash-r.opening.cash:0,restitutionDelta:r?r.closing.restitutionDue-r.opening.restitutionDue:0,
 corruptionDelta:id==='divert'?Math.min(100-s.politicalCorruption,{casual:18,standard:22,hard:26,survival:30}[q.mode]):0,
 standingDelta:id==='fiscal-reform'?-Math.min(100+(s.factionRep[q.r.factionId]??0),{casual:8,standard:12,hard:16,survival:20}[q.mode]):id==='divert'?-Math.min(100+(s.factionRep[q.r.factionId]??0),{casual:6,standard:8,hard:12,survival:16}[q.mode]):0,
 stabilityDelta:id==='fiscal-reform'?-Math.min(s.sovereignAgenda?.stabilityScore??s.galacticState?.galacticStability??0,{casual:6,standard:10,hard:14,survival:18}[q.mode]):id==='divert'&&s.sovereignAgenda?-Math.min(s.sovereignAgenda.stabilityScore,{casual:6,standard:8,hard:12,survival:16}[q.mode]):0,ap:0,
 signature:JSON.stringify([t.history.length,t.balance,s.credits,s.politicalCorruption,s.factionRep[q.r.factionId],s.sovereignAgenda?.stabilityScore,id==='divert'||id==='approve-compensation'?currentCouncilRoster(s,c):undefined,approval,clinic?.score,active])};
}
/** Only actual outstanding personal restitution crosses office boundaries.
 * Select one deterministic validated debt source, never grant access to its reserve. */
function restitutionTarget(t:SovereignTreasury){
 if(t.balance.restitutionDue>0||t.source!=='earned')return {account:t,index:-1};
 const index=t.prior?.findIndex(p=>p.balance.restitutionDue>0)??-1;
 return index>=0?{account:t.prior![index],index}:undefined;
}
function restitutionQuote(s:Life,c:GameCatalog,t:SovereignTreasury){
 const target=restitutionTarget(t);if(!target)return;
 const a=target.account,q=actionQuote(s,c,'restitute',a,cfg(s,a));if(!q)return;
 if(target.index<0)return q;
 const polity=c.factions.find(f=>f.id===a.polity)?.name??a.polity,site=c.planets.find(p=>p.id===a.siteId)?.name??a.siteId;
 return {...q,label:'Repay former office restitution',reason:q.reason+' Destination: former '+polity+' public account at '+site+'.',signature:JSON.stringify([q.signature,target.index,a.jobId,a.siteId,a.startedYear,t.jobId,t.startedYear,t.appointmentYear,t.history.length])};
}
export function getSovereignTreasuryView(s:Life,c:GameCatalog){
 const t=liveAccount(s,c)??readSovereignTreasury(s.sovereignTreasury,s),q=cfg(s,t);if(!t||!q)return;
 const repay=restitutionQuote(s,c,t);
 const lastArchivedRestitution=(t.prior??[]).flatMap(a=>a.history.filter((r):r is PublicActionReceipt=>r.kind==='action'&&r.id==='restitute').map(r=>({receipt:r,polity:a.polity,siteId:a.siteId}))).sort((a,b)=>b.receipt.year-a.receipt.year)[0];
 return {source:t.source==='earned'?'earned' as const:'scenario' as const,active:!!liveAccount(s,c),cash:t.balance.cash,arrears:t.balance.serviceArrears+t.balance.salaryArrears,serviceArrears:t.balance.serviceArrears,salaryArrears:t.balance.salaryArrears,restitutionDue:t.balance.restitutionDue+(t.prior??[]).reduce((total,p)=>total+p.balance.restitutionDue,0),archivedRestitutionDue:(t.prior??[]).reduce((total,p)=>total+p.balance.restitutionDue,0),initialCash:t.initialCash,reserveFloor:q.floor,spendable:Math.max(0,t.balance.cash-q.floor-t.balance.serviceArrears-t.balance.salaryArrears),
 annual:quoteSovereignAnnual(s,c),lastAnnual:t.history.filter((r):r is PublicAnnualReceipt=>r.kind==='annual').at(-1),lastExpense:t.history.filter((r):r is PublicExpenseReceipt=>r.kind==='expense').at(-1),lastAction:t.history.filter((r):r is PublicActionReceipt=>r.kind==='action').at(-1),lastArchivedRestitution,actions:q.earned?[actionQuote(s,c,'fiscal-reform',t,q)!,...(repay?[repay]:[])]:ids.map(id=>id==='restitute'?repay!:actionQuote(s,c,id,t,q)!)};
}
export function executeSovereignTreasuryAction(s:Life,c:GameCatalog,quote:TreasuryQuote):{state:Life;success:boolean;message:string}{
 const head=liveAccount(s,c)??readSovereignTreasury(s.sovereignTreasury,s);
 const target=head&&quote.id==='restitute'?restitutionTarget(head):undefined;
 const t=target?.account??head,q=cfg(s,t),current=head&&quote.id==='restitute'?restitutionQuote(s,c,head):actionQuote(s,c,quote.id,t,q);
 if(!current||!head||!t||!q||!current.eligible||!quote.eligible||t.history.length>=4096||Object.keys(current).some(k=>current[k as keyof TreasuryQuote]!==quote[k as keyof TreasuryQuote]))return {state:s,success:false,message:current?.eligible?'Terms changed. Review the current quote.':current?.reason??'Invalid public account.'};
 const r=actionMath(s,t.balance,s.currentYear,quote.id,quote.serviceEffect,q,quote.id==='approve-compensation'?councilProof(s,c,q):undefined)!;
 if(target&&target.index>=0){
  const updated={...t,balance:clone(r.closing),history:[...t.history,r]};
  const book={...head,prior:head.prior!.map((p,i)=>i===target.index?updated:p)};
  const next={...s,credits:s.credits+r.privateDelta,sovereignTreasury:book};
  if(!readSovereignTreasury(book,next))return {state:s,success:false,message:'Archived restitution source could not be reconciled.'};
  const message=current.label+': '+current.reason;
  return {state:{...next,chronicle:prependChronicle(makeChronicle(next,'public-treasury','life',current.label,message),next.chronicle)},success:true,message};
 }
 let next=quote.id==='approve-compensation'?initializeSovereignCouncil(s,c):s;
 if(quote.id==='clinic-support'){const applied=applyPublicClinicGrant(s,c,q.r.siteId,r.serviceEffect);if(!applied)return {state:s,success:false,message:'Clinic circumstances changed.'};next=applied;}
 if(quote.id==='fiscal-reform'){
 const standing=clamp((next.factionRep[q.r.factionId]??0)+current.standingDelta,-100,100);
 next={...next,factionRep:{...next.factionRep,[q.r.factionId]:standing},
 sovereignAgenda:next.sovereignAgenda?{...next.sovereignAgenda,stabilityScore:clamp(next.sovereignAgenda.stabilityScore+current.stabilityDelta,0,100)}:next.sovereignAgenda,
 galacticState:next.galacticState?{...next.galacticState,galacticStability:clamp(next.galacticState.galacticStability+current.stabilityDelta,0,100)}:next.galacticState};
 }
 if(quote.id==='divert'){
   const members=new Set(currentCouncilRoster(s,c)?.members);
   const delta=current.corruptionDelta,loss=-current.standingDelta,loyaltyLoss={casual:6,standard:8,hard:12,survival:16}[q.mode];
   next={...next,politicalCorruption:clamp(next.politicalCorruption+delta,0,100),factionRep:{...next.factionRep,[q.r.factionId]:clamp((next.factionRep[q.r.factionId]??0)-loss,-100,100)},
     sovereignAgenda:next.sovereignAgenda?{...next.sovereignAgenda,stabilityScore:clamp(next.sovereignAgenda.stabilityScore+current.stabilityDelta,0,100)}:next.sovereignAgenda,
     relationships:next.relationships.map(p=>members.has(p)&&p.autonomousLife?.contactId===p.id?{...p,autonomousLife:{...p.autonomousLife,loyalty:clamp(p.autonomousLife.loyalty-Math.ceil(loyaltyLoss/2),0,100)}}:p)};
 }
 next={...next,credits:next.credits+r.privateDelta,peakCredits:Math.max(next.peakCredits,next.credits+r.privateDelta),sovereignTreasury:{...t,balance:clone(r.closing),history:[...t.history,r]}};
 const message=quote.label+': '+current.reason;
 return {state:{...next,chronicle:prependChronicle(makeChronicle(next,'public-treasury','life',quote.label,message),next.chronicle)},success:true,message};
}

export function quoteSovereignPublicExpense(s:Life,c:GameCatalog,sourceId:string):PublicExpenseQuote|undefined {
 const t=liveAccount(s,c);if(!t)return;
 const q=cfg(s,t);if(!q)return;
 const appointment=governingAppointment(s,c);if(!appointment)return;
 const cost=sourceCost(sourceId,appointment.job.salary,appointment.tier,appointment.source==='earned');if(cost===undefined)return;
 const [kind,id,target]=sourceId.split(':');
 if(kind==='directive'&&id==='supreme_decree'&&!buildAvailableDecreeDoctrines(s,c,ensureGalacticTimelineState(s,c),appointment.tier,appointment.job.salary).some(d=>d.id===target&&d.unlocked&&d.enactmentCostCredits===cost))return;
 if((kind==='diplomacy'||kind==='summit')&&!activeCounterpart(s,c,target))return;
 if(kind==='directive'&&(id==='annex_planet'||id==='theater_offensive')&&!governingContestedSiteIds(s,c).length)return;
 if(kind==='mythic'){
   const terms=mythicTerms[id];
   if(appointment.source==='earned'&&terms[0]>=15&&historicalApexGate(s,c).lock)return;
   if(id==='galactic_armada_mobilization'||id==='superweapon_orbital_deterrence'){
     const sites=new Set(governingSiteIds(s,c));
     if(!(s.activeSieges??[]).some(x=>x.eraId===s.eraId&&sites.has(x.planetId)&&x.defenderFactionId===appointment.polity&&Number.isSafeInteger(x.startedYear)&&x.startedYear<=s.currentYear&&Number.isSafeInteger(x.yearsActive)&&x.yearsActive>=0&&(s.activeSieges??[]).filter(y=>y.id===x.id).length===1))return;
   }
 }
 if(kind==='crisis'){
   const alt=s.galacticState?.activeAlternateEra,scope=alt?.foundingScope,campaign=alt?.crisisCampaign;
   if(!alt||alt.id!==id||s.galacticState?.timelineMode!=='divergent'||alt.sovereignClaimed===false||alt.preservedOnly||alt.rulingFactionId!==appointment.polity||!alt.proceduralJobs?.some(j=>j.id===appointment.job.id)||scope?.sourceId!==alt.id||!scope.worldIds.includes(appointment.siteId)||!governingSiteIds(s,c).includes(appointment.siteId)||campaign?.status==='resolved'||Number(sourceId.split(':')[3])!==(campaign?.stage??0)+1)return;
 }
 let reason=sameExpenseYear(t.history,s.currentYear,sourceId)?'This public mandate has already been funded this year.':!expenseMath(t.balance,s.currentYear,sourceId,cost,q)?'Insufficient public reserve after outstanding obligations.':'';
 // Agenda and crisis are existing pending public decisions; their source engine
 // validates the exact prompt. Other public expenditure may not bypass it.
 if(!reason&&(lifeDecisionBusy(s)||s.pendingProceduralEvent))reason='Resolve the pending decision first.';
 return {owner:s.id,route:t.route,year:s.currentYear,office:t.jobId,polity:t.polity,siteId:t.siteId,sourceId,cost,eligible:!reason,reason:reason||'Public expense only; household cash is unchanged.',signature:JSON.stringify([t.startedYear,t.history.length,t.balance,appointment.job.id,appointment.siteId,s.currentPlanetId,s.factionId,s.alive,!!s.prison,s.politicalCorruption,s.currentYear,sourceId])};
}
export function spendSovereignPublicExpense(s:Life,c:GameCatalog,quote:PublicExpenseQuote):{state:Life;success:boolean;message:string}{
 const current=quoteSovereignPublicExpense(s,c,quote.sourceId),t=liveAccount(s,c);
 if(!current||!t||!current.eligible||!quote.eligible||t.history.length>=4096||Object.keys(current).some(k=>current[k as keyof PublicExpenseQuote]!==quote[k as keyof PublicExpenseQuote]))return {state:s,success:false,message:current?.eligible?'Public terms changed; review the current quote.':current?.reason??'No lawful current public account.'};
 const q=cfg(s,t)!;const r=expenseMath(t.balance,s.currentYear,quote.sourceId,quote.cost,q)!;
 return {state:{...s,sovereignTreasury:{...t,officeSalary:t.officeSalary??governingAppointment(s,c)!.job.salary,balance:clone(r.closing),history:[...t.history,r]}},success:true,message:'Public expenditure recorded; no household cash moved.'};
}

/** Called only by the actual successful ratification resolution. A failed
 * payment is intentionally still a valid unmarked expense. */
export function recordSovereignRatifiedDoctrine(s:Life,d:GalacticDecreeRecord):Life{
 const t=readSovereignTreasury(s.sovereignTreasury,s),m=d.publicMandate;
 if(!t||!m||d.kind!=='doctrine'||!d.doctrineId||m.sourceId!=='directive:supreme_decree:'+d.doctrineId||m.owner!==s.id||m.route!==t.route||m.office!==t.jobId||m.siteId!==t.siteId||m.polity!==t.polity||m.year!==s.currentYear||d.enactedYear!==m.year||d.factionId!==t.polity||
    !(s.galacticState?.activeGalacticDecrees??[]).some(x=>x===d||x.id===d.id&&x.doctrineId===d.doctrineId&&JSON.stringify(x.publicMandate)===JSON.stringify(m)))return s;
 const matches=t.history.filter(r=>r.kind==='expense'&&r.sourceId===m.sourceId&&r.year===m.year);
 if(matches.length!==1||matches[0].kind!=='expense'||matches[0].ratifiedDoctrineId!==undefined||matches[0].ratifiedRecordId!==undefined)return s;
 const history=t.history.map(r=>r===matches[0]?{...r,ratifiedDoctrineId:d.doctrineId,ratifiedRecordId:d.id}:r);
 const next={...s,sovereignTreasury:{...t,history}};
 return hasSovereignRatifiedDoctrine(next,d)?next:s;
}

/** A same-life fork rebinds only previously funded policy records, never a
 * fabricated imported mandate. The historical source receipt remains intact. */
export function forkSovereignPublicMandates(before:Life,after:Life):GalacticTimelineState|undefined{
 const g=after.galacticState,t=readSovereignTreasury(before.sovereignTreasury,before);
 if(!g||!t||before.id!==after.id||before.currentYear!==after.currentYear)return g;
 type Mandate={owner:string;route:string;office:string;siteId:string;polity:string;sourceId:string;year:number};
 return {...g,activeGalacticDecrees:g.activeGalacticDecrees.map(d=>{
  const m=(d as typeof d&{publicMandate?:Mandate}).publicMandate;
  if(!m||m.owner!==before.id||m.route!==t.route||d.kind==='doctrine'&&!hasSovereignRatifiedDoctrine(before,d,true)||![t,...(t.prior??[])].some(a=>a.jobId===m.office&&a.siteId===m.siteId&&a.polity===m.polity&&a.history.some(r=>r.kind==='expense'&&r.sourceId===m.sourceId&&r.year===m.year)))return d;
  return {...d,publicMandate:{...m,route:after.timeline?.id??after.id}};
 })};
}
