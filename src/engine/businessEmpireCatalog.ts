import type {
  BusinessDividendPolicyId,
  BusinessIndustryId,
  BusinessPerkCategoryId,
} from './types';

export interface BusinessIndustryDef {
  id: BusinessIndustryId;
  name: string;
  shortLabel: string;
  description: string;
  revenueMult: number;
  valuationMult: number;
}

export const BUSINESS_INDUSTRIES: readonly BusinessIndustryDef[] = [
  {
    id: 'logistics',
    name: 'Hyper-Lane Logistics & Freight',
    shortLabel: 'Logistics',
    description: 'Start as a solo local courier and scale into a sector-spanning cargo network.',
    revenueMult: 1.0,
    valuationMult: 1.0,
  },
  {
    id: 'droid_tech',
    name: 'Droid & Cybernetics Foundry',
    shortLabel: 'Droid Tech',
    description: 'Benchtop droid diagnostics growing into automated core-world foundries.',
    revenueMult: 1.05,
    valuationMult: 1.1,
  },
  {
    id: 'hospitality',
    name: 'Cantinas & Orbital Resorts',
    shortLabel: 'Hospitality',
    description: 'Steady local cantinas expanding into orbital hospitality chains.',
    revenueMult: 1.08,
    valuationMult: 0.96,
  },
  {
    id: 'shipyards',
    name: 'Starship Drydocks & Drives',
    shortLabel: 'Shipyards',
    description: 'Independent hull refit bays scaling into capital-class orbital slipways.',
    revenueMult: 1.07,
    valuationMult: 1.14,
  },
  {
    id: 'interstellar_finance',
    name: 'Interstellar Banking & Trade',
    shortLabel: 'Finance',
    description: 'Credit clearing desks maturing into planetary bond houses and megabank vaults.',
    revenueMult: 1.12,
    valuationMult: 1.18,
  },
] as const;

export interface BusinessDividendPolicyDef {
  id: BusinessDividendPolicyId;
  label: string;
  shortLabel: string;
  payoutRate: number;
  annualCompoundingPct: number;
  description: string;
}

export const BUSINESS_DIVIDEND_POLICIES: readonly BusinessDividendPolicyDef[] = [
  {
    id: 'reinvest',
    label: 'Growth Reinvest',
    shortLabel: 'Reinvest',
    payoutRate: 0.18,
    annualCompoundingPct: 2.0,
    description: 'Pay 18% of net profit in dividends and plow retained earnings into +2%/yr valuation growth.',
  },
  {
    id: 'balanced',
    label: 'Balanced Split',
    shortLabel: 'Balanced',
    payoutRate: 0.3,
    annualCompoundingPct: 0.75,
    description: 'Pay 30% of net profit in annual dividends while sustaining +0.75%/yr organic growth.',
  },
  {
    id: 'cashout',
    label: 'Cash Out',
    shortLabel: 'Cash Out',
    payoutRate: 0.44,
    annualCompoundingPct: -0.5,
    description: 'Extract 44% of net profit in cash dividends, risking -0.5%/yr valuation drift from under-investment.',
  },
] as const;

export interface BusinessPerkEffects {
  revenueBonusPct?: number;
  valuationBonusPct?: number;
  branchBonusPct?: number;
  dividendRateBonus?: number;
  costDiscountPct?: number;
  taxReliefPct?: number;
  annualCompoundingPct?: number;
  annualHealthDelta?: number;
  annualMoraleDelta?: number;
  annualRepDelta?: number;
  annualHeatDelta?: number;
  annualIntellectDelta?: number;
  annualCharismaDelta?: number;
  driveMeritBonus?: number;
}

export interface BusinessPerkDef {
  id: string;
  name: string;
  category: BusinessPerkCategoryId;
  categoryLabel: string;
  minTier: number;
  cost: number;
  summary: string;
  effects: BusinessPerkEffects;
}

export const BUSINESS_PERK_CATEGORIES: readonly { id: BusinessPerkCategoryId; label: string }[] = [
  { id: 'executive', label: 'Executive Lifestyle' },
  { id: 'workforce', label: 'Workforce' },
  { id: 'market', label: 'Market Power' },
  { id: 'cash', label: 'Passive Cash' },
] as const;

export const BUSINESS_PERKS: readonly BusinessPerkDef[] = [
  // Executive Lifestyle
  {
    id: 'perk_corporate_shuttle',
    name: 'Corporate Shuttle Fleet',
    category: 'executive',
    categoryLabel: 'Executive Lifestyle',
    minTier: 3,
    cost: 7500,
    summary: '+1 annual Morale and +4% valuation prestige from executive rapid transit.',
    effects: { annualMoraleDelta: 1, valuationBonusPct: 4 },
  },
  {
    id: 'perk_tax_shelter',
    name: 'Offshore Core-World Tax Shelter',
    category: 'executive',
    categoryLabel: 'Executive Lifestyle',
    minTier: 7,
    cost: 52000,
    summary: 'Cuts annual sector tax rate by -2% and shields corporate distributions.',
    effects: { taxReliefPct: 0.02 },
  },
  {
    id: 'perk_penthouse_suite',
    name: 'Executive Penthouse Suite',
    category: 'executive',
    categoryLabel: 'Executive Lifestyle',
    minTier: 11,
    cost: 185000,
    summary: '+2 annual Morale, +1 annual Charisma, and +6% corporate valuation.',
    effects: { annualMoraleDelta: 2, annualCharismaDelta: 1, valuationBonusPct: 6 },
  },

  // Workforce
  {
    id: 'perk_holonet_academy',
    name: 'Employee HoloNet Academy',
    category: 'workforce',
    categoryLabel: 'Workforce',
    minTier: 2,
    cost: 3400,
    summary: '+6% company revenue efficiency and +4 bonus Promotion Merit on Expansion Drives.',
    effects: { revenueBonusPct: 6, driveMeritBonus: 4 },
  },
  {
    id: 'perk_bacta_health_plan',
    name: 'Comprehensive Bacta Health Plan',
    category: 'workforce',
    categoryLabel: 'Workforce',
    minTier: 5,
    cost: 22000,
    summary: '+2 annual Health & +1 annual Morale regen plus +5% staff productivity.',
    effects: { annualHealthDelta: 2, annualMoraleDelta: 1, revenueBonusPct: 5 },
  },
  {
    id: 'perk_rd_foundry',
    name: 'Corporate R&D Foundry',
    category: 'workforce',
    categoryLabel: 'Workforce',
    minTier: 9,
    cost: 115000,
    summary: '+1.5%/yr valuation compounding, +1 annual Intellect, and +8% valuation.',
    effects: { annualCompoundingPct: 1.5, annualIntellectDelta: 1, valuationBonusPct: 8 },
  },

  // Market Power
  {
    id: 'perk_hyperlane_charter',
    name: 'Hyperlane Trade Charter',
    category: 'market',
    categoryLabel: 'Market Power',
    minTier: 4,
    cost: 16500,
    summary: 'Boosts planetary branch revenue scaling efficiency by +5%.',
    effects: { branchBonusPct: 5 },
  },
  {
    id: 'perk_senate_lobbying',
    name: 'Senate Lobbying Desk',
    category: 'market',
    categoryLabel: 'Market Power',
    minTier: 8,
    cost: 78000,
    summary: '+2 annual faction standing and -2 annual Galactic Heat from regulatory clout.',
    effects: { annualRepDelta: 2, annualHeatDelta: -2 },
  },
  {
    id: 'perk_brand_monopoly',
    name: 'HoloNet Brand Monopoly',
    category: 'market',
    categoryLabel: 'Market Power',
    minTier: 13,
    cost: 380000,
    summary: '+14% corporate valuation multiple and +6% revenue across core exchanges.',
    effects: { valuationBonusPct: 14, revenueBonusPct: 6 },
  },

  // Passive Cash
  {
    id: 'perk_clearinghouse',
    name: 'Zero-Fee Clearinghouse',
    category: 'cash',
    categoryLabel: 'Passive Cash',
    minTier: 3,
    cost: 9000,
    summary: 'Permanently discounts staff hiring and new planetary branch costs by 10%.',
    effects: { costDiscountPct: 10 },
  },
  {
    id: 'perk_dividend_booster',
    name: 'Shareholder Dividend Booster',
    category: 'cash',
    categoryLabel: 'Passive Cash',
    minTier: 6,
    cost: 38000,
    summary: 'Raises annual corporate dividend payout ratio by +4% of net profit.',
    effects: { dividendRateBonus: 0.04 },
  },
  {
    id: 'perk_sovereign_treasury',
    name: 'Megacorp Sovereign Treasury',
    category: 'cash',
    categoryLabel: 'Passive Cash',
    minTier: 15,
    cost: 720000,
    summary: '+10% megacorporation treasury revenue yield and +10% valuation lift.',
    effects: { revenueBonusPct: 10, valuationBonusPct: 10 },
  },
] as const;

export interface BusinessExecutiveDef {
  id: 'coo' | 'cfo' | 'cto' | 'clo';
  roleTitle: string;
  shortTitle: string;
  minTier: number;
  hireCost: number;
  summary: string;
  effects: BusinessPerkEffects;
}

export const BUSINESS_EXECUTIVES: readonly BusinessExecutiveDef[] = [
  {
    id: 'coo',
    roleTitle: 'Chief Operating Officer',
    shortTitle: 'COO',
    minTier: 4,
    hireCost: 18000,
    summary: 'Streamlines branch logistics for +8% recurring company revenue.',
    effects: { revenueBonusPct: 8 },
  },
  {
    id: 'cfo',
    roleTitle: 'Chief Financial Officer',
    shortTitle: 'CFO',
    minTier: 6,
    hireCost: 42000,
    summary: 'Cuts hiring, branch, and buyback costs by 8% and lifts dividend payout by +3%.',
    effects: { costDiscountPct: 8, dividendRateBonus: 0.03 },
  },
  {
    id: 'cto',
    roleTitle: 'Chief Technology Officer',
    shortTitle: 'CTO',
    minTier: 8,
    hireCost: 90000,
    summary: 'Drives +1.25%/yr valuation compounding, +1 annual Intellect, and +6% valuation.',
    effects: { annualCompoundingPct: 1.25, annualIntellectDelta: 1, valuationBonusPct: 6 },
  },
  {
    id: 'clo',
    roleTitle: 'Chief Legal Counsel',
    shortTitle: 'CLO',
    minTier: 11,
    hireCost: 175000,
    summary: 'Cuts sector tax by -2% and reduces Galactic Heat by -2 every year.',
    effects: { taxReliefPct: 0.02, annualHeatDelta: -2 },
  },
] as const;

export interface BusinessRivalDef {
  id: string;
  name: string;
  sectorLabel: string;
  minTier: number;
  buyoutCost: number;
  staffGain: number;
  revenueBonusPct: number;
  valuationBonusPct: number;
  summary: string;
}

export const BUSINESS_RIVALS: readonly BusinessRivalDef[] = [
  {
    id: 'rival_rim_couriers',
    name: 'Rim-Runner Couriers',
    sectorLabel: 'Local Freight',
    minTier: 3,
    buyoutCost: 15000,
    staffGain: 8,
    revenueBonusPct: 5,
    valuationBonusPct: 4,
    summary: 'Absorb regional light-freight contracts and +8 veteran couriers.',
  },
  {
    id: 'rival_corellian_parts',
    name: 'Corellian Parts Co-op',
    sectorLabel: 'Droid & Hull Supply',
    minTier: 5,
    buyoutCost: 45000,
    staffGain: 45,
    revenueBonusPct: 7,
    valuationBonusPct: 6,
    summary: 'Acquire a mid-rim spare parts network with +45 technicians.',
  },
  {
    id: 'rival_cantina_guild',
    name: 'Mid-Rim Cantina Syndicate',
    sectorLabel: 'Hospitality Chain',
    minTier: 8,
    buyoutCost: 145000,
    staffGain: 320,
    revenueBonusPct: 9,
    valuationBonusPct: 8,
    summary: 'Absorb a sprawling spaceport hospitality chain (+320 staff).',
  },
  {
    id: 'rival_orbital_drives',
    name: 'Fondor Sub-Light Drives',
    sectorLabel: 'Orbital Shipyards',
    minTier: 11,
    buyoutCost: 420000,
    staffGain: 1800,
    revenueBonusPct: 11,
    valuationBonusPct: 10,
    summary: 'Consolidate competing orbital drive yards and patent vaults (+1,800 staff).',
  },
  {
    id: 'rival_sector_clearing',
    name: 'Tion Sector Credit House',
    sectorLabel: 'Interstellar Finance',
    minTier: 14,
    buyoutCost: 950000,
    staffGain: 6500,
    revenueBonusPct: 13,
    valuationBonusPct: 12,
    summary: 'Absorb a major interstellar bond underwriter and reserve vault (+6,500 staff).',
  },
  {
    id: 'rival_core_megacorp',
    name: 'Kuati Apex Conglomerate',
    sectorLabel: 'Core Megacorporation',
    minTier: 18,
    buyoutCost: 2500000,
    staffGain: 28000,
    revenueBonusPct: 16,
    valuationBonusPct: 14,
    summary: 'Historic takeover of a rival galactic megacorporation (+28,000 staff).',
  },
] as const;

export interface BusinessPrCampaignDef {
  id: 'scholarship_endowment' | 'bacta_relief_drive' | 'holonet_image_blitz';
  name: string;
  minTier: number;
  baseCost: number;
  summary: string;
  repDelta: number;
  moraleDelta: number;
  charismaDelta: number;
  heatDelta: number;
  valuationBoost: number;
}

export const BUSINESS_PR_CAMPAIGNS: readonly BusinessPrCampaignDef[] = [
  {
    id: 'scholarship_endowment',
    name: 'Planetary Scholarship Endowment',
    minTier: 1,
    baseCost: 1500,
    summary: 'Fund local academies for +6 faction standing, +2 Charisma, and +3 Morale.',
    repDelta: 6,
    moraleDelta: 3,
    charismaDelta: 2,
    heatDelta: -2,
    valuationBoost: 0.02,
  },
  {
    id: 'bacta_relief_drive',
    name: 'Outer Rim Bacta Relief Drive',
    minTier: 3,
    baseCost: 4500,
    summary: 'Sponsor humanitarian medical convoys to clear -10 Galactic Heat and earn +5 standing.',
    repDelta: 5,
    moraleDelta: 4,
    charismaDelta: 1,
    heatDelta: -10,
    valuationBoost: 0.02,
  },
  {
    id: 'holonet_image_blitz',
    name: 'Galactic HoloNet Image Blitz',
    minTier: 5,
    baseCost: 9500,
    summary: 'Prime-time sector broadcasts lifting valuation multiplier by +0.05 and +3 Charisma.',
    repDelta: 3,
    moraleDelta: 2,
    charismaDelta: 3,
    heatDelta: -4,
    valuationBoost: 0.05,
  },
] as const;
