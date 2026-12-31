import { annualRates } from './simulation/annualEconomy';
import { getPlanetMarketDemandByIdOrName } from './localMarketDemand';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter,travelToPlanet,migrateCharacterState,ageUpYear,getTravelCost,getQuickTravelSummary } from './engine';
import { buildCatalogForEra,makeSeededRng } from './testCatalog';
import { actSettlement,inheritSettlements,noteSettlementArrival,recordSettlementMigration,settlementBook,settlementStories,settlementView,tickSettlements,type SettlementAction } from './settlements';
import { institutionKinds,readSettlementBook,settlementEconomy } from './settlements/model';
import { planetEconomy } from './regions';
import { yearAgenda } from './yearAgenda';
import { resolveCurrentWorldArrivalChoice } from './worldStoryEngine';
import { createEmptyAnnualApLedger } from './actionPoints';
import type { CharacterState as Life,RelationshipRecord } from './types';
const c=buildCatalogForEra('clone_wars');
const rng=()=>.95;
function start(age=30):Life{return {...createCharacter(c,{name:'Local fixture',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',homeworld:'Coruscant',startingAge:Math.min(age,30),sandboxRules:{instability:0}},makeSeededRng(2)),age,livingGalaxy5:undefined,credits:12000,actionsRemaining:4,currentPlanetId:'coruscant',birthPlanetId:'coruscant',pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,prison:null,relationships:[],annualApLedger:createEmptyAnnualApLedger()};}
function choice(s:Life,a:SettlementAction){const o=settlementView(s,c)!.choices.find(x=>x.ticket.action===a);assert.ok(o,a);return o;}
function perform(s:Life,a:SettlementAction){const o=choice(s,a);assert.equal(o.lock,'',a+' '+o.lock);return actSettlement(s,c,o.ticket);}
function nextYear(s:Life,id=s.currentPlanetId){return tickSettlements(s,{...s,currentYear:s.currentYear+1,age:s.age+1,currentPlanetId:id,actionsRemaining:4,annualApLedger:createEmptyAnnualApLedger()},c);}

test('Every named planet has a distinct catalog-backed institutional profile, and viewing is pure',()=>{
 const s=start(),frozen=structuredClone(s);const unique=new Set<string>();
 for(const p of c.planets){const v=settlementView(s,c,p.id);assert.ok(v,p.id);assert.equal(v.planet.id,p.id);assert.equal(v.institutions.length,4);for(const i of v.institutions){assert.ok(i.score>=0&&i.score<=100);assert.ok(i.status.length);}unique.add(JSON.stringify(v.record.metrics));if(p.id!==s.currentPlanetId)assert.ok(v.choices.every(x=>x.lock));}
 assert.ok(c.planets.length>=178);assert.ok(unique.size>50);assert.deepEqual(s,frozen);assert.equal(s.settlements,undefined);
});

test('Only real, age-eligible local work advances a community project, then persistent benefits reach the shared quote',()=>{
 const s=start(),offer=choice(s,'start');assert.equal(offer.ap,1);const a=perform(s,'start');assert.equal(a.credits,s.credits);assert.equal(a.actionsRemaining,3);assert.equal(a.settlements!.worlds.coruscant.project!.progress,0);
 assert.equal(actSettlement(a,c,offer.ticket),a,'no duplicate proposal');
 const v=perform(a,'volunteer');assert.equal(v.actionsRemaining,2);assert.equal(v.credits,a.credits);assert.equal(v.settlements!.worlds.coruscant.project!.progress,16);assert.equal(v.settlements!.worlds.coruscant.project!.labor,1);const duplicate=choice(v,'fund');assert.ok(duplicate.lock);assert.equal(actSettlement(v,c,duplicate.ticket),v);
 const other=nextYear(v,'naboo');const progress=other.settlements!.worlds.coruscant.project!.progress;assert.ok(progress>16,'remote institutions evolve');assert.equal(other.credits,v.credits,'no invented personal income');assert.equal(tickSettlements(v,other,c),other,'no duplicate year');assert.equal(actSettlement(other,c,choice(v,'volunteer').ticket),other,'stale year and place');
 let n=nextYear(other,'coruscant');let loop=0;while(n.settlements!.worlds.coruscant.project&&loop++<9){const row=n.settlements!.worlds.coruscant;if(row.project!.progress<99&&!choice(n,'fund').lock){const cost=choice(n,'fund').credits;const f=perform(n,'fund');assert.equal(f.actionsRemaining,n.actionsRemaining);assert.equal(f.credits,n.credits-cost);n=f;}n=nextYear(n);}
 const kind=offer.ticket.kind!;assert.equal(n.settlements!.worlds.coruscant.improvements[kind],1);assert.ok(n.settlements!.reports.some(r=>r.planet==='coruscant'&&r.kind==='completed'));const bonus=settlementEconomy(n,'coruscant');assert.ok(Object.values(bonus).some(x=>x!==0));
 const withLocal=planetEconomy(n,c,'coruscant'),without=planetEconomy({...n,settlements:undefined},c,'coruscant');assert.equal(withLocal.cost-without.cost,bonus.cost);assert.equal(withLocal.pay-without.pay,bonus.pay);assert.equal(withLocal.business-without.business,bonus.business);
});

test('Toddlers cannot initiate or fund projects or move residence; youths can read and later volunteer',()=>{
 const child=start(2);const v=settlementView(child,c)!;assert.ok(v.choices.every(o=>o.lock));for(const o of v.choices)assert.equal(actSettlement(child,c,o.ticket),child);
 const school=start(6),read=perform(school,'listen');assert.equal(read.actionsRemaining,school.actionsRemaining);assert.equal(read.credits,school.credits);assert.equal(actSettlement(read,c,choice(school,'listen').ticket),read);assert.ok(choice(school,'start').lock);
 const adult=perform(start(30),'start');const youth={...adult,age:16};assert.equal(choice(youth,'volunteer').lock,'');assert.ok(choice(youth,'fund').lock);const minor={...adult,age:15};assert.ok(choice(minor,'volunteer').lock);assert.ok(choice(minor,'fund').lock);
 const blocked={...adult,pendingEventId:'event'};assert.equal(actSettlement(blocked,c,choice(adult,'volunteer').ticket),blocked);
});

test('Travel is not a permanent move; an explicit household move preserves birthplace, other contacts, and the job',()=>{
 const s=start();const known=(id:string,role:string,age:number):RelationshipRecord=>({id,name:id,role,age,affinity:70,species:'Human',speciesId:'human',alive:true,currentPlanetId:'coruscant',currentHomeworld:'Coruscant',birthPlanetId:'coruscant',isChild:role==='Child',married:role==='Spouse'});
 const original={...s,relationships:[known('spouse','Spouse',30),known('child','Child',9),known('friend','Friend',35),known('adult-child','Child',20)]};
 const moved=travelToPlanet(original,'naboo',c,rng);assert.ok(moved.success,moved.message);let landed=moved.state;assert.equal(landed.currentPlanetId,'naboo');assert.equal(settlementBook(landed,c).residence.planet,'coruscant');assert.equal(landed.birthPlanetId,'coruscant');assert.equal(landed.settlements!.worlds.naboo.visits,1);assert.equal(landed.relationships[0].currentPlanetId,'coruscant');
 if(landed.worldStory?.pendingArrival){const option=landed.worldStory.pendingArrival.choices[0];assert.ok(choice(landed,'household').lock);landed=resolveCurrentWorldArrivalChoice(landed,option.id,c,rng).state;}
 const selected=choice(landed,'household');const n=perform(landed,'household');assert.equal(n.currentPlanetId,'naboo');assert.equal(n.settlements!.residence.planet,'naboo');assert.equal(n.credits,landed.credits-selected.credits);assert.equal(n.actionsRemaining,landed.actionsRemaining-1);assert.equal(n.birthPlanetId,landed.birthPlanetId);assert.equal(n.currentJobId,landed.currentJobId);
 for(const id of ['spouse','child'])assert.equal(n.relationships.find(r=>r.id===id)!.currentPlanetId,'naboo');for(const id of ['friend','adult-child'])assert.equal(n.relationships.find(r=>r.id===id)!.currentPlanetId,'coruscant');assert.equal(actSettlement(n,c,selected.ticket),n);
 const heir={...start(4),id:'heir',currentPlanetId:'naboo',currentYear:n.currentYear};const inherited=inheritSettlements(n,heir,c);assert.equal(inherited.settlements!.owner,'heir');assert.equal(inherited.settlements!.residence.planet,'naboo');assert.equal(inherited.settlements!.residence.years,0);assert.equal(inherited.settlements!.residence.former.length,0);assert.ok(inherited.settlements!.worlds.coruscant);
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(n)))!;assert.equal(restored.settlements!.residence.planet,'naboo');assert.equal(restored.settlements!.worlds.naboo.visits,1);
});

test('Actual crises affect local service scores while permanent improvements do not duplicate the crisis quote',()=>{
 const base=start(),s={...base,world:base.world?{...base.world,pulse:undefined}:undefined,livingGalaxy5:undefined,divergenceEngine:undefined,activeSieges:[],sandboxRules:{...base.sandboxRules,instability:1 as const}},a=perform(s,'start');const calm=nextYear(a);
 const siege={id:'qa-siege',startedYear:a.currentYear,eraId:a.eraId,planetId:'coruscant',planetName:'Coruscant',attackerFactionId:'cis_separatists',defenderFactionId:'galactic_republic',yearsActive:2,warfrontProgress:40,intensity:1,blockadeActive:true} as NonNullable<Life['activeSieges']>[number];
 const strained=tickSettlements(a,{...a,currentYear:a.currentYear+1,age:a.age+1,activeSieges:[siege]},c);
 const x=calm.settlements!.worlds.coruscant,y=strained.settlements!.worlds.coruscant;assert.ok(y.metrics.market<x.metrics.market);assert.ok(y.project!.progress<x.project!.progress);assert.equal(planetEconomy(strained,c,'coruscant').cost,planetEconomy({...strained,settlements:undefined},c,'coruscant').cost);
 assert.ok(institutionKinds.every(k=>Number.isFinite(y.metrics[k])));
});

test('The current year brings an actionable local project story, and annual settlement persists actual progress',()=>{
 const s=perform(start(),'start'),stories=settlementStories(s,c);assert.ok(stories.length);assert.ok(yearAgenda(s,c).some(m=>m.label==='Your local world'));
 const a=stories[0].choices.find(o=>o.id==='volunteer')!.run();assert.equal(a.actionsRemaining,s.actionsRemaining-1);const n=ageUpYear({...a,pendingEventId:null,pendingTransitionId:null},c,()=>.99);assert.equal(n.age,a.age+1);assert.ok(n.settlements!.worlds.coruscant.project!.progress>16);
 assert.ok(readSettlementBook(n.settlements));assert.equal(readSettlementBook({owner:'x',year:0,residence:{planet:'__proto__',since:0,years:0,former:[]},worlds:{},reports:[]}),undefined);
});

test('A real arrival records the destination only on completion and remains bound to identity',()=>{
 const s=start();const n=noteSettlementArrival(s,{...s,currentPlanetId:'naboo'},c);assert.equal(n.settlements!.worlds.naboo.visits,1);assert.equal(n.settlements!.residence.planet,'coruscant');assert.equal(noteSettlementArrival(n,n,c),n);const ticket={...choice(n,'settle').ticket,owner:'wrong'};assert.equal(actSettlement(n,c,ticket),n);
});


test('Completed port improvements lower the same travel fare in preview and actual boarding',()=>{
 const s=perform(start(),'start'),b=s.settlements!,r=b.worlds.coruscant;const improved={...s,settlements:{...b,worlds:{...b.worlds,coruscant:{...r,improvements:{...r.improvements,market:3}}}}};
 const oldFare=getTravelCost(s,'naboo',c),fare=getTravelCost(improved,'naboo',c);assert.ok(Math.abs(fare-oldFare*.94)<=1);assert.ok(fare<oldFare);
 assert.equal(getQuickTravelSummary(improved,c).entries.find(e=>e.planet.id==='naboo')!.fare,fare);
 const baselineDemand=getPlanetMarketDemandByIdOrName('coruscant',s,c)!,improvedDemand=getPlanetMarketDemandByIdOrName('coruscant',improved,c)!;
 assert.ok(improvedDemand.venueMultipliers.spaceport_cantina>=baselineDemand.venueMultipliers.spaceport_cantina);
 assert.ok(improvedDemand.venueMultipliers.corellian_drydock>baselineDemand.venueMultipliers.corellian_drydock||improvedDemand.venueMultipliers.spaceport_cantina>baselineDemand.venueMultipliers.spaceport_cantina);
 const travel=travelToPlanet(improved,'naboo',c,rng);assert.ok(travel.success);assert.equal(travel.state.credits,improved.credits-fare);
});


test('Only real contact and registered-household moves count, without duplicate markers or visitor inflation',()=>{
 const s=start();const contact:RelationshipRecord={id:'mira',name:'Mira',role:'Friend',species:'Human',speciesId:'human',age:30,alive:true,affinity:50,currentPlanetId:'coruscant'};const before={...s,relationships:[contact]},after={...before,currentYear:before.currentYear+1,age:before.age+1,relationships:[{...contact,currentPlanetId:'naboo'}]};
 const n=recordSettlementMigration(before,after,c);assert.equal(n.settlements!.worlds.coruscant.migration!.departures,1);assert.equal(n.settlements!.worlds.naboo.migration!.arrivals,1);assert.equal(n.settlements!.worlds.naboo.visits,0);assert.equal(recordSettlementMigration(before,n,c),n);
 const traveler=noteSettlementArrival(n,{...n,currentPlanetId:'kamino'},c);assert.equal(traveler.settlements!.worlds.kamino.migration,undefined);assert.equal(traveler.settlements!.residence.planet,'coruscant');
 assert.deepEqual(readSettlementBook(JSON.parse(JSON.stringify(n.settlements)))!.worlds.naboo.migration,{year:after.currentYear,arrivals:1,departures:0});
});


test('The explicitly registered residence affects household expenses when away, not wages at the work station',()=>{
 const s=start(),arrived=noteSettlementArrival(s,{...s,currentPlanetId:'naboo'},c),resident=perform(arrived,'settle');
 const visit=noteSettlementArrival(resident,{...resident,currentPlanetId:'coruscant'},c);
 const atStation=annualRates({...visit,settlements:undefined},c,10000,false,visit.eraId,1200),atHome=annualRates({...visit,currentPlanetId:'naboo',settlements:undefined},c,10000,false,visit.eraId,1200);
 const retained=annualRates(visit,c,10000,false,visit.eraId,1200);
 assert.equal(retained.salary,atStation.salary);assert.ok(Math.abs(retained.livingCost-(atHome.livingCost*.7+atStation.livingCost*.3))<=2);assert.notEqual(retained.livingCost,atStation.livingCost);
});
