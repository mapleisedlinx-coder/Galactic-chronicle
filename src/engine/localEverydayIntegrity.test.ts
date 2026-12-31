import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,travelToPlanet} from './engine';
import {getAnnualSliceOfLifeScene,resolveSliceOfLifeScene} from './daily/scenes';
import {getActiveRoommate,getEffectiveAnnualHousingCost,getPlanetaryLivingAlmanac} from './daily/almanac';
import {meetLocalNeighbor,toggleRoommate,hostCulturalWedding} from './daily/household';
import {actSettlement,settlementView} from './settlements';
import type {CharacterState,GameCatalog,RelationshipRecord} from './types';
const c=buildCatalogForEra('reign_of_empire');
const start=(age=30):CharacterState=>({...createCharacter(c,{name:'Local audit',eraId:'reign_of_empire',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:Math.min(age,30)},makeSeededRng(12)),age,livingGalaxy5:undefined,credits:1500,actionsRemaining:5,currentPlanetId:'coruscant',homeworld:'Coruscant',birthPlanetId:'coruscant',alive:true,prison:null,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTurningPoint:null,worldStory:undefined,relationships:[]});
const catalogForScene=(id:string):GameCatalog=>({...c,dailyLife:{...c.dailyLife!,scenes:c.dailyLife!.scenes.filter(s=>s.id===id)}});
const contact=(id:string,age=30,world='coruscant',more:Partial<RelationshipRecord>={}):RelationshipRecord=>({id,name:id,role:'Friend',species:'Human',alive:true,age,affinity:80,currentPlanetId:world,...more});
const noRoll=()=>{throw Error('rejected choice rolled RNG');};
test('actual daily scene earnings and fines preserve signed debt rather than zeroing it',()=>{
 const catalog=catalogForScene('scene_imperial_checkpoint'),s={...start(),credits:-500};
 const scene=getAnnualSliceOfLifeScene(s,catalog)!;assert.equal(scene.templateId,'scene_imperial_checkpoint');
 const earn=resolveSliceOfLifeScene(s,scene.id,'slip_service_alley',catalog,()=>0);
 assert.equal(earn.success,true);assert.equal(earn.state.credits,-460);assert.match(earn.message,/\+40 cr/);
 const fine=resolveSliceOfLifeScene(s,scene.id,'comply_calmly',catalog,()=>.99);
 assert.equal(fine.success,true);assert.equal(fine.state.credits,-560);assert.match(fine.message,/-60 cr/);
 assert.equal(resolveSliceOfLifeScene(earn.state,scene.id,'slip_service_alley',catalog,noRoll).state,earn.state);
});
test('minor voluntary toy purchase cannot spend beyond the disclosed maximum',()=>{
 const catalog=catalogForScene('scene_child_bootleg_toy_stall'),s={...start(10),credits:65};
 const scene=getAnnualSliceOfLifeScene(s,catalog)!;assert.equal(scene.templateId,'scene_child_bootleg_toy_stall');
 assert.equal(scene.choices.find(c=>c.id==='buy_vendor_toy')!.requiredCredits,95);
 const declined=resolveSliceOfLifeScene(s,scene.id,'buy_vendor_toy',catalog,noRoll);
 assert.equal(declined.success,false);assert.equal(declined.state,s);
 const funded={...s,credits:95};const failed=resolveSliceOfLifeScene(funded,scene.id,'buy_vendor_toy',catalog,()=>.99);
 assert.equal(failed.success,true);assert.equal(failed.state.credits,0);
});
test('free settlement reads, proposals and volunteer work stay available with negative cash, never erasing it',()=>{
 const s={...start(),credits:-500};
 const bulletin=settlementView(s,c)!.choices.find(o=>o.ticket.action==='listen')!;
 assert.equal(bulletin.lock,'');const read=actSettlement(s,c,bulletin.ticket);assert.equal(read.credits,-500);assert.equal(read.actionsRemaining,s.actionsRemaining);
 const startTicket=settlementView(read,c)!.choices.find(o=>o.ticket.action==='start')!;
 assert.equal(startTicket.lock,'');const opened=actSettlement(read,c,startTicket.ticket);
 const volunteer=settlementView(opened,c)!.choices.find(o=>o.ticket.action==='volunteer')!;
 assert.equal(volunteer.lock,'');const worked=actSettlement(opened,c,volunteer.ticket);assert.equal(worked.credits,-500);assert.equal(worked.actionsRemaining,opened.actionsRemaining-1);
 const paid=settlementView(opened,c)!.choices.find(o=>o.ticket.action==='fund')!;
 assert.ok(paid.lock);assert.equal(actSettlement(opened,c,paid.ticket),opened);
 assert.equal(actSettlement(worked,c,volunteer.ticket),worked);
});
test('unresolved locations and isolated field worlds do not stage invented city scenes or festivals',()=>{
 const sceneCatalog=catalogForScene('scene_skylane_gridlock');
 const unknown={...start(),currentPlanetId:'unknown_fixture_world'};
 const view=getPlanetaryLivingAlmanac(unknown,c);
 assert.equal(view.planetId,unknown.currentPlanetId);
 assert.equal(view.activeFestival,null);
 assert.equal(getAnnualSliceOfLifeScene(unknown,sceneCatalog),null);
 assert.equal(meetLocalNeighbor(unknown,c,()=>0).success,false);
 const isolated={...start(),currentPlanetId:'hoth'};
 assert.equal(getAnnualSliceOfLifeScene(isolated,sceneCatalog),null);
 assert.equal(meetLocalNeighbor(isolated,c,()=>0).success,false);
});
test('known underage or detained contacts cannot be invited as roommates or generate shared rent savings',()=>{
 const minor=contact('Minor friend',14),detained=contact('Detained friend',35,'coruscant',{detained:true});
 for(const rel of [minor,detained]){
  const s={...start(),housingTierId:'sector_apartment' as const,relationships:[rel]};
  const denied=toggleRoommate(s,rel.id,c);assert.equal(denied.success,false);assert.equal(denied.state,s);
  const old={...s,dailyLife:{...s.dailyLife!,roommateRelationshipId:rel.id}};
  assert.equal(getActiveRoommate(old),null);assert.equal(getEffectiveAnnualHousingCost(old,c).hasRoommateSplit,false);
 }
});
test('a paid traveler does not transport a detained or already off-world spouse from a stale room share',()=>{
 for(const rel of [contact('Remote spouse',30,'tatooine',{role:'Spouse',married:true}),contact('Detained spouse',30,'coruscant',{role:'Spouse',married:true,detained:true})]){
  const s={...start(),credits:100000,relationships:[rel],dailyLife:{...start().dailyLife!,roommateRelationshipId:rel.id}};
  const result=travelToPlanet(s,'naboo',c,()=>.99);assert.equal(result.success,true,result.message);
  assert.equal(result.state.relationships.find(r=>r.id===rel.id)?.currentPlanetId,rel.currentPlanetId);
 }
});
test('wedding attendees and attendance affinity updates use only the real local guest list',()=>{
 const spouse=contact('Local spouse',30,'coruscant',{married:true,role:'Spouse'});
 const local=contact('Local guest',30),remote=contact('Remote guest',30,'naboo'),detained=contact('Detained guest',30,'coruscant',{detained:true}),unknown=contact('Unlocated guest',30,'');
 const s={...start(),credits:10000,relationships:[spouse,local,remote,detained,unknown]};
 const result=hostCulturalWedding(s,spouse.id,'intimate_rite',c);
 assert.equal(result.success,true,result.message);assert.match(result.message,/Local guest/);
 for(const rel of [remote,detained,unknown]){assert.ok(!result.message.includes(rel.name));assert.equal(result.state.relationships.find(r=>r.id===rel.id)!.affinity,rel.affinity);}
 assert.equal(result.state.relationships.find(r=>r.id===local.id)!.affinity,local.affinity+4);
});

test('the same authored scene cannot be replayed in a different place, year or life',()=>{
 const catalog=catalogForScene('scene_skylane_gridlock'),s=start(),offer=getAnnualSliceOfLifeScene(s,catalog)!;
 for(const changed of [{...s,currentPlanetId:'naboo'},{...s,currentYear:s.currentYear+1},{...s,id:'another-life'}]){
  const next=getAnnualSliceOfLifeScene(changed,catalog)!;assert.equal(next.templateId,offer.templateId);assert.notEqual(next.id,offer.id);
  assert.equal(resolveSliceOfLifeScene(changed,offer.id,offer.choices[0].id,catalog,noRoll).state,changed);
 }
});
test('a locally generated child peer records actual age instead of an adult default',()=>{
 const s=start(10),r=meetLocalNeighbor(s,c,()=>.1);assert.equal(r.success,true,r.message);
 const peer=r.state.relationships.at(-1)!;assert.equal(peer.role,'Neighborhood Friend');assert.equal(peer.age,10);
 const adult={...r.state,age:18};assert.equal(toggleRoommate(adult,peer.id,c).success,false);
});
