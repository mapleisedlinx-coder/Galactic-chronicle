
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
