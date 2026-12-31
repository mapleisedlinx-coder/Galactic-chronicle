import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BASE_CATALOG } from './catalog';
import {buildCatalogForEra} from './testCatalog';
import { createCharacter, interactWithRelationship } from './engine';
import {
  buyOrLeaseProperty, hostHouseholdActivity, installHomeFurnishing,
  sellOrTerminateProperty, setPrimaryResidence, togglePropertyRentalMode, toggleRealEstateSteward,
} from './realEstateHousehold';
import { sellAsset } from './simulation/assets';
import { relationshipOffer } from './yearChoices';
import { romanceReady } from './people/personality';
import { divorceSpouse } from './personal/family';
import { declareCandidacy, runCampaignAction, withdrawFromCampaign } from './elections/campaign';
import { resolveElectionDay } from './elections/results';
import { resolveElectionRegimeMode, getElectionCatalog } from './elections/rules';
import type { CharacterState, RelationshipRecord } from './types';

const c = BASE_CATALOG;
const rng = () => 0.15;
function player(age: number): CharacterState {
  return { ...createCharacter(c, {name:'Age boundary', eraId:'clone_wars',
    speciesId:'human', factionId:'galactic_republic', startingAge:age}, rng),
    age, credits:100000, actionsRemaining:5, stats:{health:100,morale:90,intellect:90,combat:90,charisma:90},
    pendingEventId:null, pendingTransitionId:null, pendingCareerMilestoneId:null };
}

test('Inherited property is read-only before independent housing, with adult control at Age 16', () => {
  const purchase = buyOrLeaseProperty(player(24),'outer_rim_hab_unit','owned');
  assert.ok(purchase.success);
  const id = purchase.state.realEstate!.properties[0].id;
  for (const age of [2, 15]) {
    const child = {...purchase.state, age};
    const attempts = [
      setPrimaryResidence(child,id), togglePropertyRentalMode(child,id),
      installHomeFurnishing(child,id,'cantina_bar'), sellOrTerminateProperty(child,id),
      hostHouseholdActivity(child,'shared_dinner'), buyOrLeaseProperty(child,'outer_rim_hab_unit','owned'),
    ];
    for (const attempt of attempts) {
      assert.equal(attempt.success,false);
      assert.strictEqual(attempt.state,child);
    }
    assert.strictEqual(toggleRealEstateSteward(child), child);
  }
  const adult = {...purchase.state, age:16};
  assert.ok(togglePropertyRentalMode(adult,id).success);
  assert.ok(setPrimaryResidence(adult,id).success);
  assert.ok(installHomeFurnishing(adult,id,'cantina_bar').success);
  assert.ok(sellOrTerminateProperty(adult,id).success);
  assert.ok(hostHouseholdActivity(adult,'shared_dinner').success);
  assert.notStrictEqual(toggleRealEstateSteward(adult),adult);
});

test('Inherited goods keep their authored age locks for sale as well as purchase', () => {
  const asset = c.life.assets.find(a=>a.id==='yt_light_freighter')!;
  for (const age of [2,17]) {
    const s = {...player(age), ownedAssetIds:[asset.id]};
    const r=sellAsset(s,asset.id,c);
    assert.equal(r.success,false);assert.equal(r.salePrice,0);assert.strictEqual(r.state,s);
  }
  const s={...player(18),ownedAssetIds:[asset.id]};
  const sold=sellAsset(s,asset.id,c);
  assert.ok(sold.success);assert.ok(sold.state.credits>s.credits);
});

test('Infants cannot independently borrow, give paid gifts, mentor a child, or split up; ordinary parent affection and school-age support remain', () => {
  const parent:RelationshipRecord={id:'parent',name:'Parent',role:'Parent',species:'Human',age:35,affinity:100};
  const peer:RelationshipRecord={id:'peer',name:'Friend',role:'Friend',species:'Human',age:19,affinity:100};
  const child:RelationshipRecord={id:'child',name:'Child',role:'Child',isChild:true,species:'Human',age:1,affinity:80};
  const spouse:RelationshipRecord={id:'spouse',name:'Spouse',role:'Spouse',married:true,species:'Human',age:27,affinity:90};
  const relations=[parent,peer,child,spouse];
  const s={...player(2),relationships:relations};
  for(const [r,action] of [[parent,'ask_loan'],[peer,'ask_loan'],[peer,'gift'],[child,'mentor_child'],[spouse,'breakup']] as const){
    assert.ok(relationshipOffer(s,r,action).lock);
    const result=interactWithRelationship(s,r.id,action,rng);
    assert.equal(result.success,false);
    assert.strictEqual(result.state,s);
  }
  assert.equal(romanceReady(s,peer),false);
  assert.strictEqual(divorceSpouse(s,spouse.id).state,s);
  assert.equal(interactWithRelationship(s,parent.id,'compliment',rng).success,false);
  assert.equal(interactWithRelationship(s,parent.id,'deep_talk',rng).success,false);
  const school={...s,age:6};
  assert.equal(interactWithRelationship(school,parent.id,'ask_loan',rng).success,true);
  assert.equal(interactWithRelationship(school,peer.id,'ask_loan',rng).success,false);
  const teen={...s,age:17};
  assert.equal(interactWithRelationship(teen,child.id,'mentor_child',rng).success,false);
  const adult={...s,age:18};
  assert.equal(romanceReady(adult,peer),true);
  assert.equal(interactWithRelationship(adult,child.id,'mentor_child',rng).success,true);
  assert.equal(divorceSpouse(adult,spouse.id).ok,true);
});

test('Political campaign actions and voting recheck the exact authored office age',()=>{
  const catalog=buildCatalogForEra('clone_wars');
  const tier=getElectionCatalog(catalog).tiers[0];
  const adult={...createCharacter(catalog,{name:'Civic age boundary',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',homeworld:'Coruscant',startingAge:tier.minAge},rng),credits:100000,actionsRemaining:5,stats:{health:100,morale:90,intellect:90,combat:90,charisma:90}};
  const regime=resolveElectionRegimeMode(adult.factionId,catalog);
  const planks=getElectionCatalog(catalog).planks.filter(p=>p.regimes.includes(regime.id)).slice(0,2).map(p=>p.id);
  const declared=declareCandidacy(adult,tier.id,planks,catalog,rng);
  assert.ok(declared.success,declared.message);
  const due=declared.state.electionState!.activeCampaign!.electionYear;
  const poised={...declared.state,currentYear:due,age:declared.state.age+due-declared.state.currentYear};
  for(const age of [2,tier.minAge-1]){
    const under={...declared.state,age};
    const action=runCampaignAction(under,'rally',catalog,rng);
    assert.equal(action.success,false);
    assert.strictEqual(action.state,under);
    assert.strictEqual(withdrawFromCampaign(under,catalog).state,under);
    const underVote={...poised,age};
    const tally=resolveElectionDay(underVote,catalog,rng);
    assert.equal(tally.resolution,null);
    assert.strictEqual(tally.state,underVote);
  }
  assert.ok(runCampaignAction(declared.state,'rally',catalog,rng).success);
  assert.ok(resolveElectionDay(poised,catalog,rng).resolution);
  assert.equal(runCampaignAction(poised,'rally',catalog,rng).state,poised,'campaign closes on Election Day');
});
