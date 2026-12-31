import { clampInteger as clamp } from '../limits';
import { canTakeFreeRoutine, markFreeRoutineUsed } from '../actionPoints';
import { smallOption, takeSmallAction } from '../yearChoices';
import {isPeer,historyFor} from '../sharedLife';
import {canVisit} from '../closeTies';
import { performFamilyCheckIn } from './familyCheckIn';
import { getQuietInterestBlock, localLeisureBlock, practiceQuietInterest, publicClubBlock } from './interest';
import type { UsualRoutineId } from '../model/lore';
import { enforceAttributeHardCaps } from '../statGrowth';
import type { CharacterState, DailyRoutineDef, DailyRoutineId, GameCatalog } from '../types';
import { getCombinedWorldCostDiscounts } from '../worldStoryEngine';
import { AGE_GATES, isRoutineAllowedForAge } from '../ageAndRoleGates';
import { makeChronicle } from '../chronicle/entries';
import { ensureDailyLifeState, getDailyLifeData, getPlanetaryLivingAlmanac } from './almanac';

export function getDailyRoutines(catalog?: GameCatalog): DailyRoutineDef[] {
  return getDailyLifeData(catalog)?.routines ?? [];
}

export function selectDailyRoutine(
  state: CharacterState,
  routineId: DailyRoutineId,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  const routines = getDailyRoutines(catalog);
  const found = routines.find((r) => r.id === routineId);
  if (!found) {
    return { state, success: false, message: 'Routine not found.' };
  }
  if (!isRoutineAllowedForAge(found, state.age)) {
    const min = found.minAge ?? 0;
    const max = found.maxAge ?? 999;
    const msg =
      state.age < min
        ? `${found.name} requires Age ${min}+.`
        : `${found.name} is a childhood routine (Ages ${min}–${max}).`;
    return { state, success: false, message: msg };
  }
  const daily = ensureDailyLifeState(state);
  if (daily.routineId === routineId) {
    return { state, success: true, message: `Already living by the ${found.name} routine.` };
  }
  return {
    state: {
      ...state,
      dailyLife: {
        ...daily,
        routineId,
      },
    },
    success: true,
    message: `Daily rhythm set to ${found.name} (${found.annualEffectSummary}).`,
  };
}

export function applyAnnualDailyRoutineEffects(
  state: CharacterState,
  catalog?: GameCatalog
): { state: CharacterState; routineSummary: string | null } {
  if (!state.alive || state.prison) return { state, routineSummary: null };
  const daily = ensureDailyLifeState(state);
  const routine = getDailyRoutines(catalog).find((r) => r.id === daily.routineId);
  if (!routine) return { state, routineSummary: null };

  const d = routine.annualDeltas;
  const nextStats = { ...state.stats };
  let credits = state.credits;
  let forceLevel = state.forceLevel;

  if (d.health) nextStats.health = clamp(nextStats.health + d.health, 1, 100);
  if (d.morale) nextStats.morale = clamp(nextStats.morale + d.morale, 0, 100);
  if (d.intellect) nextStats.intellect = clamp(nextStats.intellect + d.intellect, 0, 100);
  if (d.charisma) nextStats.charisma = clamp(nextStats.charisma + d.charisma, 0, 100);
  if (d.credits) credits += d.credits;
  if (d.forceIfSensitive && state.forceSensitive) {
    forceLevel = clamp(forceLevel + d.forceIfSensitive, 0, 100);
  }

  return {
    state: enforceAttributeHardCaps({
      ...state,
      stats: nextStats,
      credits,
      forceLevel,
    }),
    routineSummary: `${routine.name}: ${routine.annualEffectSummary}`,
  };
}

export function enjoyLocalPlanetaryMeal(
  state: CharacterState,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot use the local meal routine right now.' };
  }
  if(catalog?.planets.length&&!catalog.planets.some(p=>p.id===state.currentPlanetId))return {state,success:false,message:'Current location is not charted.'};
  const daily = ensureDailyLifeState(state);
  const mealCheck = canTakeFreeRoutine(state, 'meal');
  if (!mealCheck.allowed || daily.lastMealYear === state.currentYear) {
    return {
      state,
      success: false,
      message: mealCheck.message ?? 'You already enjoyed your signature local meal this year.',
    };
  }
  const almanac = getPlanetaryLivingAlmanac(state, catalog);
  const dish = almanac.localDish;
  const isChildFamilyMeal = state.age < AGE_GATES.ADULT_LOCAL_LEISURE;
  const worldDiscounts = getCombinedWorldCostDiscounts(state, state.currentPlanetId, catalog);
  const mealDiscountPct = worldDiscounts.mealDiscountPct ?? 0;
  const cost = dish.price;

  if (cost > 0 && state.credits < cost) {
    return {
      state,
      success: false,
      message: `Need ${cost} cr for ${dish.name}.`,
    };
  }

  const nextStats = {
    ...state.stats,
    health: clamp(state.stats.health + dish.healthDelta, 1, 100),
    morale: clamp(state.stats.morale + dish.moraleDelta, 0, 100),
  };
  const regularNote = mealDiscountPct > 0 ? ` (${mealDiscountPct}% local-standing discount)` : '';
  const body = isChildFamilyMeal
    ? `Your household provided ${dish.name} on ${almanac.planetName} (-${cost} cr${regularNote}, +${dish.healthDelta} Health, +${dish.moraleDelta} Morale).`
    : `Stopped by ${almanac.cantinaName} on ${almanac.planetName} for ${dish.name} (-${cost} cr${regularNote}, +${dish.healthDelta} Health, +${dish.moraleDelta} Morale).`;
  const title = isChildFamilyMeal
    ? `Family Table: ${dish.name}`
    : `Local Table: ${almanac.cantinaName}`;

  const marked = markFreeRoutineUsed(
    enforceAttributeHardCaps({
      ...state,
      credits: state.credits - cost,
      stats: nextStats,
      dailyLife: {
        ...daily,
        lastMealYear: state.currentYear,
      },
      chronicle: [
        makeChronicle(state, 'local_meal', 'life', title, body),
        ...state.chronicle,
      ],
    }),
    'meal'
  );
  return {
    state: marked,
    success: true,
    message: `${body} (Annual Meal · 0 AP)`,
  };
}

export function celebrateActiveFestival(
  state: CharacterState,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Unable to attend public festivals right now.' };
  }
  if(catalog?.planets.length&&!catalog.planets.some(p=>p.id===state.currentPlanetId))return {state,success:false,message:'Current location is not charted.'};
  const daily = ensureDailyLifeState(state);
  if (daily.lastFestivalYear === state.currentYear) {
    return { state, success: false, message: 'You already celebrated this year’s planetary festival.' };
  }
  const almanac = getPlanetaryLivingAlmanac(state, catalog);
  const festival = almanac.activeFestival;
  if (!festival) {
    return { state, success: false, message: almanac.festivalLockReason??'No major planetary festival is active this cycle.' };
  }
  const isChildFamilyOuting = state.age < AGE_GATES.ADULT_LOCAL_LEISURE;
  const cost = festival.cost;

  if (cost > 0 && state.credits < cost) {
    return { state, success: false, message: `Need ${cost} cr to join ${festival.name}.` };
  }

  const nextRelationships = state.relationships.map((rel) =>
    rel.alive!==false&&!rel.detained&&rel.currentPlanetId === state.currentPlanetId
      ? { ...rel, affinity: clamp(rel.affinity + festival.affinityDelta, 0, 100) }
      : rel
  );

  const nextStats = {
    ...state.stats,
    morale: clamp(state.stats.morale + festival.moraleDelta, 0, 100),
    charisma: clamp(state.stats.charisma + 2, 0, 100),
  };

  const body = isChildFamilyOuting
    ? `Attended the daytime ${festival.name} family outing on ${almanac.planetName} with loved ones (-${cost} cr, +${festival.moraleDelta} Morale, +2 Charisma, +${festival.affinityDelta} family bonds).`
    : `Celebrated ${festival.name} across ${almanac.planetName} with local music, food stalls, and loved ones (-${cost} cr, +${festival.moraleDelta} Morale, +2 Charisma, +${festival.affinityDelta} local bonds).`;

  return {
    state: enforceAttributeHardCaps({
      ...state,
      credits: state.credits - cost,
      stats: nextStats,
      relationships: nextRelationships,
      dailyLife: {
        ...daily,
        lastFestivalYear: state.currentYear,
      },
      chronicle: [
        makeChronicle(state, 'festival', 'life', `${festival.name} on ${almanac.planetName}`, body),
        ...state.chronicle,
      ],
    }),
    success: true,
    message: body,
  };
}


export const USUAL_ROUTINES: ReadonlyArray<{id:UsualRoutineId;label:string;ap:0|1}> = [
  {id:'rest',label:'Rest at home',ap:0},
  {id:'club',label:'Community strategy club',ap:0},
  {id:'family_checkin',label:'Family holo-check-in',ap:0},
  {id:'interest_practice',label:'Quiet interest practice',ap:1},
];
function routineBlock(state:CharacterState,id:UsualRoutineId,catalog:GameCatalog):string|undefined {
  const block=localLeisureBlock(state);if(block)return block;
  if(id==='rest')return smallOption(state,'rest').lock||undefined;
  if(id==='club'){
    const peer=state.relationships.find(r=>isPeer(r)&&canVisit(r)&&!historyFor(state,r).estranged);
    if(peer&&peer.currentPlanetId!==state.currentPlanetId)return 'Club participant location is not confirmed here.';
    return publicClubBlock(state,catalog)||smallOption(state,'club').lock||undefined;
  }
  if(id==='family_checkin'){
    const living=state.relationships.filter(p=>p.alive!==false);
    if(!living.length||living.some(p=>p.detained))return 'No safe family check-in currently available.';
    const allowance=canTakeFreeRoutine(state,'check_in');
    return allowance.allowed?undefined:allowance.message??'Check-in already used this year.';
  }
  if(id==='interest_practice')return getQuietInterestBlock(state,catalog);
  return 'Unknown routine.';
}
export function getUsualRoutineOptions(state:CharacterState,catalog:GameCatalog) {
  return USUAL_ROUTINES.map(o=>{
    const reason=routineBlock(state,o.id,catalog);
    return {...o,reason,pinAllowed:!reason||['Health is full','Done this year','Needs 1 AP.'].includes(reason),cost:0 as const};
  });
}
export function getUsualRoutine(state:CharacterState,catalog:GameCatalog) {
  const p=ensureDailyLifeState(state).usualRoutine;
  const option=USUAL_ROUTINES.find(o=>o.id===p?.routineId);
  if(!option)return {routineId:null,lastRunYear:p?.lastRunYear,recap:p?.recap,status:'off' as const,reason:undefined};
  const used=p?.lastRunYear===state.currentYear, reason=used?'Already completed this year.':routineBlock(state,option.id,catalog);
  return {routineId:option.id,label:option.label,ap:option.ap,lastRunYear:p?.lastRunYear,recap:p?.recap,
    status:used?'completed' as const:reason?'suspended' as const:'ready' as const,reason};
}
export function pinUsualRoutine(state:CharacterState,routineId:UsualRoutineId|null,catalog:GameCatalog) {
  const daily=ensureDailyLifeState(state);
  if(routineId!==null){
    if(!USUAL_ROUTINES.some(o=>o.id===routineId))return {state,success:false,message:'Unknown routine.'};
    const reason=routineBlock(state,routineId,catalog);
    // A useful habit may be chosen before it is needed (full health, annual free action already spent).
    if(reason&&!['Health is full','Done this year','Needs 1 AP.'].includes(reason))
      return {state,success:false,message:reason};
  }
  return {state:{...state,dailyLife:{...daily,usualRoutine:{...daily.usualRoutine,ownerId:state.id,routineId}}},
    success:true,message:routineId?'Usual routine pinned: 0 cr. Only runs when eligible; opt out anytime.':'Usual routine switched off.'};
}
export function runUsualRoutine(state:CharacterState,catalog:GameCatalog) {
  const view=getUsualRoutine(state,catalog);
  if(view.status!=='ready'||!view.routineId)return {state,success:false,message:view.reason??'No usual routine pinned.'};
  const id=view.routineId;
  const result=id==='rest'?takeSmallAction(state,'rest'):id==='club'?takeSmallAction(state,'club'):
    id==='family_checkin'?performFamilyCheckIn(state):practiceQuietInterest(state,catalog);
  if(!result.success)return result;
  // Never commit a routine whose underlying implementation unexpectedly changes credits.
  if(result.state.credits!==state.credits)return {state,success:false,message:'Routine paused: cost requires your personal decision.'};
  const daily=ensureDailyLifeState(result.state);
  const recap=result.message.slice(0,400);
  return {state:{...result.state,dailyLife:{...daily,usualRoutine:{ownerId:state.id,routineId:id,lastRunYear:state.currentYear,recap}}},
    success:true,message:recap};
}
