import { makeChronicle, prependChronicle } from '../chronicle/entries';
import type { RngFn } from '../enginePrimitives';
import { clampInteger as clamp } from '../limits';
import { spendActionPoint } from '../actionPoints';
import { checkFleetCommandAccess } from '../ageAndRoleGates';
import { getActiveFleetFormationBonuses } from '../frontier/state';
import { applyScaledStatMods } from '../statGrowth';
import type {
  CharacterState,
  FleetActiveBattleState,
  FleetBattleManeuverId,
  FleetBattleTheaterId,
  FleetEscortShip,
  FleetPrizeOffer,
  GameCatalog,
} from '../types';
import { FLEET_DATA, getFleetHullCatalogForEra, getFleetHullById } from './catalog';
import type { FleetActionResult } from './catalog';
import { computeFleetAggregateModifiers } from './modifiers';
import { grantFleetOfficersXp } from './officers';

// ============================================================================
// INTERACTIVE 3-PHASE TACTICAL NAVAL BATTLES & PLANETARY SIEGES
// ============================================================================

export interface TacticalPhaseOptionDef {
  id: FleetBattleManeuverId;
  label: string;
  tag: string;
  detail: string;
}

export function getTacticalPhaseOptions(
  phase: 1 | 2 | 3,
  activeFormationName?: string
): TacticalPhaseOptionDef[] {
  if (phase === 1) {
    return [
      {
        id: 'hyper_ambush',
        label: 'Micro-Jump Ambush',
        tag: 'High Edge · High Risk',
        detail: 'Drop out of hyperspace inside enemy firing arcs to seize early initiative.',
      },
      {
        id: 'long_range_salvo',
        label: 'Long-Range Turbolaser Screen',
        tag: 'Balanced · Low Hull Wear',
        detail: 'Open at maximum range to wear down enemy deflectors before closing.',
      },
      {
        id: 'fighter_screen',
        label: 'Forward Squadron Screen',
        tag: 'Wingmen & Ace Bonus',
        detail: 'Launch fighters ahead of the line to strip enemy point-defense and shields.',
      },
    ];
  }
  if (phase === 2) {
    return [
      {
        id: 'formation_doctrine',
        label: `Execute ${activeFormationName ?? 'Formation'} Doctrine`,
        tag: 'Formation Synergy',
        detail: 'Commit your active fleet doctrine for decisive tactical coordination.',
      },
      {
        id: 'focus_flagship',
        label: 'Concentrate Fire on Flagship',
        tag: 'Heavy Enemy Damage',
        detail: 'Direct all batteries onto the hostile command vessel to shatter morale.',
      },
      {
        id: 'ion_boarding_run',
        label: 'Ion Disable & Boarding Pods',
        tag: 'Capture Prize Path',
        detail: 'Target reactors with ion fire and launch breach pods to claim an enemy ship intact.',
      },
    ];
  }
  return [
    {
      id: 'full_broadside',
      label: 'Full Broadside Decisive Push',
      tag: 'Maximum Victory Odds',
      detail: 'Close to point-blank range and crush the remaining hostile battle line.',
    },
    {
      id: 'prize_capture_push',
      label: 'Lock Tractors & Claim Prize',
      tag: 'Bonus Capture Chance',
      detail: 'Overwhelm the disabled enemy bridge to seize a ship for your Task Force.',
    },
    {
      id: 'tactical_withdrawal',
      label: 'Disciplined Hyperspace Withdrawal',
      tag: 'Preserve Hulls & Salvage',
      detail: 'Break contact cleanly, saving fleet integrity and keeping partial salvage.',
    },
  ];
}

export function startTacticalNavalBattle(
  state: CharacterState,
  theaterId: FleetBattleTheaterId,
  catalog?: GameCatalog,
  rng: RngFn = Math.random
): FleetActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot command battles while incarcerated.' };
  const gate = checkFleetCommandAccess(state.age);
  if (!gate.allowed) return { state, success: false, message: gate.reason ?? 'Requires Age 18+.' };
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'Commission a flagship first.' };
  if (state.chronicleSystems?.fleetLogistics?.mothballed) {
    return {
      state,
      success: false,
      message: 'Your fleet is mothballed in Orbital Drydock. Mobilize it before launching a naval battle.',
    };
  }
  if (fc.activeBattle && fc.activeBattle.phase < 4) {
    return { state, success: false, message: 'Resolve your ongoing tactical battle before launching another.' };
  }
  const apPrecheck = spendActionPoint(state, `fleet:battle:${theaterId}`);
  if (!apPrecheck.allowed) {
    return { state, success: false, message: apPrecheck.message };
  }
  if (fc.lastMajorBattleYear === state.currentYear) {
    return { state, success: false, message: 'Your armada has already fought a major naval battle this year.' };
  }
  if (fc.readiness < 40) {
    return { state, success: false, message: 'Fleet readiness must be at least 40% to launch a major battle. Visit Drydock.' };
  }

  const theater = FLEET_DATA.tacticalTheaters.find((t) => t.id === theaterId);
  if (!theater) return { state, success: false, message: 'Unknown naval theater.' };

  const eraHulls = getFleetHullCatalogForEra(state.eraId).filter((h) => h.capturable);
  const preferredHulls =
    theaterId === 'contested_sector_siege' || theaterId === 'orbital_shipyard_raid'
      ? eraHulls.filter((h) => h.category === 'capital_flagship')
      : eraHulls;
  const pool = preferredHulls.length > 0 ? preferredHulls : eraHulls;
  const enemyHull = pool[Math.floor(rng() * pool.length)] ?? FLEET_DATA.hulls[0];

  const enemyCallsign =
    theater.enemyCallsigns[Math.floor(rng() * theater.enemyCallsigns.length)] ?? 'Hostile Flagship';
  const enemyCommander =
    theater.enemyCommanders[Math.floor(rng() * theater.enemyCommanders.length)] ?? 'Enemy Commodore';

  const currentPlanet =
    catalog?.planets?.find((p) => p.id === state.currentPlanetId)?.name ??
    state.homeworld ??
    'Contested Sector';

  const activeBattle: FleetActiveBattleState = {
    id: `bat_${theaterId}_${state.currentYear}_${Math.floor(rng() * 10000)}`,
    theaterId,
    theaterTitle: theater.title,
    sectorName: currentPlanet,
    enemyCallsign,
    enemyCommander,
    enemyHullId: enemyHull.id,
    enemyHullName: enemyHull.name,
    phase: 1,
    fleetIntegrity: clamp(fc.readiness, 45, 100),
    enemyStrength: 100,
    tacticalEdge: 0,
    boardingProgress: 0,
    log: [],
  };

  return {
    state: {
      ...apPrecheck.state,
      fleetCommand: {
        ...fc,
        activeBattle,
        lastMajorBattleYear: state.currentYear,
      },
    },
    success: true,
    message: `Engaged ${enemyCommander} aboard the ${enemyCallsign} over ${currentPlanet}!`,
  };
}

export function resolveTacticalBattlePhase(
  state: CharacterState,
  maneuverId: FleetBattleManeuverId,
  fleetPower: number,
  rng: RngFn = Math.random
): FleetActionResult {
  const fc = state.fleetCommand;
  const battle = fc?.activeBattle;
  if (!fc || !battle || battle.phase >= 4) {
    return { state, success: false, message: 'No active tactical battle phase to resolve.' };
  }

  const theater = FLEET_DATA.tacticalTheaters.find((t) => t.id === battle.theaterId);
  if (!theater) return { state, success: false, message: 'Theater configuration missing.' };

  const mods = computeFleetAggregateModifiers(state);
  const formationBonuses = getActiveFleetFormationBonuses(state);
  const powerDelta = fleetPower - theater.difficulty;
  const roll = Math.round((rng() - 0.38) * 24) + Math.round(powerDelta * 0.35) + Math.round(mods.tacticalEdgeBonus * 0.45);

  let edgeDelta = 0;
  let integrityDelta = 0;
  let enemyDelta = 0;
  let boardingDelta = 0;
  let maneuverLabel = '';
  let summary = '';

  const wearScale = Math.max(0.55, mods.readinessDrainMultiplier * formationBonuses.readinessDrainMultiplier);

  if (battle.phase === 1) {
    if (maneuverId === 'hyper_ambush') {
      maneuverLabel = 'Micro-Jump Ambush';
      const strong = roll >= 4;
      edgeDelta = strong ? 18 : -4;
      enemyDelta = strong ? -30 : -16;
      integrityDelta = -Math.round((strong ? 10 : 18) * wearScale);
      summary = strong
        ? `${fc.callsign} snapped out of hyperspace on ${battle.enemyCallsign}'s flank, catching their gunners flat-footed.`
        : `${battle.enemyCommander} predicted the jump vector and met your vanguard with flak fire.`;
    } else if (maneuverId === 'fighter_screen') {
      maneuverLabel = 'Forward Squadron Screen';
      const wingBonus = fc.wingmenCount * 2;
      const strong = roll + wingBonus >= 6;
      edgeDelta = strong ? 14 : 4;
      enemyDelta = strong ? -28 : -18;
      integrityDelta = -Math.round((strong ? 8 : 13) * wearScale);
      boardingDelta = 15;
      summary = strong
        ? `Your squadrons tore through hostile interceptors and stripped shield projectors across ${battle.enemyCallsign}.`
        : `Dogfights raged across the sector screen while both capital lines traded initial broadsides.`;
    } else {
      maneuverLabel = 'Long-Range Turbolaser Screen';
      edgeDelta = roll >= 0 ? 10 : 2;
      enemyDelta = roll >= 0 ? -24 : -16;
      integrityDelta = -Math.round(7 * wearScale);
      summary = `Your gunners held formation at maximum range, trading disciplined turbolaser salvos with ${battle.enemyCallsign}.`;
    }
  } else if (battle.phase === 2) {
    if (maneuverId === 'formation_doctrine') {
      const formName = formationBonuses.formation?.name ?? 'Tactical Formation';
      maneuverLabel = `${formName} Doctrine`;
      const strong = roll + formationBonuses.fleetCombatPowerBonus >= 8;
      edgeDelta = strong ? 18 : 6;
      enemyDelta = strong ? -34 : -22;
      integrityDelta = -Math.round((strong ? 8 : 14) * wearScale);
      summary = strong
        ? `Executing ${formName} shattered ${battle.enemyCommander}'s picket screen and exposed their command deck.`
        : `${formName} kept the task force cohesive through sustained enemy return fire.`;
    } else if (maneuverId === 'ion_boarding_run') {
      maneuverLabel = 'Ion Disable & Boarding Pods';
      const ionScore = roll + Math.round(mods.captureChanceBonus * 0.5);
      const strong = ionScore >= 4;
      edgeDelta = strong ? 10 : 0;
      enemyDelta = strong ? -24 : -14;
      integrityDelta = -Math.round((strong ? 12 : 17) * wearScale);
      boardingDelta = strong ? 55 : 28;
      summary = strong
        ? `Ion volleys cascaded across ${battle.enemyCallsign}'s reactor relays as boarding pods latched onto its docking ring!`
        : `Heavy point-defense slowed the breach pods, though ion strikes disrupted enemy shields.`;
    } else {
      maneuverLabel = 'Concentrate Fire on Flagship';
      const strong = roll >= 2;
      edgeDelta = strong ? 14 : 2;
      enemyDelta = strong ? -38 : -24;
      integrityDelta = -Math.round((strong ? 11 : 16) * wearScale);
      summary = strong
        ? `Synchronized salvos punched through ${battle.enemyCallsign}'s dorsal deflectors, igniting secondary explosions.`
        : `Heavy turbolaser fire battered the enemy flagship as both task forces closed range.`;
    }
  } else {
    // Phase 3 resolution
    if (maneuverId === 'tactical_withdrawal') {
      maneuverLabel = 'Disciplined Hyperspace Withdrawal';
      const salvage = Math.round(theater.salvageValue * 0.45);
      const nextReadiness = clamp(fc.readiness - Math.round(theater.readinessCost * 0.55 * wearScale), 15, 100);
      const finishedBattle: FleetActiveBattleState = {
        ...battle,
        phase: 4,
        outcome: 'retreat',
        creditsEarned: salvage,
        repEarned: 2,
        prizeOffer: null,
        prizeResolved: true,
        log: [
          ...battle.log,
          {
            phase: 3,
            maneuverLabel,
            summary: `${fc.callsign} executed a textbook micro-jump withdrawal, preserving the task force (+${salvage.toLocaleString()} cr salvage).`,
            edgeDelta: 0,
            integrityDelta: 0,
            enemyDelta: 0,
          },
        ],
      };
      return {
        state: {
          ...state,
          credits: state.credits + salvage,
          fleetCommand: {
            ...fc,
            readiness: nextReadiness,
            activeBattle: finishedBattle,
          },
          chronicle: prependChronicle(makeChronicle(
              state,
              'fleet_battle_retreat',
              'milestone',
              `Tactical Withdrawal: ${theater.title}`,
              `${fc.callsign} disengaged cleanly from ${battle.enemyCallsign} over ${battle.sectorName} with +${salvage.toLocaleString()} cr in battlefield salvage.`
            ), state.chronicle),
        },
        success: true,
        message: `Withdrew cleanly from ${theater.title} (+${salvage.toLocaleString()} cr salvage).`,
      };
    }

    if (maneuverId === 'prize_capture_push') {
      maneuverLabel = 'Lock Tractors & Claim Prize';
      const pushScore = roll + battle.tacticalEdge + Math.round(mods.captureChanceBonus * 0.45);
      enemyDelta = pushScore >= 0 ? -32 : -18;
      integrityDelta = -Math.round((pushScore >= 0 ? 11 : 18) * wearScale);
      boardingDelta = 40;
      summary =
        pushScore >= 0
          ? `Tractor beams locked onto ${battle.enemyCallsign} as boarding teams stormed the bridge!`
          : `Enemy point-defense contested the tractor lock during a brutal close-quarters clash.`;
    } else {
      maneuverLabel = 'Full Broadside Decisive Push';
      const pushScore = roll + battle.tacticalEdge;
      enemyDelta = pushScore >= -2 ? -42 : -24;
      integrityDelta = -Math.round((pushScore >= -2 ? 10 : 19) * wearScale);
      summary =
        pushScore >= -2
          ? `${fc.callsign} led the decisive broadside, breaking ${battle.enemyCommander}'s formation across ${battle.sectorName}!`
          : `The enemy battle line dug in hard against your final push, inflicting heavy shield wear.`;
    }
  }

  const nextIntegrity = clamp(battle.fleetIntegrity + integrityDelta, 10, 100);
  const nextEnemy = clamp(battle.enemyStrength + enemyDelta, 0, 100);
  const nextEdge = clamp(battle.tacticalEdge + edgeDelta, -50, 50);
  const nextBoarding = clamp(battle.boardingProgress + boardingDelta, 0, 100);

  const nextLog = [
    ...battle.log,
    {
      phase: battle.phase as 1 | 2 | 3,
      maneuverLabel,
      summary,
      edgeDelta,
      integrityDelta,
      enemyDelta,
    },
  ];

  // If still Phase 1 or 2 and enemy not yet completely broken, advance to next phase
  if (battle.phase < 3 && nextEnemy > 0) {
    return {
      state: {
        ...state,
        fleetCommand: {
          ...fc,
          activeBattle: {
            ...battle,
            phase: (battle.phase + 1) as 2 | 3,
            fleetIntegrity: nextIntegrity,
            enemyStrength: nextEnemy,
            tacticalEdge: nextEdge,
            boardingProgress: nextBoarding,
            log: nextLog,
          },
        },
      },
      success: true,
      message: `Phase ${battle.phase} resolved: ${maneuverLabel}.`,
    };
  }

  // Resolve Final Battle Outcome!
  const victory = nextEnemy <= 22 || (nextIntegrity > nextEnemy && nextEdge >= 0);
  const rewardMult = formationBonuses.fleetRewardMultiplier;
  const creditsEarned = victory
    ? Math.round(theater.creditReward * rewardMult)
    : Math.round(theater.salvageValue * 0.35);
  const repEarned = victory ? theater.repReward : -4;

  const enemyHull = getFleetHullById(battle.enemyHullId) ?? FLEET_DATA.hulls[0];
  const captureChance = clamp(
    (nextBoarding >= 45 ? 58 : 24) + mods.captureChanceBonus + (maneuverId === 'prize_capture_push' ? 22 : 0),
    10,
    95
  );
  const capturedOpportunity = victory && enemyHull.capturable && rng() * 100 <= captureChance;
  const prizeOffer: FleetPrizeOffer | null = capturedOpportunity
    ? {
        hullId: enemyHull.id,
        hullName: enemyHull.name,
        shipClass: enemyHull.shipClass,
        category: enemyHull.category,
        power: enemyHull.escortPower,
        annualUpkeep: Math.round(enemyHull.annualUpkeep * 0.75),
        salvageCredits: Math.round(theater.salvageValue * 1.15),
        enemyCallsign: battle.enemyCallsign,
      }
    : null;

  const readinessDrop = Math.max(
    8,
    Math.round((victory ? theater.readinessCost : theater.readinessCost + 14) * wearScale)
  );
  const nextReadiness = clamp(fc.readiness - readinessDrop, 10, 100);

  // Damage escorts proportionally to battle intensity
  const escortDamage = victory ? Math.round(12 * wearScale) : Math.round(24 * wearScale);
  const nextEscorts = (fc.escortShips ?? []).map((e) => ({
    ...e,
    integrity: clamp(e.integrity - escortDamage, 15, 100),
  }));

  const xpAward = victory ? 48 : 20;
  const { officers: nextOfficers, promotions } = grantFleetOfficersXp(fc.officers, xpAward);
  const prevStats = fc.battleStats ?? { sortiesWon: 0, majorBattlesWon: 0, shipsCaptured: 0 };

  const scaled = applyScaledStatMods(state, {
    combat: victory ? 3 : 1,
    morale: victory ? 8 : -6,
  });

  const nextRep = {
    ...state.factionRep,
    [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + repEarned, -100, 100),
  };

  const finishedBattle: FleetActiveBattleState = {
    ...battle,
    phase: 4,
    fleetIntegrity: nextIntegrity,
    enemyStrength: victory ? 0 : nextEnemy,
    tacticalEdge: nextEdge,
    boardingProgress: nextBoarding,
    outcome: victory ? 'victory' : 'defeat',
    creditsEarned,
    repEarned,
    prizeOffer,
    prizeResolved: !prizeOffer,
    log: nextLog,
  };

  const promoNote = promotions.length > 0 ? ` ${promotions.join('; ')}.` : '';
  const prizeNote = prizeOffer
    ? ` Enemy hull "${prizeOffer.enemyCallsign}" (${prizeOffer.hullName}) disabled and ready for capture!`
    : '';

  const nextState: CharacterState = {
    ...state,
    credits: state.credits + creditsEarned,
    peakCredits: Math.max(state.peakCredits, state.credits + creditsEarned),
    factionRep: nextRep,
    stats: scaled.stats,
    statProgress: scaled.statProgress,
    fleetCommand: {
      ...fc,
      readiness: nextReadiness,
      missionsCompleted: fc.missionsCompleted + 1,
      escortShips: nextEscorts,
      officers: nextOfficers,
      activeBattle: finishedBattle,
      battleStats: {
        sortiesWon: prevStats.sortiesWon,
        majorBattlesWon: prevStats.majorBattlesWon + (victory ? 1 : 0),
        shipsCaptured: prevStats.shipsCaptured,
      },
    },
    chronicle: prependChronicle(makeChronicle(
        state,
        'fleet_major_battle',
        victory ? 'milestone' : 'warning',
        victory ? `Naval Victory: ${theater.title}` : `Hard-Fought Defeat: ${theater.title}`,
        victory
          ? `${fc.callsign} defeated ${battle.enemyCommander} (${battle.enemyCallsign}) over ${battle.sectorName} (+${creditsEarned.toLocaleString()} cr, +${repEarned} standing).${prizeNote}${promoNote}`
          : `${fc.callsign} was forced back by ${battle.enemyCommander} over ${battle.sectorName} (+${creditsEarned.toLocaleString()} cr salvage).${promoNote}`
      ), state.chronicle),
  };

  return {
    state: nextState,
    success: true,
    message: victory
      ? `Victory at ${theater.title}! +${creditsEarned.toLocaleString()} cr${prizeOffer ? ' · Prize ship ready!' : ''}`
      : `Defeated at ${theater.title}. Regroup at Drydock.`,
  };
}

export function resolveBattlePrizeDecision(
  state: CharacterState,
  decision: 'capture' | 'scrap'
): FleetActionResult {
  const fc = state.fleetCommand;
  const battle = fc?.activeBattle;
  const prize = battle?.prizeOffer;
  if (!fc || !battle || !prize || battle.prizeResolved) {
    return { state, success: false, message: 'No pending prize ship to resolve.' };
  }

  const escorts = fc.escortShips ?? [];
  if (decision === 'capture') {
    if (escorts.length >= FLEET_DATA.maxEscorts) {
      return {
        state,
        success: false,
        message: `Task Force is full (${FLEET_DATA.maxEscorts}/${FLEET_DATA.maxEscorts} escorts). Scrap the prize for salvage or decommission an existing escort first.`,
      };
    }
    const capturedShip: FleetEscortShip = {
      id: `esc_cap_${prize.hullId}_${Date.now().toString(36)}`,
      hullId: prize.hullId,
      name: `${prize.enemyCallsign} (Prize)`,
      hullName: prize.hullName,
      shipClass: prize.shipClass,
      category: prize.category,
      power: prize.power,
      integrity: 65,
      annualUpkeep: prize.annualUpkeep,
      acquiredVia: 'captured',
      eraAcquired: state.eraId,
    };
    const prevStats = fc.battleStats ?? { sortiesWon: 0, majorBattlesWon: 0, shipsCaptured: 0 };
    return {
      state: {
        ...state,
        fleetCommand: {
          ...fc,
          escortShips: [...escorts, capturedShip],
          activeBattle: {
            ...battle,
            prizeResolved: true,
          },
          battleStats: {
            ...prevStats,
            shipsCaptured: prevStats.shipsCaptured + 1,
          },
        },
        chronicle: prependChronicle(makeChronicle(
            state,
            'fleet_prize_capture',
            'milestone',
            `Captured Prize Vessel: ${prize.enemyCallsign}`,
            `Prize crew secured the disabled ${prize.hullName} ("${prize.enemyCallsign}") and inducted it into ${fc.callsign}'s Task Force!`
          ), state.chronicle),
      },
      success: true,
      message: `Captured ${prize.hullName} into your Task Force!`,
    };
  }

  return {
    state: {
      ...state,
      credits: state.credits + prize.salvageCredits,
      fleetCommand: {
        ...fc,
        activeBattle: {
          ...battle,
          prizeResolved: true,
        },
      },
      chronicle: prependChronicle(makeChronicle(
          state,
          'fleet_prize_scrap',
          'milestone',
          `Salvaged Disabled Hulk: ${prize.enemyCallsign}`,
          `Stripped the disabled ${prize.hullName} for naval salvage (+${prize.salvageCredits.toLocaleString()} cr).`
        ), state.chronicle),
    },
    success: true,
    message: `Scrapped ${prize.hullName} for +${prize.salvageCredits.toLocaleString()} cr salvage.`,
  };
}

export function clearResolvedBattle(state: CharacterState): FleetActionResult {
  const fc = state.fleetCommand;
  if (!fc || !fc.activeBattle) return { state, success: true, message: 'Battle report cleared.' };
  return {
    state: {
      ...state,
      fleetCommand: {
        ...fc,
        activeBattle: null,
      },
    },
    success: true,
    message: 'Battle report archived.',
  };
}
