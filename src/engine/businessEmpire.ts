import {getBusinessTierFromJobId} from './businessCareer';
export {getBusinessTierFromJobId} from './businessCareer';
import {regionalCausesAt} from './regionalCauses';
import {verifiedCareerStation} from './careerStationCore';
import {siteExposure} from './economicExposure';
import { difficultyPolicy } from './difficulty';
import { lifeDecisionBusy } from './lifeAvailability';
import { MAX_GOV_CONTRACT_PAYOUT,businessTenderBranchId,tenderOperatingProof,applyCompanyOperations, companyCashAction, quoteCompanyOperations, restoreBusinessTreasury, treasuryOf, type BusinessOperatingReceipt, type BusinessTreasuryState, type BusinessTender,type BusinessTenderOutcome } from './businessTreasury';
import { computeVenueAnnualNetProfit, getCompanyVenues, venueCapacityForTier } from './venuePortfolio';
import { getCurrentPlanet, getPlanetById, getJobById } from './catalogIndex';
import { checkCompanyManagementAccess, isJobAgeEligible } from './ageAndRoleGates';
import { planetEconomy } from './regions';
import { hasActionPoints, isOutOfActions, spendActionPoint } from './actionPoints';
import { prependChronicle } from './chronicle/entries';
import { clamp, extractDynastySurname, makeLogId } from './enginePrimitives';
import {
  BUSINESS_DIVIDEND_POLICIES,
  BUSINESS_EXECUTIVES,
  BUSINESS_INDUSTRIES,
  BUSINESS_PERKS,
  BUSINESS_PERK_CATEGORIES,
  BUSINESS_PR_CAMPAIGNS,
  BUSINESS_RIVALS,
  type BusinessDividendPolicyDef,
  type BusinessExecutiveDef,
  type BusinessIndustryDef,
  type BusinessPerkDef,
  type BusinessPerkEffects,
  type BusinessPrCampaignDef,
  type BusinessRivalDef,
} from './businessEmpireCatalog';
import modulesLore from '../data/galactic_modules_lore.json';
import type {
  BusinessBranchRecord,
  BusinessDividendPolicyId,
  BusinessEmpireState,
  BusinessHistoryPoint,
  BusinessIndustryId,
  CharacterState,
  ChronicleEntry,
  GameCatalog,
} from './types';

export {
  BUSINESS_DIVIDEND_POLICIES,
  BUSINESS_EXECUTIVES,
  BUSINESS_INDUSTRIES,
  BUSINESS_PERKS,
  BUSINESS_PERK_CATEGORIES,
  BUSINESS_PR_CAMPAIGNS,
  BUSINESS_RIVALS,
};
export type {
  BusinessDividendPolicyDef,
  BusinessExecutiveDef,
  BusinessIndustryDef,
  BusinessPerkDef,
  BusinessPerkEffects,
  BusinessPrCampaignDef,
  BusinessRivalDef,
};

export const BUSINESS_IPO_MIN_TIER = 10;
const MAX_HISTORY_POINTS = 60;
const MIN_VALUATION_MULTIPLIER = 0.85;
const MAX_VALUATION_MULTIPLIER = 2.0;
const MAX_IPO_PROCEEDS = 1_500_000;

export interface BusinessStageMeta {
  tier: number;
  stageLabel: string;
  maxStaff: number;
  maxBranches: number;
  hireBatchSize: number;
  hireBatchCost: number;
  branchOpenCost: number;
  expansionDriveCost: number;
}

const STAGE_TABLE: readonly Omit<BusinessStageMeta, 'tier'>[] = [
  { stageLabel: 'Solo Shop', maxStaff: 1, maxBranches: 1, hireBatchSize: 1, hireBatchCost: 0, branchOpenCost: 0, expansionDriveCost: 250 },
  { stageLabel: 'Small Firm', maxStaff: 5, maxBranches: 1, hireBatchSize: 2, hireBatchCost: 1200, branchOpenCost: 0, expansionDriveCost: 600 },
  { stageLabel: 'Small Firm', maxStaff: 15, maxBranches: 1, hireBatchSize: 5, hireBatchCost: 3000, branchOpenCost: 0, expansionDriveCost: 1200 },
  { stageLabel: 'Small Firm', maxStaff: 40, maxBranches: 2, hireBatchSize: 10, hireBatchCost: 6500, branchOpenCost: 12000, expansionDriveCost: 2400 },
  { stageLabel: 'Planetary Enterprise', maxStaff: 120, maxBranches: 3, hireBatchSize: 25, hireBatchCost: 14000, branchOpenCost: 22000, expansionDriveCost: 4500 },
  { stageLabel: 'Planetary Enterprise', maxStaff: 350, maxBranches: 4, hireBatchSize: 60, hireBatchCost: 26000, branchOpenCost: 38000, expansionDriveCost: 7500 },
  { stageLabel: 'Planetary Enterprise', maxStaff: 900, maxBranches: 5, hireBatchSize: 150, hireBatchCost: 48000, branchOpenCost: 60000, expansionDriveCost: 12000 },
  { stageLabel: 'Sector Conglomerate', maxStaff: 2500, maxBranches: 7, hireBatchSize: 400, hireBatchCost: 85000, branchOpenCost: 95000, expansionDriveCost: 20000 },
  { stageLabel: 'Sector Conglomerate', maxStaff: 6000, maxBranches: 9, hireBatchSize: 1000, hireBatchCost: 140000, branchOpenCost: 145000, expansionDriveCost: 32000 },
  { stageLabel: 'Public Corporation', maxStaff: 12000, maxBranches: 11, hireBatchSize: 2000, hireBatchCost: 210000, branchOpenCost: 220000, expansionDriveCost: 48000 },
  { stageLabel: 'Public Corporation', maxStaff: 18000, maxBranches: 12, hireBatchSize: 3000, hireBatchCost: 280000, branchOpenCost: 300000, expansionDriveCost: 65000 },
  { stageLabel: 'Public Corporation', maxStaff: 26000, maxBranches: 13, hireBatchSize: 4000, hireBatchCost: 360000, branchOpenCost: 400000, expansionDriveCost: 85000 },
  { stageLabel: 'Public Corporation', maxStaff: 35000, maxBranches: 15, hireBatchSize: 5000, hireBatchCost: 450000, branchOpenCost: 520000, expansionDriveCost: 110000 },
  { stageLabel: 'Public Corporation', maxStaff: 45000, maxBranches: 16, hireBatchSize: 6000, hireBatchCost: 550000, branchOpenCost: 660000, expansionDriveCost: 140000 },
  { stageLabel: 'Galactic Megacorporation', maxStaff: 75000, maxBranches: 18, hireBatchSize: 10000, hireBatchCost: 700000, branchOpenCost: 850000, expansionDriveCost: 180000 },
  { stageLabel: 'Galactic Megacorporation', maxStaff: 105000, maxBranches: 20, hireBatchSize: 15000, hireBatchCost: 850000, branchOpenCost: 1100000, expansionDriveCost: 230000 },
  { stageLabel: 'Galactic Megacorporation', maxStaff: 135000, maxBranches: 22, hireBatchSize: 15000, hireBatchCost: 1000000, branchOpenCost: 1400000, expansionDriveCost: 290000 },
  { stageLabel: 'Galactic Megacorporation', maxStaff: 170000, maxBranches: 25, hireBatchSize: 20000, hireBatchCost: 1200000, branchOpenCost: 1750000, expansionDriveCost: 360000 },
  { stageLabel: 'Galactic Megacorporation', maxStaff: 210000, maxBranches: 27, hireBatchSize: 20000, hireBatchCost: 1450000, branchOpenCost: 2200000, expansionDriveCost: 450000 },
  { stageLabel: 'Galactic Megacorporation', maxStaff: 250000, maxBranches: 30, hireBatchSize: 25000, hireBatchCost: 1750000, branchOpenCost: 2750000, expansionDriveCost: 550000 },
];

/** A company is acquired through the career ladder or succession, not a settings action. */
export function checkBusinessEmpireAccess(state: CharacterState, catalog: GameCatalog, advanced = false): string | null {
  if(lifeDecisionBusy(state)||state.pendingProceduralEvent)return 'Resolve the pending decision before managing a company.';
  const gate = checkCompanyManagementAccess(state, advanced || (state.businessEmpire?.peakTier ?? 0) >= 4);
  if (!gate.allowed) return gate.reason;
  if(state.businessEmpire&&treasuryOf(state.businessEmpire).quarantined)return 'Company treasury is invalid and quarantined; restore a valid backup before financial actions.';
  if (state.businessEmpire) return null;
  const job = getJobById(catalog, state.currentJobId);
  if (!job || !getBusinessTierFromJobId(job.id) || !isJobAgeEligible(state.age, job))
    return 'Found a Solo Shop through Careers before managing a company.';
  return null;
}

/** A branch earns where it operates, not wherever its owner happens to travel. */
function companySiteFactor(state:CharacterState,catalog:GameCatalog,id:string){
  return clamp(planetEconomy(state,catalog,id).business-(state.sandboxRules?.challenge!=null&&(state.activeSieges??[]).some(v=>v.planetId===id)?10:0),-35,30);
}
export function getCompanyMarketAdjustment(state: CharacterState, catalog: GameCatalog, planetIds: readonly string[]): number {
  if (!planetIds.length) return 0;
  const total = planetIds.reduce((sum,id)=>sum+companySiteFactor(state,catalog,id),0);
  return Math.round(total / planetIds.length);
}

function careerMerit(state: CharacterState, reward: number): number {
  return getBusinessTierFromJobId(state.currentJobId) ? reward : 0;
}

export function getBusinessIndustryById(id: BusinessIndustryId | string | undefined): BusinessIndustryDef {
  return BUSINESS_INDUSTRIES.find((item) => item.id === id) ?? BUSINESS_INDUSTRIES[0];
}

export function getBusinessDividendPolicyById(
  id: BusinessDividendPolicyId | string | undefined
): BusinessDividendPolicyDef {
  return BUSINESS_DIVIDEND_POLICIES.find((p) => p.id === id) ?? BUSINESS_DIVIDEND_POLICIES[1];
}

export function getBusinessStageMeta(tier: number): BusinessStageMeta {
  const safeTier = clamp(Math.round(tier || 1), 1, 20);
  return {
    tier: safeTier,
    ...STAGE_TABLE[safeTier - 1],
  };
}

export function deriveCompanyTicker(companyName: string): string {
  const words = companyName
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'VENT';
  if (words.length === 1) return words[0].slice(0, 4).padEnd(3, 'X');
  const initials = words.map((w) => w[0]).join('');
  if (initials.length >= 3) return initials.slice(0, 4);
  return (initials + words[0].slice(1)).slice(0, 4);
}

interface AggregatedCompanyBonuses {
  revenueBonusPct: number;
  valuationBonusPct: number;
  branchBonusPct: number;
  dividendRateBonus: number;
  costDiscountPct: number;
  taxReliefPct: number;
  annualCompoundingPct: number;
  annualHealthDelta: number;
  annualMoraleDelta: number;
  annualRepDelta: number;
  annualHeatDelta: number;
  annualIntellectDelta: number;
  annualCharismaDelta: number;
  driveMeritBonus: number;
}

function aggregateCompanyBonuses(emp: BusinessEmpireState): AggregatedCompanyBonuses {
  const policy = getBusinessDividendPolicyById(emp.dividendPolicy);
  const acc: AggregatedCompanyBonuses = {
    revenueBonusPct: 0,
    valuationBonusPct: 0,
    branchBonusPct: 0,
    dividendRateBonus: 0,
    costDiscountPct: 0,
    taxReliefPct: 0,
    annualCompoundingPct: policy.annualCompoundingPct,
    annualHealthDelta: 0,
    annualMoraleDelta: 0,
    annualRepDelta: 0,
    annualHeatDelta: 0,
    annualIntellectDelta: 0,
    annualCharismaDelta: 0,
    driveMeritBonus: 0,
  };

  const applyEffects = (fx: BusinessPerkEffects) => {
    acc.revenueBonusPct += fx.revenueBonusPct ?? 0;
    acc.valuationBonusPct += fx.valuationBonusPct ?? 0;
    acc.branchBonusPct += fx.branchBonusPct ?? 0;
    acc.dividendRateBonus += fx.dividendRateBonus ?? 0;
    acc.costDiscountPct += fx.costDiscountPct ?? 0;
    acc.taxReliefPct += fx.taxReliefPct ?? 0;
    acc.annualCompoundingPct += fx.annualCompoundingPct ?? 0;
    acc.annualHealthDelta += fx.annualHealthDelta ?? 0;
    acc.annualMoraleDelta += fx.annualMoraleDelta ?? 0;
    acc.annualRepDelta += fx.annualRepDelta ?? 0;
    acc.annualHeatDelta += fx.annualHeatDelta ?? 0;
    acc.annualIntellectDelta += fx.annualIntellectDelta ?? 0;
    acc.annualCharismaDelta += fx.annualCharismaDelta ?? 0;
    acc.driveMeritBonus += fx.driveMeritBonus ?? 0;
  };

  for (const perkId of emp.unlockedPerkIds ?? []) {
    const perk = BUSINESS_PERKS.find((p) => p.id === perkId);
    if (perk) applyEffects(perk.effects);
  }
  for (const execId of emp.hiredExecutiveIds ?? []) {
    const exec = BUSINESS_EXECUTIVES.find((e) => e.id === execId);
    if (exec) applyEffects(exec.effects);
  }
  for (const rivalId of emp.acquiredRivalIds ?? []) {
    const rival = BUSINESS_RIVALS.find((r) => r.id === rivalId);
    if (rival) {
      acc.revenueBonusPct += rival.revenueBonusPct;
      acc.valuationBonusPct += rival.valuationBonusPct;
    }
  }

  acc.revenueBonusPct = clamp(acc.revenueBonusPct, 0, 85);
  acc.valuationBonusPct = clamp(acc.valuationBonusPct, 0, 75);
  acc.branchBonusPct = clamp(acc.branchBonusPct, 0, 12);
  acc.dividendRateBonus = clampFloat(acc.dividendRateBonus, 0, 0.1);
  acc.costDiscountPct = clamp(acc.costDiscountPct, 0, 22);
  acc.taxReliefPct = clampFloat(acc.taxReliefPct, 0, 0.06);
  acc.annualCompoundingPct = clampFloat(acc.annualCompoundingPct, -1.5, 4.5);
  acc.annualHealthDelta = clamp(acc.annualHealthDelta, 0, 2);
  acc.annualMoraleDelta = clamp(acc.annualMoraleDelta, 0, 3);
  acc.annualRepDelta = clamp(acc.annualRepDelta, 0, 2);
  acc.annualHeatDelta = clamp(acc.annualHeatDelta, -3, 0);
  acc.annualIntellectDelta = clamp(acc.annualIntellectDelta, 0, 1);
  acc.annualCharismaDelta = clamp(acc.annualCharismaDelta, 0, 1);
  return acc;
}

function clampFloat(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function companyAuthorityKey(emp: BusinessEmpireState): string {
  return emp.charterId ?? `legacy-company:${emp.foundedYear}`;
}

export function buildDefaultBusinessEmpireState(
  state: CharacterState,
  catalog: GameCatalog
): BusinessEmpireState {
  const surname = state.dynastyName?.trim() || extractDynastySurname(state.name || 'Founder');
  const companyName = `${surname} Solo Trade`;
  const planet = getCurrentPlanet(state, catalog);
  const planetId = planet?.id ?? state.currentPlanetId ?? 'coruscant';
  const planetName = planet?.name ?? state.homeworld ?? 'Coruscant';
  const activeJob=getJobById(catalog,state.currentJobId);
  const currentTier = Math.max(1,activeJob&&isJobAgeEligible(state.age,activeJob)?getBusinessTierFromJobId(activeJob.id):0);

  const charterId=`company:${state.id}:${state.currentYear}:${state.chronicle[0]?.id??"first"}`.slice(0,250);
  return {
    charterId,treasury:{version:1,charterId,cash:0,arrears:0,contributed:0,returnedCapital:0},
    companyName,
    ticker: deriveCompanyTicker(companyName),
    industryId: 'logistics',
    foundedYear: state.currentYear,
    peakTier: currentTier,
    staffCount: 1,
    branches: [
      {
        planetId,
        planetName,
        openedYear: state.currentYear,
        isHeadquarters: true,
      },
    ],
    isPublic: false,
    founderEquityPct: 100,
    valuationMultiplier: 1,
    sharePrice: 0,
    peakValuation: 0,
    lifetimeDividends: 0,
    milestonesLogged: [],
    dividendPolicy: 'balanced',
    unlockedPerkIds: [],
    hiredExecutiveIds: [],
    acquiredRivalIds: [],
    history: [],
  };
}

export function ensureBusinessEmpireState(
  state: CharacterState,
  catalog: GameCatalog
): BusinessEmpireState {
  if (state.businessEmpire) {
    const activeJob = getJobById(catalog, state.currentJobId);
    const activeTier = activeJob && isJobAgeEligible(state.age, activeJob) ? getBusinessTierFromJobId(activeJob.id) : 0;
    const peakTier = Math.max(1, state.businessEmpire.peakTier || 1, activeTier);
    return {
      ...state.businessEmpire,
      peakTier,
      staffCount: Math.max(1, Math.round(state.businessEmpire.staffCount || 1)),
      founderEquityPct: clamp(Math.round(state.businessEmpire.founderEquityPct ?? 100), 1, 100),
      valuationMultiplier: Math.max(0.5, Number(state.businessEmpire.valuationMultiplier || 1)),
      dividendPolicy: state.businessEmpire.dividendPolicy ?? 'balanced',
      unlockedPerkIds: state.businessEmpire.unlockedPerkIds ?? [],
      hiredExecutiveIds: state.businessEmpire.hiredExecutiveIds ?? [],
      acquiredRivalIds: state.businessEmpire.acquiredRivalIds ?? [],
      history: state.businessEmpire.history ?? [],
      branches:
        state.businessEmpire.branches && state.businessEmpire.branches.length > 0
          ? state.businessEmpire.branches
          : buildDefaultBusinessEmpireState(state, catalog).branches,
    };
  }
  return buildDefaultBusinessEmpireState(state, catalog);
}

export interface BusinessEmpireSnapshot {
  tier: number;
  activeCareerTier: number;
  stageLabel: string;
  industry: BusinessIndustryDef;
  dividendPolicy: BusinessDividendPolicyDef;
  effectiveDividendRate: number;
  annualCompoundingPct: number;
  costDiscountPct: number;
  taxReliefPct: number;
  staffCount: number;
  maxStaff: number;
  branchCount: number;
  maxBranches: number;
  hireBatchSize: number;
  hireBatchCost: number;
  branchOpenCost: number;
  expansionDriveCost: number;
  driveMeritReward: number;
  nextBranchPlanetId: string | null;
  nextBranchPlanetName: string | null;
  marketAdjustmentPct: number;
  annualRevenue: number;
  annualOperatingCost: number;
  /** Paid from company receipts before profit/dividends. */
  annualManagementCompensation:number;
  annualOwnerCompensation:number;
  managementCompensationTarget:number;
  annualOperatingLoss:number;
  annualNetProfit: number;
  treasury: BusinessTreasuryState & {net:number};
  operatingReceipt: BusinessOperatingReceipt;
  profitMarginPct: number;
  heatMarginPenaltyPct: number;
  annualDividend: number;
  valuation: number;
  sharePrice: number;
  isPublic: boolean;
  founderEquityPct: number;
  canHire: boolean;
  hireLockedReason: string | null;
  canOpenBranch: boolean;
  branchLockedReason: string | null;
  canLaunchIPO: boolean;
  ipoLockedReason: string | null;
  ipoProceedsEstimate: number;
  canBuyback: boolean;
  buybackCost: number;
  canRunExpansionDrive: boolean;
  canRunPrCampaign: boolean;
  canRunGovernmentContract: boolean;
  governmentContract:BusinessGovernmentContractPreview;
  contractsFulfilled: number;
  venueSynergyPct: number;
  venueCount:number;
  maxVenues:number;
  annualVenueNetProfit:number;
  annualVenueEventReceipts:number;
  unlockedPerkCount: number;
  hiredExecutiveCount: number;
  acquiredRivalCount: number;
  history: BusinessHistoryPoint[];
}

export interface BusinessGovernmentContractPreview {
  agencyName: string;
  deliverable: string;
  payout: number;
  meritReward: number;
  repReward: number;
  cloutReward: number;
  minTier: number;
  canFulfill: boolean;
  lockedReason: string | null;
  phase:'bid'|'delivery';cost:number;contractId?:string;dueYear?:number;charterId:string;ownerId:string;year:number;planetId:string;
  route:string;branchId?:string;controllerId?:string;currentPlanetId:string;companyCash:number;companyArrears:number;actionsRemaining:number;operationYear?:number;readiness:string;netMargin:number;canWithdraw:boolean;withdrawReason:string|null;
}

function findNextBranchPlanet(
  state: CharacterState,
  emp: BusinessEmpireState,
  catalog: GameCatalog
): { id: string; name: string } | null {
  const existingIds = new Set(emp.branches.map((b) => b.planetId));
  const current = getCurrentPlanet(state, catalog);
  if (current && !existingIds.has(current.id)) {
    return { id: current.id, name: current.name };
  }
  for (const p of catalog.planets) {
    if (!existingIds.has(p.id)) {
      return { id: p.id, name: p.name };
    }
  }
  return null;
}

export function getPrCampaignCost(campaign: BusinessPrCampaignDef, tier: number): number {
  const safeTier = clamp(tier, 1, 20);
  return Math.round(campaign.baseCost * (1 + (safeTier - 1) * 0.45));
}

export function computeBusinessEmpireSnapshot(
  state: CharacterState,
  catalog: GameCatalog, settlementYear=state.currentYear+1,detained=!!state.prison
): BusinessEmpireSnapshot {
  const emp = ensureBusinessEmpireState(state, catalog);
  const activeJob = getJobById(catalog, state.currentJobId);
  const activeCareerTier = activeJob && isJobAgeEligible(state.age, activeJob) ? getBusinessTierFromJobId(activeJob.id) : 0;
  const tier = clamp(Math.max(1, activeCareerTier, emp.peakTier), 1, 20);
  const meta = getBusinessStageMeta(tier);
  const industry = getBusinessIndustryById(emp.industryId);
  const dividendPolicy = getBusinessDividendPolicyById(emp.dividendPolicy);
  const bonuses = aggregateCompanyBonuses(emp);

  const branchCount = Math.max(1, emp.branches.length);
  const staffCount = Math.max(1, emp.staffCount);
  const companyVenues=getCompanyVenues(state,catalog);
  const venueSynergyCount = Math.min(6,companyVenues.length);
  const venueSynergyPct = venueSynergyCount * 3;
  const annualVenueNetProfit=companyVenues.reduce((sum,v)=>sum+computeVenueAnnualNetProfit(v,state,catalog),0);
  const annualVenueEventReceipts=companyVenues.reduce((sum,v)=>sum+(v.lastEventYear===state.currentYear?Math.max(0,v.lastEventNetProfit??0):0),0);
  const totalVenueReceipts=annualVenueNetProfit+annualVenueEventReceipts;

  // Realistic corporate overhead: base operations, payroll scale, branch upkeep, C-suite retainers, public compliance, and Galactic Heat scrutiny
  const baseOverheadRatio = 0.46;
  const staffPayrollDrag = Math.log10(staffCount) * 0.025;
  const branchOverheadDrag = Math.min(0.14, Math.sqrt(Math.max(0, branchCount - 1)) * 0.024);
  const execOverheadDrag = (emp.hiredExecutiveIds?.length ?? 0) * 0.015;
  const publicComplianceDrag = emp.isPublic ? 0.04 : 0;
  const heat = Math.max(0, state.galactic_heat ?? 0);
  const heatMarginPenaltyPct = heat > 25 ? Math.min(25, Math.round((heat - 25) * 0.35)) : 0;
  const overheadRatio = clampFloat(
    baseOverheadRatio +
      staffPayrollDrag +
      branchOverheadDrag +
      execOverheadDrag +
      publicComplianceDrag +
      heatMarginPenaltyPct / 100,
    0.44,
    0.84
  );
  // Tier-based labor generates operating receipts; management wages come out
  // of company receipts rather than being paid by a separate imaginary employer.
  const operatingJob=activeCareerTier>0?activeJob:catalog.jobs.find(j=>
    j.era.includes(state.eraId)&&getBusinessTierFromJobId(j.id)===tier);
  const managementCompensationTarget=Math.max(0,operatingJob?.salary??0);
  const baseTierRevenue = Math.round(900 * Math.pow(tier, 1.72));
  const staffFactor = 1 + Math.log10(staffCount) * 0.28;
  const perBranchCurve = 0.28 + bonuses.branchBonusPct / 100;
  const branchFactor = 1 + Math.sqrt(Math.max(0, branchCount - 1)) * perBranchCurve;
  const revenueUpgradeMult = 1 + bonuses.revenueBonusPct / 100;
  const safeValMult = clampFloat(
    emp.valuationMultiplier,
    MIN_VALUATION_MULTIPLIER,
    MAX_VALUATION_MULTIPLIER
  );
  const marketAdjustmentPct = getCompanyMarketAdjustment(state, catalog, emp.branches.map(b => b.planetId));
  const baselineRevenue = Math.round(
    baseTierRevenue *
      industry.revenueMult *
      staffFactor *
      branchFactor *
      (1 + venueSynergyPct / 100) *
      revenueUpgradeMult *
      safeValMult
      +managementCompensationTarget/(1-overheadRatio)
  );

  const coreRevenue = Math.round(baselineRevenue * (1 + marketAdjustmentPct / 100));
  // Venue proceeds are already net of site operating costs; recognize them once
  // as net receipts inside the company, never as personal asset income.
  const annualRevenue=coreRevenue+totalVenueReceipts;

  const nonManagementOperatingCost=Math.round((baselineRevenue*0.65+coreRevenue*0.35)*overheadRatio);
  // Founder wages and distributions are transfers from the same actual company reserve.
  const treasury=treasuryOf(emp);
  const effectiveDividendRate = clampFloat(dividendPolicy.payoutRate + bonuses.dividendRateBonus,0.15,0.55);
  const ownerActive=activeCareerTier>0&&!detained&&state.alive;
  const managementTarget=managementCompensationTarget;
  const quotedOperation=quoteCompanyOperations(emp,settlementYear,{revenue:annualRevenue,ownerWageRevenue:coreRevenue+annualVenueNetProfit,operatingCost:nonManagementOperatingCost,
    managementTarget,ownerPayFactor:difficultyPolicy(state).wage,ownerActive,canDistribute:!detained&&checkCompanyManagementAccess({...state,prison:null},tier>=4).allowed,
    dividendRate:effectiveDividendRate,equityPct:emp.founderEquityPct});
  const marketSites=emp.branches.flatMap(b=>siteExposure(state,catalog,b.planetId,'business',companySiteFactor(state,catalog,b.planetId),1/Math.max(1,emp.branches.length)));
  const operatingReceipt={...quotedOperation,...(marketSites.length&&!treasury.quarantined?{marketSites}:{})};
  const annualManagementCompensation=Math.abs(operatingReceipt.lines.find(l=>l.source==='management-pay')?.cashDelta??0);
  const annualOwnerCompensation=operatingReceipt.ownerCompensation;
  const annualOperatingCost=nonManagementOperatingCost+(ownerActive?annualManagementCompensation:managementTarget);
  const annualOperatingLoss=Math.max(0,annualOperatingCost-annualRevenue);
  const annualNetProfit=Math.max(0,annualRevenue-annualOperatingCost);
  const profitMarginPct=Math.round(((annualNetProfit-annualOperatingLoss)/Math.max(1,annualRevenue))*100);
  const valuationUpgradeMult=1+bonuses.valuationBonusPct/100;
  const valuation=Math.round(annualNetProfit*(emp.isPublic?7.5:5.0)*industry.valuationMult*valuationUpgradeMult);
  const annualDividend=operatingReceipt.ownerDividend;
  const sharePrice = emp.isPublic ? Math.max(10, Math.round(valuation / 50000)) : 0;
  const ipoProceedsEstimate = Math.min(MAX_IPO_PROCEEDS, Math.round(valuation * 0.22));

  const costFactor = 1 - bonuses.costDiscountPct / 100;
  const hireBatchCost = Math.round(meta.hireBatchCost * costFactor);
  const branchOpenCost = Math.round(meta.branchOpenCost * costFactor);
  const buybackCost = Math.max(100, Math.round(valuation * 0.065 * costFactor));

  const remainingStaffCapacity = Math.max(0, meta.maxStaff - staffCount);
  const hireBatchSize = Math.min(meta.hireBatchSize, Math.max(1, remainingStaffCapacity));

  const basicLock = checkBusinessEmpireAccess(state, catalog) ?? (treasury.arrears>0?'Settle company arrears before discretionary expansion.':null);
  const advancedLock = checkBusinessEmpireAccess(state, catalog, true) ?? (treasury.arrears>0?'Settle company arrears before discretionary expansion.':null);
  let hireLockedReason: string | null = basicLock;
  if (!hireLockedReason && tier < 2) {
    hireLockedReason = 'Promote to Tier 2 (Micro-Shop Proprietor) to hire your first staff.';
  } else if (!hireLockedReason && staffCount >= meta.maxStaff) {
    hireLockedReason =
      tier >= 20
        ? 'Megacorporation global workforce at full capacity.'
        : `At Tier ${tier} headcount cap (${meta.maxStaff.toLocaleString()}). Promote to expand.`;
  }

  const nextBranch = findNextBranchPlanet(state, emp, catalog);
  let branchLockedReason: string | null = advancedLock;
  if (!branchLockedReason && tier < 4) {
    branchLockedReason = 'Promote to Tier 4 (Local Firm) to open planetary branches.';
  } else if (!branchLockedReason && branchCount >= meta.maxBranches) {
    branchLockedReason =
      tier >= 20
        ? 'Maximum 30 galactic regional branches established.'
        : `At Tier ${tier} branch cap (${meta.maxBranches}). Promote to expand off-world.`;
  } else if (!branchLockedReason && !nextBranch) {
    branchLockedReason = 'Branches already operate on every charted world.';
  }

  let ipoLockedReason: string | null = advancedLock;
  if (!ipoLockedReason && emp.isPublic) {
    ipoLockedReason = `Listed on the Galactic Exchange as $${emp.ticker}.`;
  } else if (!ipoLockedReason && annualNetProfit <= 0) {
    ipoLockedReason = 'A profitable year is required to launch an IPO.';
  } else if (!ipoLockedReason && tier < BUSINESS_IPO_MIN_TIER) {
    ipoLockedReason = `Unlocks at Tier ${BUSINESS_IPO_MIN_TIER} (Pre-IPO Holding Group Chairman).`;
  }

  const canRunExpansionDrive = !basicLock && treasury.cash>=meta.expansionDriveCost && !isOutOfActions(state) && emp.lastDriveYear !== state.currentYear;
  const canRunPrCampaign = !advancedLock && emp.lastPrCampaignYear !== state.currentYear;
  const governmentContract=quoteBusinessTender(state,catalog,emp,tier,annualNetProfit,annualManagementCompensation,annualOperatingLoss);
  const canRunGovernmentContract=governmentContract.canFulfill;
  const contractsFulfilled = Math.max(0, Math.round(emp.contractsFulfilled ?? 0));

  const existingHistory = emp.history ?? [];
  const currentPoint: BusinessHistoryPoint = {
    year: state.currentYear,
    age: state.age,
    tier,
    revenue: annualRevenue,
    dividend: annualDividend,
    branches: branchCount,
    staff: staffCount,
    valuation,
    sharePrice,
  };
  const history =
    existingHistory.length === 0
      ? [currentPoint]
      : existingHistory[existingHistory.length - 1].year === state.currentYear
        ? [...existingHistory.slice(0, -1), currentPoint]
        : [...existingHistory, currentPoint].slice(-MAX_HISTORY_POINTS);

  return {
    tier,
    activeCareerTier,
    stageLabel: meta.stageLabel,
    industry,
    dividendPolicy,
    effectiveDividendRate,
    annualCompoundingPct: bonuses.annualCompoundingPct,
    costDiscountPct: bonuses.costDiscountPct,
    taxReliefPct: bonuses.taxReliefPct,
    staffCount,
    maxStaff: meta.maxStaff,
    branchCount,
    maxBranches: meta.maxBranches,
    hireBatchSize,
    hireBatchCost,
    branchOpenCost,
    expansionDriveCost: meta.expansionDriveCost,
    driveMeritReward: careerMerit(state, 14 + bonuses.driveMeritBonus),
    nextBranchPlanetId: nextBranch?.id ?? null,
    nextBranchPlanetName: nextBranch?.name ?? null,
    marketAdjustmentPct,
    annualRevenue,
    annualOperatingCost,annualManagementCompensation,annualOwnerCompensation,managementCompensationTarget,annualOperatingLoss,
    annualNetProfit,
    treasury:{...treasury,net:treasury.cash-treasury.arrears},operatingReceipt,
    profitMarginPct,
    heatMarginPenaltyPct,
    annualDividend,
    valuation,
    sharePrice,
    isPublic: emp.isPublic,
    founderEquityPct: emp.founderEquityPct,
    canHire: hireLockedReason === null,
    hireLockedReason,
    canOpenBranch: branchLockedReason === null,
    branchLockedReason,
    canLaunchIPO: ipoLockedReason === null,
    ipoLockedReason,
    ipoProceedsEstimate,
    canBuyback: !advancedLock && emp.isPublic && emp.founderEquityPct < 100,
    buybackCost,
    canRunExpansionDrive,
    canRunPrCampaign,
    canRunGovernmentContract,governmentContract,
    contractsFulfilled,
    venueSynergyPct,
    venueCount:companyVenues.length,
    maxVenues:venueCapacityForTier(tier),
    annualVenueNetProfit,
    annualVenueEventReceipts,
    unlockedPerkCount: (emp.unlockedPerkIds ?? []).length,
    hiredExecutiveCount: (emp.hiredExecutiveIds ?? []).length,
    acquiredRivalCount: (emp.acquiredRivalIds ?? []).length,
    history,
  };
}

export interface BusinessEmpireAnnualEffects {
  annualDividend: number;
  taxReliefPct: number;
  annualHealthDelta: number;
  annualMoraleDelta: number;
  annualHeatDelta: number;
  annualRepDelta: number;
  annualIntellectDelta: number;
  annualCharismaDelta: number;
  annualCompoundingPct: number;
}

const ZERO_ANNUAL_EFFECTS: BusinessEmpireAnnualEffects = {
  annualDividend: 0,
  taxReliefPct: 0,
  annualHealthDelta: 0,
  annualMoraleDelta: 0,
  annualHeatDelta: 0,
  annualRepDelta: 0,
  annualIntellectDelta: 0,
  annualCharismaDelta: 0,
  annualCompoundingPct: 0,
};

export function getBusinessEmpireAnnualEffects(
  state: CharacterState,
  catalog: GameCatalog
): BusinessEmpireAnnualEffects {
  if (!state.businessEmpire || treasuryOf(state.businessEmpire).quarantined || !checkCompanyManagementAccess(state, state.businessEmpire.peakTier >= 4).allowed) return ZERO_ANNUAL_EFFECTS;
  const emp = ensureBusinessEmpireState(state, catalog);
  const snap = computeBusinessEmpireSnapshot(state, catalog);
  const bonuses = aggregateCompanyBonuses(emp);
  if(snap.operatingReceipt.closingArrears>0)return ZERO_ANNUAL_EFFECTS;
  return {
    annualDividend: snap.annualDividend,
    taxReliefPct: bonuses.taxReliefPct,
    annualHealthDelta: bonuses.annualHealthDelta,
    annualMoraleDelta: bonuses.annualMoraleDelta,
    annualHeatDelta: bonuses.annualHeatDelta,
    annualRepDelta: bonuses.annualRepDelta,
    annualIntellectDelta: bonuses.annualIntellectDelta,
    annualCharismaDelta: bonuses.annualCharismaDelta,
    annualCompoundingPct: bonuses.annualCompoundingPct,
  };
}

export function settleQuotedBusinessOperatingYear(state:CharacterState,receipt:BusinessOperatingReceipt|undefined,opening?:BusinessEmpireState):BusinessEmpireState|undefined{
 const emp=state.businessEmpire??opening;if(!emp||!receipt)return emp;
 return applyCompanyOperations(emp,receipt);
}
export function getBusinessEmpireAnnualDividend(
  state: CharacterState,
  catalog: GameCatalog
): number {
  if (!state.businessEmpire || !checkCompanyManagementAccess(state, state.businessEmpire.peakTier >= 4).allowed) return 0;
  return computeBusinessEmpireSnapshot(state, catalog).annualDividend;
}

export interface BusinessActionResult {
  state: CharacterState;
  success: boolean;
  message: string;
}

export interface BusinessTransferQuote {kind:'contribute'|'return-capital'|'pay-arrears';amount:number;maxAmount:number;apCost:1;eligible:boolean;reason?:string;charterId:string;ownerId:string;year:number}
export function quoteBusinessTransfer(state:CharacterState,catalog:GameCatalog,kind:BusinessTransferQuote['kind'],amount:number):BusinessTransferQuote{
 const emp=ensureBusinessEmpireState(state,catalog),b=treasuryOf(emp),snap=computeBusinessEmpireSnapshot(state,catalog);
 const safety=Math.max(250,Math.round(snap.annualOperatingCost*.20));
 const maxAmount=kind==='contribute'?Math.max(0,Math.floor(state.credits)):kind==='pay-arrears'?Math.min(b.cash,b.arrears):
  emp.isPublic||b.arrears>0?0:Math.max(0,Math.min(b.contributed-b.returnedCapital,b.cash-safety));
 const reason=checkBusinessEmpireAccess(state,catalog)??(!state.businessEmpire?'No active company.':
  !['contribute','return-capital','pay-arrears'].includes(kind)?'Unknown transfer.':!Number.isSafeInteger(amount)||amount<=0?'Choose a positive whole-credit amount.':
  amount>maxAmount?kind==='contribute'?'Insufficient personal cash.':kind==='pay-arrears'?'Payment cannot exceed reserve cash or company arrears.':'Only documented unreturned private capital above the operating buffer can be returned.':
  !hasActionPoints(state,1)?'Requires one annual action.':undefined);
 return {kind,amount,maxAmount,apCost:1,eligible:!reason,reason:reason??undefined,charterId:b.charterId,ownerId:state.id,year:state.currentYear};
}
export function transferBusinessCapital(state:CharacterState,catalog:GameCatalog,kind:BusinessTransferQuote['kind'],amount:number,expected?:BusinessTransferQuote):BusinessActionResult{
 const q=quoteBusinessTransfer(state,catalog,kind,amount);
 if(!q.eligible||expected&&JSON.stringify(expected)!==JSON.stringify(q))return {state,success:false,message:q.reason??'Transfer quote changed; review before proceeding.'};
 const ap=spendActionPoint(state,'company_capital');if(!ap.allowed)return {state,success:false,message:ap.message};
 const incoming=kind==='contribute',repay=kind==='pay-arrears',householdDelta=incoming?-amount:repay?0:amount,emp=companyCashAction(ensureBusinessEmpireState(state,catalog),state.currentYear,kind,incoming?'Personal capital contribution':repay?'Company arrears payment':'Return of documented owner capital',incoming?amount:-amount,householdDelta,repay?-amount:0);
 const updated=emp;
 const credits=state.credits+householdDelta,message=incoming?'Contributed '+amount.toLocaleString()+' cr to company reserve.':repay?'Paid '+amount.toLocaleString()+' cr company arrears from company cash.':'Returned '+amount.toLocaleString()+' cr of documented personal capital.';
 return {state:{...ap.state,credits,peakCredits:Math.max(state.peakCredits,credits),businessEmpire:updated,chronicle:prependChronicle({id:makeLogId('company_capital',state.currentYear,state.age,state.chronicle.length+1),year:state.currentYear,age:state.age,type:'career',title:'Company capital transfer',body:message},state.chronicle)},success:true,message};
}
function upsertHistoryPoint(
  history: BusinessHistoryPoint[] | undefined,
  point: BusinessHistoryPoint
): BusinessHistoryPoint[] {
  const list = Array.isArray(history) ? [...history] : [];
  if (list.length > 0 && list[list.length - 1].year === point.year) {
    list[list.length - 1] = point;
  } else {
    list.push(point);
  }
  return list.slice(-MAX_HISTORY_POINTS);
}

function finalizeEmpSnapshot(
  state: CharacterState,
  nextEmp: BusinessEmpireState,
  catalog: GameCatalog
): { emp: BusinessEmpireState; snap: BusinessEmpireSnapshot } {
  const snap = computeBusinessEmpireSnapshot({ ...state, businessEmpire: nextEmp }, catalog);
  const updatedEmp: BusinessEmpireState = {
    ...nextEmp,
    sharePrice: snap.sharePrice,
    peakValuation: Math.max(nextEmp.peakValuation, snap.valuation),
    history: upsertHistoryPoint(nextEmp.history, {
      year: state.currentYear,
      age: state.age,
      tier: snap.tier,
      revenue: snap.annualRevenue,
      dividend: snap.annualDividend,
      branches: snap.branchCount,
      staff: snap.staffCount,
      valuation: snap.valuation,
      sharePrice: snap.sharePrice,
    }),
  };
  return { emp: updatedEmp, snap };
}

/** Rebuild HQ financial telemetry after venue acquisition, transfer or management. */
export function refreshBusinessEmpirePortfolio(state:CharacterState,catalog:GameCatalog):CharacterState {
  if(!state.businessEmpire)return state;
  const {emp}=finalizeEmpSnapshot(state,ensureBusinessEmpireState(state,catalog),catalog);
  return {...state,businessEmpire:emp};
}

export function renameBusinessEmpire(
  state: CharacterState,
  catalog: GameCatalog,
  rawName: string,
  customTicker?: string
): BusinessActionResult {
  // Branding an existing lawful charter is cosmetic. A pending board review
  // must keep targeting that same charter, while all financial commands remain locked.
  const existing=state.businessEmpire;
  const gate=existing?checkCompanyManagementAccess(state,(existing.peakTier??0)>=4):undefined;
  const lock=existing?(gate?.allowed?(treasuryOf(existing).quarantined?'Company treasury is invalid and quarantined; restore a valid backup.':null):gate?.reason):checkBusinessEmpireAccess(state,catalog);
  if (lock) return { state, success: false, message: lock };
  const cleaned = rawName.trim().slice(0, 42);
  if (cleaned.length < 2) {
    return { state, success: false, message: 'Enter a company name of at least 2 characters.' };
  }
  const emp = existing??ensureBusinessEmpireState(state, catalog);
  const ticker = customTicker?.trim()
    ? customTicker.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) || deriveCompanyTicker(cleaned)
    : deriveCompanyTicker(cleaned);

  const nextEmp: BusinessEmpireState = {
    ...emp,
    companyName: cleaned,
    ticker,
  };
  const entry: ChronicleEntry = {
    id: makeLogId('biz_rename', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Corporate Charter: ${cleaned}`,
    body: `Registered your venture under the name "${cleaned}" (${emp.isPublic ? `$${ticker}` : `private code ${ticker}`}).`,
  };
  return {
    success: true,
    message: `Company chartered as "${cleaned}" (${ticker}).`,
    state: {
      ...state,
      businessEmpire: nextEmp,
      storySaga: state.storySaga && {...state.storySaga,threads:state.storySaga.threads.map(thread=>thread.source==='business' && thread.link===emp.ticker ? {...thread,link:ticker}:thread)},
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function setBusinessIndustry(
  state: CharacterState,
  catalog: GameCatalog,
  industryId: BusinessIndustryId
): BusinessActionResult {
  const lock = checkBusinessEmpireAccess(state, catalog);
  if (lock) return { state, success: false, message: lock };
  const industry = getBusinessIndustryById(industryId);
  const emp = ensureBusinessEmpireState(state, catalog);
  if (emp.industryId === industry.id && state.businessEmpire) {
    return { state, success: true, message: `${emp.companyName} already operates in ${industry.name}.` };
  }
  const { emp: updatedEmp } = finalizeEmpSnapshot(
    state,
    { ...emp, industryId: industry.id },
    catalog
  );
  const entry: ChronicleEntry = {
    id: makeLogId('biz_ind', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Sector Focus: ${industry.name}`,
    body: `${emp.companyName} aligned operations around ${industry.name} (×${industry.revenueMult.toFixed(2)} revenue, ×${industry.valuationMult.toFixed(2)} valuation).`,
  };
  return {
    success: true,
    message: `Aligned ${emp.companyName} to ${industry.name}.`,
    state: {
      ...state,
      businessEmpire: updatedEmp,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function setBusinessDividendPolicy(
  state: CharacterState,
  catalog: GameCatalog,
  policyId: BusinessDividendPolicyId
): BusinessActionResult {
  const lock = checkBusinessEmpireAccess(state, catalog);
  if (lock) return { state, success: false, message: lock };
  const policy = getBusinessDividendPolicyById(policyId);
  const emp = ensureBusinessEmpireState(state, catalog);
  if (emp.dividendPolicy === policy.id && state.businessEmpire) {
    return { state, success: true, message: `${emp.companyName} is already set to ${policy.label}.` };
  }
  const { emp: updatedEmp, snap } = finalizeEmpSnapshot(
    state,
    { ...emp, dividendPolicy: policy.id },
    catalog
  );
  const entry: ChronicleEntry = {
    id: makeLogId('biz_divpol', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `${emp.companyName}: Dividend Policy → ${policy.label}`,
    body: `Set payout policy to ${policy.label} (${Math.round(snap.effectiveDividendRate * 100)}% cash dividend, +${snap.annualCompoundingPct.toFixed(1)}%/yr compounding). Projected annual dividend: +${snap.annualDividend.toLocaleString()} cr.`,
  };
  return {
    success: true,
    message: `Dividend policy set to ${policy.label} (+${snap.annualDividend.toLocaleString()} cr/yr).`,
    state: {
      ...state,
      businessEmpire: updatedEmp,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function unlockBusinessPerk(
  state: CharacterState,
  catalog: GameCatalog,
  perkId: string
): BusinessActionResult {
  const lock = checkBusinessEmpireAccess(state, catalog, true);
  if (lock) return { state, success: false, message: lock };
  const perk = BUSINESS_PERKS.find((p) => p.id === perkId);
  if (!perk) {
    return { state, success: false, message: 'Unknown company perk.' };
  }
  const emp = ensureBusinessEmpireState(state, catalog);
  const snap = computeBusinessEmpireSnapshot({ ...state, businessEmpire: emp }, catalog);
  if ((emp.unlockedPerkIds ?? []).includes(perk.id)) {
    return { state, success: false, message: `${perk.name} is already unlocked.` };
  }
  if (snap.tier < perk.minTier) {
    return {
      state,
      success: false,
      message: `Reach Tier ${perk.minTier} to unlock ${perk.name}.`,
    };
  }
  if (treasuryOf(emp).arrears>0 || treasuryOf(emp).cash < perk.cost) {
    return {
      state,
      success: false,
      message: `Company reserve needs ${perk.cost.toLocaleString()} cr to unlock ${perk.name}.`,
    };
  }

  const { emp: updatedEmp } = finalizeEmpSnapshot(
    state,
    {
      ...emp,
      unlockedPerkIds: [...(emp.unlockedPerkIds ?? []), perk.id],
    },
    catalog
  );
  const entry: ChronicleEntry = {
    id: makeLogId('biz_perk', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `${emp.companyName} Perk Unlocked: ${perk.name}`,
    body: `Invested ${perk.cost.toLocaleString()} cr in ${perk.name} (${perk.categoryLabel}). ${perk.summary}`,
  };
  return {
    success: true,
    message: `Unlocked ${perk.name}!`,
    state: {
      ...state,

      businessEmpire: companyCashAction(updatedEmp,state.currentYear,'perk','Company perk',-perk.cost),
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function hireBusinessExecutive(
  state: CharacterState,
  catalog: GameCatalog,
  execId: BusinessExecutiveDef['id']
): BusinessActionResult {
  const lock = checkBusinessEmpireAccess(state, catalog, true);
  if (lock) return { state, success: false, message: lock };
  const exec = BUSINESS_EXECUTIVES.find((e) => e.id === execId);
  if (!exec) {
    return { state, success: false, message: 'Unknown executive role.' };
  }
  const emp = ensureBusinessEmpireState(state, catalog);
  const snap = computeBusinessEmpireSnapshot({ ...state, businessEmpire: emp }, catalog);
  if ((emp.hiredExecutiveIds ?? []).includes(exec.id)) {
    return { state, success: false, message: `${exec.roleTitle} is already on your board.` };
  }
  if (snap.tier < exec.minTier) {
    return {
      state,
      success: false,
      message: `Reach Tier ${exec.minTier} to recruit a ${exec.roleTitle}.`,
    };
  }
  if (treasuryOf(emp).arrears>0 || treasuryOf(emp).cash < exec.hireCost) {
    return {
      state,
      success: false,
      message: `Company reserve needs ${exec.hireCost.toLocaleString()} cr retainer to recruit ${exec.roleTitle}.`,
    };
  }

  const { emp: updatedEmp } = finalizeEmpSnapshot(
    state,
    {
      ...emp,
      hiredExecutiveIds: [...(emp.hiredExecutiveIds ?? []), exec.id],
    },
    catalog
  );
  const nextHeat =
    exec.id === 'clo' ? clamp((state.galactic_heat ?? 0) - 5, 0, 100) : state.galactic_heat;
  const nextIntellect =
    exec.id === 'cto' ? clamp(state.stats.intellect + 2, 0, 100) : state.stats.intellect;

  const entry: ChronicleEntry = {
    id: makeLogId('biz_exec', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Appointed ${exec.roleTitle} (${exec.shortTitle})`,
    body: `Recruited a seasoned ${exec.roleTitle} to ${emp.companyName} for ${exec.hireCost.toLocaleString()} cr. ${exec.summary}`,
  };
  return {
    success: true,
    message: `Hired ${exec.roleTitle} (${exec.shortTitle})!`,
    state: {
      ...state,

      galactic_heat: nextHeat,
      stats: {
        ...state.stats,
        intellect: nextIntellect,
      },
      businessEmpire: companyCashAction(updatedEmp,state.currentYear,'executive','Executive retainer',-exec.hireCost),
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function acquireBusinessRival(
  state: CharacterState,
  catalog: GameCatalog,
  rivalId: string,
  mode: 'friendly' | 'hostile' = 'friendly'
): BusinessActionResult {
  const lock = checkBusinessEmpireAccess(state, catalog, true);
  if (lock) return { state, success: false, message: lock };
  const rival = BUSINESS_RIVALS.find((r) => r.id === rivalId);
  if (!rival) {
    return { state, success: false, message: 'Unknown acquisition target.' };
  }
  const emp = ensureBusinessEmpireState(state, catalog);
  const snap = computeBusinessEmpireSnapshot({ ...state, businessEmpire: emp }, catalog);
  if ((emp.acquiredRivalIds ?? []).includes(rival.id)) {
    return { state, success: false, message: `${rival.name} has already been acquired.` };
  }
  if (snap.tier < rival.minTier) {
    return {
      state,
      success: false,
      message: `Reach Tier ${rival.minTier} to acquire ${rival.name}.`,
    };
  }
  const effectiveCost =
    mode === 'hostile' ? Math.round(rival.buyoutCost * 0.8) : rival.buyoutCost;
  if (treasuryOf(emp).arrears>0 || treasuryOf(emp).cash < effectiveCost) {
    return {
      state,
      success: false,
      message: `Company reserve needs ${effectiveCost.toLocaleString()} cr for ${mode === 'hostile' ? 'a hostile takeover of' : 'a buyout of'} ${rival.name}.`,
    };
  }

  const nextStaff = Math.min(snap.maxStaff, emp.staffCount + rival.staffGain);
  const { emp: updatedEmp, snap: afterSnap } = finalizeEmpSnapshot(
    state,
    {
      ...emp,
      staffCount: nextStaff,
      acquiredRivalIds: [...(emp.acquiredRivalIds ?? []), rival.id],
    },
    catalog
  );
  const nextHeat =
    mode === 'hostile' ? clamp((state.galactic_heat ?? 0) + 8, 0, 100) : state.galactic_heat;
  const cloutGain = mode === 'hostile' ? 3 : 1;
  const nextTycoonEmpire = state.tycoonEmpire
    ? {
        ...state.tycoonEmpire,
        houseClout: state.tycoonEmpire.houseClout + cloutGain,
        totalAcquisitions: state.tycoonEmpire.totalAcquisitions + 1,
      }
    : {
        consortiumName: emp.companyName,
        acquiredSubsidiaryIds: [],
        ipoPublic: emp.isPublic,
        ancestralSeatPropertyId: null,
        ancestralSeatTier: 0 as const,
        houseClout: cloutGain,
        enactedCharterIds: [],
        alliedHouseIds: [],
        backedCandidatesCount: 0,
        totalAcquisitions: 1,
      };
  const entry: ChronicleEntry = {
    id: makeLogId('biz_buyout', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title:
      mode === 'hostile'
        ? `Hostile Takeover: Seized ${rival.name}`
        : `Friendly Buyout: Acquired ${rival.name}`,
    body: `${emp.companyName} ${mode === 'hostile' ? 'seized control of' : 'acquired'} ${rival.name} (${rival.sectorLabel}) for ${effectiveCost.toLocaleString()} cr, absorbing +${rival.staffGain.toLocaleString()} staff and permanently lifting revenue by +${rival.revenueBonusPct}%${mode === 'hostile' ? ' (+8 Galactic Heat, +3 House Clout)' : ' (+1 House Clout)'}. Valuation reached ${afterSnap.valuation.toLocaleString()} cr.`,
  };
  return {
    success: true,
    message: `${mode === 'hostile' ? 'Seized' : 'Acquired'} ${rival.name}! Valuation ${afterSnap.valuation.toLocaleString()} cr.`,
    state: {
      ...state,

      galactic_heat: nextHeat,
      promotionMerit: (state.promotionMerit ?? 0) + careerMerit(state, 18),
      tycoonEmpire: nextTycoonEmpire,
      businessEmpire: companyCashAction(updatedEmp,state.currentYear,'acquisition','Company acquisition',-effectiveCost),
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

const CONTRACT_DELIVERABLES: Record<BusinessIndustryId, string> = {
  logistics: 'Sector-wide hyperlane freight & supply convoy charter',
  droid_tech: 'Automated chassis & diagnostics fleet provisioning contract',
  hospitality: 'Diplomatic summit & orbital transit billeting contract',
  shipyards: 'Capital hull overhaul & hyperdrive refit tender',
  interstellar_finance: 'Planetary reconstruction bond & credit clearing mandate',
};

function actualTenderBranch(state:CharacterState,c:GameCatalog,planetId:string,year:number){
 const matches=Array.isArray(state.businessEmpire?.branches)?state.businessEmpire!.branches.filter(v=>v.planetId===planetId):[],branch=matches.length===1?matches[0]:undefined;
 return branch&&Number.isSafeInteger(branch.openedYear)&&branch.openedYear<=year&&branch.openedYear>=state.businessEmpire!.foundedYear&&getPlanetById(c,planetId)?branch:undefined;
}
function quoteBusinessTender(state:CharacterState,catalog:GameCatalog,emp:BusinessEmpireState,tier:number,annualNetProfit:number,annualManagementCompensation:number,annualOperatingLoss:number):BusinessGovernmentContractPreview{
 const b=treasuryOf(emp),t=b.tender,route=state.timeline?.id??state.id,planetId=t?.planetId??state.currentPlanetId;
 const agencies=modulesLore.boardroom.agenciesByEra as Record<string,{normal:string;emergency:string}>;
 const bidAgency=agencies[state.eraId]?.normal??'Sector Procurement Authority',bidDeliverable=CONTRACT_DELIVERABLES[emp.industryId]??CONTRACT_DELIVERABLES.logistics;
 const phase=t?'delivery':'bid',payout=t?.payout??(annualOperatingLoss>0?0:clamp(Math.round(annualNetProfit*.25+annualManagementCompensation*.10),0,MAX_GOV_CONTRACT_PAYOUT));
 const cost=t?.cost??Math.max(1,Math.round(payout*.35)),minTier=2;
 const access=checkBusinessEmpireAccess(state,catalog,true)??(!state.businessEmpire?'No actual charter is recorded.':null);
 const branch=actualTenderBranch(state,catalog,planetId,t?.year??state.currentYear);
 const branchId=branch?businessTenderBranchId(planetId,branch.openedYear,!!branch.isHeadquarters):undefined;
 const site=branch?planetEconomy(state,catalog,planetId):undefined;
 const physical=emp.industryId==='logistics'||emp.industryId==='shipyards'||emp.industryId==='droid_tech';
 const interruption=branch?regionalCausesAt(state,planetId).find(v=>v.source==='siege'||physical&&v.blockade):undefined;
 const proof=t&&tenderOperatingProof(t,b.lastAnnual,state.currentYear)?b.lastAnnual:undefined;
 const readiness=t?proof?'Company operating obligations paid '+proof.operatingPaid.toLocaleString()+'/'+proof.operatingDue.toLocaleString()+' cr in the settled delivery window.':'Delivery requires a completed operating year with suppliers and payroll fully paid, not projected receipts.':
   'Procurement is at risk until a completed operating year pays actual suppliers and payroll. Company reserve after procurement: '+Math.max(0,b.cash-cost).toLocaleString()+' cr.';
 const warning=interruption?' '+interruption.label+' currently disrupts the delivery site.':'';
 let lockedReason=access;
 if(!lockedReason&&isOutOfActions(state))lockedReason='Requires one annual action.';
 if(!lockedReason&&tier<minTier)lockedReason='Promote to Tier 2 to bid on sector government tenders.';
 if(!lockedReason&&b.arrears>0)lockedReason='Settle company operating arrears first.';
 if(!lockedReason&&!branch)lockedReason='Tender requires a unique recorded local company branch, not a projected site.';
 if(!lockedReason&&state.currentPlanetId!==planetId)lockedReason='Return to the actual tender location before delivery.';
 if(!lockedReason&&t){
  if(t.charterId!==b.charterId||t.ownerId!==state.id||t.eraId!==state.eraId||t.industryId!==emp.industryId)lockedReason='The original authorized owner, era and industry must still match.';
  else if(t.year<emp.foundedYear||emp.lastContractYear!==t.year||t.agencyName!==bidAgency||t.deliverable!==bidDeliverable||t.branchId!==undefined&&t.branchId!==branchId)lockedReason='Tender is missing its original accepted procurement, branch or canonical authority.';
  else if(t.controllerId!==undefined&&site?.controller!==t.controllerId)lockedReason='The original procurement authority no longer controls the site. Await lawful restoration or withdraw.';
  else if(state.currentYear<t.dueYear)lockedReason='Delivery evidence is due next year.';
  else if(state.currentYear>t.dueYear+1)lockedReason='Tender has expired.';
  else if(!proof)lockedReason='Complete an operating year with positive actual receipts and fully paid suppliers and payroll before delivery.';
  else if(interruption)lockedReason=interruption.label+' blocks this delivery. Await recovery or withdraw.';
 }else if(!lockedReason){
  if(payout<=cost||annualOperatingLoss>0)lockedReason='Stabilize operating finances before bidding.';
  else if(emp.lastContractYear===state.currentYear)lockedReason='Annual government tender already accepted this year.';
  else if(b.cash<cost)lockedReason='Company reserve cannot fund procurement.';
 }
 const withdrawReason=!t?'No active tender.':access??(t.ownerId!==state.id||t.charterId!==b.charterId?'Only the original authorized owner can withdraw this tender.':null);
 const job=getJobById(catalog,state.currentJobId),station=phase==='delivery'&&!lockedReason&&getBusinessTierFromJobId(job?.id)?verifiedCareerStation(state,catalog,job):undefined;
 return {agencyName:t?.agencyName??bidAgency,deliverable:t?.deliverable??bidDeliverable,payout,cost,phase,
  ...(t?{contractId:t.id,dueYear:t.dueYear}:{}),charterId:b.charterId,ownerId:state.id,year:state.currentYear,planetId,currentPlanetId:state.currentPlanetId,
  route,branchId,controllerId:t?.controllerId??site?.controller,companyCash:b.cash,companyArrears:b.arrears,actionsRemaining:state.actionsRemaining,operationYear:proof?.year,
  readiness:readiness+warning,netMargin:payout-cost,canWithdraw:withdrawReason===null,withdrawReason,
  meritReward:station?.employer.planetId===planetId?6:0,repReward:0,cloutReward:0,minTier,canFulfill:lockedReason===null,lockedReason};
}
export function getBusinessGovernmentContractPreview(state:CharacterState,catalog:GameCatalog):BusinessGovernmentContractPreview{
 return computeBusinessEmpireSnapshot(state,catalog).governmentContract;
}
function closeTenderWithoutPayment(book:BusinessTreasuryState,year:number,route:string,kind:'withdrawn'|'expired'):BusinessTreasuryState{
 const {tender,...rest}=book;
 if(!tender)return book;
 const outcome:BusinessTenderOutcome={tender,year,route,kind,payout:0,netMargin:-tender.cost};
 return {...rest,lastTenderOutcome:outcome};
}
export function withdrawBusinessGovernmentContract(state:CharacterState,catalog:GameCatalog,expected?:BusinessGovernmentContractPreview):BusinessActionResult{
 const preview=getBusinessGovernmentContractPreview(state,catalog);
 if(!preview.canWithdraw||expected&&JSON.stringify(expected)!==JSON.stringify(preview))return {state,success:false,message:preview.withdrawReason??'Tender quote changed; review before proceeding.'};
 const emp=state.businessEmpire!,book=treasuryOf(emp),t=book.tender!;
 const message='Withdrew the tender. The '+t.cost.toLocaleString()+' cr procurement remains a company expense; no proceeds or refund were earned.';
 return {success:true,message,state:{...state,businessEmpire:{...emp,lastContractYear:state.currentYear,treasury:closeTenderWithoutPayment(book,state.currentYear,preview.route,'withdrawn')},
  chronicle:prependChronicle({id:makeLogId('biz_tender_withdraw',state.currentYear,state.age,state.chronicle.length+1),year:state.currentYear,age:state.age,type:'career',title:'Tender withdrawn',body:message},state.chronicle)}};
}
export function runBusinessGovernmentContract(state:CharacterState,catalog:GameCatalog,expected?:BusinessGovernmentContractPreview):BusinessActionResult{
 const preview=getBusinessGovernmentContractPreview(state,catalog);
 if(!preview.canFulfill||expected&&JSON.stringify(expected)!==JSON.stringify(preview))return {state,success:false,message:preview.lockedReason??'Tender quote changed; review before proceeding.'};
 const emp=ensureBusinessEmpireState(state,catalog),b=treasuryOf(emp),ap=spendActionPoint(state,'company_tender');
 if(!ap.allowed)return {state,success:false,message:ap.message};
 const bidding=preview.phase==='bid';
 let nextEmp:BusinessEmpireState,message:string;
 if(bidding){
  const branch=actualTenderBranch(state,catalog,preview.planetId,state.currentYear);
  if(!branch||!preview.branchId||!preview.controllerId)return {state,success:false,message:'Tender branch or procurement authority could not be confirmed.'};
  const tenderId='tender/'+b.charterId+'/'+state.id+'/'+state.currentYear;
  const funded=companyCashAction(emp,state.currentYear,'tender-procurement','Procurement for accepted tender',-preview.cost,0,0,tenderId),book=treasuryOf(funded);
  const tender:BusinessTender={id:tenderId,charterId:b.charterId,ownerId:state.id,year:state.currentYear,dueYear:state.currentYear+1,planetId:preview.planetId,eraId:state.eraId,industryId:emp.industryId,agencyName:preview.agencyName,deliverable:preview.deliverable,cost:preview.cost,payout:preview.payout,procurementReceipt:book.lastAction!,sourceRoute:preview.route,branchId:preview.branchId,branchOpenedYear:branch.openedYear,controllerId:preview.controllerId};
  nextEmp={...funded,lastContractYear:state.currentYear,treasury:{...book,tender}};
  message='Funded '+preview.cost.toLocaleString()+' cr procurement from company reserve. Fully settle company operations and complete actual delivery next year for '+preview.payout.toLocaleString()+' cr. Procurement remains at risk until delivery.';
 }else{
  const t=b.tender;
  if(!t||!tenderOperatingProof(t,b.lastAnnual,state.currentYear))return {state,success:false,message:'Actual paid operating evidence is missing.'};
  const settled=companyCashAction(emp,state.currentYear,'tender-delivery','Delivered government tender proceeds',preview.payout,0,0,t.id),{tender:_,...book}=treasuryOf(settled);
  const outcome:BusinessTenderOutcome={tender:t,year:state.currentYear,route:preview.route,kind:'delivered',payout:preview.payout,netMargin:preview.netMargin,operatingReceipt:b.lastAnnual,deliveryReceipt:book.lastAction!};
  nextEmp={...settled,contractsFulfilled:(emp.contractsFulfilled??0)+1,lastContractYear:state.currentYear,treasury:{...book,lastTenderOutcome:outcome}};
  message='Delivered '+preview.deliverable+' after documented paid operations; '+preview.payout.toLocaleString()+' cr received by company, not household. Contract margin '+preview.netMargin.toLocaleString()+' cr before general overhead.';
 }
 return {success:true,message,state:{...ap.state,promotionMerit:(state.promotionMerit??0)+preview.meritReward,businessEmpire:nextEmp,
  chronicle:prependChronicle({id:makeLogId('biz_contract',state.currentYear,state.age,state.chronicle.length+1),year:state.currentYear,age:state.age,type:'career',title:preview.agencyName+(bidding?' Tender Accepted':' Tender Delivered'),body:message},state.chronicle)}};
}

export function runBusinessPrCampaign(
  state: CharacterState,
  catalog: GameCatalog,
  campaignId: BusinessPrCampaignDef['id']
): BusinessActionResult {
  const lock = checkBusinessEmpireAccess(state, catalog, true);
  if (lock) return { state, success: false, message: lock };
  const campaign = BUSINESS_PR_CAMPAIGNS.find((c) => c.id === campaignId);
  if (!campaign) {
    return { state, success: false, message: 'Unknown PR campaign.' };
  }
  const emp = ensureBusinessEmpireState(state, catalog);
  const snap = computeBusinessEmpireSnapshot({ ...state, businessEmpire: emp }, catalog);
  if (!snap.canRunPrCampaign) {
    return { state, success: false, message: 'Already ran a Corporate PR & Philanthropy campaign this year.' };
  }
  if (snap.tier < campaign.minTier) {
    return {
      state,
      success: false,
      message: `Reach Tier ${campaign.minTier} to run ${campaign.name}.`,
    };
  }
  const cost = getPrCampaignCost(campaign, snap.tier);
  if (treasuryOf(emp).arrears>0 || treasuryOf(emp).cash < cost) {
    return {
      state,
      success: false,
      message: `Company reserve needs ${cost.toLocaleString()} cr to sponsor ${campaign.name}.`,
    };
  }

  const nextMult = Number(
    clampFloat(
      emp.valuationMultiplier + campaign.valuationBoost,
      MIN_VALUATION_MULTIPLIER,
      MAX_VALUATION_MULTIPLIER
    ).toFixed(2)
  );
  const { emp: updatedEmp, snap: afterSnap } = finalizeEmpSnapshot(
    state,
    {
      ...emp,
      valuationMultiplier: nextMult,
      lastPrCampaignYear: state.currentYear,
    },
    catalog
  );

  const nextRep = { ...state.factionRep };
  nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + campaign.repDelta, -100, 100);
  const nextHeat = clamp((state.galactic_heat ?? 0) + campaign.heatDelta, 0, 100);

  const entry: ChronicleEntry = {
    id: makeLogId('biz_pr', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `${emp.companyName}: ${campaign.name}`,
    body: `Sponsored ${campaign.name} for ${cost.toLocaleString()} cr. Standing +${campaign.repDelta}, Charisma +${campaign.charismaDelta}, Morale +${campaign.moraleDelta}${campaign.heatDelta < 0 ? `, Heat ${campaign.heatDelta}` : ''}. Valuation rose to ${afterSnap.valuation.toLocaleString()} cr.`,
  };
  return {
    success: true,
    message: `${campaign.name} completed! Standing +${campaign.repDelta}, Valuation ${afterSnap.valuation.toLocaleString()} cr.`,
    state: {
      ...state,

      factionRep: nextRep,
      galactic_heat: nextHeat,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + campaign.moraleDelta, 0, 100),
        charisma: clamp(state.stats.charisma + campaign.charismaDelta, 0, 100),
      },
      businessEmpire: companyCashAction(updatedEmp,state.currentYear,'pr','Company PR campaign',-cost),
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function hireBusinessStaff(
  state: CharacterState,
  catalog: GameCatalog
): BusinessActionResult {
  const lock = checkBusinessEmpireAccess(state, catalog);
  if (lock) return { state, success: false, message: lock };
  const emp = ensureBusinessEmpireState(state, catalog);
  const snap = computeBusinessEmpireSnapshot({ ...state, businessEmpire: emp }, catalog);
  if (!snap.canHire) {
    return { state, success: false, message: snap.hireLockedReason ?? 'Workforce at cap.' };
  }
  if (treasuryOf(emp).arrears>0 || treasuryOf(emp).cash < snap.hireBatchCost) {
    return {
      state,
      success: false,
      message: `Company reserve needs ${snap.hireBatchCost.toLocaleString()} cr to recruit +${snap.hireBatchSize.toLocaleString()} staff.`,
    };
  }
  const added = Math.min(snap.hireBatchSize, snap.maxStaff - emp.staffCount);
  const nextStaff = emp.staffCount + added;
  const { emp: updatedEmp, snap: afterSnap } = finalizeEmpSnapshot(
    state,
    { ...emp, staffCount: nextStaff },
    catalog
  );

  const entry: ChronicleEntry = {
    id: makeLogId('biz_hire', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `${emp.companyName}: Expanded Workforce (+${added.toLocaleString()})`,
    body: `Recruited ${added.toLocaleString()} new personnel for ${snap.hireBatchCost.toLocaleString()} cr. Total workforce: ${nextStaff.toLocaleString()} (${afterSnap.annualDividend.toLocaleString()} cr/yr projected dividend).`,
  };
  return {
    success: true,
    message: `Hired +${added.toLocaleString()} staff (${nextStaff.toLocaleString()} total).`,
    state: {
      ...state,

      businessEmpire: companyCashAction(updatedEmp,state.currentYear,'staff','Workforce expansion',-snap.hireBatchCost),
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function openBusinessBranch(
  state: CharacterState,
  catalog: GameCatalog,
  preferredPlanetId?: string
): BusinessActionResult {
  const lock = checkBusinessEmpireAccess(state, catalog, true);
  if (lock) return { state, success: false, message: lock };
  const emp = ensureBusinessEmpireState(state, catalog);
  const snap = computeBusinessEmpireSnapshot({ ...state, businessEmpire: emp }, catalog);
  if (!snap.canOpenBranch) {
    return { state, success: false, message: snap.branchLockedReason ?? 'Branch cap reached.' };
  }
  if (treasuryOf(emp).arrears>0 || treasuryOf(emp).cash < snap.branchOpenCost) {
    return {
      state,
      success: false,
      message: `Company reserve needs ${snap.branchOpenCost.toLocaleString()} cr to open a new planetary branch.`,
    };
  }

  const existingIds = new Set(emp.branches.map((b) => b.planetId));
  if (preferredPlanetId && existingIds.has(preferredPlanetId)) {
    return {state,success:false,message:'This company already operates a branch on that world.'};
  }
  const targetPlanet = preferredPlanetId
    ? getPlanetById(catalog,preferredPlanetId)
    : snap.nextBranchPlanetId ? getPlanetById(catalog,snap.nextBranchPlanetId) : undefined;
  if (!targetPlanet) {
    return { state, success: false, message: 'No uncharted planets available for a new branch.' };
  }

  const newBranch: BusinessBranchRecord = {
    planetId: targetPlanet.id,
    planetName: targetPlanet.name,
    openedYear: state.currentYear,
  };
  const { emp: updatedEmp, snap: afterSnap } = finalizeEmpSnapshot(
    state,
    { ...emp, branches: [...emp.branches, newBranch] },
    catalog
  );

  const entry: ChronicleEntry = {
    id: makeLogId('biz_branch', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `${emp.companyName}: ${targetPlanet.name} Branch Opened`,
    body: `Invested ${snap.branchOpenCost.toLocaleString()} cr to open branch #${updatedEmp.branches.length} on ${targetPlanet.name}. Valuation reached ${afterSnap.valuation.toLocaleString()} cr.`,
  };
  return {
    success: true,
    message: `Opened ${targetPlanet.name} branch (${updatedEmp.branches.length}/${snap.maxBranches}).`,
    state: {
      ...state,

      businessEmpire: companyCashAction(updatedEmp,state.currentYear,'branch','Branch opening',-snap.branchOpenCost),
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function launchBusinessIPO(
  state: CharacterState,
  catalog: GameCatalog
): BusinessActionResult {
  const lock = checkBusinessEmpireAccess(state, catalog, true);
  if (lock) return { state, success: false, message: lock };
  const emp = ensureBusinessEmpireState(state, catalog);
  const snap = computeBusinessEmpireSnapshot({ ...state, businessEmpire: emp }, catalog);
  if (!snap.canLaunchIPO) {
    return {
      state,
      success: false,
      message: snap.ipoLockedReason ?? `Reach Tier ${BUSINESS_IPO_MIN_TIER} to launch an IPO.`,
    };
  }

  const ticker = emp.ticker || deriveCompanyTicker(emp.companyName);
  const proceeds = snap.ipoProceedsEstimate;
  const { emp: updatedEmp, snap: afterSnap } = finalizeEmpSnapshot(
    state,
    {
      ...emp,
      ticker,
      isPublic: true,
      ipoYear: state.currentYear,
      founderEquityPct: 70,
      valuationMultiplier: Number(
        clampFloat(
          emp.valuationMultiplier + 0.06,
          MIN_VALUATION_MULTIPLIER,
          MAX_VALUATION_MULTIPLIER
        ).toFixed(2)
      ),
    },
    catalog
  );


  const entry: ChronicleEntry = {
    id: makeLogId('biz_ipo', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Galactic Exchange IPO: ${emp.companyName} ($${ticker})`,
    body: `Rang the opening bell on the Core Worlds Exchange! Floating 30% public equity raised +${proceeds.toLocaleString()} cr in expansion capital. Opening share price: ${afterSnap.sharePrice.toLocaleString()} cr · Valuation: ${afterSnap.valuation.toLocaleString()} cr.`,
  };
  return {
    success: true,
    message: `${emp.companyName} ($${ticker}) went public! Raised +${proceeds.toLocaleString()} cr.`,
    state: {
      ...state,
      businessEmpire: companyCashAction(updatedEmp,state.currentYear,'ipo','Public equity proceeds',proceeds),
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function buybackBusinessShares(
  state: CharacterState,
  catalog: GameCatalog
): BusinessActionResult {
  const lock = checkBusinessEmpireAccess(state, catalog, true);
  if (lock) return { state, success: false, message: lock };
  const emp = ensureBusinessEmpireState(state, catalog);
  const snap = computeBusinessEmpireSnapshot({ ...state, businessEmpire: emp }, catalog);
  if (!snap.canBuyback) {
    return {
      state,
      success: false,
      message: emp.isPublic
        ? 'You already control 100% of company equity.'
        : 'Take your company public via IPO before buying back shares.',
    };
  }
  if (treasuryOf(emp).arrears>0 || treasuryOf(emp).cash < snap.buybackCost) {
    return {
      state,
      success: false,
      message: `Company reserve needs ${snap.buybackCost.toLocaleString()} cr to repurchase a 5% equity tranche.`,
    };
  }

  const nextEquity = Math.min(100, emp.founderEquityPct + 5);
  const { emp: updatedEmp, snap: afterSnap } = finalizeEmpSnapshot(
    state,
    {
      ...emp,
      founderEquityPct: nextEquity,
      valuationMultiplier: Number(
        clampFloat(
          emp.valuationMultiplier + 0.03,
          MIN_VALUATION_MULTIPLIER,
          MAX_VALUATION_MULTIPLIER
        ).toFixed(2)
      ),
    },
    catalog
  );

  const entry: ChronicleEntry = {
    id: makeLogId('biz_buyback', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Share Buyback: ${emp.companyName} ($${emp.ticker})`,
    body: `Repurchased 5% of public float for ${snap.buybackCost.toLocaleString()} cr, lifting founder control to ${nextEquity}% and boosting share price to ${afterSnap.sharePrice.toLocaleString()} cr.`,
  };
  return {
    success: true,
    message: `Bought back +5% equity (${nextEquity}% founder control).`,
    state: {
      ...state,

      businessEmpire: companyCashAction(updatedEmp,state.currentYear,'buyback','Public share buyback',-snap.buybackCost),
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function runBusinessExpansionDrive(
  state: CharacterState,
  catalog: GameCatalog
): BusinessActionResult {
  const lock = checkBusinessEmpireAccess(state, catalog);
  if (lock) return { state, success: false, message: lock };
  const emp = ensureBusinessEmpireState(state, catalog);
  const snap = computeBusinessEmpireSnapshot({ ...state, businessEmpire: emp }, catalog);
  if (isOutOfActions(state)) return { state, success: false, message: 'Requires one annual action.' };
  if (!snap.canRunExpansionDrive) {
    return { state, success: false, message: 'Already completed this year’s Executive Expansion Drive.' };
  }
  if (treasuryOf(emp).arrears>0 || treasuryOf(emp).cash < snap.expansionDriveCost) {
    return {
      state,
      success: false,
      message: `Company reserve needs ${snap.expansionDriveCost.toLocaleString()} cr to fund the annual expansion drive.`,
    };
  }

  const { emp: updatedEmp, snap: afterSnap } = finalizeEmpSnapshot(
    state,
    {
      ...emp,
      valuationMultiplier: Number(
        clampFloat(
          emp.valuationMultiplier + 0.04,
          MIN_VALUATION_MULTIPLIER,
          MAX_VALUATION_MULTIPLIER
        ).toFixed(2)
      ),
      lastDriveYear: state.currentYear,
    },
    catalog
  );

  const ap = spendActionPoint(state, "company_expansion");
  if (!ap.allowed) return { state, success: false, message: ap.message };
  const meritGain = careerMerit(state, snap.driveMeritReward);
  const nextMerit = (state.promotionMerit ?? 0) + meritGain;
  const entry: ChronicleEntry = {
    id: makeLogId('biz_drive', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `${emp.companyName}: Annual Expansion Drive`,
    body: `Invested ${snap.expansionDriveCost.toLocaleString()} cr into brand growth, client pipelines, and supply logistics. Valuation rose to ${afterSnap.valuation.toLocaleString()} cr (+${meritGain} Promotion Merit).`,
  };
  return {
    success: true,
    message: `Expansion Drive complete! Valuation ${afterSnap.valuation.toLocaleString()} cr (+${meritGain} Merit).`,
    state: {
      ...ap.state,

      promotionMerit: nextMerit,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + 3, 0, 100),
      },
      businessEmpire: companyCashAction(updatedEmp,state.currentYear,'expansion','Expansion drive',-snap.expansionDriveCost),
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

/**
 * Synchronizes the character's Business Empire whenever they join or promote along
 * the Tier 1–20 Business career ladder.
 */
export function syncBusinessEmpireOnJobChange(
  state: CharacterState,
  catalog: GameCatalog
): CharacterState {
  const tier = getBusinessTierFromJobId(state.currentJobId);
  const job = getJobById(catalog, state.currentJobId);
  if (tier <= 0 || !job || !isJobAgeEligible(state.age, job) || !checkCompanyManagementAccess(state).allowed) return state;

  const isBrandNew = !state.businessEmpire;
  const baseEmp = ensureBusinessEmpireState(state, catalog);
  const prevPeak = isBrandNew ? 0 : baseEmp.peakTier;
  const nextPeak = Math.max(baseEmp.peakTier, tier);

  const logged = new Set(baseEmp.milestonesLogged ?? []);
  const newLogs: ChronicleEntry[] = [];

  if (isBrandNew) {
    const hqName = baseEmp.branches[0]?.planetName ?? state.homeworld;
    newLogs.push({
      id: makeLogId('biz_found', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `Founded ${baseEmp.companyName} (1-Person Shop)`,
      body: `Opened the shutters on ${hqName} as a solo founder with 1 employee (yourself). Open Company HQ in the Career menu to track financial charts, unlock company perks, hire C-suite executives, launch a public IPO at Tier 10, and rise to a Galactic Megacorporation at Tier 20.`,
    });
  }

  const stageMilestones: Array<{ minTier: number; key: string; title: string; body: string }> = [
    {
      minTier: 2,
      key: 'stage_hiring',
      title: `${baseEmp.companyName}: Hiring Desk Unlocked`,
      body: `Outgrew the one-person shop! You can now recruit salaried staff and unlock Workforce Perks in Company HQ.`,
    },
    {
      minTier: 4,
      key: 'stage_branches',
      title: `${baseEmp.companyName}: Planetary Branch Charter`,
      body: `Your firm is now big enough to open off-world regional branches and recruit a Chief Operating Officer.`,
    },
    {
      minTier: 10,
      key: 'stage_ipo',
      title: `${baseEmp.companyName}: Eligible for Galactic Exchange IPO`,
      body: `Reached Tier 10! Open Company HQ to float public shares, raise capital, and track your live stock ticker.`,
    },
    {
      minTier: 15,
      key: 'stage_megacorp',
      title: `${baseEmp.companyName}: Galactic Megacorporation Status`,
      body: `Crossed Tier 15 into Megacorporation scale—commanding tens of thousands of employees across core and rim sectors.`,
    },
    {
      minTier: 20,
      key: 'stage_sovereign',
      title: `${baseEmp.companyName}: Apex Galactic Megacorporation`,
      body: `From a single-person shop to Tier 20 Megacorporation Sovereign—your corporate crest stands beside the great powers of the galaxy.`,
    },
  ];

  for (const m of stageMilestones) {
    if (tier >= m.minTier && prevPeak < m.minTier && !logged.has(m.key)) {
      logged.add(m.key);
      newLogs.push({
        id: makeLogId(`biz_${m.key}`, state.currentYear, state.age, state.chronicle.length + newLogs.length + 2),
        year: state.currentYear,
        age: state.age,
        type: 'milestone',
        title: m.title,
        body: m.body,
      });
    }
  }

  const { emp: updatedEmp } = finalizeEmpSnapshot(
    state,
    {
      ...baseEmp,
      peakTier: nextPeak,
      milestonesLogged: Array.from(logged),
    },
    catalog
  );

  let nextChronicle = state.chronicle;
  for (const log of newLogs) {
    nextChronicle = prependChronicle(log, nextChronicle);
  }

  return {
    ...state,
    businessEmpire: updatedEmp,
    chronicle: nextChronicle,
  };
}

/**
 * Updates Business Empire telemetry (lifetime dividends, valuation compounding,
 * historical chart snapshot, peak valuation, share price, and milestones) during finishYear()
 * without mutating credits (credits are settled in advanceYear.ts to preserve lastBudget parity).
 */
export function advanceBusinessEmpireOnAgeUp(
  startState: CharacterState,
  endState: CharacterState,
  catalog: GameCatalog
): CharacterState {
  if (!endState.businessEmpire) return endState;
  const startEffects = getBusinessEmpireAnnualEffects(startState, catalog);

  let emp = ensureBusinessEmpireState(endState, catalog);
  const book=treasuryOf(emp);
  if(book.tender&&(book.tender.ownerId!==endState.id||book.tender.eraId!==endState.eraId||book.tender.industryId!==emp.industryId||endState.currentYear>book.tender.dueYear+1)){
   const expired=book.tender;emp={...emp,treasury:closeTenderWithoutPayment(book,endState.currentYear,endState.timeline?.id??endState.id,'expired')};
   if(expired)endState={...endState,chronicle:prependChronicle({id:makeLogId('biz_tender_expire',endState.currentYear,endState.age,endState.chronicle.length+1),year:endState.currentYear,age:endState.age,type:'career',title:'Tender closed without delivery',body:'Procurement remained a company expense. No tender proceeds were earned.'},endState.chronicle)};
  }

  // Apply automatic annual compounding (or cashout drift) within sane [0.85, 2.0] bounds
  const compoundingGain = startState.prison ? 0 : startEffects.annualCompoundingPct / 100;
  const nextMult =
    compoundingGain !== 0
      ? Number(
          clampFloat(
            emp.valuationMultiplier * (1 + compoundingGain),
            MIN_VALUATION_MULTIPLIER,
            MAX_VALUATION_MULTIPLIER
          ).toFixed(3)
        )
      : emp.valuationMultiplier;

  const { emp: updatedEmp, snap } = finalizeEmpSnapshot(
    endState,
    {
      ...emp,
      valuationMultiplier: nextMult,
      lifetimeDividends: emp.lifetimeDividends,
    },
    catalog
  );

  const logged = new Set(updatedEmp.milestonesLogged ?? []);
  let nextChronicle = endState.chronicle;

  const valThresholds: Array<{ key: string; value: number; label: string }> = [
    { key: 'val_1m', value: 1_000_000, label: '1,000,000 cr' },
    { key: 'val_10m', value: 10_000_000, label: '10,000,000 cr' },
    { key: 'val_100m', value: 100_000_000, label: '100,000,000 cr' },
  ];
  for (const t of valThresholds) {
    if (snap.valuation >= t.value && !logged.has(t.key)) {
      logged.add(t.key);
      nextChronicle = prependChronicle(
        {
          id: makeLogId(`biz_${t.key}`, endState.currentYear, endState.age, nextChronicle.length + 1),
          year: endState.currentYear,
          age: endState.age,
          type: 'milestone',
          title: `${updatedEmp.companyName} Surpasses ${t.label} Valuation`,
          body: `Analysts across the Core Worlds valued ${updatedEmp.companyName} at ${snap.valuation.toLocaleString()} cr with ${updatedEmp.staffCount.toLocaleString()} staff across ${updatedEmp.branches.length} world${updatedEmp.branches.length === 1 ? '' : 's'}.`,
        },
        nextChronicle
      );
    }
  }

  return {
    ...endState,
    businessEmpire: {
      ...updatedEmp,
      milestonesLogged: Array.from(logged),
    },
    chronicle: nextChronicle,
  };
}

export function inheritBusinessEmpireForHeir(
  parentState: CharacterState,
  heirState: CharacterState
): CharacterState {
  if (!parentState.businessEmpire) return heirState;
  const emp = parentState.businessEmpire;
  const book=treasuryOf(emp),inheritedTreasury=closeTenderWithoutPayment(book,parentState.currentYear,parentState.timeline?.id??parentState.id,'expired');
  return {
    ...heirState,
    businessEmpire: {
      ...emp,
      treasury:inheritedTreasury,
      branches: emp.branches.map((b) => ({ ...b })),
      milestonesLogged: [...(emp.milestonesLogged ?? [])],
      unlockedPerkIds: [...(emp.unlockedPerkIds ?? [])],
      hiredExecutiveIds: [...(emp.hiredExecutiveIds ?? [])],
      acquiredRivalIds: [...(emp.acquiredRivalIds ?? [])],
      history: (emp.history ?? []).map((h) => ({ ...h })),

    },
  };
}

export function sanitizeBusinessEmpireState(
  raw: unknown,currentYear?:number
): BusinessEmpireState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<BusinessEmpireState>;
  const companyName =
    typeof obj.companyName === 'string' && obj.companyName.trim().length > 0
      ? obj.companyName.trim().slice(0, 42)
      : 'Galactic Ventures';
  const validIndustry = BUSINESS_INDUSTRIES.some((i) => i.id === obj.industryId)
    ? (obj.industryId as BusinessIndustryId)
    : 'logistics';
  const validPolicy = BUSINESS_DIVIDEND_POLICIES.some((p) => p.id === obj.dividendPolicy)
    ? (obj.dividendPolicy as BusinessDividendPolicyId)
    : 'balanced';

  const validPerkIds = new Set(BUSINESS_PERKS.map((p) => p.id));
  const validExecIds = new Set<string>(BUSINESS_EXECUTIVES.map((e) => e.id));
  const validRivalIds = new Set(BUSINESS_RIVALS.map((r) => r.id));

  const branches: BusinessBranchRecord[] = Array.isArray(obj.branches)
    ? obj.branches
        .filter((b): b is BusinessBranchRecord => Boolean(b) && typeof b === 'object' && typeof b.planetId === 'string')
        .map((b) => ({
          planetId: b.planetId,
          planetName: typeof b.planetName === 'string' && b.planetName ? b.planetName : b.planetId,
          openedYear: typeof b.openedYear === 'number' && Number.isFinite(b.openedYear) ? b.openedYear : 0,
          isHeadquarters: Boolean(b.isHeadquarters),
        }))
    : [];

  const history: BusinessHistoryPoint[] = Array.isArray(obj.history)
    ? obj.history
        .filter((h): h is BusinessHistoryPoint => Boolean(h) && typeof h === 'object' && Number.isFinite(h.year))
        .map((h) => ({
          year: h.year,
          age: Number.isFinite(h.age) ? h.age : 18,
          tier: Number.isFinite(h.tier) ? clamp(Math.round(h.tier), 1, 20) : 1,
          revenue: Number.isFinite(h.revenue) ? Math.max(0, Math.round(h.revenue)) : 0,
          dividend: Number.isFinite(h.dividend) ? Math.max(0, Math.round(h.dividend)) : 0,
          branches: Number.isFinite(h.branches) ? Math.max(1, Math.round(h.branches)) : 1,
          staff: Number.isFinite(h.staff) ? Math.max(1, Math.round(h.staff)) : 1,
          valuation: Number.isFinite(h.valuation) ? Math.max(0, Math.round(h.valuation)) : 0,
          sharePrice: Number.isFinite(h.sharePrice) ? Math.max(0, Math.round(h.sharePrice)) : 0,
        }))
        .slice(-MAX_HISTORY_POINTS)
    : [];

  return {
    charterId: typeof obj.charterId==='string' && obj.charterId.length>0 && obj.charterId.length<=250 ? obj.charterId : undefined,
    treasury:restoreBusinessTreasury(obj.treasury,typeof obj.charterId==='string'&&obj.charterId.length>0&&obj.charterId.length<=250?obj.charterId:`legacy-company:${typeof obj.foundedYear==='number'&&Number.isFinite(obj.foundedYear)?obj.foundedYear:0}`,currentYear),
    companyName,
    ticker:
      typeof obj.ticker === 'string' && obj.ticker.trim().length > 0
        ? obj.ticker.trim().toUpperCase().slice(0, 5)
        : deriveCompanyTicker(companyName),
    industryId: validIndustry,
    foundedYear: typeof obj.foundedYear === 'number' && Number.isFinite(obj.foundedYear) ? obj.foundedYear : 0,
    peakTier: typeof obj.peakTier === 'number' && Number.isFinite(obj.peakTier) ? clamp(Math.round(obj.peakTier), 1, 20) : 1,
    staffCount: typeof obj.staffCount === 'number' && Number.isFinite(obj.staffCount) ? Math.max(1, Math.round(obj.staffCount)) : 1,
    branches,
    isPublic: Boolean(obj.isPublic),
    ipoYear: typeof obj.ipoYear === 'number' && Number.isFinite(obj.ipoYear) ? obj.ipoYear : undefined,
    founderEquityPct:
      typeof obj.founderEquityPct === 'number' && Number.isFinite(obj.founderEquityPct)
        ? clamp(Math.round(obj.founderEquityPct), 1, 100)
        : 100,
    valuationMultiplier:
      typeof obj.valuationMultiplier === 'number' && Number.isFinite(obj.valuationMultiplier)
        ? clampFloat(obj.valuationMultiplier, MIN_VALUATION_MULTIPLIER, MAX_VALUATION_MULTIPLIER)
        : 1,
    sharePrice: typeof obj.sharePrice === 'number' && Number.isFinite(obj.sharePrice) ? Math.max(0, Math.round(obj.sharePrice)) : 0,
    peakValuation:
      typeof obj.peakValuation === 'number' && Number.isFinite(obj.peakValuation)
        ? Math.max(0, Math.round(obj.peakValuation))
        : 0,
    lifetimeDividends:
      typeof obj.lifetimeDividends === 'number' && Number.isFinite(obj.lifetimeDividends)
        ? Math.max(0, Math.round(obj.lifetimeDividends))
        : 0,
    lastDriveYear:
      typeof obj.lastDriveYear === 'number' && Number.isFinite(obj.lastDriveYear)
        ? obj.lastDriveYear
        : undefined,
    lastPrCampaignYear:
      typeof obj.lastPrCampaignYear === 'number' && Number.isFinite(obj.lastPrCampaignYear)
        ? obj.lastPrCampaignYear
        : undefined,
    lastContractYear:
      typeof obj.lastContractYear === 'number' && Number.isFinite(obj.lastContractYear)
        ? obj.lastContractYear
        : undefined,
    contractsFulfilled:
      typeof obj.contractsFulfilled === 'number' && Number.isFinite(obj.contractsFulfilled)
        ? Math.max(0, Math.round(obj.contractsFulfilled))
        : 0,
    milestonesLogged: Array.isArray(obj.milestonesLogged)
      ? obj.milestonesLogged.filter((s): s is string => typeof s === 'string')
      : [],
    dividendPolicy: validPolicy,
    unlockedPerkIds: Array.isArray(obj.unlockedPerkIds)
      ? Array.from(new Set(obj.unlockedPerkIds.filter((id): id is string => typeof id === 'string' && validPerkIds.has(id))))
      : [],
    hiredExecutiveIds: Array.isArray(obj.hiredExecutiveIds)
      ? Array.from(new Set(obj.hiredExecutiveIds.filter((id): id is string => typeof id === 'string' && validExecIds.has(id))))
      : [],
    acquiredRivalIds: Array.isArray(obj.acquiredRivalIds)
      ? Array.from(new Set(obj.acquiredRivalIds.filter((id): id is string => typeof id === 'string' && validRivalIds.has(id))))
      : [],
    history,
  };
}
