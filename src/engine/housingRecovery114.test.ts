import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter,ageUpYear,migrateCharacterState,getAnnualEconomyBreakdown} from './engine';
import {buildCatalogForEra} from './testCatalog';
import {buyOrLeaseProperty,annualPropertyQuote,tickAnnualRealEstate,getPropertyAnnualYieldAndBonuses,privateHomeRepairQuote,repairPrivateHome,housingRecoveryQuote,setPrimaryResidence,hostHouseholdActivity,householdActivityQuote,quotePropertyAction,executePropertyAction} from './realEstateHousehold';
import {quoteHousingTierChange,executeHousingTierChange} from './simulation/housingQuote';
import {noteSettlementArrival} from './settlements';
import type {CharacterState as Life,RelationshipRecord} from './types';
const c=buildCatalogForEra('old_republic');
const line=(s:Life,id:string)=>getAnnualEconomyBreakdown(s,c,true).receipt.lines.find(v=>v.sourceId===id)?.amount??0;
function fixture(){
 const fresh={...createCharacter(c,{name:'Displaced proprietor',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:28,livingGalaxy:true,sandboxRules:{instability:0}},()=>.44),credits:500000.25,actionsRemaining:8,relationships:[],activeSieges:[]};
 const acquired=buyOrLeaseProperty(fresh,'cloud_spire_suite','owned');assert.ok(acquired.success,acquired.message);
 // Actual primary deed and actual subsequent remote purchase, controlled visit.
 const visit=noteSettlementArrival(acquired.state,{...acquired.state,currentPlanetId:'naboo'},c);
 const remote=buyOrLeaseProperty(visit,'outer_rim_hab_unit','owned');assert.ok(remote.success,remote.message);
 const s=noteSettlementArrival(remote.state,{...remote.state,currentPlanetId:'coruscant'},c);
 const child:RelationshipRecord={id:'dependent-child',name:'Dependent child',role:'Child',age:9,affinity:80,species:'Human',speciesId:'human',alive:true,isChild:true,coParentId:'co-parent',custody:{coParentId:'co-parent',plan:'primary',agreedYear:s.currentYear},currentPlanetId:'coruscant',currentHomeworld:'Coruscant',birthPlanetId:'coruscant'};
 const coParent:RelationshipRecord={id:'co-parent',name:'Other parent',role:'Former Spouse',age:30,affinity:70,species:'Human',speciesId:'human',alive:true,currentPlanetId:'coruscant',currentHomeworld:'Coruscant'};
 return {...s,relationships:[child,coParent]};
}
const siege=(s:Life)=>({id:'actual-qa-siege',startedYear:s.currentYear,eraId:s.eraId,planetId:'coruscant',planetName:'Coruscant',attackerFactionId:'sith_empire',defenderFactionId:'old_republic',yearsActive:1,warfrontProgress:4,intensity:2,blockadeActive:true} as NonNullable<Life['activeSieges']>[number]);
const property=(s:Life,id:string)=>s.realEstate!.properties.find(v=>v.id===id)!;
test('actual siege annual settlement damages only affected deed, retains signed upkeep and custody, persists one source-bound wear',()=>{
 let s=fixture();const [p,remote]=s.realEstate!.properties;
 // Controlled pre-existing wear on real acquired deed, not a fabricated deed or loss.
 s={...s,credits:-741.25,realEstate:{...s.realEstate!,properties:s.realEstate!.properties.map(v=>v.id===p.id?{...v,condition:48}:v)},activeSieges:[siege(s)]};
 const quote=annualPropertyQuote(s)!;assert.equal(quote.siegeWear.length,1);assert.equal(quote.siegeWear[0].propertyId,p.id);assert.ok(quote.siegeWear[0].loss>=6&&quote.siegeWear[0].loss<=12);assert.equal(quote.siegeWear[0].causeId,'siege/actual-qa-siege');
 const end=ageUpYear(s,c,()=>.97);assert.equal(end.currentYear,s.currentYear+1);assert.equal(property(end,p.id).condition,48-2-quote.siegeWear[0].loss);assert.equal(property(end,remote.id).condition,remote.condition-5);assert.equal(end.realEstate!.properties.length,2);
 assert.equal(end.relationships.find(r=>r.id==='dependent-child')!.currentPlanetId,'coruscant');assert.equal(end.relationships.find(r=>r.id==='dependent-child')!.custody?.plan,'primary');assert.equal(end.settlements?.residence.planet,s.settlements?.residence.planet);assert.equal(end.lastBudget!.receipt!.lines.find(v=>v.sourceId==='property-net')?.amount,quote.net);
 assert.equal(end.realEstate!.lastSiegeWear!.entries[0].causeId,'siege/actual-qa-siege');assert.equal(end.realEstate!.lastSiegeWear!.year,end.currentYear);assert.equal(getPropertyAnnualYieldAndBonuses(end).primaryHome,null);assert.equal(getPropertyAnnualYieldAndBonuses(end).moraleBonus,0);
 assert.equal(setPrimaryResidence(end,p.id).success,false);assert.equal(housingRecoveryQuote(end)?.habitable,false);
 const reloaded=migrateCharacterState(JSON.parse(JSON.stringify(end)))!;assert.deepEqual(reloaded.realEstate!.lastSiegeWear,end.realEstate!.lastSiegeWear);assert.equal(reloaded.credits,end.credits);
 const again=tickAnnualRealEstate(reloaded,()=>.97,quote);assert.equal(again.realEstate!.lastSiegeWear!.year,end.currentYear);assert.equal(again.realEstate!.lastSiegeWear!.entries[0].loss,quote.siegeWear[0].loss);assert.equal(again.credits,reloaded.credits);assert.equal(property(again,p.id).condition,property(reloaded,p.id).condition-2);
});
test('damaged home repair is a real local paid action, not available during siege, debt or stale household quote',()=>{
 const base=fixture(),p=base.realEstate!.properties[0];
 const s={...base,realEstate:{...base.realEstate!,properties:base.realEstate!.properties.map(v=>v.id===p.id?{...v,condition:30}:v)}};
 const repair=privateHomeRepairQuote(s,p.id)!;assert.equal(repair.targetCondition,55);assert.equal(repair.reason,'');assert.equal(repairPrivateHome({...s,credits:-1},repair).success,false);
 assert.equal(repairPrivateHome({...s,credits:s.credits+1},repair).success,false);assert.equal(repairPrivateHome({...s,currentPlanetId:'naboo'},repair).success,false);assert.equal(repairPrivateHome({...s,pendingProceduralEvent:{id:'busy'} as never},repair).success,false);
 assert.equal(householdActivityQuote(s,'chore_day').eligible,false);assert.equal(hostHouseholdActivity(s,'chore_day').state,s);
 const blocked={...s,activeSieges:[siege(s)]};assert.match(privateHomeRepairQuote(blocked,p.id)!.reason,/siege/i);assert.equal(repairPrivateHome(blocked,repair).success,false);
 const restored=repairPrivateHome(s,repair);assert.ok(restored.success,restored.message);assert.equal(restored.state.credits,s.credits-repair.cost);assert.equal(restored.state.actionsRemaining,s.actionsRemaining-1);assert.equal(property(restored.state,p.id).condition,55);assert.equal(repairPrivateHome(restored.state,repair).success,false);assert.ok(getPropertyAnnualYieldAndBonuses(restored.state).primaryHome);
 const ordinary=hostHouseholdActivity(restored.state,'chore_day');assert.ok(ordinary.success,ordinary.message);assert.ok(property(ordinary.state,p.id).condition>55);assert.deepEqual(ordinary.state.realEstate!.properties[1],restored.state.realEstate!.properties[1]);
 assert.equal(hostHouseholdActivity({...restored.state,activeSieges:[siege(s)]},'chore_day').success,false);
});
test('actual signed independent accommodation and lawful sale preserve deeds, household location and negative balances',()=>{
 const s=fixture(),p=s.realEstate!.properties[0],q=quoteHousingTierChange(s,'sector_apartment',c);assert.ok(q.eligible,q.reason);assert.equal(q.currentAnnualHousing,0);assert.ok(q.projectedAnnualHousing>0);assert.equal(q.deposit,350);
 assert.equal(executeHousingTierChange({...s,credits:s.credits+1},q,c).success,false);assert.equal(executeHousingTierChange({...s,currentPlanetId:'naboo'},q,c).success,false);
 const move=executeHousingTierChange(s,q,c);assert.ok(move.success,move.message);assert.equal(move.state.credits,s.credits-q.deposit);assert.equal(move.state.realEstate!.primaryPropertyId,null);assert.deepEqual(move.state.realEstate!.properties,s.realEstate!.properties);assert.deepEqual(move.state.relationships,s.relationships);assert.equal(move.state.settlements?.residence.planet,s.settlements?.residence.planet);assert.equal(line(move.state,'housing-rent'),-q.projectedAnnualHousing);assert.equal(line(move.state,'property-net'),line(s,'property-net'));
 const poor={...move.state,credits:-1000},berth=quoteHousingTierChange(poor,'spacer_berth',c);assert.ok(berth.eligible);assert.equal(berth.deposit,0);const down=executeHousingTierChange(poor,berth,c);assert.ok(down.success);assert.equal(down.state.credits,-1000);assert.equal(down.state.realEstate!.properties.length,2);
 const sell=quotePropertyAction(down.state,'sell',p.id),sold=executePropertyAction(down.state,sell);assert.ok(sold.success,sold.message);assert.equal(sold.state.credits,-1000+sell.proceeds);assert.equal(sold.state.realEstate!.properties.length,1);assert.equal(executePropertyAction(sold.state,sell).success,false);
});

test('uninhabitable designated deed adds no unchosen lease, deposit or shelter transfer; existing independent tier is a recurring cost only',()=>{
 const base=fixture(),p=base.realEstate!.properties[0];
 const damaged={...base,credits:-741.25,realEstate:{...base.realEstate!,properties:base.realEstate!.properties.map(v=>v.id===p.id?{...v,condition:30}:v)}};
 assert.equal(damaged.realEstate.accommodationTier,'spacer_berth');assert.equal(damaged.realEstate.primaryPropertyId,p.id);
 const forecast=getAnnualEconomyBreakdown(damaged,c,true).receipt;
 assert.ok((forecast.lines.find(v=>v.sourceId==='living-cost')?.amount??0)<0);assert.equal(forecast.lines.some(v=>v.sourceId==='housing-rent'),false);
 assert.equal(forecast.lines.find(v=>v.sourceId==='property-net')?.amount,annualPropertyQuote(damaged)!.net);
 const end=ageUpYear(damaged,c,()=>.97),actual=end.lastBudget!.receipt!;
 assert.equal(end.realEstate!.primaryPropertyId,p.id);assert.equal(end.realEstate!.properties.length,damaged.realEstate.properties.length);assert.equal(end.realEstate!.accommodationTier,'spacer_berth');assert.equal(end.settlements?.residence.planet,damaged.settlements?.residence.planet);assert.equal(end.relationships.find(r=>r.id==='dependent-child')?.currentPlanetId,'coruscant');
 assert.equal(actual.lines.some(v=>v.sourceId==='housing-rent'),false);assert.ok(actual.closingCredits<0);assert.ok((actual.lines.find(v=>v.sourceId==='living-cost')?.amount??0)<0);
 // Supported older book with an explicitly retained independent accommodation
 // tier. This does not sign a new deed or retroactive move-in deposit.
 const raw={...damaged,realEstate:{...damaged.realEstate,accommodationTier:'sector_apartment' as const}},legacy=migrateCharacterState(JSON.parse(JSON.stringify(raw)))!;
 const quote=quoteHousingTierChange(legacy,'sector_apartment',c);assert.ok(quote.currentAnnualHousing>0);assert.equal(line(legacy,'housing-rent'),-quote.currentAnnualHousing);
 const settled=ageUpYear(legacy,c,()=>.97);assert.equal(settled.lastBudget!.receipt!.lines.find(v=>v.sourceId==='housing-rent')?.amount,-quote.currentAnnualHousing);assert.equal(settled.realEstate!.properties.length,legacy.realEstate!.properties.length);assert.equal(settled.realEstate!.primaryPropertyId,p.id);assert.equal(settled.realEstate!.accommodationTier,'sector_apartment');
});
