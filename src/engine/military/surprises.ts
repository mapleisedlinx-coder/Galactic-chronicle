import { clampInteger as clamp } from '../limits';
import { makeUniqueChronicleId } from '../chronicleIds';
import { ensureGalacticTimelineState } from '../governance/timeline';
import type {
  CharacterState,
  ChronicleEntry,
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
 * Checks whether aging up triggers a Wartime Surprise Engagement for an active military character.
 */
export function rollWartimeSurpriseEngagement(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): WartimeSurpriseEngagement | null {
  if (!state.alive || state.prison || state.age < 16 || !state.currentJobId) return null;

  const job = catalog.jobs.find((j) => j.id === state.currentJobId) ?? null;
  const branch = classifyMilitaryCareer(job);
  if (!branch) return null;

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

  const triggerChance = hasActiveSiege ? 0.42 : lowStability || highRiskJob ? 0.24 : 0.14;
  if (rng() >= triggerChance) return null;

  const theater: MilitaryTheater =
    branch === 'navy' ? 'space' : branch === 'army' ? 'ground' : rng() < 0.5 ? 'space' : 'ground';

  const deployments = getAvailableMilitaryDeployments(state, catalog, theater);
  const chosen = deployments[Math.min(deployments.length - 1, Math.floor(rng() * deployments.length))];
  if (!chosen) return null;

  const rankTier = Math.max(1, job?.rankTier ?? state.highestRankTier ?? 1);
  const scale = getCombatCommandScale(rankTier);

  const surpriseDeployment: MilitaryDeploymentOption = {
    ...chosen,
    id: `surprise_${chosen.id}`,
    title: `Flashpoint: ${chosen.title}`,
    isSurpriseEngagement: true,
  };

  return {
    deployment: surpriseDeployment,
    scale,
    branch,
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

  return {
    ...state,
    promotionMerit: nextMerit,
    factionRep: nextRep,
    militaryCombat: {
      ...mc,
      lastSurpriseYear: state.currentYear,
    },
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };
}
