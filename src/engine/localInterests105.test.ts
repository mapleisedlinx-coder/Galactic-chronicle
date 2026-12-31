import test from 'node:test';import assert from 'node:assert/strict';
import {BASE_CATALOG} from './catalog';
import {createLocalFileFetcher} from '../testing/catalogFetcher';
import {createCharacter,migrateCharacterState,hydrateCatalogForEra} from './engine';
import {getPlanetaryLivingAlmanac} from './daily/almanac';
import {setAnnualInterest,readAnnualInterest,readInterestMementos,getInterestContacts,shareAnnualInterest,practiceQuietInterest,getHobbyTracks,practiceHobby,getHobbyQuote} from './daily/hobbies';
import {pinUsualRoutine,getUsualRoutine,runUsualRoutine,celebrateActiveFestival,enjoyLocalPlanetaryMeal} from './daily/routines';
import {executeAnnualRoutine} from './annualRoutine';
import type {CharacterState,RelationshipRecord} from './types';

const catalog=await hydrateCatalogForEra(BASE_CATALOG,'reign_of_empire',{fetcher:createLocalFileFetcher()});
const make=()=>createCharacter(catalog,{name:'Local life',eraId:'reign_of_empire',speciesId:'human',factionId:'independent_civilian',startingAge:29,homeworld:'Corellia'},()=>.4);
const friend=(s:CharacterState):RelationshipRecord=>({id:'friend-known',name:'A real friend',affinity:60,role:'Friend',species:'human',age:30,currentPlanetId:s.currentPlanetId,alive:true});
const quietConfig={autoMedbay:false,autoFamilyCheckIn:false,autoWorkShift:false,autoTrainFocus:'none' as const,autoYouthFocus:false,autoHouseholdSteward:false,autoShipErrand:false,autoRacketCollect:false,autoMentorCheckIn:false};

test('Optional interest earns factual signed progress and one evidence-backed memento, no duplicate reward',()=>{
  const base={...make(),credits:-800,actionsRemaining:4};
  const s={...base,relationships:[friend(base)]};
  const chosen=setAnnualInterest(s,'holodramas',catalog);assert.equal(chosen.success,true,chosen.message);
  assert.equal(chosen.state.credits,s.credits);assert.equal(chosen.state.actionsRemaining,s.actionsRemaining);
  assert.equal(setAnnualInterest(chosen.state,'tinkering',catalog).success,false);
  const participant=getInterestContacts(chosen.state)[0];assert.equal(participant.id,'friend-known');
  assert.equal(shareAnnualInterest(chosen.state,'forged-contact',catalog).success,false);
  assert.equal(shareAnnualInterest(chosen.state,'',catalog).success,false);
  for(const stale of [{...chosen.state,currentPlanetId:'migrated-world'},{...chosen.state,relationships:[{...participant,alive:false}]},{...chosen.state,relationships:[{...participant,currentPlanetId:'migrated-world'}]},{...chosen.state,pendingEventId:'blocked'}]){
    assert.equal(shareAnnualInterest(stale,participant.id,catalog).success,false);
  }
  const done=shareAnnualInterest(chosen.state,participant.id,catalog);assert.equal(done.success,true);
  assert.equal(done.state.credits,-800);assert.equal(done.state.actionsRemaining,s.actionsRemaining-1);
  assert.equal(readAnnualInterest(done.state)?.status,'completed');
  const record=readInterestMementos(done.state);assert.equal(record.length,1);assert.equal(record[0].contactId,participant.id);
  assert.ok(done.state.chronicle.some(c=>c.id===record[0].evidenceId));
  assert.equal(practiceQuietInterest(done.state,catalog).success,false);
  const restored=migrateCharacterState(JSON.parse(JSON.stringify(done.state)));assert.ok(restored);
  assert.equal(readInterestMementos(restored).length,1);
  assert.equal(shareAnnualInterest(restored,participant.id,catalog).success,false);
  assert.equal(readInterestMementos({...restored,id:'another-life'}).length,0);
  assert.equal(readInterestMementos({...restored,chronicle:[],milestoneArchive:undefined}).length,0);
  assert.equal(readAnnualInterest({...restored,currentYear:restored.currentYear+1}),undefined);
});

test('Existing paid hobby completes a matching goal without changing its signed quote, and decline remains optional',()=>{
  const s={...make(),credits:5000,actionsRemaining:4};
  const track=getHobbyTracks(catalog).find(t=>t.id==='tinkering')!;
  const chosen=setAnnualInterest(s,track.id,catalog).state;
  const quote=getHobbyQuote(chosen,track);
  const done=practiceHobby(chosen,track.id,catalog,()=>0);
  assert.equal(done.success,true);assert.equal(done.state.credits-chosen.credits,quote.winNet);
  assert.equal(readAnnualInterest(done.state)?.status,'completed');assert.equal(readInterestMementos(done.state).length,1);
  const declined=setAnnualInterest(chosen,null,catalog);assert.equal(declined.success,true);
  assert.equal(readAnnualInterest(declined.state)?.status,'declined');assert.equal(readInterestMementos(declined.state).length,0);
  assert.equal(setAnnualInterest(declined.state,'holodramas',catalog).success,false);
});

test('Usual routine uses existing annual allowance, zero credits, owner safety and opt-out; Auto never purchases interest',()=>{
  const base={...make(),credits:-700,actionsRemaining:3,stats:{...make().stats,health:70}};
  const pinned=pinUsualRoutine(base,'rest',catalog);assert.equal(pinned.success,true);assert.equal(getUsualRoutine(pinned.state,catalog).status,'ready');
  const ran=runUsualRoutine(pinned.state,catalog);assert.equal(ran.success,true);assert.equal(ran.state.credits,base.credits);
  assert.equal(ran.state.actionsRemaining,base.actionsRemaining);assert.equal(getUsualRoutine(ran.state,catalog).status,'completed');
  assert.equal(runUsualRoutine(ran.state,catalog).success,false);
  const off=pinUsualRoutine(ran.state,null,catalog);assert.equal(off.success,true);assert.equal(getUsualRoutine(off.state,catalog).status,'off');
  const again=pinUsualRoutine(off.state,'rest',catalog);assert.equal(runUsualRoutine(again.state,catalog).success,false);
  const restored=migrateCharacterState(JSON.parse(JSON.stringify(ran.state)));assert.ok(restored);assert.equal(getUsualRoutine(restored,catalog).status,'completed');
  assert.equal(getUsualRoutine({...restored,id:'new-owner'},catalog).status,'off');
  for(const blocked of [{...pinned.state,pendingEventId:'waiting'},{...pinned.state,stats:{...pinned.state.stats,health:20}},{...pinned.state,alive:false}])
    assert.equal(runUsualRoutine(blocked,catalog).success,false);
  const goal=setAnnualInterest(base,'holodramas',catalog).state;
  const autoPin=pinUsualRoutine(goal,'interest_practice',catalog).state;
  const auto=executeAnnualRoutine(autoPin,catalog,quietConfig,()=>.3);
  assert.equal(auto.state.credits,base.credits);assert.equal(auto.state.actionsRemaining,base.actionsRemaining-1);
  assert.equal(readAnnualInterest(auto.state)?.status,'completed');assert.equal(readInterestMementos(auto.state).length,1);
  assert.equal(executeAnnualRoutine(auto.state,catalog,quietConfig).state.credits,base.credits);
  assert.equal(executeAnnualRoutine(base,catalog,quietConfig).stepsExecuted.length,0);
});

test('Unknown location refuses meal/festival; zero-fee actual festival preserves negative balance',()=>{
  const base={...make(),credits:-300};
  const missing={...base,currentPlanetId:'not-charted'};
  assert.equal(enjoyLocalPlanetaryMeal(missing,catalog).success,false);assert.equal(celebrateActiveFestival(missing,catalog).success,false);
  let fixture:CharacterState|undefined;
  for(const planet of catalog.planets){for(let year=0;year<12;year++){const s={...base,currentPlanetId:planet.id,homeworld:planet.name,currentYear:year};
    if(getPlanetaryLivingAlmanac(s,catalog).activeFestival?.cost===0){fixture=s;break;}}if(fixture)break;}
  assert.ok(fixture,'Expected a genuine free local calendar festival');
  const res=celebrateActiveFestival(fixture,catalog);assert.equal(res.success,true);assert.equal(res.state.credits,-300);
});
