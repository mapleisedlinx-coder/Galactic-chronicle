import { AGE_GATES } from '../ageAndRoleGates';
import { prependChronicle } from '../chronicle/entries';
import { clampInteger as clamp } from '../limits';
import { makeUniqueChronicleId } from '../chronicleIds';
import { ensureGalacticTimelineState } from '../governance/timeline';
import {
  NEMESIS_GRUDGE_TIERS,
  NEMESIS_REFIT_CATALOG,
  deriveNemesisRefits,
  findEligibleAmbushNemesis,
  inferNemesisGrudgeTier,
} from '../fleetNemesis';
import type {
  CharacterState,
  ChronicleEntry,
  FleetBattleTheaterId,
  GameCatalog,
  MilitaryDeploymentOption,
  MilitaryTheater,
  WartimeSurpriseEngagement,
} from '../types';
import {
  classifyMilitaryCareer,
  ensureMilitaryCombatState,
  formatYear,
  getCombatCommandScale,
} from './rules';
import type { RngFn } from './rules';
import { getAvailableMilitaryDeployments } from './deployments';

/**
 * Checks whether aging up triggers a Wartime Surprise Engagement or escalating Nemesis Admiral ambush.
 */
export function rollWartimeSurpriseEngagement(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): WartimeSurpriseEngagement | null {
  if (!state.alive || state.prison || state.age < AGE_GATES.FRONT_LINE_OP || !state.currentJobId) return null;

  const job = catalog.jobs.find((j) => j.id === state.currentJobId) ?? null;
  const branch = classifyMilitaryCareer(job);
  const fc = state.fleetCommand;
  const ambushNemesis =
    fc &&
    state.age >= 18 &&
    fc.readiness >= 35 &&
    !state.chronicleSystems?.fleetLogistics?.mothballed
      ? findEligibleAmbushNemesis(state)
      : null;

  if (!branch && !ambushNemesis) return null;

  const mc = ensureMilitaryCombatState(state.militaryCombat);
  // Respect a 3-year cooldown between surprise wartime flashpoints
  if (mc.lastSurpriseYear !== null && state.currentYear - mc.lastSurpriseYear < 3) {
    return null;
  }

  const hasActiveSiege = (state.activeSieges ?? []).some(
    (s) => s.defenderFactionId === state.factionId || s.attackerFactionId === state.factionId
  );
  const gState = ensureGalacticTimelineState(state, catalog);
  const lowStability = gState.galacticStability <= 62;
  const highRiskJob = (job?.risk_level ?? 0) >= 35;

  const triggerChance = ambushNemesis
    ? Math.max(hasActiveSiege ? 0.48 : 0.34, lowStability || highRiskJob ? 0.38 : 0.32)
    : hasActiveSiege
      ? 0.42
      : lowStability || highRiskJob
        ? 0.24
        : 0.14;
  if (rng() >= triggerChance) return null;

  const effectiveBranch = branch ?? 'navy';
  const theater: MilitaryTheater = ambushNemesis
    ? 'space'
    : effectiveBranch === 'navy'
      ? 'space'
      : effectiveBranch === 'army'
        ? 'ground'
        : rng() < 0.5
          ? 'space'
          : 'ground';

  const deployments = getAvailableMilitaryDeployments(state, catalog, theater);
  const chosen = deployments[Math.min(deployments.length - 1, Math.floor(rng() * deployments.length))];
  if (!chosen) return null;

  const rankTier = Math.max(1, job?.rankTier ?? state.highestRankTier ?? 1);
  const scale = getCombatCommandScale(rankTier);

  if (ambushNemesis) {
    const tier = inferNemesisGrudgeTier(ambushNemesis);
    const tierMeta = NEMESIS_GRUDGE_TIERS[tier];
    const refits = deriveNemesisRefits(ambushNemesis.name, tier, ambushNemesis.refits);
    const refitLabels = refits.map((id) => `${NEMESIS_REFIT_CATALOG[id].label} (${NEMESIS_REFIT_CATALOG[id].shortTag})`);
    const fleetTheaterId: FleetBattleTheaterId = refits.includes('gravity_projectors')
      ? 'planetary_blockade_assault'
      : tier >= 3
        ? 'contested_sector_siege'
        : 'pirate_armada_clash';
    const planetName = chosen.locationName.replace(/^Orbit of /i, '');
    const surpriseDeployment: MilitaryDeploymentOption = {
      ...chosen,
      id: `nemesis_ambush_${ambushNemesis.id}_${state.currentYear}`,
      title: `Nemesis Ambush: ${ambushNemesis.name}`,
      enemyForceName: ambushNemesis.callsign ?? chosen.enemyForceName,
      rewardCredits: chosen.rewardCredits + tierMeta.bountyCredits,
      isSurpriseEngagement: true,
    };

    return {
      deployment: surpriseDeployment,
      scale,
      branch: effectiveBranch,
      isFleetNemesisAmbush: true,
      fleetTheaterId,
      nemesisName: ambushNemesis.name,
      nemesisCallsign: ambushNemesis.callsign ?? chosen.enemyForceName,
      nemesisGrudgeTier: tier,
      nemesisRefitLabels: refitLabels,
      alertHeadline: `Nemesis Admiral Ambush — ${ambushNemesis.name} Blocks ${planetName}`,
      alertBody: `${ambushNemesis.name} (${tierMeta.title}, Tier ${tier}) dropped out of hyperspace aboard ${
        ambushNemesis.callsign ?? chosen.enemyForceName
      } to intercept ${fc!.callsign}! Defeating them awards +${tierMeta.bountyCredits.toLocaleString()} cr Nemesis Bounty and a Sector Victory Ribbon at 0 Action Points.`,
    };
  }

  const surpriseDeployment: MilitaryDeploymentOption = {
    ...chosen,
    id: `surprise_${chosen.id}`,
    title: `Flashpoint: ${chosen.title}`,
    isSurpriseEngagement: true,
  };

  return {
    deployment: surpriseDeployment,
    scale,
    branch: effectiveBranch,
    alertHeadline:
      theater === 'space'
        ? `Red Alert — Hostile Fleet Detected Over ${chosen.locationName.replace(/^Orbit of /i, '')}`
        : `Flashpoint Alert — Enemy Ground Assault at ${chosen.locationName}`,
    alertBody: `${chosen.enemyForceName} (${chosen.enemyFactionName}) has launched a surprise offensive. Take immediate ${
      theater === 'space' ? 'orbital fleet' : 'ground combat'
    } command for +25% bonus warfront & merit rewards, or hold in reserve.`,
  };
}

/**
 * Cleanly resolves declining a Wartime Surprise Engagement (Hold Reserve / Delegate).
 */
export function declineWartimeSurpriseEngagement(
  state: CharacterState,
  alert: WartimeSurpriseEngagement
): CharacterState {
  if (state.age < AGE_GATES.FRONT_LINE_OP || !state.alive || state.prison) return state;
  const mc = ensureMilitaryCombatState(state.militaryCombat);
  const nextRep = {
    ...state.factionRep,
    [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) - 3, -100, 100),
  };
  const nextMerit = clamp((state.promotionMerit ?? 0) - 2, 0, 100);
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_mil_reserve', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Held Reserve — ${alert.deployment.title}`,
    body: `[${formatYear(state.currentYear)}] Delegated immediate response against ${alert.deployment.enemyForceName} to sector reserves (-3 Standing, -2 Duty Merit).`,
  };

  const nextLedger = alert.isFleetNemesisAmbush && alert.nemesisName && state.chronicleSystems?.nemesisLedger
    ? state.chronicleSystems.nemesisLedger.map((n) =>
        n.name.toLowerCase() === alert.nemesisName!.toLowerCase()
          ? { ...n, ambushReadyYear: state.currentYear + 2 }
          : n
      )
    : undefined;

  return {
    ...state,
    promotionMerit: nextMerit,
    factionRep: nextRep,
    ...(nextLedger && state.chronicleSystems
      ? { chronicleSystems: { ...state.chronicleSystems, nemesisLedger: nextLedger } }
      : {}),
    militaryCombat: {
      ...mc,
      lastSurpriseYear: state.currentYear,
    },
    chronicle: prependChronicle(entry, state.chronicle),
  };
}
