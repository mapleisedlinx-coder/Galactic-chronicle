import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,migrateCharacterState,ageUpYear,getAnnualEconomyBreakdown,adoptFoundling,continueAsChild,selectHousingTier} from './engine';
import {buyOrLeaseProperty,installHomeFurnishing,quotePropertyAction,executePropertyAction,sellOrTerminateProperty,annualPropertyQuote,tickAnnualRealEstate,getPropertyAnnualYieldAndBonuses,housingPressureQuote} from './realEstateHousehold';
import {actSettlement,noteSettlementArrival,settlementView} from './settlements';
import {makeWorldCondition} from './livingGalaxy/world';
import {usablePropertyRecords,knownPropertyPlanet} from './propertyIntegrity';
import {enrollEducation,quoteEducationEnrollment} from './simulation/education';
import {calculateChildInheritance} from './dynastySuccession';
import {getConsortiumValuation} from './simulation/tycoon/valuation';
import type {CharacterState as Life,RelationshipRecord} from './types';
const c=buildCatalogForEra('old_republic');
test('the existing world identity registry covers every charted property location',()=>{assert.ok(c.planets.length>=178);assert.ok(c.planets.every(p=>knownPropertyPlanet(p.id)));});
function start():Life{
 const s=createCharacter(c,{name:'Housing QA',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:28,livingGalaxy:true,sandboxRules:{instability:0}},()=>.44);
 return {...s,credits:500000.25,actionsRemaining:8,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,activeSieges:[],livingGalaxy5:{...s.livingGalaxy5!,worldConditions:{}},relationships:[]};
}
const acquire=(s:Life,id='cloud_spire_suite')=>{const q=quotePropertyAction(s,'buy',id);assert.ok(q.eligible,q.reason);const r=executePropertyAction(s,q);assert.ok(r.success,r.message);assert.equal(s.credits-r.state.credits,q.cost);return r.state;};
const line=(s:Life,id:string)=>getAnnualEconomyBreakdown(s,c,true).receipt.lines.find(v=>v.sourceId===id)?.amount??0;
test('legal deed/furnishing terms survive migration and forged sale/negative upkeep/duplicates are quarantined without erasing valid possessions',()=>{
 let s=acquire(start());const id=s.realEstate!.properties[0].id;
 const furnished=installHomeFurnishing(s,id,'cantina_bar');assert.ok(furnished.success,furnished.message);s=furnished.state;
 s=acquire(s,'outer_rim_hab_unit');const valid=s.realEstate!.properties[1];
 const saved=migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
 assert.deepEqual(saved.realEstate!.properties,s.realEstate!.properties);
 for(const mutate of [(p:any)=>{p.purchaseValue=1e9},(p:any)=>{p.annualUpkeep=-1e6},(p:any)=>{p.ownership='gift'},(p:any)=>{p.installedFurnishings.push('cantina_bar')}]){
   const raw=structuredClone(s);mutate(raw.realEstate!.properties[0]);
   assert.equal(sellOrTerminateProperty(raw,id).success,false);
   const migrated=migrateCharacterState(raw)!;assert.ok(migrated);
   assert.deepEqual(migrated.realEstate!.properties,[valid]);
   assert.equal(migrated.realEstate!.quarantinedProperties?.length,1);
   assert.deepEqual(migrated.realEstate!.quarantinedProperties![0].record,raw.realEstate!.properties[0]);
   assert.equal(sellOrTerminateProperty(migrated,id).success,false);
   assert.ok(line(migrated,'property-net')<1e6);
   assert.equal(getConsortiumValuation(raw,c).realEstateValue,getConsortiumValuation(migrated,c).realEstateValue);
   assert.equal(line(raw,'property-net'),line(migrated,'property-net'));
   const actual=ageUpYear(migrated,c,()=>.45);
   assert.ok((actual.lastBudget?.receipt?.lines.find(v=>v.sourceId==='property-net')?.amount??0)<1e6);
 }
 const duplicate=structuredClone(s);duplicate.realEstate!.properties.push(duplicate.realEstate!.properties[0]);
 const restored=migrateCharacterState(duplicate)!;
 assert.deepEqual(restored.realEstate!.properties,[valid]);assert.equal(restored.realEstate!.quarantinedProperties?.length,2);
 assert.equal(usablePropertyRecords(duplicate).length,1);
 const quote=quotePropertyAction(saved,'sell',id);assert.ok(quote.eligible);const sold=executePropertyAction(saved,quote);assert.ok(sold.success);assert.equal(sold.state.credits-saved.credits,quote.proceeds);
 assert.equal(executePropertyAction(sold.state,quote).success,false);
});
test('current deed quotes reject stale balances, pending decisions and invalid acquisition; legacy signed annual cost is never clamped',()=>{
 const s=acquire(start()),id=s.realEstate!.properties[0].id,q=quotePropertyAction(s,'sell',id);
 assert.equal(executePropertyAction({...s,credits:s.credits+1},q).success,false);
 const condition=structuredClone(s);condition.realEstate!.properties[0].condition=40;
 assert.equal(executePropertyAction(condition,q).success,false);
 const pending={...s,pendingEventId:'pending'};
 assert.equal(sellOrTerminateProperty(pending,id).success,false);assert.equal(buyOrLeaseProperty(pending,'outer_rim_hab_unit','owned').success,false);
 const debt={...s,credits:-741.25};
 const invalid=buyOrLeaseProperty(debt,'outer_rim_hab_unit','gift' as never);assert.equal(invalid.success,false);assert.equal(invalid.state,debt);
 const annual=annualPropertyQuote(debt)!;assert.ok(annual.net<0);
 assert.equal(tickAnnualRealEstate(debt,()=>.9).credits,debt.credits+annual.net);
 const actual=ageUpYear(debt,c,()=>.45);assert.ok(actual.realEstate?.properties.some(p=>p.id===id));assert.equal(actual.lastBudget?.receipt?.lines.find(v=>v.sourceId==='property-net')?.amount,annual.net);
 if(actual.credits<0)assert.ok(housingPressureQuote(actual));
});
test('actual registered household move rejects stale price and changed dependent list; remote property rent/benefits do not teleport',()=>{
 const s=acquire(start());
 const rel=(id:string,role:string,age:number):RelationshipRecord=>({id,name:id,role,age,affinity:70,species:'Human',speciesId:'human',alive:true,currentPlanetId:'coruscant',currentHomeworld:'Coruscant',birthPlanetId:'coruscant',isChild:role==='Child',married:role==='Spouse'});
 const family={...s,relationships:[rel('spouse','Spouse',30),rel('child','Child',9)]};
 const arrived=noteSettlementArrival(family,{...family,currentPlanetId:'naboo'},c);
 const quote=settlementView(arrived,c)!.choices.find(x=>x.ticket.action==='household')!;
 assert.equal(quote.lock,'');
 const extra={...arrived,relationships:[...arrived.relationships,rel('new-child','Child',7)]};
 assert.equal(actSettlement(extra,c,quote.ticket),extra);
 const shock={...arrived,livingGalaxy5:{...arrived.livingGalaxy5!,worldConditions:{naboo:makeWorldCondition('naboo','Naboo','shortage',arrived.currentYear,3,'old_republic','Old Republic','QA')}}};
 const repriced=settlementView(shock,c)!.choices.find(x=>x.ticket.action==='household')!;
 assert.notEqual(repriced.credits,quote.credits);assert.equal(actSettlement(shock,c,quote.ticket),shock);
 const moved=actSettlement(arrived,c,quote.ticket);
 assert.equal(arrived.credits-moved.credits,quote.credits);assert.equal(moved.settlements?.residence.planet,'naboo');
 assert.deepEqual(moved.relationships.map(r=>r.currentPlanetId),['naboo','naboo']);
 assert.equal(moved.realEstate?.properties[0].planetId,'coruscant');
 assert.equal(line(moved,'housing-rent'),0);assert.equal(line(moved,'property-net'),line(s,'property-net'));
 assert.equal(getPropertyAnnualYieldAndBonuses(moved).moraleBonus,0);assert.ok(getPropertyAnnualYieldAndBonuses(s).moraleBonus>0);
 const adopted=adoptFoundling({...moved,actionsRemaining:8},c,undefined,()=>.42);assert.ok(adopted.success,adopted.message);assert.equal(adopted.child?.currentPlanetId,'naboo');
});

test('actual posthumous inheritance preserves genuine deed and quarantined evidence without transferable forged rights',()=>{
 let s=acquire(acquire(start()),'outer_rim_hab_unit');const good=s.realEstate!.properties[1],bad=s.realEstate!.properties[0];
 const a=adoptFoundling(s,c,undefined,()=>.42);assert.ok(a.success,a.message);s=a.state;
 const raw=structuredClone(s);raw.realEstate!.properties[0].purchaseValue=1e9;raw.alive=false;
 const child=a.child!;
 const actual=calculateChildInheritance(raw,true,child.id);
 assert.deepEqual(actual.realEstatePropertyIds,[good.id]);
 const successor=continueAsChild(raw,child.id,c,()=>.44);
 assert.ok(successor.success,successor.message);
 assert.deepEqual(successor.state.realEstate?.properties.map(p=>p.id),[good.id]);
 assert.equal(successor.state.realEstate?.quarantinedProperties?.length,1);
 assert.equal((successor.state.realEstate?.quarantinedProperties?.[0].record as {id:string}).id,bad.id);
});

test('a real relocation keeps the actual paid education record and earned progress intact',()=>{
 const s=start(),program=c.life.educationPrograms!.find(p=>quoteEducationEnrollment(s,p.id,c).eligible)!;
 const enrolled=enrollEducation(s,program.id,c);assert.ok(enrolled.success,enrolled.message);
 const paid=enrolled.state.activeEducation!;assert.ok(paid.receipt);
 const arrived=noteSettlementArrival(enrolled.state,{...enrolled.state,currentPlanetId:'naboo'},c);
 const move=settlementView(arrived,c)!.choices.find(x=>x.ticket.action==='settle')!;
 const moved=actSettlement(arrived,c,move.ticket);assert.equal(moved.settlements!.residence.planet,'naboo');
 assert.deepEqual(moved.activeEducation,paid);
 assert.equal(arrived.credits-moved.credits,move.credits);
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(moved)))!;
 assert.deepEqual(restored.activeEducation,paid);
});

test('independent accommodation stays paid without manufactured deeds; actual lease termination never revives old tier rent',()=>{
 const base=start();
 const picked=selectHousingTier(base,'sector_apartment',c);assert.ok(picked.success,picked.message);
 const tier=picked.state;const paidTier=line(tier,'housing-rent');assert.ok(paidTier<0);
 const bought=acquire(tier,'outer_rim_hab_unit');
 assert.equal(bought.realEstate!.properties.length,1);
 const owned=bought.realEstate!.properties[0];
 assert.equal(owned.ownership,'owned');assert.equal(owned.mode,'rental');
 assert.equal(bought.realEstate!.accommodationTier,'sector_apartment');
 assert.equal(line(bought,'housing-rent'),paidTier);
 assert.equal(bought.realEstate!.properties.some(p=>p.id.startsWith('prop_migrated_')),false);
 const dispose=quotePropertyAction(bought,'sell',owned.id);
 const sold=executePropertyAction(bought,dispose);assert.ok(sold.success);
 assert.equal(sold.state.credits-bought.credits,dispose.proceeds);
 assert.equal(line(sold.state,'housing-rent'),paidTier);
 const leased=quotePropertyAction(bought,'lease','sector_sky_apartment');
 const actual=executePropertyAction(bought,leased);assert.ok(actual.success,actual.message);
 const actualLease=actual.state.realEstate!.properties.find(p=>p.ownership==='leased')!;
 assert.equal(bought.credits-actual.state.credits,leased.cost);
 assert.equal(actual.state.realEstate!.accommodationTier,'spacer_berth');
 assert.equal(line(actual.state,'housing-rent'),0);
 const endLease=quotePropertyAction(actual.state,'sell',actualLease.id);
 const terminated=executePropertyAction(actual.state,endLease);assert.ok(terminated.success);
 assert.equal(terminated.state.credits,actual.state.credits);
 assert.equal(terminated.state.realEstate!.properties[0].id,owned.id);
 assert.equal(line(terminated.state,'housing-rent'),0);
 // Earlier builds could actually persist a migrated catalog lease. Keep its
 // original valid terms and cost, then allow lawful termination without revival.
 const legacy=structuredClone(actual.state);
 const persisted=legacy.realEstate!.properties.find(p=>p.id===actualLease.id)!;
 persisted.id='prop_migrated_sector_sky_apartment';legacy.realEstate!.primaryPropertyId=persisted.id;
 legacy.realEstate!.accommodationTier='sector_apartment';
 const loaded=migrateCharacterState(legacy)!;
 assert.equal(loaded.realEstate!.properties.find(p=>p.id===persisted.id)?.annualUpkeep,actualLease.annualUpkeep);
 assert.equal(line(loaded,'housing-rent'),0);
 const oldEnd=executePropertyAction(loaded,quotePropertyAction(loaded,'sell',persisted.id));assert.ok(oldEnd.success);
 assert.equal(line(oldEnd.state,'housing-rent'),0);
 assert.equal(oldEnd.state.realEstate!.accommodationTier,'spacer_berth');
 const settled=ageUpYear(oldEnd.state,c,()=>.45);
 assert.equal(settled.lastBudget?.receipt?.lines.some(l=>l.sourceId==='housing-rent'),false);
 assert.ok(settled.realEstate!.properties.some(p=>p.id===owned.id));
});
