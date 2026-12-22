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

export interface ForceDuelTrainingBonuses {
  hpBonus: number;
  forcePoolBonus: number;
  attackBonus: number;
  mitigationBonusPct: number;
  critBonusPct: number;
  forceCostDiscount: number;
  summaryLabels: string[];
}

export function computeForceDuelTrainingBonuses(state: CharacterState): ForceDuelTrainingBonuses {
  let hpBonus = 0;
  let forcePoolBonus = 0;
  let attackBonus = 0;
  let mitigationBonusPct = 0;
  let critBonusPct = 0;
  let forceCostDiscount = 0;
  const summaryLabels: string[] = [];

  const fp = state.forcePathState;
  if (fp) {
    const trials = Math.min(4, fp.completedJediTrialIds?.length ?? 0);
    if (trials > 0) {
      hpBonus += trials * 4;
      mitigationBonusPct += trials * 3;
      summaryLabels.push(`${trials} Jedi Trial${trials === 1 ? '' : 's'} (+${trials * 4} HP, +${trials * 3}% guard)`);
    }
    if (fp.jediOrderTitle === 'Jedi Grand Master') {
      attackBonus += 6;
      forcePoolBonus += 12;
      mitigationBonusPct += 6;
      summaryLabels.push('Jedi Grand Master (+6 Atk, +12 Force)');
    } else if (fp.jediOrderTitle === 'Jedi Master') {
      attackBonus += 4;
      forcePoolBonus += 8;
      mitigationBonusPct += 4;
      summaryLabels.push('Jedi Master (+4 Atk, +8 Force)');
    } else if (fp.jediOrderTitle === 'Jedi Knight') {
      attackBonus += 2;
      forcePoolBonus += 5;
      summaryLabels.push('Jedi Knight (+2 Atk, +5 Force)');
    }

    if (fp.sithRuleRole === 'Dark Lord of the Sith') {
      attackBonus += 8;
      critBonusPct += 10;
      forcePoolBonus += 10;
      summaryLabels.push('Dark Lord of the Sith (+8 Atk, +10% Crit)');
    } else if (fp.sithRuleRole === 'Rule of Two Apprentice') {
      attackBonus += 5;
      critBonusPct += 7;
      forcePoolBonus += 5;
      summaryLabels.push('Rule of Two Apprentice (+5 Atk, +7% Crit)');
    } else if (fp.sithRuleRole === 'Sith Acolyte') {
      attackBonus += 3;
      critBonusPct += 4;
      summaryLabels.push('Sith Acolyte (+3 Atk, +4% Crit)');
    }
  }

  const specId = state.sagaExpansion?.forceSpecializationId;
  if (specId === 'jedi_guardian') {
    hpBonus += 12;
    attackBonus += 4;
    mitigationBonusPct += 4;
    summaryLabels.push('Guardian (+12 HP, +4 Atk)');
  } else if (specId === 'jedi_consular') {
    forcePoolBonus += 18;
    forceCostDiscount += 4;
    summaryLabels.push('Consular (+18 Force, −4 Force cost)');
  } else if (specId === 'jedi_sentinel') {
    critBonusPct += 6;
    mitigationBonusPct += 4;
    summaryLabels.push('Sentinel (+6% Crit, +4% guard)');
  } else if (specId === 'sith_marauder') {
    attackBonus += 7;
    critBonusPct += 8;
    summaryLabels.push('Marauder (+7 Atk, +8% Crit)');
  } else if (specId === 'sith_sorcerer') {
    forcePoolBonus += 20;
    forceCostDiscount += 5;
    summaryLabels.push('Sorcerer (+20 Force, −5 Force cost)');
  } else if (specId === 'sith_assassin') {
    attackBonus += 4;
    critBonusPct += 10;
    summaryLabels.push('Shadow Assassin (+4 Atk, +10% Crit)');
  }

  const grey = state.sagaExpansion?.greyForcePath;
  if (grey?.awakened) {
    forcePoolBonus += 10;
    forceCostDiscount += 3;
    mitigationBonusPct += 4;
    summaryLabels.push('Grey Force Balance (+10 Force, −3 cost)');
  }

  const hl = state.holocronLegacy;
  if (hl) {
    const inherited = Math.min(3, hl.inheritedHolocrons?.length ?? 0);
    if (inherited > 0) {
      attackBonus += inherited * 2;
      forcePoolBonus += inherited * 3;
    }
    if (hl.personalHolocron) {
      attackBonus += 2;
      forcePoolBonus += 4;
    }
    if (hl.attunedForceGhost) {
      mitigationBonusPct += 6;
      forcePoolBonus += 5;
    }
    if (inherited > 0 || hl.personalHolocron || hl.attunedForceGhost) {
      summaryLabels.push('Holocron & Force Ghost Legacy');
    }
  }

  const masteredCount = Math.min(7, state.expansionState?.duelStats?.masteredFormIds?.length ?? 0);
  if (masteredCount > 0) {
    attackBonus += masteredCount;
    if (masteredCount >= 3) mitigationBonusPct += 3;
    summaryLabels.push(`${masteredCount} Mastered Form${masteredCount === 1 ? '' : 's'} (+${masteredCount} Atk)`);
  }

  return {
    hpBonus,
    forcePoolBonus,
    attackBonus,
    mitigationBonusPct: Math.min(28, mitigationBonusPct),
    critBonusPct: Math.min(25, critBonusPct),
    forceCostDiscount: Math.min(10, forceCostDiscount),
    summaryLabels,
  };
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
  const training = computeForceDuelTrainingBonuses(state);
  const maxHp = Math.round(95 + state.stats.health * 0.45 + gear.combatBonus * 0.8 + training.hpBonus);
  const maxForce = Math.round(60 + state.forceLevel * 0.6 + crew.duelFocusPct + training.forcePoolBonus);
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
        crew.duelFocusPct * 0.25 +
        training.attackBonus
    ),
    totalDamageDealt: 0,
    totalDamageTaken: 0,
    countersLanded: 0,
    criticalHitsLanded: 0,
    alignmentShiftTotal: 0,
    mitigationBonusPct: training.mitigationBonusPct,
    critBonusPct: training.critBonusPct,
    forceCostDiscount: training.forceCostDiscount,
    trainingSummary: training.summaryLabels,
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

  const costDiscount = Math.max(0, session.forceCostDiscount ?? 0);
  if (kind === 'form') {
    const form = EXPANSION_CATALOG.lightsaberForms.find((f) => f.id === actionId);
    if (!form) return session;
    const effectiveForceDelta =
      form.forceDelta < 0 ? Math.min(0, form.forceDelta + costDiscount) : form.forceDelta;
    if (effectiveForceDelta < 0 && session.forcePool < Math.abs(effectiveForceDelta)) {
      return session;
    }
    actionName = `${form.numeral}: ${form.name}`;
    countered = form.countersStance === session.enemyStance;
    damageDealt = form.baseDamage + session.playerBonusAttack;
    mitigationPct = form.defenseMitigation;
    forceDelta = effectiveForceDelta;
    if (countered) {
      damageDealt = Math.round(damageDealt * 1.38);
      mitigationPct = Math.min(76, mitigationPct + 26);
      forceDelta += 8;
    }
  } else {
    const power = EXPANSION_CATALOG.duelForcePowers.find((p) => p.id === actionId);
    if (!power) return session;
    const effectiveCost = Math.max(4, power.cost - costDiscount);
    if (session.forcePool < effectiveCost) return session;
    actionName = power.name;
    forceDelta = -effectiveCost;
    damageDealt = power.damage + Math.round(session.playerBonusAttack * 0.85);
    healAmount = power.heal;
    alignmentShift = power.alignmentShift;
    countered = power.breaksGuard;
    mitigationPct = power.id === 'mind_trick' ? 55 : power.id === 'tutaminis' ? 48 : 22;
  }

  mitigationPct = Math.min(82, mitigationPct + Math.max(0, session.mitigationBonusPct ?? 0));
  const playerCritChance = Math.min(
    0.75,
    (countered ? 0.36 : 0.14) + Math.max(0, session.critBonusPct ?? 0) / 100
  );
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

  let scrutinyDrop = 0;
  let nextForcePathState = state.forcePathState;
  if (
    won &&
    session.opponentAlignment === 'dark' &&
    nextForcePathState &&
    nextForcePathState.inquisitorScrutiny > 0
  ) {
    const before = nextForcePathState.inquisitorScrutiny;
    const after = clamp(before - 12, 0, 100);
    scrutinyDrop = before - after;
    nextForcePathState = {
      ...nextForcePathState,
      inquisitorScrutiny: after,
    };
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
    forcePathState: nextForcePathState,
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

  const scrutinyNote = scrutinyDrop > 0 ? ` (−${scrutinyDrop} Inquisitorius scrutiny)` : '';
  next = pushExpansionChronicle(
    next,
    won ? `Duel Victory vs ${session.opponentName}` : `Duel Defeat vs ${session.opponentName}`,
    won
      ? `Defeated ${session.opponentName} (${session.opponentTitle}) in a Lightsaber & Force Duel with ${session.weaponName} (+${creditsDelta.toLocaleString()} cr, +${forceGain} Force${scrutinyNote}).`
      : `Endured a grueling Lightsaber Duel against ${session.opponentName}, surviving to train harder.`,
    'milestone'
  );

  return {
    state: next,
    success: won,
    message: won
      ? `Victory over ${session.opponentName}! Earned +${creditsDelta.toLocaleString()} cr & +${forceGain} Force${scrutinyNote}.`
      : `Defeated by ${session.opponentName}. Health ${healthDelta}, +1 Force insight.`,
  };
}
