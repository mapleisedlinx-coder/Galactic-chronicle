import {creditDebt} from './creditBook';
import { calculateAnnualTaxAndInterest } from './creditSinks';
import type { CharacterState } from './types';

export function settleYear(state: CharacterState, credits: number, detained: boolean,
  salary: number, taxPct: number, stipends: number, income: number,
  livingCost: number, upkeep: number, age = state.age+1) {
  const taxAndInterest = calculateAnnualTaxAndInterest(
    {age, credits, debtState:creditDebt(state)}, salary, detained);
  const adjustedSectorTax = Math.max(0, Math.round(taxAndInterest.sectorTax * (1+taxPct)));
  const net = salary + stipends + (detained ? 0 : income - upkeep) -
    livingCost - adjustedSectorTax - taxAndInterest.debtInterest;
  return { taxAndInterest, adjustedSectorTax, net };
}

/** Total company and dynasty tax relief cannot cancel more than 45% of sector tax. */
export const combinedCorporateTaxRelief = (company: number, dynasty: number) => Math.min(0.45, Math.max(0, company + dynasty));
