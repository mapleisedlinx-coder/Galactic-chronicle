import {computeTabBadges} from './navigation/badges';
import {buildTodayPriorityDeck} from './todayDeck';
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,applyForJob,checkJobEligibility,migrateCharacterState} from './engine';
import {dispatch,quote,advanceWinds,loads} from './freight';
import {activeFreightManifest,restoreFreightManifest,forkFreightManifest} from './freightManifest';
import {makeWorldCondition} from './livingGalaxy/world';
import {opening,planetEconomy} from './regions';
import {careerNetwork,actualCareerStation,syncCareerNetwork,careerNetworkStories} from './careerNetwork';
import {getTravelCost,getQuickTravelSummary,regionalPassengerRestriction,travelToPlanet} from './simulation/travel';
import {quoteCurrentVoyage} from './simulation/voyageQuote';
import {initiateHyperspaceVoyage,applyFrontierEffects} from './frontier/hyperspace';
import {evaluateTravelEraCheckpoint} from './livingHistory';
import {ensureFrontierState} from './frontier/state';
import type {CharacterState as Life} from './types';
const c=buildCatalogForEra('old_republic');
function make(){
 const life=createCharacter(c,{name:'Connected QA',eraId:'old_republic',startingAge:28,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',livingGalaxy:true,sandboxRules:{startingCreditsOverride:50000}},()=>.44);
 return {...life,livingGalaxy5:{...life.livingGalaxy5!,worldConditions:{}},stats:{health:90,morale:90,intellect:90,combat:90,charisma:90}} as Life;
}
function condition(s:Life,planet:string,kind:'blockade'|'famine',started=s.currentYear,years=1){
 return {...s,livingGalaxy5:{...s.livingGalaxy5!,worldConditions:{[planet]:makeWorldCondition(planet,c.planets.find(p=>p.id===planet)!.name,kind,started,years,'independent_civilian','Independent','Typed disruption fixture')}}};
}
function nextYear(s:Life):Life{return {...s,currentYear:s.currentYear+1,age:s.age+1,actionsRemaining:4};}
test('unrelated actual incident IDs cannot inherit a previous warning or close the job; continuous cause closes once',()=>{
 let life=make();const job=c.jobs.find(j=>j.faction==='independent_civilian'&&j.rankTier===1&&/farm/i.test(j.title)&&checkJobEligibility(life,j,c).eligible)!;
 life=applyForJob(life,job.id,c).state;const station=actualCareerStation(life,c)!;
 const region=c.planets.find(p=>p.id===station.employer.planetId)!.region;
 const w=opening(life,c);life={...life,winds:{...w,regions:w.regions.map(r=>r.name===region?{...r,jobs:0}:r)},yearsInCurrentJob:2,promotionMerit:0};
 let s=life;
 for(let i=0;i<3;i++){
  s=condition(nextYear(s),station.employer.planetId,i===1?'famine':'blockade');
  const cause=planetEconomy(s,c,station.employer.planetId).cause;
  s=syncCareerNetwork(s,c);
  assert.equal(s.currentJobId,job.id);assert.equal(careerNetwork(s).notice?.causeId,cause?.id);assert.equal(careerNetwork(s).notice?.observedYears,1);
 }
 const start=nextYear(s);
 const stable=condition(start,station.employer.planetId,'blockade',start.currentYear,5);
 const warned=syncCareerNetwork(stable,c);
 const scene=careerNetworkStories(warned,c).find(x=>x.id.startsWith('career-network-'));assert.ok(scene);
 const severance=scene.choices.find(q=>q.id==='severance')!;assert.ok(!severance.lock);
 const replaced=condition(warned,station.employer.planetId,'famine',warned.currentYear,4);
 assert.equal(severance.run(replaced),replaced,'stale cause choice cannot act');
 const two=syncCareerNetwork(nextYear(warned),c);assert.equal(two.currentJobId,job.id);
 const closed=syncCareerNetwork(nextYear(two),c);assert.equal(closed.currentJobId,null);assert.equal(closed.credits,life.credits+Math.round(job.salary*.15));
 assert.equal(closed.careerNetwork?.lastDisruption?.causeId,careerNetwork(warned).notice?.causeId);
 assert.equal(syncCareerNetwork(closed,c).credits,closed.credits);
});
test('paid fixed manifest holds at actual blockade with no payout or supply/dock boost, then delivers exactly once',()=>{
 const base=make(),item=loads[0],destination='tatooine',q=quote(base,c,destination,item)!;
 const sent=dispatch(base,c,destination,item,'fixed');assert.equal(sent.credits,base.credits-q.paidNow);
 assert.equal(activeFreightManifest(sent,c)?.owner,sent.id);
 const due=condition(nextYear(sent),destination,'blockade',sent.currentYear+1,2);
 assert.ok(quote(due,c,'tatooine',item)?.blocked);
 const held=advanceWinds(sent,due,c);
 assert.equal(held.credits,sent.credits);assert.equal(held.winds?.completed,sent.winds?.completed);
 assert.ok(held.winds?.manifest?.heldCauseId);assert.equal(held.winds?.reports[0]?.amount,0);
 const {manifest:_,...noCargo}=sent.winds!;
 const comparison=advanceWinds({...sent,winds:noCargo},{...due,winds:noCargo},c);
 assert.deepEqual(held.winds?.regions,comparison.winds?.regions,'held cargo cannot boost supply/docks');
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(held)))!;assert.deepEqual(loaded.winds?.manifest,held.winds?.manifest);
 const still=advanceWinds(loaded,nextYear(loaded),c);assert.equal(still.credits,held.credits);assert.ok(still.winds?.manifest);
 const done=advanceWinds(still,nextYear(still),c);assert.equal(done.credits,still.credits+q.fixed);assert.equal(done.winds?.completed,1);assert.equal(done.winds?.manifest,undefined);
 assert.equal(done.winds?.reports[0]?.causeId,held.winds?.manifest?.heldCauseId);
 assert.equal(done.winds?.reports[0]?.planetId,destination);
 assert.equal(advanceWinds(done,nextYear(done),c).credits,done.credits);
});
test('manifest import and fork scope rejects forged records and dispatch during actual decisions',()=>{
 const s=make(),q=quote(s,c,'tatooine',loads[0])!,sent=dispatch(s,c,'tatooine',loads[0],'fixed'),m=sent.winds!.manifest!;
 assert.equal(m.paidNow,q.paidNow);assert.equal(m.paidNow!+m.heldBasis!,m.cost);
 const wrong={...sent,id:'another-life'};assert.equal(activeFreightManifest(wrong,c),undefined);assert.equal(restoreFreightManifest(wrong)?.manifest,undefined);
 assert.ok(computeTabBadges(sent,c).assets.items.some(x=>/freight|shipment|cargo|delivery/i.test(x.text)));
 assert.ok(!computeTabBadges(wrong,c).assets.items.some(x=>/freight|shipment|cargo|delivery/i.test(x.text)));
 assert.ok(!buildTodayPriorityDeck(wrong,c).cards.some(x=>x.id==='today_delivery'));
 const other={...nextYear(wrong)};assert.equal(advanceWinds(sent,other,c),other);
 const future={...sent,winds:{...sent.winds!,manifest:{...m,year:sent.currentYear+2}}};assert.equal(activeFreightManifest(future,c),undefined);
 const {owner:_,route:__,id:___,paidNow:____,heldBasis:_____,...legacy}=m;
 const legacyLife={...sent,winds:{...sent.winds!,manifest:legacy}};
 assert.deepEqual(restoreFreightManifest(legacyLife)?.manifest,m);
 const branch={...sent,timeline:{...sent.timeline!,id:'another-branch'}};
 assert.equal(activeFreightManifest(branch,c),undefined);
 const rebound={...branch,winds:forkFreightManifest(sent,branch)};
 assert.ok(activeFreightManifest(rebound,c));assert.notEqual(rebound.winds?.manifest?.id,m.id);
 const busy={...s,pendingTurningPoint:{id:'fixture'} as Life['pendingTurningPoint']};
 assert.equal(dispatch(busy,c,'tatooine',loads[0],'fixed'),busy);
});
test('passenger surcharge is typed, visible and settled once by actual quote and voyage',()=>{
 const base=make(),destination='tatooine',normal=getTravelCost(base,destination,c);
 const blocked=condition(base,destination,'blockade',base.currentYear,2);
 const restriction=regionalPassengerRestriction(blocked,destination)!;assert.ok(restriction.causeId);
 assert.equal(getTravelCost(blocked,destination,c),Math.round(normal*(1+restriction.surchargePct/100)));
 const map=getQuickTravelSummary(blocked,c).entries.find(e=>e.planet.id===destination)!;
 assert.equal(map.fare,getTravelCost(blocked,destination,c));assert.match(map.travelModeLabel,/passage/i);
 const quote=quoteCurrentVoyage(blocked,destination,c),ride=initiateHyperspaceVoyage(blocked,destination,getTravelCost(blocked,destination,c),ensureFrontierState(blocked).selectedRouteId,c,()=>.99);
 assert.ok(ride.success,ride.message);assert.equal(ride.state.credits,blocked.credits-quote.fare);
 const expired={...blocked,currentYear:blocked.currentYear+2,age:blocked.age+2};
 assert.equal(regionalPassengerRestriction(expired,destination),undefined);
});

test('origin blockade hold receipt identifies the actual causal origin, not unrelated destination',()=>{
 const s=make(),sent=dispatch(s,c,'tatooine',loads[0],'fixed');
 const blocked=condition(nextYear(sent),sent.currentPlanetId,'blockade');
 const held=advanceWinds(sent,blocked,c);assert.equal(held.winds?.manifest?.heldPlanetId,sent.currentPlanetId);
 const delivered=advanceWinds(held,nextYear(held),c);assert.equal(delivered.winds?.completed,1);
 assert.equal(delivered.winds?.reports[0]?.planetId,sent.currentPlanetId);
 assert.equal(delivered.winds?.reports[0]?.causeId,held.winds?.manifest?.heldCauseId);
});

test('checkpoint costs never return negative fines and genuine travel encounter effects preserve signed debt',()=>{
 const s=make(),debt={...s,credits:-741.25,galactic_heat:80};
 const check=evaluateTravelEraCheckpoint(debt,'Tatooine',c,()=>0);assert.ok(check.triggered);assert.equal(check.fineCredits,0);
 const reward=applyFrontierEffects(debt,{credits:100}).state;
 assert.equal(reward.credits,-641.25);
 const fine=applyFrontierEffects(debt,{credits:-50}).state;
 assert.equal(fine.credits,-791.25);
 const actual={...s,stats:{...s.stats,charisma:10},galactic_heat:80};
 const fare=getTravelCost(actual,'tatooine',c);
 const transit=travelToPlanet({...actual,credits:fare+75},'tatooine',c,()=>0);
 assert.ok(transit.success,transit.message);assert.equal(transit.state.credits,0,'paid affordable actual fee, never fictitious negative fine');
});
