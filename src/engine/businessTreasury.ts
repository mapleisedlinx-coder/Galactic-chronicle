import type {BusinessEmpireState,EconomicExposure} from './types';
import {sanitizeEconomicExposures} from './annualReceipt';

export interface BusinessTreasuryLine {source:string;label:string;cashDelta:number;arrearsDelta:number;householdDelta:number}
export interface BusinessCashReceipt {
  charterId:string;year:number;openingCash:number;closingCash:number;openingArrears:number;closingArrears:number;
  openingContributed:number;closingContributed:number;openingReturnedCapital:number;closingReturnedCapital:number;referenceId?:string;
  lines:BusinessTreasuryLine[];
}
export interface BusinessOperatingReceipt extends BusinessCashReceipt {
  ownerCompensation:number;ownerDividend:number;operatingDue:number;operatingPaid:number;arrearsPaid:number;retained:number;marketSites?:EconomicExposure[];
}
export interface BusinessTender {
  id:string;charterId:string;ownerId:string;year:number;dueYear:number;planetId:string;eraId:string;industryId:string;agencyName:string;deliverable:string;cost:number;payout:number;procurementReceipt:BusinessCashReceipt;
}
export interface BusinessTreasuryState {
  version:1;charterId:string;cash:number;arrears:number;contributed:number;returnedCapital:number;quarantined?:true;
  lastAnnual?:BusinessOperatingReceipt;lastAction?:BusinessCashReceipt;tender?:BusinessTender;
}
export const MAX_GOV_CONTRACT_PAYOUT=120_000;
const maximum=Number.MAX_SAFE_INTEGER;
const integer=(v:unknown,min=0):v is number=>Number.isSafeInteger(v)&&Number(v)>=min;
const text=(v:unknown,n=250):v is string=>typeof v==='string'&&v.length>0&&v.length<=n;
export const treasuryCharter=(emp:BusinessEmpireState)=>emp.charterId??`legacy-company:${emp.foundedYear}`;
const blank=(charterId:string):BusinessTreasuryState=>({version:1,charterId,cash:0,arrears:0,contributed:0,returnedCapital:0});
const validReceipt=(r:BusinessCashReceipt,owner:string):boolean=>{
  if(!r||r.charterId!==owner||!integer(r.year,-maximum)||!integer(r.openingCash)||!integer(r.closingCash)||!integer(r.openingArrears)||!integer(r.closingArrears)||!integer(r.openingContributed)||!integer(r.closingContributed)||!integer(r.openingReturnedCapital)||!integer(r.closingReturnedCapital)||r.openingReturnedCapital>r.openingContributed||(r.referenceId!==undefined&&!text(r.referenceId,700))||!Array.isArray(r.lines)||r.lines.length>40)return false;
  let cash=r.openingCash,arrears=r.openingArrears,contributed=r.openingContributed,returned=r.openingReturnedCapital;
  for(const l of r.lines){
   if(!l||!text(l.source)||!text(l.label)||!integer(l.cashDelta,-maximum)||!integer(l.arrearsDelta,-maximum)||!integer(l.householdDelta,-maximum))return false;
   cash+=l.cashDelta;arrears+=l.arrearsDelta;
   if(l.source==='contribute'){if(l.cashDelta<=0||l.householdDelta!==-l.cashDelta||l.arrearsDelta!==0)return false;contributed+=l.cashDelta;}
   if(l.source==='return-capital'){if(l.cashDelta>=0||l.householdDelta!==-l.cashDelta||l.arrearsDelta!==0)return false;returned-=l.cashDelta;}
   if(!integer(cash)||!integer(arrears)||!integer(contributed)||!integer(returned)||returned>contributed)return false;
  }
  return cash===r.closingCash&&arrears===r.closingArrears&&contributed===r.closingContributed&&returned===r.closingReturnedCapital;
};
export function sanitizeBusinessTreasury(raw:unknown,charterId:string):BusinessTreasuryState|undefined{
  if(raw===undefined)return undefined;
  if(!raw||typeof raw!=='object')return undefined;
  const b=raw as BusinessTreasuryState;
  if(b.version!==1||b.charterId!==charterId||!integer(b.cash)||!integer(b.arrears)||!integer(b.contributed)||!integer(b.returnedCapital)||b.returnedCapital>b.contributed)return undefined;
  if(b.quarantined!==undefined&&(b.quarantined!==true||b.cash!==0||b.contributed!==0||b.returnedCapital!==0||b.lastAnnual!==undefined||b.lastAction!==undefined||b.tender!==undefined))return undefined;
  if(b.lastAnnual){const r=b.lastAnnual;if(!validReceipt(r,charterId)||![r.ownerCompensation,r.ownerDividend,r.operatingDue,r.operatingPaid,r.arrearsPaid].every(n=>integer(n))||!integer(r.retained,-maximum)||r.operatingPaid>r.operatingDue||r.retained!==r.closingCash-r.openingCash)return undefined;}
  if(b.lastAction&&!validReceipt(b.lastAction,charterId))return undefined;
  const latest=b.lastAction&&(!b.lastAnnual||b.lastAction.year>=b.lastAnnual.year)?b.lastAction:b.lastAnnual;
  if(!b.quarantined&&!latest&&(b.cash!==0||b.arrears!==0||b.contributed!==0||b.returnedCapital!==0||b.tender!==undefined))return undefined;
  if(latest&&(latest.closingCash!==b.cash||latest.closingArrears!==b.arrears||latest.closingContributed!==b.contributed||latest.closingReturnedCapital!==b.returnedCapital))return undefined;
  if(b.tender){const t=b.tender,p=t.procurementReceipt;
   if(!text(t.id,700)||t.charterId!==charterId||!text(t.ownerId)||!integer(t.year,-maximum)||t.dueYear!==t.year+1||!text(t.planetId)||!text(t.eraId)||!text(t.industryId)||!text(t.agencyName)||!text(t.deliverable)||!integer(t.cost,1)||!integer(t.payout,1)||t.payout>MAX_GOV_CONTRACT_PAYOUT||t.cost!==Math.max(1,Math.round(t.payout*.35))||t.cost>=t.payout||t.id!=='tender/'+charterId+'/'+t.ownerId+'/'+t.year)return undefined;
   if(!latest||latest.year<t.year||!validReceipt(p,charterId)||p.referenceId!==t.id||p.year!==t.year||p.lines.length!==1)return undefined;
   const line=p.lines[0];if(line.source!=='tender-procurement'||line.cashDelta!==-t.cost||line.householdDelta!==0||line.arrearsDelta!==0||p.openingArrears!==0)return undefined;
   if(latest.year===t.year&&latest.lines.some(l=>l.source==='tender-procurement')&&latest.referenceId!==t.id)return undefined;
  }
  // Provenance is optional annotation, not proof of money. A malformed imported
  // annotation must not discard a previously reconciled legitimate cash book.
  if(b.lastAnnual?.marketSites!==undefined){
    const {marketSites,...receipt}=b.lastAnnual,clean=sanitizeEconomicExposures(marketSites,receipt.year)?.filter(v=>v.channel==='business');
    return {...b,lastAnnual:{...receipt,...(clean?.length?{marketSites:clean}:{})}};
  }
  return {...b};
}
export function restoreBusinessTreasury(raw:unknown,charterId:string,currentYear?:number):BusinessTreasuryState|undefined{
  if(raw===undefined)return undefined;
  const valid=sanitizeBusinessTreasury(raw,charterId);if(valid&&(!Number.isSafeInteger(currentYear)||[valid.lastAnnual?.year,valid.lastAction?.year,valid.tender?.year].every(year=>year===undefined||year<=currentYear!)))return valid;
  // Invalid new-format money is not a legacy zero balance. Lock the company
  // instead of silently erasing known arrears or issuing fresh funds on import.
  const damaged=raw&&typeof raw==='object'?raw as Partial<BusinessTreasuryState>:undefined;
  return {...blank(charterId),arrears:damaged?.charterId===charterId&&integer(damaged.arrears)?damaged.arrears:0,quarantined:true};
}
export function treasuryOf(emp:BusinessEmpireState):BusinessTreasuryState{
  const charter=treasuryCharter(emp);return restoreBusinessTreasury(emp.treasury,charter)??blank(charter);
}
export const treasuryNet=(emp:BusinessEmpireState)=>{const b=treasuryOf(emp);return b.cash-b.arrears;};
export function companyCashAction(emp:BusinessEmpireState,year:number,source:string,label:string,cashDelta:number,householdDelta=0,arrearsDelta=0,referenceId?:string):BusinessEmpireState{
  const b=treasuryOf(emp),cash=b.cash+cashDelta,arrears=b.arrears+arrearsDelta;
  const contributed=b.contributed+(source==='contribute'?cashDelta:0),returnedCapital=b.returnedCapital+(source==='return-capital'?-cashDelta:0);
  const r:BusinessCashReceipt={charterId:b.charterId,year,openingCash:b.cash,closingCash:cash,openingArrears:b.arrears,closingArrears:arrears,openingContributed:b.contributed,closingContributed:contributed,openingReturnedCapital:b.returnedCapital,closingReturnedCapital:returnedCapital,...(referenceId?{referenceId}:{}),lines:[{source,label,cashDelta,arrearsDelta,householdDelta}]};
  if(b.quarantined||!validReceipt(r,b.charterId))throw new Error('Invalid company cash transfer.');
  return {...emp,treasury:{...b,cash,arrears,contributed,returnedCapital,lastAction:r}};
}
export function quoteCompanyOperations(emp:BusinessEmpireState,year:number,values:{revenue:number;ownerWageRevenue:number;operatingCost:number;managementTarget:number;ownerPayFactor:number;ownerActive:boolean;canDistribute:boolean;dividendRate:number;equityPct:number}):BusinessOperatingReceipt{
  const b=treasuryOf(emp),lines:BusinessTreasuryLine[]=[];let cash=b.cash,arrears=b.arrears;
  if(b.quarantined)return {charterId:b.charterId,year,openingCash:cash,closingCash:cash,openingArrears:arrears,closingArrears:arrears,openingContributed:b.contributed,closingContributed:b.contributed,openingReturnedCapital:b.returnedCapital,closingReturnedCapital:b.returnedCapital,lines,ownerCompensation:0,ownerDividend:0,operatingDue:0,operatingPaid:0,arrearsPaid:0,retained:0};
  const post=(source:string,label:string,cashDelta:number,arrearsDelta=0,householdDelta=0)=>{if(cashDelta||arrearsDelta||householdDelta){lines.push({source,label,cashDelta,arrearsDelta,householdDelta});cash+=cashDelta;arrears+=arrearsDelta;}};
  post('operating-receipts','Realized operating receipts',Math.max(0,values.revenue));
  const due=Math.max(0,values.operatingCost)+Math.max(0,-values.revenue),paid=Math.min(cash,due);
  post('operating-cost','Current suppliers and payroll',-paid,due-paid);
  const arrearsPaid=Math.min(cash,b.arrears);post('prior-arrears','Prior operating arrears paid',-arrearsPaid,-arrearsPaid);
  // Owners are compensated only from actual current surplus, not newly raised capital.
  const capacity=values.ownerActive?Math.min(cash,Math.max(0,values.ownerWageRevenue-due-arrearsPaid)):cash;
  const target=Math.min(capacity,Math.max(0,values.managementTarget));
  const management=values.ownerActive?Math.min(capacity,Math.round(target*values.ownerPayFactor)):target;
  const ownerCompensation=values.ownerActive?management:0;
  post('management-pay',values.ownerActive?'Owner compensation actually paid':'Management payroll actually paid',-management,0,ownerCompensation);
  // External management wages are real obligations; founders defer their own unpaid wages.
  if(!values.ownerActive)post('management-arrears','Unpaid external management payroll',0,Math.max(0,values.managementTarget-management));
  const profit=Math.max(0,values.revenue-due-management-arrearsPaid);
  const distribution=values.canDistribute&&arrears===0?Math.min(cash,Math.round(profit*values.dividendRate)):0;
  const ownerDividend=Math.round(distribution*values.equityPct/100);
  post('owner-dividend','Founder share of declared distribution',-ownerDividend,0,ownerDividend);
  post('shareholder-dividend','Other shareholder distribution',-(distribution-ownerDividend));
  return {charterId:b.charterId,year,openingCash:b.cash,closingCash:cash,openingArrears:b.arrears,closingArrears:arrears,openingContributed:b.contributed,closingContributed:b.contributed,openingReturnedCapital:b.returnedCapital,closingReturnedCapital:b.returnedCapital,lines,ownerCompensation,ownerDividend,operatingDue:due+(values.ownerActive?0:values.managementTarget),operatingPaid:paid+(values.ownerActive?0:management),arrearsPaid,retained:cash-b.cash};
}
export function applyCompanyOperations(emp:BusinessEmpireState,r:BusinessOperatingReceipt):BusinessEmpireState{
  const b=treasuryOf(emp);if(b.quarantined||r.charterId!==b.charterId||r.openingCash!==b.cash||r.openingArrears!==b.arrears||r.openingContributed!==b.contributed||r.closingContributed!==b.contributed||r.openingReturnedCapital!==b.returnedCapital||r.closingReturnedCapital!==b.returnedCapital||(b.lastAnnual!==undefined&&r.year<=b.lastAnnual.year)||!validReceipt(r,b.charterId))return emp;
  return {...emp,lifetimeDividends:emp.lifetimeDividends+r.ownerDividend,treasury:{...b,cash:r.closingCash,arrears:r.closingArrears,lastAnnual:r}};
}
