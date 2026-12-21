import { clampRange as clamp } from '../limits';
import { ensureGalacticExpansionState } from '../travelLog';
import { applyAttributeModPatch } from '../statGrowth';
import { checkBountyHuntAccess } from '../ageAndRoleGates';
import type { BountyHuntSession, CharacterState, GameCatalog } from '../types';
import { EXPANSION_CATALOG, pushExpansionChronicle } from './state';
import type { ExpansionActionResult } from './state';
import { applyCrewMoralReactions, getCrewPassiveBonuses } from './companions';
import { getForgedGearBonuses } from './forge';

// --- Interactive Bounty Hunt Engine ---
export function createBountyHuntSession(
  state: CharacterState,
  catalog: GameCatalog,
  contractId?: string
): BountyHuntSession {
  const exp = ensureGalacticExpansionState(state);
  const contract =
    EXPANSION_CATALOG.bountyContracts.find((c) => c.id === contractId) ??
    EXPANSION_CATALOG.bountyContracts[
      Math.floor(Math.random() * EXPANSION_CATALOG.bountyContracts.length)
    ];

  const targetPlanet = catalog.planets.find((p) => p.id === contract.targetPlanetId);
  const decoys = catalog.planets
    .filter((p) => p.id !== contract.targetPlanetId)
    .sort((a, b) => a.name.localeCompare(b.name));
  const step = Math.max(1, Math.floor(decoys.length / 4));
  const pickedDecoys = [decoys[0], decoys[step], decoys[step * 2]].filter(Boolean);
  const candidatePlanetIds = [
    contract.targetPlanetId,
    ...pickedDecoys.map((d) => d.id),
  ].sort();

  const bountyRumor = exp.activeRumors.find((r) => r.category === 'bounty' && !r.consumed);

  return {
    id: `hunt_${Date.now()}`,
    contractId: contract.id,
    targetName: contract.targetName,
    species: contract.species,
    charge: contract.charge,
    targetPlanetId: contract.targetPlanetId,
    targetPlanetName: targetPlanet?.name ?? contract.targetPlanetId,
    targetGridCoord: targetPlanet?.gridCoord ?? 'S-12',
    hyperlaneHint: contract.hyperlaneHint,
    sectorHint: contract.sectorHint,
    localIntel: contract.localIntel,
    basePayout: contract.basePayout,
    difficulty: contract.difficulty,
    rivalHunterName: contract.rivalHunterName,
    stage: 'track',
    cluesUnlocked: bountyRumor ? 2 : 1,
    candidatePlanetIds,
    rivalAmbushActive: contract.difficulty >= 2,
    rivalDefeated: false,
    outcome: 'ongoing',
    payoutEarned: 0,
    summaryText: bountyRumor
      ? 'Your Cantina Transponder Ping unlocked Sector Grid telemetry immediately!'
      : 'Review the hyperlane trace or run a sector scan to pinpoint the quarry.',
  };
}

export function unlockBountyClue(session: BountyHuntSession): BountyHuntSession {
  if (session.stage !== 'track' || session.cluesUnlocked >= 3) return session;
  const nextClues = Math.min(3, session.cluesUnlocked + 1);
  return {
    ...session,
    cluesUnlocked: nextClues,
    summaryText:
      nextClues === 2
        ? `Sector Grid locked: ${session.sectorHint}`
        : `Orbital Dock confirmed: ${session.localIntel} Target world is ${session.targetPlanetName} [${session.targetGridCoord}].`,
  };
}

export function submitBountyLocationGuess(
  session: BountyHuntSession,
  planetId: string
): BountyHuntSession {
  if (session.stage !== 'track') return session;
  if (planetId === session.targetPlanetId) {
    return {
      ...session,
      stage: 'confront',
      cluesUnlocked: 3,
      summaryText: `Target cornered on ${session.targetPlanetName} [${session.targetGridCoord}]!${
        session.rivalAmbushActive
          ? ` Rival hunter ${session.rivalHunterName} is moving in to steal the puck!`
          : ' Choose Carbonite Freeze (Alive · +40% payout) or Lethal Elimination.'
      }`,
    };
  }
  return {
    ...session,
    cluesUnlocked: Math.min(3, session.cluesUnlocked + 1),
    candidatePlanetIds: session.candidatePlanetIds.filter((id) => id !== planetId),
    summaryText: `Cold trail on that world — local port logs narrowed the search further.`,
  };
}

export function resolveBountyConfrontation(
  session: BountyHuntSession,
  state: CharacterState,
  approach: 'carbonite' | 'eliminate' | 'counter_rival'
): BountyHuntSession {
  if (session.stage !== 'confront') return session;

  const crew = getCrewPassiveBonuses(state);
  const gear = getForgedGearBonuses(state);
  const hunterPower =
    state.stats.combat * 0.55 +
    state.stats.intellect * 0.2 +
    crew.bountyPowerPct +
    gear.combatBonus * 1.1;

  if (approach === 'counter_rival' && session.rivalAmbushActive && !session.rivalDefeated) {
    const beatsRival = hunterPower + Math.random() * 35 >= 42 + session.difficulty * 8;
    return {
      ...session,
      rivalAmbushActive: false,
      rivalDefeated: beatsRival,
      basePayout: beatsRival ? session.basePayout + 800 : session.basePayout,
      summaryText: beatsRival
        ? `Outdrew rival bounty hunter ${session.rivalHunterName} (+800 cr Guild bonus)! Now take ${session.targetName} Dead or Alive.`
        : `${session.rivalHunterName} nicked your armor before retreating—the quarry is still cornered!`,
    };
  }

  const threshold =
    (approach === 'carbonite' ? 54 : 44) +
    session.difficulty * 8 +
    (session.rivalAmbushActive ? 10 : 0);
  const success = hunterPower + Math.random() * 40 >= threshold;

  if (!success) {
    return {
      ...session,
      stage: 'resolved',
      outcome: 'escaped',
      payoutEarned: 0,
      summaryText: `${session.targetName} detonated a thermal charge and escaped off-world into hyperspace.`,
    };
  }

  if (approach === 'carbonite') {
    const payout = Math.round(session.basePayout * 1.4);
    return {
      ...session,
      stage: 'resolved',
      outcome: 'captured_alive',
      payoutEarned: payout,
      summaryText: `Frozen in carbonite! Delivered ${session.targetName} ALIVE to the Guild for ${payout.toLocaleString()} cr (+40% alive bonus).`,
    };
  }

  return {
    ...session,
    stage: 'resolved',
    outcome: 'eliminated',
    payoutEarned: session.basePayout,
    summaryText: `Contract fulfilled: ${session.targetName} eliminated on ${session.targetPlanetName} for ${session.basePayout.toLocaleString()} cr.`,
  };
}

export function commitBountyHuntOutcome(
  state: CharacterState,
  session: BountyHuntSession
): ExpansionActionResult {
  const gate = checkBountyHuntAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Cannot complete bounty contracts right now.' };
  }
  const exp = ensureGalacticExpansionState(state);
  const succeeded = session.outcome === 'captured_alive' || session.outcome === 'eliminated';
  const nextRumors = exp.activeRumors.map((r) =>
    r.category === 'bounty' && !r.consumed ? { ...r, consumed: true } : r
  );

  const nextCredits = state.credits + session.payoutEarned;
  const bountyStatPatch = applyAttributeModPatch(state, {
    combat: succeeded ? 2 : 0,
  });
  let next: CharacterState = {
    ...state,
    ...bountyStatPatch,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    stats: {
      ...bountyStatPatch.stats,
      health: clamp(state.stats.health - (succeeded ? 3 : 10), 10, 100),
    },
    galactic_heat: clamp(
      (state.galactic_heat ?? 0) + (session.outcome === 'eliminated' ? 5 : 2),
      0,
      100
    ),
    expansionState: {
      ...exp,
      activeRumors: nextRumors,
      bountyStats: {
        huntsCompleted: exp.bountyStats.huntsCompleted + (succeeded ? 1 : 0),
        capturedAliveCount:
          exp.bountyStats.capturedAliveCount + (session.outcome === 'captured_alive' ? 1 : 0),
        eliminatedCount:
          exp.bountyStats.eliminatedCount + (session.outcome === 'eliminated' ? 1 : 0),
        rivalHuntersDefeated:
          exp.bountyStats.rivalHuntersDefeated + (session.rivalDefeated ? 1 : 0),
        totalBountyCredits: exp.bountyStats.totalBountyCredits + session.payoutEarned,
      },
    },
  };

  if (session.outcome === 'eliminated') {
    next = applyCrewMoralReactions(next, 'dark');
  } else if (session.outcome === 'captured_alive') {
    next = applyCrewMoralReactions(next, 'light');
  }

  next = pushExpansionChronicle(
    next,
    succeeded ? `Bounty Fulfilled: ${session.targetName}` : `Bounty Escaped: ${session.targetName}`,
    succeeded
      ? `Completed Bounty Contract on ${session.targetName} (${session.targetPlanetName} [${session.targetGridCoord}], ${
          session.outcome === 'captured_alive' ? 'Carbonite Alive' : 'Eliminated'
        }) for ${session.payoutEarned.toLocaleString()} cr.`
      : `Bounty quarry ${session.targetName} slipped the snare on ${session.targetPlanetName}.`,
    'career'
  );

  return { state: next, success: succeeded, message: session.summaryText };
}
