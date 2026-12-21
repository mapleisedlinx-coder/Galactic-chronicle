import { clampRange as clamp } from '../limits';
import { ensureGalacticExpansionState } from '../travelLog';
import { GALACTIC_CARTOGRAPHY } from '../galaxyTerritories';
import { applyAttributeModPatch } from '../statGrowth';
import { checkHyperlaneConvoyAccess } from '../ageAndRoleGates';
import type {
  CharacterState,
  ConvoyRunRecord,
  GameCatalog,
  HyperlaneConvoySession,
  TravelLogRecord,
} from '../types';
import { pushExpansionChronicle } from './state';
import type { ExpansionActionResult } from './state';
import { getCrewPassiveBonuses } from './companions';
import { getForgedGearBonuses } from './forge';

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
