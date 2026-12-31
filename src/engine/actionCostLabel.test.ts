import {getTravelCost} from './simulation/travel';
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { actionCostLabel } from './actionCostLabel';
import { BASE_CATALOG } from './catalog';
import { createCharacter, performLifeActivity, performActivity, applyMinigameOutcome, enjoyLocalPlanetaryMeal, initiateHyperspaceVoyage, resolveCurrentWorldArrivalChoice } from './engine';
import { createEmptyAnnualApLedger } from './actionPoints';
import { performFamilyCheckIn } from './tacticalFeedback';
import { performSpeciesHeritageAction } from './personal/heritage';
import { takeMentalWellnessAction } from './personal/wellbeing';
import { performAdultActivity } from './personal/leisure';
import { executeUnderworldHustle } from './underworldRackets';
import { fieldGuide, explore } from './horizons';
import type { ActivityData, CharacterState, GameCatalog, PlanetData } from './types';

const c: GameCatalog={...BASE_CATALOG,planets:JSON.parse(readFileSync('public/data/planets.json','utf8')) as PlanetData[],
  activities:JSON.parse(readFileSync('public/data/activities.json','utf8')) as ActivityData[]};
function start(age=24):CharacterState{
  return {...createCharacter(c,{name:'Cost witness',speciesId:'human',eraId:'clone_wars',factionId:'galactic_republic',startingAge:age},()=>.5),
    actionsRemaining:4,maxActionsPerYear:4,credits:20000,currentYear:-222,currentPlanetId:'coruscant',
    pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,annualApLedger:createEmptyAnnualApLedger()};
}

test('Free requires both credit and AP cost to be zero; Sandbox only waives AP',()=>{
  const s=start();
  assert.equal(actionCostLabel(s,0,0),'Free · 0 cr · 0 AP');
  assert.equal(actionCostLabel(s,1,0),'0 cr · 1 AP');
  assert.equal(actionCostLabel(s,0,180),'180 cr · 0 AP');
  assert.equal(actionCostLabel(s,1,180),'180 cr · 1 AP');
  const unlimited={sandboxRules:{unlimitedActions:true}} as Pick<CharacterState,'sandboxRules'>;
  assert.equal(actionCostLabel(unlimited,1,0),'Free · 0 cr · 0 AP');
  assert.equal(actionCostLabel(unlimited,1,180),'180 cr · 0 AP');
});

test('Zero-credit childhood activities and minigames still charge 1 AP in normal play',()=>{
  const child=start(6);
  const a=c.life.activities.find(a=>a.id==='youth_sector_school')!;
  assert.equal(a.cost,0);
  assert.equal(actionCostLabel(child,1,a.cost),'0 cr · 1 AP');
  const performed=performLifeActivity(child,a.id,c,()=>.9);
  assert.ok(performed.success);
  assert.equal(performed.state.credits,child.credits);
  assert.equal(performed.state.actionsRemaining,child.actionsRemaining-1);
  const m=c.minigames.funMinigames.find(m=>m.id==='fun_dejarik')!;
  assert.equal(m.cost,0);
  const outcome=applyMinigameOutcome(child,{mode:'fun',id:m.id,title:m.name,won:false,score:50},c,()=>.9);
  assert.ok(outcome.success);
  assert.equal(outcome.state.credits,child.credits);
  assert.equal(outcome.state.actionsRemaining,child.actionsRemaining-1);
});

test('Genuine 0 cr and 0 AP activities and family check-ins work once per year at zero AP',()=>{
  const adult={...start(),actionsRemaining:0,credits:0,
    relationships:[{id:'parent',name:'Parent',species:'Human',role:'Parent',age:50,affinity:80}]};
  const check=performFamilyCheckIn(adult);
  assert.ok(check.success);
  assert.equal(check.state.credits,0); assert.equal(check.state.actionsRemaining,0);
  assert.equal(performFamilyCheckIn(check.state).success,false);
  const stroll=performActivity(adult,'act_civic_botanical_stroll',c,()=>.9,{deferSave:true});
  assert.ok(stroll.success);
  assert.equal(stroll.state.credits,0); assert.equal(stroll.state.actionsRemaining,0);
  assert.equal(performActivity(stroll.state,'act_civic_botanical_stroll',c,()=>.9,{deferSave:true}).outcome,'blocked');
  const heritage=performSpeciesHeritageAction(adult,'human_frontier_grit');
  assert.ok(heritage.ok); assert.equal(heritage.state.credits,0);assert.equal(heritage.state.actionsRemaining,0);
  assert.equal(performSpeciesHeritageAction(heritage.state,'human_frontier_grit').ok,false);
  const wellness=takeMentalWellnessAction(adult,'temple_meditation');
  assert.ok(wellness.ok); assert.equal(wellness.state.credits,0);assert.equal(wellness.state.actionsRemaining,0);
  assert.equal(takeMentalWellnessAction(wellness.state,'temple_meditation').ok,false);
  const outing=performAdultActivity(adult,'back_alley_cantina_brawl',()=>.9);
  assert.ok(outing.ok);assert.equal(outing.state.credits,0);assert.equal(outing.state.actionsRemaining,0);
  assert.equal(performAdultActivity(outing.state,'back_alley_cantina_brawl',()=>.9).ok,false);
  const hustle=executeUnderworldHustle(adult,'hustle_flash_drop',()=>.9);
  assert.ok(hustle.success);assert.ok(hustle.state.credits>=0);assert.equal(hustle.state.actionsRemaining,0);
  assert.equal(executeUnderworldHustle(hustle.state,'hustle_flash_drop',()=>.9).success,false);
});

test('Festival guide waives credit fee only: Horizons visits still use 1 AP',()=>{
  const s=start();
  const g=fieldGuide(s,c)!;
  assert.ok(g.festival);
  const ticket=g.options.find(o=>o.ticket.action==='meet')!.ticket;
  const visit=explore(s,c,ticket,()=>.9);
  assert.equal(visit.credits,s.credits);
  assert.equal(visit.actionsRemaining,s.actionsRemaining-1);
  assert.strictEqual(explore({...s,actionsRemaining:0},c,ticket,()=>.9).credits,s.credits);
  assert.strictEqual(explore(visit,c,ticket,()=>.9),visit);
});

test('Annual meal and first voyage use 0 AP but charge credits; additional voyage uses 1 AP',()=>{
  const s=start();
  const meal=enjoyLocalPlanetaryMeal(s,c);
  assert.ok(meal.success);
  assert.equal(meal.state.actionsRemaining,s.actionsRemaining);
  assert.ok(meal.state.credits<s.credits);
  assert.doesNotMatch(meal.message,/free/i);
  assert.equal(enjoyLocalPlanetaryMeal(meal.state,c).success,false);
  const dest=c.planets.find(p=>p.id!==s.currentPlanetId)!;
  const jump=initiateHyperspaceVoyage(s,dest.id,getTravelCost(s,dest.id,c),'safe_core',c,()=>.99);
  assert.ok(jump.success,jump.message);
  assert.equal(jump.state.actionsRemaining,s.actionsRemaining);
  assert.ok(jump.state.credits<s.credits);
  assert.doesNotMatch(jump.message,/free/i);
  const pending=jump.state.worldStory?.pendingArrival;
  assert.ok(pending,'first visit creates a mandatory arrival decision');
  const blocked=initiateHyperspaceVoyage(jump.state,s.currentPlanetId,getTravelCost(jump.state,s.currentPlanetId,c),'safe_core',c,()=>.99);
  assert.equal(blocked.success,false); assert.strictEqual(blocked.state,jump.state);
  const arrival=resolveCurrentWorldArrivalChoice(jump.state,pending.choices[0].id,c,()=>.99);
  assert.ok(arrival.success,arrival.message);
  assert.equal(arrival.state.actionsRemaining,jump.state.actionsRemaining);
  const jump2=initiateHyperspaceVoyage(arrival.state,s.currentPlanetId,getTravelCost(arrival.state,s.currentPlanetId,c),'safe_core',c,()=>.99);
  assert.ok(jump2.success,jump2.message);
  assert.equal(jump2.state.actionsRemaining,s.actionsRemaining-1);
  assert.ok(jump2.state.credits<arrival.state.credits);
});
