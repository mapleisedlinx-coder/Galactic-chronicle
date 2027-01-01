import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra, makeSeededRng } from './testCatalog';
import { createCharacter, getAnnualSliceOfLifeScene, getPlanetaryLivingAlmanac, enjoyLocalPlanetaryMeal, resolveSliceOfLifeScene, advanceWorldStoryChapter, getActiveWorldStoryChapter, resolveCurrentWorldArrivalChoice, recordWorldArrivalOnTravel, resolveEventChoice, checkEventChoiceAvailable } from './engine';
import {logArrival} from './travelLog';
import { getVisibleEventChoices } from './simulation/eventSelection';
import { buildPendingWorldArrival, ageAppropriateWorldArrival } from './worldStoryEngine';
import { getUniversalCreditRiskEvents } from './creditSinks';
import type { CharacterState, EventData } from './types';

const c=buildCatalogForEra('clone_wars');
const base=createCharacter(c,{name:'Age QA',eraId:'clone_wars',speciesId:'human',startingAge:0},makeSeededRng(955));
const at=(age:number,planetId=base.currentPlanetId):CharacterState=>({...base,age,currentPlanetId:planetId,credits:100000,actionsRemaining:4,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingProceduralEvent:null});
const noRoll=()=>{throw Error('Rejected decision consumed randomness');};

test('Exact artisan sponsorship and every other planetary storyline are absent until 18 across the atlas',()=>{
  let checked=0,sponsorWorlds=0;
  for(const planet of c.planets){
    const adult=at(18,planet.id);
    const status=getActiveWorldStoryChapter(adult,c);
    assert.ok(status.chapter&&status.canAdvanceThisYear,planet.id);
    for(const choice of status.chapter.choices){
      for(let age=0;age<18;age++){
        const s=at(age,planet.id),offer=getActiveWorldStoryChapter(s,c);
        assert.equal(offer.chapter,null,planet.id+'/'+age);
        assert.equal(offer.canAdvanceThisYear,false);
        const result=advanceWorldStoryChapter(s,choice.id,c,noRoll);
        assert.equal(result.state,s);
        assert.equal(result.success,false);
        checked++;
      }
    }
    if(status.chapter.choices.some(choice=>choice.id.endsWith('_sponsor_pavilion'))){
      sponsorWorlds++;
      const res=advanceWorldStoryChapter(adult,status.chapter.choices.find(choice=>choice.id.endsWith('_sponsor_pavilion'))!.id,c,()=>0);
      assert.equal(res.success,true);
      assert.match(res.state.chronicle[0].body,/craftspeople|pavilion/i);
    }
    assert.equal(advanceWorldStoryChapter(adult,'not-a-choice',c,noRoll).state,adult);
  }
  assert.ok(sponsorWorlds>0);assert.ok(checked>=9000);
  console.log(`World age audit: ${checked} denied storyline choices across ${c.planets.length} worlds; sponsor route retained on ${sponsorWorlds} worlds.`);
});

test('Infants never receive independent arrival scenes; teens get lawful options and adult IDs cannot execute',()=>{
  const destination=c.planets.find(p=>p.id!==base.currentPlanetId)!.id;
  for(let age=0;age<16;age++){
    const s=at(age);
    assert.equal(recordWorldArrivalOnTravel(s,destination,c).triggeredVignette,false);
  }
  const adult=at(18),landed={...adult,currentPlanetId:destination};
  const actualArrival=recordWorldArrivalOnTravel(adult,destination,c).worldStory;
  // Genuine legacy display before the current ticket scheme; the owning landing record still matches.
  const arrival=buildPendingWorldArrival(adult,destination,'first_visit',undefined,c);
  for(const age of [0,2,15,16,17]){
    const s={...at(age,destination),worldStory:{...actualArrival,pendingArrival:arrival},expansionState:logArrival(at(age),destination,c)};
    const visible=ageAppropriateWorldArrival(s,arrival);
    assert.ok(visible.choices.every(x=>/^arrival_(guardian|youth_)/.test(x.id)&&!x.costCredits&&!x.creditsDelta));
    for(const choice of arrival.choices)assert.equal(resolveCurrentWorldArrivalChoice(s,choice.id,c,noRoll).state,s);
    const result=resolveCurrentWorldArrivalChoice(s,visible.choices[0].id,c,()=>0);
    assert.equal(result.success,true);assert.equal(result.state.credits,s.credits);
    assert.equal(result.state.worldStory?.pendingArrival,null);
  }
  const pending={...landed,worldStory:{...actualArrival,pendingArrival:arrival},expansionState:logArrival(adult,destination,c)};
  assert.equal(resolveCurrentWorldArrivalChoice(pending,'typo',c,noRoll).state,pending);
  assert.equal(resolveCurrentWorldArrivalChoice(pending,arrival.choices[0].id,c,()=>0).success,true);
  assert.equal(advanceWorldStoryChapter(pending,'sponsor_pavilion',c,noRoll).state,pending);
});

test('Fresh childhood scenes and meals use developmentally appropriate content across planets and ages',()=>{
  let scenes=0;
  for(const planet of c.planets)for(const age of [0,1,2,5,10,14,16,17]){
    const s=at(age,planet.id);
    const almanac=getPlanetaryLivingAlmanac(s,c);
    assert.doesNotMatch(almanac.localDish.name,/\b(ale|wine|spotchka|reserve|spirit|port|brew|caf|champagne|vintage|brandy|cider)\b/i);
    if(age<3){
      const daily=getAnnualSliceOfLifeScene(s,c);
      assert.ok(daily?.id.startsWith('scene_infant_'),planet.id+'/'+age);
      for(const choice of daily!.choices){
        const result=resolveSliceOfLifeScene(s,daily!.id,choice.id,c,noRoll);
        assert.equal(result.success,true);
        assert.equal(result.state.credits,s.credits);
        assert.equal(result.state.actionsRemaining,s.actionsRemaining);
      }
      assert.match(almanac.localDish.name,/Infant care/);scenes++;
    }
  }
  assert.equal(scenes,c.planets.length*3);
  const meal=enjoyLocalPlanetaryMeal(at(0,'coruscant'),c);
  assert.ok(meal.success);assert.match(meal.message,/household provided Infant care/i);
  assert.doesNotMatch(meal.message,/\b(cantina|ale|wine)\b/i);
  const adult=getPlanetaryLivingAlmanac(at(18,'coruscant'),c);
  assert.match(adult.localDish.name,/Spiced Ale/);
  const s={...at(17,'nar_shaddaa'),currentYear:1};
  const fair=getPlanetaryLivingAlmanac(s,c);
  if(fair.activeFestival?.id==='smugglers_moon_gala') assert.equal(fair.activeFestival.name,'Promenade Daytime Fair');
});

test('All era-event age-restricted choices are omitted from prompts, with eligible siblings retained',()=>{
  let denied=0;
  for(const era of BASE_CATALOG.eras){
    const catalog=buildCatalogForEra(era.id);
    for(const event of [...catalog.events,...getUniversalCreditRiskEvents()]) for(const age of [0,2,6,12,14,16,17,18]){
      const s={...at(age),eraId:era.id,pendingEventId:event.id,pendingProceduralEvent:event};
      const visible=getVisibleEventChoices(s,event,catalog);
      for(const choice of event.choices){
        const result=checkEventChoiceAvailable(s,choice,catalog,event);
        if(result.reasons.some(r=>/^Requires Age |^Event is only available at Ages /.test(r))){
          assert.ok(!visible.includes(choice),event.id+'/'+choice.id+'/'+age);denied++;
        } else assert.ok(visible.includes(choice),event.id+'/'+choice.id+'/'+age);
      }
    }
  }
  assert.ok(denied>5000);
  const event=getUniversalCreditRiskEvents().find(e=>e.id==='univ_child_pitdroid_wager') as EventData;
  const s={...at(13),pendingEventId:event.id,pendingProceduralEvent:event};
  assert.deepEqual(getVisibleEventChoices(s,event,c).map(x=>x.id),['pay_cover_and_leave']);
  assert.equal(resolveEventChoice(s,'wager_on_underdog',c,noRoll).state,s);
  const leave=resolveEventChoice(s,'pay_cover_and_leave',c,()=>0);
  assert.equal(leave.success,true);assert.equal(leave.state.credits,s.credits);
});


test('Freight boards omit unreachable worlds and age-ineligible cargo before suggesting an offer',async()=>{
  const {getAvailableSmugglingContracts,acceptSmugglingContract}=await import('./frontier/smuggling');
  assert.deepEqual(getAvailableSmugglingContracts(at(0),c),[]);
  for(let i=0;i<100;i++){
    const s={...at(16),id:'cargo-age-audit-'+i,ownedStarshipIds:[]};
    const offers=getAvailableSmugglingContracts(s,c);
    assert.ok(offers.length>0);
    for(const offer of offers){
      assert.equal(offer.isContraband,false);
      assert.ok(!c.planets.find(p=>p.id===offer.destinationPlanetId)!.region.toLowerCase().includes('unknown'));
    }
    const inaccessible=c.planets.find(p=>p.region.toLowerCase().includes('unknown'))!;
    const stale={...offers[0],destinationPlanetId:inaccessible.id};
    assert.equal(acceptSmugglingContract(s,stale,c).state,s);
  }
});
