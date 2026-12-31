import type { CharacterState as Life,GameCatalog } from '../types';
import { getLifeDifficulty, difficultyPolicy, type LifeDifficulty } from '../difficulty';
import { lifeDecisionBusy } from '../lifeAvailability';
import { makeChronicle,prependChronicle } from '../chronicle/entries';
import { sovereignScenarioRecord,sovereignAppointment } from './model';
import { settlementView,applyPublicClinicGrant } from '../settlements';
import { clampRange as clamp } from '../limits';

export type PublicBalance={cash:number;serviceArrears:number;salaryArrears:number;restitutionDue:number};
export type PublicAction='clinic-support'|'pay-arrears'|'approve-compensation'|'divert'|'restitute';
export type PublicAnnualReceipt={kind:'annual';year:number;opening:PublicBalance;closing:PublicBalance;revenue:number;mandatory:number;serviceDue:number;servicePaid:number;salaryDue:number;salaryPaid:number;discretionary:number;detained:boolean};
type CouncilApproval={members:[{id:string;affinity:number},{id:string;affinity:number}];standing:number;stability:number;corruption:number};
export type PublicActionReceipt={kind:'action';year:number;id:PublicAction;opening:PublicBalance;closing:PublicBalance;publicDebit:number;privateDelta:number;serviceEffect:number;approved:number;approvalProof?:CouncilApproval};
export type PublicReceipt=PublicAnnualReceipt|PublicActionReceipt;
export type SovereignTreasury={version:1;owner:string;route:string;jobId:string;polity:string;siteId:string;startedYear:number;difficulty:LifeDifficulty;initialCash:number;balance:PublicBalance;history:PublicReceipt[]};
export type TreasuryQuote={owner:string;route:string;year:number;office:string;id:PublicAction;label:string;reason:string;eligible:boolean;cost:number;privateDelta:number;serviceEffect:number;approved:number;publicDelta:number;restitutionDelta:number;corruptionDelta:number;standingDelta:number;stabilityDelta:number;ap:0;signature:string};
const envelopes={
 sovereign_emperor:{established:[160000,110000,80000],fragile:[70000,88000,82000],'inherited-crisis':[55000,80000,110000]},
 sovereign_chancellor:{established:[110000,75000,55000],fragile:[45000,63000,60000],'inherited-crisis':[35000,55000,75000]},
} as const;
const scales={casual:[1.1,1.05,.95],standard:[1,1,1],hard:[.9,.95,1.05],survival:[.8,.9,1.1]} as const;
const reserveFraction={casual:.05,standard:.1,hard:.15,survival:.2} as const;
const clone=(b:PublicBalance):PublicBalance=>({...b});
const initial=(cash:number):PublicBalance=>({cash,serviceArrears:0,salaryArrears:0,restitutionDue:0});
const eq=(a:PublicBalance,b:PublicBalance)=>a.cash===b.cash&&a.serviceArrears===b.serviceArrears&&a.salaryArrears===b.salaryArrears&&a.restitutionDue===b.restitutionDue;
const validBalance=(b:PublicBalance|undefined):b is PublicBalance=>!!b&&[b.cash,b.serviceArrears,b.salaryArrears,b.restitutionDue].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=1e9);
const cfg=(s:Life)=>{
 const r=sovereignScenarioRecord(s);if(!r)return;
 const mode=getLifeDifficulty(s),v=envelopes[r.templateId]?.[r.situation],scale=scales[mode];if(!v)return;
 const [cash,revenue,mandatory]=v.map((n,i)=>Math.round(n*scale[i]/100)*100);
 const imperial=r.templateId==='sovereign_emperor';
 return {r,mode,cash,revenue,mandatory,imperial,salary:Math.round((imperial?8000:6000)*difficultyPolicy(s).wage),bonus:imperial?2000:1000,floor:Math.round(mandatory*reserveFraction[mode])};
};
function yearActions(h:PublicReceipt[],year:number){return h.filter((r):r is PublicActionReceipt=>r.kind==='action'&&r.year===year);}
function annualFrom(s:Life,b:PublicBalance,year:number,h:PublicReceipt[],detained:boolean,q=cfg(s)):PublicAnnualReceipt|undefined{if(!q)return;
 const discretionary=detained?0:yearActions(h,year-1).find(r=>r.id==='approve-compensation')?.approved??0;
 const serviceDue=q.mandatory-q.salary+b.serviceArrears;
 const available=b.cash+q.revenue,servicePaid=Math.min(available,serviceDue);
 const salaryDue=detained?0:q.salary+b.salaryArrears+discretionary;
 const salaryPaid=Math.min(available-servicePaid,salaryDue);
 return {kind:'annual',year,opening:clone(b),closing:{cash:available-servicePaid-salaryPaid,serviceArrears:serviceDue-servicePaid,salaryArrears:detained?b.salaryArrears:salaryDue-salaryPaid,restitutionDue:b.restitutionDue},
 revenue:q.revenue,mandatory:q.mandatory,serviceDue,servicePaid,salaryDue,salaryPaid,discretionary,detained};
}
function approvalValid(q:NonNullable<ReturnType<typeof cfg>>,a:CouncilApproval|undefined):a is CouncilApproval{
 return !!a&&Array.isArray(a.members)&&a.members.length===2&&a.members.every((p,i)=>p&&p.id===q.r.councilIds[i]&&Number.isFinite(p.affinity)&&p.affinity>=(q.imperial?45:60)&&p.affinity<=100)&&
   Number.isFinite(a.standing)&&a.standing>=(q.imperial?20:25)&&a.standing<=100&&Number.isFinite(a.stability)&&a.stability>=(q.imperial?45:55)&&a.stability<=100&&Number.isFinite(a.corruption)&&a.corruption>=0&&a.corruption<35;
}
function proofEqual(a:CouncilApproval|undefined,b:CouncilApproval|undefined){return a===undefined&&b===undefined||!!a&&!!b&&a.standing===b.standing&&a.stability===b.stability&&a.corruption===b.corruption&&a.members.every((p,i)=>p.id===b.members[i]?.id&&p.affinity===b.members[i]?.affinity);}
function equalReceipt(a:PublicReceipt,b:PublicReceipt):boolean {
 if(a.kind!==b.kind||a.year!==b.year||!eq(a.opening,b.opening)||!eq(a.closing,b.closing))return false;
 if(a.kind==='annual'&&b.kind==='annual')return a.revenue===b.revenue&&a.mandatory===b.mandatory&&a.serviceDue===b.serviceDue&&a.servicePaid===b.servicePaid&&a.salaryDue===b.salaryDue&&a.salaryPaid===b.salaryPaid&&a.discretionary===b.discretionary&&a.detained===b.detained;
 if(a.kind==='action'&&b.kind==='action')return a.id===b.id&&a.publicDebit===b.publicDebit&&a.privateDelta===b.privateDelta&&a.serviceEffect===b.serviceEffect&&a.approved===b.approved&&proofEqual(a.approvalProof,b.approvalProof);
 return false;
}
const ids:PublicAction[]=['clinic-support','pay-arrears','approve-compensation','divert','restitute'];
function actionMath(s:Life,b:PublicBalance,year:number,id:PublicAction,serviceEffect=0,q=cfg(s),approvalProof?:CouncilApproval):PublicActionReceipt|undefined{if(!q)return;
 let d=0,p=0,approved=0,closing=clone(b);
 const free=Math.max(0,b.cash-q.floor-b.serviceArrears-b.salaryArrears);
 if(id==='clinic-support'){if(!Number.isSafeInteger(serviceEffect)||serviceEffect<=0||serviceEffect>8||free<5000)return;d=5000;closing.cash-=d;}
 else if(id==='pay-arrears'){d=Math.min(b.cash,b.serviceArrears);if(d<=0)return;closing.cash-=d;closing.serviceArrears-=d;}
 else if(id==='approve-compensation'){if(free<q.bonus||!approvalValid(q,approvalProof))return;approved=q.bonus;}
 else if(id==='divert'){d=Math.min(q.bonus,Math.floor(q.revenue*.05),Math.floor(free*.1));if(d<=0)return;p=d;closing.cash-=d;closing.restitutionDue+=d;}
 else if(id==='restitute'){d=0;p=-Math.min(q.bonus,b.restitutionDue);if(!p)return;closing.cash-=p;closing.restitutionDue+=p;}
 else return;
 return {kind:'action',year,id,opening:clone(b),closing,publicDebit:d,privateDelta:p,serviceEffect:id==='clinic-support'?serviceEffect:0,approved,...(id==='approve-compensation'&&approvalProof?{approvalProof}: {})};
}
/** Complete bounded event history, no cash or approval inferred from missing receipts.
 * Historical source years and action uniqueness remain intact when a branch forks. */
export function readSovereignTreasury(raw:unknown,s:Life):SovereignTreasury|undefined{
 const q=cfg(s);if(!q||!raw||typeof raw!=='object')return;
 const t=raw as SovereignTreasury;
 if(t.version!==1||t.owner!==s.id||t.route!==(s.timeline?.id??s.id)||t.jobId!==q.r.jobId||t.polity!==q.r.factionId||t.siteId!==q.r.siteId||t.startedYear!==q.r.startedYear||t.difficulty!==q.mode||t.initialCash!==q.cash||!validBalance(t.balance)||!Array.isArray(t.history)||t.history.length>4096)return;
 let b=initial(q.cash),lastAnnual=t.startedYear,lastYear=t.startedYear;
 const h:PublicReceipt[]=[];const perYear=new Map<number,PublicActionReceipt[]>();
 for(const r of t.history){
   if(!r||!Number.isSafeInteger(r.year)||r.year<lastYear||r.year>s.currentYear||(q.r.endedYear!==undefined&&r.year>q.r.endedYear&&(r.kind!=='action'||r.id!=='restitute'))||!validBalance(r.opening)||!validBalance(r.closing)||!eq(r.opening,b))return;
   let expected:PublicReceipt|undefined;
   if(r.kind==='annual'){if(r.year!==lastAnnual+1||typeof r.detained!=='boolean')return;expected=annualFrom(s,b,r.year,perYear.get(r.year-1)??[],r.detained,q);lastAnnual=r.year;}
   else if(r.kind==='action'){if(!ids.includes(r.id)||(r.id!=='restitute'&&r.year!==lastAnnual)||(perYear.get(r.year)??[]).some(x=>x.id===r.id))return;expected=actionMath(s,b,r.year,r.id,r.serviceEffect,q,r.approvalProof);}
   if(!expected||!equalReceipt(expected,r))return;
   h.push(expected);if(expected.kind==='action')perYear.set(expected.year,[...(perYear.get(expected.year)??[]),expected]);b=expected.closing;lastYear=r.year;
 }
 if(!eq(b,t.balance)||q.r.endedYear===undefined&&lastAnnual!==s.currentYear)return;
 return {...t,balance:clone(b),history:h};
}
export function initializeSovereignTreasury(s:Life):Life{
 const q=cfg(s);if(!q||s.sovereignTreasury!==undefined||s.currentYear!==q.r.startedYear)return s;
 return {...s,sovereignTreasury:{version:1,owner:s.id,route:s.timeline?.id??s.id,jobId:q.r.jobId,polity:q.r.factionId,siteId:q.r.siteId,startedYear:q.r.startedYear,difficulty:q.mode,initialCash:q.cash,balance:initial(q.cash),history:[]}};
}
export function forkSovereignTreasury(before:Life,after:Life):SovereignTreasury|undefined{
 const t=readSovereignTreasury(before.sovereignTreasury,before);
 if(!t||before.id!==after.id)return;
 return {...t,route:after.timeline?.id??after.id};
}
export function quoteSovereignAnnual(s:Life,c:GameCatalog,year=s.currentYear+1,detained=false):PublicAnnualReceipt|undefined{
 const t=readSovereignTreasury(s.sovereignTreasury,s);
 if(!t||!sovereignAppointment({...s,currentPlanetId:t.siteId,prison:null},c)||year!==s.currentYear+1)return;
 const last=t.history.filter(r=>r.kind==='annual').at(-1)?.year??t.startedYear;
 return last===s.currentYear?annualFrom(s,t.balance,year,t.history,detained||!!s.prison):undefined;
}
export function settleSovereignAnnual(before:Life,after:Life,c:GameCatalog,receipt:PublicAnnualReceipt|undefined):Life{
 if(!receipt||after.id!==before.id||after.currentYear!==before.currentYear+1||receipt.year!==after.currentYear)return after;
 const t=readSovereignTreasury(before.sovereignTreasury,before),expected=quoteSovereignAnnual(before,c,receipt.year,receipt.detained);
 if(!t||!expected||!equalReceipt(expected,receipt))return after;
 return {...after,sovereignTreasury:{...t,balance:clone(receipt.closing),history:[...t.history,receipt]}};
}
const labels:Record<PublicAction,string>={'clinic-support':'Fund Coruscant clinic services','pay-arrears':'Pay outstanding public service bills','approve-compensation':'Seek approved supplemental compensation','divert':'Divert public funds (unlawful)','restitute':'Repay diverted funds'};
function councilProof(s:Life,q:NonNullable<ReturnType<typeof cfg>>):CouncilApproval|undefined{
 const members=q.r.councilIds.map(id=>s.relationships.filter(p=>p.id===id));
 if(members.length!==2||!members.every((m,i)=>m.length===1&&m[0].alive!==false&&!m[0].detained&&(m[0].age??0)>=18&&m[0].currentPlanetId===q.r.siteId&&m[0].role===(i===0?'Council advisor':'Treasury comptroller')&&m[0].autonomousLife?.contactId===m[0].id&&m[0].autonomousLife?.factionId===q.r.factionId))return;
 const proof:CouncilApproval={members:[{id:members[0][0].id,affinity:members[0][0].affinity},{id:members[1][0].id,affinity:members[1][0].affinity}],standing:s.factionRep[q.r.factionId]??0,stability:s.sovereignAgenda?.stabilityScore??0,corruption:s.politicalCorruption};
 return approvalValid(q,proof)?proof:undefined;
}
function actionQuote(s:Life,c:GameCatalog,id:PublicAction,t=readSovereignTreasury(s.sovereignTreasury,s),q=cfg(s)):TreasuryQuote|undefined{
 if(!t||!q)return;
 const view=settlementView(s,c,q.r.siteId),clinic=view?.institutions.find(i=>i.kind==='clinic');
 const facility=c.planets.find(p=>p.id===q.r.siteId)?.available_services?.includes('medical_bay');
 const effect=facility&&clinic?Math.min(8,100-clinic.score):0;
 const approval=id==='approve-compensation'?councilProof(s,q):undefined;
 const r=actionMath(s,t.balance,s.currentYear,id,effect,q,approval);
 // Restitution is still a real obligation after losing office; no other discretionary control survives.
 const active=!!sovereignAppointment(s,c);
 let reason=!active&&id!=='restitute'?'No current lawful appointment.':lifeDecisionBusy(s)?'Resolve the pending decision first.':yearActions(t.history,s.currentYear).some(x=>x.id===id)?'Already completed this year.':!r?'Insufficient uncommitted public reserve or no outstanding obligation.':'';
 if(active&&id==='approve-compensation'&&!approval)reason='Actual local council and comptroller approval are required; legitimacy and clean accounts matter.';
 if(!reason&&id==='divert'&&!q.imperial&&q.mode==='casual')reason='This polity and difficulty disallow discretionary diversion.';
 if(!reason&&id==='restitute'&&s.credits<-(r?.privateDelta??0))reason='Insufficient personal cash to repay restitution.';
 if(!reason&&id==='clinic-support'&&!facility)reason='No actual clinic facility here.';
 const detail=id==='clinic-support'?'Public service expenditure increases existing local clinic capacity.':id==='pay-arrears'?'Actual public obligations are paid; no personal cash moves.':id==='approve-compensation'?'Council authorization only; any actual amount is paid from available public cash at the next annual settlement.':id==='divert'?'Illegal personal transfer: creates restitution liability, corruption and legitimacy harm.': 'Pay restitution from actual personal cash; public reserve receives exactly that amount.';
 return {owner:s.id,route:t.route,year:s.currentYear,office:t.jobId,id,label:labels[id],reason:reason||detail,eligible:!reason,cost:r?.publicDebit??0,privateDelta:r?.privateDelta??0,approved:r?.approved??0,serviceEffect:r?.serviceEffect??0,publicDelta:r?r.closing.cash-r.opening.cash:0,restitutionDelta:r?r.closing.restitutionDue-r.opening.restitutionDue:0,
 corruptionDelta:id==='divert'?Math.min(100-s.politicalCorruption,{casual:18,standard:22,hard:26,survival:30}[q.mode]):0,
 standingDelta:id==='divert'?-Math.min(100+(s.factionRep[q.r.factionId]??0),{casual:6,standard:8,hard:12,survival:16}[q.mode]):0,
 stabilityDelta:id==='divert'&&s.sovereignAgenda?-Math.min(s.sovereignAgenda.stabilityScore,{casual:6,standard:8,hard:12,survival:16}[q.mode]):0,ap:0,
 signature:JSON.stringify([t.history.length,t.balance,s.credits,s.politicalCorruption,s.factionRep[q.r.factionId],s.sovereignAgenda?.stabilityScore,q.r.councilIds.map(i=>s.relationships.find(x=>x.id===i)),clinic?.score,active])};
}
export function getSovereignTreasuryView(s:Life,c:GameCatalog){
 const t=readSovereignTreasury(s.sovereignTreasury,s),q=cfg(s);if(!t||!q)return;
 return {active:!!sovereignAppointment(s,c),cash:t.balance.cash,arrears:t.balance.serviceArrears+t.balance.salaryArrears,serviceArrears:t.balance.serviceArrears,salaryArrears:t.balance.salaryArrears,restitutionDue:t.balance.restitutionDue,initialCash:t.initialCash,reserveFloor:q.floor,
 annual:quoteSovereignAnnual(s,c),lastAnnual:t.history.filter((r):r is PublicAnnualReceipt=>r.kind==='annual').at(-1),lastAction:t.history.filter((r):r is PublicActionReceipt=>r.kind==='action').at(-1),actions:ids.map(id=>actionQuote(s,c,id,t,q)!)};
}
export function executeSovereignTreasuryAction(s:Life,c:GameCatalog,quote:TreasuryQuote):{state:Life;success:boolean;message:string}{
 const current=actionQuote(s,c,quote.id),t=readSovereignTreasury(s.sovereignTreasury,s),q=cfg(s);
 if(!current||!t||!q||!current.eligible||!quote.eligible||t.history.length>=4096||Object.keys(current).some(k=>current[k as keyof TreasuryQuote]!==quote[k as keyof TreasuryQuote]))return {state:s,success:false,message:current?.eligible?'Terms changed. Review the current quote.':current?.reason??'Invalid public account.'};
 const r=actionMath(s,t.balance,s.currentYear,quote.id,quote.serviceEffect,q,quote.id==='approve-compensation'?councilProof(s,q):undefined)!;
 let next=s;
 if(quote.id==='clinic-support'){const applied=applyPublicClinicGrant(s,c,q.r.siteId,r.serviceEffect);if(!applied)return {state:s,success:false,message:'Clinic circumstances changed.'};next=applied;}
 if(quote.id==='divert'){
   const delta=current.corruptionDelta,loss=-current.standingDelta,loyaltyLoss={casual:6,standard:8,hard:12,survival:16}[q.mode];
   next={...next,politicalCorruption:clamp(next.politicalCorruption+delta,0,100),factionRep:{...next.factionRep,[q.r.factionId]:clamp((next.factionRep[q.r.factionId]??0)-loss,-100,100)},
     sovereignAgenda:next.sovereignAgenda?{...next.sovereignAgenda,stabilityScore:clamp(next.sovereignAgenda.stabilityScore+current.stabilityDelta,0,100)}:next.sovereignAgenda,
     relationships:next.relationships.map(p=>q.r.councilIds.includes(p.id)&&p.alive!==false&&p.autonomousLife?.contactId===p.id?{...p,autonomousLife:{...p.autonomousLife,loyalty:clamp(p.autonomousLife.loyalty-Math.ceil(loyaltyLoss/2),0,100)}}:p)};
 }
 next={...next,credits:next.credits+r.privateDelta,peakCredits:Math.max(next.peakCredits,next.credits+r.privateDelta),sovereignTreasury:{...t,balance:clone(r.closing),history:[...t.history,r]}};
 const message=quote.label+': '+current.reason;
 return {state:{...next,chronicle:prependChronicle(makeChronicle(next,'public-treasury','life',quote.label,message),next.chronicle)},success:true,message};
}
