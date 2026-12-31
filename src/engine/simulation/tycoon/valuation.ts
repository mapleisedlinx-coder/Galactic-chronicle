import {usablePropertyRecords,deedSaleProceeds} from '../../propertyIntegrity';
import { extractDynastySurname } from '../../enginePrimitives';
import type { CharacterState, GameCatalog, TycoonEmpireState } from '../../types';
import { SUBSIDIARY_TARGETS, ANCESTRAL_SEAT_TIERS, COMMERCIAL_CHARTERS, NOBLE_HOUSES } from './catalog';

export function ensureTycoonEmpireState(state: CharacterState): TycoonEmpireState {
  const existing = state.tycoonEmpire;
  const surname = state.dynastyName || extractDynastySurname(state.name);
  if (existing) {
    return {
      consortiumName: existing.consortiumName || `House ${surname} Consortium`,
      acquiredSubsidiaryIds: Array.isArray(existing.acquiredSubsidiaryIds)
        ? existing.acquiredSubsidiaryIds
        : [],
      ipoPublic: Boolean(existing.ipoPublic),
      ipoYear: existing.ipoYear,
      ipoValuation: existing.ipoValuation,
      ancestralSeatPropertyId: existing.ancestralSeatPropertyId ?? null,
      ancestralSeatTier: (existing.ancestralSeatTier ?? 0) as 0 | 1 | 2 | 3 | 4,
      lastGalaYear: existing.lastGalaYear,
      houseClout: Math.max(0, Math.round(existing.houseClout ?? 0)),
      enactedCharterIds: Array.isArray(existing.enactedCharterIds) ? existing.enactedCharterIds : [],
      alliedHouseIds: Array.isArray(existing.alliedHouseIds) ? existing.alliedHouseIds : [],
      backedCandidatesCount: Math.max(0, Math.round(existing.backedCandidatesCount ?? 0)),
      lastCandidateBackedYear: existing.lastCandidateBackedYear,
      lastNpcAutonomyYear: existing.lastNpcAutonomyYear,
      lastBetrayalYear: existing.lastBetrayalYear,
      totalAcquisitions: Math.max(0, Math.round(existing.totalAcquisitions ?? 0)),
    };
  }
  return {
    consortiumName: `House ${surname} Consortium`,
    acquiredSubsidiaryIds: [],
    ipoPublic: false,
    ancestralSeatPropertyId: null,
    ancestralSeatTier: 0,
    houseClout: 0,
    enactedCharterIds: [],
    alliedHouseIds: [],
    backedCandidatesCount: 0,
    totalAcquisitions: 0,
  };
}

export interface ConsortiumValuationSummary {
  totalValuation: number;
  subsidiariesValue: number;
  realEstateValue: number;
  boardroomFirmsValue: number;
  equitiesValue: number;
  annualDividend: number;
  annualCloutYield: number;
  taxReliefPct: number;
  ipoEligible: boolean;
  ipoPayoutPreview: number;
}

export function getTycoonAnnualEconomy(state: CharacterState): {
  annualDividend: number;
  annualCloutYield: number;
  taxReliefPct: number;
  annualMoraleBonus: number;
} {
  const emp = ensureTycoonEmpireState(state);
  if (state.age < 18 || state.prison || !state.alive) return {annualDividend: 0, annualCloutYield: 0, taxReliefPct: 0, annualMoraleBonus: 0};
  let dividend = 0;
  let clout = 0;
  let taxRelief = 0;
  let morale = 0;

  for (const id of emp.acquiredSubsidiaryIds) {
    const def = SUBSIDIARY_TARGETS.find((s) => s.id === id);
    if (!def) continue;
    dividend += def.annualDividend;
    clout += def.cloutPerYear;
  }
  if (emp.ipoPublic && dividend > 0) {
    dividend = Math.round(dividend * 1.24);
    clout += 6;
  }

  if (emp.ancestralSeatPropertyId && emp.ancestralSeatTier > 0 && usablePropertyRecords(state).some(p => p.id === emp.ancestralSeatPropertyId)) {
    const tierDef = ANCESTRAL_SEAT_TIERS.find((t) => t.tier === emp.ancestralSeatTier);
    if (tierDef) {
      clout += tierDef.annualClout;
      taxRelief += tierDef.taxReliefPct;
      morale += tierDef.annualMorale;
    }
  }

  for (const cid of emp.enactedCharterIds) {
    const ch = COMMERCIAL_CHARTERS.find((c) => c.id === cid);
    if (!ch) continue;
    dividend += ch.annualDividendBonus;
    taxRelief += ch.taxReliefPct;
  }

  for (const hid of emp.alliedHouseIds) {
    const h = NOBLE_HOUSES.find((n) => n.id === hid);
    if (!h) continue;
    dividend += h.annualDividend;
    clout += h.annualClout;
  }

  return {
    annualDividend: Math.round(dividend),
    annualCloutYield: Math.round(clout),
    taxReliefPct: Math.min(0.45, taxRelief),
    annualMoraleBonus: morale,
  };
}

export function getConsortiumValuation(
  state: CharacterState,
  catalog?: GameCatalog
): ConsortiumValuationSummary {
  const emp = ensureTycoonEmpireState(state);
  const subsidiariesValue = emp.acquiredSubsidiaryIds.reduce((sum, id) => {
    const def = SUBSIDIARY_TARGETS.find((s) => s.id === id);
    return sum + (def?.valuationWeight ?? 0);
  }, 0);

  const realEstateValue = usablePropertyRecords(state).reduce(
    (sum, p) => sum + deedSaleProceeds(p),
    0
  );

  const boardroomFirmsValue = (state.world?.firms ?? []).reduce(
    (sum, f) => sum + Math.round((f.sites * 8000 + f.staff * 1500 + f.product * 4000)),
    0
  );

  const equitiesValue = Object.entries(state.portfolio ?? {}).reduce((sum, [secId, h]) => {
    if (!h || h.shares <= 0) return sum;
    const price =
      state.marketPrices?.[secId] ??
      catalog?.life?.galacticMarket?.find((m) => m.id === secId)?.basePrice ??
      h.avgCost;
    return sum + Math.round(h.shares * price);
  }, 0);

  const seatValue = emp.ancestralSeatTier * 15000;
  const totalValuation =
    Math.max(0, state.credits) +
    subsidiariesValue +
    realEstateValue +
    boardroomFirmsValue +
    equitiesValue +
    seatValue;

  const econ = getTycoonAnnualEconomy(state);
  const businessVal = subsidiariesValue + boardroomFirmsValue + seatValue;
  const ipoEligible =
    !emp.ipoPublic &&
    (emp.acquiredSubsidiaryIds.length >= 2 ||
      (emp.acquiredSubsidiaryIds.length >= 1 && (state.world?.firms?.length ?? 0) >= 1) ||
      businessVal >= 90000);
  const ipoPayoutPreview = Math.min(
    450000,
    Math.max(25000, Math.round(businessVal * 0.45 + emp.houseClout * 400))
  );

  return {
    totalValuation,
    subsidiariesValue,
    realEstateValue,
    boardroomFirmsValue,
    equitiesValue,
    annualDividend: econ.annualDividend,
    annualCloutYield: econ.annualCloutYield,
    taxReliefPct: econ.taxReliefPct,
    ipoEligible,
    ipoPayoutPreview,
  };
}
