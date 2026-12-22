import type {
  MilitaryApproachTacticId,
  MilitaryBattleSession,
  MilitaryObjectiveDirectiveId,
} from './types';
import { computeMilitaryRetreatCost } from './militaryCombat';

export interface ShipBayReadinessInput {
  medbayTier: number;
  medbayHealBonus: number;
  armoryTier: number;
  armoryAttackBonus: number;
  holoTableTier: number;
  holoDefenseBonus: number;
}

export interface ApproachSynergyReadout {
  approachId: MilitaryApproachTacticId;
  unlocked: boolean;
  bayName: string;
  badgeText: string;
  lockHint?: string;
}

/**
 * Evaluates how flagship bays and an assigned persistent wingman/fireteam lead
 * amplify each Phase 1 Approach posture, explaining locked upgrades explicitly.
 */
export function evaluateApproachBaySynergies(
  shipBayBuffs: ShipBayReadinessInput | null | undefined,
  wingmanName?: string | null
): Record<MilitaryApproachTacticId, ApproachSynergyReadout> {
  const med = shipBayBuffs?.medbayTier ?? 0;
  const medBonus = shipBayBuffs?.medbayHealBonus ?? 0;
  const arm = shipBayBuffs?.armoryTier ?? 0;
  const armBonus = shipBayBuffs?.armoryAttackBonus ?? 0;
  const holo = shipBayBuffs?.holoTableTier ?? 0;
  const holoBonus = shipBayBuffs?.holoDefenseBonus ?? 0;
  const mate = wingmanName?.trim() || 'assigned squadmate';

  return {
    stealth_spoof: {
      approachId: 'stealth_spoof',
      unlocked: holo >= 1,
      bayName: 'Holo-Table',
      badgeText:
        holo >= 1
          ? `Holo-Table T${holo}: Enemy order intercept (+${holoBonus}% mit)`
          : 'Holo-Table T0 · Locked bonus',
      lockHint:
        holo >= 1
          ? undefined
          : 'Upgrade Holo-Table in Ship Interior to unlock full enemy order intercept.',
    },
    spearhead_assault: {
      approachId: 'spearhead_assault',
      unlocked: arm >= 1,
      bayName: 'Ship Armory',
      badgeText:
        arm >= 1
          ? `Armory T${arm}: +${armBonus} opening salvo with ${mate}`
          : 'Armory T0 · Locked bonus',
      lockHint:
        arm >= 1
          ? undefined
          : 'Upgrade Ship Armory in Ship Interior to unlock heavy opening salvo damage.',
    },
    recon_lock: {
      approachId: 'recon_lock',
      unlocked: med >= 1,
      bayName: 'Bacta Med-Bay',
      badgeText:
        med >= 1
          ? `Med-Bay T${med}: Shields ${mate} (+${medBonus} hull/triage)`
          : 'Med-Bay T0 · Locked bonus',
      lockHint:
        med >= 1
          ? undefined
          : 'Install Bacta Med-Bay in Ship Interior to shorten squad recovery & cut wound risk.',
    },
  };
}

export interface BattleStakesBrief {
  retreatRepairCost: number;
  objectiveLostLabel: string;
  wingmanSurvivalNote: string;
  campaignRibbonPreview: string;
  objectiveSummary: string;
}

/**
 * Previews exact Retreat repair costs, lost objectives, named wingman survival,
 * and the contested-world service ribbon before Phase 2 Retreat or Phase 3 Commit.
 */
export function computeBattleStakesBrief(
  session: Pick<MilitaryBattleSession, 'deployment' | 'theater' | 'playerIntegrity' | 'playerMaxIntegrity'>,
  resolvedRankTier: number,
  selectedObjective: MilitaryObjectiveDirectiveId,
  wingmanName?: string | null
): BattleStakesBrief {
  const retreatRepairCost = computeMilitaryRetreatCost(resolvedRankTier);
  const world = session.deployment.locationName || 'Contested Sector';
  const mate = wingmanName?.trim();
  const hullPct =
    session.playerMaxIntegrity > 0
      ? Math.round((session.playerIntegrity / session.playerMaxIntegrity) * 100)
      : 100;

  const objectiveSummary =
    selectedObjective === 'secure_primary'
      ? `Hold the Line at ${world} — full campaign credit & commendation`
      : selectedObjective === 'salvage_intel'
        ? `Retrieve Stranded Intel & Gear at ${world} — bonus war spoils & telemetry`
        : `Escort Civilians & Protect ${mate ?? 'Squad'} — minimizes casualties & raises public trust`;

  return {
    retreatRepairCost,
    objectiveLostLabel: `Forfeits "${session.deployment.title}" objective at ${world}`,
    wingmanSurvivalNote: mate
      ? hullPct <= 40
        ? `Hull critical (${hullPct}%): retreating preserves ${mate} for future postings.`
        : `${mate} will remain on active roster after extraction (${hullPct}% integrity).`
      : `Orderly withdrawal preserves unit integrity (${hullPct}%) and bills repairs once.`,
    campaignRibbonPreview: `${world} Campaign Ribbon (${session.theater === 'space' ? 'Naval' : 'Ground'})`,
    objectiveSummary,
  };
}
