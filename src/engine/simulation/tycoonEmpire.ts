import { clampInteger as clamp } from '../limits';
import { extractDynastySurname, makeLogId } from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import type {
  CharacterState,
  EventChoice,
  EventData,
  GameCatalog,
  TycoonEmpireState,
} from '../types';

export interface SubsidiaryTargetDef {
  id: string;
  name: string;
  sector: string;
  buyoutCost: number;
  hostileCost: number;
  annualDividend: number;
  cloutPerYear: number;
  valuationWeight: number;
  minCreditsHint: number;
  summary: string;
}

export interface AncestralSeatTierDef {
  tier: 1 | 2 | 3 | 4;
  name: string;
  upgradeCost: number;
  annualClout: number;
  taxReliefPct: number;
  annualMorale: number;
  description: string;
}

export interface CommercialCharterDef {
  id: string;
  name: string;
  cloutCost: number;
  creditCost: number;
  annualDividendBonus: number;
  taxReliefPct: number;
  repBonus: number;
  description: string;
}

export interface NobleHouseDef {
  id: string;
  name: string;
  region: string;
  cloutCost: number;
  creditCost: number;
  annualDividend: number;
  annualClout: number;
  description: string;
}

export const SUBSIDIARY_TARGETS: readonly SubsidiaryTargetDef[] = [
  {
    id: 'sub_rim_freight',
    name: 'Rimward Bulk Freighters',
    sector: 'Logistics',
    buyoutCost: 14000,
    hostileCost: 11200,
    annualDividend: 2400,
    cloutPerYear: 2,
    valuationWeight: 18000,
    minCreditsHint: 11200,
    summary: 'Reliable Mid-Rim bulk haulers feeding steady dividend flow.',
  },
  {
    id: 'sub_bacta_logistics',
    name: 'Thyferra Bacta Logistics',
    sector: 'Medical Supply',
    buyoutCost: 28000,
    hostileCost: 22500,
    annualDividend: 4600,
    cloutPerYear: 4,
    valuationWeight: 36000,
    minCreditsHint: 22500,
    summary: 'High-margin medical convoy routes prized during galactic crises.',
  },
  {
    id: 'sub_corellian_engines',
    name: 'Corellian Sublight Components',
    sector: 'Shipbuilding',
    buyoutCost: 52000,
    hostileCost: 42000,
    annualDividend: 8400,
    cloutPerYear: 6,
    valuationWeight: 68000,
    minCreditsHint: 42000,
    summary: 'Precision hyperdrive motivators sold to fleets across the galaxy.',
  },
  {
    id: 'sub_kuati_orbital',
    name: 'Kuat Orbital Refit Docks',
    sector: 'Heavy Industry',
    buyoutCost: 95000,
    hostileCost: 76000,
    annualDividend: 15200,
    cloutPerYear: 10,
    valuationWeight: 125000,
    minCreditsHint: 76000,
    summary: 'Capital drydocks anchoring major naval and merchant consortia.',
  },
  {
    id: 'sub_muunilinst_clearing',
    name: 'Muunilinst Credit Clearinghouse',
    sector: 'Interstellar Banking',
    buyoutCost: 165000,
    hostileCost: 132000,
    annualDividend: 26500,
    cloutPerYear: 16,
    valuationWeight: 220000,
    minCreditsHint: 132000,
    summary: 'Sovereign bond underwriting and cross-sector credit clearing.',
  },
  {
    id: 'sub_coruscant_holonet',
    name: 'Core HoloNet Syndicate',
    sector: 'Media & Influence',
    buyoutCost: 260000,
    hostileCost: 210000,
    annualDividend: 41000,
    cloutPerYear: 24,
    valuationWeight: 350000,
    minCreditsHint: 210000,
    summary: 'Sector-wide broadcasting dominance converting news into political power.',
  },
];

export const ANCESTRAL_SEAT_TIERS: readonly AncestralSeatTierDef[] = [
  {
    tier: 1,
    name: 'Civic Villa',
    upgradeCost: 6000,
    annualClout: 3,
    taxReliefPct: 0.04,
    annualMorale: 2,
    description: 'Recognized planetary residence establishing your family name locally.',
  },
  {
    tier: 2,
    name: 'Noble Compound',
    upgradeCost: 24000,
    annualClout: 7,
    taxReliefPct: 0.08,
    annualMorale: 4,
    description: 'Walled family grounds with reception halls for trade envoys and heirs.',
  },
  {
    tier: 3,
    name: 'Orbital Citadel',
    upgradeCost: 75000,
    annualClout: 14,
    taxReliefPct: 0.13,
    annualMorale: 6,
    description: 'Private landing bays, encrypted comms, and sovereign dining terraces.',
  },
  {
    tier: 4,
    name: 'Sovereign Spire',
    upgradeCost: 185000,
    annualClout: 26,
    taxReliefPct: 0.2,
    annualMorale: 9,
    description: 'An immortal skylined monument anchoring a multi-generation galactic house.',
  },
];

export const COMMERCIAL_CHARTERS: readonly CommercialCharterDef[] = [
  {
    id: 'charter_tax_haven',
    name: 'Corellian Tax Haven Charter',
    cloutCost: 14,
    creditCost: 8500,
    annualDividendBonus: 2000,
    taxReliefPct: 0.12,
    repBonus: 4,
    description: 'Cuts annual sector tax drag and shelters consortium reserves.',
  },
  {
    id: 'charter_tariff_exempt',
    name: 'Hyperlane Tariff Exemption',
    cloutCost: 22,
    creditCost: 16000,
    annualDividendBonus: 5800,
    taxReliefPct: 0.06,
    repBonus: 6,
    description: 'Waives core customs duties on every subsidiary shipment.',
  },
  {
    id: 'charter_shipyard_monopoly',
    name: 'Sector Shipyard Monopoly',
    cloutCost: 34,
    creditCost: 32000,
    annualDividendBonus: 12500,
    taxReliefPct: 0.04,
    repBonus: 9,
    description: 'Locks in preferred naval refit tenders across allied worlds.',
  },
  {
    id: 'charter_banking_seat',
    name: 'Banking Clan Council Seat',
    cloutCost: 50,
    creditCost: 55000,
    annualDividendBonus: 22000,
    taxReliefPct: 0.1,
    repBonus: 14,
    description: 'Permanent dynastic voting seat shaping interstellar credit flows.',
  },
];

export const NOBLE_HOUSES: readonly NobleHouseDef[] = [
  {
    id: 'house_alderaan_trade',
    name: 'Alderaanian Civic Council',
    region: 'Core Worlds',
    cloutCost: 12,
    creditCost: 7000,
    annualDividend: 2400,
    annualClout: 4,
    description: 'Diplomatic trade patronage elevating your dynasty’s public standing.',
  },
  {
    id: 'house_kuati_peers',
    name: 'Kuati Shipwright Peers',
    region: 'Core Shipyards',
    cloutCost: 20,
    creditCost: 18000,
    annualDividend: 6200,
    annualClout: 6,
    description: 'Joint drydock financing and inherited board invitations.',
  },
  {
    id: 'house_serenno_patricians',
    name: 'Serenno Patrician Bloc',
    region: 'Outer Rim Aristocracy',
    cloutCost: 30,
    creditCost: 34000,
    annualDividend: 11800,
    annualClout: 10,
    description: 'Old-wealth rim magnates backing mutual tax and land interests.',
  },
  {
    id: 'house_corellian_princes',
    name: 'Corellian Merchant Princes',
    region: 'Corellian Run',
    cloutCost: 42,
    creditCost: 52000,
    annualDividend: 19500,
    annualClout: 14,
    description: 'Fast-lane mercantile alliance generating massive multi-gen cashflow.',
  },
];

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

  if (emp.ancestralSeatPropertyId && emp.ancestralSeatTier > 0) {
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

  const realEstateValue = (state.realEstate?.properties ?? []).reduce(
    (sum, p) => sum + Math.round(p.purchaseValue * (p.ownership === 'owned' ? 1 : 0.25)),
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

export function launchSubsidiaryAcquisition(
  state: CharacterState,
  targetId: string,
  mode: 'friendly' | 'hostile'
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot execute corporate acquisitions while detained.' };
  }
  const target = SUBSIDIARY_TARGETS.find((t) => t.id === targetId);
  if (!target) return { state, success: false, message: 'Target company not found.' };
  const emp = ensureTycoonEmpireState(state);
  if (emp.acquiredSubsidiaryIds.includes(targetId)) {
    return { state, success: false, message: `${target.name} is already part of your Consortium.` };
  }

  const cost = mode === 'hostile' ? target.hostileCost : target.buyoutCost;
  if (state.credits < cost) {
    return {
      state,
      success: false,
      message: `Need ${cost.toLocaleString()} cr to acquire ${target.name}.`,
    };
  }

  const heatDelta = mode === 'hostile' ? 8 : 0;
  const cloutGain = mode === 'hostile' ? target.cloutPerYear + 4 : target.cloutPerYear + 2;
  const moraleGain = mode === 'hostile' ? 6 : 8;
  const nextEmp: TycoonEmpireState = {
    ...emp,
    acquiredSubsidiaryIds: [...emp.acquiredSubsidiaryIds, target.id],
    houseClout: emp.houseClout + cloutGain,
    totalAcquisitions: emp.totalAcquisitions + 1,
  };

  const title =
    mode === 'hostile'
      ? `Hostile Takeover: ${target.name}`
      : `Consortium Merger: ${target.name}`;
  const body =
    mode === 'hostile'
      ? `You outmaneuvered rival shareholders to seize ${target.name} for ${cost.toLocaleString()} cr (+${target.annualDividend.toLocaleString()} cr/yr, +${cloutGain} House Clout).`
      : `Board directors approved a friendly merger bringing ${target.name} under ${emp.consortiumName} for ${cost.toLocaleString()} cr (+${target.annualDividend.toLocaleString()} cr/yr).`;

  const entry = {
    id: makeLogId('tycoon_acq', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone' as const,
    title,
    body,
  };

  return {
    state: {
      ...state,
      credits: state.credits - cost,
      galactic_heat: clamp(state.galactic_heat + heatDelta, 0, 100),
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + moraleGain, 0, 100),
        intellect: clamp(state.stats.intellect + 1, 0, 100),
      },
      tycoonEmpire: nextEmp,
      chronicle: [entry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    message: `${target.name} acquired! +${target.annualDividend.toLocaleString()} cr/yr & +${cloutGain} Clout.`,
  };
}

export function launchConsortiumIpo(
  state: CharacterState,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string; payout: number } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Unavailable while detained.', payout: 0 };
  }
  const emp = ensureTycoonEmpireState(state);
  if (emp.ipoPublic) {
    return { state, success: false, message: 'Your Consortium is already publicly traded.', payout: 0 };
  }
  const val = getConsortiumValuation(state, catalog);
  if (!val.ipoEligible) {
    return {
      state,
      success: false,
      message: 'Acquire at least 2 subsidiaries (or build 90,000 cr in corporate equity) to launch an IPO.',
      payout: 0,
    };
  }

  const payout = val.ipoPayoutPreview;
  const nextCredits = state.credits + payout;
  const nextEmp: TycoonEmpireState = {
    ...emp,
    ipoPublic: true,
    ipoYear: state.currentYear,
    ipoValuation: val.totalValuation + payout,
    houseClout: emp.houseClout + 18,
  };

  const entry = {
    id: makeLogId('tycoon_ipo', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone' as const,
    title: `Galactic IPO: ${emp.consortiumName}`,
    body: `Trading bells ring across the Core Exchange! Oversubscribed shares raise +${payout.toLocaleString()} cr, permanently lifting subsidiary dividends by +24% and awarding +18 House Clout.`,
  };

  return {
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + 16, 0, 100),
        charisma: clamp(state.stats.charisma + 3, 0, 100),
      },
      tycoonEmpire: nextEmp,
      chronicle: [entry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    message: `IPO oversubscribed! Raised +${payout.toLocaleString()} cr (+24% subsidiary dividends, +18 Clout).`,
    payout,
  };
}

export function designateAncestralSeat(
  state: CharacterState,
  propertyId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Unavailable while detained.' };
  }
  const prop = (state.realEstate?.properties ?? []).find((p) => p.id === propertyId);
  if (!prop) {
    return { state, success: false, message: 'Own or lease a property first to name your House Seat.' };
  }
  const emp = ensureTycoonEmpireState(state);
  const nextTier = (emp.ancestralSeatTier > 0 ? emp.ancestralSeatTier : 1) as 1 | 2 | 3 | 4;
  const nextEmp: TycoonEmpireState = {
    ...emp,
    ancestralSeatPropertyId: prop.id,
    ancestralSeatTier: nextTier,
    houseClout: emp.houseClout + (emp.ancestralSeatPropertyId ? 0 : 5),
  };

  const entry = {
    id: makeLogId('house_seat', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone' as const,
    title: `Ancestral House Seat: ${prop.name}`,
    body: `${prop.name} on ${prop.planetName} now flies your dynasty banner, anchoring future heirs and generating House Clout.`,
  };

  return {
    state: {
      ...state,
      tycoonEmpire: nextEmp,
      chronicle: [entry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    message: `${prop.name} crowned as your Ancestral House Seat.`,
  };
}

export function upgradeAncestralSeat(
  state: CharacterState
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Unavailable while detained.' };
  }
  const emp = ensureTycoonEmpireState(state);
  if (!emp.ancestralSeatPropertyId) {
    return { state, success: false, message: 'Designate an owned property as your House Seat first.' };
  }
  if (emp.ancestralSeatTier >= 4) {
    return { state, success: false, message: 'Your Ancestral House Seat has reached Sovereign Spire tier.' };
  }
  const nextTierNum = (emp.ancestralSeatTier + 1) as 1 | 2 | 3 | 4;
  const tierDef = ANCESTRAL_SEAT_TIERS.find((t) => t.tier === nextTierNum)!;
  if (state.credits < tierDef.upgradeCost) {
    return {
      state,
      success: false,
      message: `Need ${tierDef.upgradeCost.toLocaleString()} cr to upgrade to ${tierDef.name}.`,
    };
  }

  const nextEmp: TycoonEmpireState = {
    ...emp,
    ancestralSeatTier: nextTierNum,
    houseClout: emp.houseClout + tierDef.annualClout,
  };

  const entry = {
    id: makeLogId('seat_upgrade', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone' as const,
    title: `Estate Elevated: ${tierDef.name}`,
    body: `Architects completed your ${tierDef.name} expansion (+${tierDef.annualClout} Clout/yr, -${Math.round(tierDef.taxReliefPct * 100)}% tax drag).`,
  };

  return {
    state: {
      ...state,
      credits: state.credits - tierDef.upgradeCost,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + 10, 0, 100),
      },
      tycoonEmpire: nextEmp,
      chronicle: [entry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    message: `House Seat upgraded to ${tierDef.name}! (+${tierDef.annualClout} Clout/yr).`,
  };
}

export function hostDynasticGala(
  state: CharacterState,
  focus: 'deals' | 'senate' | 'family'
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Unavailable while detained.' };
  }
  const emp = ensureTycoonEmpireState(state);
  if (!emp.ancestralSeatPropertyId || emp.ancestralSeatTier < 1) {
    return { state, success: false, message: 'Designate an Ancestral House Seat before hosting a Gala.' };
  }
  if (emp.lastGalaYear === state.currentYear) {
    return { state, success: false, message: 'You already hosted your House Gala this galactic year.' };
  }
  const cost = 2500 + emp.ancestralSeatTier * 1500;
  if (state.credits < cost) {
    return { state, success: false, message: `Need ${cost.toLocaleString()} cr to host the gala.` };
  }

  const cloutGain = 5 + emp.ancestralSeatTier * 3;
  let bonusCredits = 0;
  let repDelta = 4;
  let familyBoost = 0;
  let headline = '';

  if (focus === 'deals') {
    const val = getConsortiumValuation(state);
    bonusCredits = Math.round(cost * 1.45 + emp.acquiredSubsidiaryIds.length * 1600 + val.annualDividend * 0.15);
    headline = `Trade Gala netted +${(bonusCredits - cost).toLocaleString()} cr in deals & +${cloutGain} Clout.`;
  } else if (focus === 'senate') {
    repDelta = 10 + emp.ancestralSeatTier * 2;
    headline = `Senate Gala earned +${repDelta} faction standing & +${cloutGain + 4} House Clout.`;
  } else {
    familyBoost = 12;
    headline = `Dynasty Gala strengthened every living family bond by +${familyBoost} & +${cloutGain} Clout.`;
  }

  const nextClout = emp.houseClout + cloutGain + (focus === 'senate' ? 4 : 0);
  const nextCredits = state.credits - cost + bonusCredits;
  const nextRelationships =
    familyBoost > 0
      ? state.relationships.map((r) =>
          r.alive !== false ? { ...r, affinity: clamp(r.affinity + familyBoost, 0, 100) } : r
        )
      : state.relationships;

  const entry = {
    id: makeLogId('house_gala', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life' as const,
    title: `Annual Dynastic Gala`,
    body: headline,
  };

  return {
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      factionRep: {
        ...state.factionRep,
        [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + repDelta, -100, 100),
      },
      stats: {
        ...state.stats,
        charisma: clamp(state.stats.charisma + 2, 0, 100),
        morale: clamp(state.stats.morale + 8, 0, 100),
      },
      relationships: nextRelationships,
      tycoonEmpire: {
        ...emp,
        lastGalaYear: state.currentYear,
        houseClout: nextClout,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    message: headline,
  };
}

export function enactCommercialCharter(
  state: CharacterState,
  charterId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Unavailable while detained.' };
  }
  const charter = COMMERCIAL_CHARTERS.find((c) => c.id === charterId);
  if (!charter) return { state, success: false, message: 'Charter not found.' };
  const emp = ensureTycoonEmpireState(state);
  if (emp.enactedCharterIds.includes(charter.id)) {
    return { state, success: false, message: `${charter.name} is already enacted.` };
  }
  if (emp.houseClout < charter.cloutCost) {
    return { state, success: false, message: `Need ${charter.cloutCost} House Clout (have ${emp.houseClout}).` };
  }
  if (state.credits < charter.creditCost) {
    return { state, success: false, message: `Need ${charter.creditCost.toLocaleString()} cr lobbying retainer.` };
  }

  const entry = {
    id: makeLogId('charter', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone' as const,
    title: `Charter Enacted: ${charter.name}`,
    body: `${charter.description} (+${charter.annualDividendBonus.toLocaleString()} cr/yr, -${Math.round(charter.taxReliefPct * 100)}% tax drag).`,
  };

  return {
    state: {
      ...state,
      credits: state.credits - charter.creditCost,
      factionRep: {
        ...state.factionRep,
        [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + charter.repBonus, -100, 100),
      },
      tycoonEmpire: {
        ...emp,
        houseClout: emp.houseClout - charter.cloutCost,
        enactedCharterIds: [...emp.enactedCharterIds, charter.id],
      },
      chronicle: [entry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    message: `Enacted ${charter.name}! Permanent dynasty dividend & tax shelter active.`,
  };
}

export function forgeNobleHouseAlliance(
  state: CharacterState,
  houseId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Unavailable while detained.' };
  }
  const house = NOBLE_HOUSES.find((h) => h.id === houseId);
  if (!house) return { state, success: false, message: 'Noble house not found.' };
  const emp = ensureTycoonEmpireState(state);
  if (emp.alliedHouseIds.includes(house.id)) {
    return { state, success: false, message: `Already allied with ${house.name}.` };
  }
  if (emp.houseClout < house.cloutCost) {
    return { state, success: false, message: `Need ${house.cloutCost} House Clout.` };
  }
  if (state.credits < house.creditCost) {
    return { state, success: false, message: `Need ${house.creditCost.toLocaleString()} cr pact endowment.` };
  }

  const entry = {
    id: makeLogId('noble_pact', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone' as const,
    title: `Dynasty Pact: ${house.name}`,
    body: `Sealed a multi-generation alliance with ${house.name} (+${house.annualDividend.toLocaleString()} cr/yr & +${house.annualClout} Clout/yr).`,
  };

  return {
    state: {
      ...state,
      credits: state.credits - house.creditCost,
      factionRep: {
        ...state.factionRep,
        [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + 8, -100, 100),
      },
      stats: {
        ...state.stats,
        charisma: clamp(state.stats.charisma + 2, 0, 100),
      },
      tycoonEmpire: {
        ...emp,
        houseClout: emp.houseClout - house.cloutCost,
        alliedHouseIds: [...emp.alliedHouseIds, house.id],
      },
      chronicle: [entry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    message: `Allied with ${house.name}! (+${house.annualDividend.toLocaleString()} cr/yr).`,
  };
}

export function backSenateCandidate(
  state: CharacterState
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Unavailable while detained.' };
  }
  const emp = ensureTycoonEmpireState(state);
  const creditCost = 4500;
  if (state.credits < creditCost) {
    return { state, success: false, message: `Need ${creditCost.toLocaleString()} cr campaign contribution.` };
  }
  const nextCount = emp.backedCandidatesCount + 1;
  const cloutGain = 7;
  const entry = {
    id: makeLogId('senate_back', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'faction' as const,
    title: `Senate Patronage Campaign #${nextCount}`,
    body: `Your funding helped install an allied delegate—returning +${cloutGain} House Clout, +10 faction standing, and +8 career merit.`,
  };

  return {
    state: {
      ...state,
      credits: state.credits - creditCost,
      promotionMerit: clamp((state.promotionMerit ?? 0) + 8, 0, 100),
      factionRep: {
        ...state.factionRep,
        [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + 10, -100, 100),
      },
      tycoonEmpire: {
        ...emp,
        houseClout: emp.houseClout + cloutGain,
        backedCandidatesCount: nextCount,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    message: `Backed Senate ally! +${cloutGain} House Clout, +10 standing, +8 career merit.`,
  };
}

export function tickTycoonEmpireYear(state: CharacterState): CharacterState {
  if (!state.alive || state.prison) return state;
  if (!state.tycoonEmpire) return state;
  const emp = ensureTycoonEmpireState(state);
  const econ = getTycoonAnnualEconomy(state);
  if (econ.annualCloutYield <= 0 && econ.annualMoraleBonus <= 0) return state;

  return {
    ...state,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + econ.annualMoraleBonus, 0, 100),
    },
    tycoonEmpire: {
      ...emp,
      houseClout: emp.houseClout + econ.annualCloutYield,
    },
  };
}

export function inheritTycoonEmpireForHeir(
  parent: CharacterState,
  heir: CharacterState
): CharacterState {
  if (!parent.tycoonEmpire) return heir;
  const p = ensureTycoonEmpireState(parent);
  const inheritedSeatId =
    p.ancestralSeatPropertyId &&
    (heir.realEstate?.properties ?? []).some((prop) => prop.id === p.ancestralSeatPropertyId)
      ? p.ancestralSeatPropertyId
      : (heir.realEstate?.properties?.[0]?.id ?? null);

  return {
    ...heir,
    tycoonEmpire: {
      ...p,
      ancestralSeatPropertyId: inheritedSeatId,
      ancestralSeatTier: inheritedSeatId ? p.ancestralSeatTier : 0,
      houseClout: Math.round(p.houseClout * 0.65),
      lastGalaYear: undefined,
      lastNpcAutonomyYear: undefined,
      lastBetrayalYear: undefined,
    },
  };
}

function makeTycoonChoice(
  id: string,
  label: string,
  text: string,
  opts: {
    credits_delta?: number;
    stat_changes?: Partial<{ health: number; morale: number; intellect: number; combat: number; charisma: number }>;
    reputation_delta?: Record<string, number>;
    risk_hint?: string;
  } = {}
): EventChoice {
  return {
    id,
    label,
    risk_hint: opts.risk_hint,
    success_outcome: {
      text,
      credits_delta: opts.credits_delta ?? 0,
      stat_changes: opts.stat_changes ?? {},
      reputation_delta: opts.reputation_delta ?? {},
      death_chance: 0,
    },
  };
}

/**
 * Generates an interactive rival magnate proxy-raid event when the player owns subsidiaries or ran an IPO.
 */
export function evaluateTycoonRivalEvent(
  state: CharacterState,
  rng: RngFn
): EventData | null {
  if (!state.alive || state.prison || !state.tycoonEmpire) return null;
  const emp = ensureTycoonEmpireState(state);
  if (emp.acquiredSubsidiaryIds.length === 0) return null;
  if (emp.lastBetrayalYear && state.currentYear - emp.lastBetrayalYear < 6) return null;
  if (rng() > 0.16) return null;

  const targetSub =
    SUBSIDIARY_TARGETS.find((s) => s.id === emp.acquiredSubsidiaryIds[emp.acquiredSubsidiaryIds.length - 1]) ??
    SUBSIDIARY_TARGETS[0];
  const defenseCost = Math.min(Math.round(targetSub.annualDividend * 1.1), Math.max(2000, Math.round(state.credits * 0.15)));
  const counterGain = Math.round(targetSub.annualDividend * 1.8);

  return {
    id: `tycoon_proxy_raid_${state.currentYear}`,
    title: `Hostile Proxy Raid on ${targetSub.name}`,
    category: 'career',
    min_age: 18,
    max_age: 150,
    force_sensitive_only: false,
    weight: 9,
    prompt: `A rival Muunilinst syndicate quietly bought 19% of voting shares tied to ${targetSub.name} and called an emergency board vote to oust your directors before dawn.`,
    choices: [
      makeTycoonChoice(
        'tycoon_raid_counter',
        `Launch Counter-Buyback (-${defenseCost.toLocaleString()} cr)`,
        `You corner the short-sellers at market open—forcing them to cover at a steep loss and netting +${counterGain.toLocaleString()} cr in profit!`,
        {
          credits_delta: counterGain - defenseCost,
          stat_changes: { intellect: 4, morale: 10 },
          reputation_delta: { [state.factionId]: 6 },
          risk_hint: 'Squeeze rivals for profit',
        }
      ),
      makeTycoonChoice(
        'tycoon_raid_senate',
        'Invoke Senate Antitrust Inquiry',
        `Your political allies freeze the hostile proxy ballots overnight, leaving your board untouched and warning off rivals.`,
        {
          stat_changes: { charisma: 4, morale: 6 },
          reputation_delta: { [state.factionId]: 8 },
          risk_hint: 'Zero credit cost · builds standing',
        }
      ),
      makeTycoonChoice(
        'tycoon_raid_settle',
        `Negotiate Quiet Standstill (+${Math.round(targetSub.annualDividend * 0.5).toLocaleString()} cr)`,
        `You grant them a non-voting supply slice in exchange for a 5-year standstill fee.`,
        {
          credits_delta: Math.round(targetSub.annualDividend * 0.5),
          stat_changes: { morale: 3 },
        }
      ),
    ],
  };
}
