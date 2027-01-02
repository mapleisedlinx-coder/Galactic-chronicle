import { clampInteger as clamp } from '../limits';
import {
  buildDoctrineCabinetSummary,
  buildDoctrineCrisisEvent,
  getCatalogDoctrineDefs,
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
import { governingAppointment } from './historicalAuthority';
import {hasSovereignRatifiedDoctrine} from '../sovereignScenario/treasuryModel';
import { findJobInStateOrCatalog } from './registry';
import { ensureGalacticTimelineState } from './timeline';
import { PROCEDURAL_CRISIS_VECTORS } from './alternateEras';
import { getHighTierTransitionChoices } from './transitions';

/**
 * Advances the procedural galactic timeline state by 1 year during `ageUpYear`:
 * - Pays annual stipends from enacted Supreme Galactic Decrees
 * - Reports actual current institutional context without passive territorial/command gains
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
  const governing = governingAppointment(state,catalog);
  const nextPower = { ...gState.factionPowerBalance };
  const nextOverrides = { ...gState.planetControlOverrides };
  const nextLoreLog = [...gState.proceduralLoreLog];
  const dispatchEntries: ChronicleEntry[] = [];

  // Annual political effects are scoped to an actual current appointment and
  // a ratified public mandate from the same owner, route, office and site.
  // Old historical decrees remain in the Chronicle/state; they don't create
  // fresh annual authority, household cash or unsupported rival suppression.
  const fundedDoctrines = governing ? gState.activeGalacticDecrees.flatMap(record=>{
    const m=record.publicMandate;
    if(record.kind!=='doctrine'||!m||m.owner!==state.id||m.route!==(state.timeline?.id??state.id)||m.office!==governing.job.id||m.siteId!==governing.siteId||m.polity!==governing.polity||record.factionId!==governing.polity||m.year!==record.enactedYear||m.year<governing.station.startedYear||m.year>state.currentYear||!hasSovereignRatifiedDoctrine(state,record))return [];
    const def=getCatalogDoctrineDefs(catalog).find(d=>d.id===record.doctrineId&&m.sourceId==='directive:supreme_decree:'+d.id&&(d.eraIds.includes('all')||d.eraIds.includes(state.eraId))&&(d.factionIds.includes('all')||d.factionIds.includes(governing.polity)));
    if(!def)return [];
    return [{...record,annualCreditModifier:Math.round(def.annualCreditBase+governing.job.salary*def.salaryScaleFactor),annualHeatDelta:def.annualHeatDelta,annualCorruptionDelta:def.annualCorruptionDelta,annualStabilityDelta:def.annualStabilityDelta,statBonus:def.statBonus,pillar:def.pillar}];
  }):[];
  const cabinet = buildDoctrineCabinetSummary(state, {...gState,activeGalacticDecrees:fundedDoctrines}, governing?.tier??0);
  const decreeRevenue = cabinet.netAnnualRevenue;
  const decreeUpkeep = cabinet.netAnnualUpkeep;
  const decreeStipendTotal = decreeRevenue - decreeUpkeep;
  const annualHeatDelta = cabinet.netAnnualHeatDelta;
  const annualCorruptionDelta = cabinet.netAnnualCorruptionDelta;
  const annualStabilityDelta = cabinet.netAnnualStabilityDelta;

  // No rank-driven or cabinet-driven passive power sweep; actual public
  // decisions and bounded regional events remain the source of political change.

  const nextStability = clamp(gState.galacticStability + annualStabilityDelta, 0, 100);

  // 3. Annual Regime Scrutiny Governance Audit Crisis check
  let triggeredAnnualCrisisEventId: string | undefined;
  let triggeredAnnualCrisisEvent: EventData | undefined;
  if (
    !!governing &&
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

  // Contextual dispatches describe documented current office/alternate history;
  // an ambient headline never realigns an arbitrary catalog world.
  const alt = gState.activeAlternateEra;
  if ((gState.timelineMode === 'divergent' && alt) || (governing?.tier??0) >= 7) {
    const yearOffset = Math.abs(nextYear - (alt?.divergedYear ?? 0));
    if (yearOffset > 0 && yearOffset % 2 === 0 && rng() < 0.75) {
      const facName = catalog.factions.find(f => f.id === (governing?.polity??alt?.rulingFactionId))?.shortName ?? 'Regional authorities';
      const crisisName = alt?.crisisVector ?? PROCEDURAL_CRISIS_VECTORS[Math.abs(nextYear) % PROCEDURAL_CRISIS_VECTORS.length];
      const seat = governing&&catalog.planets.find(p=>p.id===governing.siteId)?.name;
      dispatchEntries.push({id:`proc_disp_${nextYear}_${nextAge}`,year:nextYear,age:nextAge,type:'faction',
        title:`HoloNet Strategic Chronicle — ${alt?.shortName??facName}`,
        body:`Fleet intelligence reports shifting hyperlane activity tied to ${crisisName}.${seat?' Your documented command remains at '+seat+'.':''} No new territorial settlement is reported.`});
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
