import type { AnnualHouseholdReceipt, AnnualReceiptLine, CharacterState } from './types';

export const creditPrecision = (value: number) => Math.round(value * 100) / 100;
export function addAnnualLine(lines: AnnualReceiptLine[], year: number, sourceId: string, reason: string, amount: number) {
  const value = creditPrecision(amount);
  if (Number.isFinite(value) && value !== 0) lines.push({sourceId, reason, amount:value, owner:'household', year});
}
export function receiptTotal(lines: AnnualReceiptLine[]) {
  return creditPrecision(lines.reduce((sum,line)=>sum+line.amount,0));
}
export function buildAnnualReceipt(state: Pick<CharacterState,'id'|'credits'>, year:number, lines: AnnualReceiptLine[], forecast?: AnnualHouseholdReceipt): AnnualHouseholdReceipt {
  const openingCredits = creditPrecision(state.credits);
  const bySource = (items: AnnualReceiptLine[]) => {
    const amounts = new Map<string,number>();
    for(const line of items) amounts.set(line.sourceId,creditPrecision((amounts.get(line.sourceId)??0)+line.amount));
    return amounts;
  };
  const actual = bySource(lines), quoted = bySource(forecast?.lines??[]);
  const revised = !!forecast && [...new Set([...actual.keys(),...quoted.keys()])].some(source=>(actual.get(source)??0)!==(quoted.get(source)??0));
  return {year,ownerId:state.id,openingCredits,closingCredits:creditPrecision(openingCredits+receiptTotal(lines)),lines:[...lines],revised};
}
export function sanitizeAnnualReceipt(raw: AnnualHouseholdReceipt|undefined, ownerId:string, year:number, net: number): AnnualHouseholdReceipt|undefined {
  if(!raw||raw.ownerId!==ownerId||raw.year!==year||!Number.isFinite(raw.openingCredits)||!Number.isFinite(raw.closingCredits)||
    !Array.isArray(raw.lines)||raw.lines.length>256||typeof raw.revised!=='boolean')return;
  if(raw.lines.some(line=>!line||line.owner!=='household'||line.year!==year||typeof line.sourceId!=='string'||line.sourceId.length>256||
    typeof line.reason!=='string'||line.reason.length>256||!Number.isFinite(line.amount)))return;
  if(creditPrecision(raw.closingCredits-raw.openingCredits)!==receiptTotal(raw.lines)||receiptTotal(raw.lines)!==creditPrecision(net))return;
  return {...raw,lines:raw.lines.map(line=>({...line}))};
}
