import type { CharacterState as Life,GameCatalog,GalacticTimelineState } from '../types';
import { getLifeDifficulty, difficultyPolicy, type LifeDifficulty } from '../difficulty';
import { lifeDecisionBusy } from '../lifeAvailability';
import { makeChronicle,prependChronicle } from '../chronicle/entries';
import { sovereignScenarioRecord,sovereignAppointment } from './model';
import { settlementView,applyPublicClinicGrant } from '../settlements';
import { clampRange as clamp } from '../limits';
import { governingAppointment, isGoverningRuler } from '../governance/historicalAuthority';
import {agendaPublicCost} from '../sovereign/templates';
import doctrineDefs from '../../data/decree_doctrines.json';
import sovereigntyDefs from '../../data/sovereignty_actions.json';
import overhaul from '../../data/overhaul_catalog.json';
import summits from '../../data/diplomatic_summits.json';
import {makeElectedOfficeJobId} from '../elections/office';
import {sovereignScenarioDefinition} from './model';
import {buildAvailableDecreeDoctrines} from '../doctrineChamber';
import {ensureGalacticTimelineState} from '../governance/timeline';
import { sovereignCouncilApproval, initializeSovereignCouncil } from '../sovereignCouncil';
import { historicalCouncilApprovalValid } from '../sovereignCouncilModel';



export type PublicBalance={cash:number;serviceArrears:number;salaryArrears:number;restitutionDue:number};
export type PublicAction='clinic-support'|'pay-arrears'|'approve-compensation'|'divert'|'restitute'|'fiscal-reform';
type PublicPolicyFiscal={sourceId:string;year:number;modifier:number};
export type PublicAnnualReceipt={kind:'annual';year:number;opening:PublicBalance;closing:PublicBalance;revenue:number;mandatory:number;serviceDue:number;servicePaid:number;salaryDue:number;salaryPaid:number;discretionary:number;detained:boolean;away?:boolean;cabinet?:PublicPolicyFiscal[];cabinetRevenue?:number;cabinetUpkeep?:number;reformRevenue?:number;reformSavings?:number};
type CouncilMemberProof={id:string;affinity:number;identityKey?:string;appointmentYear?:number;role?:'advisor'|'comptroller'};
type CouncilApproval={officeKey?:string;councilRevision?:number;members:[CouncilMemberProof,CouncilMemberProof];standing:number;stability:number;corruption:number};
export type PublicActionReceipt={kind:'action';year:number;id:PublicAction;opening:PublicBalance;closing:PublicBalance;publicDebit:number;privateDelta:number;serviceEffect:number;approved:number;approvalProof?:CouncilApproval};
export type PublicExpenseReceipt={kind:'expense';year:number;sourceId:string;opening:PublicBalance;closing:PublicBalance;publicDebit:number};
export type PublicReceipt=PublicAnnualReceipt|PublicActionReceipt|PublicExpenseReceipt;
export type PublicExpenseQuote={owner:string;route:string;year:number;office:string;polity:string;siteId:string;sourceId:string;cost:number;eligible:boolean;reason:string;signature:string};

export type SovereignTreasury={version:1;owner:string;route:string;jobId:string;polity:string;siteId:string;startedYear:number;difficulty:LifeDifficulty;initialCash:number;balance:PublicBalance;history:PublicReceipt[];source?:'earned';appointmentYear?:number;rankTier?:number;officeSalary?:number;eraId?:string;closedYear?:number;prior?:SovereignTreasury[]};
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
const cfg=(s:Life,t?:SovereignTreasury)=>{
 if(t?.source==='earned'){
   const elected=t.rankTier===12&&!!t.eraId&&t.jobId===makeElectedOfficeJobId('supreme',t.polity,t.eraId)&&s.electionState?.history?.some(h=>h.won&&h.tierId==='supreme'&&h.owner===s.id&&h.route===t.route&&h.eraId===t.eraId&&h.planetId===t.siteId&&h.controllerId===t.polity&&h.factionId===t.polity&&h.year===t.appointmentYear);
   const row=s.careerHistory.filter(x=>x.jobId===t.jobId&&x.factionId===t.polity&&x.startYear===t.appointmentYear&&x.rankTier===t.rankTier&&x.source!=='sovereign-scenario');
   if(row.length!==1||!Number.isSafeInteger(t.appointmentYear)||!Number.isSafeInteger(t.rankTier)||!Number.isSafeInteger(t.officeSalary)||t.officeSalary!<0||t.officeSalary!>1e7||t.rankTier!<12||t.rankTier!>20||t.rankTier!<15&&t.jobId!=='nr_pol_supreme_chancellor'&&!elected||t.startedYear<t.appointmentYear!||t.startedYear>s.currentYear)return;
   const mode=t.difficulty,scale=scales[mode];if(!scale)return;
   const revenue=Math.round((t.rankTier!>=18?110000:75000)*scale[1]/100)*100,mandatory=Math.round((t.rankTier!>=18?80000:55000)*scale[2]/100)*100;
   const r={jobId:t.jobId,factionId:t.polity,siteId:t.siteId,startedYear:t.startedYear,endedYear:t.closedYear??row[0].endYear??undefined,councilIds:[] as string[]};
   return {r,mode,cash:0,revenue,mandatory,imperial:false,salary:0,bonus:0,floor:Math.round(mandatory*reserveFraction[mode]),earned:true,officeSalary:t.officeSalary!};
 }
 const r=sovereignScenarioRecord(s);if(!r)return;
 const mode=getLifeDifficulty(s),v=envelopes[r.templateId]?.[r.situation],scale=scales[mode];if(!v)return;
 const [cash,revenue,mandatory]=v.map((n,i)=>Math.round(n*scale[i]/100)*100);
 const imperial=r.templateId==='sovereign_emperor';
 return {r,mode,cash,revenue,mandatory,imperial,salary:Math.round((imperial?8000:6000)*difficultyPolicy(s).wage),bonus:imperial?2000:1000,floor:Math.round(mandatory*reserveFraction[mode]),earned:false,officeSalary:0};
};
function yearActions(h:PublicReceipt[],year:number){return h.filter((r):r is PublicActionReceipt=>r.kind==='action'&&r.year===year);}
function annualFrom(s:Life,b:PublicBalance,year:number,h:PublicReceipt[],detained:boolean,q=cfg(s),cabinet?:PublicPolicyFiscal[],away=false):PublicAnnualReceipt|undefined{if(!q)return;
 const unavailable=detained||away;
 const discretionary=unavailable?0:yearActions(h,year-1).find(r=>r.id==='approve-compensation')?.approved??0;
 const reformed=h.some(r=>r.kind==='action'&&r.id==='fiscal-reform'&&r.year<year);
 const reformRevenue=reformed?Math.round(q.revenue*.15):0,reformSavings=reformed?Math.round((q.mandatory-q.salary)*.4):0;
 const cabinetRevenue=cabinet?.reduce((sum,x)=>sum+Math.max(0,x.modifier),0)??0,cabinetUpkeep=cabinet?.reduce((sum,x)=>sum+Math.max(0,-x.modifier),0)??0;
 const serviceDue=q.mandatory+cabinetUpkeep-reformSavings-q.salary+b.serviceArrears;
 const available=b.cash+q.revenue+cabinetRevenue+reformRevenue,servicePaid=Math.min(available,serviceDue);
 const salaryDue=unavailable?0:q.salary+b.salaryArrears+discretionary;
 const salaryPaid=Math.min(available-servicePaid,salaryDue);
 return {kind:'annual',year,opening:clone(b),closing:{cash:available-servicePaid-salaryPaid,serviceArrears:serviceDue-servicePaid,salaryArrears:unavailable?b.salaryArrears:salaryDue-salaryPaid,restitutionDue:b.restitutionDue},
 revenue:q.revenue+cabinetRevenue+reformRevenue,mandatory:q.mandatory+cabinetUpkeep-reformSavings,serviceDue,servicePaid,salaryDue,salaryPaid,discretionary,detained,...(away?{away:true}:{}),...(cabinet!==undefined?{cabinet,cabinetRevenue,cabinetUpkeep}:{}),...(reformed?{reformRevenue,reformSavings}:{})};
}
function approvalValid(q:NonNullable<ReturnType<typeof cfg>>,a:CouncilApproval|undefined):a is CouncilApproval{
 return !!a&&Array.isArray(a.members)&&a.members.length===2&&a.members.every((p,i)=>p&&(a.officeKey?!!p.identityKey&&Number.isSafeInteger(p.appointmentYear):p.id===q.r.councilIds[i])&&Number.isFinite(p.affinity)&&p.affinity>=(q.imperial?45:60)&&p.affinity<=100)&&
   Number.isFinite(a.standing)&&a.standing>=(q.imperial?20:25)&&a.standing<=100&&Number.isFinite(a.stability)&&a.stability>=(q.imperial?45:55)&&a.stability<=100&&Number.isFinite(a.corruption)&&a.corruption>=0&&a.corruption<35;
}
function proofEqual(a:CouncilApproval|undefined,b:CouncilApproval|undefined){return a===undefined&&b===undefined||!!a&&!!b&&a.standing===b.standing&&a.stability===b.stability&&a.corruption===b.corruption&&a.officeKey===b.officeKey&&a.councilRevision===b.councilRevision&&a.members.every((p,i)=>JSON.stringify(p)===JSON.stringify(b.members[i]));}
function equalReceipt(a:PublicReceipt,b:PublicReceipt):boolean {
 if(a.kind!==b.kind||a.year!==b.year||!eq(a.opening,b.opening)||!eq(a.closing,b.closing))return false;
 if(a.kind==='annual'&&b.kind==='annual')return a.revenue===b.revenue&&a.mandatory===b.mandatory&&a.serviceDue===b.serviceDue&&a.servicePaid===b.servicePaid&&a.salaryDue===b.salaryDue&&a.salaryPaid===b.salaryPaid&&a.discretionary===b.discretionary&&a.detained===b.detained&&a.away===b.away&&a.cabinetRevenue===b.cabinetRevenue&&a.cabinetUpkeep===b.cabinetUpkeep&&a.reformRevenue===b.reformRevenue&&a.reformSavings===b.reformSavings&&JSON.stringify(a.cabinet)===JSON.stringify(b.cabinet);
 if(a.kind==='expense'&&b.kind==='expense')return a.sourceId===b.sourceId&&a.publicDebit===b.publicDebit;
 if(a.kind==='action'&&b.kind==='action')return a.id===b.id&&a.publicDebit===b.publicDebit&&a.privateDelta===b.privateDelta&&a.serviceEffect===b.serviceEffect&&a.approved===b.approved&&proofEqual(a.approvalProof,b.approvalProof);
 return false;
}
const ids:PublicAction[]=['clinic-support','pay-arrears','approve-compensation','divert','restitute','fiscal-reform'];
function actionMath(s:Life,b:PublicBalance,year:number,id:PublicAction,serviceEffect=0,q=cfg(s),approvalProof?:CouncilApproval):PublicActionReceipt|undefined{if(!q)return;
 let d=0,p=0,approved=0,closing=clone(b);
 const free=Math.max(0,b.cash-q.floor-b.serviceArrears-b.salaryArrears);
 if(id==='clinic-support'){if(!Number.isSafeInteger(serviceEffect)||serviceEffect<=0||serviceEffect>8||free<5000)return;d=5000;closing.cash-=d;}
 else if(id==='pay-arrears'){d=Math.min(b.cash,b.serviceArrears);if(d<=0)return;closing.cash-=d;closing.serviceArrears-=d;}
 else if(id==='approve-compensation'){if(free<q.bonus||!approvalValid(q,approvalProof))return;approved=q.bonus;}
 else if(id==='divert'){d=Math.min(q.bonus,Math.floor(q.revenue*.05),Math.floor(free*.1));if(d<=0)return;p=d;closing.cash-=d;closing.restitutionDue+=d;}
 else if(id==='fiscal-reform'){if(q.revenue>=q.mandatory&&b.serviceArrears+b.salaryArrears<=0)return;}
 else if(id==='restitute'){d=0;p=-Math.min(q.bonus,b.restitutionDue);if(!p)return;closing.cash-=p;closing.restitutionDue+=p;}
 else return;
 return {kind:'action',year,id,opening:clone(b),closing,publicDebit:d,privateDelta:p,serviceEffect:id==='clinic-support'?serviceEffect:0,approved,...(id==='approve-compensation'&&approvalProof?{approvalProof}: {})};
}
// Public amounts are canonical terms, not an arbitrary cost supplied by the caller.
const mythicCosts:Record<string,number>={multi_system_concord:9000,dynastic_heir_investiture:12000,galactic_armada_mobilization:18000,oversector_vassal_tribute:15000,superweapon_orbital_deterrence:24000,galactic_force_conclave:22000,transcendent_eternal_pax:30000};
const diplomacyCosts:Record<string,number>={trade_pact:1800,ceasefire:2500,coalition:5500,declare_war:3500};
const directiveCosts:Record<string,[number,number,number]>={planetary_charter:[400,.16,50],establish_academy:[850,.22,50],sector_mobilization:[1200,.25,50],annex_planet:[2000,.35,100],black_ops_sabotage:[2400,.38,100],theater_offensive:[4500,.55,100],purge_high_command:[2500,.30,100],commission_superproject:[6000,.65,100]};
function sourceCost(sourceId:string,salary:number,tier:number):number|undefined{
 if(typeof sourceId!=='string'||sourceId.length>350)return;
 const [kind,id,target,stage]=sourceId.split(':');
 if(kind==='agenda'&&!target)return agendaPublicCost(sourceId);
 if(kind==='diplomacy'&&target&&!stage)return diplomacyCosts[id];
 if(kind==='regime-fortify'&&id==='local'&&!target)return 2500;
 if(kind==='summit'&&target&&!stage)return summits.treaties.find(t=>t.id===id)?.costCredits;
 if(kind==='mythic'&&!target)return mythicCosts[id];
 if(kind==='regime-decree'&&!target){const d=overhaul.regimeDecrees.find(d=>d.id===id);if(!d||tier<d.minTier||d.id==='siphon_sector_treasury'||(d.creditsGain??0)>0)return;return d.costCredits;}
 if(kind==='sovereignty'&&!target){const d=sovereigntyDefs.find(d=>d.id===id);if(!d||tier<d.minTier)return;return d.baseCostCredits>0?d.baseCostCredits+Math.max(0,tier-d.minTier)*d.tierCostScale:0;}
 if(kind==='crisis'&&target==='stage'&&['1','2','3'].includes(stage))return [4500,7500,12000][Number(stage)-1];
 if(kind==='directive'&&id==='supreme_decree'&&target&&!stage){const d=doctrineDefs.find(x=>x.id===target);return d?Math.max(12000,Math.round((d.enactmentCostBase+salary*.45)/500)*500):undefined;}
 if(kind==='directive'&&!target){const terms=directiveCosts[id];return terms?Math.max(terms[0],Math.round(salary*terms[1]/terms[2])*terms[2]):undefined;}
}
function readFiscal(raw:unknown,t:SovereignTreasury,year:number,h:PublicReceipt[]):PublicPolicyFiscal[]|undefined{
 if(!Array.isArray(raw)||raw.length>12)return;
 const result:PublicPolicyFiscal[]=[];
 for(const x of raw){
  if(!x||typeof x.sourceId!=='string'||!Number.isSafeInteger(x.year)||x.year>=year||result.some(r=>r.sourceId===x.sourceId))return;
  const d=doctrineDefs.find(d=>'directive:supreme_decree:'+d.id===x.sourceId);
  if(!d||!h.some(r=>r.kind==='expense'&&r.sourceId===x.sourceId&&r.year===x.year)||x.modifier!==Math.round(d.annualCreditBase+(t.officeSalary??0)*d.salaryScaleFactor))return;
  result.push({sourceId:x.sourceId,year:x.year,modifier:x.modifier});
 }
 return result;
}
function currentFiscal(s:Life,t:SovereignTreasury,year:number):PublicPolicyFiscal[]{
 const raw=(s.galacticState?.activeGalacticDecrees??[]).flatMap(d=>{
   const m=(d as typeof d&{publicMandate?:{owner:string;route:string;office:string;siteId:string;polity:string;sourceId:string;year:number}}).publicMandate;
   if(!m||m.owner!==s.id||m.route!==t.route||m.office!==t.jobId||m.siteId!==t.siteId||m.polity!==t.polity)return [];
   const def=doctrineDefs.find(q=>'directive:supreme_decree:'+q.id===m.sourceId&&q.id===d.doctrineId&&q.eraIds.some(e=>e==='all'||e===s.eraId)&&q.factionIds.some(f=>f==='all'||f===t.polity));
   if(!def||!t.history.some(r=>r.kind==='expense'&&r.sourceId===m.sourceId&&r.year===m.year))return [];
   return [{sourceId:m.sourceId,year:m.year,modifier:Math.round(def.annualCreditBase+(t.officeSalary??0)*def.salaryScaleFactor)}];
 });
 return readFiscal(raw,t,year,t.history)??[];
}
function expenseMath(b:PublicBalance,year:number,sourceId:string,cost:number,q:NonNullable<ReturnType<typeof cfg>>):PublicExpenseReceipt|undefined{
 if(!Number.isSafeInteger(cost)||cost<0||cost>1e7||cost>Math.max(0,b.cash-q.floor-b.serviceArrears-b.salaryArrears))return;
 return {kind:'expense',year,sourceId,opening:clone(b),closing:{...b,cash:b.cash-cost},publicDebit:cost};
}
function expenseKey(sourceId:string){const [kind,id]=sourceId.split(':');return kind==='agenda'?'agenda':kind==='diplomacy'||kind==='crisis'?kind+':'+id:kind==='directive'&&id==='supreme_decree'?'directive:supreme_decree':sourceId;}
function sameExpenseYear(h:PublicReceipt[],year:number,id:string){return h.some(r=>r.kind==='expense'&&r.year===year&&expenseKey(r.sourceId)===expenseKey(id));}
/** Complete bounded event history, no cash or approval inferred from missing receipts.
 * Historical source years and action uniqueness remain intact when a branch forks. */
export function readSovereignTreasury(raw:unknown,s:Life):SovereignTreasury|undefined{
 if(!raw||typeof raw!=='object')return;
 const t=raw as SovereignTreasury; const q=cfg(s,t);if(!q)return;
 if(t.version!==1||(t.source!==undefined&&t.source!=='earned')||!Number.isSafeInteger(t.startedYear)||t.startedYear>s.currentYear||t.closedYear!==undefined&&(!Number.isSafeInteger(t.closedYear)||t.closedYear<t.startedYear||t.closedYear>s.currentYear)||t.owner!==s.id||t.route!==(s.timeline?.id??s.id)||t.jobId!==q.r.jobId||t.polity!==q.r.factionId||t.siteId!==q.r.siteId||t.startedYear!==q.r.startedYear||t.difficulty!==q.mode||t.initialCash!==q.cash||!validBalance(t.balance)||!Array.isArray(t.history)||t.history.length>4096)return;
 let b=initial(q.cash),lastAnnual=t.startedYear,lastYear=t.startedYear;
 const h:PublicReceipt[]=[];const perYear=new Map<number,PublicActionReceipt[]>();
 for(const r of t.history){
   if(!r||!Number.isSafeInteger(r.year)||r.year<lastYear||r.year>s.currentYear||(q.r.endedYear!==undefined&&r.year>q.r.endedYear&&(r.kind!=='action'||r.id!=='restitute'))||!validBalance(r.opening)||!validBalance(r.closing)||!eq(r.opening,b))return;
   let expected:PublicReceipt|undefined;
   if(r.kind==='annual'){if(r.year!==lastAnnual+1||typeof r.detained!=='boolean'||r.away!==undefined&&r.away!==true)return;const fiscal=r.cabinet===undefined?undefined:readFiscal(r.cabinet,t,r.year,h);if(r.cabinet!==undefined&&!fiscal)return;expected=annualFrom(s,b,r.year,h,r.detained,q,fiscal,r.away===true);lastAnnual=r.year;}
   else if(r.kind==='expense'){if(r.year!==lastAnnual||sameExpenseYear(h,r.year,r.sourceId))return;const cost=sourceCost(r.sourceId,t.officeSalary??0,t.rankTier??sovereignScenarioDefinition(sovereignScenarioRecord(s)?.templateId)?.rankTier??0);if(cost===undefined||cost!==r.publicDebit)return;expected=expenseMath(b,r.year,r.sourceId,cost,q);}
   else if(r.kind==='action'){if(q.earned&&r.id!=='fiscal-reform'||!ids.includes(r.id)||(r.id!=='restitute'&&r.year!==lastAnnual)||(perYear.get(r.year)??[]).some(x=>x.id===r.id)||r.id==='fiscal-reform'&&h.some(x=>x.kind==='action'&&x.id==='fiscal-reform'))return;if(r.id==='approve-compensation'&&(!r.approvalProof||!historicalCouncilApprovalValid(s,r.approvalProof,r.year)))return;expected=actionMath(s,b,r.year,r.id,r.serviceEffect,q,r.approvalProof);}
   if(!expected||!equalReceipt(expected,r))return;
   h.push(expected);if(expected.kind==='action')perYear.set(expected.year,[...(perYear.get(expected.year)??[]),expected]);b=expected.closing;lastYear=r.year;
 }
 if(!eq(b,t.balance)||!q.earned&&q.r.endedYear===undefined&&lastAnnual!==s.currentYear)return;
 if(t.prior!==undefined&&(!Array.isArray(t.prior)||t.prior.length>8||t.prior.some(x=>!x||x.prior!==undefined||!readSovereignTreasury(x,s))))return;
 return {...t,balance:clone(b),history:h};
}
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
 signature:JSON.stringify([t.history.length,t.balance,s.credits,s.politicalCorruption,s.factionRep[q.r.factionId],s.sovereignAgenda?.stabilityScore,q.r.councilIds.map(i=>s.relationships.find(x=>x.id===i)),approval,clinic?.score,active])};
}
export function getSovereignTreasuryView(s:Life,c:GameCatalog){
 const t=liveAccount(s,c)??readSovereignTreasury(s.sovereignTreasury,s),q=cfg(s,t);if(!t||!q)return;
 return {active:!!liveAccount(s,c),cash:t.balance.cash,arrears:t.balance.serviceArrears+t.balance.salaryArrears,serviceArrears:t.balance.serviceArrears,salaryArrears:t.balance.salaryArrears,restitutionDue:t.balance.restitutionDue,initialCash:t.initialCash,reserveFloor:q.floor,spendable:Math.max(0,t.balance.cash-q.floor-t.balance.serviceArrears-t.balance.salaryArrears),
 annual:quoteSovereignAnnual(s,c),lastAnnual:t.history.filter((r):r is PublicAnnualReceipt=>r.kind==='annual').at(-1),lastExpense:t.history.filter((r):r is PublicExpenseReceipt=>r.kind==='expense').at(-1),lastAction:t.history.filter((r):r is PublicActionReceipt=>r.kind==='action').at(-1),actions:q.earned?[actionQuote(s,c,'fiscal-reform',t,q)!]:ids.map(id=>actionQuote(s,c,id,t,q)!)};
}
export function executeSovereignTreasuryAction(s:Life,c:GameCatalog,quote:TreasuryQuote):{state:Life;success:boolean;message:string}{
 const t=liveAccount(s,c)??readSovereignTreasury(s.sovereignTreasury,s),q=cfg(s,t),current=actionQuote(s,c,quote.id,t,q);
 if(!current||!t||!q||!current.eligible||!quote.eligible||t.history.length>=4096||Object.keys(current).some(k=>current[k as keyof TreasuryQuote]!==quote[k as keyof TreasuryQuote]))return {state:s,success:false,message:current?.eligible?'Terms changed. Review the current quote.':current?.reason??'Invalid public account.'};
 const r=actionMath(s,t.balance,s.currentYear,quote.id,quote.serviceEffect,q,quote.id==='approve-compensation'?councilProof(s,c,q):undefined)!;
 let next=quote.id==='approve-compensation'?initializeSovereignCouncil(s,c):s;
 if(quote.id==='clinic-support'){const applied=applyPublicClinicGrant(s,c,q.r.siteId,r.serviceEffect);if(!applied)return {state:s,success:false,message:'Clinic circumstances changed.'};next=applied;}
 if(quote.id==='fiscal-reform'){
 const standing=clamp((next.factionRep[q.r.factionId]??0)+current.standingDelta,-100,100);
 next={...next,factionRep:{...next.factionRep,[q.r.factionId]:standing},
 sovereignAgenda:next.sovereignAgenda?{...next.sovereignAgenda,stabilityScore:clamp(next.sovereignAgenda.stabilityScore+current.stabilityDelta,0,100)}:next.sovereignAgenda,
 galacticState:next.galacticState?{...next.galacticState,galacticStability:clamp(next.galacticState.galacticStability+current.stabilityDelta,0,100)}:next.galacticState};
 }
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

export function quoteSovereignPublicExpense(s:Life,c:GameCatalog,sourceId:string):PublicExpenseQuote|undefined {
 const t=liveAccount(s,c);if(!t)return;
 const q=cfg(s,t);if(!q)return;
 const appointment=governingAppointment(s,c);if(!appointment)return;
 const cost=sourceCost(sourceId,appointment.job.salary,appointment.tier);if(cost===undefined)return;
 const [kind,id,target]=sourceId.split(':');
 if(kind==='directive'&&id==='supreme_decree'&&!buildAvailableDecreeDoctrines(s,c,ensureGalacticTimelineState(s,c),appointment.tier,appointment.job.salary).some(d=>d.id===target&&d.unlocked&&d.enactmentCostCredits===cost))return;
 if((kind==='diplomacy'||kind==='summit')&&(!c.factions.some(f=>f.id===target)||target===t.polity||!c.eras.find(e=>e.id===s.eraId)?.activeFactions.includes(target)))return;
 if(kind==='crisis'&&s.galacticState?.activeAlternateEra?.id!==id)return;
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

export function hasSovereignPublicExpenseReceipt(s:Life,sourceId:string,year:number,siteId:string):boolean{
 const t=readSovereignTreasury(s.sovereignTreasury,s);if(!t)return false;
 return [t,...(t.prior??[])].some(a=>a.siteId===siteId&&a.history.some(r=>r.kind==='expense'&&r.sourceId===sourceId&&r.year===year));
}

/** Actual unpaid personal diversion liability (not public service debt). */
export function sovereignRestitutionDue(s:Life):number{
 const t=readSovereignTreasury(s.sovereignTreasury,s);return t?[t,...(t.prior??[])].reduce((total,a)=>total+a.balance.restitutionDue,0):0;
}

/** A same-life fork rebinds only previously funded policy records, never a
 * fabricated imported mandate. The historical source receipt remains intact. */
export function forkSovereignPublicMandates(before:Life,after:Life):GalacticTimelineState|undefined{
 const g=after.galacticState,t=readSovereignTreasury(before.sovereignTreasury,before);
 if(!g||!t||before.id!==after.id||before.currentYear!==after.currentYear)return g;
 type Mandate={owner:string;route:string;office:string;siteId:string;polity:string;sourceId:string;year:number};
 return {...g,activeGalacticDecrees:g.activeGalacticDecrees.map(d=>{
  const m=(d as typeof d&{publicMandate?:Mandate}).publicMandate;
  if(!m||m.owner!==before.id||m.route!==t.route||![t,...(t.prior??[])].some(a=>a.jobId===m.office&&a.siteId===m.siteId&&a.polity===m.polity&&a.history.some(r=>r.kind==='expense'&&r.sourceId===m.sourceId&&r.year===m.year)))return d;
  return {...d,publicMandate:{...m,route:after.timeline?.id??after.id}};
 })};
}
