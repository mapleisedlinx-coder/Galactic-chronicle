import { AGE_GATES } from '../ageAndRoleGates';
import { prependChronicle } from '../chronicle/entries';
import { clampInteger as clamp } from '../limits';
import { makeUniqueChronicleId } from '../chronicleIds';
import { spendActionPoint } from '../actionPoints';
import { applyAttributeModPatch } from '../statGrowth';
import type {
  CharacterState,
  ChronicleEntry,
  DiplomaticPosture,
  FactionDiplomacyActionId,
  FactionDiplomacyOption,
  GalacticDirectiveResult,
  GameCatalog,
} from '../types';
import type { RngFn } from './rules';
import { getTierAuthorityProfile } from './authority';
import { ensureGalacticTimelineState, getEffectivePlanetController } from './timeline';

/**
 * Active Faction Diplomacy & Coalitions:
 * Enables Tier 3-7+ leaders to broker Trade Pacts, Ceasefires, Coalitions, or Wars.
 */
export function getFactionDiplomacyOptions(
  state: CharacterState,
  targetFactionId: string,
  catalog: GameCatalog
): FactionDiplomacyOption[] {
  const target = catalog.factions.find((f) => f.id === targetFactionId);
  if (!target || targetFactionId === state.factionId) return [];
  const gState = ensureGalacticTimelineState(state, catalog);
  const profile = getTierAuthorityProfile(state, catalog);
  const effTier = profile.effectiveAuthorityTier;
  const posture: DiplomaticPosture = gState.diplomaticPacts?.[targetFactionId] ?? 'neutral';

  const options: FactionDiplomacyOption[] = [
    {
      id: 'trade_pact',
      targetFactionId,
      targetFactionName: target.name,
      currentPosture: posture,
      title: 'Broker Hyperlane Trade Pact',
      description: `Open tariff-free trade corridors with ${target.shortName} (+2,800 cr/yr dividend, +12 Standing).`,
      costCredits: 1800,
      minTier: 3,
      unlocked: effTier >= 3 && posture !== 'war' && posture !== 'trade_pact' && posture !== 'allied',
      lockReason:
        effTier < 3
          ? 'Requires Rank Tier 3+'
          : posture === 'war'
            ? 'Negotiate a Ceasefire before opening trade'
            : posture === 'trade_pact' || posture === 'allied'
              ? 'Trade corridor already active'
              : null,
      annualTradeIncomeDelta: 2800,
      hegemonyDelta: 3,
    },
    {
      id: 'ceasefire',
      targetFactionId,
      targetFactionName: target.name,
      currentPosture: posture,
      title: 'Negotiate Sector Ceasefire',
      description: `Halt hostilities with ${target.shortName}, restoring +10 Galactic Stability and +15 Standing.`,
      costCredits: 2500,
      minTier: 5,
      unlocked: effTier >= 5 && posture !== 'ceasefire' && posture !== 'allied',
      lockReason:
        effTier < 5
          ? 'Requires Rank Tier 5+'
          : posture === 'ceasefire' || posture === 'allied'
            ? 'Hostilities already suspended'
            : null,
      annualTradeIncomeDelta: 0,
      hegemonyDelta: 2,
    },
    {
      id: 'coalition',
      targetFactionId,
      targetFactionName: target.name,
      currentPosture: posture,
      title: 'Forge Grand Coalition Alliance',
      description: `Unite ${target.shortName} into a strategic coalition (+4,500 cr/yr tariffs, +10% Hegemony, aligns 1 border world).`,
      costCredits: 5500,
      minTier: 7,
      unlocked: effTier >= 7 && posture !== 'war' && posture !== 'allied',
      lockReason:
        effTier < 7
          ? 'Requires Rank Tier 7+ or Track Apex'
          : posture === 'war'
            ? 'End active war via Ceasefire first'
            : posture === 'allied'
              ? 'Already allied in Grand Coalition'
              : null,
      annualTradeIncomeDelta: 4500,
      hegemonyDelta: 10,
    },
    {
      id: 'declare_war',
      targetFactionId,
      targetFactionName: target.name,
      currentPosture: posture,
      title: 'Declare Open Galactic War',
      description: `Mobilize against ${target.shortName} — spikes defense stocks & smuggling margins, contests a rival world (+8% Hegemony).`,
      costCredits: 3500,
      minTier: 6,
      unlocked: effTier >= 6 && posture !== 'war',
      lockReason:
        effTier < 6
          ? 'Requires Rank Tier 6+'
          : posture === 'war'
            ? 'Already at open war'
            : null,
      annualTradeIncomeDelta: -1500,
      hegemonyDelta: 8,
    },
  ];
  return state.age < AGE_GATES.SENATE_FLOOR_POLITICS ? options.map(option=>({...option,unlocked:false,lockReason:`Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+`})) : options;
}

export function executeFactionDiplomacy(
  state: CharacterState,
  targetFactionId: string,
  actionId: FactionDiplomacyActionId,
  catalog: GameCatalog,
  _rng: RngFn = Math.random
): GalacticDirectiveResult {
  if (!state.alive) {
    return { state, success: false, outcome: 'blocked', message: 'Deceased characters cannot conduct diplomacy.' };
  }
  const apDip = spendActionPoint(state, `diplomacy:${actionId}:${targetFactionId}`);
  if (!apDip.allowed) {
    return { state, success: false, outcome: 'blocked', message: apDip.message };
  }
  const option = getFactionDiplomacyOptions(state, targetFactionId, catalog).find((o) => o.id === actionId);
  if (!option) {
    return { state, success: false, outcome: 'blocked', message: 'Invalid diplomatic target.' };
  }
  if (!option.unlocked) {
    return { state, success: false, outcome: 'blocked', message: option.lockReason ?? 'Action locked.' };
  }
  if (state.credits < option.costCredits) {
    return { state, success: false, outcome: 'blocked', message: `Requires ${option.costCredits.toLocaleString()} cr.` };
  }

  const gState = ensureGalacticTimelineState(state, catalog);
  const nextPacts: Record<string, DiplomaticPosture> = { ...(gState.diplomaticPacts ?? {}) };
  const nextPower = { ...gState.factionPowerBalance };
  const nextOverrides = { ...gState.planetControlOverrides };
  const nextRep = { ...state.factionRep };

  const nextPosture: DiplomaticPosture =
    actionId === 'trade_pact'
      ? 'trade_pact'
      : actionId === 'ceasefire'
        ? 'ceasefire'
        : actionId === 'coalition'
          ? 'allied'
          : 'war';

  nextPacts[targetFactionId] = nextPosture;
  delete nextPacts[state.factionId];
  nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 50) + option.hegemonyDelta, 10, 100);
  if (actionId === 'declare_war') {
    nextPower[targetFactionId] = clamp((nextPower[targetFactionId] ?? 50) - 8, 5, 100);
    nextRep[targetFactionId] = clamp((nextRep[targetFactionId] ?? 0) - 35, -100, 100);
  } else {
    nextRep[targetFactionId] = clamp(
      (nextRep[targetFactionId] ?? 0) + (actionId === 'coalition' ? 25 : 14),
      -100,
      100
    );
  }

  let flippedPlanetName: string | null = null;
  if (actionId === 'coalition' || actionId === 'declare_war') {
    const candidate = catalog.planets.find(
      (p) => getEffectivePlanetController(state, p.id, catalog) === targetFactionId
    );
    if (candidate) {
      nextOverrides[candidate.id] = state.factionId;
      flippedPlanetName = candidate.name;
    }
  }

  // Recompute annual diplomatic trade income across all active pacts
  let totalTradeIncome = 0;
  for (const posture of Object.values(nextPacts)) {
    if (posture === 'trade_pact') totalTradeIncome += 2800;
    else if (posture === 'allied') totalTradeIncome += 4500;
  }

  const stabilityShift =
    actionId === 'declare_war' ? -10 : actionId === 'ceasefire' ? 10 : actionId === 'coalition' ? 8 : 4;

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId(`chron_dip_${actionId}`, state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title: `Diplomacy: ${option.title} (${option.targetFactionName})`,
    body: `${option.description}${flippedPlanetName ? ` ${flippedPlanetName} shifted into your faction's sphere.` : ''}`,
  };

  const dipStatPatch = applyAttributeModPatch(apDip.state, {
    charisma: actionId === 'declare_war' ? 1 : 3,
    morale: actionId === 'declare_war' ? 2 : 5,
  });
  return {
    success: true,
    outcome: 'success',
    message: `${option.title} enacted with ${option.targetFactionName}${flippedPlanetName ? ` (${flippedPlanetName} aligned)` : ''}!`,
    state: {
      ...apDip.state,
      ...dipStatPatch,
      credits: state.credits - option.costCredits,
      factionRep: nextRep,
      galacticState: {
        ...gState,
        galacticStability: clamp(gState.galacticStability + stabilityShift, 0, 100),
        factionPowerBalance: nextPower,
        planetControlOverrides: nextOverrides,
        diplomaticPacts: nextPacts,
        diplomaticTradeIncome: totalTradeIncome,
      },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
