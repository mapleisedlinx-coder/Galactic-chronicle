import sovereigntyActionsJson from '../data/sovereignty_actions.json';
import { AGE_GATES } from './ageAndRoleGates';
import { makeUniqueChronicleId } from './chronicleIds';
import { getCrewPassiveBonuses } from './expandedSystems';
import {
  ensureGalacticTimelineState,
  getEffectivePlanetController,
  getTierAuthorityProfile,
} from './proceduralLoreEngine';
import { getLoadoutCheckBonuses } from './sandboxFeatures';
import { applyScaledStatMods } from './statGrowth';
import type {
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  SectorSiegeRecord,
  SovereigntyStatecraftActionDef,
  SovereigntyStatecraftActionId,
  SovereigntyStatecraftOption,
  SovereigntyStatecraftResult,
} from './types';

type RngFn = () => number;

const SOVEREIGNTY_ACTIONS_CATALOG =
  sovereigntyActionsJson as readonly SovereigntyStatecraftActionDef[];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function formatYear(year: number): string {
  if (year < 0) return `${Math.abs(year)} BBY`;
  if (year === 0) return '0 BBY';
  return `${year} ABY`;
}

type RegimePosture = 'civic' | 'authoritarian' | 'underworld';

function classifyRegimePosture(state: CharacterState): RegimePosture {
  const f = (state.factionId ?? '').toLowerCase();
  if (
    f.includes('cartel') ||
    f.includes('syndicate') ||
    f.includes('hutt') ||
    f.includes('black_sun') ||
    f.includes('pyke') ||
    f.includes('crimson') ||
    f.includes('smuggler') ||
    f.includes('pirate') ||
    f.includes('bounty')
  ) {
    return 'underworld';
  }
  if (
    f.includes('empire') ||
    f.includes('imperial') ||
    f.includes('sith') ||
    f.includes('first_order') ||
    f.includes('separatist') ||
    f.includes('cis') ||
    f.includes('eternal') ||
    state.forceAlignment <= -35
  ) {
    return 'authoritarian';
  }
  return 'civic';
}

function countFactionControlledWorlds(state: CharacterState, catalog: GameCatalog): number {
  let count = 0;
  for (const planet of catalog.planets) {
    if (getEffectivePlanetController(state, planet.id, catalog) === state.factionId) {
      count += 1;
    }
  }
  return Math.max(1, count);
}

function computeActionSuccessOdds(
  def: SovereigntyStatecraftActionDef,
  state: CharacterState,
  effectiveTier: number
): number {
  const baseStat = state.stats[def.primaryStat] ?? 50;
  const crewBonus = getCrewPassiveBonuses(state);
  const loadoutBonus = getLoadoutCheckBonuses(state);
  const statBonus =
    def.primaryStat === 'intellect'
      ? crewBonus.intellectChecks + loadoutBonus.intellect + loadoutBonus.all
      : def.primaryStat === 'combat'
        ? crewBonus.combatChecks + loadoutBonus.combat + loadoutBonus.all
        : def.primaryStat === 'charisma'
          ? crewBonus.charismaChecks + loadoutBonus.charisma + loadoutBonus.all
          : loadoutBonus.all;
  const effectiveStat = clamp(baseStat + statBonus, 1, 120);
  const statDelta = Math.round((effectiveStat - 50) * 0.35);
  const tierDelta = Math.max(0, effectiveTier - def.minTier) * 3;
  const heatPenalty = Math.round((state.galactic_heat ?? 0) * 0.12);
  return clamp(def.baseSuccessChance + statDelta + tierDelta - heatPenalty, 20, 96);
}

/**
 * Returns the 6 exclusive Sovereignty Statecraft Actions tailored to the character's
 * regime posture, authority tier, controlled worlds, and active cooldowns.
 */
export function getSovereigntyStatecraftOptions(
  state: CharacterState,
  catalog: GameCatalog
): SovereigntyStatecraftOption[] {
  const profile = getTierAuthorityProfile(state, catalog);
  const effectiveTier = profile.effectiveAuthorityTier;
  const hasActiveRole = Boolean(state.currentJobId);
  const posture = classifyRegimePosture(state);
  const controlledWorlds = countFactionControlledWorlds(state, catalog);
  const usedSet = new Set(state.sovereigntyActionsUsedThisYear ?? []);
  const cooldowns = state.sovereigntyActionCooldowns ?? {};

  return SOVEREIGNTY_ACTIONS_CATALOG.map((def) => {
    const title =
      posture === 'authoritarian'
        ? def.authoritarianTitle
        : posture === 'underworld'
          ? def.underworldTitle
          : def.title;
    const subtitle =
      posture === 'authoritarian'
        ? def.authoritarianSubtitle
        : posture === 'underworld'
          ? def.underworldSubtitle
          : def.subtitle;

    const costCredits =
      def.baseCostCredits > 0
        ? def.baseCostCredits + Math.max(0, effectiveTier - def.minTier) * def.tierCostScale
        : 0;

    const projectedPayoutCredits =
      def.creditPayoutBase !== undefined
        ? Math.min(
            def.creditPayoutMax ?? 50_000,
            def.creditPayoutBase + controlledWorlds * (def.creditPayoutPerWorld ?? 0)
          )
        : 0;

    const cooldownUntil = cooldowns[def.id] ?? -999_999;
    const cooldownRemainingYears = Math.max(0, cooldownUntil - state.currentYear);
    const usedThisYear = usedSet.has(def.id);
    const ageEligible = state.age >= AGE_GATES.SENATE_FLOOR_POLITICS;
    const unlocked = ageEligible && hasActiveRole && effectiveTier >= def.minTier;

    let lockReason: string | null = null;
    if (!ageEligible) {
      lockReason = `Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+ to exercise sovereign statecraft`;
    } else if (!hasActiveRole) {
      lockReason = 'Commission into a career to exercise sovereign statecraft';
    } else if (effectiveTier < def.minTier) {
      lockReason = `Requires Echelon ${def.echelonRoman} (Tier ${def.minTier}+)`;
    }

    return {
      id: def.id,
      echelon: def.echelon,
      echelonRoman: def.echelonRoman,
      minTier: def.minTier,
      pillar: def.pillar,
      primaryStat: def.primaryStat,
      title,
      subtitle,
      loreReference: def.loreReference,
      gainsSummary: def.gainsSummary,
      tradeoffSummary: def.tradeoffSummary,
      costCredits,
      projectedPayoutCredits,
      successChance: computeActionSuccessOdds(def, state, effectiveTier),
      cooldownYears: def.cooldownYears,
      cooldownRemainingYears,
      usedThisYear,
      unlocked,
      lockReason,
    };
  });
}

/**
 * Executes an exclusive Sovereignty Statecraft Action from the Sovereignty tab.
 * Directly mutates galactic stability, faction hegemony, sieges, treasury, heat,
 * corruption, and Doctrine Chamber cooldowns without duplicating Active Duty actions.
 */
export function executeSovereigntyStatecraftAction(
  state: CharacterState,
  actionId: SovereigntyStatecraftActionId,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): SovereigntyStatecraftResult {
  if (!state.alive) {
    return { state, success: false, outcome: 'blocked', message: 'Character is deceased.' };
  }
  if (state.prison) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: 'Sovereign statecraft is suspended while incarcerated.',
    };
  }
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: `Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+ to exercise sovereign statecraft.`,
    };
  }
  if (state.actionsRemaining <= 0) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: 'No actions remaining this year. Advance the year to issue further statecraft orders.',
    };
  }

  const def = SOVEREIGNTY_ACTIONS_CATALOG.find((a) => a.id === actionId);
  const opt = getSovereigntyStatecraftOptions(state, catalog).find((a) => a.id === actionId);
  if (!def || !opt) {
    return { state, success: false, outcome: 'blocked', message: 'Unknown statecraft action.' };
  }
  if (!opt.unlocked) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: opt.lockReason ?? `Requires Tier ${def.minTier}+ authority.`,
    };
  }
  if (opt.usedThisYear) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: `${opt.title} has already been enacted this year.`,
    };
  }
  if (opt.cooldownRemainingYears > 0) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: `${opt.title} is on statecraft cooldown (${opt.cooldownRemainingYears} yr remaining).`,
    };
  }
  if (state.credits < opt.costCredits) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: `Requires ${opt.costCredits.toLocaleString()} cr in treasury funds.`,
    };
  }

  const gState = ensureGalacticTimelineState(state, catalog);
  const passed = rng() * 100 < opt.successChance;
  const bundle = passed ? def.successEffects : def.failEffects;

  // Credits & payout
  const payout = passed ? opt.projectedPayoutCredits : 0;
  const nextCredits = Math.max(0, state.credits - opt.costCredits + payout);

  // Stats
  const scaled = applyScaledStatMods(state, bundle.statMods);

  // Faction power balance & optional rival drain
  const nextPower = { ...gState.factionPowerBalance };
  nextPower[state.factionId] = clamp(
    (nextPower[state.factionId] ?? 50) + bundle.hegemonyDelta,
    5,
    100
  );

  let rivalNote = '';
  if (passed && def.rivalHegemonyDrain && def.rivalHegemonyDrain > 0) {
    const rivalEntry = Object.entries(nextPower)
      .filter(([fid]) => fid !== state.factionId && fid !== 'independent_civilian')
      .sort((a, b) => b[1] - a[1])[0];
    if (rivalEntry) {
      const [rivalId, rivalVal] = rivalEntry;
      nextPower[rivalId] = clamp(rivalVal - def.rivalHegemonyDrain, 5, 100);
      const rivalName =
        catalog.factions.find((f) => f.id === rivalId)?.shortName ?? rivalId;
      rivalNote = ` Sapped -${def.rivalHegemonyDrain}% Hegemony from ${rivalName}.`;
    }
  }

  // Optional siege rollback for Orbital Defense Grid
  let nextSieges: SectorSiegeRecord[] | undefined = state.activeSieges;
  let siegeNote = '';
  if (passed && def.siegeReductionPct && def.siegeReductionPct > 0 && Array.isArray(state.activeSieges) && state.activeSieges.length > 0) {
    let pushedBack = 0;
    nextSieges = state.activeSieges.map((s) => {
      if (s.defenderFactionId === state.factionId) {
        pushedBack += 1;
        return {
          ...s,
          warfrontProgress: clamp(s.warfrontProgress - def.siegeReductionPct!, 5, 95),
        };
      }
      return s;
    });
    if (pushedBack > 0) {
      siegeNote = ` Orbital batteries pushed back ${pushedBack} active enemy siege${pushedBack === 1 ? '' : 's'} (-${def.siegeReductionPct}% warfront).`;
    }
  }

  // Optional Doctrine Chamber cooldown trim for Supreme Constitutional Amnesty / Consolidation
  let nextDecreeCooldownUntil = gState.decreeCooldownUntilYear;
  let cdNote = '';
  if (
    passed &&
    def.trimsDoctrineCooldownYears &&
    def.trimsDoctrineCooldownYears > 0 &&
    typeof nextDecreeCooldownUntil === 'number' &&
    nextDecreeCooldownUntil > state.currentYear
  ) {
    nextDecreeCooldownUntil = Math.max(
      state.currentYear,
      nextDecreeCooldownUntil - def.trimsDoctrineCooldownYears
    );
    cdNote = ` Trimmed Doctrine Chamber cooldown by ${def.trimsDoctrineCooldownYears} yr.`;
  }

  const nextStability = clamp(gState.galacticStability + bundle.stabilityDelta, 0, 100);
  const nextRep = {
    ...state.factionRep,
    [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + bundle.repDelta, -100, 100),
  };
  const nextHeat = clamp((state.galactic_heat ?? 0) + bundle.heatDelta, 0, 100);
  const nextCorruption = clamp((state.politicalCorruption ?? 0) + bundle.corruptionDelta, 0, 100);
  const nextMerit = clamp((state.promotionMerit ?? 0) + bundle.meritDelta, 0, 100);

  const nextUsedThisYear = Array.from(
    new Set([...(state.sovereigntyActionsUsedThisYear ?? []), actionId])
  );
  const nextCooldowns = { ...(state.sovereigntyActionCooldowns ?? {}) };
  if (def.cooldownYears > 1) {
    nextCooldowns[actionId] = state.currentYear + def.cooldownYears;
  }

  const detailBits: string[] = [];
  if (payout > 0) detailBits.push(`+${payout.toLocaleString()} cr treasury yield`);
  if (opt.costCredits > 0) detailBits.push(`-${opt.costCredits.toLocaleString()} cr outlay`);
  if (bundle.stabilityDelta !== 0) {
    detailBits.push(`${bundle.stabilityDelta > 0 ? '+' : ''}${bundle.stabilityDelta} Stability`);
  }
  if (bundle.hegemonyDelta !== 0) {
    detailBits.push(`${bundle.hegemonyDelta > 0 ? '+' : ''}${bundle.hegemonyDelta}% Hegemony`);
  }
  if (bundle.heatDelta !== 0) {
    detailBits.push(`${bundle.heatDelta > 0 ? '+' : ''}${bundle.heatDelta} Heat`);
  }
  if (bundle.corruptionDelta !== 0) {
    detailBits.push(`${bundle.corruptionDelta > 0 ? '+' : ''}${bundle.corruptionDelta} Corruption`);
  }

  const summaryLine = passed
    ? `${opt.title} succeeded (${detailBits.join(', ')}).${rivalNote}${siegeNote}${cdNote}`
    : `${opt.title} met sector resistance (${detailBits.join(', ')}).`;

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId(`chron_sov_${actionId}`, state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: passed ? 'faction' : 'warning',
    title: `${opt.title} — ${passed ? 'Enacted' : 'Blocked'}`,
    body: `[Echelon ${opt.echelonRoman} Statecraft · ${formatYear(state.currentYear)}] ${summaryLine}`,
  };

  return {
    success: true,
    outcome: passed ? 'success' : 'fail',
    message: summaryLine,
    state: {
      ...state,
      actionsRemaining: Math.max(0, state.actionsRemaining - 1),
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      promotionMerit: nextMerit,
      factionRep: nextRep,
      galactic_heat: nextHeat,
      politicalCorruption: nextCorruption,
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      activeSieges: nextSieges,
      galacticState: {
        ...gState,
        galacticStability: nextStability,
        factionPowerBalance: nextPower,
        decreeCooldownUntilYear: nextDecreeCooldownUntil,
      },
      sovereigntyActionsUsedThisYear: nextUsedThisYear,
      sovereigntyActionCooldowns: nextCooldowns,
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}
