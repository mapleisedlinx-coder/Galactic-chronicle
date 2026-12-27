import { clampRange as clamp } from '../limits';
import { ensureGalacticExpansionState } from '../travelLog';
import { checkCantinaRumorAccess, checkSabaccAccess } from '../ageAndRoleGates';
import type { ActiveRumorLead, CharacterState, SabaccCard, SabaccTableSession } from '../types';
import { EXPANSION_CATALOG, pushExpansionChronicle } from './state';
import type { ExpansionActionResult } from './state';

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

/** Full-screen Kessel/Fathier uses a separate minigame engine. The character
 * settlement still has to pass the same 18+ gate as the legacy table. */
export function commitLiveCantinaResult(
  state: CharacterState,
  result: { payoutDelta: number; won: boolean; caught: boolean; title: string; summary: string }
): ExpansionActionResult {
  const gate = checkSabaccAccess(state);
  if (!gate.allowed) return {state,success:false,message:gate.reason ?? 'Wager unavailable.'};
  if (!Number.isFinite(result.payoutDelta)) return {state,success:false,message:'Invalid wager result.'};
  const exp = ensureGalacticExpansionState(state);
  const credits = Math.max(0,state.credits+result.payoutDelta);
  const next = pushExpansionChronicle({
    ...state,
    credits,
    peakCredits:Math.max(state.peakCredits,credits),
    galactic_heat:clamp((state.galactic_heat??0)+(result.caught?12:0),0,100),
    stats:{...state.stats,morale:clamp(state.stats.morale+(result.won?5:result.caught?-10:-2),0,100)},
    expansionState:{...exp,sabaccHandsPlayed:exp.sabaccHandsPlayed+1,
      sabaccHandsWon:exp.sabaccHandsWon+Number(result.won),sabaccNetCredits:exp.sabaccNetCredits+result.payoutDelta},
  },result.title,result.summary,result.caught?'warning':'life');
  return {state:next,success:true,message:result.summary};
}

export function purchaseFathierTip(state: CharacterState): ExpansionActionResult {
  const gate=checkSabaccAccess(state);
  if (!gate.allowed) return {state,success:false,message:gate.reason??'Wager unavailable.'};
  if(state.credits<350) return {state,success:false,message:'Need 350 cr for the fixed-race tip.'};
  return {state:{...state,credits:state.credits-350},success:true,message:'Purchased Syndicate Fixed-Race Datapad Tip (-350 cr).'};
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
