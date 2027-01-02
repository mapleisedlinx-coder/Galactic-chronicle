/** Pure public-account receipt math and historical validation. No regional,
 * settlement, command, or current-office UI imports: dependent economy/estate
 * readers use this lower layer without recursing through government actions. */
import type { CharacterState as Life,GalacticDecreeRecord } from '../types';
import { getLifeDifficulty, difficultyPolicy, type LifeDifficulty } from '../difficulty';
import { sovereignScenarioRecord, sovereignScenarioDefinition } from './model';
import { agendaPublicCost } from '../sovereign/templates';
import doctrineDefs from '../../data/decree_doctrines.json';
import sovereigntyDefs from '../../data/sovereignty_actions.json';
import overhaul from '../../data/overhaul_catalog.json';
import summits from '../../data/diplomatic_summits.json';
import {makeElectedOfficeJobId} from '../elections/officeId';
import {historicalCouncilApprovalValid} from '../sovereignCouncilModel';

export type PublicBalance={cash:number;serviceArrears:number;salaryArrears:number;restitutionDue:number};
export type PublicAction='clinic-support'|'pay-arrears'|'approve-compensation'|'divert'|'restitute'|'fiscal-reform';
type PublicPolicyFiscal={sourceId:string;year:number;modifier:number};
export type PublicAnnualReceipt={kind:'annual';year:number;opening:PublicBalance;closing:PublicBalance;revenue:number;mandatory:number;serviceDue:number;servicePaid:number;salaryDue:number;salaryPaid:number;discretionary:number;detained:boolean;away?:boolean;cabinet?:PublicPolicyFiscal[];cabinetRevenue?:number;cabinetUpkeep?:number;reformRevenue?:number;reformSavings?:number};
type CouncilMemberProof={id:string;affinity:number;identityKey?:string;appointmentYear?:number;role?:'advisor'|'comptroller'};
export type CouncilApproval={officeKey?:string;councilRevision?:number;members:[CouncilMemberProof,CouncilMemberProof];standing:number;stability:number;corruption:number};
export type PublicActionReceipt={kind:'action';year:number;id:PublicAction;opening:PublicBalance;closing:PublicBalance;publicDebit:number;privateDelta:number;serviceEffect:number;approved:number;approvalProof?:CouncilApproval};
export type PublicExpenseReceipt={kind:'expense';year:number;sourceId:string;opening:PublicBalance;closing:PublicBalance;publicDebit:number;ratifiedDoctrineId?:string;ratifiedRecordId?:string};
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
export const clone=(b:PublicBalance):PublicBalance=>({...b});
export const initial=(cash:number):PublicBalance=>({cash,serviceArrears:0,salaryArrears:0,restitutionDue:0});
const eq=(a:PublicBalance,b:PublicBalance)=>a.cash===b.cash&&a.serviceArrears===b.serviceArrears&&a.salaryArrears===b.salaryArrears&&a.restitutionDue===b.restitutionDue;
const validBalance=(b:PublicBalance|undefined):b is PublicBalance=>!!b&&[b.cash,b.serviceArrears,b.salaryArrears,b.restitutionDue].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=1e9);
export const cfg=(s:Life,t?:SovereignTreasury)=>{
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
export function yearActions(h:PublicReceipt[],year:number){return h.filter((r):r is PublicActionReceipt=>r.kind==='action'&&r.year===year);}
export function annualFrom(s:Life,b:PublicBalance,year:number,h:PublicReceipt[],detained:boolean,q=cfg(s),cabinet?:PublicPolicyFiscal[],away=false):PublicAnnualReceipt|undefined{if(!q)return;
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
export function approvalValid(q:NonNullable<ReturnType<typeof cfg>>,a:CouncilApproval|undefined):a is CouncilApproval{
 return !!a&&Array.isArray(a.members)&&a.members.length===2&&a.members.every((p,i)=>p&&(a.officeKey?!!p.identityKey&&Number.isSafeInteger(p.appointmentYear):p.id===q.r.councilIds[i])&&Number.isFinite(p.affinity)&&p.affinity>=(q.imperial?45:60)&&p.affinity<=100)&&
   Number.isFinite(a.standing)&&a.standing>=(q.imperial?20:25)&&a.standing<=100&&Number.isFinite(a.stability)&&a.stability>=(q.imperial?45:55)&&a.stability<=100&&Number.isFinite(a.corruption)&&a.corruption>=0&&a.corruption<35;
}
function proofEqual(a:CouncilApproval|undefined,b:CouncilApproval|undefined){return a===undefined&&b===undefined||!!a&&!!b&&a.standing===b.standing&&a.stability===b.stability&&a.corruption===b.corruption&&a.officeKey===b.officeKey&&a.councilRevision===b.councilRevision&&a.members.every((p,i)=>JSON.stringify(p)===JSON.stringify(b.members[i]));}
export function equalReceipt(a:PublicReceipt,b:PublicReceipt):boolean {
 if(a.kind!==b.kind||a.year!==b.year||!eq(a.opening,b.opening)||!eq(a.closing,b.closing))return false;
 if(a.kind==='annual'&&b.kind==='annual')return a.revenue===b.revenue&&a.mandatory===b.mandatory&&a.serviceDue===b.serviceDue&&a.servicePaid===b.servicePaid&&a.salaryDue===b.salaryDue&&a.salaryPaid===b.salaryPaid&&a.discretionary===b.discretionary&&a.detained===b.detained&&a.away===b.away&&a.cabinetRevenue===b.cabinetRevenue&&a.cabinetUpkeep===b.cabinetUpkeep&&a.reformRevenue===b.reformRevenue&&a.reformSavings===b.reformSavings&&JSON.stringify(a.cabinet)===JSON.stringify(b.cabinet);
 if(a.kind==='expense'&&b.kind==='expense')return a.sourceId===b.sourceId&&a.publicDebit===b.publicDebit&&a.ratifiedDoctrineId===b.ratifiedDoctrineId&&a.ratifiedRecordId===b.ratifiedRecordId;
 if(a.kind==='action'&&b.kind==='action')return a.id===b.id&&a.publicDebit===b.publicDebit&&a.privateDelta===b.privateDelta&&a.serviceEffect===b.serviceEffect&&a.approved===b.approved&&proofEqual(a.approvalProof,b.approvalProof);
 return false;
}
export const ids:PublicAction[]=['clinic-support','pay-arrears','approve-compensation','divert','restitute','fiscal-reform'];
export function actionMath(s:Life,b:PublicBalance,year:number,id:PublicAction,serviceEffect=0,q=cfg(s),approvalProof?:CouncilApproval):PublicActionReceipt|undefined{if(!q)return;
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
export const mythicTerms:Record<string,[number,number]>={multi_system_concord:[13,9000],galactic_armada_mobilization:[15,18000],oversector_vassal_tribute:[16,15000],superweapon_orbital_deterrence:[17,24000],galactic_force_conclave:[19,22000],transcendent_eternal_pax:[20,30000]};
const diplomacyCosts:Record<string,number>={trade_pact:1800,ceasefire:2500,coalition:5500,declare_war:3500};
const directiveCosts:Record<string,[number,number,number,number]>={planetary_charter:[400,.16,50,3],establish_academy:[850,.22,50,4],sector_mobilization:[1200,.25,50,5],annex_planet:[2000,.35,100,15],black_ops_sabotage:[2400,.38,100,6],theater_offensive:[4500,.55,100,15],purge_high_command:[2500,.30,100,7],commission_superproject:[6000,.65,100,8]};
export function sourceCost(sourceId:string,salary:number,tier:number,earned:boolean):number|undefined{
 if(typeof sourceId!=='string'||sourceId.length>350)return;
 const segments=sourceId.split(':');if(segments.length>4||segments.some(x=>!x))return;
 const [kind,id,target,stage]=segments;
 if(kind==='agenda'&&!target)return agendaPublicCost(sourceId);
 if(kind==='diplomacy'&&target&&!stage)return Object.hasOwn(diplomacyCosts,id)?diplomacyCosts[id]:undefined;
 if(kind==='regime-fortify'&&id==='local'&&!target)return 2500;
 if(kind==='summit'&&target&&!stage)return summits.treaties.find(t=>t.id===id&&tier>=t.minRankTier)?.costCredits;
 if(kind==='mythic'&&!target){const m=Object.hasOwn(mythicTerms,id)?mythicTerms[id]:undefined;return m&&tier>=m[0]?m[1]:undefined;}
 if(kind==='regime-decree'&&!target){const d=overhaul.regimeDecrees.find(d=>d.id===id);if(!d||tier<d.minTier||d.id==='siphon_sector_treasury'||(d.creditsGain??0)>0)return;return d.costCredits;}
 if(kind==='sovereignty'&&!target){const d=sovereigntyDefs.find(d=>d.id===id);if(!d||tier<d.minTier)return;return d.baseCostCredits>0?d.baseCostCredits+Math.max(0,tier-d.minTier)*d.tierCostScale:0;}
 if(kind==='crisis'&&earned&&tier>=15&&target==='stage'&&['1','2','3'].includes(stage))return [4500,7500,12000][Number(stage)-1];
 if(kind==='directive'&&id==='supreme_decree'&&target&&!stage){const d=doctrineDefs.find(x=>x.id===target&&tier>=x.minTier);return d?Math.max(12000,Math.round((d.enactmentCostBase+salary*.45)/500)*500):undefined;}
 if(kind==='directive'&&!target){const terms=Object.hasOwn(directiveCosts,id)?directiveCosts[id]:undefined;return terms&&tier>=terms[3]&&(!(id==='annex_planet'||id==='theater_offensive')||earned)?Math.max(terms[0],Math.round(salary*terms[1]/terms[2])*terms[2]):undefined;}
}
function readFiscal(raw:unknown,t:SovereignTreasury,year:number,h:PublicReceipt[]):PublicPolicyFiscal[]|undefined{
 if(!Array.isArray(raw)||raw.length>12)return;
 const result:PublicPolicyFiscal[]=[];
 for(const x of raw){
  if(!x||typeof x.sourceId!=='string'||!Number.isSafeInteger(x.year)||x.year>=year||result.some(r=>r.sourceId===x.sourceId))return;
  const d=doctrineDefs.find(d=>'directive:supreme_decree:'+d.id===x.sourceId);
  if(!d||!h.some(r=>r.kind==='expense'&&r.sourceId===x.sourceId&&r.year===x.year&&r.ratifiedDoctrineId===d.id&&validRatifiedMarker(r))||x.modifier!==Math.round(d.annualCreditBase+(t.officeSalary??0)*d.salaryScaleFactor))return;
  result.push({sourceId:x.sourceId,year:x.year,modifier:x.modifier});
 }
 return result;
}
// A paid application is not policy enactment: failed ratification retains its
// actual charge but cannot establish an active recurring fiscal receipt.
function validRatifiedMarker(r:PublicExpenseReceipt):boolean{
 return typeof r.ratifiedDoctrineId==='string'&&doctrineDefs.some(d=>d.id===r.ratifiedDoctrineId)&&r.sourceId==='directive:supreme_decree:'+r.ratifiedDoctrineId&&
 typeof r.ratifiedRecordId==='string'&&r.ratifiedRecordId.startsWith('decree_'+r.year+'_')&&/^[1-9][0-9]*$/.test(r.ratifiedRecordId.slice(('decree_'+r.year+'_').length))&&r.ratifiedRecordId.length<80;
}
function confirmedDoctrine(s:Life,t:SovereignTreasury,d:GalacticDecreeRecord):boolean{
 const m=d.publicMandate;
 if(!m||d.kind!=='doctrine'||m.owner!==s.id||m.route!==t.route||m.office!==t.jobId||m.siteId!==t.siteId||m.polity!==t.polity||d.factionId!==t.polity||d.enactedYear!==m.year)return false;
 const def=doctrineDefs.find(q=>'directive:supreme_decree:'+q.id===m.sourceId&&q.id===d.doctrineId&&q.eraIds.some(e=>e==='all'||e===s.eraId)&&q.factionIds.some(f=>f==='all'||f===t.polity));
 return !!def&&t.history.some(r=>r.kind==='expense'&&r.sourceId===m.sourceId&&r.year===m.year&&r.ratifiedDoctrineId===def.id&&r.ratifiedRecordId===d.id&&validRatifiedMarker(r));
}
export function hasSovereignRatifiedDoctrine(s:Life,d:GalacticDecreeRecord,includePrior=false):boolean{
 const t=readSovereignTreasury(s.sovereignTreasury,s);return !!t&&(includePrior?[t,...(t.prior??[])]:[t]).some(a=>confirmedDoctrine(s,a,d));
}
export function currentFiscal(s:Life,t:SovereignTreasury,year:number):PublicPolicyFiscal[]{
 const raw=(s.galacticState?.activeGalacticDecrees??[]).flatMap(d=>{
   if(!confirmedDoctrine(s,t,d))return [];
   const m=d.publicMandate!,def=doctrineDefs.find(q=>'directive:supreme_decree:'+q.id===m.sourceId)!;
   return [{sourceId:m.sourceId,year:m.year,modifier:Math.round(def.annualCreditBase+(t.officeSalary??0)*def.salaryScaleFactor)}];
 });
 return readFiscal(raw,t,year,t.history)??[];
}
export function expenseMath(b:PublicBalance,year:number,sourceId:string,cost:number,q:NonNullable<ReturnType<typeof cfg>>):PublicExpenseReceipt|undefined{
 if(!Number.isSafeInteger(cost)||cost<0||cost>1e7||cost>Math.max(0,b.cash-q.floor-b.serviceArrears-b.salaryArrears))return;
 return {kind:'expense',year,sourceId,opening:clone(b),closing:{...b,cash:b.cash-cost},publicDebit:cost};
}
function expenseKey(sourceId:string){const [kind,id]=sourceId.split(':');return kind==='agenda'?'agenda':kind==='diplomacy'||kind==='crisis'?kind+':'+id:kind==='directive'&&id==='supreme_decree'?'directive:supreme_decree':sourceId;}
export function sameExpenseYear(h:PublicReceipt[],year:number,id:string){return h.some(r=>r.kind==='expense'&&r.year===year&&expenseKey(r.sourceId)===expenseKey(id));}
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
   else if(r.kind==='expense'){if(r.year!==lastAnnual||sameExpenseYear(h,r.year,r.sourceId))return;const cost=sourceCost(r.sourceId,t.officeSalary??0,t.rankTier??sovereignScenarioDefinition(sovereignScenarioRecord(s)?.templateId)?.rankTier??0,t.source==='earned');if(cost===undefined||cost!==r.publicDebit)return;const expense=expenseMath(b,r.year,r.sourceId,cost,q);
    if(r.ratifiedDoctrineId!==undefined||r.ratifiedRecordId!==undefined){if(!expense||!validRatifiedMarker(r))return;expected={...expense,ratifiedDoctrineId:r.ratifiedDoctrineId,ratifiedRecordId:r.ratifiedRecordId};}
    else expected=expense;}
   else if(r.kind==='action'){if(q.earned&&r.id!=='fiscal-reform'||!ids.includes(r.id)||(r.id!=='restitute'&&r.year!==lastAnnual)||(perYear.get(r.year)??[]).some(x=>x.id===r.id)||r.id==='fiscal-reform'&&h.some(x=>x.kind==='action'&&x.id==='fiscal-reform'))return;if(r.id==='approve-compensation'&&(!r.approvalProof||!historicalCouncilApprovalValid(s,r.approvalProof,r.year)))return;expected=actionMath(s,b,r.year,r.id,r.serviceEffect,q,r.approvalProof);}
   if(!expected||!equalReceipt(expected,r))return;
   h.push(expected);if(expected.kind==='action')perYear.set(expected.year,[...(perYear.get(expected.year)??[]),expected]);b=expected.closing;lastYear=r.year;
 }
 if(!eq(b,t.balance)||!q.earned&&q.r.endedYear===undefined&&lastAnnual!==s.currentYear)return;
 if(t.prior!==undefined&&(!Array.isArray(t.prior)||t.prior.length>8||t.prior.some(x=>!x||x.prior!==undefined||!readSovereignTreasury(x,s))))return;
 return {...t,balance:clone(b),history:h};
}
export function hasSovereignPublicExpenseReceipt(s:Life,sourceId:string,year:number,siteId:string):boolean{
 const t=readSovereignTreasury(s.sovereignTreasury,s);if(!t)return false;
 return [t,...(t.prior??[])].some(a=>a.siteId===siteId&&a.history.some(r=>r.kind==='expense'&&r.sourceId===sourceId&&r.year===year));
}

/** Actual unpaid personal diversion liability (not public service debt). */
export function sovereignRestitutionDue(s:Life):number{
 const t=readSovereignTreasury(s.sovereignTreasury,s);return t?[t,...(t.prior??[])].reduce((total,a)=>total+a.balance.restitutionDue,0):0;
}
