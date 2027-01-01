import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra } from './testCatalog';
import { ageUpYear, interactWithRelationship, createCharacter, continueAsChild, getAnnualEconomyBreakdown } from './engine';
import { getSpouseHouseholdIncome } from './everydayLife';
import { custodySupportQuote, financeQuote, setCustodyPlan, setFamilyFinance, familyRealismStories, tickFamilyRealism } from './familyRealism';
import { familyBudgetQuote, setHouseholdPlan } from './lifePath';
import { migrateCharacterState } from './simulation/saveGame';
import { relocateChildToParentPlanet } from './dynasty/mentorship';
import { divorceSpouse } from './personal/family';
import { buildDefaultBusinessEmpireState } from './businessEmpire';
import { companySuccession, calculateChildInheritance, setUnifiedEstateWill } from './dynasty/estate';
import type { CharacterState as Life, RelationshipRecord } from './types';

const c=buildCatalogForEra('clone_wars');
const spouse:RelationshipRecord={id:'partner',name:'Partner',role:'Spouse',married:true,alive:true,age:35,species:'Human',affinity:90,currentPlanetId:'naboo',currentHomeworld:'Naboo'};
const kid=(id:string,age:number,coParentId=spouse.id):RelationshipRecord=>({id,name:id,role:'Child',species:'Human',speciesId:'human',alive:true,age,affinity:75,isChild:true,coParentId,currentPlanetId:'coruscant',currentHomeworld:'Coruscant'});
function life():Life{
 const era=c.eras.find(e=>e.id==='clone_wars')!;
 const s=createCharacter(c,{name:'Custody parent',eraId:era.id,speciesId:'human',factionId:era.defaultFactionId,startingAge:35,homeworld:'Coruscant'},()=>.42);
 return {...s,credits:100000,actionsRemaining:4,relationships:[spouse,kid('young',7),kid('adult',20),kid('unrelated',9,'other-parent')],pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingProceduralEvent:null};
}
test('joint finances change household income once per year and never grant access to underage characters',()=>{
 const s=life(),gross=getSpouseHouseholdIncome(s,c), next=setFamilyFinance(s,'separate');
 assert.ok(gross>0);assert.equal(getSpouseHouseholdIncome(next,c),Math.round(gross*.25));
 assert.equal(financeQuote(next)?.plan,'separate'); assert.equal(setFamilyFinance(next,'pooled'),next);
 const minor={...s,age:16};assert.equal(setFamilyFinance(minor,'pooled'),minor);assert.deepEqual(familyRealismStories(minor,c),[]);
 const ledger=getAnnualEconomyBreakdown(s,c,true),updated=getAnnualEconomyBreakdown(next,c,true);
 assert.equal(ledger.assetIncome-updated.assetIncome,gross-Math.round(gross*.25));
});
test('divorce uses the actual co-parent, detaches joint household, offers custody and settles support exactly once',()=>{
 const s=life(),result=divorceSpouse(setFamilyFinance(s,'separate'),spouse.id);assert.ok(result.ok);
 const r=result.state;assert.equal(r.familyFinance,undefined);assert.equal(custodySupportQuote(r).amount,180);
 assert.equal(r.relationships.find(x=>x.id==='adult')?.custody,undefined);assert.equal(r.relationships.find(x=>x.id==='unrelated')?.custody,undefined);
 const primary=setCustodyPlan(r,'young','primary');assert.equal(custodySupportQuote(primary).amount,480);
 const primaryBudget=setHouseholdPlan(primary,'enrichment'),q=familyBudgetQuote(primaryBudget);
 assert.equal(q.amount,600);assert.equal(q.custodyOverlap,300);assert.equal(q.support,180);
 assert.equal(getAnnualEconomyBreakdown(primaryBudget,c,true).assetUpkeep,getAnnualEconomyBreakdown(primary,c,true).assetUpkeep+300);
 const other=setCustodyPlan(r,'young','other',c);assert.ok(other.credits<r.credits);assert.equal(custodySupportQuote(other).amount,360);assert.equal(other.relationships.find(x=>x.id==='young')?.currentPlanetId,'naboo');assert.equal(setCustodyPlan(other,'young','primary'),other);
 assert.equal(relocateChildToParentPlanet(other,'young',c).state,other);
 assert.equal(migrateCharacterState(JSON.parse(JSON.stringify(other)))?.relationships.find(x=>x.id==='young')?.custody?.plan,'other');
 assert.equal(getAnnualEconomyBreakdown(r,c,true).assetUpkeep+180,getAnnualEconomyBreakdown(other,c,true).assetUpkeep);
 assert.equal(ageUpYear(other,c,()=>.82).lastBudget?.recurring,(ageUpYear(r,c,()=>.82).lastBudget?.recurring??0)-180);
 const aged={...other,age:36,currentYear:other.currentYear+1,relationships:other.relationships.map(x=>x.id==='young'?{...x,age:18}:x)};
 assert.equal(tickFamilyRealism(other,aged).relationships.find(x=>x.id==='young')?.custody,undefined);assert.equal(custodySupportQuote(aged).amount,0);
 const settled=tickFamilyRealism(other,aged);assert.equal(tickFamilyRealism(other,settled),settled);
 assert.equal(divorceSpouse(r,spouse.id).ok,false);
});
test('designated company successor receives the entire going concern and corporate premises; siblings have no duplicate firms',()=>{
 const seed=life();const firm=buildDefaultBusinessEmpireState(seed,c);
 const parent:Life={...seed,alive:false,designatedHeirId:'adult',businessEmpire:{...firm,history:[{year:seed.currentYear-1,age:34,tier:1,revenue:100000,dividend:10000,branches:1,staff:1,valuation:100000,sharePrice:0}]},ownedVenues:[{id:'firm-premise',name:'Firm venue',typeId:'spaceport_cantina',planet:'Naboo',planetId:'naboo',securityTier:1,operatingPolicy:'legitimate',baseAnnualProfit:100,companyOwned:true}]};
 assert.equal(companySuccession(parent,'adult',true).receives,true);assert.equal(companySuccession(parent,'young',true).receives,false);
 assert.equal(companySuccession({...parent,businessEmpire:{...parent.businessEmpire!,history:[]}},'adult',true).stake,1750);
 assert.ok(calculateChildInheritance(parent,true,'adult').venueIds?.includes('firm-premise'));
 assert.ok(!calculateChildInheritance(parent,true,'young').venueIds?.includes('firm-premise'));
 const succeeded=continueAsChild(parent,'adult',c,()=>.42);assert.ok(succeeded.success&&succeeded.state.businessEmpire);assert.ok(succeeded.state.ownedVenues?.some(v=>v.companyOwned));assert.ok(succeeded.state.homecoming?.dispute);
 const other=continueAsChild(parent,'young',c,()=>.42);assert.equal(other.state.businessEmpire,undefined);assert.ok(!other.state.ownedVenues?.some(v=>v.companyOwned));
 assert.equal(companySuccession({...parent,alive:true,designatedHeirId:undefined},'adult',false).receives,false);
 const charity=setUnifiedEstateWill({...parent,alive:true},'galactic_charity');assert.ok(charity.success);assert.equal(companySuccession({...charity.state,alive:false},'adult',true).receives,false);
});

test('actual consortium subsidiaries follow one designated heir, never a sibling or charitable bequest',async()=>{
 const {ensureTycoonEmpireState,SUBSIDIARY_TARGETS,getTycoonAnnualEconomy}=await import('./simulation/tycoonEmpire');
 const {consortiumSuccession}=await import('./dynasty/estate');
 const s=life(),firm={...ensureTycoonEmpireState(s),acquiredSubsidiaryIds:[SUBSIDIARY_TARGETS[0].id],ipoPublic:true};
 const parent={...s,alive:false,designatedHeirId:'adult',tycoonEmpire:firm};
 assert.ok(consortiumSuccession(parent,'adult',true).receives);
 assert.ok(consortiumSuccession(parent,'adult',true).stake>0);
 const heir=continueAsChild(parent,'adult',c,()=>.42);
 assert.ok(heir.success);assert.deepEqual(heir.state.tycoonEmpire?.acquiredSubsidiaryIds,firm.acquiredSubsidiaryIds);
 assert.ok(getTycoonAnnualEconomy(heir.state).annualDividend>0);
 const sibling=continueAsChild(parent,'young',c,()=>.42);
 assert.ok(sibling.success);assert.equal(sibling.state.tycoonEmpire?.acquiredSubsidiaryIds.length??0,0);
 const living=continueAsChild({...parent,alive:true,designatedHeirId:undefined},'adult',c,()=>.42);
 assert.ok(living.success);assert.equal(living.state.tycoonEmpire?.acquiredSubsidiaryIds.length??0,0);
 const charity=setUnifiedEstateWill({...parent,alive:true},'galactic_charity');
 assert.ok(charity.success);
 const charitable=continueAsChild({...charity.state,alive:false},'adult',c,()=>.42);
 assert.ok(charitable.success);assert.equal(charitable.state.tycoonEmpire?.acquiredSubsidiaryIds.length??0,0);
});

test('minor separated from an unmarried co-parent receives support; death returns child to surviving parent',()=>{
 const original=life(),s={...original,relationships:original.relationships.map(r=>r.id===spouse.id?{...r,role:'Partner',married:false}:r)};
 const broken=interactWithRelationship(s,spouse.id,'breakup',()=>.4);
 assert.ok(broken.success,broken.message);
 assert.equal(custodySupportQuote(broken.state).amount,180);
 assert.equal(broken.state.relationships.find(r=>r.id==='unrelated')?.custody,undefined);
 const other=setCustodyPlan(broken.state,'young','other',c);
 const next={...other,currentYear:other.currentYear+1,relationships:other.relationships.map(r=>r.id===spouse.id?{...r,alive:false}:r)};
 const settled=tickFamilyRealism(other,next,c);
 assert.equal(settled.relationships.find(r=>r.id==='young')?.custody,undefined);
 assert.equal(settled.relationships.find(r=>r.id==='young')?.currentPlanetId,'naboo');
 assert.equal(custodySupportQuote(settled).amount,0);
 const detained={...next,relationships:next.relationships.map(r=>r.id===spouse.id?{...r,alive:true,detained:true}:r)};
 const safe=tickFamilyRealism(other,detained,c);
 assert.equal(safe.relationships.find(r=>r.id==='young')?.custody?.plan,'primary');
 assert.equal(safe.relationships.find(r=>r.id==='young')?.currentPlanetId,'naboo');
 assert.equal(setCustodyPlan(safe,'young','shared',c),safe);
 assert.equal(custodySupportQuote(safe).amount,480);
});

test('actual annual spouse transfer and personal savings reconcile from the same opening gross under each agreement',()=>{
 for(const plan of ['pooled','shared_expenses','separate'] as const){
  const before=life();
  const funded:Life={...before,relationships:before.relationships.map(r=>r.id===spouse.id?{...r,autonomousLife:{contactId:r.id,track:'technical',careerStep:4,yearsInRole:5,income:5035,lastIncome:5035,savings:18375,factionId:before.factionId,loyalty:65,controller:before.factionId,lastYear:before.currentYear,children:0,history:[]}}:r)};
  const s=setFamilyFinance(funded,plan);
  const forecast=getAnnualEconomyBreakdown(s,c,true).receipt.lines.find(x=>x.sourceId==='spouse-income')!.amount;
  const after=ageUpYear(s,c,()=>.82);
  const actual=after.lastBudget!.receipt!.lines.find(x=>x.sourceId==='spouse-income')!.amount;
  const profile=after.relationships.find(r=>r.id===spouse.id)!.autonomousLife!;
  const receipt=profile.householdSettlement!;
  assert.equal(forecast,actual);assert.equal(receipt.owner,s.id);assert.equal(receipt.contactId,spouse.id);assert.equal(receipt.year,after.currentYear);
  assert.equal(receipt.transferred,actual);assert.equal(receipt.retained+receipt.transferred,receipt.gross);
  assert.equal(receipt.savingsBefore,18375);assert.equal(receipt.savingsAfter,profile.savings);
  assert.ok(receipt.savingsAfter-receipt.savingsBefore<=Math.round(receipt.retained*.18));
  if(plan==='pooled'){assert.equal(receipt.retained,0);assert.ok(profile.savings<=18375);}
  const restored=migrateCharacterState(JSON.parse(JSON.stringify(after)),false);
  assert.ok(restored);assert.deepEqual(restored.relationships.find(r=>r.id===spouse.id)?.autonomousLife?.householdSettlement,receipt);
 }
});
