import { clampInteger as clamp } from '../limits';
import { checkedOrder } from '../frontlines';
import { currentPlan } from '../beacon';
import { getDestinyBonuses } from '../destinies';
import { getCrewPassiveBonuses } from '../expandedSystems';
import { getActiveModularShipBonuses } from '../frontier/shipLoadout';
import { benefit as hasLastLightBenefit } from '../lastLight';
import { getMilitarySpecializationCombatBonus } from '../livingGalaxyOverhaul';
import { getLoadoutCheckBonuses } from '../sandbox/loadouts';
import type {
  CharacterState,
  GameCatalog,
  MilitaryBattleSession,
  MilitaryBattleStats,
  MilitaryDeploymentOption,
  MilitaryRoundLogEntry,
} from '../types';
import {
  COMBAT_CATALOG,
  buildScaledOrders,
  createDefaultBattleStats,
  getCombatCommandScale,
  pickEnemyIntent,
} from './rules';
import type { RngFn } from './rules';
import { computeMilitaryShipBayBuffs, pickSupport } from './squad';

export function createMilitaryBattleSession(
  state: CharacterState,
  deployment: MilitaryDeploymentOption,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): MilitaryBattleSession {
  const job = state.currentJobId
    ? catalog.jobs.find((j) => j.id === state.currentJobId) ?? null
    : null;
  const rankTier = Math.max(1, job?.rankTier ?? state.highestRankTier ?? 1);
  const scale = getCombatCommandScale(rankTier);

  const crewBonus = getCrewPassiveBonuses(state);
  const loadoutBonus = getLoadoutCheckBonuses(state);
  const injuryPenalty = state.activeInjury ? Math.round(state.activeInjury.combatPenalty * 0.5) : 0;

  const combatVal = clamp(
    (state.stats.combat ?? 50) + crewBonus.combatChecks + loadoutBonus.combat + loadoutBonus.all - injuryPenalty,
    10,
    130
  );
  const intellectVal = clamp(
    (state.stats.intellect ?? 50) + crewBonus.intellectChecks + loadoutBonus.intellect + loadoutBonus.all,
    10,
    130
  );
  const charismaVal = clamp(
    (state.stats.charisma ?? 50) + crewBonus.charismaChecks + loadoutBonus.charisma + loadoutBonus.all,
    10,
    130
  );

  // Owned starships & installed refits directly strengthen Space Navy combat
  const ownedShipIds = state.ownedStarshipIds ?? [];
  const ownedShipCount = ownedShipIds.length;
  const refitCount = ownedShipIds.reduce(
    (sum, shipId) => sum + (state.shipUpgradesByShipId?.[shipId]?.length ?? 0),
    0
  );
  const shipBonus = deployment.theater === 'space' ? Math.min(12, ownedShipCount * 2 + refitCount * 2) : 0;
  const shipBayBuffs = computeMilitaryShipBayBuffs(state);
  const forceBonus = state.forceSensitive && state.forceLevel >= 25 ? Math.min(8, Math.floor(state.forceLevel / 15)) : 0;
  const rankBonus = Math.min(14, Math.floor(rankTier * 0.7));

  const modularBonuses = deployment.theater === 'space' ? getActiveModularShipBonuses(state, catalog) : null;
  const modularSpaceAtk = modularBonuses?.spaceCombatBonus ?? 0;
  const modularSpaceDef = modularBonuses ? Math.round(modularBonuses.mitigationPct * 0.55) : 0;
  const modularSpaceHull = modularBonuses?.hullIntegrityBonus ?? 0;

  const specBonus = getMilitarySpecializationCombatBonus(state);
  const specAtk = deployment.theater === 'space' ? specBonus.spaceAttackBonus : specBonus.groundAttackBonus;
  const specDef = deployment.theater === 'space' ? specBonus.spaceDefenseBonus : specBonus.groundDefenseBonus;

  const destinyBonuses = getDestinyBonuses(state);
  const destinyAtk =
    deployment.theater === 'space'
      ? destinyBonuses.spaceCombatPower
      : destinyBonuses.groundCombatPower;
  const lastLightEscortBonus = hasLastLightBenefit(state, 2) ? 2 : 0;
  const pilotingScore = Math.round((combatVal + intellectVal) / 2);
  const pilotingSpaceBonus =
    deployment.theater === 'space' && pilotingScore >= 65
      ? Math.min(4, Math.floor((pilotingScore - 55) / 10))
      : 0;

  const playerAttackBonus = clamp(
    Math.round(
      (combatVal - 50) * 0.22 +
        (intellectVal - 50) * 0.1 +
        shipBonus * 0.6 +
        forceBonus +
        rankBonus * 0.5 +
        specAtk +
        modularSpaceAtk +
        shipBayBuffs.armoryAttackBonus +
        destinyAtk +
        lastLightEscortBonus +
        pilotingSpaceBonus
    ),
    -8,
    46
  );
  const playerDefenseBonus = clamp(
    Math.round(
      (intellectVal - 50) * 0.14 +
        (charismaVal - 50) * 0.1 +
        shipBonus * 0.5 +
        forceBonus * 0.5 +
        specDef +
        modularSpaceDef +
        shipBayBuffs.holoDefenseBonus +
        Math.floor(destinyAtk * 0.5) +
        lastLightEscortBonus
    ),
    -6,
    34
  );

  const playerMaxIntegrity =
    100 +
    shipBayBuffs.medbayHealBonus +
    (deployment.theater === 'space'
      ? shipBonus + modularSpaceHull + lastLightEscortBonus * 3
      : Math.min(12, Math.round(loadoutBonus.all + loadoutBonus.combat * 0.4 + lastLightEscortBonus * 2)));
  const firstIntent = pickEnemyIntent(deployment.theater, 1, rng);

  const campaign = deployment.front && checkedOrder(state,catalog,deployment);
  const plan = campaign ?? (deployment.beacon && currentPlan(state, catalog, deployment));
  const bonusParts: string[] = [];
  if (plan) bonusParts.push(plan.label + ' (+' + plan.attack + ' attack, +' + plan.defense + '% defense)');
  if (specBonus.specName) bonusParts.push(`${specBonus.specName}`);
  if (playerAttackBonus > 0) bonusParts.push(`+${playerAttackBonus} Firepower`);
  if (playerDefenseBonus > 0) bonusParts.push(`+${playerDefenseBonus}% Mitigation`);
  if (shipBonus > 0) bonusParts.push(`Ship & Refits +${shipBonus}`);
  if (shipBayBuffs.summaryParts.length > 0) bonusParts.push(...shipBayBuffs.summaryParts);
  if (pilotingSpaceBonus > 0) bonusParts.push(`Ace Piloting +${pilotingSpaceBonus}`);
  if (modularBonuses && (modularBonuses.weaponModules.length > 0 || modularBonuses.shieldModules.length > 0)) {
    bonusParts.push(`Ship Bays +${modularSpaceAtk} Atk / +${modularBonuses.shieldCapacityBonus} Shd`);
  }
  if (destinyAtk > 0) bonusParts.push(`Destiny Titles +${destinyAtk}`);
  if (lastLightEscortBonus > 0) bonusParts.push(`Last Light Fleet +${lastLightEscortBonus}`);
  if (forceBonus > 0) bonusParts.push(`Force Reflex +${forceBonus}`);
  if (injuryPenalty > 0) bonusParts.push(`Injury -${injuryPenalty}`);

  const unitDesignation = job?.title ?? (deployment.theater === 'space' ? 'Naval Officer' : 'Army Trooper');

  const session: MilitaryBattleSession = {
    id: `battle_${deployment.id}_${state.currentYear}_${Math.floor(rng() * 100000)}`,
    theater: deployment.theater,
    scale,
    rankTier,
    deployment,
    baseEnemyPower: deployment.enemyPower,
    shipBayBuffs,
    unitDesignation,
    round: 1,
    maxRounds: deployment.maxRounds,
    playerIntegrity: playerMaxIntegrity,
    playerMaxIntegrity,
    enemyIntegrity: deployment.enemyIntegrity,
    enemyMaxIntegrity: deployment.enemyIntegrity,
    tacticalResource: 1 + (shipBayBuffs.armoryTier >= 3 ? 1 : 0),
    maxTacticalResource: 4,
    momentum: shipBayBuffs.holoStartingMomentum,
    enemyIntent: firstIntent.intent,
    enemyIntentLabel: firstIntent.label,
    enemyIntentWarning: firstIntent.warning,
    orders: buildScaledOrders(deployment.theater, scale),
    log: [],
    stats: createDefaultBattleStats(),
    outcome: 'ongoing',
    statBonusesSummary: bonusParts.length > 0 ? bonusParts.join(' · ') : 'Standard Combat Readiness',
    playerAttackBonus: playerAttackBonus + (plan?.attack ?? 0),
    playerDefenseBonus: playerDefenseBonus + (plan?.defense ?? 0),
  };
  return campaign ? pickSupport(state,session,deployment.front!.wing) : session;
}

/**
 * Resolves a single tactical round in the active Space or Ground combat session.
 */
export function resolveBattleRound(
  session: MilitaryBattleSession,
  orderId: string,
  rng: RngFn = Math.random
): MilitaryBattleSession {
  if (session.outcome !== 'ongoing') return session;

  const order = session.orders.find((o) => o.id === orderId);
  if (!order) return session;
  if (session.tacticalResource < order.resourceCost) return session;

  const intentDef = COMBAT_CATALOG.enemyIntents[session.enemyIntent];
  const countered =
    order.countersIntent === session.enemyIntent ||
    (order.role === 'special' && session.enemyIntent === 'vulnerable_opening');

  // Critical hit determination (player crits reward tactical counters, momentum & decisive finishers)
  const orinCritBonus = countered && session.wing === 'orin' ? 0.12 : 0;
  const playerCritChance =
    (countered
      ? order.role === 'special'
        ? 0.65
        : session.momentum >= 25
          ? 0.52
          : 0.36
      : order.role === 'special'
        ? 0.3
        : 0.08) + orinCritBonus;
  const playerCritical = rng() < playerCritChance;

  // Player damage calculation
  const variance = 0.9 + rng() * 0.22; // 0.90x to 1.12x
  const momentumMult = 1 + session.momentum / 200; // up to +50% at 100 momentum
  const counterDamageMult = countered ? 1.35 : 1.0;
  const critDamageMult = playerCritical ? 1.25 : 1.0;
  const enemyMitigationMult = countered && session.enemyIntent === 'defensive_brace'
    ? 1.15
    : intentDef.incomingDamageMult;
  const rennOpeningBonus = session.wing === 'renn' && session.round === 1 ? 5 : 0;

  const rawPlayerDamage =
    (order.baseDamage + session.playerAttackBonus + rennOpeningBonus) *
    variance *
    momentumMult *
    counterDamageMult *
    critDamageMult *
    enemyMitigationMult;
  const damageDealt = Math.max(4, Math.round(rawPlayerDamage));

  // Enemy critical hit check (un-countered heavy assaults or flank surges can land heavy crits)
  const enemyCritChance = countered
    ? 0
    : session.enemyIntent === 'heavy_assault' || session.enemyIntent === 'flank_surge'
      ? 0.26
      : 0.08;
  const enemyCritical = rng() < enemyCritChance;

  // Enemy damage calculation
  const enemyVariance = 0.88 + rng() * 0.24;
  const counterDefenseBonus = countered ? 0.32 : 0;
  const solShieldBonus = session.wing === 'sol' ? 0.06 : 0;
  const totalDefense = Math.min(
    0.82,
    order.defensePct + session.playerDefenseBonus / 100 + counterDefenseBonus + solShieldBonus
  );
  const rawEnemyDamage =
    session.deployment.enemyPower *
    intentDef.damageMult *
    (enemyCritical ? 1.22 : 1.0) *
    enemyVariance *
    (1 - totalDefense);
  const damageTaken = Math.max(2, Math.round(rawEnemyDamage));

  // Restore (shields / unit morale)
  const restored = order.selfRestore > 0 ? Math.round(order.selfRestore * (countered ? 1.25 : 1)) : 0;

  const nextEnemyIntegrity = clamp(
    session.enemyIntegrity - damageDealt,
    0,
    session.enemyMaxIntegrity
  );
  const nextPlayerIntegrity = clamp(
    session.playerIntegrity - damageTaken + restored,
    0,
    session.playerMaxIntegrity
  );
  const nextResource = clamp(
    session.tacticalResource - order.resourceCost + order.resourceGain,
    0,
    session.maxTacticalResource
  );
  const nextMomentum = clamp(
    session.momentum + order.momentumGain + (countered ? 12 : 0) + (playerCritical ? 6 : 0) - (order.role === 'special' ? 15 : 0),
    0,
    100
  );

  let nextOutcome: MilitaryBattleSession['outcome'] = 'ongoing';
  if (nextEnemyIntegrity <= 0) {
    nextOutcome = 'victory';
  } else if (nextPlayerIntegrity <= 0) {
    nextOutcome = 'defeat';
  } else if (session.round >= session.maxRounds) {
    const playerPct = nextPlayerIntegrity / session.playerMaxIntegrity;
    const enemyPct = nextEnemyIntegrity / session.enemyMaxIntegrity;
    nextOutcome = playerPct >= enemyPct ? 'victory' : 'defeat';
  }

  const prevStats = session.stats ?? createDefaultBattleStats();
  const nextStats: MilitaryBattleStats = {
    damageDealt: prevStats.damageDealt + damageDealt,
    damageTaken: prevStats.damageTaken + damageTaken,
    integrityRestored: prevStats.integrityRestored + restored,
    countersLanded: prevStats.countersLanded + (countered ? 1 : 0),
    countersAttempted: prevStats.countersAttempted + 1,
    criticalHitsLanded: prevStats.criticalHitsLanded + (playerCritical ? 1 : 0),
    criticalHitsTaken: prevStats.criticalHitsTaken + (enemyCritical ? 1 : 0),
    highestSingleHit: Math.max(prevStats.highestSingleHit, damageDealt),
    roundsFought: prevStats.roundsFought + 1,
  };

  const prefixParts: string[] = [];
  if (playerCritical) prefixParts.push('CRITICAL HIT!');
  if (countered) prefixParts.push('TACTICAL COUNTER!');
  const prefixText = prefixParts.length > 0 ? `${prefixParts.join(' ')} ` : '';
  const enemyCritText = enemyCritical ? ' [Enemy Critical!]' : '';
  const restoreText =
    restored > 0
      ? ` Recovered +${restored} ${session.theater === 'space' ? 'Shields' : 'Readiness'}.`
      : '';
  const summary = `${prefixText}${order.title} dealt ${damageDealt} dmg against ${session.enemyIntentLabel} (took ${damageTaken} dmg${enemyCritText}).${restoreText}`;

  const logEntry: MilitaryRoundLogEntry = {
    round: session.round,
    orderTitle: order.title,
    enemyIntentLabel: session.enemyIntentLabel,
    countered,
    playerCritical,
    enemyCritical,
    damageDealt,
    damageTaken,
    restored,
    summary,
  };

  const nextRound = nextOutcome === 'ongoing' ? session.round + 1 : session.round;
  const nextIntent =
    nextOutcome === 'ongoing'
      ? pickEnemyIntent(session.theater, nextRound, rng, session.enemyIntent)
      : {
          intent: session.enemyIntent,
          label: session.enemyIntentLabel,
          warning: session.enemyIntentWarning,
        };

  return {
    ...session,
    round: nextRound,
    playerIntegrity: nextPlayerIntegrity,
    enemyIntegrity: nextEnemyIntegrity,
    tacticalResource: nextResource,
    momentum: nextMomentum,
    enemyIntent: nextIntent.intent,
    enemyIntentLabel: nextIntent.label,
    enemyIntentWarning: nextIntent.warning,
    log: [logEntry, ...session.log],
    stats: nextStats,
    outcome: nextOutcome,
  };
}

/**
 * Executes an orderly tactical retreat so commanders can save their lives and avoid injury.
 */
export function retreatFromMilitaryBattle(
  session: MilitaryBattleSession
): MilitaryBattleSession {
  if (session.outcome !== 'ongoing') return session;
  const retreatEntry: MilitaryRoundLogEntry = {
    round: session.round,
    orderTitle: 'Emergency Tactical Retreat',
    enemyIntentLabel: session.enemyIntentLabel,
    countered: false,
    playerCritical: false,
    enemyCritical: false,
    damageDealt: 0,
    damageTaken: 0,
    restored: 0,
    summary:
      session.theater === 'space'
        ? 'Ordered emergency hyperspace jump to preserve ships and crew.'
        : 'Ordered smoke-screened extraction back to secure allied lines.',
  };
  return {
    ...session,
    log: [retreatEntry, ...session.log],
    outcome: 'retreat',
  };
}
