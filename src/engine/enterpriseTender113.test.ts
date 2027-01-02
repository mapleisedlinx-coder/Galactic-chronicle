import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {ageUpYear,applyForJob,createCharacter,migrateCharacterState} from './engine';
import {getBusinessTierFromJobId,getBusinessGovernmentContractPreview,runBusinessGovernmentContract,withdrawBusinessGovernmentContract,syncBusinessEmpireOnJobChange,transferBusinessCapital} from './businessEmpire';
import {treasuryOf} from './businessTreasury';
import {ensureLivingGalaxy5} from './livingGalaxy5';
import {makeWorldCondition} from './livingGalaxy/world';
import type {CharacterState} from './types';
const c=buildCatalogForEra('old_republic');
const t=(tier:number)=>c.jobs.find(j=>getBusinessTierFromJobId(j.id)===tier)!;
const book=(s:CharacterState)=>treasuryOf(s.businessEmpire!);
const clone=(s:CharacterState):CharacterState=>JSON.parse(JSON.stringify(s));
function fixture(){
 const fresh={...createCharacter(c,{name:'Tender proprietor',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',startingAge:30,homeworld:'Coruscant',sandboxRules:{difficulty:'standard',instability:0}},makeSeededRng(108)),credits:50000,actionsRemaining:8};
 const hired=applyForJob(fresh,t(1).id,c);assert.ok(hired.success,hired.message);
 // Controlled Tier 2 role, not a claimed organic promotion. Charter and capital are real actions.
 const owner=syncBusinessEmpireOnJobChange({...hired.state,currentJobId:t(2).id},c),funded=transferBusinessCapital(owner,c,'contribute',12000);
 assert.ok(funded.success,funded.message);return funded.state;
}
function bidAndSettle(){
 const owner=fixture(),q=getBusinessGovernmentContractPreview(owner,c);assert.ok(q.canFulfill,q.lockedReason??'');
 const bid=runBusinessGovernmentContract(owner,c,q);assert.ok(bid.success,bid.message);assert.equal(bid.state.credits,owner.credits);
 const s=ageUpYear(bid.state,c,()=>.97);assert.equal(s.currentYear,bid.state.currentYear+1);assert.ok(book(s).lastAnnual);
 return {bid:bid.state,s,q};
}
test('actual paid tender binds site and annual evidence; signed delivery is company-only and historical receipt cannot pay again',()=>{
 const {bid,s,q}=bidAndSettle(),tender=book(bid).tender!,delivery=getBusinessGovernmentContractPreview(s,c);
 assert.equal(tender.branchId,q.branchId);assert.equal(tender.controllerId,q.controllerId);assert.equal(tender.sourceRoute,q.route);
 assert.equal(getBusinessGovernmentContractPreview({...bid,currentYear:s.currentYear},c).canFulfill,false);
 assert.ok(delivery.canFulfill,delivery.lockedReason??'');assert.equal(delivery.operationYear,s.currentYear);
 const stale=transferBusinessCapital(s,c,'contribute',100);assert.ok(stale.success,stale.message);assert.equal(runBusinessGovernmentContract(stale.state,c,delivery).success,false);
 const r=runBusinessGovernmentContract(s,c,delivery);assert.ok(r.success,r.message);assert.equal(r.state.credits,s.credits);assert.equal(r.state.actionsRemaining,s.actionsRemaining-1);assert.deepEqual(r.state.factionRep,s.factionRep);assert.deepEqual(r.state.tycoonEmpire,s.tycoonEmpire);
 const outcome=book(r.state).lastTenderOutcome!;assert.equal(outcome.kind,'delivered');assert.equal(outcome.payout,q.payout);assert.equal(outcome.netMargin,q.payout-q.cost);assert.equal(outcome.deliveryReceipt!.closingCash-outcome.deliveryReceipt!.openingCash,q.payout);assert.deepEqual(outcome.operatingReceipt,book(s).lastAnnual);assert.equal(outcome.deliveryReceipt!.lines[0].householdDelta,0);
 assert.equal(runBusinessGovernmentContract(r.state,c).success,false);
 const saved=transferBusinessCapital(r.state,c,'contribute',100);assert.ok(saved.success,saved.message);
 const loaded=migrateCharacterState(clone(saved.state))!;assert.deepEqual(book(loaded).lastTenderOutcome,outcome);
 const malformed=clone(loaded);malformed.businessEmpire!.treasury!.lastTenderOutcome!.netMargin++;
 const imported=migrateCharacterState(malformed)!;assert.equal(book(imported).lastTenderOutcome,undefined);assert.equal(book(imported).cash,book(loaded).cash);assert.equal(book(imported).quarantined,undefined);
});
test('actual blockade prevents delivery; withdrawal records sunk company expense without refund, another AP or rebid',()=>{
 const {s,q}=bidAndSettle(),planet=c.planets.find(p=>p.id===s.currentPlanetId)!,living=ensureLivingGalaxy5(s,c);
 const blockade=makeWorldCondition(planet.id,planet.name,'blockade',s.currentYear,3,s.factionId,'Controlled blockade','QA fixture');
 const blocked={...s,livingGalaxy5:{...living,worldConditions:{...living.worldConditions,[planet.id]:blockade}}};
 const preview=getBusinessGovernmentContractPreview(blocked,c);assert.equal(preview.canFulfill,false);assert.match(preview.lockedReason??'',/blockade/i);assert.equal(preview.canWithdraw,true);assert.equal(runBusinessGovernmentContract(blocked,c,preview).state,blocked);
 const withdrawn=withdrawBusinessGovernmentContract(blocked,c,preview);assert.ok(withdrawn.success,withdrawn.message);assert.equal(withdrawn.state.actionsRemaining,blocked.actionsRemaining);assert.equal(withdrawn.state.credits,blocked.credits);assert.equal(book(withdrawn.state).cash,book(blocked).cash);assert.equal(book(withdrawn.state).tender,undefined);assert.equal(book(withdrawn.state).lastTenderOutcome!.kind,'withdrawn');assert.equal(book(withdrawn.state).lastTenderOutcome!.netMargin,-q.cost);assert.equal(runBusinessGovernmentContract(withdrawn.state,c).success,false);
});
test('actual old-schema funded tender can deliver, but a missing or ambiguous recorded site and partial proof cannot',()=>{
 const {s}=bidAndSettle(),old=clone(s),tender=old.businessEmpire!.treasury!.tender!;
 delete tender.sourceRoute;delete tender.branchId;delete tender.branchOpenedYear;delete tender.controllerId;
 const restored=migrateCharacterState(old)!;assert.ok(getBusinessGovernmentContractPreview(restored,c).canFulfill);
 assert.ok(runBusinessGovernmentContract(restored,c).success);
 const missing=clone(s);missing.businessEmpire!.branches=[];assert.equal(runBusinessGovernmentContract(missing,c).state,missing);
 const duplicate=clone(s);duplicate.businessEmpire!.branches.push(duplicate.businessEmpire!.branches[0]);assert.equal(runBusinessGovernmentContract(duplicate,c).state,duplicate);
 const unpaid=clone(s);unpaid.businessEmpire!.treasury!.lastAnnual!.operatingPaid--;assert.equal(runBusinessGovernmentContract(unpaid,c).state,unpaid);
});
