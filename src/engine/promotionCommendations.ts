import type {PromotionTrackId} from './types';

export interface TrackCommendationDef {
  title: string;
  stipend: number;
  bonus: number;
  bonusType: 'all_checks' | 'combat_check' | 'diplomacy_check' | 'intellect_check';
  summary: string;
}

const COMMENDATION_TABLE: Record<
  PromotionTrackId,
  Record<number, { title: string; stipend: number; bonus: number; bonusType: TrackCommendationDef['bonusType'] }>
> = {
  military: {
    3: { title: 'Officer’s Tactical Warrant', stipend: 700, bonus: 3, bonusType: 'combat_check' },
    5: { title: 'Sector Command Baton', stipend: 1600, bonus: 5, bonusType: 'combat_check' },
    7: { title: 'Oversector War-Chest Charter', stipend: 3000, bonus: 7, bonusType: 'all_checks' },
    9: { title: 'Grand Armada Marshal Scepter', stipend: 4800, bonus: 9, bonusType: 'all_checks' },
    10: { title: 'Supreme Fleet Sovereign Crest', stipend: 6800, bonus: 12, bonusType: 'all_checks' },
    11: { title: 'High Command Armada Seal', stipend: 7800, bonus: 13, bonusType: 'all_checks' },
    12: { title: 'Mythic War-Fleet Mantle', stipend: 8800, bonus: 14, bonusType: 'all_checks' },
    15: { title: 'Eternal Armada Mandate', stipend: 12500, bonus: 18, bonusType: 'all_checks' },
    20: { title: 'Cosmic Fleet Sovereign Regalia', stipend: 21500, bonus: 24, bonusType: 'all_checks' },
  },
  senate: {
    3: { title: 'Subcommittee Charter Seal', stipend: 750, bonus: 3, bonusType: 'diplomacy_check' },
    5: { title: 'Senatorial Immunity Signet', stipend: 1750, bonus: 5, bonusType: 'diplomacy_check' },
    7: { title: 'Coalition Whip Mandate', stipend: 3200, bonus: 7, bonusType: 'all_checks' },
    9: { title: 'Chancellor’s Laurel & Treasury Key', stipend: 5000, bonus: 9, bonusType: 'all_checks' },
    10: { title: 'Grand Republic Sovereign Charter', stipend: 7000, bonus: 12, bonusType: 'all_checks' },
    11: { title: 'Supreme Legislative Seal', stipend: 8000, bonus: 13, bonusType: 'all_checks' },
    12: { title: 'Core-World Regency Charter', stipend: 9000, bonus: 14, bonusType: 'all_checks' },
    15: { title: 'Eternal Concordat Regalia', stipend: 12800, bonus: 18, bonusType: 'all_checks' },
    20: { title: 'Galactic Assembly Sovereign Seal', stipend: 22000, bonus: 24, bonusType: 'all_checks' },
  },
  force: {
    3: { title: 'Kyber Discipline Token', stipend: 500, bonus: 4, bonusType: 'all_checks' },
    5: { title: 'Trial-Master’s Focus Signet', stipend: 1250, bonus: 6, bonusType: 'all_checks' },
    7: { title: 'Holocron Keeper’s Seal', stipend: 2500, bonus: 8, bonusType: 'all_checks' },
    9: { title: 'High Council Seat Medallion', stipend: 4200, bonus: 10, bonusType: 'all_checks' },
    10: { title: 'Living Force Sovereign Mantle', stipend: 6200, bonus: 13, bonusType: 'all_checks' },
    11: { title: 'Ancient Order Sanctum Key', stipend: 7200, bonus: 14, bonusType: 'all_checks' },
    12: { title: 'Apex Force Conclave Holocron', stipend: 8400, bonus: 15, bonusType: 'all_checks' },
    15: { title: 'Transcendent Order Crown', stipend: 12000, bonus: 19, bonusType: 'all_checks' },
    20: { title: 'Eternal Force Sovereign Reliquary', stipend: 21000, bonus: 25, bonusType: 'all_checks' },
  },
  syndicate: {
    3: { title: 'Crew Boss Signet Ring', stipend: 900, bonus: 3, bonusType: 'combat_check' },
    5: { title: 'Smuggler’s Ledger Seal', stipend: 2100, bonus: 5, bonusType: 'diplomacy_check' },
    7: { title: 'Sector Cartel Tribute Charter', stipend: 3600, bonus: 7, bonusType: 'all_checks' },
    9: { title: 'Shadow Vigo Vault Key', stipend: 5400, bonus: 9, bonusType: 'all_checks' },
    10: { title: 'Syndicate Kingpin Crown', stipend: 7600, bonus: 12, bonusType: 'all_checks' },
    11: { title: 'Rim-Wide Black-Market Seal', stipend: 8600, bonus: 13, bonusType: 'all_checks' },
    12: { title: 'Underlord Sovereign Ledger', stipend: 9800, bonus: 14, bonusType: 'all_checks' },
    15: { title: 'Eternal Cartel Hegemony Ring', stipend: 13600, bonus: 18, bonusType: 'all_checks' },
    20: { title: 'Galactic Shadow Sovereign Crest', stipend: 23000, bonus: 24, bonusType: 'all_checks' },
  },
  civilian: {
    3: { title: 'Senior Guild License', stipend: 600, bonus: 3, bonusType: 'intellect_check' },
    5: { title: 'Director’s Charter Seal', stipend: 1400, bonus: 5, bonusType: 'intellect_check' },
    7: { title: 'Core-World Fellowship Medallion', stipend: 2800, bonus: 7, bonusType: 'all_checks' },
    9: { title: 'Grand Consortium Scepter', stipend: 4500, bonus: 9, bonusType: 'all_checks' },
    10: { title: 'Apex Sector Laureate Regalia', stipend: 6500, bonus: 12, bonusType: 'all_checks' },
    11: { title: 'Supreme Industry Charter', stipend: 7500, bonus: 13, bonusType: 'all_checks' },
    12: { title: 'Galactic Guild Sovereign Mantle', stipend: 8500, bonus: 14, bonusType: 'all_checks' },
    15: { title: 'Eternal Civic Laureate Crown', stipend: 12000, bonus: 18, bonusType: 'all_checks' },
    20: { title: 'Tier XX Cosmic Charter Regalia', stipend: 21000, bonus: 24, bonusType: 'all_checks' },
  },
};

export function getTrackCommendation(
  trackId: PromotionTrackId,
  targetTier: number
): TrackCommendationDef | null {
  const def = COMMENDATION_TABLE[trackId]?.[targetTier];
  if (!def) return null;
  const checkLabel =
    def.bonusType === 'combat_check'
      ? 'Combat Checks'
      : def.bonusType === 'diplomacy_check'
        ? 'Diplomacy & Charisma Checks'
        : def.bonusType === 'intellect_check'
          ? 'Intellect Checks'
          : 'All Stat & Command Checks';
  return {
    ...def,
    summary: `+${def.stipend.toLocaleString()} cr/yr stipend · +${def.bonus} ${checkLabel}`,
  };
}
