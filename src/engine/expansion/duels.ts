import { clampRange as clamp } from '../limits';
import { ensureGalacticExpansionState } from '../travelLog';
import { applyAttributeModPatch } from '../statGrowth';
import { checkForceDuelAccess } from '../ageAndRoleGates';
import type { CharacterState, ForceDuelSession } from '../types';
import { EXPANSION_CATALOG, pushExpansionChronicle } from './state';
import type { ExpansionActionResult } from './state';
import { applyCrewMoralReactions, getCrewPassiveBonuses } from './companions';
import { getForgedGearBonuses } from './forge';

// --- Force Duel Tactical Engine (Forms I-VII + Force Powers) ---
const ENEMY_DUEL_STANCES = [
  { id: 'reckless_flurry', label: 'Wild Flurry', warning: 'Wide aggressive swings — Form I (Shii-Cho) disarms this opening.' },
  { id: 'heavy_overhead', label: 'Crushing Overhead', warning: 'Telegraphed heavy cleaves — Form II (Makashi) sidesteps cleanly.' },
  { id: 'force_assault', label: 'Force Barrage', warning: 'Channeling raw Force blasts — Form III (Soresu) absorbs the barrage.' },
  { id: 'guarded_stance', label: 'Iron High Guard', warning: 'Locked defensive posture — Form IV (Ataru) vaults straight over it.' },
  { id: 'precision_fencing', label: 'Precision Thrusts', warning: 'Calculated blade fencing — Form V (Djem So) overwhelms with power.' },
  { id: 'meditative_trap', label: 'Feint & Trap', warning: 'Baiting a lunging strike — Form VI (Niman) neutralizes the feint.' },
  { id: 'dark_surge', label: 'Furious Surge', warning: 'Unbridled rage channel — Form VII (Vaapad) turns fury back as a crit!' },
];

export function getEraDuelOpponents(eraId: string) {
  const matching = EXPANSION_CATALOG.duelOpponents.filter((o) => o.eras.includes(eraId));
  return matching.length > 0 ? matching : EXPANSION_CATALOG.duelOpponents.slice(0, 3);
}

export function createForceDuelSession(
  state: CharacterState,
  opponentId?: string
): ForceDuelSession {
  const pool = getEraDuelOpponents(state.eraId);
  const opp =
    EXPANSION_CATALOG.duelOpponents.find((o) => o.id === opponentId) ??
    pool[Math.floor(Math.random() * pool.length)];

  const gear = getForgedGearBonuses(state);
  const crew = getCrewPassiveBonuses(state);
  const maxHp = Math.round(95 + state.stats.health * 0.45 + gear.combatBonus * 0.8);
  const maxForce = Math.round(60 + state.forceLevel * 0.6 + crew.duelFocusPct);
  const firstStance = ENEMY_DUEL_STANCES[Math.floor(Math.random() * ENEMY_DUEL_STANCES.length)];

  return {
    id: `duel_${Date.now()}`,
    opponentId: opp.id,
    opponentName: opp.name,
    opponentTitle: opp.title,
    opponentAlignment: opp.alignmentFlavor as 'light' | 'dark',
    round: 1,
    maxRounds: 8,
    playerHp: maxHp,
    playerMaxHp: maxHp,
    enemyHp: opp.maxHp,
    enemyMaxHp: opp.maxHp,
    forcePool: maxForce,
    maxForcePool: maxForce,
    enemyStance: firstStance.id,
    enemyStanceLabel: firstStance.label,
    enemyStanceWarning: firstStance.warning,
    rewardCredits: opp.rewardCredits,
    outcome: 'ongoing',
    log: [],
    weaponName: gear.activeLightsaber?.customName ?? 'Training / Standard Lightsaber',
    bladeHex: gear.activeLightsaber?.bladeHex ?? '#38BDF8',
    playerBonusAttack: Math.round(
      state.stats.combat * 0.14 +
        state.forceLevel * 0.12 +
        gear.duelBonus * 0.45 +
        crew.duelFocusPct * 0.25
    ),
    totalDamageDealt: 0,
    totalDamageTaken: 0,
    countersLanded: 0,
    criticalHitsLanded: 0,
    alignmentShiftTotal: 0,
  };
}

export function resolveForceDuelRound(
  session: ForceDuelSession,
  kind: 'form' | 'power',
  actionId: string
): ForceDuelSession {
  if (session.outcome !== 'ongoing') return session;

  let actionName = '';
  let damageDealt = 0;
  let mitigationPct = 20;
  let forceDelta = 0;
  let healAmount = 0;
  let countered = false;
  let alignmentShift = 0;

  if (kind === 'form') {
    const form = EXPANSION_CATALOG.lightsaberForms.find((f) => f.id === actionId);
    if (!form) return session;
    if (form.forceDelta < 0 && session.forcePool < Math.abs(form.forceDelta)) {
      return session;
    }
    actionName = `${form.numeral}: ${form.name}`;
    countered = form.countersStance === session.enemyStance;
    damageDealt = form.baseDamage + session.playerBonusAttack;
    mitigationPct = form.defenseMitigation;
    forceDelta = form.forceDelta;
    if (countered) {
      damageDealt = Math.round(damageDealt * 1.38);
      mitigationPct = Math.min(72, mitigationPct + 26);
      forceDelta += 8;
    }
  } else {
    const power = EXPANSION_CATALOG.duelForcePowers.find((p) => p.id === actionId);
    if (!power || session.forcePool < power.cost) return session;
    actionName = power.name;
    forceDelta = -power.cost;
    damageDealt = power.damage + Math.round(session.playerBonusAttack * 0.85);
    healAmount = power.heal;
    alignmentShift = power.alignmentShift;
    countered = power.breaksGuard;
    mitigationPct = power.id === 'mind_trick' ? 55 : power.id === 'tutaminis' ? 48 : 22;
  }

  const playerCritChance = countered ? 0.36 : 0.14;
  const playerCritical = Math.random() < playerCritChance;
  if (playerCritical) {
    damageDealt = Math.round(damageDealt * 1.28);
  }

  const baseEnemyAtk = 20 + Math.floor(session.enemyMaxHp / 18);
  const enemyCritical = !countered && Math.random() < 0.16;
  let damageTaken = Math.max(
    4,
    Math.round(baseEnemyAtk * (1 - mitigationPct / 100) * (enemyCritical ? 1.3 : 1))
  );

  const nextEnemyHp = Math.max(0, session.enemyHp - damageDealt);
  if (nextEnemyHp === 0) {
    damageTaken = Math.round(damageTaken * 0.25);
  }
  const nextPlayerHp = clamp(session.playerHp - damageTaken + healAmount, 0, session.playerMaxHp);
  const nextForcePool = clamp(session.forcePool + forceDelta, 0, session.maxForcePool);

  let outcome: ForceDuelSession['outcome'] = 'ongoing';
  if (nextEnemyHp <= 0) outcome = 'victory';
  else if (nextPlayerHp <= 0) outcome = 'defeat';
  else if (session.round >= session.maxRounds) {
    outcome =
      nextPlayerHp / session.playerMaxHp >= nextEnemyHp / session.enemyMaxHp
        ? 'victory'
        : 'defeat';
  }

  const summary =
    `${actionName} struck for ${damageDealt} dmg` +
    `${playerCritical ? ' (CRITICAL CLASH!)' : countered ? ' (COUNTER!)' : ''}` +
    `${healAmount > 0 ? `, restored +${healAmount} HP` : ''}` +
    `; ${session.opponentName} answered for ${damageTaken} dmg${enemyCritical ? ' (CRIT!)' : ''}.`;

  const nextStance =
    ENEMY_DUEL_STANCES[(session.round + Math.floor(Math.random() * 5)) % ENEMY_DUEL_STANCES.length];

  return {
    ...session,
    round: outcome === 'ongoing' ? session.round + 1 : session.round,
    playerHp: nextPlayerHp,
    enemyHp: nextEnemyHp,
    forcePool: nextForcePool,
    enemyStance: nextStance.id,
    enemyStanceLabel: nextStance.label,
    enemyStanceWarning: nextStance.warning,
    outcome,
    log: [
      {
        round: session.round,
        actionName,
        enemyStanceLabel: session.enemyStanceLabel,
        damageDealt,
        damageTaken,
        countered,
        playerCritical,
        enemyCritical,
        summary,
      },
      ...session.log,
    ],
    totalDamageDealt: session.totalDamageDealt + damageDealt,
    totalDamageTaken: session.totalDamageTaken + damageTaken,
    countersLanded: session.countersLanded + (countered ? 1 : 0),
    criticalHitsLanded: session.criticalHitsLanded + (playerCritical ? 1 : 0),
    alignmentShiftTotal: session.alignmentShiftTotal + alignmentShift,
  };
}

export function commitForceDuelOutcome(
  state: CharacterState,
  session: ForceDuelSession
): ExpansionActionResult {
  const gate = checkForceDuelAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Cannot fight duels right now.' };
  }
  const exp = ensureGalacticExpansionState(state);
  const won = session.outcome === 'victory';
  const creditsDelta = won ? session.rewardCredits : 0;
  const forceGain = state.forceSensitive ? (won ? 3 : 1) : 0;
  const combatGain = won ? 2 : 1;
  const healthDelta = won ? -4 : -14;

  const masteredSet = new Set(exp.duelStats.masteredFormIds);
  if (won) {
    for (const form of EXPANSION_CATALOG.lightsaberForms) {
      if (session.log.some((entry) => entry.actionName.includes(form.name))) {
        masteredSet.add(form.id);
      }
    }
  }

  const nextCredits = state.credits + creditsDelta;
  const duelStatPatch = applyAttributeModPatch(state, {
    combat: combatGain,
    forceLevel: state.forceSensitive ? forceGain : 0,
  });
  let next: CharacterState = {
    ...state,
    ...duelStatPatch,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    forceAlignment: state.forceSensitive
      ? clamp(state.forceAlignment + session.alignmentShiftTotal, -100, 100)
      : state.forceAlignment,
    stats: {
      ...duelStatPatch.stats,
      health: clamp(state.stats.health + healthDelta, 10, 100),
    },
    expansionState: {
      ...exp,
      duelStats: {
        duelsFought: exp.duelStats.duelsFought + 1,
        duelsWon: exp.duelStats.duelsWon + (won ? 1 : 0),
        duelsLost: exp.duelStats.duelsLost + (won ? 0 : 1),
        masteredFormIds: Array.from(masteredSet),
        criticalClashes: exp.duelStats.criticalClashes + session.criticalHitsLanded,
      },
    },
  };

  if (session.alignmentShiftTotal <= -4) {
    next = applyCrewMoralReactions(next, 'dark');
  } else if (session.alignmentShiftTotal >= 3) {
    next = applyCrewMoralReactions(next, 'light');
  }

  next = pushExpansionChronicle(
    next,
    won ? `Duel Victory vs ${session.opponentName}` : `Duel Defeat vs ${session.opponentName}`,
    won
      ? `Defeated ${session.opponentName} (${session.opponentTitle}) in a Lightsaber & Force Duel with ${session.weaponName} (+${creditsDelta.toLocaleString()} cr, +${forceGain} Force).`
      : `Endured a grueling Lightsaber Duel against ${session.opponentName}, surviving to train harder.`,
    'milestone'
  );

  return {
    state: next,
    success: won,
    message: won
      ? `Victory over ${session.opponentName}! Earned +${creditsDelta.toLocaleString()} cr & +${forceGain} Force.`
      : `Defeated by ${session.opponentName}. Health ${healthDelta}, +1 Force insight.`,
  };
}
