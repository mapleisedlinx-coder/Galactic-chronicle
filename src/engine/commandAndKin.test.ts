import {withFixtureCareerProof} from '../testing/careerProofFixture';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OrbitalSky } from '../components/OrbitalSky';
import { applyForJob, createCharacter, getQuickTravelSummary, getTravelCost, migrateCharacterState, promoteCharacter } from './engine';
import { answerDispatch, commissionLock, dispatchOffer, latestPromotion, navigatorChoice, passage, signCommission } from './commandAndKin';
import { act, orders } from './frontlines';
import { createHeirFromDynastyVault } from './galacticExpansion';
import { recordWorldArrivalOnTravel, resolveCurrentWorldArrivalChoice } from './worldStoryEngine';
import { buildCatalogForEra } from './testCatalog';
import type { CharacterState as Life } from './types';

const c=buildCatalogForEra('clone_wars');
const faction=c.factions.find(f=>f.id==='galactic_republic')!;
const reload=(s:Life)=>migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
function start(): Life {
  const s=createCharacter(c,{name:'Ari Vale',speciesId:'human',startingAge:26,startingYear:-22,
    eraId:'clone_wars',factionId:faction.id,homeworld:'Coruscant'},()=>.55);
  return {...s,credits:10000,actionsRemaining:4,factionRep:{...s.factionRep,[faction.id]:0}};
}

test('a previous favor or betrayal tips the next offer after a two-year wait',()=>{
  const s=start();
  assert.equal(dispatchOffer(s,faction).kind,'neutral');
  for(const answer of ['favor','betrayal'] as const) {
    const next=reload(answerDispatch(s,c,faction.id,answer));
    assert.equal(next.actionsRemaining,s.actionsRemaining-1);
    assert.equal(next.credits,s.credits+(answer==='favor'?450:900));
    assert.equal(next.factionRep[faction.id],answer==='favor'?15:-20);
    assert.equal(next.dispatches?.[0].answer,answer);
    assert.match(dispatchOffer(next,faction).lock,/per year/);
    assert.equal(answerDispatch(next,c,faction.id,answer),next);
    assert.match(dispatchOffer({...next,currentYear:s.currentYear+1},faction).lock,/next year/);
    const after={...next,currentYear:s.currentYear+2,factionRep:{[faction.id]:answer==='favor'?5:-5}};
    assert.equal(dispatchOffer({...after,dispatches:[]},faction).kind,'neutral');
    const offer=dispatchOffer(after,faction);
    assert.equal(offer.kind,answer==='favor'?'trusted':'hostile');
    assert.equal(offer.lock,'');
    const result=answerDispatch(after,c,faction.id,'favor');
    assert.equal(result.credits-after.credits,answer==='favor'?1200:-250);
    assert.equal(result.dispatches?.length,1);
    if(answer==='betrayal'){
      const broke={...after,credits:249};
      assert.equal(answerDispatch(broke,c,faction.id,'favor'),broke);
    }
  }
  for(const held of [{...s,actionsRemaining:0},{...s,age:15},{...s,pendingEventId:'later'}])
    assert.equal(answerDispatch(held,c,faction.id,'favor'),held);
  assert.equal(answerDispatch(s,c,'unknown','favor'),s);
});

test('one promotion save branches into distinct permanent service specialties',()=>{
  const s=start();
  const hired=applyForJob({...s,stats:{health:95,morale:95,charisma:95,intellect:95,combat:95},
    factionRep:{...s.factionRep,galactic_republic:95}},'cw_rep_navy_cadet',c);
  assert.ok(hired.success,hired.message);
  assert.match(commissionLock(hired.state,c.jobs.find(j=>j.id===hired.state.currentJobId)),/first promotion/);
  const promotion=promoteCharacter(withFixtureCareerProof({...hired.state,yearsInCurrentJob:10,promotionMerit:100},3,c),c,'cw_rep_navy_ensign');
  assert.ok(promotion.success,promotion.message);
  const base=reload(promotion.state);
  const job=c.jobs.find(j=>j.id===base.currentJobId)!;
  assert.equal(latestPromotion(base)?.title,job.title);
  assert.equal(commissionLock(base,job),'');
  // Scenario captains start in a post with no earlier employment record.
  const captain=reload({...base,careerHistory:base.careerHistory.slice(-1)});
  assert.equal(commissionLock(captain,job),'');
  assert.equal(signCommission(captain,'field',job).commission,'field');
  const legacy=reload({...base,careerHistory:base.careerHistory.map(({promoted,...entry})=>entry)});
  assert.equal(latestPromotion(legacy)?.title,job.title);
  assert.equal(latestPromotion({...legacy,careerHistory:legacy.careerHistory.slice(-1)}),undefined);
  const field=reload(signCommission(base,'field',job));
  const logistics=reload(signCommission(base,'logistics',job));
  assert.equal(field.commission,'field');
  assert.equal(logistics.commission,'logistics');
  assert.equal(signCommission(field,'logistics',job),field);
  const [a,b]=[field,logistics].map(v=>orders(v,c,'space','sol')[0]);
  assert.equal(a.attack,b.attack+4);
  assert.equal(a.deployment.rewardMerit,b.deployment.rewardMerit+3);
  assert.equal(act(field,c,'sol','supply').credits,base.credits-150);
  assert.equal(act(logistics,c,'sol','supply').credits,base.credits-100);
});

test('Navigator is optional, reduces fares and arrival standing and never stacks across three heirs',()=>{
  let parent=start();
  assert.equal(navigatorChoice(parent,true),parent);
  function arrive(s:Life) {
    const {worldStory}=recordWorldArrivalOnTravel(s,'tatooine',c);
    const result=resolveCurrentWorldArrivalChoice({...s,currentPlanetId:'tatooine',worldStory},worldStory.pendingArrival!.choices[0].id,c,()=>.1);
    assert.ok(result.success);
    return result.state.worldStory!.worldRecords.tatooine.standing;
  }
  const preview=(s:Life)=>getQuickTravelSummary(s,c).entries.find(v=>v.planet.id==='tatooine')!.fare;
  for(let i=1;i<=3;i++) {
    const heir=reload(createHeirFromDynastyVault({...parent,age:40,commission:'field'},c,'Ari'+i));
    assert.equal(heir.familyTrait,'offered');
    assert.equal(heir.commission,undefined);
    assert.equal(passage(heir),1);
    const solo=reload(navigatorChoice(heir,false));
    const pilot=reload(navigatorChoice(heir,true));
    assert.equal(navigatorChoice(solo,true),solo);
    assert.equal(navigatorChoice(pilot,false),pilot);
    assert.equal(passage(pilot),.9);
    assert.equal(passage(solo),1);
    assert.equal(preview(solo),preview(heir));
    assert.ok(Math.abs(preview(pilot)-preview(solo)*.9)<1);
    assert.equal(preview(pilot),getTravelCost(pilot,'tatooine',c));
    assert.ok(getTravelCost(pilot,'tatooine',c)<getTravelCost(solo,'tatooine',c));
    if(i===1) {
      assert.ok(arrive(solo)>1);
      assert.equal(arrive(pilot),Math.floor(arrive(solo)*.75));
    }
    parent=i===2?solo:pilot;
  }
});

test('star ports have stable scenery, four station profiles and four palettes',()=>{
  const sky=(system:string)=>renderToStaticMarkup(createElement(OrbitalSky,{system}));
  const scenes=c.planets!.map(p=>sky(p.id));
  assert.equal(sky('coruscant'),sky('coruscant'));
  for(const profile of ['wheel','spire','drydock','relay']) assert.ok(scenes.some(v=>v.includes('data-profile="'+profile+'"')));
  assert.equal(new Set(scenes.map(v=>v.match(/stop-color="([^"]+)"/)?.[1])).size,4);
});

test('expanded intelligence and engineering specialties and allied/embargoed faction bands persist across reload',()=>{
  const s=start();
  const allied=dispatchOffer({...s,factionRep:{[faction.id]:65}},faction);
  const embargoed=dispatchOffer({...s,factionRep:{[faction.id]:-65}},faction);
  assert.equal(allied.kind,'allied');
  assert.equal(embargoed.kind,'embargoed');
  const hired=applyForJob({...s,stats:{health:95,morale:95,charisma:95,intellect:95,combat:95},
    factionRep:{...s.factionRep,galactic_republic:95}},'cw_rep_navy_cadet',c);
  const promotion=promoteCharacter(withFixtureCareerProof({...hired.state,yearsInCurrentJob:10,promotionMerit:100},3,c),c,'cw_rep_navy_ensign');
  const base=reload(promotion.state);
  const job=c.jobs.find(j=>j.id===base.currentJobId)!;
  const intel=reload(signCommission(base,'intelligence',job));
  const eng=reload(signCommission(base,'engineering',job));
  assert.equal(intel.commission,'intelligence');
  assert.equal(eng.commission,'engineering');
  assert.equal(signCommission(intel,'engineering',job),intel);
  assert.equal(dispatchOffer(intel,faction).score,dispatchOffer(base,faction).score+15);
  assert.equal(orders(eng,c,'space','sol')[0].attack,orders(base,c,'space','sol')[0].attack+2);
  const savedAllied=reload(answerDispatch({...s,factionRep:{[faction.id]:65}},c,faction.id,'favor'));
  assert.equal(savedAllied.dispatches?.[0].encounter,'allied');
});
