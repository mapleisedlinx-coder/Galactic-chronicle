import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import type {
  ActiveSenateLawImpactItem,
  ActiveSenatePolicySummary,
  CharacterState,
  ChronicleEntry,
  EnactedSenateLaw,
  GameCatalog,
  JobData,
  SenateBillRecord,
  SenateChamberState,
  SenateLawApplicabilityScope,
  SenateLawPolicyEffects,
  SenateLobbyActionId,
} from '../types';
import { checkSenateFloorDutyAccess } from '../ageAndRoleGates';
import { recordGameplayDivergenceSignal } from '../divergenceEngine';
import { scaleRewardByMultiplier, spendActionPoint } from '../actionPoints';

// ============================================================================
// FEATURE 6: INTERACTIVE GALACTIC SENATE & MOFF COUNCIL FLOOR VOTES
// ============================================================================
interface BillLawOutcomeTemplate {
  lawKey: string;
  title: string;
  durationYears: number;
  scope: SenateLawApplicabilityScope;
  appliesToLabel: string;
  effectSummary: string;
  effects: SenateLawPolicyEffects;
}

interface BillTemplate {
  idSuffix: string;
  title: string;
  category: SenateBillRecord['category'];
  baseSupportPct: number;
  summary: string;
  ayeEffectSummary: string;
  nayEffectSummary: string;
  ayeLaw: BillLawOutcomeTemplate;
  nayLaw: BillLawOutcomeTemplate;
}

const SENATE_BILLS_POOL: BillTemplate[] = [
  {
    idSuffix: 'military_surge',
    title: 'Grand Sector Fleet & Garrison Surge Appropriations',
    category: 'military',
    baseSupportPct: 48,
    summary:
      'Authorizes emergency shipyards, clone/trooper mobilization, and heavy patrol cruiser deployment across contested hyperspace lanes.',
    ayeEffectSummary: '+12 Faction Rep · +4 Combat · +8,000 cr Defense Grant · +600 cr/yr Stipend',
    nayEffectSummary: '+12 Faction Rep · +6 Morale · +8,000 cr Peace Dividend · +600 cr/yr Stipend',
    ayeLaw: {
      lawKey: 'senate_military_surge_aye',
      title: 'Sector Fleet Surge Act',
      durationYears: 5,
      scope: 'military_and_underworld',
      appliesToLabel: 'Military, Taxpayers & Underworld',
      effectSummary: '+12% Military/Fleet Salary · +4% Sector Taxes · +3/yr Underworld Heat',
      effects: {
        militarySalaryPct: 0.12,
        taxCostPct: 0.04,
        underworldHeatDelta: 3,
      },
    },
    nayLaw: {
      lawKey: 'senate_military_surge_nay',
      title: 'Demilitarization Peace Dividend',
      durationYears: 4,
      scope: 'all_citizens',
      appliesToLabel: 'All Citizens',
      effectSummary: '-8% Sector Taxes & Living Costs · -2/yr Galactic Heat · +2/yr Morale',
      effects: {
        taxCostPct: -0.08,
        annualHeatDelta: -2,
        moraleAnnualDelta: 2,
      },
    },
  },
  {
    idSuffix: 'outer_rim_tariff',
    title: 'Outer Rim Hyperlane Taxation & Trade Sovereignty Bill',
    category: 'taxation',
    baseSupportPct: 44,
    summary:
      'Restructures free-trade zones and levies customs duties on Corporate Sector and Outer Rim freighter guilds.',
    ayeEffectSummary: '+10,000 cr Treasury Share · +12 Faction Rep · +600 cr/yr Stipend',
    nayEffectSummary: '+8,000 cr Guild Backing · -12 Galactic Heat · +600 cr/yr Stipend',
    ayeLaw: {
      lawKey: 'senate_outer_rim_tariff_aye',
      title: 'Outer Rim Customs & Tariff Act',
      durationYears: 5,
      scope: 'travelers_and_merchants',
      appliesToLabel: 'Travelers, Taxpayers & Officials',
      effectSummary: '+14% Hyperlane Travel Fares · +8% Sector Taxes · +1,000 cr/yr Office Stipend',
      effects: {
        travelFarePct: 0.14,
        taxCostPct: 0.08,
        annualStipendDelta: 1000,
      },
    },
    nayLaw: {
      lawKey: 'senate_outer_rim_tariff_nay',
      title: 'Free Hyperlane Trade Accord',
      durationYears: 5,
      scope: 'travelers_and_merchants',
      appliesToLabel: 'All Citizens & Travelers',
      effectSummary: '-18% Hyperlane Travel Fares · +6% Citizen Salary · -6% Sector Taxes',
      effects: {
        travelFarePct: -0.18,
        salaryPct: 0.06,
        taxCostPct: -0.06,
      },
    },
  },
  {
    idSuffix: 'force_jurisdiction',
    title: 'Force-User Oversight & Temple Jurisdiction Charter',
    category: 'force_oversight',
    baseSupportPct: 52,
    summary:
      'Establishes formal statutory authority over Force traditions, kyber artifacts, and Inquisitorius/Temple security operations.',
    ayeEffectSummary: '+14 Promotion Merit · +12 Faction Rep · +8,000 cr · +600 cr/yr Stipend',
    nayEffectSummary: '-25 Inquisitorius Scrutiny · +5 Force/Charisma · +8,000 cr · +600 cr/yr Stipend',
    ayeLaw: {
      lawKey: 'senate_force_jurisdiction_aye',
      title: 'Force Registry & Oversight Statute',
      durationYears: 5,
      scope: 'force_sensitives',
      appliesToLabel: 'Force-Sensitives & Officials',
      effectSummary: '+6/yr Inquisitorius Scrutiny · +8% Force Training Risk · +1,200 cr/yr Civil Stipend',
      effects: {
        inquisitorScrutinyDelta: 6,
        forceTrainingRiskDelta: 8,
        annualStipendDelta: 1200,
      },
    },
    nayLaw: {
      lawKey: 'senate_force_jurisdiction_nay',
      title: 'Temple Sanctuary & Autonomy Charter',
      durationYears: 5,
      scope: 'force_sensitives',
      appliesToLabel: 'Force-Sensitives & Citizens',
      effectSummary: '-8/yr Inquisitorius Scrutiny · -8% Force Training Risk · +2/yr Morale',
      effects: {
        inquisitorScrutinyDelta: -8,
        forceTrainingRiskDelta: -8,
        moraleAnnualDelta: 2,
      },
    },
  },
  {
    idSuffix: 'orbital_superproject',
    title: 'Deep-Core Orbital Defense & Starhawk Budget Act',
    category: 'superproject',
    baseSupportPct: 41,
    summary:
      'Redirects massive planetary energy reserves toward capital dreadnoughts and orbital battle station construction.',
    ayeEffectSummary: '+12,000 cr Defense Contract · +14 Promotion Merit · +600 cr/yr Stipend',
    nayEffectSummary: '+4 Charisma · +8 Morale · +8,500 cr Civic Coalition Grant · +600 cr/yr Stipend',
    ayeLaw: {
      lawKey: 'senate_orbital_superproject_aye',
      title: 'Orbital Shipyard Construction Levy',
      durationYears: 5,
      scope: 'all_citizens',
      appliesToLabel: 'Workers, Taxpayers & Underworld',
      effectSummary: '+10% Citizen Salary · +10% Sector Taxes · +2/yr Underworld Heat',
      effects: {
        salaryPct: 0.1,
        taxCostPct: 0.1,
        underworldHeatDelta: 2,
      },
    },
    nayLaw: {
      lawKey: 'senate_orbital_superproject_nay',
      title: 'Civic Infrastructure Reallocation',
      durationYears: 4,
      scope: 'all_citizens',
      appliesToLabel: 'All Citizens & Travelers',
      effectSummary: '-10% Sector Taxes & Living Costs · -10% Hyperlane Travel Fares · +2/yr Morale',
      effects: {
        taxCostPct: -0.1,
        travelFarePct: -0.1,
        moraleAnnualDelta: 2,
      },
    },
  },
  {
    idSuffix: 'emergency_powers',
    title: 'Supreme Executive Emergency Powers Amendment',
    category: 'executive',
    baseSupportPct: 46,
    summary:
      'Centralizes warfront command authority in the High Chancellery / Imperial Moff Council to bypass committee deadlocks.',
    ayeEffectSummary: '+16 Promotion Merit · +14 Faction Rep · +8,000 cr · +600 cr/yr Stipend',
    nayEffectSummary: '+5 Charisma · +12 Faction Rep · +8,000 cr Constitutional Defense · +600 cr/yr Stipend',
    ayeLaw: {
      lawKey: 'senate_emergency_powers_aye',
      title: 'Executive War-Powers Mandate',
      durationYears: 5,
      scope: 'political_and_civic',
      appliesToLabel: 'Officials, Candidates & Underworld',
      effectSummary: '+1,600 cr/yr Office Stipend · +8% Campaign Scandal Risk · +4/yr Underworld Heat',
      effects: {
        annualStipendDelta: 1600,
        campaignScandalRiskDelta: 8,
        underworldHeatDelta: 4,
      },
    },
    nayLaw: {
      lawKey: 'senate_emergency_powers_nay',
      title: 'Constitutional Safeguards Resolution',
      durationYears: 5,
      scope: 'political_and_civic',
      appliesToLabel: 'Candidates & All Citizens',
      effectSummary: '-10% Campaign Scandal Risk · -2/yr Galactic Heat · +3/yr Morale',
      effects: {
        campaignScandalRiskDelta: -10,
        annualHeatDelta: -2,
        moraleAnnualDelta: 3,
      },
    },
  },
  {
    idSuffix: 'refugee_relief',
    title: 'Galactic War Relief & Core-Rim Reconstruction Charter',
    category: 'executive',
    baseSupportPct: 54,
    summary:
      'Funds medical frigate convoys, bacta subsidies, and orbital reconstruction for war-torn mid-rim systems.',
    ayeEffectSummary: '+8 Morale · +4 Charisma · +12 Faction Rep · +8,000 cr · +600 cr/yr Stipend',
    nayEffectSummary: '+10,500 cr Austerity Surplus · +4 Intellect · +600 cr/yr Stipend',
    ayeLaw: {
      lawKey: 'senate_refugee_relief_aye',
      title: 'Galactic Relief & Bacta Subsidy Act',
      durationYears: 5,
      scope: 'all_citizens',
      appliesToLabel: 'All Citizens & Travelers',
      effectSummary: '-12% Sector Taxes & Living Costs · -8% Hyperlane Travel Fares · +3/yr Morale',
      effects: {
        taxCostPct: -0.12,
        travelFarePct: -0.08,
        moraleAnnualDelta: 3,
      },
    },
    nayLaw: {
      lawKey: 'senate_refugee_relief_nay',
      title: 'Fiscal Austerity & Treasury Act',
      durationYears: 4,
      scope: 'all_citizens',
      appliesToLabel: 'Workers, Taxpayers & Officials',
      effectSummary: '+8% Citizen Salary · +6% Sector Taxes · +900 cr/yr Office Stipend',
      effects: {
        salaryPct: 0.08,
        taxCostPct: 0.06,
        annualStipendDelta: 900,
      },
    },
  },
];

function findBillTemplateForRecord(bill: SenateBillRecord): BillTemplate | undefined {
  return (
    SENATE_BILLS_POOL.find((tpl) => bill.id.includes(`_${tpl.idSuffix}_`)) ??
    SENATE_BILLS_POOL.find((tpl) => tpl.title === bill.title) ??
    SENATE_BILLS_POOL.find((tpl) => tpl.category === bill.category)
  );
}

const UNDERWORLD_FACTIONS = new Set([
  'hutt_cartel',
  'black_sun',
  'criminal_syndicate',
  'crimson_dawn',
  'pyke_syndicate',
  'bounty_hunters_guild',
]);

function isMilitaryRole(job: JobData | undefined): boolean {
  if (!job) return false;
  const hay = `${job.title} ${job.rankLabel} ${job.description}`.toLowerCase();
  return /military|fleet|navy|naval|army|trooper|commando|admiral|general|commander|captain|pilot|squadron|guard|security|defense|inquisitor|militia|vanguard/.test(
    hay
  );
}

function isPoliticalRole(job: JobData | undefined): boolean {
  if (!job) return false;
  const hay = `${job.title} ${job.rankLabel} ${job.description}`.toLowerCase();
  return /senat|governor|chancellor|minister|diplomat|moff|vizier|prefect|magistrate|council|envoy|politic|delegate|speaker/.test(
    hay
  );
}

function isUnderworldRole(job: JobData | undefined): boolean {
  if (!job) return false;
  const hay = `${job.title} ${job.rankLabel} ${job.description}`.toLowerCase();
  return /smuggl|bounty|pirate|cartel|syndicate|assassin|slicer|crime|spice|enforcer|vigo|daimyo|underboss|merc/.test(
    hay
  );
}

/**
 * Registers or refreshes an enacted Senate law inside senateChamberState.activeLaws (max 6 concurrent statutes).
 */
export function registerEnactedSenateLaw(
  state: CharacterState,
  law: EnactedSenateLaw
): SenateChamberState {
  const existing = ensureSenateChamberState(state);
  const filtered = (existing.activeLaws ?? []).filter(
    (entry) => entry.lawKey !== law.lawKey && entry.expiresYear > state.currentYear
  );
  return {
    ...existing,
    activeLaws: [law, ...filtered].slice(0, 6),
  };
}

/**
 * Evaluates all active Senate statutes against the player's current role, faction,
 * Force sensitivity, heat/underworld standing, and political campaigns.
 */
export function computeActiveSenateLawEffects(
  state: CharacterState,
  catalog?: GameCatalog
): ActiveSenatePolicySummary {
  const rawLaws = state.senateChamberState?.activeLaws ?? [];
  const liveLaws = rawLaws.filter((law) => law.expiresYear > state.currentYear);

  const activeJob =
    !state.prison && state.currentJobId && catalog
      ? catalog.jobs.find((j) => j.id === state.currentJobId)
      : undefined;
  const isElectedActiveJob = Boolean(
    !state.prison &&
      state.electionState?.heldOffice &&
      state.currentJobId &&
      (state.currentJobId === state.electionState.heldOffice.linkedJobId ||
        state.currentJobId.startsWith('elected_'))
  );
  const isAdult = state.age >= 18;
  const isEmployed = Boolean(state.currentJobId && !state.prison);
  const inMilitary = isMilitaryRole(activeJob);
  const inPolitics =
    isElectedActiveJob ||
    isPoliticalRole(activeJob) ||
    Boolean(state.electionState?.heldOffice) ||
    (state.senateChamberState?.billsPassedCount ?? 0) > 0;
  const hasCampaignOrOffice =
    Boolean(state.electionState?.activeCampaign) || Boolean(state.electionState?.heldOffice);
  const isUnderworld =
    UNDERWORLD_FACTIONS.has(state.factionId) ||
    isUnderworldRole(activeJob) ||
    (state.galactic_heat ?? 0) >= 10 ||
    (state.criminalRecord ?? 0) > 0;
  const canTravel = state.age >= 14 && !state.prison;

  let salaryPct = 0;
  let taxCostPct = 0;
  let travelFarePct = 0;
  let annualHeatDelta = 0;
  let inquisitorScrutinyDelta = 0;
  let forceTrainingRiskDelta = 0;
  let moraleAnnualDelta = 0;
  let annualStipendDelta = 0;
  let campaignScandalRiskDelta = 0;

  const activeLaws: ActiveSenateLawImpactItem[] = [];
  let applicableCount = 0;

  for (const law of liveLaws) {
    const e = law.effects;
    const appliedPieces: string[] = [];

    if (e.salaryPct && isEmployed) {
      salaryPct += e.salaryPct;
      appliedPieces.push(`${e.salaryPct > 0 ? '+' : ''}${Math.round(e.salaryPct * 100)}% Salary`);
    }
    if (e.militarySalaryPct && isEmployed && inMilitary) {
      salaryPct += e.militarySalaryPct;
      appliedPieces.push(
        `${e.militarySalaryPct > 0 ? '+' : ''}${Math.round(e.militarySalaryPct * 100)}% Military Pay`
      );
    }
    if (e.taxCostPct && isAdult && !state.prison) {
      taxCostPct += e.taxCostPct;
      appliedPieces.push(`${e.taxCostPct > 0 ? '+' : ''}${Math.round(e.taxCostPct * 100)}% Taxes/Living`);
    }
    if (e.travelFarePct && canTravel) {
      travelFarePct += e.travelFarePct;
      appliedPieces.push(
        `${e.travelFarePct > 0 ? '+' : ''}${Math.round(e.travelFarePct * 100)}% Travel Fares`
      );
    }
    if (e.annualHeatDelta && !state.prison) {
      annualHeatDelta += e.annualHeatDelta;
      appliedPieces.push(`${e.annualHeatDelta > 0 ? '+' : ''}${e.annualHeatDelta}/yr Heat`);
    }
    if (e.underworldHeatDelta && !state.prison && isUnderworld) {
      annualHeatDelta += e.underworldHeatDelta;
      appliedPieces.push(
        `${e.underworldHeatDelta > 0 ? '+' : ''}${e.underworldHeatDelta}/yr Underworld Heat`
      );
    }
    if (e.inquisitorScrutinyDelta && state.forceSensitive && !state.prison) {
      inquisitorScrutinyDelta += e.inquisitorScrutinyDelta;
      appliedPieces.push(
        `${e.inquisitorScrutinyDelta > 0 ? '+' : ''}${e.inquisitorScrutinyDelta}/yr Scrutiny`
      );
    }
    if (e.forceTrainingRiskDelta && state.forceSensitive && !state.prison) {
      forceTrainingRiskDelta += e.forceTrainingRiskDelta;
      appliedPieces.push(
        `${e.forceTrainingRiskDelta > 0 ? '+' : ''}${e.forceTrainingRiskDelta}% Force Risk`
      );
    }
    if (e.annualStipendDelta && !state.prison && inPolitics) {
      annualStipendDelta += e.annualStipendDelta;
      appliedPieces.push(`+${e.annualStipendDelta.toLocaleString()} cr/yr Stipend`);
    }
    if (e.campaignScandalRiskDelta && hasCampaignOrOffice) {
      campaignScandalRiskDelta += e.campaignScandalRiskDelta;
      appliedPieces.push(
        `${e.campaignScandalRiskDelta > 0 ? '+' : ''}${e.campaignScandalRiskDelta}% Scandal Risk`
      );
    }
    if (e.moraleAnnualDelta && !state.prison) {
      moraleAnnualDelta += e.moraleAnnualDelta;
      appliedPieces.push(
        `${e.moraleAnnualDelta > 0 ? '+' : ''}${e.moraleAnnualDelta}/yr Morale`
      );
    }

    const appliesToPlayer = appliedPieces.length > 0;
    if (appliesToPlayer) applicableCount += 1;

    activeLaws.push({
      law,
      yearsRemaining: Math.max(1, law.expiresYear - state.currentYear),
      appliesToPlayer,
      applicabilityNote: appliesToPlayer
        ? `Affecting you: ${appliedPieces.join(' · ')}`
        : `Active galaxy-wide (${law.appliesToLabel}) — minimal direct impact on your current role`,
    });
  }

  salaryPct = clamp(Number(salaryPct.toFixed(4)), -0.25, 0.35);
  taxCostPct = clamp(Number(taxCostPct.toFixed(4)), -0.3, 0.35);
  travelFarePct = clamp(Number(travelFarePct.toFixed(4)), -0.35, 0.35);
  campaignScandalRiskDelta = clamp(campaignScandalRiskDelta, -18, 18);
  forceTrainingRiskDelta = clamp(forceTrainingRiskDelta, -18, 18);

  const highlights: string[] = [];
  if (salaryPct !== 0) {
    highlights.push(`${salaryPct > 0 ? '+' : ''}${Math.round(salaryPct * 100)}% Salary`);
  }
  if (taxCostPct !== 0) {
    highlights.push(`${taxCostPct > 0 ? '+' : ''}${Math.round(taxCostPct * 100)}% Taxes & Living`);
  }
  if (travelFarePct !== 0) {
    highlights.push(`${travelFarePct > 0 ? '+' : ''}${Math.round(travelFarePct * 100)}% Hyperlane Fares`);
  }
  if (annualStipendDelta !== 0) {
    highlights.push(`+${annualStipendDelta.toLocaleString()} cr/yr Law Stipend`);
  }
  if (annualHeatDelta !== 0) {
    highlights.push(`${annualHeatDelta > 0 ? '+' : ''}${annualHeatDelta}/yr Heat`);
  }
  if (inquisitorScrutinyDelta !== 0) {
    highlights.push(
      `${inquisitorScrutinyDelta > 0 ? '+' : ''}${inquisitorScrutinyDelta}/yr Force Scrutiny`
    );
  }
  if (forceTrainingRiskDelta !== 0) {
    highlights.push(
      `${forceTrainingRiskDelta > 0 ? '+' : ''}${forceTrainingRiskDelta}% Force Training Risk`
    );
  }
  if (campaignScandalRiskDelta !== 0) {
    highlights.push(
      `${campaignScandalRiskDelta > 0 ? '+' : ''}${campaignScandalRiskDelta}% Scandal Risk`
    );
  }
  if (moraleAnnualDelta !== 0) {
    highlights.push(`${moraleAnnualDelta > 0 ? '+' : ''}${moraleAnnualDelta}/yr Morale`);
  }

  return {
    activeLaws,
    applicableCount,
    salaryPct,
    taxCostPct,
    travelFarePct,
    annualHeatDelta,
    inquisitorScrutinyDelta,
    forceTrainingRiskDelta,
    moraleAnnualDelta,
    annualStipendDelta,
    campaignScandalRiskDelta,
    highlights,
  };
}

/**
 * Expires sunsetting Senate statutes at the turn of a new galactic year and emits Chronicle notices.
 */
export function tickActiveSenateLawsOnAgeUp(
  state: CharacterState,
  nextYear: number,
  nextAge: number
): {
  senateChamberState: SenateChamberState | undefined;
  expiredChronicleEntries: ChronicleEntry[];
} {
  const existing = state.senateChamberState;
  if (!existing?.activeLaws || existing.activeLaws.length === 0) {
    return { senateChamberState: existing, expiredChronicleEntries: [] };
  }
  const remaining: EnactedSenateLaw[] = [];
  const expiredChronicleEntries: ChronicleEntry[] = [];
  for (const law of existing.activeLaws) {
    if (nextYear >= law.expiresYear) {
      expiredChronicleEntries.push({
        id: `chr_law_sunset_${nextYear}_${law.id}`,
        year: nextYear,
        age: nextAge,
        type: 'faction',
        title: `Statute Sunset: ${law.title}`,
        body: `The ${law.durationYears}-year statutory term of "${law.title}" (${law.effectSummary}) has expired in ${law.chamberName}.`,
      });
    } else {
      remaining.push(law);
    }
  }
  if (expiredChronicleEntries.length === 0) {
    return { senateChamberState: existing, expiredChronicleEntries: [] };
  }
  return {
    senateChamberState: {
      ...existing,
      activeLaws: remaining,
    },
    expiredChronicleEntries,
  };
}

export function getChamberTitleForEra(state: CharacterState): string {
  if (state.galacticState?.timelineMode === 'divergent' && state.galacticState.activeAlternateEra) {
    return `${state.galacticState.activeAlternateEra.name} High Council`;
  }
  if (state.eraId === 'dawn_of_jedi' || state.eraId === 'dawn_of_the_jedi') {
    return 'Je’daii Council of Masters & Tythonian Assembly';
  }
  if (state.eraId === 'old_republic' || state.eraId === 'mandalorian_wars') {
    return 'Old Republic Senate Rotunda';
  }
  if (
    state.eraId === 'reign_of_empire' ||
    state.eraId === 'reign_of_the_empire' ||
    state.factionId.includes('empire')
  ) {
    return 'Imperial Senate & Council of Moffs';
  }
  if (state.eraId === 'rise_of_first_order' || state.eraId === 'rise_of_the_first_order') {
    return 'Hosnian & Resistance High Command Assembly';
  }
  if (state.eraId === 'new_republic' || state.eraId === 'new_jedi_order') {
    return 'New Republic Galactic Senate';
  }
  return 'Galactic Republic Senate Rotunda';
}

function generateActiveBillForYear(
  state: CharacterState,
  offset = 0
): SenateBillRecord {
  const seed = Math.abs(state.currentYear * 31 + state.age * 17 + offset * 13);
  const tpl = SENATE_BILLS_POOL[seed % SENATE_BILLS_POOL.length];
  const variance = (seed % 15) - 7;
  return {
    id: `bill_${Math.abs(state.currentYear)}_${tpl.idSuffix}_${offset}`,
    title: tpl.title,
    chamberName: getChamberTitleForEra(state),
    category: tpl.category,
    sponsorFactionId: state.factionId,
    summary: tpl.summary,
    supportPct: clamp(tpl.baseSupportPct + variance, 25, 72),
    playerStance: 'aye',
    lobbyActionsThisBill: 0,
    introducedYear: state.currentYear,
    ayeEffectSummary: tpl.ayeEffectSummary,
    nayEffectSummary: tpl.nayEffectSummary,
    ayeLawSummary: `${tpl.ayeLaw.title} (${tpl.ayeLaw.durationYears} yrs): ${tpl.ayeLaw.effectSummary}`,
    nayLawSummary: `${tpl.nayLaw.title} (${tpl.nayLaw.durationYears} yrs): ${tpl.nayLaw.effectSummary}`,
  };
}

export function ensureSenateChamberState(
  state: CharacterState,
  catalog?: GameCatalog
): SenateChamberState {
  void catalog;
  const existing = state.senateChamberState;
  if (existing && existing.activeBill) {
    const tpl = findBillTemplateForRecord(existing.activeBill);
    return {
      ...existing,
      activeLaws: existing.activeLaws ?? [],
      activeBill: {
        ...existing.activeBill,
        chamberName: getChamberTitleForEra(state),
        ayeLawSummary:
          existing.activeBill.ayeLawSummary ??
          (tpl
            ? `${tpl.ayeLaw.title} (${tpl.ayeLaw.durationYears} yrs): ${tpl.ayeLaw.effectSummary}`
            : undefined),
        nayLawSummary:
          existing.activeBill.nayLawSummary ??
          (tpl
            ? `${tpl.nayLaw.title} (${tpl.nayLaw.durationYears} yrs): ${tpl.nayLaw.effectSummary}`
            : undefined),
      },
    };
  }
  return {
    activeBill: generateActiveBillForYear(state, existing?.history.length ?? 0),
    billsPassedCount: existing?.billsPassedCount ?? 0,
    billsDefeatedCount: existing?.billsDefeatedCount ?? 0,
    annualSenateStipendBonus: existing?.annualSenateStipendBonus ?? 0,
    history: existing?.history ?? [],
    activeLaws: existing?.activeLaws ?? [],
  };
}

export interface SenateLobbyActionResult {
  state: CharacterState;
  success: boolean;
  message: string;
}

export function executeSenateLobbyAction(
  state: CharacterState,
  actionId: SenateLobbyActionId,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): SenateLobbyActionResult {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  if (state.prison) {
    return {
      state,
      success: false,
      message: 'Cannot lobby or vote on the Senate floor while imprisoned.',
    };
  }
  const senateGate = checkSenateFloorDutyAccess(state, catalog);
  if (!senateGate.allowed) {
    return { state, success: false, message: senateGate.reason! };
  }
  const chamber = ensureSenateChamberState(state, catalog);
  const bill = chamber.activeBill!;

  if (actionId === 'toggle_stance') {
    const nextStance: 'aye' | 'nay' = bill.playerStance === 'aye' ? 'nay' : 'aye';
    const nextChamber: SenateChamberState = {
      ...chamber,
      activeBill: {
        ...bill,
        playerStance: nextStance,
      },
    };
    return {
      state: {
        ...state,
        senateChamberState: nextChamber,
      },
      success: true,
      message: `Switched your floor whip position to ${nextStance === 'aye' ? 'SUPPORT (AYE)' : 'OPPOSE (NAY)'} on "${bill.title}".`,
    };
  }

  if (actionId === 'bribe_bloc' && state.credits < 3500) {
    return {
      state,
      success: false,
      message: 'Requires 3,500 cr to fund Corporate Sector patronage.',
    };
  }

  const senateApSpend = spendActionPoint(state, `senate:${actionId}`, 1);
  if (!senateApSpend.allowed) {
    return {
      state,
      success: false,
      message: senateApSpend.message ?? 'No annual actions remaining. Advance to the next year first.',
    };
  }
  const senateMult = senateApSpend.multiplier;
  state = senateApSpend.state;

  const dir = bill.playerStance === 'aye' ? 1 : -1;

  if (actionId === 'persuade_delegation') {
    const swing = Math.round(
      11 + (state.stats.charisma + state.stats.intellect) * 0.06 + rng() * 4
    );
    const nextSupport = clamp(bill.supportPct + dir * swing, 5, 96);
    const nextChamber: SenateChamberState = {
      ...chamber,
      activeBill: {
        ...bill,
        supportPct: nextSupport,
        lobbyActionsThisBill: bill.lobbyActionsThisBill + 1,
      },
    };
    const msg = `Your floor address persuaded key Core and Mid-Rim delegations, shifting chamber support by ${dir > 0 ? `+${swing}%` : `-${swing}%`} to ${nextSupport}% Aye (+2 Charisma, +6 Promotion Merit).`;
    return {
      state: {
        ...state,
        promotionMerit: clamp((state.promotionMerit ?? 0) + scaleRewardByMultiplier(6, senateMult), 0, 100),
        stats: {
          ...state.stats,
          charisma: clamp(state.stats.charisma + scaleRewardByMultiplier(2, senateMult), 0, 100),
        },
        senateChamberState: nextChamber,
        chronicle: [
          {
            id: `chr_sen_persuade_${state.currentYear}_${bill.lobbyActionsThisBill}`,
            year: state.currentYear,
            age: state.age,
            type: 'faction',
            title: 'Senate Rotunda Floor Speech',
            body: msg,
          },
          ...state.chronicle,
        ],
      },
      success: true,
      message: msg,
    };
  }

  if (actionId === 'bribe_bloc') {
    const bribeCost = 3500;
    if (state.credits < bribeCost) {
      return {
        state,
        success: false,
        message: `Requires ${bribeCost.toLocaleString()} cr to fund Corporate Sector patronage.`,
      };
    }
    const swing = Math.round(17 + rng() * 6);
    const nextSupport = clamp(bill.supportPct + dir * swing, 5, 96);
    const nextChamber: SenateChamberState = {
      ...chamber,
      activeBill: {
        ...bill,
        supportPct: nextSupport,
        lobbyActionsThisBill: bill.lobbyActionsThisBill + 1,
      },
    };
    const msg = `You funneled ${bribeCost.toLocaleString()} cr in Trade Federation & Corporate Sector patronage, swinging votes by ${dir > 0 ? `+${swing}%` : `-${swing}%`} to ${nextSupport}% Aye (+8 Political Corruption).`;
    return {
      state: {
        ...state,
        credits: state.credits - bribeCost,
        politicalCorruption: clamp(state.politicalCorruption + 8, 0, 100),
        senateChamberState: nextChamber,
        chronicle: [
          {
            id: `chr_sen_bribe_${state.currentYear}_${bill.lobbyActionsThisBill}`,
            year: state.currentYear,
            age: state.age,
            type: 'faction',
            title: 'Senate Backroom Patronage',
            body: msg,
          },
          ...state.chronicle,
        ],
      },
      success: true,
      message: msg,
    };
  }

  if (actionId === 'coerce_rivals') {
    const leverageScore = Math.max(state.stats.combat, state.forceLevel);
    const swing = Math.round(16 + leverageScore * 0.08 + rng() * 5);
    const nextSupport = clamp(bill.supportPct + dir * swing, 5, 96);
    const nextChamber: SenateChamberState = {
      ...chamber,
      activeBill: {
        ...bill,
        supportPct: nextSupport,
        lobbyActionsThisBill: bill.lobbyActionsThisBill + 1,
      },
    };
    const methodLabel =
      state.forceSensitive && state.forceLevel >= 35
        ? 'subtle Force mind tricks and blackmail holos'
        : 'compromised intelligence dossiers and security pressure';
    const msg = `Using ${methodLabel}, you pressured wavering senators into line, shifting support by ${dir > 0 ? `+${swing}%` : `-${swing}%`} to ${nextSupport}% Aye (+6 Galactic Heat).`;
    return {
      state: {
        ...state,
        galactic_heat: clamp((state.galactic_heat ?? 0) + 6, 0, 100),
        senateChamberState: nextChamber,
        chronicle: [
          {
            id: `chr_sen_coerce_${state.currentYear}_${bill.lobbyActionsThisBill}`,
            year: state.currentYear,
            age: state.age,
            type: 'faction',
            title: 'Senate Opposition Coerced',
            body: msg,
          },
          ...state.chronicle,
        ],
      },
      success: true,
      message: msg,
    };
  }

  if (actionId === 'call_roll_vote') {
    const rankBias = (state.highestRankTier ?? 1) * 0.6 * dir;
    const finalSupport = clamp(
      Math.round(bill.supportPct + rankBias + (rng() * 6 - 3)),
      3,
      98
    );
    const passed = finalSupport >= 51;
    const playerWon =
      (passed && bill.playerStance === 'aye') ||
      (!passed && bill.playerStance === 'nay');

    const nextHistory = [
      {
        billId: bill.id,
        title: bill.title,
        year: state.currentYear,
        passed,
        finalSupportPct: finalSupport,
        playerStance: bill.playerStance,
        playerWonVote: playerWon,
      },
      ...chamber.history,
    ].slice(0, 12);

    const nextBill = generateActiveBillForYear(state, nextHistory.length + 1);

    let nextCredits = state.credits;
    let nextRep = state.factionRep[state.factionId] ?? 0;
    let nextMerit = state.promotionMerit ?? 0;
    let nextStipend = chamber.annualSenateStipendBonus;
    let nextHeat = state.galactic_heat ?? 0;
    let nextStats = { ...state.stats };
    let nextFp = state.forcePathState ? { ...state.forcePathState } : undefined;

    if (playerWon) {
      const payout =
        bill.category === 'superproject' && passed
          ? 12000
          : bill.category === 'taxation'
            ? 10000
            : 8000;
      nextCredits += payout;
      nextRep = clamp(nextRep + 12, -100, 100);
      nextMerit = clamp(nextMerit + 14, 0, 100);
      nextStipend += 600;
      nextStats.charisma = clamp(nextStats.charisma + 3, 0, 100);
      if (bill.category === 'military' && passed) {
        nextStats.combat = clamp(nextStats.combat + 4, 0, 100);
      }
      if (bill.category === 'taxation' && !passed) {
        nextHeat = clamp(nextHeat - 12, 0, 100);
      }
      if (bill.category === 'force_oversight' && !passed && nextFp) {
        nextFp.inquisitorScrutiny = clamp(nextFp.inquisitorScrutiny - 25, 0, 100);
      }
    } else {
      nextStats.morale = clamp(nextStats.morale - 4, 0, 100);
      nextMerit = clamp(nextMerit + 3, 0, 100);
    }

    const tpl = findBillTemplateForRecord(bill);
    const chosenLawTpl = tpl ? (passed ? tpl.ayeLaw : tpl.nayLaw) : null;
    const enactedLaw: EnactedSenateLaw | null = chosenLawTpl
      ? {
          id: `law_${Math.abs(state.currentYear)}_${chosenLawTpl.lawKey}`,
          lawKey: chosenLawTpl.lawKey,
          title: chosenLawTpl.title,
          chamberName: bill.chamberName,
          source: 'senate_floor',
          category: bill.category,
          enactedYear: state.currentYear,
          expiresYear: state.currentYear + chosenLawTpl.durationYears,
          durationYears: chosenLawTpl.durationYears,
          scope: chosenLawTpl.scope,
          appliesToLabel: chosenLawTpl.appliesToLabel,
          effectSummary: chosenLawTpl.effectSummary,
          effects: { ...chosenLawTpl.effects },
        }
      : null;

    const existingActiveLaws = (chamber.activeLaws ?? []).filter(
      (l) => l.expiresYear > state.currentYear && (!enactedLaw || l.lawKey !== enactedLaw.lawKey)
    );
    const nextActiveLaws = enactedLaw
      ? [enactedLaw, ...existingActiveLaws].slice(0, 6)
      : existingActiveLaws;

    const nextChamber: SenateChamberState = {
      activeBill: nextBill,
      billsPassedCount: chamber.billsPassedCount + (passed ? 1 : 0),
      billsDefeatedCount: chamber.billsDefeatedCount + (passed ? 0 : 1),
      annualSenateStipendBonus: nextStipend,
      history: nextHistory,
      activeLaws: nextActiveLaws,
    };

    const outcomeVerb = passed ? 'PASSED' : 'WAS DEFEATED';
    const lawClause = enactedLaw
      ? ` Enacted Law (${enactedLaw.durationYears} yrs): ${enactedLaw.title} — ${enactedLaw.effectSummary}.`
      : '';
    const msg = playerWon
      ? `Roll Call Vote Complete: "${bill.title}" ${outcomeVerb} (${finalSupport}% Aye)! Your floor coalition triumphed (+8,000–12,000 cr grant, +600 cr/yr Senate stipend, +12 Faction Rep, +14 Promotion Merit).${lawClause}`
      : `Roll Call Vote Complete: "${bill.title}" ${outcomeVerb} (${finalSupport}% Aye), going against your ${bill.playerStance.toUpperCase()} whip position.${lawClause}`;

    let nextState: CharacterState = {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      galactic_heat: nextHeat,
      promotionMerit: nextMerit,
      stats: nextStats,
      factionRep: {
        ...state.factionRep,
        [state.factionId]: nextRep,
      },
      forcePathState: nextFp ?? state.forcePathState,
      senateChamberState: nextChamber,
      chronicle: [
        {
          id: `chr_sen_vote_${state.currentYear}_${bill.id}`,
          year: state.currentYear,
          age: state.age,
          type: playerWon ? 'milestone' : 'faction',
          title: `Senate Roll Call: ${bill.title} (${passed ? 'Passed' : 'Defeated'})`,
          body: msg,
        },
        ...state.chronicle,
      ],
    };

    if (enactedLaw) {
      nextState = recordGameplayDivergenceSignal(
        nextState,
        {
          kind: 'legislation_enacted',
          lawTitle: enactedLaw.title,
          lawKey: enactedLaw.lawKey,
        },
        catalog
      );
    }

    return {
      state: nextState,
      success: playerWon,
      message: msg,
    };
  }

  return { state, success: false, message: 'Unknown Senate floor action.' };
}
