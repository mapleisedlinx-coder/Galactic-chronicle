import {registeredResidenceId} from '../settlements/model';
import {arrivalEpisode,mintArrivalEpisode,hasLandedThisYear,sameArrivalController,mobilityKey,mobilityRoute,sameMobilityTicket,type MobilityChoiceTicket} from '../mobilityTickets';
import {replayActionRng} from '../replay/model';
import { AGE_GATES } from '../ageAndRoleGates';
import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import { arrivalContacts } from '../commandAndKin';
import type {
  CharacterState,
  GameCatalog,
  PendingWorldArrival,
  PendingWorldArrivalChoice,
  PlanetWorldRecord,
  WorldStoryState,
} from '../types';
import {
  makeChronicleId,
  appendChronicle,
  getStandingTierForScore,
  resolvePlanetFromCatalog,
  resolveFactionDisplayName,
  resolveWorldProfile,
  assessWorldRegime,
} from './profile';
import {
  createInitialPlanetRecord,
  ensureWorldStoryState,
  getCombinedWorldCostDiscounts,
} from './standing';

export function computeWorldChoiceChance(
  state: CharacterState,
  statCheck?: { stat: 'intellect' | 'combat' | 'charisma' | 'forceLevel'; difficulty: number }
): number {
  if (!statCheck) return 100;
  const statValue =
    statCheck.stat === 'forceLevel'
      ? state.forceSensitive
        ? state.forceLevel
        : Math.round((state.stats.intellect + state.stats.morale) * 0.25)
      : state.stats[statCheck.stat] ?? 30;
  return clamp(Math.round(58 + (statValue - statCheck.difficulty) * 1.1), 15, 95);
}

export function buildPendingWorldArrival(
  state: CharacterState,
  targetPlanetId: string,
  reason: 'first_visit' | 'regime_change',
  previousControllerId: string | undefined,
  catalog?: GameCatalog
): PendingWorldArrival {
  const planet = resolvePlanetFromCatalog(targetPlanetId, catalog);
  const regime = assessWorldRegime(state, targetPlanetId, catalog);
  const profile = resolveWorldProfile(planet, regime.controllerName);
  const primaryLandmark = profile.landmarks[0] ?? `${planet?.name ?? targetPlanetId} Spaceport`;
  const secondaryLandmark = profile.landmarks[1] ?? primaryLandmark;
  const previousControllerName = previousControllerId
    ? resolveFactionDisplayName(previousControllerId, catalog)
    : undefined;

  const isHostileOrTense = regime.frictionLevel === 'hostile' || regime.frictionLevel === 'tense';

  const introProse =
    reason === 'regime_change' && previousControllerName
      ? `When you last departed ${planet?.name ?? targetPlanetId}, ${previousControllerName} held the landing bays. Today ${regime.controllerName} banners snap over ${primaryLandmark} amid ${profile.sensoryFlavor}.`
      : profile.arrivalIntro;

  const checkpointNote =
    regime.frictionLevel === 'allied'
      ? `Allied Clearance · ${regime.controllerName} dock officers stamp your transit chit with a nod.`
      : regime.frictionLevel === 'neutral'
      ? `Open Port · ${regime.controllerName} customs run standard transponder scans (${regime.curfewLabel}).`
      : regime.frictionLevel === 'tense'
      ? `Scrutiny Active · ${regime.controllerName} patrols inspect incoming decks closely (${regime.checkpointRiskPct}% checkpoint risk).`
      : `Hostile Regime · ${regime.controllerName} enforces ${regime.curfewLabel.toLowerCase()} (${regime.checkpointRiskPct}% checkpoint risk).`;

  const choices: PendingWorldArrivalChoice[] = isHostileOrTense
    ? [
        {
          id: 'arrival_forged_transit',
          label: `Pass ${regime.controllerName} customs with slick credentials`,
          hint: 'Charisma check · Blend in quietly, build local standing, reduce heat',
          statCheck: { stat: 'charisma', difficulty: regime.frictionLevel === 'hostile' ? 52 : 42 },
          standingDelta: 10,
          creditsDelta: 0,
          moraleDelta: 4,
          repDelta: 3,
          heatDelta: -4,
          outcomeText: `You pass the ${primaryLandmark} checkpoint without raising an eyebrow, picking up whispered street news as you clear the gate.`,
        },
        {
          id: 'arrival_back_channel',
          label: `Slip past patrol sweeps through ${secondaryLandmark}`,
          hint: 'Intellect check · Avoid regime eyes, meet local contacts, earn salvage',
          statCheck: { stat: 'intellect', difficulty: regime.frictionLevel === 'hostile' ? 50 : 40 },
          standingDelta: 12,
          creditsDelta: 220,
          moraleDelta: 5,
          repDelta: 2,
          heatDelta: -2,
          outcomeText: `Shadowing local couriers past ${secondaryLandmark}, you bypass the patrol net and trade news with grateful district regulars.`,
        },
        {
          id: 'arrival_grease_palms',
          label: 'Grease the harbor inspector and book a quiet safe-room',
          hint: '180 cr · Safe guaranteed entry, +8 Standing, lowers heat',
          costCredits: 180,
          standingDelta: 8,
          creditsDelta: 0,
          moraleDelta: 3,
          repDelta: 2,
          heatDelta: -6,
          outcomeText: `A discreet credit chit melts the customs ledger clean; you settle near ${primaryLandmark} without a single patrol log attached to your name.`,
        },
      ]
    : [
        {
          id: 'arrival_civic_register',
          label: `Register openly at ${primaryLandmark} and meet local elders`,
          hint: 'Charisma check · Strong first impression, +12 Standing & Faction Rep',
          statCheck: { stat: 'charisma', difficulty: 36 },
          standingDelta: 12,
          creditsDelta: 120,
          moraleDelta: 5,
          repDelta: 5,
          heatDelta: -3,
          outcomeText: `District merchants welcome your courtesy beside ${primaryLandmark}, trading introductions and local market tips.`,
        },
        {
          id: 'arrival_explore_district',
          label: `Walk ${secondaryLandmark} and learn the planet's rhythms`,
          hint: 'Intellect check · Uncover local leads, +10 Standing & Morale',
          statCheck: { stat: 'intellect', difficulty: 36 },
          standingDelta: 10,
          creditsDelta: 180,
          moraleDelta: 6,
          repDelta: 3,
          heatDelta: -2,
          outcomeText: `Wandering amid ${profile.sensoryFlavor}, you learn which vendors deal straight and where the world's real stories begin.`,
        },
        {
          id: 'arrival_cantina_round',
          label: 'Buy a round at the spaceport cantina for local regulars',
          hint: '120 cr · Guaranteed warm welcome, +11 Standing & +7 Morale',
          costCredits: 120,
          standingDelta: 11,
          creditsDelta: 0,
          moraleDelta: 7,
          repDelta: 3,
          heatDelta: -2,
          outcomeText: `Glasses clink beneath the neon awning near ${primaryLandmark}; before midnight, half the regulars know your name.`,
        },
      ];

  return ageAppropriateWorldArrival(state, {
    planetId: targetPlanetId,
    planetName: planet?.name ?? targetPlanetId,
    region: planet?.region ?? 'Outer Rim',
    controllerId: regime.controllerId,
    controllerName: regime.controllerName,
    landmark: primaryLandmark,
    reason,
    previousControllerName,
    frictionLevel: regime.frictionLevel,
    curfewLabel: regime.curfewLabel,
    introProse,
    checkpointNote,
    choices,
  });
}

/** Both the modal and resolver use the same age-appropriate arrival choices. */
export function ageAppropriateWorldArrival(state: CharacterState, arrival: PendingWorldArrival): PendingWorldArrival {
  if (state.age >= AGE_GATES.ADULT_LOCAL_LEISURE) return arrival;
  const guardian = state.age < AGE_GATES.SOLO_TRAVEL;
  const choices: PendingWorldArrivalChoice[] = guardian ? [{
    id: 'arrival_guardian', label: 'Let your guardians handle the arrival', hint: 'Family settles in · no cost',
    standingDelta: 0, creditsDelta: 0, moraleDelta: 2, repDelta: 0, heatDelta: 0,
    outcomeText: 'Your guardians handle the travel papers and settle you safely into your new surroundings.',
  }] : [{
    id: 'arrival_youth_papers', label: 'Show your travel papers at the public checkpoint', hint: 'Lawful entry · no cost',
    standingDelta: 3, creditsDelta: 0, moraleDelta: 2, repDelta: 0, heatDelta: 0,
    outcomeText: 'You follow the public arrival instructions and become familiar with the spaceport.',
  }, {
    id: 'arrival_youth_guide', label: 'Ask a trusted travel guide for directions', hint: 'Safe local orientation · no cost',
    standingDelta: 2, creditsDelta: 0, moraleDelta: 4, repDelta: 0, heatDelta: 0,
    outcomeText: 'A public travel guide helps you find your bearings and a safe place to rest.',
  }];
  return { ...arrival, introProse: guardian ? `Your family arrives on ${arrival.planetName}. Your guardians take care of formalities.` : `You arrive on ${arrival.planetName}. The public terminal offers a safe way to get oriented.`, checkpointNote: guardian ? 'Your guardians handle entry requirements.' : 'Follow public travel and entry guidance.', choices };
}


export function recordWorldArrivalOnTravel(
  state: CharacterState,
  targetPlanetId: string,
  catalog?: GameCatalog
): {
  worldStory: WorldStoryState;
  triggeredVignette: boolean;
  returnProse: string;
  landmark: string;
  sensoryFlavor: string;
  visit: number;
  landingMorale: number;
} {
  const ws = ensureWorldStoryState(state, catalog);
  const planet = resolvePlanetFromCatalog(targetPlanetId, catalog);
  const regime = assessWorldRegime(state, targetPlanetId, catalog);
  const profile = resolveWorldProfile(planet, regime.controllerName);
  const primaryLandmark = profile.landmarks[0] ?? `${planet?.name ?? targetPlanetId} Spaceport`;
  const existing = ws.worldRecords[targetPlanetId];

  const isFirstVisit = !existing || existing.visits === 0;
  const isRegimeChange =
    !isFirstVisit &&
    Boolean(existing.lastSeenControllerId) &&
    !sameArrivalController(existing.lastSeenControllerId,regime.controllerId);

  const prevControllerId = existing?.lastSeenControllerId;
  const alreadyLanded=hasLandedThisYear(state,targetPlanetId)||!!existing&&existing.visits>0&&existing.lastVisitYear===state.currentYear;
  const offer=state.age>=AGE_GATES.SOLO_TRAVEL&&(isFirstVisit||isRegimeChange);


  const updatedRecord: PlanetWorldRecord = existing
    ? {
        ...existing,
        planetName: planet?.name ?? existing.planetName,
        visits: existing.visits + 1,
        lastVisitYear: state.currentYear,
        lastSeenControllerId: regime.controllerId,
        storyChapter: existing.storyCompleted ? 3 : existing.storyChapter === 0 ? 1 : existing.storyChapter,
      }
    : createInitialPlanetRecord(
        targetPlanetId,
        planet?.name ?? targetPlanetId,
        regime.controllerId,
        state.currentYear,
        {
          standing: targetPlanetId === ws.homeworldPlanetId ? 20 : 0,
          yearsLived: 0,
          visits: 1,
          storyChapter: 1,
        }
      );

  if(offer&&existing?.arrivalOfferYear!==state.currentYear){
   updatedRecord.arrivalOfferYear=state.currentYear;
   updatedRecord.arrivalOfferVisit=alreadyLanded?0:updatedRecord.visits;
  }
  const pendingArrival =
    offer
      ? {...buildPendingWorldArrival(
          { ...state, worldStory: ws },
          targetPlanetId,
          isFirstVisit ? 'first_visit' : 'regime_change',
          prevControllerId,
          catalog
        ),episode:mintArrivalEpisode(state,targetPlanetId,updatedRecord.visits,regime.controllerId,isFirstVisit?'first_visit':'regime_change',prevControllerId)}
      : null;

  const registered=registeredResidenceId(state);
  const recorded=state.settlements?.owner===state.id&&state.settlements.year<=state.currentYear?state.settlements.residence.planet:undefined;
  const knownBirth=state.birthPlanetId??catalog?.planets.find(p=>p.name.toLowerCase()===state.homeworld?.trim().toLowerCase())?.id;
  const knownHome=registered??recorded??knownBirth;
  const isReturningHome = targetPlanetId === knownHome;
  const tier = getStandingTierForScore(updatedRecord.standing);
  const returnProse = isReturningHome
    ? `Coming home to ${updatedRecord.planetName}${registered?' (your registered residence)':''}, ${profile.sensoryFlavor} greets you like an old friend around ${primaryLandmark}.`
    : `Your ramp lowers onto ${updatedRecord.planetName}${registered&&targetPlanetId===knownBirth?' (your birthplace; your registered home remains elsewhere)':''} beside ${primaryLandmark}, where locals know you as a ${tier.label} amid ${profile.sensoryFlavor}.`;

  return {
    worldStory: {
      ...ws,
      worldRecords: {
        ...ws.worldRecords,
        [targetPlanetId]: updatedRecord,
      },
      pendingArrival,
    },
    triggeredVignette: Boolean(pendingArrival),
    returnProse,
    landmark: primaryLandmark,
    sensoryFlavor: profile.sensoryFlavor,
    visit: updatedRecord.visits,
    landingMorale: alreadyLanded?0:3,
  };
}

export type WorldArrivalView = Omit<PendingWorldArrival,'choices'> & {choices:(PendingWorldArrivalChoice&{ticket:MobilityChoiceTicket})[];recovery:boolean};
/** The only actionable view: never display or execute persisted choice payloads. */
export function getWorldArrivalView(state:CharacterState,catalog?:GameCatalog):WorldArrivalView|null {
 const p=state.worldStory?.pendingArrival;if(!p)return null;
 const actual=arrivalEpisode(state,p);
 const planet=resolvePlanetFromCatalog(state.currentPlanetId,catalog);
 const regime=assessWorldRegime(state,state.currentPlanetId,catalog);
 const valid=actual&&planet?.id===state.currentPlanetId&&sameArrivalController(actual.controller,regime.controllerId)&&state.alive&&!state.prison&&!state.frontier?.pendingTransit;
 const base=buildPendingWorldArrival(state,state.currentPlanetId,actual?.reason??'first_visit',actual?.priorController,catalog);
 const neutral:PendingWorldArrivalChoice={id:'arrival_continue',label:valid?'Continue without a local commitment':'Finish the old arrival safely',hint:'No cost, reward or new travel record',standingDelta:0,creditsDelta:0,moraleDelta:0,repDelta:0,heatDelta:0,outcomeText:'You continue from your actual current location.'};
 const key=actual?mobilityKey(actual):JSON.stringify(['arrival-recovery',state.id,mobilityRoute(state),state.eraId,state.currentYear,state.currentPlanetId]);
 const record=state.worldStory?.worldRecords?.[state.currentPlanetId];
 const repeat=!!valid&&record?.arrivalOfferYear===state.currentYear&&record.arrivalOfferVisit!==actual?.visit;
 const choices=valid&&!repeat?[...base.choices,neutral]:[neutral];
 return {...base,recovery:!valid,...(repeat?{introProse:base.introProse+' You have already received this year’s local arrival opportunity here.',checkpointNote:'This return records the changed circumstances only; another local arrival reward is unavailable this year.'}:{}),...(!valid?{introProse:'This arrival no longer matches the current life, time, world or lawful entry conditions. Your existing journey remains recorded. Continue without any additional effects.',checkpointNote:'No new journey or reward will be recorded.'}:{}),
  choices:choices.map(choice=>({...choice,ticket:{episode:key,choiceId:choice.id,terms:JSON.stringify([state.factionId,state.age,regime.controllerId,regime.frictionLevel,choice.costCredits??0,choice.statCheck??null,computeWorldChoiceChance(state,choice.statCheck),choice.standingDelta,choice.creditsDelta,choice.moraleDelta,choice.repDelta,choice.heatDelta])}}))};
}
/** Fixture/simulation helper intentionally selects the CURRENT view, never a previously displayed choice. */
export function resolveCurrentWorldArrivalChoice(state:CharacterState,choiceId:string,catalog?:GameCatalog,rng?:RngFn){
 const choice=getWorldArrivalView(state,catalog)?.choices.find(c=>c.id===choiceId);
 return choice?resolveWorldArrivalChoice(state,choice.ticket,catalog,rng):{state,success:false,message:'Invalid current arrival choice.'};
}

export function resolveWorldArrivalChoice(
  state: CharacterState,
  ticket: MobilityChoiceTicket,
  catalog?: GameCatalog,
  rng: RngFn = replayActionRng(state,"arrival:"+ticket?.choiceId)
): { state: CharacterState; success: boolean; message: string } {
  const pending=getWorldArrivalView(state,catalog);
  const choice=pending?.choices.find(c=>sameMobilityTicket(ticket,c.ticket));
  if(!pending||!choice)return {state,success:false,message:'This arrival option changed. Review the current arrival before choosing.'};
  if(choice.id==='arrival_continue'){
    return {state:{...state,worldStory:{...state.worldStory!,pendingArrival:null}},success:true,message:'Arrival closed. Your existing journey, location, resources and history are unchanged.'};
  }
  if(pending.recovery||!state.alive||state.prison)return {state,success:false,message:'Cannot make arrival decisions right now.'};
  const ws=ensureWorldStoryState(state,catalog);

  const cost = choice.costCredits ?? 0;
  if (cost > 0 && state.credits < cost) {
    return {
      state,
      success: false,
      message: `Need ${cost.toLocaleString()} credits to take that arrival option.`,
    };
  }

  const chance = computeWorldChoiceChance(state, choice.statCheck);
  const roll = rng() * 100;
  const passed = !choice.statCheck || roll < chance;

  const discounts = getCombinedWorldCostDiscounts(state, pending.planetId, catalog);
  const regime = assessWorldRegime(state, pending.planetId, catalog);
  const rawStandingDelta = passed ? choice.standingDelta : Math.max(2, Math.round(choice.standingDelta * 0.45));
  const boostedStandingDelta =
    rawStandingDelta > 0
      ? arrivalContacts(state,Math.round(rawStandingDelta * (1 + discounts.standingGainBonusPct / 100)))
      : rawStandingDelta;
  const creditsNet = (passed ? choice.creditsDelta : Math.round(choice.creditsDelta * 0.3)) - cost;
  const moraleDelta = passed ? choice.moraleDelta : Math.max(1, Math.round(choice.moraleDelta * 0.4));
  const repDelta = passed ? choice.repDelta : Math.max(0, Math.round(choice.repDelta * 0.4));
  const heatDelta = passed
    ? choice.heatDelta
    : choice.heatDelta < 0
    ? Math.round(choice.heatDelta * 0.25)
    : Math.round((choice.heatDelta + 4) * regime.heatGainModifier);

  const existingRecord = ws.worldRecords[pending.planetId];
  const nextStanding = clamp((existingRecord?.standing ?? 0) + boostedStandingDelta, -100, 100);
  const nextRecord: PlanetWorldRecord = {
    ...(existingRecord ??
      createInitialPlanetRecord(pending.planetId, pending.planetName, pending.controllerId, state.currentYear)),
    standing: nextStanding,
    lastSeenControllerId: pending.controllerId,
    storyChapter: existingRecord?.storyCompleted ? 3 : Math.max(1, existingRecord?.storyChapter ?? 1) as 0 | 1 | 2 | 3,
    lastVisitYear: state.currentYear,
    arrivalOfferYear:state.currentYear,arrivalOfferVisit:existingRecord?.visits??1,
  };

  // Personal balances are signed. A local choice may reduce debt only by
  // its actual quoted net; it must never silently forgive the remainder.
  const nextCredits = state.credits + creditsNet;
  const nextMorale = clamp((state.stats.morale ?? 50) + moraleDelta, 0, 100);
  const nextHeat = clamp((state.galactic_heat ?? 0) + heatDelta, 0, 100);
  const repTarget = pending.controllerId !== 'independent' ? pending.controllerId : state.factionId;
  const nextFactionRep = {
    ...state.factionRep,
    [repTarget]: clamp((state.factionRep[repTarget] ?? 0) + repDelta, -100, 100),
  };

  const tier = getStandingTierForScore(nextStanding);
  const outcomeBody = passed
    ? `${choice.outcomeText} Locals on ${pending.planetName} now regard you as a ${tier.label} (${nextStanding >= 0 ? `+${nextStanding}` : nextStanding} Standing).`
    : `Your approach at ${pending.landmark} hits minor friction, yet you still find your footing on ${pending.planetName} (${tier.label}, ${nextStanding >= 0 ? `+${nextStanding}` : nextStanding} Standing).`;

  const nextChronicle = appendChronicle(
    state.chronicle,
    {
      year: state.currentYear,
      age: state.age,
      type: 'life',
      title:
        pending.reason === 'regime_change'
          ? `New Regime on ${pending.planetName}`
          : `Touchdown on ${pending.planetName}`,
      body: outcomeBody,
    },
    makeChronicleId('world_arrival', state)
  );

  const nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    galactic_heat: nextHeat,
    factionRep: nextFactionRep,
    stats: {
      ...state.stats,
      morale: nextMorale,
    },
    worldStory: {
      ...ws,
      worldRecords: {
        ...ws.worldRecords,
        [pending.planetId]: nextRecord,
      },
      pendingArrival: null,
    },
    chronicle: nextChronicle,
  };

  return {
    state: nextState,
    success: true,
    message: outcomeBody,
  };
}
