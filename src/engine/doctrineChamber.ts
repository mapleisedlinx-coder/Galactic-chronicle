import decreeDoctrinesJson from '../data/decree_doctrines.json';
import { makeUniqueChronicleId } from './chronicleIds';
import { getCrewPassiveBonuses } from './expandedSystems';
import { getLoadoutCheckBonuses } from './sandboxFeatures';
import type {
  CharacterState,
  ChronicleEntry,
  DecreeDoctrineDef,
  DecreeDoctrineOption,
  DoctrineCabinetSummary,
  DoctrineCrisisTheme,
  DoctrineFrictionInfo,
  DoctrinePillar,
  DoctrineSynergyInfo,
  EventData,
  GameCatalog,
  GalacticDecreeRecord,
  GalacticTimelineState,
} from './types';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function formatYearLabel(year: number): string {
  if (year < 0) return `${Math.abs(year)} BBY`;
  if (year === 0) return '0 BBY';
  return `${year} ABY`;
}

export const DOCTRINE_PILLAR_LABELS: Record<DoctrinePillar, string> = {
  martial: 'Martial',
  commerce: 'Commerce',
  orthodoxy: 'Orthodoxy',
  shadow: 'Shadow',
  civic: 'Civic Reform',
};

export function inferDecreeKind(dec: GalacticDecreeRecord): 'doctrine' | 'institution' {
  if (dec.kind === 'doctrine' || dec.kind === 'institution') {
    return dec.kind;
  }
  if (
    dec.id.startsWith('decree_acad_') ||
    dec.id.startsWith('decree_super_') ||
    dec.id.startsWith('decree_div_') ||
    dec.id.startsWith('dec_trans_')
  ) {
    return 'institution';
  }
  return 'doctrine';
}

export function inferDecreePillar(dec: GalacticDecreeRecord): DoctrinePillar {
  if (dec.pillar) return dec.pillar;
  const t = dec.title.toLowerCase();
  if (/armada|crusade|fear|fleet|droid|dreadnought|picket|mobilization|puck|battle meditation/.test(t)) {
    return 'martial';
  }
  if (/commerce|trade|tribute|requisition|monopoly|guild|cartel|excise|compact/.test(t)) {
    return 'commerce';
  }
  if (/shadow|surveillance|chain-code|vigo|raid|specforce|intelligence/.test(t)) {
    return 'shadow';
  }
  if (/concordance|wayseeker|solidarity|relief|civic|bacta/.test(t)) {
    return 'civic';
  }
  return 'orthodoxy';
}

export function getMaxDoctrineSlotsForTier(effectiveTier: number): number {
  if (effectiveTier < 7) return 0;
  if (effectiveTier <= 8) return 1;
  if (effectiveTier <= 11) return 2;
  if (effectiveTier <= 14) return 3;
  if (effectiveTier <= 17) return 4;
  return 5;
}

/**
 * Evaluates character primary stat including equipped gear, stronghold wings,
 * ship refits, relics, custom droids, ship crew, milestone gear, Force powers, and mentorship.
 */
export function getDoctrineEffectiveStatValue(
  state: CharacterState,
  catalog: GameCatalog,
  stat: 'intellect' | 'combat' | 'charisma' | 'forceLevel'
): number {
  const base =
    stat === 'forceLevel'
      ? state.forceSensitive
        ? state.forceLevel
        : 0
      : state.stats[stat] ?? 0;

  let bonus = 0;

  // Milestone unique gear passives
  for (const item of state.ownedUniqueGear ?? []) {
    const p = item.passiveBonus;
    if (!p) continue;
    if (p.type === 'all_checks') bonus += p.value;
    else if (stat === 'combat' && p.type === 'combat_check') bonus += p.value;
    else if (stat === 'charisma' && p.type === 'diplomacy_check') bonus += p.value;
    else if (stat === 'intellect' && p.type === 'intellect_check') bonus += p.value;
  }

  // Learned Force power passives
  if (state.forceSensitive && catalog.forcePowers.length > 0) {
    const learned = new Set(state.learnedForcePowerIds ?? []);
    for (const fp of catalog.forcePowers) {
      if (!learned.has(fp.id) || !fp.passive_bonus) continue;
      if (fp.passive_bonus.type === 'all_checks') bonus += fp.passive_bonus.value;
      else if (stat === 'combat' && fp.passive_bonus.type === 'combat_check') {
        bonus += fp.passive_bonus.value;
      } else if (stat === 'charisma' && fp.passive_bonus.type === 'diplomacy_check') {
        bonus += fp.passive_bonus.value;
      } else if (stat === 'intellect' && fp.passive_bonus.type === 'intellect_check') {
        bonus += fp.passive_bonus.value;
      }
    }
  }

  // Crew & Loadout bonuses (gear, wings, ship refits, relics, droids)
  const crewBonus = getCrewPassiveBonuses(state);
  bonus += crewBonus.allChecks;
  if (stat === 'combat') bonus += crewBonus.combatChecks;
  else if (stat === 'charisma') bonus += crewBonus.charismaChecks;
  else if (stat === 'intellect') bonus += crewBonus.intellectChecks;

  const loadoutBonus = getLoadoutCheckBonuses(state);
  bonus += loadoutBonus.all;
  if (stat === 'combat') bonus += loadoutBonus.combat;
  else if (stat === 'charisma') bonus += loadoutBonus.charisma;
  else if (stat === 'intellect') bonus += loadoutBonus.intellect;
  else if (stat === 'forceLevel' && state.forceSensitive) bonus += loadoutBonus.forceLevel;

  // Mentorship master specialty bonus
  const activeMaster = state.mentorship?.activeMaster;
  if (activeMaster && activeMaster.specialty === stat) {
    bonus += Math.floor(activeMaster.bond / 20);
  }

  return Math.max(0, base + bonus);
}

export function evaluateCabinetSynergiesAndFrictions(
  doctrines: GalacticDecreeRecord[]
): {
  synergies: DoctrineSynergyInfo[];
  frictions: DoctrineFrictionInfo[];
  upkeepReductionPct: number;
  scrutinyReduction: number;
  scrutinyPenalty: number;
  oddsPenalty: number;
  rivalSuppressionPerYear: number;
  contrabandTradeBonus: number;
} {
  const pillars = doctrines.map((d) => inferDecreePillar(d));
  const pillarSet = new Set<DoctrinePillar>(pillars);

  const synergies: DoctrineSynergyInfo[] = [];
  const frictions: DoctrineFrictionInfo[] = [];

  if (pillarSet.has('martial') && pillarSet.has('commerce')) {
    synergies.push({
      id: 'syn_military_industrial',
      title: 'Military-Industrial Complex',
      effectSummary: '-20% Annual Doctrine Fleet Upkeep & Defense Market Surge',
      upkeepReductionPct: 20,
      scrutinyReduction: 0,
      rivalSuppressionPerYear: 0,
      contrabandTradeBonus: 0,
    });
  }
  if (pillarSet.has('civic') && pillarSet.has('orthodoxy')) {
    synergies.push({
      id: 'syn_enlightened_charter',
      title: 'Enlightened Constitutional Charter',
      effectSummary: '-12 Regime Scrutiny & Calms Planetary Unrest',
      upkeepReductionPct: 0,
      scrutinyReduction: 12,
      rivalSuppressionPerYear: 0,
      contrabandTradeBonus: 0,
    });
  }
  if (pillarSet.has('martial') && pillarSet.has('shadow')) {
    synergies.push({
      id: 'syn_iron_hegemony',
      title: 'Iron Hegemony Apparatus',
      effectSummary: '-4% Rival Faction Hegemony / year',
      upkeepReductionPct: 0,
      scrutinyReduction: 0,
      rivalSuppressionPerYear: 4,
      contrabandTradeBonus: 0,
    });
  }
  if (pillarSet.has('commerce') && pillarSet.has('shadow')) {
    synergies.push({
      id: 'syn_shadow_monopoly',
      title: 'Shadow Syndicate Monopoly',
      effectSummary: '+15% Trade & Smuggling Yield',
      upkeepReductionPct: 0,
      scrutinyReduction: 0,
      rivalSuppressionPerYear: 0,
      contrabandTradeBonus: 0.15,
    });
  }
  if (pillarSet.has('martial') && pillarSet.has('civic')) {
    synergies.push({
      id: 'syn_citizen_defense',
      title: 'Citizen Defense Mobilization',
      effectSummary: '-6 Regime Scrutiny across Garrison Worlds',
      upkeepReductionPct: 0,
      scrutinyReduction: 6,
      rivalSuppressionPerYear: 0,
      contrabandTradeBonus: 0,
    });
  }

  if (pillarSet.has('civic') && pillarSet.has('shadow')) {
    frictions.push({
      id: 'fric_civic_shadow',
      title: 'Constitutional vs. Clandestine Rift',
      penaltySummary: '-10% Ratification Odds · +12 Regime Scrutiny',
      oddsPenalty: 10,
      scrutinyPenalty: 12,
    });
  }
  if (pillarSet.has('commerce') && pillarSet.has('orthodoxy')) {
    frictions.push({
      id: 'fric_commerce_orthodoxy',
      title: 'Mercantile Deregulation vs. State Dogma',
      penaltySummary: '-8% Ratification Odds · +10 Regime Scrutiny',
      oddsPenalty: 8,
      scrutinyPenalty: 10,
    });
  }

  const pillarCounts = new Map<DoctrinePillar, number>();
  for (const p of pillars) {
    pillarCounts.set(p, (pillarCounts.get(p) ?? 0) + 1);
  }
  for (const [p, count] of pillarCounts.entries()) {
    if (count >= 2) {
      frictions.push({
        id: `fric_dup_${p}`,
        title: `Over-Concentrated ${DOCTRINE_PILLAR_LABELS[p]} Power`,
        penaltySummary: '-8% Ratification Odds · +8 Regime Scrutiny',
        oddsPenalty: 8,
        scrutinyPenalty: 8,
      });
    }
  }

  const upkeepReductionPct = Math.min(
    35,
    synergies.reduce((s, x) => s + x.upkeepReductionPct, 0)
  );
  const scrutinyReduction = synergies.reduce((s, x) => s + x.scrutinyReduction, 0);
  const scrutinyPenalty = frictions.reduce((s, x) => s + x.scrutinyPenalty, 0);
  const oddsPenalty = frictions.reduce((s, x) => s + x.oddsPenalty, 0);
  const rivalSuppressionPerYear = synergies.reduce(
    (s, x) => s + x.rivalSuppressionPerYear,
    0
  );
  const contrabandTradeBonus = synergies.reduce((s, x) => s + x.contrabandTradeBonus, 0);

  return {
    synergies,
    frictions,
    upkeepReductionPct,
    scrutinyReduction,
    scrutinyPenalty,
    oddsPenalty,
    rivalSuppressionPerYear,
    contrabandTradeBonus,
  };
}

export function buildDoctrineCabinetSummary(
  state: CharacterState,
  gState: GalacticTimelineState,
  effectiveTier: number
): DoctrineCabinetSummary {
  const maxSlots = getMaxDoctrineSlotsForTier(effectiveTier);
  const allDecrees = gState.activeGalacticDecrees ?? [];
  const activeDoctrines = allDecrees.filter((d) => inferDecreeKind(d) === 'doctrine');
  const activeInstitutions = allDecrees.filter((d) => inferDecreeKind(d) === 'institution');

  const synFric = evaluateCabinetSynergiesAndFrictions(activeDoctrines);

  let netAnnualRevenue = 0;
  let netAnnualUpkeep = 0;
  let netAnnualHeatDelta = 0;
  let netAnnualCorruptionDelta = 0;
  let netAnnualStabilityDelta = 0;

  for (const dec of allDecrees) {
    const isDoc = inferDecreeKind(dec) === 'doctrine';
    let mod = dec.annualCreditModifier ?? 0;
    if (isDoc && mod < 0 && synFric.upkeepReductionPct > 0) {
      mod = Math.round(mod * (1 - synFric.upkeepReductionPct / 100));
    }
    if (mod >= 0) {
      netAnnualRevenue += mod;
    } else {
      netAnnualUpkeep += Math.abs(mod);
    }

    if (isDoc) {
      netAnnualHeatDelta += dec.annualHeatDelta ?? 0;
      netAnnualCorruptionDelta += dec.annualCorruptionDelta ?? 0;
      netAnnualStabilityDelta += dec.annualStabilityDelta ?? 0;
    }
  }

  if (synFric.synergies.some((s) => s.id === 'syn_enlightened_charter')) {
    netAnnualHeatDelta -= 2;
  }
  if (synFric.synergies.some((s) => s.id === 'syn_iron_hegemony')) {
    netAnnualHeatDelta += 2;
  }

  const scrutinyRaw =
    (state.galactic_heat ?? 0) * 0.45 +
    (state.politicalCorruption ?? 0) * 0.5 +
    Math.max(0, 60 - gState.galacticStability) * 0.45 +
    activeDoctrines.length * 8 +
    synFric.scrutinyPenalty -
    synFric.scrutinyReduction;

  const scrutinyScore = clamp(scrutinyRaw, 0, 100);
  const scrutinyLabel: DoctrineCabinetSummary['scrutinyLabel'] =
    scrutinyScore >= 72
      ? 'Critical'
      : scrutinyScore >= 50
        ? 'High'
        : scrutinyScore >= 25
          ? 'Elevated'
          : 'Low';

  const cooldownRemainingYears = Math.max(
    0,
    (gState.decreeCooldownUntilYear ?? state.currentYear) - state.currentYear
  );

  return {
    maxSlots,
    activeDoctrines,
    activeInstitutions,
    occupiedSlots: activeDoctrines.length,
    isFull: maxSlots > 0 && activeDoctrines.length >= maxSlots,
    cooldownRemainingYears,
    scrutinyScore,
    scrutinyLabel,
    synergies: synFric.synergies,
    frictions: synFric.frictions,
    netAnnualCreditDelta: netAnnualRevenue - netAnnualUpkeep,
    netAnnualRevenue,
    netAnnualUpkeep,
    netAnnualHeatDelta,
    netAnnualCorruptionDelta,
    netAnnualStabilityDelta,
  };
}

export function getCatalogDoctrineDefs(catalog: GameCatalog): DecreeDoctrineDef[] {
  const defs = catalog.decreeDoctrines;
  if (Array.isArray(defs) && defs.length > 0) {
    return defs;
  }
  return decreeDoctrinesJson as DecreeDoctrineDef[];
}

export function buildAvailableDecreeDoctrines(
  state: CharacterState,
  catalog: GameCatalog,
  gState: GalacticTimelineState,
  effectiveTier: number,
  baseSalary: number
): DecreeDoctrineOption[] {
  const defs = getCatalogDoctrineDefs(catalog);
  const cabinet = buildDoctrineCabinetSummary(state, gState, effectiveTier);
  const rep = state.factionRep[state.factionId] ?? 0;
  const facShort =
    catalog.factions.find((f) => f.id === state.factionId)?.shortName ?? state.factionId;

  const matched = defs
    .filter((d) => {
      const eraOk = d.eraIds.includes('all') || d.eraIds.includes(state.eraId);
      const facOk = d.factionIds.includes('all') || d.factionIds.includes(state.factionId);
      return eraOk && facOk;
    })
    .sort((a, b) => {
      const aFacSpec = a.factionIds.includes('all') ? 1 : 0;
      const bFacSpec = b.factionIds.includes('all') ? 1 : 0;
      if (aFacSpec !== bFacSpec) return aFacSpec - bFacSpec;
      const aEraSpec = a.eraIds.includes('all') ? 1 : 0;
      const bEraSpec = b.eraIds.includes('all') ? 1 : 0;
      if (aEraSpec !== bEraSpec) return aEraSpec - bEraSpec;
      return a.minTier - b.minTier;
    });

  // Prioritize faction-tailored doctrines plus universal options (up to 6 total, minimum 4 guaranteed)
  const selectedDefs = matched.slice(0, Math.max(4, Math.min(6, matched.length)));
  const activeDoctrineIds = new Set(
    cabinet.activeDoctrines.map((d) => d.doctrineId).filter(Boolean) as string[]
  );
  const recentFailuresCount = (gState.recentFailedDecreeYears ?? []).filter(
    (y) => state.currentYear - y <= 5
  ).length;

  return selectedDefs.map((def) => {
    const annualCreditModifier = Math.round(
      def.annualCreditBase + baseSalary * def.salaryScaleFactor
    );
    const enactmentCostCredits = Math.max(
      12000,
      Math.round((def.enactmentCostBase + baseSalary * 0.45) / 500) * 500
    );
    const effectiveStatValue = getDoctrineEffectiveStatValue(state, catalog, def.minStat.stat);
    const alreadyEnacted = activeDoctrineIds.has(def.id);

    const lockReasons: string[] = [];
    if (effectiveTier < def.minTier) {
      lockReasons.push(`Requires Rank Tier ${def.minTier}+ (Current: Tier ${effectiveTier})`);
    }
    if (rep < def.minFactionRep) {
      lockReasons.push(`Requires +${def.minFactionRep} ${facShort} Standing (Have ${rep})`);
    }
    const statLabel =
      def.minStat.stat === 'forceLevel'
        ? 'Force'
        : def.minStat.stat.charAt(0).toUpperCase() + def.minStat.stat.slice(1);
    if (effectiveStatValue < def.minStat.value) {
      lockReasons.push(
        `Requires ${statLabel} ${def.minStat.value}+ w/ gear (Have ${effectiveStatValue})`
      );
    }
    if (alreadyEnacted) {
      lockReasons.push('Already enacted in Cabinet');
    }

    // Calculate candidate Cabinet synergy/friction if added alongside existing laws
    const hypotheticalList: GalacticDecreeRecord[] = [
      ...cabinet.activeDoctrines,
      {
        id: `sim_${def.id}`,
        title: def.title,
        kind: 'doctrine',
        doctrineId: def.id,
        pillar: def.pillar,
        loreReference: def.loreReference,
        enactedYear: state.currentYear,
        enactedByTitle: 'Candidate',
        factionId: state.factionId,
        rankTier: effectiveTier,
        impactPct: 84,
        summary: def.summary,
        annualCreditModifier,
        statBonus: def.statBonus,
      },
    ];
    const hypotheticalEval = evaluateCabinetSynergiesAndFrictions(hypotheticalList);
    const existingEval = evaluateCabinetSynergiesAndFrictions(cabinet.activeDoctrines);
    const extraFrictionPenalty = Math.max(
      0,
      hypotheticalEval.oddsPenalty - existingEval.oddsPenalty
    );

    const oddsBreakdown: Array<{ label: string; delta: number }> = [
      { label: 'Base Mandate', delta: 58 },
    ];
    const statMarginBonus = clamp(
      Math.round((effectiveStatValue - def.minStat.value) * 0.45),
      -10,
      14
    );
    if (statMarginBonus !== 0) {
      oddsBreakdown.push({ label: `${statLabel} Leverage`, delta: statMarginBonus });
    }
    const repMarginBonus = clamp(Math.round((rep - def.minFactionRep) * 0.25), -8, 10);
    if (repMarginBonus !== 0) {
      oddsBreakdown.push({ label: 'Faction Standing', delta: repMarginBonus });
    }
    const stabilityMod = clamp(Math.round((gState.galacticStability - 55) * 0.25), -12, 10);
    if (stabilityMod !== 0) {
      oddsBreakdown.push({ label: 'Galactic Stability', delta: stabilityMod });
    }
    const senateSupport = state.senateChamberState?.activeBill?.supportPct ?? 0;
    const senateWhipBonus = senateSupport >= 55 ? 10 : 0;
    if (senateWhipBonus > 0) {
      oddsBreakdown.push({ label: 'Senate Whip Majority', delta: senateWhipBonus });
    }
    const cabinetLoadPenalty = -(cabinet.occupiedSlots * 10);
    if (cabinetLoadPenalty !== 0) {
      oddsBreakdown.push({
        label: `Cabinet Load (${cabinet.occupiedSlots} active)`,
        delta: cabinetLoadPenalty,
      });
    }
    if (extraFrictionPenalty > 0) {
      oddsBreakdown.push({ label: 'Ideological Friction', delta: -extraFrictionPenalty });
    }
    const heatCorruptDrag = -Math.round(
      ((state.galactic_heat ?? 0) + (state.politicalCorruption ?? 0)) * 0.22
    );
    if (heatCorruptDrag !== 0) {
      oddsBreakdown.push({ label: 'Heat & Corruption Drag', delta: heatCorruptDrag });
    }
    const failedBillDrag = -(recentFailuresCount * 7);
    if (failedBillDrag !== 0) {
      oddsBreakdown.push({ label: 'Recent Failed Bills', delta: failedBillDrag });
    }

    const totalOdds = oddsBreakdown.reduce((sum, item) => sum + item.delta, 0);
    const ratificationOdds = clamp(totalOdds, 15, 92);

    return {
      id: def.id,
      title: def.title,
      pillar: def.pillar,
      loreReference: def.loreReference,
      summary: def.summary,
      annualCreditModifier,
      stabilityShift: def.stabilityDelta,
      hegemonyBoost: def.hegemonyBoost,
      statBonus: def.statBonus,
      minTier: def.minTier,
      minFactionRep: def.minFactionRep,
      minStat: def.minStat,
      effectiveStatValue,
      enactmentCostCredits,
      heatDelta: def.heatDelta,
      annualHeatDelta: def.annualHeatDelta,
      corruptionDelta: def.corruptionDelta,
      annualCorruptionDelta: def.annualCorruptionDelta,
      annualStabilityDelta: def.annualStabilityDelta,
      moraleDelta: def.moraleDelta,
      rivalRetaliationChance: def.rivalRetaliationChance,
      crisisTheme: def.crisisTheme,
      unlocked: lockReasons.length === 0,
      lockReasons,
      ratificationOdds,
      oddsBreakdown,
      alreadyEnacted,
    };
  });
}

export function buildDoctrineCrisisEvent(params: {
  theme: DoctrineCrisisTheme;
  mode: 'ratification_failed' | 'pyrrhic_scrutiny' | 'annual_audit';
  doctrineTitle: string;
  factionId: string;
  factionName: string;
  eraId: string;
  year: number;
  enactedTitle?: string;
}): EventData {
  const { theme, mode, doctrineTitle, factionId, factionName, eraId, year } = params;
  const safeTheme = theme;
  const safeMode = mode;
  const yearTag = formatYearLabel(year);
  const eventId = `proc_decree_crisis__${safeTheme}__${safeMode}__${factionId}__${year}`;

  const modeContext =
    safeMode === 'ratification_failed'
      ? `Your attempt to push "${doctrineTitle}" through ${factionName} High Command collapsed in open defiance.`
      : safeMode === 'pyrrhic_scrutiny'
        ? `Although "${doctrineTitle}" passed into law, extreme regime scrutiny triggered immediate internal opposition across ${factionName}.`
        : `Overextended Cabinet enforcement of your active decrees triggered a severe governance crisis across ${factionName} in ${yearTag}.`;

  if (safeTheme === 'senate_coup') {
    return {
      id: eventId,
      title: 'Emergency Motion: Vote of No Confidence',
      category: 'faction',
      eras: [eraId],
      factions: [factionId],
      weight: 10,
      prompt: `${modeContext} Rival councilors and sector senators have convened an emergency floor tribunal threatening impeachment or forced demotion.`,
      choices: [
        {
          id: 'crisis_coup_address',
          label: 'Deliver Constitutional Floor Defense',
          risk_hint: 'Charisma 70+ Check — Defeat impeachment or risk demotion',
          stat_check: { stat: 'charisma', threshold: 70 },
          success_outcome: {
            text: 'Your commanding address rallied swing delegations, shattering the censure coalition (+4 Charisma, +6 Stability).',
            stat_changes: { charisma: 4, morale: 6 },
            credits_delta: 0,
            reputation_delta: { [factionId]: 8 },
            death_chance: 0,
            stability_delta: 6,
            heat_delta: -4,
          },
          fail_outcome: {
            text: 'The chamber erupted against your executive overreach! You were stripped of senior rank in humiliation.',
            stat_changes: { morale: -14 },
            credits_delta: -4000,
            reputation_delta: { [factionId]: -20 },
            death_chance: 0,
            impeach_or_demote: true,
            stability_delta: -10,
            corruption_delta: 8,
          },
        },
        {
          id: 'crisis_coup_martial',
          label: 'Deploy Loyal Guard & Suspend Tribunal',
          risk_hint: 'Combat 68+ Check — Crush opposition at heavy Heat cost',
          stat_check: { stat: 'combat', threshold: 68 },
          success_outcome: {
            text: 'Loyal security forces locked down the rotunda, silencing the mutineers (+14 Heat, -6 Stability).',
            stat_changes: { combat: 3, morale: -4 },
            credits_delta: 0,
            reputation_delta: { [factionId]: -6 },
            death_chance: 0,
            heat_delta: 14,
            stability_delta: -6,
          },
          fail_outcome: {
            text: 'Your security sweep backfired catastrophically—officers defected and rival coalitions seized frontier worlds!',
            stat_changes: { health: -10, morale: -15 },
            credits_delta: -6000,
            reputation_delta: { [factionId]: -24 },
            death_chance: 4,
            impeach_or_demote: true,
            rival_seize_planets: 1,
            stability_delta: -14,
          },
        },
        {
          id: 'crisis_coup_bribe',
          label: 'Funnel Patronage to Key Blocs (12,000 cr)',
          risk_hint: 'Costs 12,000 cr & +16 Corruption — Avoids impeachment',
          requirements: { minCredits: 12000 },
          success_outcome: {
            text: 'Backroom patronage bought off just enough votes to table the tribunal—though ethics whispers swirl.',
            stat_changes: { morale: -3 },
            credits_delta: -12000,
            reputation_delta: { [factionId]: -4 },
            death_chance: 0,
            corruption_delta: 16,
            stability_delta: -3,
          },
        },
        {
          id: 'crisis_coup_concede',
          label: 'Concede & Repeal Controversial Law',
          risk_hint: 'Safe Compromise — Drops latest decree to restore order',
          success_outcome: {
            text: 'By conceding your newest Cabinet law to the opposition, you preserved your office and restored fragile calm.',
            stat_changes: { morale: -5 },
            credits_delta: 0,
            reputation_delta: { [factionId]: -6 },
            death_chance: 0,
            repeal_newest_decree: true,
            stability_delta: 10,
            heat_delta: -6,
          },
        },
      ],
    };
  }

  if (safeTheme === 'tax_revolt') {
    return {
      id: eventId,
      title: 'Outer Rim Tax Revolt & Garrison Mutiny',
      category: 'galactic',
      eras: [eraId],
      factions: [factionId],
      weight: 10,
      prompt: `${modeContext} Angry planetary governors and spaceport guilds have halted remittances and invited rival fleets into border sectors.`,
      choices: [
        {
          id: 'crisis_tax_armada',
          label: 'Dispatch Sector Armada Suppression',
          risk_hint: 'Combat 70+ Check — Hold worlds at Heat & Morale cost',
          stat_check: { stat: 'combat', threshold: 70 },
          success_outcome: {
            text: 'Orbital blockades forced rebellious ports back into compliance (+12 Heat, -4 Stability).',
            stat_changes: { combat: 4, morale: -4 },
            credits_delta: -3500,
            reputation_delta: { [factionId]: 4 },
            death_chance: 0,
            heat_delta: 12,
            stability_delta: -4,
          },
          fail_outcome: {
            text: 'Mutinous garrisons shattered your taskforce—rival powers annexed 2 contested worlds in the chaos!',
            stat_changes: { health: -12, morale: -14 },
            credits_delta: -7500,
            reputation_delta: { [factionId]: -18 },
            death_chance: 5,
            rival_seize_planets: 2,
            rival_power_shift: 10,
            stability_delta: -12,
          },
        },
        {
          id: 'crisis_tax_negotiate',
          label: 'Negotiate Provincial Tariff Rebates',
          risk_hint: 'Charisma 66+ Check — Pacify systems peacefully',
          stat_check: { stat: 'charisma', threshold: 66 },
          success_outcome: {
            text: 'Targeted port exemptions brought governors back to the table (+8 Stability, -5 Heat).',
            stat_changes: { charisma: 3, morale: 4 },
            credits_delta: -5500,
            reputation_delta: { [factionId]: 6 },
            death_chance: 0,
            stability_delta: 8,
            heat_delta: -5,
          },
          fail_outcome: {
            text: 'Guild leaders rejected your envoy and aligned a border system with rival factions!',
            stat_changes: { morale: -8 },
            credits_delta: -4500,
            reputation_delta: { [factionId]: -12 },
            death_chance: 0,
            rival_seize_planets: 1,
            stability_delta: -8,
          },
        },
        {
          id: 'crisis_tax_repeal',
          label: 'Suspend Executive Excise & Repeal Law',
          risk_hint: 'Safe Compromise — Relieves revolt by dropping latest decree',
          success_outcome: {
            text: 'Lifting the disputed mandate deflated the tax revolt before rival warships could cross the border.',
            stat_changes: { morale: -4 },
            credits_delta: -2500,
            reputation_delta: { [factionId]: -5 },
            death_chance: 0,
            repeal_newest_decree: true,
            stability_delta: 10,
            heat_delta: -8,
          },
        },
      ],
    };
  }

  if (safeTheme === 'ethics_leak') {
    return {
      id: eventId,
      title: 'HoloNet Patronage & Slush-Fund Leak',
      category: 'career',
      eras: [eraId],
      factions: [factionId],
      weight: 10,
      prompt: `${modeContext} Encrypted ledger holos linking your Cabinet decrees to off-book guild kickbacks are circulating across Core HoloNet channels.`,
      choices: [
        {
          id: 'crisis_leak_audit',
          label: 'Counter-Slice & Discredit the Leak',
          risk_hint: 'Intellect 70+ Check — Erase scandal trail cleanly',
          stat_check: { stat: 'intellect', threshold: 70 },
          success_outcome: {
            text: 'Your slicers proved the ledgers were rival forgeries, clearing your Cabinet (-8 Corruption, +4 Intellect).',
            stat_changes: { intellect: 4, morale: 5 },
            credits_delta: -2000,
            reputation_delta: { [factionId]: 6 },
            death_chance: 0,
            corruption_delta: -8,
            stability_delta: 4,
          },
          fail_outcome: {
            text: 'Auditors traced the accounts straight to your office—triggering formal indictment and forced demotion!',
            stat_changes: { morale: -15 },
            credits_delta: -9000,
            reputation_delta: { [factionId]: -22 },
            death_chance: 0,
            corruption_delta: 18,
            impeach_or_demote: true,
            stability_delta: -10,
          },
        },
        {
          id: 'crisis_leak_settle',
          label: 'Pay Ethics Restitution (14,000 cr)',
          risk_hint: 'Costs 14,000 cr — Contains scandal without demotion',
          requirements: { minCredits: 14000 },
          success_outcome: {
            text: 'Quiet treasury restitution satisfied the oversight committee, though your reputation took a bruise.',
            stat_changes: { morale: -4 },
            credits_delta: -14000,
            reputation_delta: { [factionId]: -8 },
            death_chance: 0,
            corruption_delta: -4,
            stability_delta: 2,
          },
        },
        {
          id: 'crisis_leak_scapegoat',
          label: 'Force Resignation & Repeal Disputed Decree',
          risk_hint: 'Safe Compromise — Drops latest decree & lowers heat',
          success_outcome: {
            text: 'You publicly dissolved the contentious decree and dismissed deputy liaisons, halting the investigation.',
            stat_changes: { morale: -6 },
            credits_delta: -3000,
            reputation_delta: { [factionId]: -6 },
            death_chance: 0,
            repeal_newest_decree: true,
            corruption_delta: -6,
            stability_delta: 6,
          },
        },
      ],
    };
  }

  if (safeTheme === 'rival_offensive') {
    return {
      id: eventId,
      title: 'Rival Coalition Counter-Offensive',
      category: 'galactic',
      eras: [eraId],
      factions: [factionId],
      weight: 10,
      prompt: `${modeContext} Sensing turmoil inside ${factionName}, rival fleets have launched a synchronized strike along your hyperlane frontier.`,
      choices: [
        {
          id: 'crisis_off_counter',
          label: 'Lead Flagship Counter-Strike',
          risk_hint: 'Combat 72+ Check — Break siege or lose contested worlds',
          stat_check: { stat: 'combat', threshold: 72 },
          success_outcome: {
            text: 'Your fleet ambushed the enemy vanguard mid-jump, safeguarding borders (+5 Combat, +6 Hegemony).',
            stat_changes: { combat: 5, morale: 6 },
            credits_delta: -4000,
            reputation_delta: { [factionId]: 10 },
            death_chance: 0,
            stability_delta: 5,
          },
          fail_outcome: {
            text: 'Enemy dreadnoughts punched through sector pickets, seizing 2 worlds and forcing emergency retreat!',
            stat_changes: { health: -16, morale: -12 },
            credits_delta: -6000,
            reputation_delta: { [factionId]: -15 },
            death_chance: 6,
            rival_seize_planets: 2,
            rival_power_shift: 12,
            stability_delta: -12,
          },
        },
        {
          id: 'crisis_off_outmaneuver',
          label: 'Reroute Logistics & Outmaneuver Flank',
          risk_hint: 'Intellect 68+ Check — Blunt rival push tactically',
          stat_check: { stat: 'intellect', threshold: 68 },
          success_outcome: {
            text: 'Predictive astrogation cut off the coalition’s fuel tankers, forcing a withdrawal (+4 Intellect).',
            stat_changes: { intellect: 4, morale: 3 },
            credits_delta: -3500,
            reputation_delta: { [factionId]: 7 },
            death_chance: 0,
            stability_delta: 4,
          },
          fail_outcome: {
            text: 'Delayed convoy encryption cost you a key frontier hyperlane hub.',
            stat_changes: { morale: -9 },
            credits_delta: -4500,
            reputation_delta: { [factionId]: -10 },
            death_chance: 0,
            rival_seize_planets: 1,
            rival_power_shift: 8,
            stability_delta: -8,
          },
        },
        {
          id: 'crisis_off_concede',
          label: 'Cede Border Zone & Repeal Provoking Decree',
          risk_hint: 'De-escalation — Drops latest decree & stabilizes borders',
          success_outcome: {
            text: 'By rolling back the provocative mandate, you persuaded neutral systems to broker an immediate ceasefire.',
            stat_changes: { morale: -6 },
            credits_delta: -2000,
            reputation_delta: { [factionId]: -6 },
            death_chance: 0,
            repeal_newest_decree: true,
            stability_delta: 8,
            heat_delta: -6,
          },
        },
      ],
    };
  }

  // ministry_deadlock
  return {
    id: eventId,
    title: 'Cabinet Ministry Deadlock & Charter Crisis',
    category: 'faction',
    eras: [eraId],
    factions: [factionId],
    weight: 10,
    prompt: `${modeContext} Competing ministries inside ${factionName} are openly sabotaging enforcement directives, paralyzing sector governance.`,
    choices: [
      {
        id: 'crisis_deadlock_broker',
        label: 'Broker Ministerial Unity Accord',
        risk_hint: 'Charisma 68+ Check — Align Cabinet cleanly',
        stat_check: { stat: 'charisma', threshold: 68 },
        success_outcome: {
          text: 'Your closed-door summit resolved jurisdictional feuds and restored Cabinet authority (+6 Stability).',
          stat_changes: { charisma: 4, morale: 5 },
          credits_delta: -2000,
          reputation_delta: { [factionId]: 8 },
          death_chance: 0,
          stability_delta: 6,
          corruption_delta: -4,
        },
        fail_outcome: {
          text: 'Talks collapsed—rebellious ministers forced repeal of your newest decree and damaged your standing.',
          stat_changes: { morale: -10 },
          credits_delta: -3500,
          reputation_delta: { [factionId]: -14 },
          death_chance: 0,
          repeal_newest_decree: true,
          stability_delta: -8,
        },
      },
      {
        id: 'crisis_deadlock_buy',
        label: 'Grant Sector Stipends (10,000 cr)',
        risk_hint: 'Costs 10,000 cr & +10 Corruption — Preserves all laws',
        requirements: { minCredits: 10000 },
        success_outcome: {
          text: 'Discretionary ministry grants quieted the gridlock and kept your decrees intact.',
          stat_changes: { morale: 2 },
          credits_delta: -10000,
          reputation_delta: { [factionId]: 2 },
          death_chance: 0,
          corruption_delta: 10,
          stability_delta: 3,
        },
      },
      {
        id: 'crisis_deadlock_repeal',
        label: 'Dissolve Disputed Mandate Voluntarily',
        risk_hint: 'Safe Compromise — Drops latest decree & cools scrutiny',
        success_outcome: {
          text: 'Withdrawing the disputed mandate ended the deadlock and restored institutional trust.',
          stat_changes: { morale: -4 },
          credits_delta: 0,
          reputation_delta: { [factionId]: -4 },
          death_chance: 0,
          repeal_newest_decree: true,
          stability_delta: 8,
          heat_delta: -5,
        },
      },
    ],
  };
}

/**
 * Reconstructs a deterministic procedural doctrine crisis event from its encoded ID
 * so saved games with an open Crisis Dilemma Modal survive reloads seamlessly.
 */
export function reconstructProceduralDoctrineCrisisEvent(
  eventId: string,
  catalog: GameCatalog,
  state?: CharacterState | null
): EventData | undefined {
  if (!eventId.startsWith('proc_decree_crisis__')) return undefined;
  const parts = eventId.split('__');
  if (parts.length < 5) return undefined;
  const theme = parts[1] as DoctrineCrisisTheme;
  const mode = parts[2] as 'ratification_failed' | 'pyrrhic_scrutiny' | 'annual_audit';
  const factionId = parts[3];
  const year = Number(parts[4]) || state?.currentYear || 0;
  const factionName =
    catalog.factions.find((f) => f.id === factionId)?.shortName ?? factionId;
  const eraId = state?.eraId ?? 'clone_wars';
  const latestTitle =
    state?.galacticState?.activeGalacticDecrees?.[0]?.title ?? 'Supreme Galactic Decree';

  const ev = buildDoctrineCrisisEvent({
    theme,
    mode,
    doctrineTitle: latestTitle,
    factionId,
    factionName,
    eraId,
    year,
  });
  return { ...ev, id: eventId };
}

export function applyRepealShockAndCooldown(
  state: CharacterState,
  gState: GalacticTimelineState,
  decreeId: string,
  facShortName: string
): {
  removed: GalacticDecreeRecord;
  nextDecrees: GalacticDecreeRecord[];
  nextStability: number;
  nextRep: Record<string, number>;
  nextMorale: number;
  cooldownUntilYear: number;
  logEntry: ChronicleEntry;
} | null {
  const target = (gState.activeGalacticDecrees ?? []).find(
    (d) => d.id === decreeId && inferDecreeKind(d) === 'doctrine'
  );
  if (!target) return null;

  const nextDecrees = gState.activeGalacticDecrees.filter((d) => d.id !== decreeId);
  const nextStability = clamp(gState.galacticStability - 5, 0, 100);
  const nextRep = { ...state.factionRep };
  nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) - 5, -100, 100);
  const nextMorale = clamp(state.stats.morale - 6, 0, 100);
  const cooldownUntilYear = state.currentYear + 2;

  const logEntry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_repeal', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Doctrine Repealed: ${target.title}`,
    body: `Repealed active Cabinet law "${target.title}" across ${facShortName} (-5 Stability, -5 Standing, -6 Morale). Constitutional Cooldown set for 2 years.`,
  };

  return {
    removed: target,
    nextDecrees,
    nextStability,
    nextRep,
    nextMorale,
    cooldownUntilYear,
    logEntry,
  };
}
