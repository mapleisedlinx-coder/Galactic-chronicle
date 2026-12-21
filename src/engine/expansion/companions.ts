import { clampRange as clamp } from '../limits';
import { ensureGalacticExpansionState } from '../travelLog';
import { checkCrewActionAccess } from '../ageAndRoleGates';
import type { CharacterState, CompanionAlignment, CompanionBonusType, CompanionRosterMember } from '../types';
import { EXPANSION_CATALOG, pushExpansionChronicle } from './state';
import type { CrewPassiveSummary, ExpansionActionResult } from './state';

// ============================================================================
// PILLAR 1: COMPANION LOYALTY, STRONGHOLD SAFE-HOUSE & SABACC / RUMOR BROKER
// ============================================================================
export function getCrewPassiveBonuses(state: CharacterState): CrewPassiveSummary {
  const exp = ensureGalacticExpansionState(state);
  let combatAttackPct = 0;
  let combatDefensePct = 0;
  let duelFocusPct = 0;
  let bountyPowerPct = 0;
  let convoySafetyPct = 0;
  let espionageEdgePct = 0;
  let loyaltyTotal = 0;

  for (const member of exp.crew) {
    const loyaltyScale = 0.6 + (clamp(member.loyalty, 0, 100) / 100) * 0.65;
    const scaled = Math.round(member.bonusValue * loyaltyScale);
    loyaltyTotal += member.loyalty;

    switch (member.bonusType) {
      case 'combat_attack':
        combatAttackPct += scaled;
        break;
      case 'combat_defense':
        combatDefensePct += scaled;
        break;
      case 'duel_focus':
        duelFocusPct += scaled;
        break;
      case 'bounty_power':
        bountyPowerPct += scaled;
        break;
      case 'convoy_safety':
        convoySafetyPct += scaled;
        break;
      case 'espionage_edge':
        espionageEdgePct += scaled;
        break;
    }
  }

  return {
    combatAttackPct,
    combatDefensePct,
    duelFocusPct,
    bountyPowerPct,
    convoySafetyPct,
    espionageEdgePct,
    avgLoyalty: exp.crew.length > 0 ? Math.round(loyaltyTotal / exp.crew.length) : 0,
  };
}

export function recruitCompanion(
  state: CharacterState,
  companionId: string
): ExpansionActionResult {
  const gate = checkCrewActionAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Cannot recruit crew right now.' };
  }
  const exp = ensureGalacticExpansionState(state);
  if (exp.crew.length >= 4) {
    return { state, success: false, message: 'Your active crew roster is at full capacity (4 companions).' };
  }
  if (exp.crew.some((c) => c.id === companionId)) {
    return { state, success: false, message: 'This companion is already serving aboard your vessel.' };
  }
  const tpl = EXPANSION_CATALOG.companionRoster.find((c) => c.id === companionId);
  if (!tpl) {
    return { state, success: false, message: 'Companion dossier not found.' };
  }
  if (state.credits < tpl.hireCost) {
    return {
      state,
      success: false,
      message: `Need ${tpl.hireCost.toLocaleString()} cr to recruit ${tpl.name}.`,
    };
  }

  const newMember: CompanionRosterMember = {
    id: tpl.id,
    name: tpl.name,
    role: tpl.role,
    species: tpl.species,
    alignment: tpl.alignment as CompanionAlignment,
    loyalty: 68,
    bonusType: tpl.bonusType as CompanionBonusType,
    bonusValue: tpl.bonusValue,
    bonusLabel: tpl.bonusLabel,
    annualUpkeep: tpl.annualUpkeep,
    lastReaction: tpl.reactionNeutral,
    interactedThisYear: false,
  };

  let next: CharacterState = {
    ...state,
    credits: state.credits - tpl.hireCost,
    expansionState: {
      ...exp,
      crew: [...exp.crew, newMember],
    },
  };
  next = pushExpansionChronicle(
    next,
    `Recruited ${tpl.name}`,
    `Signed ${tpl.name} (${tpl.role}) to your crew for ${tpl.hireCost.toLocaleString()} cr.`,
    'life'
  );
  return { state: next, success: true, message: `${tpl.name} joined your crew (${tpl.bonusLabel}).` };
}

export function performCrewAction(
  state: CharacterState,
  companionId: string,
  actionId: string
): ExpansionActionResult {
  const gate = checkCrewActionAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Cannot interact with crew right now.' };
  }
  const exp = ensureGalacticExpansionState(state);
  const member = exp.crew.find((c) => c.id === companionId);
  if (!member) {
    return { state, success: false, message: 'Companion not found in active roster.' };
  }
  if (member.interactedThisYear) {
    return {
      state,
      success: false,
      message: `Already bonded with ${member.name} this year. Advance a year before bonding again.`,
    };
  }
  const action = EXPANSION_CATALOG.crewActions.find((a) => a.id === actionId);
  if (!action) {
    return { state, success: false, message: 'Unknown crew activity.' };
  }
  if (state.credits < action.cost) {
    return { state, success: false, message: `Need ${action.cost.toLocaleString()} cr for ${action.label}.` };
  }

  const newLoyalty = clamp(member.loyalty + action.loyaltyGain, 0, 100);
  const updatedCrew = exp.crew.map((c) =>
    c.id === companionId
      ? {
          ...c,
          loyalty: newLoyalty,
          interactedThisYear: true,
          lastReaction: `${c.name} appreciated ${action.label.toLowerCase()} (+${action.loyaltyGain} Loyalty).`,
        }
      : c
  );

  let next: CharacterState = {
    ...state,
    credits: state.credits - action.cost,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + action.moraleGain, 0, 100),
    },
    expansionState: {
      ...exp,
      crew: updatedCrew,
    },
  };
  next = pushExpansionChronicle(
    next,
    `Crew Bonding: ${action.label}`,
    `Shared ${action.label} with ${member.name}, lifting crew loyalty to ${newLoyalty}%.`,
    'life'
  );
  return {
    state: next,
    success: true,
    message: `${member.name}'s loyalty increased by +${action.loyaltyGain}% (${action.label}).`,
  };
}

export function dismissCompanion(
  state: CharacterState,
  companionId: string
): ExpansionActionResult {
  const exp = ensureGalacticExpansionState(state);
  const member = exp.crew.find((c) => c.id === companionId);
  if (!member) return { state, success: false, message: 'Companion not found.' };
  const next: CharacterState = {
    ...state,
    expansionState: {
      ...exp,
      crew: exp.crew.filter((c) => c.id !== companionId),
    },
  };
  return {
    state: pushExpansionChronicle(
      next,
      `Crew Departure: ${member.name}`,
      `Parted ways with companion ${member.name}.`,
      'life'
    ),
    success: true,
    message: `${member.name} has departed your crew.`,
  };
}

export function applyCrewMoralReactions(
  state: CharacterState,
  direction: 'light' | 'dark'
): CharacterState {
  const exp = ensureGalacticExpansionState(state);
  if (exp.crew.length === 0) return state;

  const updatedCrew = exp.crew.map((member) => {
    const tpl = EXPANSION_CATALOG.companionRoster.find((c) => c.id === member.id);
    let loyaltyDelta = 0;
    let reaction = member.lastReaction;

    if (direction === 'light') {
      if (member.alignment === 'light') loyaltyDelta = 4;
      else if (member.alignment === 'underworld') loyaltyDelta = -2;
      reaction = tpl?.reactionLight ?? member.lastReaction;
    } else {
      if (member.alignment === 'underworld') loyaltyDelta = 5;
      else if (member.alignment === 'light') loyaltyDelta = -5;
      reaction = tpl?.reactionDark ?? member.lastReaction;
    }

    return {
      ...member,
      loyalty: clamp(member.loyalty + loyaltyDelta, 5, 100),
      lastReaction: reaction,
    };
  });

  return {
    ...state,
    expansionState: {
      ...exp,
      crew: updatedCrew,
    },
  };
}

export function activateStrongholdSafeHouse(state: CharacterState): ExpansionActionResult {
  const gate = checkCrewActionAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Cannot use safe-house right now.' };
  }
  const exp = ensureGalacticExpansionState(state);
  if (exp.strongholdSafeHouseActive) {
    return {
      state,
      success: false,
      message: 'Safe-house cover is already active this year. Advance a year before laying low again.',
    };
  }
  const hasStronghold = Boolean(state.stronghold);
  const cost = hasStronghold ? 400 : 1100;
  if (state.credits < cost) {
    return {
      state,
      success: false,
      message: `Need ${cost.toLocaleString()} cr to scramble transponders and lay low.`,
    };
  }
  const heatReduction = hasStronghold ? 32 : 18;
  const nextHeat = clamp((state.galactic_heat ?? 0) - heatReduction, 0, 100);
  let next: CharacterState = {
    ...state,
    credits: state.credits - cost,
    galactic_heat: nextHeat,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + 5, 0, 100),
    },
    expansionState: {
      ...exp,
      strongholdSafeHouseActive: true,
    },
  };
  next = pushExpansionChronicle(
    next,
    'Safe-House Cover Engaged',
    hasStronghold
      ? `Went dark inside ${state.stronghold?.name || 'your Stronghold'} safe-house, shedding ${heatReduction} galactic bounty heat.`
      : `Leased an Outer Rim covert safe-house, shedding ${heatReduction} galactic bounty heat.`,
    'life'
  );
  return {
    state: next,
    success: true,
    message: `Safe-house cover active — Galactic Heat dropped by -${heatReduction} (now ${nextHeat}%).`,
  };
}
