import {isScenarioCurrentJob} from './sovereignScenario/model';
import {historicalEventImpactTier} from './governance/historicalEventAuthority';
import { difficultyPolicy } from './difficulty';
import { prependChronicle } from './chronicle/entries';
import type { RngFn } from './enginePrimitives';
import { clampInteger as clamp } from './limits';
import eraClimatesJson from '../data/era_climates.json';
import { makeMonotonicChronicleId } from './chronicleIds';
import type {
  BranchingEventOutcome,
  CharacterState,
  ChronicleEntry,
  DecisionRippleRecord,
  DecisionRippleScope,
  EraClimateProfile,
  EventChoice,
  EventData,
  GameCatalog,
  LoreCategory,
  LoreMasteryState,
  LoreMasterySummary,
  LorePerkDefinition,
} from './types';



const ERA_CLIMATES_MAP: Record<string, EraClimateProfile> = (
  eraClimatesJson as unknown as { eras: Record<string, EraClimateProfile> }
).eras;

const FALLBACK_CLIMATE: EraClimateProfile = {
  eraId: 'default',
  activeConditionTitle: 'Galactic Standard Traffic',
  shortStatusLine: 'Standard Lanes · Normal Prices & Policing',
  activeConditionSummary:
    'Hyperlane traffic, customs policing, and commodity prices operate within baseline galactic norms.',
  livingCostMultiplier: 1.0,
  travelFareMultiplier: 1.0,
  policingHeatMultiplier: 1.0,
  checkpointInspectionChance: 0.14,
  warDraftChance: 0.02,
  forcePressure: 'neutral',
  dailyLifeEffects: [
    'Baseline planetary living expenses and commercial transit fares',
    'Routine customs scans at major starports',
  ],
};

/**
 * Strict High-Tier Galactic Impact Thresholds:
 * - Tiers 0–13: Personal & operational/sector duties ONLY (0% galactic canon alteration).
 * - Tier 14: Threshold of Supremacy — first galactic sector & warfront impact (25%).
 * - Tiers 15–20: True Supremacy — full galactic regime, Throne Perks & Canon Divergence authority.
 */
export const GALACTIC_SECTOR_IMPACT_MIN_TIER = 14;
export const GALACTIC_CANON_IMPACT_MIN_TIER = 15;

export function getAllEraClimates(): EraClimateProfile[] {
  return Object.values(ERA_CLIMATES_MAP);
}

export function getEraClimateProfile(eraId: string): EraClimateProfile {
  return ERA_CLIMATES_MAP[eraId] ?? { ...FALLBACK_CLIMATE, eraId };
}

export function getCharacterRankTier(state: CharacterState, catalog?: GameCatalog | null): number {
  if(isScenarioCurrentJob(state))return 0;
  const job = state.currentJobId
    ? catalog?.jobs.find((j) => j.id === state.currentJobId)
    : undefined;
  if (job) return clamp(job.rankTier, 0, 20);
  if (!state.currentJobId) return 0;
  return clamp(state.highestRankTier ?? 1, 0, 20);
}

export function getDecisionImpactScope(rankTier: number): {
  scope: DecisionRippleScope;
  label: string;
  canAffectGalaxy: boolean;
  canRewriteCanon: boolean;
  hint: string;
} {
  if (rankTier >= GALACTIC_CANON_IMPACT_MIN_TIER) {
    return {
      scope: 'galactic',
      label: 'True Supremacy Scope',
      canAffectGalaxy: true,
      canRewriteCanon: true,
      hint: 'Your True Supremacy rank (Tier 15+) lets major decisions shift galactic history and canon.',
    };
  }
  if (rankTier >= GALACTIC_SECTOR_IMPACT_MIN_TIER) {
    return {
      scope: 'sector',
      label: 'Threshold of Supremacy Scope',
      canAffectGalaxy: true,
      canRewriteCanon: false,
      hint: 'Tier 14 shapes sector fronts (25% Impact); Tier 15+ unlocks True Supremacy and full Canon Divergence.',
    };
  }
  if (rankTier >= 5) {
    return {
      scope: 'local',
      label: 'Personal & Local Scope',
      canAffectGalaxy: false,
      canRewriteCanon: false,
      hint: 'Decisions ripple across your life, crew, and sector. Threshold of Supremacy unlocks at Tier 14+.',
    };
  }
  return {
    scope: 'personal',
    label: 'Personal Life Scope',
    canAffectGalaxy: false,
    canRewriteCanon: false,
    hint: 'Choices shape your survival, family, debts, and reputation. Galactic impact begins at Tier 14+.',
  };
}

export function sanitizeLoreMasteryState(input: unknown): LoreMasteryState {
  if (!input || typeof input !== 'object') {
    return { studiedLoreIds: [], livedHistoricalEventIds: [] };
  }
  const rec = input as Record<string, unknown>;
  const studiedLoreIds = Array.isArray(rec.studiedLoreIds)
    ? Array.from(new Set(rec.studiedLoreIds.filter((x): x is string => typeof x === 'string')))
    : [];
  const livedHistoricalEventIds = Array.isArray(rec.livedHistoricalEventIds)
    ? Array.from(
        new Set(rec.livedHistoricalEventIds.filter((x): x is string => typeof x === 'string'))
      )
    : [];
  return { studiedLoreIds, livedHistoricalEventIds };
}

export function sanitizeDecisionRipples(input: unknown): DecisionRippleRecord[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((item): item is DecisionRippleRecord => {
      if (!item || typeof item !== 'object') return false;
      const r = item as Record<string, unknown>;
      return (
        typeof r.id === 'string' &&
        typeof r.title === 'string' &&
        typeof r.triggerYear === 'number' &&
        (r.status === 'pending' || r.status === 'resolved')
      );
    })
    .slice(0, 36);
}

export function computeLoreMasterySummary(
  state: CharacterState,
  catalog?: GameCatalog | null
): LoreMasterySummary {
  const mastery = sanitizeLoreMasteryState(state.loreMastery);
  const countsByCategory: Record<LoreCategory, number> = {
    eras: 0,
    battles_legends: 0,
    factions: 0,
    worlds: 0,
    force_traditions: 0,
    species_tech: 0,
    galactic_society: 0,
    underworld: 0,
  };

  const loreById = new Map((catalog?.lore ?? []).map((entry) => [entry.id, entry]));
  for (const id of mastery.studiedLoreIds) {
    const entry = loreById.get(id);
    if (entry && entry.category in countsByCategory) {
      countsByCategory[entry.category] += 1;
    }
  }

  const studiedCount = mastery.studiedLoreIds.length;
  const livedEventsCount = mastery.livedHistoricalEventIds.length;
  const totalMasteryPoints = studiedCount + livedEventsCount;

  const historyProgress = countsByCategory.eras + countsByCategory.battles_legends + Math.min(2, livedEventsCount);
  const diplomacyProgress = countsByCategory.factions + countsByCategory.galactic_society;
  const forceProgress = countsByCategory.force_traditions;
  const underworldProgress = countsByCategory.underworld + countsByCategory.worlds;

  const perks: LorePerkDefinition[] = [
    {
      id: 'perk_archival_strategist',
      title: 'Archival Strategist',
      summary: '+4 Intellect on historical flashpoint checks & -12% era checkpoint risk',
      requirementLabel: 'Study 3 Era / Battle entries or live through flashpoints',
      unlocked: historyProgress >= 3,
      progressCurrent: Math.min(3, historyProgress),
      progressTarget: 3,
    },
    {
      id: 'perk_diplomatic_precedent',
      title: 'Diplomatic Precedent',
      summary: '+4 Charisma on political & faction checks; unlocks Charter lore choices',
      requirementLabel: 'Study 2 Faction or Galactic Society entries',
      unlocked: diplomacyProgress >= 2,
      progressCurrent: Math.min(2, diplomacyProgress),
      progressTarget: 2,
    },
    {
      id: 'perk_holocron_adept',
      title: 'Holocron Adept',
      summary: '+4 Force / Intellect on Force events & reduces purge detection risk',
      requirementLabel: 'Study 2 Force Lore entries',
      unlocked: forceProgress >= 2,
      progressCurrent: Math.min(2, forceProgress),
      progressTarget: 2,
    },
    {
      id: 'perk_smuggler_almanac',
      title: "Spacer's Almanac",
      summary: '-20% era policing heat gain & -10% starport checkpoint risk',
      requirementLabel: 'Study 2 Underworld or Planetary Atlas entries',
      unlocked: underworldProgress >= 2,
      progressCurrent: Math.min(2, underworldProgress),
      progressTarget: 2,
    },
    {
      id: 'perk_living_historian',
      title: 'Living Historian',
      summary: '+3 to ALL event stat checks & unlocks specialist historical options',
      requirementLabel: 'Reach 6 combined studied entries & lived historical events',
      unlocked: totalMasteryPoints >= 6,
      progressCurrent: Math.min(6, totalMasteryPoints),
      progressTarget: 6,
    },
  ];

  const unlockedPerks = perks.filter((p) => p.unlocked);
  const hasArchival = perks[0].unlocked;
  const hasDiplomatic = perks[1].unlocked;
  const hasHolocron = perks[2].unlocked;
  const hasAlmanac = perks[3].unlocked;
  const hasLivingHistorian = perks[4].unlocked;

  return {
    studiedCount,
    livedEventsCount,
    totalMasteryPoints,
    countsByCategory,
    perks,
    unlockedPerks,
    eventCheckBonusAll: hasLivingHistorian ? 3 : 0,
    historicalCheckBonus: hasArchival ? 4 : 0,
    diplomacyCheckBonus: hasDiplomatic ? 4 : 0,
    forceCheckBonus: hasHolocron ? 4 : 0,
    checkpointRiskReduction: (hasArchival ? 0.12 : 0) + (hasAlmanac ? 0.1 : 0),
    heatDampeningPct: hasAlmanac ? 20 : 0,
  };
}

export function studyLoreEntry(
  state: CharacterState,
  loreId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string; newlyUnlockedPerks: string[] } {
  const entry = (catalog.lore ?? []).find((l) => l.id === loreId);
  if (!entry) {
    return { state, success: false, message: 'Codex archive entry not found.', newlyUnlockedPerks: [] };
  }
  const currentMastery = sanitizeLoreMasteryState(state.loreMastery);
  if (currentMastery.studiedLoreIds.includes(loreId)) {
    return {
      state,
      success: false,
      message: `Already mastered "${entry.title}".`,
      newlyUnlockedPerks: [],
    };
  }

  const prevSummary = computeLoreMasterySummary(state, catalog);
  const prevUnlockedSet = new Set(prevSummary.unlockedPerks.map((p) => p.id));

  const nextMastery: LoreMasteryState = {
    ...currentMastery,
    studiedLoreIds: [...currentMastery.studiedLoreIds, loreId],
  };

  // Reward first 8 deliberate studies with a small, grounded Intellect & Morale bump
  const grantStatBump = currentMastery.studiedLoreIds.length < 8;
  const nextStats = grantStatBump
    ? {
        ...state.stats,
        intellect: clamp(state.stats.intellect + 1, 0, 100),
        morale: clamp(state.stats.morale + 1, 0, 100),
      }
    : state.stats;

  const candidateState: CharacterState = {
    ...state,
    stats: nextStats,
    loreMastery: nextMastery,
  };

  const nextSummary = computeLoreMasterySummary(candidateState, catalog);
  const newlyUnlocked = nextSummary.unlockedPerks.filter((p) => !prevUnlockedSet.has(p.id));
  const newlyUnlockedNames = newlyUnlocked.map((p) => p.title);

  const chronicleAdd: ChronicleEntry[] =
    newlyUnlocked.length > 0
      ? [
          {
            id: makeMonotonicChronicleId(
              'lore_perk',
              state.currentYear,
              state.age,
              state.chronicle.length + 1
            ),
            year: state.currentYear,
            age: state.age,
            type: 'milestone',
            title: `Lore Mastery Unlocked: ${newlyUnlockedNames.join(', ')}`,
            body: `Studying "${entry.title}" completed new historical insight: ${newlyUnlocked.map((p) => p.summary).join(' · ')}.`,
          },
        ]
      : [];

  const nextState: CharacterState = {
    ...candidateState,
    chronicle: prependChronicle(chronicleAdd, state.chronicle),
  };

  const perkNote =
    newlyUnlockedNames.length > 0 ? ` Unlocked Lore Perk: ${newlyUnlockedNames.join(', ')}!` : '';
  const statNote = grantStatBump ? ' (+1 Intellect, +1 Morale)' : '';

  return {
    state: nextState,
    success: true,
    message: `Mastered "${entry.title}"${statNote}.${perkNote}`,
    newlyUnlockedPerks: newlyUnlockedNames,
  };
}

export function getLoreStatBonusForEventChoice(
  state: CharacterState,
  event: EventData | undefined,
  choice: EventChoice,
  catalog?: GameCatalog | null
): { bonus: number; label: string | null } {
  const summary = computeLoreMasterySummary(state, catalog);
  let bonus = summary.eventCheckBonusAll;
  const reasons: string[] = [];
  if (summary.eventCheckBonusAll > 0) {
    reasons.push('Living Historian');
  }

  const stat = choice.stat_check?.stat;
  if (
    summary.historicalCheckBonus > 0 &&
    (event?.category === 'galactic' || stat === 'intellect' || stat === 'intelligence')
  ) {
    bonus += summary.historicalCheckBonus;
    reasons.push('Archival Strategist');
  }
  if (
    summary.diplomacyCheckBonus > 0 &&
    (event?.category === 'faction' || stat === 'charisma')
  ) {
    bonus += summary.diplomacyCheckBonus;
    reasons.push('Diplomatic Precedent');
  }
  if (
    summary.forceCheckBonus > 0 &&
    (event?.category === 'force' || stat === 'forceLevel')
  ) {
    bonus += summary.forceCheckBonus;
    reasons.push('Holocron Adept');
  }
  if (choice.lore_insight_category && summary.countsByCategory[choice.lore_insight_category] > 0) {
    bonus += 6;
    reasons.push(choice.lore_insight_label ?? 'Codex Insight');
  }

  return {
    bonus,
    label: bonus > 0 ? `Lore +${bonus} (${reasons[0] ?? 'Codex'})` : null,
  };
}

export function getEraAdjustedLivingCost(basePlanetCost: number, eraId: string): number {
  const climate = getEraClimateProfile(eraId);
  return Math.max(0, Math.round(basePlanetCost * climate.livingCostMultiplier));
}

export function getEraAdjustedTravelCost(baseTravelCost: number, eraId: string): number {
  if (baseTravelCost <= 0) return 0;
  const climate = getEraClimateProfile(eraId);
  return Math.max(50, Math.round(baseTravelCost * climate.travelFareMultiplier));
}

export function getEraAdjustedHeatDelta(
  rawHeatDelta: number,
  state: CharacterState,
  catalog?: GameCatalog | null
): number {
  if (rawHeatDelta <= 0) return rawHeatDelta;
  const climate = getEraClimateProfile(state.eraId);
  const lore = computeLoreMasterySummary(state, catalog);
  const mult = climate.policingHeatMultiplier * (1 - lore.heatDampeningPct / 100);
  return Math.max(1, Math.round(rawHeatDelta * mult));
}

export function evaluateTravelEraCheckpoint(
  state: CharacterState,
  targetPlanetName: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): {
  triggered: boolean;
  fineCredits: number;
  heatDelta: number;
  moraleDelta: number;
  headline: string;
  body: string;
} {
  const climate = getEraClimateProfile(state.eraId);
  const lore = computeLoreMasterySummary(state, catalog);
  const effectiveChance = Math.max(
    0.03,
    Math.min(0.6, climate.checkpointInspectionChance - lore.checkpointRiskReduction)
  );
  if (rng() >= effectiveChance) {
    return {
      triggered: false,
      fineCredits: 0,
      heatDelta: 0,
      moraleDelta: 0,
      headline: '',
      body: '',
    };
  }

  const isHuntedForce =
    climate.forcePressure === 'hunted' && state.forceSensitive && state.forceAlignment >= -20;
  const hasHighHeat = (state.galactic_heat ?? 0) >= 25;
  const hasContraband = Object.values(state.tradeManifest?.cargo ?? {}).some((qty) => qty > 0);
  const smoothTalkPass =
    state.stats.charisma + lore.diplomacyCheckBonus + lore.eventCheckBonusAll >= 72;

  if (smoothTalkPass && !isHuntedForce && !hasHighHeat) {
    return {
      triggered: true,
      fineCredits: 0,
      heatDelta: 0,
      moraleDelta: 2,
      headline: `Cleared ${climate.activeConditionTitle.split('&')[0].trim()} Checkpoint`,
      body: `Orbital security at ${targetPlanetName} flagged your transponder for era inspection, but your composure and paperwork cleared customs without delay.`,
    };
  }

  if (isHuntedForce) {
    const heatDelta = getEraAdjustedHeatDelta(6, state, catalog);
    const fineCredits = Math.min(Math.max(0,state.credits),350);
    return {
      triggered: true,
      fineCredits,
      heatDelta,
      moraleDelta: -4,
      headline: `Purge Patrol Sweep at ${targetPlanetName}`,
      body: `Security scanners lingered on your chain-code during ${climate.activeConditionTitle}. You bribed a dock clerk (${fineCredits.toLocaleString()} cr) and slipped out before Inquisitorial hounds closed in (+${heatDelta} Heat).`,
    };
  }

  if (hasHighHeat || hasContraband) {
    const heatDelta = getEraAdjustedHeatDelta(5, state, catalog);
    const fineCredits = Math.min(Math.max(0,state.credits),500);
    return {
      triggered: true,
      fineCredits,
      heatDelta,
      moraleDelta: -3,
      headline: `Era Customs Inspection at ${targetPlanetName}`,
      body: `Under ${climate.activeConditionTitle}, port inspectors searched your cargo bay, levying ${fineCredits.toLocaleString()} cr in emergency duties (+${heatDelta} Heat).`,
    };
  }

  const fineCredits = Math.min(Math.max(0,state.credits),180);
  return {
    triggered: true,
    fineCredits,
    heatDelta: 0,
    moraleDelta: -1,
    headline: `Wartime Tariff Surcharge at ${targetPlanetName}`,
    body: `Port authorities enforced an era transit surcharge of ${fineCredits.toLocaleString()} cr under ${climate.activeConditionTitle}.`,
  };
}

/**
 * Evaluates annual era-specific live pressures (Imperial COMPNOR sweeps, war drafts, Jedi Purge tension)
 * cleanly during ageUpYear so Star Wars history continuously touches daily life.
 */
export function evaluateAnnualEraPressure(
  state: CharacterState,
  nextYear: number,
  nextAge: number,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): {
  creditsDelta: number;
  moraleDelta: number;
  heatDelta: number;
  repDelta: Record<string, number>;
  logs: ChronicleEntry[];
} {
  const climate = getEraClimateProfile(state.eraId);
  const lore = computeLoreMasterySummary(state, catalog);
  const logs: ChronicleEntry[] = [];
  let creditsDelta = 0;
  let moraleDelta = 0;
  let heatDelta = 0;
  const repDelta: Record<string, number> = {};

  if (nextAge < 18 || state.prison) {
    return { creditsDelta, moraleDelta, heatDelta, repDelta, logs };
  }

  const pressure=difficultyPolicy(state).eraPressure;
  // 1. Wartime Conscription / Draft Pressure (unassigned young adults in war/imperial eras)
  if (!state.currentJobId && nextAge <= 34 && climate.warDraftChance >= 0.1 && rng() < Math.min(.95,climate.warDraftChance*pressure)) {
    const draftAvoidedByLore = lore.diplomacyCheckBonus > 0 || state.stats.charisma >= 65;
    if (draftAvoidedByLore) {
      moraleDelta += 2;
      logs.push({
        id: makeMonotonicChronicleId('era_draft', nextYear, nextAge, state.chronicle.length + 1),
        year: nextYear,
        age: nextAge,
        type: 'life',
        title: `Draft Exemption Secured (${climate.activeConditionTitle.split('&')[0].trim()})`,
        body: `Conscription officers combed your district for fresh recruits, but your civic paperwork and knowledge of charter exemptions kept you free.`,
      });
    } else {
      const levy = Math.min(Math.max(0, state.credits), Math.round(320*pressure));
      creditsDelta -= levy;
      const moraleLoss=Math.round(4*pressure);
      moraleDelta -= moraleLoss;
      logs.push({
        id: makeMonotonicChronicleId('era_draft', nextYear, nextAge, state.chronicle.length + 1),
        year: nextYear,
        age: nextAge,
        type: 'warning',
        title: `Wartime Conscription Sweep`,
        body: `Under ${climate.activeConditionTitle}, press-gang recruiters swept local starports. You bought a temporary civilian deferment for ${levy.toLocaleString()} cr (-${moraleLoss} Morale).`,
      });
    }
  }

  // 2. Jedi Purge / Hunted Force Pressure (Empire, Rebellion, Vong War)
  if (
    climate.forcePressure === 'hunted' &&
    state.forceSensitive &&
    state.forceAlignment >= -15 &&
    rng() < Math.min(.95,Math.max(0.05, 0.16 - (lore.forceCheckBonus > 0 ? 0.06 : 0))*pressure)
  ) {
    const addedHeat = getEraAdjustedHeatDelta(Math.round(4*pressure), state, catalog);
    heatDelta += addedHeat;
    const moraleLoss=Math.round(3*pressure);
    moraleDelta -= moraleLoss;
    logs.push({
      id: makeMonotonicChronicleId('era_purge', nextYear, nextAge, state.chronicle.length + 2),
      year: nextYear,
      age: nextAge,
      type: 'warning',
      title: `Force Purge Surveillance Sweep`,
      body: `Informants reported strange instincts in your sector under ${climate.activeConditionTitle}. You laid low and masked your Force presence (+${addedHeat} Heat, -${moraleLoss} Morale).`,
    });
  }

  return { creditsDelta, moraleDelta, heatDelta, repDelta, logs };
}

/**
 * Builds a tracked Personal/Local/High-Tier Decision Ripple from any impactful event choice.
 * - Uses choice.personal_ripple if authored on the event choice.
 * - Otherwise synthesizes a grounded personal consequence whenever a choice carries
 *   notable credit, heat, rep, job, or historical flashpoint weight!
 */
export function buildDecisionRippleForChoice(
  state: CharacterState,
  event: EventData,
  choice: EventChoice,
  outcome: BranchingEventOutcome | null,
  checkPassed: boolean,
  catalog: GameCatalog
): DecisionRippleRecord | null {
  const rankTier = historicalEventImpactTier(state,catalog);
  const scopeInfo = getDecisionImpactScope(state.sandboxRules?.history === 'fixed' ? Math.min(11, rankTier) : rankTier);

  if (choice.personal_ripple) {
    const tpl = choice.personal_ripple;
    const delay = clamp(tpl.delayYears ?? 2, 1, 4);
    const effectiveScope: DecisionRippleScope =
      choice.galactic_impact_min_tier && rankTier >= choice.galactic_impact_min_tier
        ? scopeInfo.scope
        : rankTier >= GALACTIC_SECTOR_IMPACT_MIN_TIER
          ? scopeInfo.scope
          : 'personal';
    return {
      id: `rip_${event.id}_${choice.id}_${state.currentYear}`,
      title: tpl.title,
      summary: tpl.summary,
      sourceEventId: event.id,
      sourceEventTitle: event.title,
      createdYear: state.currentYear,
      triggerYear: state.currentYear + delay,
      scope: effectiveScope,
      tone: tpl.tone,
      status: 'pending',
      followUpHeadline: tpl.followUpHeadline,
      followUpText: tpl.followUpText,
      creditsDelta: tpl.creditsDelta,
      moraleDelta: tpl.moraleDelta,
      healthDelta: tpl.healthDelta,
      heatDelta: tpl.heatDelta,
      statBonus: tpl.statBonus,
      factionRepDelta: tpl.factionRepDelta,
    };
  }

  if (!outcome) return null;

  const repEntries = Object.entries(outcome.reputation_delta ?? {});
  const biggestRep = repEntries.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
  const bigHeat = (outcome.heat_delta ?? 0) >= 6;
  const bigCredits = Math.abs(outcome.credits_delta ?? 0) >= 800;
  const bigRep = biggestRep && Math.abs(biggestRep[1]) >= 8;
  const isHistorical = event.category === 'galactic' || event.category === 'faction';

  if (!bigHeat && !bigCredits && !bigRep && !isHistorical) {
    return null;
  }

  const delayYears = isHistorical ? 2 : 1;
  const facName = biggestRep
    ? catalog.factions.find((f) => f.id === biggestRep[0])?.shortName ?? biggestRep[0]
    : catalog.factions.find((f) => f.id === state.factionId)?.shortName ?? 'Local Authorities';

  if (bigHeat || (biggestRep && biggestRep[1] <= -8)) {
    return {
      id: `rip_auto_${event.id}_${state.currentYear}`,
      title: `${facName} Retaliation Watch`,
      summary: `Your choice during "${event.title}" left lingering friction with ${facName}.`,
      sourceEventId: event.id,
      sourceEventTitle: event.title,
      createdYear: state.currentYear,
      triggerYear: state.currentYear + delayYears,
      scope: scopeInfo.canAffectGalaxy ? scopeInfo.scope : 'personal',
      tone: 'notoriety',
      status: 'pending',
      followUpHeadline: `Fallout From ${event.title}`,
      followUpText: `Agents tied to ${facName} caught up with your earlier actions during "${event.title}", squeezing your local contacts and forcing you to cover your tracks.`,
      creditsDelta: -Math.min(450, Math.max(120, Math.round(Math.max(0, state.credits) * 0.04))),
      moraleDelta: -3,
      heatDelta: 3,
    };
  }

  if (checkPassed && ((biggestRep && biggestRep[1] >= 8) || (outcome.credits_delta ?? 0) >= 800)) {
    return {
      id: `rip_auto_${event.id}_${state.currentYear}`,
      title: `Gratitude & Favor (${event.title})`,
      summary: `Contacts who witnessed your stand in "${event.title}" remember what you did.`,
      sourceEventId: event.id,
      sourceEventTitle: event.title,
      createdYear: state.currentYear,
      triggerYear: state.currentYear + delayYears,
      scope: scopeInfo.canAffectGalaxy ? scopeInfo.scope : 'personal',
      tone: 'boon',
      status: 'pending',
      followUpHeadline: `Delayed Reward: ${event.title}`,
      followUpText: `Allies from "${event.title}" quietly repaid their debt—routing a lucrative side contract and good word through ${facName}.`,
      creditsDelta: 650,
      moraleDelta: 4,
      factionRepDelta: biggestRep ? { [biggestRep[0]]: 4 } : undefined,
    };
  }

  return {
    id: `rip_auto_${event.id}_${state.currentYear}`,
    title: `Echoes of ${event.title}`,
    summary: `Living through "${event.title}" hardened your instincts for the era ahead.`,
    sourceEventId: event.id,
    sourceEventTitle: event.title,
    createdYear: state.currentYear,
    triggerYear: state.currentYear + delayYears,
    scope: scopeInfo.canAffectGalaxy ? scopeInfo.scope : 'personal',
    tone: 'alliance',
    status: 'pending',
    followUpHeadline: `Personal Reflection: ${event.title}`,
    followUpText: `Years after "${event.title}", the lessons you took from that turning point still guide your judgment in dangerous rooms.`,
    moraleDelta: 3,
    statBonus: { intellect: 1 },
  };
}

/**
 * Resolves any pending personal/high-tier decision ripples whose triggerYear has arrived.
 */
export function resolveDueDecisionRipples(
  state: CharacterState,
  nextYear: number,
  nextAge: number
): {
  nextRipples: DecisionRippleRecord[];
  creditsDelta: number;
  moraleDelta: number;
  healthDelta: number;
  heatDelta: number;
  statBonuses: { intellect: number; combat: number; charisma: number };
  repDeltas: Record<string, number>;
  logs: ChronicleEntry[];
} {
  const existing = sanitizeDecisionRipples(state.decisionRipples);
  if (existing.length === 0) {
    return {
      nextRipples: [],
      creditsDelta: 0,
      moraleDelta: 0,
      healthDelta: 0,
      heatDelta: 0,
      statBonuses: { intellect: 0, combat: 0, charisma: 0 },
      repDeltas: {},
      logs: [],
    };
  }

  let creditsDelta = 0;
  let moraleDelta = 0;
  let healthDelta = 0;
  let heatDelta = 0;
  const statBonuses = { intellect: 0, combat: 0, charisma: 0 };
  const repDeltas: Record<string, number> = {};
  const logs: ChronicleEntry[] = [];

  const nextRipples = existing.map((rip, idx) => {
    if (rip.status !== 'pending' || rip.triggerYear > nextYear) {
      return rip;
    }
    creditsDelta += rip.creditsDelta ?? 0;
    moraleDelta += rip.moraleDelta ?? 0;
    healthDelta += rip.healthDelta ?? 0;
    heatDelta += rip.heatDelta ?? 0;
    if (rip.statBonus?.intellect) statBonuses.intellect += rip.statBonus.intellect;
    if (rip.statBonus?.combat) statBonuses.combat += rip.statBonus.combat;
    if (rip.statBonus?.charisma) statBonuses.charisma += rip.statBonus.charisma;
    for (const [fid, d] of Object.entries(rip.factionRepDelta ?? {})) {
      repDeltas[fid] = (repDeltas[fid] ?? 0) + d;
    }

    const parts: string[] = [];
    if (rip.creditsDelta) {
      parts.push(`${rip.creditsDelta > 0 ? '+' : ''}${rip.creditsDelta.toLocaleString()} cr`);
    }
    if (rip.moraleDelta) {
      parts.push(`${rip.moraleDelta > 0 ? '+' : ''}${rip.moraleDelta} Morale`);
    }
    if (rip.healthDelta) {
      parts.push(`${rip.healthDelta > 0 ? '+' : ''}${rip.healthDelta} Health`);
    }
    if (rip.heatDelta) {
      parts.push(`${rip.heatDelta > 0 ? '+' : ''}${rip.heatDelta} Heat`);
    }
    const effectTail = parts.length > 0 ? ` (${parts.join(' · ')})` : '';
    logs.push({
      id: makeMonotonicChronicleId('ripple', nextYear, nextAge, state.chronicle.length + 10 + idx),
      year: nextYear,
      age: nextAge,
      type: rip.tone === 'notoriety' || rip.tone === 'burden' || rip.tone === 'debt' ? 'warning' : 'event',
      title: `Decision Ripple: ${rip.followUpHeadline}`,
      body: `${rip.followUpText}${effectTail}`,
    });

    return { ...rip, status: 'resolved' as const };
  });

  return {
    nextRipples: nextRipples.slice(0, 36),
    creditsDelta,
    moraleDelta,
    healthDelta,
    heatDelta,
    statBonuses,
    repDeltas,
    logs,
  };
}
