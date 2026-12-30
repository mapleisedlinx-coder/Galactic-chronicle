import { clampInteger as clamp } from '../limits';
import {
  buildDoctrineCabinetSummary,
  buildDoctrineCrisisEvent,
  evaluateCabinetSynergiesAndFrictions,
  inferDecreePillar,
} from '../doctrineChamber';
import type {
  CharacterState,
  ChronicleEntry,
  DivergenceEngineEvaluation,
  DoctrineCrisisTheme,
  EraTransition,
  EventData,
  GalacticTimelineState,
  GameCatalog,
} from '../types';
import type { RngFn } from './rules';
import { getTierAuthorityProfile } from './authority';
import { findJobInStateOrCatalog } from './registry';
import { ensureGalacticTimelineState } from './timeline';
import { PROCEDURAL_CRISIS_VECTORS } from './alternateEras';
import { getHighTierTransitionChoices } from './transitions';

/**
 * Advances the procedural galactic timeline state by 1 year during `ageUpYear`:
 * - Pays annual stipends from enacted Supreme Galactic Decrees
 * - Applies tier-scaled passive faction hegemony drift (Tier 1-2 = 0, Tier 7-10 = +2..+4/yr)
 * - In divergent timelines (or when holding Tier 7+ office), generates dynamic Canon/Legends
 *   World-State Dispatches and planetary front updates.
 */
export function stepProceduralGalacticYear(
  state: CharacterState,
  catalog: GameCatalog,
  nextYear: number,
  nextAge: number,
  rng: RngFn = Math.random
): {
  galacticState: GalacticTimelineState;
  decreeStipendTotal: number;
  decreeRevenue: number;
  decreeUpkeep: number;
  annualHeatDelta: number;
  annualCorruptionDelta: number;
  annualStabilityDelta: number;
  triggeredAnnualCrisisEventId?: string;
  triggeredAnnualCrisisEvent?: EventData;
  dispatchEntries: ChronicleEntry[];
} {
  const gState = ensureGalacticTimelineState(state, catalog);
  const profile = getTierAuthorityProfile(state, catalog);
  const nextPower = { ...gState.factionPowerBalance };
  const nextOverrides = { ...gState.planetControlOverrides };
  const nextLoreLog = [...gState.proceduralLoreLog];
  const dispatchEntries: ChronicleEntry[] = [];

  // 1. Signed Cabinet fiscal & political ripples from active Doctrines & Institutions
  const cabinet = buildDoctrineCabinetSummary(state, gState, profile.effectiveAuthorityTier);
  const synFric = evaluateCabinetSynergiesAndFrictions(cabinet.activeDoctrines);

  const decreeRevenue = state.prison ? 0 : cabinet.netAnnualRevenue;
  const decreeUpkeep = state.prison ? 0 : cabinet.netAnnualUpkeep;
  const decreeStipendTotal = decreeRevenue - decreeUpkeep;
  const annualHeatDelta = state.prison ? 0 : cabinet.netAnnualHeatDelta;
  const annualCorruptionDelta = state.prison ? 0 : cabinet.netAnnualCorruptionDelta;
  const annualStabilityDelta = state.prison ? 0 : cabinet.netAnnualStabilityDelta;

  if (!state.prison && synFric.rivalSuppressionPerYear > 0) {
    for (const fid of Object.keys(nextPower)) {
      if (fid !== state.factionId) {
        nextPower[fid] = clamp(nextPower[fid] - synFric.rivalSuppressionPerYear, 5, 100);
      }
    }
  }

  // 2. Tier-scaled annual faction hegemony influence across all 20 tiers:
  // Tiers 1-2: 0; Tiers 3-4: +1; Tiers 5-7: +2; Tiers 8-11: +3; Tiers 12-15: +4; Tiers 16-18: +5; Tiers 19-20: +6
  const annualTierDrift =
    profile.effectiveAuthorityTier >= 19
      ? 6
      : profile.effectiveAuthorityTier >= 16
        ? 5
        : profile.effectiveAuthorityTier >= 12
          ? 4
          : profile.effectiveAuthorityTier >= 8
            ? 3
            : profile.effectiveAuthorityTier >= 5
              ? 2
              : profile.effectiveAuthorityTier >= 3
                ? 1
                : 0;

  if (annualTierDrift > 0 && !state.prison) {
    nextPower[state.factionId] = clamp(
      (nextPower[state.factionId] ?? 45) + annualTierDrift,
      5,
      100
    );
  }

  const nextStability = clamp(gState.galacticStability + annualStabilityDelta, 0, 100);

  // 3. Annual Regime Scrutiny Governance Audit Crisis check
  let triggeredAnnualCrisisEventId: string | undefined;
  let triggeredAnnualCrisisEvent: EventData | undefined;
  if (
    !state.prison &&
    cabinet.activeDoctrines.length > 0 &&
    cabinet.scrutinyScore >= 68 &&
    rng() < (cabinet.scrutinyScore >= 82 ? 0.45 : 0.25)
  ) {
    const newestDoc = cabinet.activeDoctrines[0];
    const pillar = inferDecreePillar(newestDoc);
    const themeByPillar: Record<typeof pillar, DoctrineCrisisTheme> = {
      martial: 'rival_offensive',
      commerce: 'tax_revolt',
      orthodoxy: 'senate_coup',
      shadow: 'ethics_leak',
      civic: 'ministry_deadlock',
    };
    const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
    const auditEvent = buildDoctrineCrisisEvent({
      theme: themeByPillar[pillar],
      mode: 'annual_audit',
      doctrineTitle: newestDoc.title,
      factionId: state.factionId,
      factionName: currentFaction?.shortName ?? state.factionId,
      eraId: state.eraId,
      year: nextYear,
    });
    triggeredAnnualCrisisEvent = auditEvent;
    triggeredAnnualCrisisEventId = auditEvent.id;
  }

  // 4. Procedural World-State Dispatches in Divergent Timelines or at Tier 7+ Command
  const alt = gState.activeAlternateEra;
  if (
    (gState.timelineMode === 'divergent' && alt) ||
    profile.effectiveAuthorityTier >= 7
  ) {
    const yearOffset = Math.abs(nextYear - (alt?.divergedYear ?? 0));
    if (yearOffset > 0 && yearOffset % 2 === 0 && rng() < 0.75) {
      const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
      const facName = currentFaction?.shortName ?? state.factionId;
      const planet =
        catalog.planets[(Math.abs(nextYear) + nextAge) % Math.max(1, catalog.planets.length)];

      if (planet && profile.effectiveAuthorityTier >= 7 && rng() < 0.5) {
        nextOverrides[planet.id] = state.factionId;
        dispatchEntries.push({
          id: `proc_disp_${nextYear}_${nextAge}`,
          year: nextYear,
          age: nextAge,
          type: 'faction',
          title: `Galactic Front Dispatch: ${planet.name} Realigned`,
          body: `[${alt ? alt.name : 'High Command Dispatch'} · Tier ${profile.rankTier} Authority] Under your strategic doctrine, ${planet.name} (${planet.region}) formally aligned with ${facName} as defenses fortified against the ${alt?.crisisVector ?? 'sector crisis'}.`,
        });
      } else {
        const crisisName =
          alt?.crisisVector ??
          PROCEDURAL_CRISIS_VECTORS[Math.abs(nextYear) % PROCEDURAL_CRISIS_VECTORS.length];
        dispatchEntries.push({
          id: `proc_disp_${nextYear}_${nextAge}`,
          year: nextYear,
          age: nextAge,
          type: 'faction',
          title: `HoloNet Strategic Chronicle — ${alt ? alt.shortName : facName}`,
          body: `[Canon/Legends Procedural Lore] Fleet intelligence reports shifting hyperlane activity tied to the ${crisisName}. Your Tier ${profile.rankTier} authority (${profile.impactPct}% Galactic Impact) keeps ${facName} Hegemony at ${nextPower[state.factionId] ?? 50}%.`,
        });
      }
    }
  }

  return {
    galacticState: {
      ...gState,
      galacticStability: nextStability,
      planetControlOverrides: nextOverrides,
      factionPowerBalance: nextPower,
      proceduralLoreLog: nextLoreLog,
    },
    decreeStipendTotal,
    decreeRevenue,
    decreeUpkeep,
    annualHeatDelta,
    annualCorruptionDelta,
    annualStabilityDelta,
    triggeredAnnualCrisisEventId,
    triggeredAnnualCrisisEvent,
    dispatchEntries,
  };
}

/**
 * DivergenceEngine: Checks if high-tier characters (Chancellor, Supreme General, etc.)
 * meet specific stat thresholds for unconventional choices, allowing them to force historical
 * timeline branches that would otherwise be predetermined.
 */
export function evaluateDivergenceEngine(
  state: CharacterState,
  transition: EraTransition,
  catalog: GameCatalog
): DivergenceEngineEvaluation {
  const profile = getTierAuthorityProfile(state, catalog);
  const currentJob = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  const rankTitle = currentJob?.title ?? `Tier ${profile.rankTier} Commander`;
  const reasons: string[] = [];

  if (profile.rankTier < 15) {
    reasons.push(
      profile.rankTier >= 14
        ? `Threshold of Supremacy reached (Tier ${profile.rankTier}). Claiming True Supremacy & Timeline Divergence requires Rank Tier 15+.`
        : profile.rankTier >= 6
          ? `Claiming True Supremacy requires Rank Tier 15+ (Current: Tier ${profile.rankTier}). Faction Preservation is available at Tier 6+ while you climb.`
          : `Requires Rank Tier 15+ to claim True Supremacy Timeline Divergence (Current: Tier ${profile.rankTier}). Tier 6+ unlocks Faction Preservation.`
    );
    return {
      isEligibleForDivergence: false,
      effectiveAuthorityTier: profile.effectiveAuthorityTier,
      rankTitle,
      unconventionalChoicesCount: 0,
      statRequirementSummary:
        'Requires Tier 15+ True Supremacy & High Command Stats (Intellect/Combat/Charisma 65+)',
      forcedBranchAvailable: false,
      reasons,
      divergenceChoices: [],
    };
  }

  const intellect = state.stats.intellect;
  const combat = state.stats.combat;
  const charisma = state.stats.charisma;
  const forceLevel = state.forceSensitive ? state.forceLevel : 0;
  const factionRep = state.factionRep[state.factionId] ?? 0;

  const hasStatThreshold =
    intellect >= 65 || combat >= 65 || charisma >= 65 || forceLevel >= 65;
  const hasRepThreshold = factionRep >= 35;

  if (!hasStatThreshold) {
    reasons.push(
      `Requires at least one primary stat (Intellect, Combat, Charisma, or Force) at 65+. (Current: INT ${intellect}, CBM ${combat}, CHR ${charisma})`
    );
  }
  if (!hasRepThreshold) {
    reasons.push(`Requires faction standing 35+. (Current: ${factionRep})`);
  }

  const choices = getHighTierTransitionChoices(transition, state, catalog).filter(
    (c) => Boolean(c.isTimelineDivergence)
  );
  const isEligibleForDivergence = reasons.length === 0 && choices.length > 0;

  return {
    isEligibleForDivergence,
    effectiveAuthorityTier: profile.effectiveAuthorityTier,
    rankTitle,
    unconventionalChoicesCount: choices.length,
    statRequirementSummary: `Tier ${profile.rankTier} Command Standing (INT ${intellect}/65, CBM ${combat}/65, CHR ${charisma}/65, Rep ${factionRep}/35)`,
    forcedBranchAvailable: isEligibleForDivergence,
    reasons,
    divergenceChoices: isEligibleForDivergence ? choices : [],
  };
}
