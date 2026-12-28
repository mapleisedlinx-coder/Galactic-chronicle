import { AGE_GATES } from '../ageAndRoleGates';
import { clampRange as clamp } from '../limits';
import sagaCatalog from '../../data/saga_expansion.json';
import { recordGameplayDivergenceSignal } from '../divergenceEngine';
import { getShipConquestReadinessBonuses } from '../shipInteriorEngine';
import type {
  CharacterState,
  GameCatalog,
  PlanetaryConquestCampaign,
  VeteranClassId,
  VeteranTrooperRecord,
} from '../types';
import {
  ensureSagaExpansionState,
  ensureTimelineSlice,
  getExpansionSlice,
  getFactionById,
  pushSagaChronicle,
  resolveRankForXp,
  syncDynastyFamilyTree,
  updateSagaState,
} from './state';
import type { SagaActionResult, SagaCombatBonuses } from './state';
import { awardHeirloomRenown } from './heirlooms';

// ============================================================================
// AGGREGATE CROSS-SYSTEM COMBAT & HEIST BONUSES
// ============================================================================
export function getSagaCombatBonuses(state: CharacterState): SagaCombatBonuses {
  const saga = ensureSagaExpansionState(state);
  const exp = getExpansionSlice(state);
  const bonuses: SagaCombatBonuses = {
    xcomAimBonus: 0,
    xcomHpBonus: 0,
    xcomDamageBonus: 0,
    xcomExtraGrenades: 0,
    xcomExtraMedkits: 0,
    rtsFleetAttackPct: 0,
    rtsFleetDefensePct: 0,
    rtsIonCooldownScale: 1,
    swornAllyHeroName: null,
    swornAllyHeroTitle: null,
    heistRoleBonuses: { mastermind: 0, slicer: 0, muscle: 0, pilot: 0 },
  };

  // 1. Force Specialization bonuses
  if (saga.forceSpecializationId) {
    const spec = sagaCatalog.forceSpecializations.find((s) => s.id === saga.forceSpecializationId);
    if (spec) {
      bonuses.xcomAimBonus += spec.xcomAimBonus;
      bonuses.xcomHpBonus += spec.xcomHpBonus;
      bonuses.rtsFleetAttackPct += spec.rtsFleetBonus;
      if (spec.id === 'jedi_consular') bonuses.xcomExtraMedkits += 2;
      if (spec.id === 'jedi_sentinel') bonuses.heistRoleBonuses.slicer += 12;
      if (spec.id === 'sith_assassin') bonuses.heistRoleBonuses.slicer += 14;
    }
  }

  // 2. Mandalorian Beskar Forge & Darksaber bonuses
  const forgedPieceIds = Array.isArray(saga.mandalorianCreed?.forgedPieceIds)
    ? saga.mandalorianCreed.forgedPieceIds
    : [];
  const ralliedClanIds = Array.isArray(saga.mandalorianCreed?.ralliedClanIds)
    ? saga.mandalorianCreed.ralliedClanIds
    : [];
  for (const pieceId of forgedPieceIds) {
    const piece = sagaCatalog.mandalorianForgePieces.find((p) => p.id === pieceId);
    if (!piece) continue;
    bonuses.xcomHpBonus += piece.xcomHpBonus ?? 0;
    bonuses.xcomAimBonus += piece.xcomAimBonus ?? 0;
    bonuses.xcomDamageBonus += piece.xcomDamageBonus ?? 0;
    if (piece.id === 'whistling_birds') bonuses.xcomExtraGrenades += 1;
  }
  if (saga.mandalorianCreed?.holdsDarksaber) {
    bonuses.xcomDamageBonus += 2;
    bonuses.xcomAimBonus += 6;
    bonuses.rtsFleetAttackPct += 8;
  }
  bonuses.rtsFleetDefensePct += ralliedClanIds.length * 3;

  // 3. Sworn Ally Companion synergies
  const loyaltyProgress = saga.loyaltyProgress ?? {};
  for (const comp of exp.crew ?? []) {
    const prog = loyaltyProgress[comp.id];
    if (!prog?.swornAlly) continue;
    const arc =
      sagaCatalog.companionLoyaltyArcs.find((a) => a.companionId === comp.id) ??
      sagaCatalog.defaultLoyaltyArcTemplate;
    const syn = arc.synergyBonus as Record<string, number | boolean>;
    if (syn.xcomHero && !bonuses.swornAllyHeroName) {
      bonuses.swornAllyHeroName = comp.name;
      bonuses.swornAllyHeroTitle = `Sworn ${comp.role}`;
    }
    if (typeof syn.spaceFleetPct === 'number') bonuses.rtsFleetAttackPct += syn.spaceFleetPct;
    if (syn.spaceIonBoost) bonuses.rtsIonCooldownScale = 0.75;
    if (typeof syn.heistMastermind === 'number') bonuses.heistRoleBonuses.mastermind += syn.heistMastermind;
    if (typeof syn.heistSlicer === 'number') bonuses.heistRoleBonuses.slicer += syn.heistSlicer;
    if (typeof syn.heistMuscle === 'number') bonuses.heistRoleBonuses.muscle += syn.heistMuscle;
    if (typeof syn.heistPilot === 'number') bonuses.heistRoleBonuses.pilot += syn.heistPilot;
  }

  // 4. Living Heirloom Tier Bonuses
  for (const heirloom of saga.livingHeirlooms ?? []) {
    if (heirloom.category === 'weapon') {
      bonuses.xcomDamageBonus += Math.max(1, heirloom.tier - 1);
      bonuses.xcomAimBonus += heirloom.tier * 2;
    } else if (heirloom.category === 'armor') {
      bonuses.xcomHpBonus += heirloom.tier * 2;
    } else if (heirloom.category === 'commerce') {
      bonuses.rtsFleetDefensePct += heirloom.tier * 3;
      bonuses.heistRoleBonuses.pilot += heirloom.tier * 3;
    } else if (heirloom.category === 'underworld') {
      bonuses.heistRoleBonuses.mastermind += heirloom.tier * 4;
    }
  }

  // 5. Conquered worlds supply line bonus
  const conqueredCount = Array.isArray(saga.conqueredPlanetIds)
    ? saga.conqueredPlanetIds.length
    : 0;
  bonuses.rtsFleetAttackPct += Math.min(20, conqueredCount * 3);
  bonuses.rtsFleetDefensePct += Math.min(20, conqueredCount * 3);

  // 6. Starship Deck Rooms & Crew Duty Station Readiness
  const shipDeck = getShipConquestReadinessBonuses(state);
  bonuses.xcomAimBonus += shipDeck.xcomAimBonus;
  bonuses.xcomHpBonus += shipDeck.xcomHpBonus;
  bonuses.xcomDamageBonus += shipDeck.xcomDamageBonus;
  bonuses.xcomExtraMedkits += shipDeck.xcomExtraMedkits;
  bonuses.xcomExtraGrenades += shipDeck.xcomExtraGrenades;
  bonuses.rtsFleetAttackPct += shipDeck.rtsFleetAttackPct;
  bonuses.rtsFleetDefensePct += shipDeck.rtsFleetDefensePct;
  bonuses.rtsIonCooldownScale = Math.min(
    bonuses.rtsIonCooldownScale,
    shipDeck.rtsIonCooldownScale
  );
  bonuses.shipDeckSummary = {
    staffedStationsCount: shipDeck.staffedStationsCount,
    upgradedRoomsCount: shipDeck.upgradedRoomsCount,
  };

  return bonuses;
}

// ============================================================================
// PILLAR 1: MULTI-STAGE PLANETARY CONQUEST & PERSISTENT XCOM VETERAN SQUAD
// ============================================================================
export function startPlanetaryConquest(
  state: CharacterState,
  catalog: GameCatalog,
  planetId: string
): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.sandboxRules?.history === 'fixed') {
    return { state, success: false, message: 'Conquest would change historical borders. Try a Dynamic timeline.' };
  }
  if (state.prison) return { state, success: false, message: 'Cannot command planetary invasions while imprisoned.' };
  if (state.age < 16) {
    return { state, success: false, message: 'Planetary Conquest commands unlock at Age 16+.' };
  }
  const saga = ensureSagaExpansionState(state, catalog);
  if (saga.activeConquest && saga.activeConquest.stage !== 'completed') {
    return {
      state,
      success: false,
      message: `Already running a conquest of ${saga.activeConquest.planetName}. Finish or abort it first.`,
    };
  }
  const planet = catalog.planets.find((p) => p.id === planetId);
  if (!planet) return { state, success: false, message: 'Target world not found on the Holomap.' };

  const galacticState = ensureTimelineSlice(state);
  const defenderId =
    galacticState.planetControlOverrides[planetId] ??
    planet.controlling_faction_by_era[state.eraId] ??
    'independent';

  if (defenderId === state.factionId) {
    return {
      state,
      success: false,
      message: `${planet.name} is already under ${getFactionById(catalog, state.factionId)?.shortName ?? 'your faction'}'s banner.`,
    };
  }

  const launchCost = 2200;
  if (state.credits < launchCost) {
    return {
      state,
      success: false,
      message: `Need ${launchCost.toLocaleString()} cr to stage an orbital task force and drop-ship wing.`,
    };
  }

  const defenderName = getFactionById(catalog, defenderId)?.shortName ?? defenderId;
  const campaign: PlanetaryConquestCampaign = {
    id: `conq_${planet.id}_${state.currentYear}`,
    planetId: planet.id,
    planetName: planet.name,
    defenderFactionId: defenderId,
    defenderFactionName: defenderName,
    attackerFactionId: state.factionId,
    stage: 'orbital_blockade',
    orbitalSupremacy: false,
    orbitalStrikesBonus: 0,
    startedYear: state.currentYear,
    lastUpdateNote: `Stage 1 Ready: Break ${defenderName}'s orbital blockade above ${planet.name} in Space RTS.`,
  };

  let next = updateSagaState(
    { ...state, credits: state.credits - launchCost },
    (s) => ({ ...s, activeConquest: campaign }),
    catalog
  );
  next = pushSagaChronicle(
    next,
    `Planetary Invasion Launched: ${planet.name}`,
    `Task Force mobilized against ${defenderName} above ${planet.name}. Stage 1 (Orbital Blockade Break) is ready for Space RTS engagement.`,
    'faction'
  );
  return {
    state: next,
    success: true,
    message: `Invasion of ${planet.name} launched! Break the orbital blockade first.`,
    triggerSpaceConquest: true,
  };
}

export function completeConquestOrbitalStage(
  state: CharacterState,
  catalog: GameCatalog,
  won: boolean
): SagaActionResult {
  if (state.age < AGE_GATES.FRONT_LINE_OP || !state.alive || state.prison) return {state,success:false,message:`Conquest requires Age ${AGE_GATES.FRONT_LINE_OP}+ and active duty.`};
  const saga = ensureSagaExpansionState(state, catalog);
  const conq = saga.activeConquest;
  if (!conq || conq.stage !== 'orbital_blockade') {
    return { state, success: false, message: 'No active orbital blockade stage.' };
  }

  if (!won) {
    let next = updateSagaState(
      state,
      (s) => ({
        ...s,
        activeConquest: {
          ...conq,
          lastUpdateNote: `Orbital fleet repelled by ${conq.defenderFactionName}. Regroup and assault again or abort.`,
        },
      }),
      catalog
    );
    next = pushSagaChronicle(
      next,
      `Orbital Blockade Held Above ${conq.planetName}`,
      `${conq.defenderFactionName} warships repelled our first orbital push above ${conq.planetName}.`,
      'warning'
    );
    return { state: next, success: false, message: `Blockade held above ${conq.planetName}. Regroup and try again.` };
  }

  const updated: PlanetaryConquestCampaign = {
    ...conq,
    stage: 'ground_assault',
    orbitalSupremacy: true,
    orbitalStrikesBonus: 2,
    lastUpdateNote: `Orbital Supremacy Secured! Drop your Veteran XCOM Squad onto ${conq.planetName} with +2 Orbital Bombardments.`,
  };

  let next = updateSagaState(state, (s) => ({ ...s, activeConquest: updated }), catalog);
  next = awardHeirloomRenown(next, 35, `Broke the orbital blockade of ${conq.planetName}`);
  next = pushSagaChronicle(
    next,
    `Orbital Supremacy Above ${conq.planetName}`,
    `Enemy fleet shattered! Drop-ships are cleared for Stage 2: XCOM 2 Planetary Ground Assault with +2 Orbital Strikes.`,
    'milestone'
  );
  return {
    state: next,
    success: true,
    message: `Orbital supremacy won above ${conq.planetName}! Stage 2 Ground Assault unlocked (+2 Orbital Strikes).`,
    triggerGroundConquest: true,
  };
}

export function completeConquestGroundStage(
  state: CharacterState,
  catalog: GameCatalog,
  won: boolean
): SagaActionResult {
  if (state.age < AGE_GATES.FRONT_LINE_OP || !state.alive || state.prison) return {state,success:false,message:`Conquest requires Age ${AGE_GATES.FRONT_LINE_OP}+ and active duty.`};
  const saga = ensureSagaExpansionState(state, catalog);
  const conq = saga.activeConquest;
  if (won && state.sandboxRules?.history === 'fixed' && conq?.stage === 'ground_assault') {
    return { state: updateSagaState(state, current => ({ ...current, activeConquest: null }), catalog), success: true,
      message: 'The garrison withdrew after the battle. Historical borders held.' };
  }
  if (!conq || conq.stage !== 'ground_assault') {
    return { state, success: false, message: 'No active ground invasion stage.' };
  }

  if (!won) {
    let next = updateSagaState(
      state,
      (s) => ({
        ...s,
        activeConquest: {
          ...conq,
          lastUpdateNote: `Ground assault repelled on ${conq.planetName}. Orbital supremacy remains—heal troopers and drop again.`,
        },
      }),
      catalog
    );
    next = pushSagaChronicle(
      next,
      `Ground Drop Repelled on ${conq.planetName}`,
      `Hostile garrison held the command bunker on ${conq.planetName}. Orbital fleet remains on station.`,
      'warning'
    );
    return { state: next, success: false, message: `Ground assault repelled on ${conq.planetName}.` };
  }

  // Flip planet ownership on the Galactic Holomap!
  const timeline = ensureTimelineSlice(state);
  const nextOverrides = {
    ...timeline.planetControlOverrides,
    [conq.planetId]: conq.attackerFactionId,
  };
  const conquestPayout = 8500;
  const attackerName = getFactionById(catalog, conq.attackerFactionId)?.shortName ?? conq.attackerFactionId;
  const conqueredSet = Array.from(new Set([...saga.conqueredPlanetIds, conq.planetId]));

  let next: CharacterState = {
    ...state,
    credits: state.credits + conquestPayout,
    peakCredits: Math.max(state.peakCredits, state.credits + conquestPayout),
    factionRep: {
      ...state.factionRep,
      [conq.attackerFactionId]: clamp((state.factionRep[conq.attackerFactionId] ?? 0) + 14, -100, 100),
    },
    galacticState: {
      ...timeline,
      planetControlOverrides: nextOverrides,
    },
    sagaExpansion: {
      ...saga,
      activeConquest: null,
      conqueredPlanetIds: conqueredSet,
    },
  };

  next = awardHeirloomRenown(next, 60, `Conquered ${conq.planetName} for ${attackerName}`);
  next = syncDynastyFamilyTree(next, catalog);
  next = pushSagaChronicle(
    next,
    `${conq.planetName} Conquered for ${attackerName}!`,
    `Combined Space RTS & XCOM 2 assault succeeded! ${conq.planetName} has flipped to ${attackerName} on the Galactic Holomap (+${conquestPayout.toLocaleString()} cr war spoils, +14 Rep).`,
    'milestone'
  );
  next = recordGameplayDivergenceSignal(
    next,
    {
      kind: 'conquest_victory',
      planetName: conq.planetName,
      attackerFactionId: conq.attackerFactionId,
    },
    catalog
  );
  return {
    state: next,
    success: true,
    message: `${conq.planetName} annexed for ${attackerName}! +${conquestPayout.toLocaleString()} cr & permanent sector fleet bonus.`,
  };
}

export function abandonPlanetaryConquest(state: CharacterState, catalog?: GameCatalog): SagaActionResult {
  const saga = ensureSagaExpansionState(state, catalog);
  if (!saga.activeConquest) return { state, success: false, message: 'No active planetary conquest.' };
  const name = saga.activeConquest.planetName;
  const next = updateSagaState(state, (s) => ({ ...s, activeConquest: null }), catalog);
  return { state: next, success: true, message: `Withdrew task force from ${name}.` };
}

export function applyXcomBattleOutcomeToSquad(
  state: CharacterState,
  result: {
    won: boolean;
    deployedVeteranIds: string[];
    casualtyVeteranIds: string[];
    totalEnemyKills: number;
  }
): { state: CharacterState; promotions: string[]; woundedNames: string[] } {
  if (state.age < AGE_GATES.FRONT_LINE_OP || !state.alive || state.prison) return {state,promotions:[],woundedNames:[]};
  const saga = ensureSagaExpansionState(state);
  const deployedSet = new Set(result.deployedVeteranIds);
  const casualtySet = new Set(result.casualtyVeteranIds);
  const promotions: string[] = [];
  const woundedNames: string[] = [];
  const shareKills =
    result.deployedVeteranIds.length > 0
      ? Math.max(1, Math.round(result.totalEnemyKills / result.deployedVeteranIds.length))
      : 0;

  const updatedSquad = saga.veteranSquad.map((t) => {
    if (!deployedSet.has(t.id)) return t;
    const isWounded = casualtySet.has(t.id);
    const xpGain = (result.won ? 95 : 40) + shareKills * 18;
    const nextXp = t.xp + xpGain;
    const rank = resolveRankForXp(nextXp);
    if (rank.tier > t.rankTier) {
      promotions.push(`${t.callsign} → ${rank.label}`);
    }
    if (isWounded) {
      woundedNames.push(t.callsign);
    }
    return {
      ...t,
      xp: nextXp,
      rankTier: rank.tier,
      rankLabel: rank.label,
      kills: t.kills + shareKills,
      missionsCompleted: t.missionsCompleted + 1,
      woundedYearsRemaining: isWounded ? 1 : t.woundedYearsRemaining,
      scarNote: isWounded ? `Wounded in ${state.currentYear}` : t.scarNote,
    };
  });

  let next = updateSagaState(state, (s) => ({ ...s, veteranSquad: updatedSquad }));
  if (result.won) {
    next = awardHeirloomRenown(next, 25, `Led veteran squad to tactical victory (${result.totalEnemyKills} hostiles neutralized)`);
  }
  if (promotions.length > 0) {
    next = pushSagaChronicle(
      next,
      'Veteran Squad Promotions',
      `Field commendations awarded: ${promotions.join(', ')}.`,
      'career'
    );
  }
  return { state: next, promotions, woundedNames };
}

export function toggleVeteranDeployment(state: CharacterState, trooperId: string): SagaActionResult {
  if (state.age < AGE_GATES.FRONT_LINE_OP || !state.alive || state.prison) return {state,success:false,message:`Veteran squad management requires Age ${AGE_GATES.FRONT_LINE_OP}+.`};
  const saga = ensureSagaExpansionState(state);
  const target = saga.veteranSquad.find((t) => t.id === trooperId);
  if (!target) return { state, success: false, message: 'Trooper not found.' };
  if (!target.activeInSquad && target.woundedYearsRemaining > 0) {
    return { state, success: false, message: `${target.callsign} is recovering in Med-Bay.` };
  }
  const activeCount = saga.veteranSquad.filter((t) => t.activeInSquad).length;
  if (!target.activeInSquad && activeCount >= 3) {
    return { state, success: false, message: 'Maximum 3 primary XCOM troopers deployed (Sworn Ally joins as 4th).' };
  }
  if (target.activeInSquad && activeCount <= 1) {
    return { state, success: false, message: 'At least 1 veteran trooper must stay assigned to the strike team.' };
  }
  const next = updateSagaState(state, (s) => ({
    ...s,
    veteranSquad: s.veteranSquad.map((t) =>
      t.id === trooperId ? { ...t, activeInSquad: !t.activeInSquad } : t
    ),
  }));
  return {
    state: next,
    success: true,
    message: `${target.callsign} ${target.activeInSquad ? 'moved to reserve' : 'assigned to active XCOM squad'}.`,
  };
}

export function assignVeteranClass(
  state: CharacterState,
  trooperId: string,
  classId: VeteranClassId
): SagaActionResult {
  if (state.age < AGE_GATES.FRONT_LINE_OP || !state.alive || state.prison) return {state,success:false,message:`Veteran squad management requires Age ${AGE_GATES.FRONT_LINE_OP}+.`};
  const saga = ensureSagaExpansionState(state);
  const target = saga.veteranSquad.find((t) => t.id === trooperId);
  if (!target) return { state, success: false, message: 'Trooper not found.' };
  const cost = 450;
  if (state.credits < cost) {
    return { state, success: false, message: `Need ${cost} cr to retrain ${target.callsign}.` };
  }
  const cls = sagaCatalog.veteranClasses.find((c) => c.id === classId);
  const next = updateSagaState(
    { ...state, credits: state.credits - cost },
    (s) => ({
      ...s,
      veteranSquad: s.veteranSquad.map((t) => (t.id === trooperId ? { ...t, classId } : t)),
    })
  );
  return {
    state: next,
    success: true,
    message: `${target.callsign} retrained as ${cls?.name ?? classId}.`,
  };
}

export function healVeteranInMedbay(state: CharacterState, trooperId: string): SagaActionResult {
  if (state.age < AGE_GATES.FRONT_LINE_OP || !state.alive || state.prison) return {state,success:false,message:`Veteran squad management requires Age ${AGE_GATES.FRONT_LINE_OP}+.`};
  const saga = ensureSagaExpansionState(state);
  const target = saga.veteranSquad.find((t) => t.id === trooperId);
  if (!target || target.woundedYearsRemaining <= 0) {
    return { state, success: false, message: 'Trooper does not need Bacta immersion.' };
  }
  const cost = 600;
  if (state.credits < cost) return { state, success: false, message: `Need ${cost} cr for urgent Bacta tank treatment.` };
  const next = updateSagaState(
    { ...state, credits: state.credits - cost },
    (s) => ({
      ...s,
      veteranSquad: s.veteranSquad.map((t) =>
        t.id === trooperId ? { ...t, woundedYearsRemaining: 0 } : t
      ),
    })
  );
  return { state: next, success: true, message: `${target.callsign} cleared for immediate combat deployment!` };
}

export function recruitVeteranTrooper(state: CharacterState, callsign: string): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot recruit troopers while imprisoned.' };
  if (state.age < 16) {
    return { state, success: false, message: 'Recruiting veteran strike troopers requires Age 16+.' };
  }
  const saga = ensureSagaExpansionState(state);
  if (saga.veteranSquad.length >= 6) {
    return { state, success: false, message: 'Strike barracks full (6/6 veteran troopers).' };
  }
  const tpl = sagaCatalog.recruitableTrooperPool.find((p) => p.callsign === callsign);
  if (!tpl) return { state, success: false, message: 'Recruit not found.' };
  if (saga.veteranSquad.some((t) => t.callsign === tpl.callsign)) {
    return { state, success: false, message: `${tpl.callsign} is already in your unit.` };
  }
  if (state.credits < tpl.hireCost) {
    return { state, success: false, message: `Need ${tpl.hireCost.toLocaleString()} cr signing bonus.` };
  }
  const newTrooper: VeteranTrooperRecord = {
    id: `vet_${Date.now()}_${saga.veteranSquad.length + 1}`,
    callsign: tpl.callsign,
    classId: tpl.classId as VeteranClassId,
    rankTier: 2,
    rankLabel: 'Squaddie',
    xp: 110,
    kills: 2,
    missionsCompleted: 1,
    woundedYearsRemaining: 0,
    activeInSquad: saga.veteranSquad.filter((t) => t.activeInSquad).length < 3,
  };
  let next = updateSagaState(
    { ...state, credits: state.credits - tpl.hireCost },
    (s) => ({ ...s, veteranSquad: [...s.veteranSquad, newTrooper] })
  );
  next = pushSagaChronicle(
    next,
    `Veteran Recruited: ${tpl.callsign}`,
    `Signed ${tpl.callsign} to your permanent XCOM strike roster.`,
    'career'
  );
  return { state: next, success: true, message: `${tpl.callsign} joined your XCOM strike roster!` };
}
