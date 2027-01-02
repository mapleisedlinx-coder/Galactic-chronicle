import { prependChronicle } from './chronicle/entries';
import type { RngFn } from './enginePrimitives';
import { formatGalacticYear as formatYear } from './enginePrimitives';
import { clampInteger as clamp } from './limits';
import sovereigntyActionsJson from '../data/sovereignty_actions.json';
import { AGE_GATES } from './ageAndRoleGates';
import { spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { getCrewPassiveBonuses } from './expandedSystems';
import { ensureGalacticTimelineState } from './governance/timeline';
import { governingAppointment, governingSiteIds, isGoverningRuler } from './governance/historicalAuthority';
import { lifeDecisionBusy } from './lifeAvailability';
import { quoteSovereignPublicExpense, spendSovereignPublicExpense } from './sovereignScenario/treasury';
import { getLoadoutCheckBonuses } from './sandbox/loadouts';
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



const SOVEREIGNTY_ACTIONS_CATALOG =
  sovereigntyActionsJson as readonly SovereigntyStatecraftActionDef[];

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

/** Only real, unique, current crises inside the exact governing jurisdiction. */
function scopedSieges(state:CharacterState,catalog:GameCatalog,sites:readonly string[]):SectorSiegeRecord[]{
  const records=Array.isArray(state.activeSieges)?state.activeSieges:[];
  const counts=new Map<string,number>();
  for(const record of records) counts.set(record.id,(counts.get(record.id)??0)+1);
  const active=catalog.eras.find(e=>e.id===state.eraId)?.activeFactions??[];
  return records.filter(s=>counts.get(s.id)===1&&sites.includes(s.planetId)&&s.defenderFactionId===state.factionId&&
    s.attackerFactionId!==s.defenderFactionId&&active.includes(s.attackerFactionId)&&active.includes(s.defenderFactionId)&&
    (!s.eraId||s.eraId===state.eraId)&&Number.isSafeInteger(s.startedYear)&&s.startedYear<=state.currentYear&&
    Number.isFinite(s.warfrontProgress)&&s.warfrontProgress>=0&&s.warfrontProgress<=100);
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
 * Returns current public statecraft offers from the actual governing appointment,
 * jurisdiction, finite appropriation and available annual actions.
 */
export function getSovereigntyStatecraftOptions(
  state: CharacterState,
  catalog: GameCatalog
): SovereigntyStatecraftOption[] {
  const appointment = governingAppointment(state, catalog);
  const effectiveTier = appointment?.tier ?? 0;
  const hasActiveRole = isGoverningRuler(state, catalog);
  const posture = classifyRegimePosture(state);
  const affectedSiteIds = hasActiveRole ? governingSiteIds(state, catalog) : [];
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

    const sourceId = `sovereignty:${def.id}`;
    const quote = quoteSovereignPublicExpense(state, catalog, sourceId);
    const costCredits = quote?.cost ?? (def.baseCostCredits > 0
      ? def.baseCostCredits + Math.max(0, effectiveTier - def.minTier) * def.tierCostScale : 0);
    const cooldownUntil = cooldowns[def.id] ?? -999_999;
    const cooldownRemainingYears = Math.max(0, cooldownUntil - state.currentYear);
    const usedThisYear = usedSet.has(def.id);
    const ageEligible = state.age >= AGE_GATES.SENATE_FLOOR_POLITICS;
    const ap = spendActionPoint(state, sourceId);
    const successChance = computeActionSuccessOdds(def, state, effectiveTier);

    let lockReason: string | null = null;
    if (!state.alive || state.prison || state.retirement || !ageEligible)
      lockReason = 'Requires a living, eligible adult in office.';
    else if (lifeDecisionBusy(state) || state.pendingProceduralEvent)
      lockReason = 'Resolve the current mandatory decision first.';
    else if (!hasActiveRole || !appointment || !affectedSiteIds.length)
      lockReason = 'Requires a verified current governing appointment at its lawful seat.';
    else if (effectiveTier < def.minTier)
      lockReason = `Requires Echelon ${def.echelonRoman} (Tier ${def.minTier}+)`;
    else if (usedThisYear)
      lockReason = 'Already enacted this year.';
    else if (cooldownRemainingYears > 0)
      lockReason = `Statecraft cooldown: ${cooldownRemainingYears} yr remaining.`;
    else if (!ap.allowed)
      lockReason = ap.message;
    else if (!quote?.eligible)
      lockReason = quote?.reason || 'No available public appropriation.';
    const localSieges=def.siegeReductionPct ? scopedSieges(state,catalog,affectedSiteIds).map(s=>[s.id,s.planetId,s.attackerFactionId,s.defenderFactionId,s.startedYear,s.warfrontProgress]) : [];
    const signature = JSON.stringify([state.id,state.timeline?.id??state.id,state.currentYear,appointment?.job.id,
      affectedSiteIds,localSieges,def.trimsDoctrineCooldownYears?state.galacticState?.decreeCooldownUntilYear:null,
      def.id,quote?.signature,state.actionsRemaining,usedThisYear,cooldownUntil,successChance,lockReason]);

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
      publicCostCredits: costCredits,
      projectedPayoutCredits: 0,
      affectedSiteIds,
      actionCost: 1,
      expiresYear: state.currentYear,
      signature,
      successChance,
      cooldownYears: def.cooldownYears,
      cooldownRemainingYears,
      usedThisYear,
      unlocked: lockReason === null,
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
  rng: RngFn = Math.random,
  expectedSignature?: string
): SovereigntyStatecraftResult {
  const def = SOVEREIGNTY_ACTIONS_CATALOG.find(a => a.id === actionId);
  const opt = getSovereigntyStatecraftOptions(state, catalog).find(a => a.id === actionId);
  const reject = (message: string): SovereigntyStatecraftResult => ({ state, success:false, outcome:'blocked', message });
  if (!def || !opt) return reject('Unknown statecraft action.');
  if (!opt.unlocked) return reject(opt.lockReason ?? 'Statecraft unavailable.');
  if (expectedSignature !== undefined && expectedSignature !== opt.signature)
    return reject('The statecraft offer changed. Review the current appropriation.');
  const sourceId = `sovereignty:${actionId}`;
  const quote = quoteSovereignPublicExpense(state, catalog, sourceId);
  if (!quote?.eligible) return reject(quote?.reason || 'No available public appropriation.');
  const spent = spendSovereignPublicExpense(state, catalog, quote);
  if (!spent.success) return reject(spent.message);
  const apPrecheck = spendActionPoint(spent.state, sourceId, opt.actionCost);
  if (!apPrecheck.allowed) return reject(apPrecheck.message);
  const gState = ensureGalacticTimelineState(state, catalog);
  const passed = rng() * 100 < opt.successChance;
  const bundle = passed ? def.successEffects : def.failEffects;

  // Stats
  const scaled = applyScaledStatMods(state, bundle.statMods);

  // Faction power balance & optional rival drain
  const nextPower = { ...gState.factionPowerBalance };
  nextPower[state.factionId] = clamp(
    (nextPower[state.factionId] ?? 50) + bundle.hegemonyDelta,
    5,
    100
  );

  // Optional siege rollback for Orbital Defense Grid
  let nextSieges: SectorSiegeRecord[] | undefined = state.activeSieges;
  let siegeNote = '';
  if (passed && def.siegeReductionPct && def.siegeReductionPct > 0 && Array.isArray(state.activeSieges) && state.activeSieges.length > 0) {
    let pushedBack = 0;
    const valid=new Set(scopedSieges(state,catalog,opt.affectedSiteIds).map(s=>s.id));
    nextSieges = state.activeSieges.map((s) => {
      if (valid.has(s.id)) {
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
  if (opt.costCredits > 0) detailBits.push(`-${opt.costCredits.toLocaleString()} cr public appropriation`);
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
    ? `${opt.title} succeeded (${detailBits.join(', ')}).${siegeNote}${cdNote}`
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
      ...apPrecheck.state,
      credits: state.credits,
      peakCredits: state.peakCredits,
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
      chronicle: prependChronicle(entry, apPrecheck.state.chronicle),
    },
  };
}
