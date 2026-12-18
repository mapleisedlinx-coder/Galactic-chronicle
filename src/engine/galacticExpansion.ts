import { inheritedWinds } from './regions';
import { inheritMail } from './letters';
import { inheritWorld } from './livingWorld';
import expansionData from '../data/galactic_expansion.json';
import { GALACTIC_CARTOGRAPHY } from './galaxyTerritories';
import { makeUniqueChronicleId } from './chronicleIds';
import {
  ensureGalacticTimelineState,
  formatGalacticYear,
  getForceAlignmentLabel,
} from './engine';
import { composeLifeStory } from './narrativeEngine';
import { inheritSagaExpansionForHeir } from './sagaExpansionEngine';
import { inheritDivergenceEngineForHeir } from './divergenceEngine';
import { inheritLegacyInstitutionForHeir } from './legacyInstitutionEngine';
import { inheritAncestralEchoesForHeir } from './ancestralEchoes';
import { applyAttributeModPatch } from './statGrowth';
import {
  checkBountyHuntAccess,
  checkCantinaRumorAccess,
  checkCrewActionAccess,
  checkDynastyHeirAccess,
  checkForceDuelAccess,
  checkFrontLineOpAccess,
  checkGearForgeAccess,
  checkHyperlaneConvoyAccess,
  checkProxyEspionageAccess,
  checkSabaccAccess,
} from './ageAndRoleGates';
import type {
  ActiveRumorLead,
  BountyHuntSession,
  CharacterState,
  ChronicleEntry,
  CompanionAlignment,
  CompanionBonusType,
  CompanionRosterMember,
  ConvoyRunRecord,
  DynastyAncestorSummary,
  ForceDuelSession,
  ForgedGearItem,
  GalacticExpansionState,
  GameCatalog,
  HyperlaneConvoySession,
  SabaccCard,
  SabaccTableSession,
  TravelLogRecord,
} from './types';

export const EXPANSION_CATALOG = expansionData;

export interface ExpansionActionResult {
  state: CharacterState;
  success: boolean;
  message: string;
}

export interface CrewPassiveSummary {
  combatAttackPct: number;
  combatDefensePct: number;
  duelFocusPct: number;
  bountyPowerPct: number;
  convoySafetyPct: number;
  espionageEdgePct: number;
  avgLoyalty: number;
}

export interface ForgedGearBonusSummary {
  combatBonus: number;
  duelBonus: number;
  intimidationBonus: number;
  activeLightsaber: ForgedGearItem | null;
}

export interface DynastyInheritancePreview {
  dynastyName: string;
  nextGeneration: number;
  inheritedCredits: number;
  inheritedCreditPct: number;
  inheritedRepPct: number;
  carriedFactionCount: number;
  inheritedItems: ForgedGearItem[];
  inheritedFlagshipName: string | null;
  inheritedFlagshipId: string | null;
}

export interface HoloBiographyReport {
  characterName: string;
  dynastyName: string;
  generation: number;
  speciesName: string;
  eraName: string;
  age: number;
  alive: boolean;
  currentYear: number;
  credits: number;
  currentCareerTitle: string;
  visitedPlanets: Array<{ id: string; name: string; gridCoord: string }>;
  factionsServed: string[];
  factionsBetrayed: string[];
  forgedHeirlooms: ForgedGearItem[];
  militaryWins: number;
  militaryBattles: number;
  duelsWon: number;
  duelsFought: number;
  bountiesCompleted: number;
  bountiesAlive: number;
  sabaccWins: number;
  convoysCompleted: number;
  coupsExecuted: number;
  canonDivergenceCount: number;
  canonDivergencePct: number;
  flippedWorldSummaries: Array<{ planetName: string; gridCoord: string; newController: string }>;
  ancestors: DynastyAncestorSummary[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function resolveCurrentJobTitle(state: CharacterState, catalog: GameCatalog): string {
  if (state.currentJobId) {
    const found = catalog.jobs.find((j) => j.id === state.currentJobId);
    if (found) return found.title;
  }
  if (state.careerHistory.length > 0) {
    return state.careerHistory[state.careerHistory.length - 1].title;
  }
  return 'Galactic Citizen';
}

function pushExpansionChronicle(
  state: CharacterState,
  title: string,
  body: string,
  type: ChronicleEntry['type']
): CharacterState {
  const id = makeUniqueChronicleId('chron_exp', state.currentYear, state.chronicle, state.age);
  const entry: ChronicleEntry = {
    id,
    year: state.currentYear,
    age: state.age,
    type,
    title,
    body,
  };
  return {
    ...state,
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };
}

export function ensureGalacticExpansionState(
  state: CharacterState,
  _catalog?: GameCatalog
): GalacticExpansionState {
  const existing = state.expansionState;
  const surname =
    state.dynastyName ||
    state.name.trim().split(/\s+/).slice(-1)[0] ||
    'Skywalker';
  const visitedSet = new Set<string>(existing?.visitedPlanetIds ?? []);
  if (state.currentPlanetId) visitedSet.add(state.currentPlanetId);
  if (state.birthPlanetId) visitedSet.add(state.birthPlanetId);

  const servedSet = new Set<string>(existing?.factionsServed ?? []);
  if (state.factionId) servedSet.add(state.factionId);

  const initialTravelHistory: TravelLogRecord[] =
    existing?.travelHistory && existing.travelHistory.length > 0
      ? existing.travelHistory
      : (() => {
          const seed: TravelLogRecord[] = [];
          const birthId = state.birthPlanetId || state.currentPlanetId;
          if (birthId) {
            seed.push({
              planetId: birthId,
              fromPlanetId: null,
              year: state.currentYear - state.age,
              age: 0,
              eraId: state.eraId,
              mode: 'birth',
              controllerId: state.factionId,
            });
          }
          if (state.currentPlanetId && state.currentPlanetId !== birthId) {
            seed.push({
              planetId: state.currentPlanetId,
              fromPlanetId: birthId ?? null,
              year: state.currentYear,
              age: state.age,
              eraId: state.eraId,
              mode: 'stationed',
              controllerId: state.factionId,
            });
          }
          return seed;
        })();

  return {
    crew: existing?.crew ?? [],
    strongholdSafeHouseActive: existing?.strongholdSafeHouseActive ?? false,
    sabaccHandsWon: existing?.sabaccHandsWon ?? 0,
    sabaccHandsPlayed: existing?.sabaccHandsPlayed ?? 0,
    sabaccNetCredits: existing?.sabaccNetCredits ?? 0,
    activeRumors: existing?.activeRumors ?? [],
    forgedArsenal: existing?.forgedArsenal ?? [],
    duelStats: existing?.duelStats ?? {
      duelsFought: 0,
      duelsWon: 0,
      duelsLost: 0,
      masteredFormIds: [],
      criticalClashes: 0,
    },
    bountyStats: existing?.bountyStats ?? {
      huntsCompleted: 0,
      capturedAliveCount: 0,
      eliminatedCount: 0,
      rivalHuntersDefeated: 0,
      totalBountyCredits: 0,
    },
    convoyHistory: existing?.convoyHistory ?? [],
    proxyEspionage: existing?.proxyEspionage ?? {
      covertIntel: 20,
      plantedMoles: [],
      coupsExecuted: 0,
      bribedEnclaves: [],
    },
    dynastyVault: existing?.dynastyVault ?? {
      dynastyName: surname,
      generationNumber: state.generation ?? 1,
      vaultedItemIds: [],
      vaultedFlagshipId: state.ownedStarshipIds?.[0] ?? null,
      ancestors: [],
    },
    visitedPlanetIds: Array.from(visitedSet),
    travelHistory: initialTravelHistory,
    factionsServed: Array.from(servedSet),
    factionsBetrayed: existing?.factionsBetrayed ?? [],
  };
}

function updateExpansionState(
  state: CharacterState,
  updater: (exp: GalacticExpansionState) => GalacticExpansionState
): CharacterState {
  const current = ensureGalacticExpansionState(state);
  return {
    ...state,
    expansionState: updater(current),
  };
}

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

// --- Cantina Sabacc Engine ---

const SABACC_SUITS: Array<'Circle' | 'Triangle' | 'Square'> = ['Circle', 'Triangle', 'Square'];

function drawRandomSabaccCard(seedOffset = 0): SabaccCard {
  const roll = Math.random();
  if (roll < 0.07) {
    return { id: `sylop_${Date.now()}_${Math.random()}_${seedOffset}`, value: 0, suit: 'Sylop' };
  }
  const mag = 1 + Math.floor(Math.random() * 10);
  const sign = Math.random() < 0.5 ? 1 : -1;
  const suit = SABACC_SUITS[Math.floor(Math.random() * SABACC_SUITS.length)];
  return {
    id: `card_${Date.now()}_${Math.random()}_${seedOffset}`,
    value: mag * sign,
    suit,
  };
}

export function getSabaccHandTotal(hand: SabaccCard[]): number {
  return hand.reduce((sum, c) => sum + c.value, 0);
}

function rankSabaccHand(hand: SabaccCard[]): number {
  const total = getSabaccHandTotal(hand);
  const absTotal = Math.abs(total);
  if (absTotal === 0) return 0;
  if (absTotal === 23) return 0.5;
  return absTotal + (total < 0 ? 0.2 : 0);
}

export function createSabaccSession(stakeId: string): SabaccTableSession {
  const stake =
    EXPANSION_CATALOG.sabaccStakes.find((s) => s.id === stakeId) ??
    EXPANSION_CATALOG.sabaccStakes[0];
  const playerHand = [drawRandomSabaccCard(1), drawRandomSabaccCard(2)];
  const opponentHand = [drawRandomSabaccCard(3), drawRandomSabaccCard(4)];
  const faceUpDiscard = drawRandomSabaccCard(5);

  return {
    phase: 'playing',
    stakeId: stake.id,
    wager: stake.wager,
    pot: stake.wager * 2,
    opponentTitle: stake.opponentTitle,
    aiSkill: stake.aiSkill,
    turn: 1,
    maxTurns: 3,
    playerHand,
    opponentHand,
    faceUpDiscard,
    stood: false,
    cheated: false,
    caughtCheating: false,
    shiftTriggered: false,
    statusMessage: `Ante locked (${stake.wager.toLocaleString()} cr). Aim as close to 0 (Pure Sabacc) as possible.`,
    outcome: 'ongoing',
    payoutDelta: 0,
  };
}

export function stepSabaccAction(
  session: SabaccTableSession,
  action: 'draw' | 'swap' | 'stand' | 'cheat',
  charisma = 50
): SabaccTableSession {
  if (session.phase !== 'playing') return session;

  let playerHand = [...session.playerHand];
  let opponentHand = [...session.opponentHand];
  let faceUpDiscard = session.faceUpDiscard;
  let cheated = session.cheated;
  let caughtCheating = false;
  let stood = action === 'stand';
  let statusMessage = '';

  if (action === 'draw') {
    const drawn = drawRandomSabaccCard(10);
    playerHand.push(drawn);
    if (playerHand.length > 4) {
      playerHand = playerHand.slice(1);
    }
    statusMessage = `Drew ${drawn.value >= 0 ? `+${drawn.value}` : drawn.value} ${drawn.suit}.`;
  } else if (action === 'swap') {
    let worstIdx = 0;
    let bestScore = Infinity;
    for (let i = 0; i < playerHand.length; i++) {
      const candidate = [...playerHand];
      candidate[i] = faceUpDiscard;
      const sc = rankSabaccHand(candidate);
      if (sc < bestScore) {
        bestScore = sc;
        worstIdx = i;
      }
    }
    const oldCard = playerHand[worstIdx];
    playerHand[worstIdx] = faceUpDiscard;
    faceUpDiscard = oldCard;
    statusMessage = `Swapped into ${playerHand[worstIdx].value >= 0 ? `+${playerHand[worstIdx].value}` : playerHand[worstIdx].value} from the discard tray.`;
  } else if (action === 'cheat') {
    cheated = true;
    const catchRisk = Math.max(0.14, 0.38 - charisma * 0.0025 + session.aiSkill * 0.04);
    if (Math.random() < catchRisk) {
      caughtCheating = true;
      return {
        ...session,
        phase: 'showdown',
        cheated: true,
        caughtCheating: true,
        outcome: 'caught',
        payoutDelta: -Math.round(session.wager * 1.5),
        statusMessage: `${session.opponentTitle} caught your skifter sleeve-swap! Cantina security seized your stake plus a fine.`,
      };
    }
    const currentTotal = getSabaccHandTotal(playerHand);
    const needed = clamp(-currentTotal, -10, 10);
    const skifterCard: SabaccCard = {
      id: `skifter_${Date.now()}`,
      value: needed,
      suit: needed === 0 ? 'Sylop' : 'Circle',
    };
    playerHand = [...playerHand.slice(0, 2), skifterCard];
    statusMessage = `Slick sleight of hand! Slipped a ${needed >= 0 ? `+${needed}` : needed} skifter into your palm unnoticed.`;
  } else {
    statusMessage = 'You held your hand and tapped the table.';
  }

  const oppAbs = Math.abs(getSabaccHandTotal(opponentHand));
  if (oppAbs > 3 + (4 - session.aiSkill)) {
    const oppDraw = drawRandomSabaccCard(20);
    opponentHand.push(oppDraw);
    if (opponentHand.length > 4) opponentHand = opponentHand.slice(1);
  }

  let shiftTriggered = false;
  if (session.turn < session.maxTurns && !stood && Math.random() < 0.16) {
    shiftTriggered = true;
    playerHand = playerHand.map((_, i) => drawRandomSabaccCard(30 + i));
    opponentHand = opponentHand.map((_, i) => drawRandomSabaccCard(40 + i));
    statusMessage += ' Spike Dice rolled DOUBLES — Sabacc Shift scrambled all hands!';
  }

  const nextTurn = session.turn + 1;
  const shouldShowdown = stood || nextTurn > session.maxTurns;

  if (!shouldShowdown) {
    return {
      ...session,
      turn: nextTurn,
      playerHand,
      opponentHand,
      faceUpDiscard,
      cheated,
      shiftTriggered,
      statusMessage,
    };
  }

  const pRank = rankSabaccHand(playerHand);
  const oRank = rankSabaccHand(opponentHand);
  const pTotal = getSabaccHandTotal(playerHand);
  const oTotal = getSabaccHandTotal(opponentHand);

  let outcome: SabaccTableSession['outcome'] = 'push';
  let payoutDelta = 0;
  let finalMsg = '';

  if (pRank < oRank) {
    outcome = 'win';
    const pureBonus = pTotal === 0 ? Math.round(session.wager * 0.5) : 0;
    payoutDelta = session.wager + pureBonus;
    finalMsg =
      pTotal === 0
        ? `PURE SABACC (0)! You swept the ${session.pot.toLocaleString()} cr pot plus a Pure Sabacc house bonus!`
        : `Victory! Your ${pTotal >= 0 ? `+${pTotal}` : pTotal} beat ${session.opponentTitle}'s ${oTotal >= 0 ? `+${oTotal}` : oTotal}.`;
  } else if (pRank > oRank) {
    outcome = 'lose';
    payoutDelta = -session.wager;
    finalMsg = `${session.opponentTitle} took the pot with ${oTotal >= 0 ? `+${oTotal}` : oTotal} over your ${pTotal >= 0 ? `+${pTotal}` : pTotal}.`;
  } else {
    outcome = 'push';
    payoutDelta = 0;
    finalMsg = `Deadlock at ${pTotal} — antes returned to both players.`;
  }

  return {
    ...session,
    phase: 'showdown',
    turn: session.maxTurns,
    playerHand,
    opponentHand,
    faceUpDiscard,
    stood: true,
    cheated,
    caughtCheating,
    shiftTriggered,
    outcome,
    payoutDelta,
    statusMessage: finalMsg,
  };
}

export function commitSabaccOutcome(
  state: CharacterState,
  session: SabaccTableSession
): ExpansionActionResult {
  const gate = checkSabaccAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Cannot play Sabacc right now.' };
  }
  const exp = ensureGalacticExpansionState(state);
  const nextCredits = Math.max(0, state.credits + session.payoutDelta);
  const heatDelta = session.outcome === 'caught' ? 14 : session.cheated ? 4 : 0;
  const moraleDelta = session.outcome === 'win' ? 5 : session.outcome === 'caught' ? -8 : -2;

  let next: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    galactic_heat: clamp((state.galactic_heat ?? 0) + heatDelta, 0, 100),
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + moraleDelta, 0, 100),
    },
    expansionState: {
      ...exp,
      sabaccHandsPlayed: exp.sabaccHandsPlayed + 1,
      sabaccHandsWon: exp.sabaccHandsWon + (session.outcome === 'win' ? 1 : 0),
      sabaccNetCredits: exp.sabaccNetCredits + session.payoutDelta,
    },
  };

  const logLine =
    session.outcome === 'win'
      ? `Won ${session.payoutDelta.toLocaleString()} cr at a Cantina Sabacc table against a ${session.opponentTitle}.`
      : session.outcome === 'caught'
        ? `Caught slipping a skifter card at Sabacc — fined ${Math.abs(session.payoutDelta).toLocaleString()} cr and gained +${heatDelta} heat.`
        : session.outcome === 'lose'
          ? `Lost ${Math.abs(session.payoutDelta).toLocaleString()} cr at the Cantina Sabacc table.`
          : `Split the pot at a tense Cantina Sabacc table.`;

  next = pushExpansionChronicle(next, 'Cantina Sabacc Table', logLine, 'life');
  return { state: next, success: session.outcome === 'win', message: session.statusMessage };
}

export function buyCantinaRumor(
  state: CharacterState,
  rumorId: string
): ExpansionActionResult {
  const gate = checkCantinaRumorAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Cannot buy underworld leads right now.' };
  }
  const exp = ensureGalacticExpansionState(state);
  const rumor = EXPANSION_CATALOG.rumorLeads.find((r) => r.id === rumorId);
  if (!rumor) return { state, success: false, message: 'Rumor dossier not available.' };
  if (exp.activeRumors.some((r) => r.id === rumorId && !r.consumed)) {
    return { state, success: false, message: 'You already hold an active lead for this rumor.' };
  }
  if (state.credits < rumor.cost) {
    return { state, success: false, message: `Need ${rumor.cost.toLocaleString()} cr to bribe the Rumor Broker.` };
  }

  const lead: ActiveRumorLead = {
    id: rumor.id,
    title: rumor.title,
    category: rumor.category as ActiveRumorLead['category'],
    summary: rumor.summary,
    discountPct: rumor.discountPct,
    targetSector: rumor.targetSector,
    consumed: false,
  };

  let next: CharacterState = {
    ...state,
    credits: state.credits - rumor.cost,
    expansionState: {
      ...exp,
      activeRumors: [...exp.activeRumors.filter((r) => r.id !== rumorId), lead],
    },
  };
  next = pushExpansionChronicle(
    next,
    `Rumor Broker Lead: ${rumor.title}`,
    `Purchased an underworld lead from a Cantina Rumor Broker (Sector ${rumor.targetSector}).`,
    'life'
  );
  return { state: next, success: true, message: `Acquired lead: ${rumor.title}.` };
}

// ============================================================================
// PILLAR 2: LIGHTSABER & GEAR FORGE, FORCE DUEL MODAL & BOUNTY HUNT MODAL
// ============================================================================

export function getForgedGearBonuses(state: CharacterState): ForgedGearBonusSummary {
  const exp = ensureGalacticExpansionState(state);
  let combatBonus = 0;
  let duelBonus = 0;
  let intimidationBonus = 0;
  let activeLightsaber: ForgedGearItem | null = null;

  for (const item of exp.forgedArsenal) {
    if (!item.equipped) continue;
    combatBonus += item.combatBonus;
    duelBonus += item.duelBonus;
    intimidationBonus += item.intimidationBonus;
    if (item.category === 'lightsaber') {
      activeLightsaber = item;
    }
  }

  return { combatBonus, duelBonus, intimidationBonus, activeLightsaber };
}

export function forgeLightsaber(
  state: CharacterState,
  params: {
    customName: string;
    kyberId: string;
    hiltFormId: string;
    emitterId: string;
    powerCellId: string;
  }
): ExpansionActionResult {
  const gate = checkGearForgeAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Cannot forge weapons right now.' };
  }
  const exp = ensureGalacticExpansionState(state);
  const kyber = EXPANSION_CATALOG.forgeCatalog.kyberCrystals.find((k) => k.id === params.kyberId);
  const hilt = EXPANSION_CATALOG.forgeCatalog.hiltForms.find((h) => h.id === params.hiltFormId);
  const emitter = EXPANSION_CATALOG.forgeCatalog.emitters.find((e) => e.id === params.emitterId);
  const cell = EXPANSION_CATALOG.forgeCatalog.powerCells.find((p) => p.id === params.powerCellId);

  if (!kyber || !hilt || !emitter || !cell) {
    return { state, success: false, message: 'Select all four lightsaber components before forging.' };
  }

  const forgeRumor = exp.activeRumors.find((r) => r.category === 'forge' && !r.consumed);
  const rawCost = kyber.cost + hilt.cost + emitter.cost + cell.cost;
  const finalCost = forgeRumor
    ? Math.round(rawCost * (1 - forgeRumor.discountPct / 100))
    : rawCost;

  if (state.credits < finalCost) {
    return {
      state,
      success: false,
      message: `Need ${finalCost.toLocaleString()} cr to forge this lightsaber.`,
    };
  }

  const cleanName = params.customName.trim() || `${kyber.name.split(' ')[0]} ${hilt.name}`;
  const item: ForgedGearItem = {
    id: `saber_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    category: 'lightsaber',
    customName: cleanName,
    kyberId: kyber.id,
    kyberName: kyber.name,
    bladeHex: kyber.hex,
    bladeGlowHex: kyber.glowHex,
    hiltFormId: hilt.id,
    hiltFormName: hilt.name,
    emitterId: emitter.id,
    powerCellId: cell.id,
    accentHex: kyber.hex,
    combatBonus: kyber.combatBonus + hilt.combatBonus + emitter.combatBonus + cell.combatBonus,
    duelBonus: kyber.duelBonus + hilt.duelBonus + emitter.duelBonus + cell.duelBonus,
    intimidationBonus: hilt.intimidation + (kyber.alignmentTag === 'dark' ? 5 : 2),
    equipped: true,
    vaultedAsHeirloom: true,
    forgedEraId: state.eraId,
    forgedYear: state.currentYear,
    forgedByName: state.name,
  };

  const nextArsenal = [
    item,
    ...exp.forgedArsenal.map((it) =>
      it.category === 'lightsaber' ? { ...it, equipped: false } : it
    ),
  ];

  const nextRumors = forgeRumor
    ? exp.activeRumors.map((r) => (r.id === forgeRumor.id ? { ...r, consumed: true } : r))
    : exp.activeRumors;

  const alignShift =
    kyber.alignmentTag === 'dark' ? -6 : kyber.alignmentTag === 'light' ? 4 : 0;

  const nextVaultIds = Array.from(new Set([item.id, ...exp.dynastyVault.vaultedItemIds])).slice(0, 4);

  let next: CharacterState = {
    ...state,
    credits: state.credits - finalCost,
    forceAlignment: clamp(state.forceAlignment + alignShift, -100, 100),
    expansionState: {
      ...exp,
      activeRumors: nextRumors,
      forgedArsenal: nextArsenal,
      dynastyVault: {
        ...exp.dynastyVault,
        vaultedItemIds: nextVaultIds,
      },
    },
  };

  next = pushExpansionChronicle(
    next,
    `Lightsaber Forged: ${cleanName}`,
    `Constructed "${cleanName}" (${kyber.name} · ${hilt.name}) for ${finalCost.toLocaleString()} cr.`,
    'milestone'
  );
  return {
    state: next,
    success: true,
    message: `Forged "${cleanName}" (+${item.duelBonus} Duel · +${item.combatBonus} Combat)${forgeRumor ? ' with Kyber lead discount!' : '.'}`,
  };
}

export function forgeNonForceGear(
  state: CharacterState,
  blueprintId: string,
  customName: string
): ExpansionActionResult {
  const gate = checkGearForgeAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Cannot forge gear right now.' };
  }
  const exp = ensureGalacticExpansionState(state);
  const bp = EXPANSION_CATALOG.forgeCatalog.nonForceBlueprints.find((b) => b.id === blueprintId);
  if (!bp) return { state, success: false, message: 'Gear blueprint not found.' };
  if (state.credits < bp.cost) {
    return { state, success: false, message: `Need ${bp.cost.toLocaleString()} cr to forge ${bp.name}.` };
  }

  const cleanName = customName.trim() || bp.name;
  const item: ForgedGearItem = {
    id: `gear_${bp.category}_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    category: bp.category as ForgedGearItem['category'],
    customName: cleanName,
    accentHex: bp.accentHex,
    combatBonus: bp.combatBonus,
    duelBonus: bp.duelBonus,
    intimidationBonus: bp.intimidation,
    equipped: true,
    vaultedAsHeirloom: true,
    forgedEraId: state.eraId,
    forgedYear: state.currentYear,
    forgedByName: state.name,
  };

  const nextArsenal = [
    item,
    ...exp.forgedArsenal.map((it) =>
      it.category === item.category ? { ...it, equipped: false } : it
    ),
  ];
  const nextVaultIds = Array.from(new Set([item.id, ...exp.dynastyVault.vaultedItemIds])).slice(0, 4);

  let next: CharacterState = {
    ...state,
    credits: state.credits - bp.cost,
    expansionState: {
      ...exp,
      forgedArsenal: nextArsenal,
      dynastyVault: {
        ...exp.dynastyVault,
        vaultedItemIds: nextVaultIds,
      },
    },
  };
  next = pushExpansionChronicle(
    next,
    `Masterwork Gear Forged: ${cleanName}`,
    `Commissioned "${cleanName}" (+${item.combatBonus} Combat) for ${bp.cost.toLocaleString()} cr.`,
    'milestone'
  );
  return { state: next, success: true, message: `Forged and equipped "${cleanName}".` };
}

export function equipForgedGear(state: CharacterState, itemId: string): ExpansionActionResult {
  const exp = ensureGalacticExpansionState(state);
  const target = exp.forgedArsenal.find((i) => i.id === itemId);
  if (!target) return { state, success: false, message: 'Forged item not found.' };
  const nextArsenal = exp.forgedArsenal.map((i) => {
    if (i.id === itemId) return { ...i, equipped: true };
    if (i.category === target.category) return { ...i, equipped: false };
    return i;
  });
  return {
    state: {
      ...state,
      expansionState: { ...exp, forgedArsenal: nextArsenal },
    },
    success: true,
    message: `Equipped ${target.customName}.`,
  };
}

export function toggleVaultHeirloom(state: CharacterState, itemId: string): ExpansionActionResult {
  const exp = ensureGalacticExpansionState(state);
  const target = exp.forgedArsenal.find((i) => i.id === itemId);
  if (!target) return { state, success: false, message: 'Item not found.' };
  const willVault = !target.vaultedAsHeirloom;
  const nextArsenal = exp.forgedArsenal.map((i) =>
    i.id === itemId ? { ...i, vaultedAsHeirloom: willVault } : i
  );
  const nextVaultIds = willVault
    ? Array.from(new Set([...exp.dynastyVault.vaultedItemIds, itemId]))
    : exp.dynastyVault.vaultedItemIds.filter((id) => id !== itemId);

  return {
    state: {
      ...state,
      expansionState: {
        ...exp,
        forgedArsenal: nextArsenal,
        dynastyVault: { ...exp.dynastyVault, vaultedItemIds: nextVaultIds },
      },
    },
    success: true,
    message: willVault
      ? `${target.customName} locked into the Dynasty Inheritance Vault.`
      : `${target.customName} removed from the Dynasty Vault.`,
  };
}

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

// ============================================================================
// PILLAR 3: HYPERLANE CONVOYS, FRONT-LINE BLOCKADE RUNS & PROXY ESPIONAGE
// ============================================================================

export function createHyperlaneConvoySession(
  _state: CharacterState,
  catalog: GameCatalog,
  hyperlaneId: string,
  cargoUnits: number,
  escortLevel: 'none' | 'gunship' | 'corvette'
): HyperlaneConvoySession | null {
  const lane =
    GALACTIC_CARTOGRAPHY.namedHyperlanes.find((l) => l.id === hyperlaneId) ??
    GALACTIC_CARTOGRAPHY.namedHyperlanes[0];
  if (!lane) return null;

  const unitCost = 180;
  const clampedUnits = clamp(cargoUnits, 2, 20);
  const cargoInvestment = clampedUnits * unitCost;
  const escortCost = escortLevel === 'corvette' ? 1200 : escortLevel === 'gunship' ? 500 : 0;

  const routePlanetNames = lane.planets.map(
    (pid) => catalog.planets.find((p) => p.id === pid)?.name ?? pid
  );

  return {
    id: `convoy_${Date.now()}`,
    hyperlaneId: lane.id,
    hyperlaneName: lane.name,
    hyperlaneColor: lane.color,
    routePlanetIds: lane.planets,
    routePlanetNames,
    currentStopIndex: 0,
    cargoUnits: clampedUnits,
    cargoInvestment,
    escortLevel,
    escortCost,
    hullIntegrity: 100,
    accumulatedRevenue: 0,
    activeEncounter: {
      kind: 'clear',
      title: `Departing ${routePlanetNames[0]}`,
      description: `Loaded ${clampedUnits} cargo crates along the ${lane.name}. Jump to the next hyperlane buoy to trade.`,
    },
    log: [
      `Manifest sealed: ${clampedUnits} units (${cargoInvestment.toLocaleString()} cr) + ${escortLevel} escort.`,
    ],
    completed: false,
    netProfit: 0,
    survivedAmbush: false,
  };
}

export function advanceConvoyHop(
  session: HyperlaneConvoySession,
  state: CharacterState,
  choice: 'standard' | 'bribe' | 'fight' | 'evade'
): HyperlaneConvoySession {
  if (session.completed) return session;

  const crew = getCrewPassiveBonuses(state);
  const gear = getForgedGearBonuses(state);
  const exp = ensureGalacticExpansionState(state);
  const convoyRumor = exp.activeRumors.find((r) => r.category === 'convoy' && !r.consumed);

  let hull = session.hullIntegrity;
  let revenue = session.accumulatedRevenue;
  let survivedAmbush = session.survivedAmbush;
  const nextLog = [...session.log];

  const escortBonus =
    session.escortLevel === 'corvette' ? 28 : session.escortLevel === 'gunship' ? 15 : 0;
  const safetyScore = crew.convoySafetyPct + escortBonus + gear.combatBonus * 0.6;

  const enc = session.activeEncounter;
  if (enc?.kind === 'customs_checkpoint') {
    if (choice === 'bribe') {
      revenue -= 280;
      nextLog.unshift('Slipped 280 cr to customs inspectors and cleared the blockade smoothly.');
    } else if (choice === 'evade') {
      const ok = safetyScore + Math.random() * 55 >= 48;
      if (ok) {
        revenue += 320;
        nextLog.unshift('Micro-jumped past the customs picket without paying tariffs (+320 cr saved).');
      } else {
        hull = Math.max(20, hull - 22);
        revenue -= 420;
        nextLog.unshift('Customs cruiser clipped your shields and seized a partial tariff (-22 Hull, -420 cr).');
      }
    } else {
      revenue -= 180;
      nextLog.unshift('Submitted standard shipping duties (-180 cr) and resumed the lane.');
    }
  } else if (enc?.kind === 'pirate_ambush') {
    const combatScore = safetyScore + state.stats.combat * 0.45;
    if (choice === 'fight') {
      const win = combatScore + Math.random() * 45 >= 54;
      if (win) {
        survivedAmbush = true;
        revenue += 650;
        nextLog.unshift('Repelled the hyperlane raiders and salvaged pirate bounty (+650 cr)!');
      } else {
        hull = Math.max(15, hull - 28);
        nextLog.unshift('Raiders hammered your cargo bay before you jumped clear (-28 Hull).');
      }
    } else if (choice === 'bribe') {
      revenue -= 400;
      nextLog.unshift('Jettisoned a decoy crate to buy off the raiders (-400 cr).');
    } else {
      const escaped = safetyScore + Math.random() * 50 >= 44;
      if (escaped) {
        survivedAmbush = true;
        nextLog.unshift('Outran the pirate interdictor on emergency thrusters!');
      } else {
        hull = Math.max(20, hull - 20);
        revenue -= 250;
        nextLog.unshift('Took glancing ion fire escaping the ambush (-20 Hull, -250 cr).');
      }
    }
  } else if (enc?.kind === 'booming_port') {
    const windfall = Math.round(session.cargoUnits * 95);
    revenue += windfall;
    nextLog.unshift(`Sold priority cargo into a booming local shortage (+${windfall.toLocaleString()} cr)!`);
  }

  const nextStopIndex = session.currentStopIndex + 1;
  const baseHopSale = Math.round(
    (session.cargoInvestment / Math.max(1, session.routePlanetIds.length - 1)) * 1.48
  );
  revenue += baseHopSale;

  if (nextStopIndex >= session.routePlanetIds.length - 1) {
    const rumorBonus = convoyRumor ? Math.round(revenue * (convoyRumor.discountPct / 100)) : 0;
    const totalRevenue = Math.max(0, revenue + rumorBonus);
    const hullRepairCost = Math.round((100 - hull) * 12);
    const netProfit = totalRevenue - session.cargoInvestment - session.escortCost - hullRepairCost;
    const endName = session.routePlanetNames[session.routePlanetNames.length - 1];
    nextLog.unshift(
      `Docked at terminus ${endName}. Final settlement: ${netProfit >= 0 ? '+' : ''}${netProfit.toLocaleString()} cr net${
        rumorBonus > 0 ? ` (includes +${rumorBonus.toLocaleString()} cr Rumor Lead surge)` : ''
      }.`
    );

    return {
      ...session,
      currentStopIndex: nextStopIndex,
      hullIntegrity: hull,
      accumulatedRevenue: totalRevenue,
      activeEncounter: null,
      log: nextLog,
      completed: true,
      netProfit,
      survivedAmbush,
    };
  }

  const stopName = session.routePlanetNames[nextStopIndex];
  const roll = Math.random();
  let nextEnc: HyperlaneConvoySession['activeEncounter'];
  if (roll < 0.34) {
    nextEnc = {
      kind: 'pirate_ambush',
      title: `Pirate Interdiction near ${stopName}`,
      description: `Raider corvettes dragged your convoy out of hyperspace! Fight back, evade, or pay tribute.`,
    };
  } else if (roll < 0.66) {
    nextEnc = {
      kind: 'customs_checkpoint',
      title: `Sector Customs Blockade at ${stopName}`,
      description: `Patrol frigates are inspecting freight manifests along the ${session.hyperlaneName}.`,
    };
  } else {
    nextEnc = {
      kind: 'booming_port',
      title: `Booming Trade Hub at ${stopName}`,
      description: `Local planetary demand is surging—unload specialty containers for premium margins!`,
    };
  }

  nextLog.unshift(`Arrived at waypoint ${stopName} (+${baseHopSale.toLocaleString()} cr cargo turnover).`);

  return {
    ...session,
    currentStopIndex: nextStopIndex,
    hullIntegrity: hull,
    accumulatedRevenue: revenue,
    activeEncounter: nextEnc,
    log: nextLog,
    survivedAmbush,
  };
}

export function commitConvoyOutcome(
  state: CharacterState,
  session: HyperlaneConvoySession
): ExpansionActionResult {
  const gate = checkHyperlaneConvoyAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Cannot run hyperlane convoys right now.' };
  }
  const exp = ensureGalacticExpansionState(state);
  const visitedSet = new Set([...exp.visitedPlanetIds, ...session.routePlanetIds]);
  const nextRumors = exp.activeRumors.map((r) =>
    r.category === 'convoy' && !r.consumed ? { ...r, consumed: true } : r
  );

  const record: ConvoyRunRecord = {
    id: session.id,
    hyperlaneId: session.hyperlaneId,
    hyperlaneName: session.hyperlaneName,
    stopsVisited: session.routePlanetNames,
    profitCredits: session.netProfit,
    survivedAmbush: session.survivedAmbush,
    year: state.currentYear,
  };

  const nextCredits = Math.max(0, state.credits + session.netProfit);
  const convoyStatPatch = applyAttributeModPatch(state, { intellect: 1 });
  let next: CharacterState = {
    ...state,
    ...convoyStatPatch,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    expansionState: {
      ...exp,
      activeRumors: nextRumors,
      visitedPlanetIds: Array.from(visitedSet),
      travelHistory: [
        ...(exp.travelHistory ?? []),
        ...session.routePlanetIds
          .filter((pid) => pid !== exp.travelHistory?.[exp.travelHistory.length - 1]?.planetId)
          .map((pid, idx, arr): TravelLogRecord => ({
            planetId: pid,
            fromPlanetId:
              idx === 0
                ? exp.travelHistory?.[exp.travelHistory.length - 1]?.planetId ?? state.currentPlanetId
                : arr[idx - 1],
            year: state.currentYear,
            age: state.age,
            eraId: state.eraId,
            mode: 'convoy',
            controllerId: state.factionId,
          })),
      ].slice(-160),
      convoyHistory: [record, ...exp.convoyHistory].slice(0, 20),
    },
  };

  next = pushExpansionChronicle(
    next,
    `Hyperlane Convoy: ${session.hyperlaneName}`,
    `Completed ${session.hyperlaneName} convoy (${session.routePlanetNames[0]} → ${
      session.routePlanetNames[session.routePlanetNames.length - 1]
    }) for ${session.netProfit >= 0 ? '+' : ''}${session.netProfit.toLocaleString()} cr net.`,
    'career'
  );

  return {
    state: next,
    success: session.netProfit >= 0,
    message: `Convoy complete on ${session.hyperlaneName}: ${session.netProfit >= 0 ? '+' : ''}${session.netProfit.toLocaleString()} cr.`,
  };
}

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

// ============================================================================
// PILLAR 4: DYNASTY INHERITANCE VAULT & HOLO-BIOGRAPHY CHRONICLE EXPORT
// ============================================================================

export function getDynastyInheritancePreview(
  state: CharacterState,
  catalog: GameCatalog
): DynastyInheritancePreview {
  const exp = ensureGalacticExpansionState(state);
  const lawVaultBonus =
    state.dynasticSuccessionLaw === 'syndicate_bloodline_pact'
      ? 35
      : state.dynasticSuccessionLaw === 'force_crucible_trial'
        ? 25
        : state.dynasticSuccessionLaw === 'hereditary_primogeniture'
          ? 20
          : state.dynasticSuccessionLaw === 'meritocratic_council'
            ? 15
            : 0;
  const inheritedCreditPct = Math.min(95, 60 + lawVaultBonus);
  const inheritedRepPct = 50;
  const rawInheritedCredits = Math.round(Math.max(0, state.credits) * (inheritedCreditPct / 100));
  const inheritedCredits =
    state.credits >= 500 ? Math.max(500, rawInheritedCredits) : rawInheritedCredits;

  const inheritedItems = exp.forgedArsenal.filter((item) => item.vaultedAsHeirloom);
  const flagshipId =
    exp.dynastyVault.vaultedFlagshipId ?? state.ownedStarshipIds?.[0] ?? null;
  const flagshipDef = flagshipId
    ? catalog.starships.find((s) => s.id === flagshipId)
    : null;
  const carriedFactionCount = Object.values(state.factionRep ?? {}).filter(
    (v) => v !== 0
  ).length;

  return {
    dynastyName: exp.dynastyVault.dynastyName,
    nextGeneration: (state.generation ?? exp.dynastyVault.generationNumber) + 1,
    inheritedCredits,
    inheritedCreditPct,
    inheritedRepPct,
    carriedFactionCount,
    inheritedItems,
    inheritedFlagshipId: flagshipId,
    inheritedFlagshipName: flagshipDef?.name ?? null,
  };
}

export function createHeirFromDynastyVault(
  parentState: CharacterState,
  catalog: GameCatalog,
  heirFirstName: string,
  targetEraId?: string
): CharacterState {
  const heirGate = checkDynastyHeirAccess(parentState);
  if (!heirGate.allowed) {
    throw new Error(heirGate.reason ?? 'Character is not yet eligible to pass the torch to an heir.');
  }
  const parentExp = ensureGalacticExpansionState(parentState, catalog);
  const preview = getDynastyInheritancePreview(parentState, catalog);
  const currentEraIdx = catalog.eras.findIndex((e) => e.id === parentState.eraId);
  const nextEra =
    (targetEraId ? catalog.eras.find((e) => e.id === targetEraId) : null) ??
    catalog.eras[currentEraIdx] ??
    catalog.eras[0];

  const cleanFirst = heirFirstName.trim() || 'Kaelen';
  const fullName = cleanFirst.includes(' ')
    ? cleanFirst
    : `${cleanFirst} ${preview.dynastyName}`;

  const inheritedRep: Record<string, number> = {};
  for (const [fid, val] of Object.entries(parentState.factionRep ?? {})) {
    inheritedRep[fid] = Math.round(val * 0.5);
  }

  const inheritedArsenal: ForgedGearItem[] = preview.inheritedItems.map((it) => ({
    ...it,
    equipped: true,
    vaultedAsHeirloom: true,
  }));

  const currentEra = catalog.eras.find((e) => e.id === parentState.eraId);
  const flippedCount = Object.keys(
    parentState.galacticState?.planetControlOverrides ?? {}
  ).length;
  const parentTitle = resolveCurrentJobTitle(parentState, catalog);

  const ancestorEntry: DynastyAncestorSummary = {
    generation: parentState.generation ?? parentExp.dynastyVault.generationNumber,
    name: parentState.name,
    eraName: currentEra?.name ?? parentState.eraId,
    yearsLived: `${parentState.age} yrs`,
    careerTitle: parentTitle,
    notableHeirloom: inheritedArsenal[0]?.customName ?? null,
    battlesWon: parentState.militaryCombat?.battlesWon ?? 0,
    duelsWon: parentExp.duelStats.duelsWon,
    bountiesCompleted: parentExp.bountyStats.huntsCompleted,
    worldsFlipped: flippedCount,
  };

  const inheritedShips = preview.inheritedFlagshipId ? [preview.inheritedFlagshipId] : [];
  const sameEra = nextEra.id === parentState.eraId;
  const startYear = sameEra ? parentState.currentYear + 1 : nextEra.startYear;

  const parentFactionStillActive = nextEra.activeFactions.includes(parentState.factionId);
  const mappedEraFaction = currentEra?.factionTransitions?.[parentState.factionId];
  const heirFactionId = parentFactionStillActive
    ? parentState.factionId
    : mappedEraFaction && nextEra.activeFactions.includes(mappedEraFaction)
      ? mappedEraFaction
      : nextEra.defaultFactionId;

  const willPlan = parentState.everydayExpanded?.estateWillPlan;
  const eldestBonus =
    willPlan === 'eldest_heir_vault' ? Math.round(preview.inheritedCredits * 0.15) : 0;
  const finalCredits = preview.inheritedCredits + eldestBonus;
  const inheritedInst = (() => {
    const base = inheritLegacyInstitutionForHeir(parentState);
    if (!base) return undefined;
    return willPlan === 'institution_endowment'
      ? { ...base, treasury: base.treasury + 10000 }
      : base;
  })();

  const heirState: CharacterState = {
    ...parentState,
    winds: inheritedWinds(parentState),
    lastBudget: undefined,
    fieldHistory: undefined,
    npcMemoryLedger: [],
    apprenticeship: undefined,
    designatedHeirId: undefined,
    mail: inheritMail(parentState),
    serviceRecord: undefined,
    afterlight: undefined,
    id: `char_gen${preview.nextGeneration}_${Date.now()}`,
    name: fullName,
    dynastyName: preview.dynastyName,
    generation: preview.nextGeneration,
    parentEntryId: parentState.id,
    eraId: nextEra.id,
    currentYear: startYear,
    age: 18,
    alive: true,
    causeOfDeath: null,
    factionId: heirFactionId,
    activeTempEvent: null,
    pendingPromotionOffer: null,
    credits: finalCredits,
    peakCredits: finalCredits,
    stats: {
      health: 95,
      morale: 84,
      intellect: clamp(
        Math.round(45 + parentState.stats.intellect * 0.25) +
          (willPlan === 'charitable_relief' ? 5 : 0),
        40,
        willPlan === 'charitable_relief' ? 85 : 80
      ),
      combat: clamp(Math.round(42 + parentState.stats.combat * 0.25), 38, 80),
      charisma: clamp(
        Math.round(45 + parentState.stats.charisma * 0.25) +
          (willPlan === 'charitable_relief' ? 5 : 0),
        40,
        willPlan === 'charitable_relief' ? 85 : 80
      ),
    },
    statProgress: {},
    forceLevel: parentState.forceSensitive
      ? clamp(Math.round(25 + parentState.forceLevel * 0.35), 20, 75)
      : parentState.forceLevel,
    forceAlignment: clamp(
      Math.round(parentState.forceAlignment * 0.35) +
        (willPlan === 'charitable_relief' ? 6 : 0),
      -100,
      100
    ),
    learnedForcePowerIds: [],
    currentJobId: null,
    yearsInCurrentJob: 0,
    highestRankTier: Math.max(
      1,
      parentState.heirAppointedTier ?? 1,
      (parentState.highestRankTier ?? 1) >= 20
        ? 10
        : (parentState.highestRankTier ?? 1) >= 18
          ? 8
          : 1
    ),
    retirement: null,
    careerHistory: [],
    activeEducation: null,
    completedEducationIds: [],
    youthTrackId: null,
    factionRep: inheritedRep,
    ownedAssetIds: [],
    ownedStarshipIds: inheritedShips,
    ownedEndgameProjectIds: [],
    unlockedRibbonIds: [],
    stronghold: null,
    ownedPets: [],
    customDroids: [],
    tamedCreatures: [],
    ownedVenues: [],
    portfolio: undefined,
    rivals: [],
    shipCrew: [],
    activeStoryArcs: [],
    completedStoryArcIds: [],
    dailyLife: undefined,
    frontier: undefined,
    bountyGuild: undefined,
    fleetCommand: undefined,
    espionage: undefined,
    archaeology: undefined,
    racingState: undefined,
    celebrity: undefined,
    senateChamberState: undefined,
    forcePathState: undefined,
    commandState: undefined,
    mentorship: undefined,
    tradeManifest: undefined,
    loadout: undefined,
    spouseCareer: null,
    activeSieges: [],
    mythicActionsUsedThisYear: [],
    sovereigntyActionsUsedThisYear: [],
    sovereigntyActionCooldowns: {},
    heirAppointedTier: undefined,
    crimeNotoriety: 0,
    criminalRecord: 0,
    politicalCorruption: 0,
    politicalPromotionBoost: 0,
    prisonGang: null,
    memoirsPublished: false,
    galactic_heat: Math.round((parentState.galactic_heat ?? 0) * 0.25),
    activeInjury: null,
    prison: null,
    pendingEventId: null,
    pendingTransitionId: null,
    pendingCareerMilestoneId: null,
    triggeredUniqueEvents: [],
    triggeredMilestones: sameEra ? [...parentState.triggeredMilestones] : [],
    triggeredTransitions: sameEra ? [...parentState.triggeredTransitions] : [],
    actionsRemaining: 3,
    maxActionsPerYear: 3,
    annualApLedger: {
      freeCheckInUsed: false,
      freeMealUsed: false,
      freeTravelUsed: false,
      overtimeUsed: 0,
      overtimeActiveAction: false,
      bonusApGranted: 0,
      actionUsage: {},
    },
    activities_this_year: {},
    relationships: [],
    militaryCombat: undefined,
    divergenceEngine: inheritDivergenceEngineForHeir(parentState),
    localLoreMaster: parentState.localLoreMaster,
    legacyInstitution: inheritedInst,
    ancestralEchoes: inheritAncestralEchoesForHeir(parentState, catalog),
    shipInterior: parentState.shipInterior
      ? { ...parentState.shipInterior, lastRoomActionYear: {} }
      : undefined,
    everydayExpanded: parentState.everydayExpanded
      ? {
          ...parentState.everydayExpanded,
          legalCasePending: null,
          lastSportOrArtYear: null,
        }
      : undefined,
    parentSummary: {
      name: parentState.name,
      eraId: parentState.eraId,
      diedYear: parentState.alive ? null : parentState.currentYear,
      highestTitle: parentTitle,
      inheritedCredits: finalCredits,
      inheritedStarshipsCount: inheritedShips.length,
    },
    expansionState: {
      crew: [],
      strongholdSafeHouseActive: false,
      sabaccHandsWon: 0,
      sabaccHandsPlayed: 0,
      sabaccNetCredits: 0,
      activeRumors: [],
      forgedArsenal: inheritedArsenal,
      duelStats: {
        duelsFought: 0,
        duelsWon: 0,
        duelsLost: 0,
        masteredFormIds: [],
        criticalClashes: 0,
      },
      bountyStats: {
        huntsCompleted: 0,
        capturedAliveCount: 0,
        eliminatedCount: 0,
        rivalHuntersDefeated: 0,
        totalBountyCredits: 0,
      },
      convoyHistory: [],
      proxyEspionage: {
        covertIntel: 25,
        plantedMoles: [],
        coupsExecuted: 0,
        bribedEnclaves: [],
      },
      dynastyVault: {
        dynastyName: preview.dynastyName,
        generationNumber: preview.nextGeneration,
        vaultedItemIds: inheritedArsenal.map((i) => i.id),
        vaultedFlagshipId: preview.inheritedFlagshipId,
        ancestors: [ancestorEntry, ...parentExp.dynastyVault.ancestors],
      },
      visitedPlanetIds: [parentState.currentPlanetId || 'coruscant'],
      travelHistory: [
        {
          planetId: parentState.currentPlanetId || 'coruscant',
          fromPlanetId: null,
          year: startYear,
          age: 18,
          eraId: parentState.eraId,
          mode: 'birth',
          controllerId: heirFactionId,
        },
      ],
      factionsServed: heirFactionId ? [heirFactionId] : [],
      factionsBetrayed: [],
    },
    chronicle: [
      {
        id: makeUniqueChronicleId('heir_birth', startYear, [], 18),
        year: startYear,
        age: 18,
        type: 'milestone',
        title: `Generation ${preview.nextGeneration} of House ${preview.dynastyName}`,
        body: `${fullName} inherited ${finalCredits.toLocaleString()} cr${
          inheritedArsenal.length > 0
            ? `, ${inheritedArsenal.map((i) => i.customName).join(', ')}`
            : ''
        }${preview.inheritedFlagshipName ? `, flagship ${preview.inheritedFlagshipName}` : ''}, and half of the family's galactic standing from ${parentState.name}.`,
      },
    ],
  };

  return inheritWorld(parentState, inheritSagaExpansionForHeir(parentState, heirState, catalog));
}

export function buildHoloBiographyReport(
  state: CharacterState,
  catalog: GameCatalog
): HoloBiographyReport {
  const exp = ensureGalacticExpansionState(state, catalog);
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const overrides = state.galacticState?.planetControlOverrides ?? {};

  const visitedPlanets = exp.visitedPlanetIds
    .map((pid) => {
      const p = catalog.planets.find((pl) => pl.id === pid);
      return p
        ? { id: p.id, name: p.name, gridCoord: p.gridCoord ?? 'L-9' }
        : { id: pid, name: pid, gridCoord: '—' };
    })
    .slice(0, 24);

  const flippedWorldSummaries = Object.entries(overrides).map(([pid, fid]) => {
    const p = catalog.planets.find((pl) => pl.id === pid);
    const f = catalog.factions.find((fa) => fa.id === fid);
    const fallbackPlanet = pid.replace(/_/g, ' ');
    return {
      planetName: p?.name ?? fallbackPlanet.charAt(0).toUpperCase() + fallbackPlanet.slice(1),
      gridCoord: p?.gridCoord ?? '—',
      newController: f?.shortName ?? fid,
    };
  });

  const totalPlanets = Math.max(1, catalog.planets.length);
  const canonDivergenceCount = flippedWorldSummaries.length;
  const canonDivergencePct = Math.min(100, Math.round((canonDivergenceCount / totalPlanets) * 100));

  const servedNames = exp.factionsServed.map(
    (fid) => catalog.factions.find((f) => f.id === fid)?.name ?? fid
  );
  const betrayedNames = exp.factionsBetrayed.map(
    (fid) => catalog.factions.find((f) => f.id === fid)?.name ?? fid
  );

  const mc = state.militaryCombat;
  const militaryBattles = mc ? mc.battlesWon + mc.battlesLost + mc.battlesRetreated : 0;

  return {
    characterName: state.name,
    dynastyName: exp.dynastyVault.dynastyName,
    generation: state.generation ?? exp.dynastyVault.generationNumber,
    speciesName: state.speciesName || state.speciesId,
    eraName: era?.name ?? state.eraId,
    age: state.age,
    alive: state.alive,
    currentYear: state.currentYear,
    credits: state.credits,
    currentCareerTitle: resolveCurrentJobTitle(state, catalog),
    visitedPlanets,
    factionsServed: servedNames,
    factionsBetrayed: betrayedNames,
    forgedHeirlooms: exp.forgedArsenal,
    militaryWins: mc?.battlesWon ?? 0,
    militaryBattles,
    duelsWon: exp.duelStats.duelsWon,
    duelsFought: exp.duelStats.duelsFought,
    bountiesCompleted: exp.bountyStats.huntsCompleted,
    bountiesAlive: exp.bountyStats.capturedAliveCount,
    sabaccWins: exp.sabaccHandsWon,
    convoysCompleted: exp.convoyHistory.length,
    coupsExecuted: exp.proxyEspionage.coupsExecuted,
    canonDivergenceCount,
    canonDivergencePct,
    flippedWorldSummaries,
    ancestors: exp.dynastyVault.ancestors,
  };
}

export function exportHoloBiographyMarkdown(report: HoloBiographyReport): string {
  const lines: string[] = [
    `# Holo-Biography: ${report.characterName}`,
    `**House ${report.dynastyName} (Generation ${report.generation})** · ${report.speciesName} · ${report.eraName}`,
    `Age: ${report.age} (${report.alive ? 'Active' : 'Deceased'}) · Liquid Wealth: ${report.credits.toLocaleString()} cr · Title: ${report.currentCareerTitle}`,
    '',
    '## Lifetime Service & Combat Record',
    `- Military Battles Won: ${report.militaryWins} / ${report.militaryBattles}`,
    `- Lightsaber & Force Duels Won: ${report.duelsWon} / ${report.duelsFought}`,
    `- Bounty Contracts Completed: ${report.bountiesCompleted} (${report.bountiesAlive} Carbonite Alive)`,
    `- Hyperlane Convoys Completed: ${report.convoysCompleted}`,
    `- Cantina Sabacc Hands Won: ${report.sabaccWins}`,
    `- Proxy Espionage Coups Executed: ${report.coupsExecuted}`,
    '',
    '## Worlds Visited',
    report.visitedPlanets.map((p) => `${p.name} [${p.gridCoord}]`).join(', ') || 'Coruscant [L-9]',
    '',
    '## Forged Arsenal & Heirlooms',
    report.forgedHeirlooms.length > 0
      ? report.forgedHeirlooms
          .map(
            (i) =>
              `- **${i.customName}** (${i.category.replace('_', ' ')}) — +${i.combatBonus} Combat / +${i.duelBonus} Duel${
                i.vaultedAsHeirloom ? ' [Dynasty Heirloom]' : ''
              }`
          )
          .join('\n')
      : '- None forged yet.',
    '',
    `## Galactic Canon Divergence (${report.canonDivergenceCount} Worlds Reshaped · ${report.canonDivergencePct}%)`,
    report.flippedWorldSummaries.length > 0
      ? report.flippedWorldSummaries
          .map((w) => `- ${w.planetName} [${w.gridCoord}] → Now controlled by ${w.newController}`)
          .join('\n')
      : '- Galactic borders remain aligned with baseline era canon.',
  ];

  if (report.ancestors.length > 0) {
    lines.push('', '## Dynasty Bloodline');
    for (const anc of report.ancestors) {
      lines.push(
        `- Gen ${anc.generation}: **${anc.name}** (${anc.eraName}, ${anc.careerTitle}) — ${anc.battlesWon} Battles, ${anc.duelsWon} Duels, ${anc.bountiesCompleted} Bounties`
      );
    }
  }

  return lines.join('\n');
}

export function exportLifeStoryText(
  state: CharacterState,
  catalog: GameCatalog,
  reportArg?: HoloBiographyReport
): string {
  const report = reportArg ?? buildHoloBiographyReport(state, catalog);
  return composeLifeStory(state, catalog, report).text;
}


