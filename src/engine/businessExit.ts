import { treasuryNet, treasuryOf } from './businessTreasury';
import { computeBusinessEmpireSnapshot, getBusinessTierFromJobId } from './businessEmpire';
import { VENUE_EMPIRE_CATALOG, getCompanyVenues } from './venuePortfolio';
import { getJobById } from './catalogIndex';
import { isJobAgeEligible } from './ageAndRoleGates';
import { prependChronicle } from './chronicle/entries';
import { makeLogId } from './enginePrimitives';
import type { CharacterState, GameCatalog } from './types';

export type BusinessExitReason = 'career change' | 'resignation' | 'retirement' | 'forced exit';
export interface BusinessExitQuote {
  companyName: string;
  yearsOperating: number;
  staff: number;
  branches: number;
  venues: number;
  recurringProfit: number;
  goingConcernValue: number;
  liquidationValue: number;
  marketValue: number;
  founderEquityPct: number;
  grossProceeds: number;
  transactionCosts: number;
  netProceeds: number;
  reason: BusinessExitReason;
}

/** A job ladder promotion is still the same company. Death is handled by the estate,
 * not an involuntary lifetime sale. An inherited passive holding is not a job. */
export function quoteBusinessExit(state: CharacterState, catalog: GameCatalog,
  reason: BusinessExitReason = 'career change', includeReceipts = true): BusinessExitQuote | null {
  const emp = state.businessEmpire;
  const job=getJobById(catalog,state.currentJobId);
  if (!emp || treasuryOf(emp).quarantined || !state.alive || state.age < 16 || !job || !isJobAgeEligible(state.age,job) || !getBusinessTierFromJobId(job.id)) return null;
  const venues = getCompanyVenues(state, catalog);
  const snap = computeBusinessEmpireSnapshot(state, catalog);
  const yearsOperating = Math.max(0, state.currentYear - emp.foundedYear);
  const recurringProfit = Math.max(0, snap.annualNetProfit - snap.annualVenueEventReceipts);
  // Buyers price repeatable earnings, not an exceptional gala. Newly chartered
  // companies have no demonstrated goodwill. A short trading record receives
  // a discount and the offer cannot jump merely because a new title was earned.
  const normalizedValue = snap.annualNetProfit > 0
    ? Math.round(snap.valuation * recurringProfit / snap.annualNetProfit) : 0;
  const historical = (emp.history ?? []).filter(h => h.year < state.currentYear).slice(-3);
  const trailingCap = historical.length
    ? Math.round(historical.reduce((sum,h)=>sum+h.valuation,0) / historical.length * 1.25)
    : normalizedValue;
  const maturity = yearsOperating === 0 ? 0 : yearsOperating === 1 ? .45 : yearsOperating === 2 ? .70 : yearsOperating === 3 ? .85 : 1;
  const goingConcernValue = Math.round(Math.min(normalizedValue,trailingCap) * maturity);
  // A buyer may instead buy the transferable premises/fixtures. We use
  // conservative secondhand values, not a refund of hiring, marketing or payroll.
  const liquidationValue = venues.reduce((sum,v) => sum+Math.round(
    (VENUE_EMPIRE_CATALOG.find(d=>d.id===v.typeId)?.purchaseCost ?? 0)*.5
  ),0);
  // These are alternative methods, NOT additive. Current earned net receipts
  // are separate working capital, unless already settled in an annual dividend.
  const receipts = includeReceipts ? snap.annualVenueEventReceipts : 0;
  const marketValue = Math.max(0,Math.round(Math.max(goingConcernValue,liquidationValue) *
    (reason === 'forced exit' ? .75 : .9)) + receipts + treasuryNet(emp));
  const founderEquityPct = Math.max(0,Math.min(100,emp.founderEquityPct ?? 100));
  const grossProceeds = Math.round(marketValue * founderEquityPct / 100);
  // Fictional brokerage, title registration and closing costs; not a real tax rule.
  const transactionCosts = Math.min(grossProceeds,Math.round(grossProceeds*.05));
  return {companyName:emp.companyName,yearsOperating,staff:snap.staffCount,branches:snap.branchCount,venues:venues.length,
    recurringProfit,goingConcernValue,liquidationValue,marketValue,founderEquityPct,grossProceeds,transactionCosts,
    netProceeds:grossProceeds-transactionCosts,reason};
}

export function businessExitMessage(quote: BusinessExitQuote): string {
  return `${quote.companyName} transferred to new ownership for ${quote.netProceeds.toLocaleString()} cr net.`;
}

/** Atomic settlement, only when the founder actually leaves the business ladder.
 * Before-state determines equity and value; after-state preserves the new job,
 * salary bonus, fines, etc. Removing ownership makes repeated settlement a no-op.
 * Personal venues, personal debts, and separate investment holdings are untouched. */
export function settleBusinessCareerExit(before: CharacterState, after: CharacterState, catalog: GameCatalog,
  reason: BusinessExitReason = 'career change'): CharacterState {
  if (before.id !== after.id || !after.alive || !after.businessEmpire ||
      getBusinessTierFromJobId(after.currentJobId)) return after;
  const valued=before.businessEmpire?{...before,businessEmpire:{...before.businessEmpire,treasury:after.businessEmpire.treasury}}:before;
  const quote = quoteBusinessExit(valued,catalog,reason,after.currentYear===before.currentYear);
  if (!quote) return after;
  const credits=after.credits+quote.netProceeds;
  // A later founder may reuse the same company name/ticker; historical
  // rival conversations still exist but must not alter the replacement company.
  const storySaga = after.storySaga && {...after.storySaga,threads:after.storySaga.threads.map(t=>
    t.source==='business' && t.link===before.businessEmpire?.ticker ? {...t,link:'sold/'+t.link+'/'+after.currentYear} : t)};
  return {...after,credits,peakCredits:Math.max(after.peakCredits,credits),businessEmpire:undefined,promotionMerit:0,
    storySaga,
    powerAccountability:after.powerAccountability && {...after.powerAccountability,board_confidence:undefined},
    ownedVenues:(after.ownedVenues??[]).filter(v=>!v.companyOwned),
    chronicle:prependChronicle({
      id:makeLogId('biz_exit',after.currentYear,after.age,after.chronicle.length+1),
      year:after.currentYear,age:after.age,type:'career',
      title:`Sold ${quote.companyName}`,
      body:`${businessExitMessage(quote)} ${quote.reason === 'forced exit' ? 'A distressed sale discounted the price. ' : ''}`+
        `Buyer acquired the company with ${quote.staff.toLocaleString()} staff, ${quote.branches} branches and ${quote.venues} corporate venues. `+
        `Company sale value ${quote.marketValue.toLocaleString()} cr, your ${quote.founderEquityPct}% stake ${quote.grossProceeds.toLocaleString()} cr, closing fees ${quote.transactionCosts.toLocaleString()} cr. `+
        `Company dividends, control and benefits ended. Personal assets and debts remain yours.`,
    },after.chronicle)};
}
