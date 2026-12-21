import { clampRange as clamp } from '../limits';
import { ensureGalacticExpansionState } from '../travelLog';
import { ensureGalacticTimelineState } from '../governance/timeline';
import { checkFrontLineOpAccess, checkProxyEspionageAccess } from '../ageAndRoleGates';
import type { CharacterState, GameCatalog } from '../types';
import { EXPANSION_CATALOG, pushExpansionChronicle, updateExpansionState } from './state';
import type { ExpansionActionResult } from './state';
import { getCrewPassiveBonuses } from './companions';
import { getForgedGearBonuses } from './forge';

export function executeFrontLineBlockadeRun(
  state: CharacterState,
  catalog: GameCatalog,
  planetId: string
): ExpansionActionResult {
  const gate = checkFrontLineOpAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Cannot run front-line blockade operations right now.' };
  }
  const planet = catalog.planets.find((p) => p.id === planetId);
  const planetName = planet?.name ?? planetId;
  const crew = getCrewPassiveBonuses(state);
  const gear = getForgedGearBonuses(state);
  const odds = clamp(
    52 + crew.convoySafetyPct + gear.combatBonus * 0.7 + state.stats.intellect * 0.25,
    25,
    92
  );
  const ok = Math.random() * 100 < odds;

  if (ok) {
    const payout = 1850 + Math.round(Math.random() * 950);
    const nextCredits = state.credits + payout;
    let next: CharacterState = {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      galactic_heat: clamp((state.galactic_heat ?? 0) + 6, 0, 100),
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + 4, 0, 100),
      },
    };
    next = updateExpansionState(next, (exp) => ({
      ...exp,
      visitedPlanetIds: Array.from(new Set([...exp.visitedPlanetIds, planetId])),
    }));
    next = pushExpansionChronicle(
      next,
      `Blockade Run: ${planetName}`,
      `Slipped an orbital blockade at front-line world ${planetName}, delivering relief & contraband for +${payout.toLocaleString()} cr.`,
      'faction'
    );
    return {
      state: next,
      success: true,
      message: `Blockade run at ${planetName} succeeded! Earned +${payout.toLocaleString()} cr.`,
    };
  }

  const fine = Math.min(state.credits, 750);
  let next: CharacterState = {
    ...state,
    credits: state.credits - fine,
    stats: {
      ...state.stats,
      health: clamp(state.stats.health - 8, 10, 100),
    },
    galactic_heat: clamp((state.galactic_heat ?? 0) + 11, 0, 100),
  };
  next = pushExpansionChronicle(
    next,
    `Blockade Intercepted: ${planetName}`,
    `Intercepted by picket frigates running the ${planetName} blockade (-${fine.toLocaleString()} cr, -8 Health).`,
    'warning'
  );
  return {
    state: next,
    success: false,
    message: `Blockade patrols grazed your hull near ${planetName} (-${fine.toLocaleString()} cr).`,
  };
}

export function executeProxyEspionageOp(
  state: CharacterState,
  catalog: GameCatalog,
  opId: string,
  targetPlanetId?: string
): ExpansionActionResult {
  const gate = checkProxyEspionageAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Cannot execute covert espionage right now.' };
  }
  const exp = ensureGalacticExpansionState(state);
  const op = EXPANSION_CATALOG.proxyEspionageOps.find((o) => o.id === opId);
  if (!op) return { state, success: false, message: 'Espionage directive not found.' };

  if (state.sandboxRules?.history === 'fixed' && op.id === 'trigger_proxy_coup') {
    return { state, success: false, message: 'A coup would change historical borders. Try a Dynamic timeline.' };
  }
  if (state.credits < op.cost) {
    return { state, success: false, message: `Need ${op.cost.toLocaleString()} cr to fund ${op.title}.` };
  }
  const intelRequired = (op as { intelCost?: number }).intelCost ?? 0;
  if (exp.proxyEspionage.covertIntel < intelRequired) {
    return {
      state,
      success: false,
      message: `Need ${intelRequired} Covert Intel (currently ${exp.proxyEspionage.covertIntel}) to execute ${op.title}.`,
    };
  }

  const crew = getCrewPassiveBonuses(state);
  const espionageRumor = exp.activeRumors.find((r) => r.category === 'espionage' && !r.consumed);
  const chance = clamp(
    op.successBasePct +
      crew.espionageEdgePct +
      state.stats.intellect * 0.2 +
      (espionageRumor ? espionageRumor.discountPct : 0),
    25,
    96
  );
  const succeeded = Math.random() * 100 < chance;

  const nextRumors = espionageRumor
    ? exp.activeRumors.map((r) => (r.id === espionageRumor.id ? { ...r, consumed: true } : r))
    : exp.activeRumors;

  if (!succeeded) {
    let failedState: CharacterState = {
      ...state,
      credits: state.credits - op.cost,
      galactic_heat: clamp((state.galactic_heat ?? 0) + op.heatDelta + 6, 0, 100),
      expansionState: {
        ...exp,
        activeRumors: nextRumors,
        proxyEspionage: {
          ...exp.proxyEspionage,
          covertIntel: Math.max(0, exp.proxyEspionage.covertIntel - Math.round(intelRequired / 2)),
        },
      },
    };
    failedState = pushExpansionChronicle(
      failedState,
      `Espionage Compromised: ${op.title}`,
      `Covert op "${op.title}" was compromised by counter-intelligence (+${op.heatDelta + 6} Heat).`,
      'warning'
    );
    return {
      state: failedState,
      success: false,
      message: `${op.title} compromised! Lost credits and drew counter-intelligence heat.`,
    };
  }

  let nextGalacticState = ensureGalacticTimelineState(state, catalog);
  let coupNote = '';
  let coupsDelta = 0;

  if (op.id === 'trigger_proxy_coup') {
    const candidateId = targetPlanetId || state.currentPlanetId || 'tatooine';
    const targetPlanet = catalog.planets.find((p) => p.id === candidateId);
    const alliedFactionId =
      state.factionId && state.factionId !== 'independent'
        ? state.factionId
        : catalog.factions[0]?.id ?? 'independent';
    const alliedFaction = catalog.factions.find((f) => f.id === alliedFactionId);

    nextGalacticState = {
      ...nextGalacticState,
      planetControlOverrides: {
        ...(nextGalacticState.planetControlOverrides ?? {}),
        [candidateId]: alliedFactionId,
      },
    };
    coupsDelta = 1;
    coupNote = ` ${targetPlanet?.name ?? candidateId} flipped to ${
      alliedFaction?.shortName ?? alliedFactionId
    } on the Galaxy Holomap!`;
  }

  const nextMoles =
    op.id === 'plant_senate_mole'
      ? Array.from(
          new Set([
            ...exp.proxyEspionage.plantedMoles,
            `Sector Cell #${exp.proxyEspionage.plantedMoles.length + 1}`,
          ])
        )
      : exp.proxyEspionage.plantedMoles;

  const nextBribes =
    op.id === 'bribe_hutt_kajidic'
      ? Array.from(new Set([...exp.proxyEspionage.bribedEnclaves, 'Hutt Space']))
      : op.id === 'bribe_corporate_exec'
        ? Array.from(new Set([...exp.proxyEspionage.bribedEnclaves, 'Corporate Sector']))
        : exp.proxyEspionage.bribedEnclaves;

  const nextIntel = clamp(
    exp.proxyEspionage.covertIntel - intelRequired + op.intelGain,
    0,
    100
  );

  let next: CharacterState = {
    ...state,
    credits: state.credits - op.cost,
    galactic_heat: clamp((state.galactic_heat ?? 0) + op.heatDelta, 0, 100),
    galacticState: nextGalacticState,
    expansionState: {
      ...exp,
      activeRumors: nextRumors,
      proxyEspionage: {
        covertIntel: nextIntel,
        plantedMoles: nextMoles,
        coupsExecuted: exp.proxyEspionage.coupsExecuted + coupsDelta,
        bribedEnclaves: nextBribes,
      },
    },
  };

  next = pushExpansionChronicle(
    next,
    `Covert Op: ${op.title}`,
    `Executed covert operation "${op.title}".${coupNote || ` Covert Intel rose to ${nextIntel}.`}`,
    'faction'
  );

  return {
    state: next,
    success: true,
    message: `${op.title} succeeded!${coupNote || ` +${op.intelGain} Covert Intel.`}`,
  };
}
