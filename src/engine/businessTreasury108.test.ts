import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {ageUpYear,applyForJob,createCharacter,getAnnualEconomyBreakdown,migrateCharacterState,resolveEventChoice} from './engine';
import {computeBusinessEmpireSnapshot,getBusinessTierFromJobId,quoteBusinessTransfer,transferBusinessCapital,runBusinessGovernmentContract,getBusinessGovernmentContractPreview,syncBusinessEmpireOnJobChange,hireBusinessStaff,inheritBusinessEmpireForHeir} from './businessEmpire';
import {treasuryOf,applyCompanyOperations,type BusinessCashReceipt} from './businessTreasury';
import {activateWorld} from './livingWorld';
import {opening} from './regions';
import {ensureLivingGalaxy5} from './livingGalaxy5';
import {makeWorldCondition} from './livingGalaxy/world';
import {perform,production} from './farshore';
import type {CharacterState} from './types';
const c=buildCatalogForEra('old_republic');
const t=(tier:number)=>c.jobs.find(j=>getBusinessTierFromJobId(j.id)===tier)!;
const line=(s:ReturnType<typeof getAnnualEconomyBreakdown>['receipt'],id:string)=>s.lines.filter(l=>l.sourceId===id).reduce((a,l)=>a+l.amount,0);
function base(difficulty:'standard'|'hard'|'survival'='standard',calm=false){return {...createCharacter(c,{name:'Enterprise test',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',startingAge:30,...(calm?{homeworld:'Coruscant'}:{}),sandboxRules:{difficulty,...(calm?{instability:0}:{})}},makeSeededRng(108)),credits:50000,actionsRemaining:8};}
function founder(difficulty:'standard'|'hard'|'survival'='standard',calm=false){const hired=applyForJob(base(difficulty,calm),t(1).id,c);assert.ok(hired.success,hired.message);return hired.state;}
function assertReceipt(r:BusinessCashReceipt){assert.equal(r.openingCash+r.lines.reduce((a,l)=>a+l.cashDelta,0),r.closingCash);assert.equal(r.openingArrears+r.lines.reduce((a,l)=>a+l.arrearsDelta,0),r.closingArrears);assert.ok(r.closingCash>=0&&r.closingArrears>=0);}
const fund=(s:CharacterState,amount:number)=>{const q=quoteBusinessTransfer(s,c,'contribute',amount),r=transferBusinessCapital(s,c,'contribute',amount,q);assert.ok(r.success,r.message);return r.state;};

test('actual founder capital, annual operating receipt, bounded return, migration and quarantine separate household from charter',()=>{
 const s=founder();assert.equal(treasuryOf(s.businessEmpire!).cash,0);
 const quoted=quoteBusinessTransfer(s,c,'contribute',12000);assert.ok(quoted.eligible);assert.equal(quoted.apCost,1);
 const funded=transferBusinessCapital(s,c,'contribute',12000,quoted);assert.ok(funded.success,funded.message);
 assert.equal(funded.state.credits,s.credits-12000);assert.equal(funded.state.actionsRemaining,s.actionsRemaining-1);
 const b=treasuryOf(funded.state.businessEmpire!);assert.equal(b.cash,12000);assert.ok(b.lastAction);assertReceipt(b.lastAction!);
 assert.equal(b.lastAction!.lines[0].householdDelta,-12000);
 assert.equal(transferBusinessCapital({...funded.state,currentYear:s.currentYear+1},c,'contribute',12000,quoted).success,false);
 assert.equal(transferBusinessCapital({...funded.state,pendingEventId:'busy'},c,'contribute',1).success,false);
 const snapshot=computeBusinessEmpireSnapshot(funded.state,c),forecast=getAnnualEconomyBreakdown(funded.state,c,true),next=ageUpYear(funded.state,c,()=>.97);
 const settled=treasuryOf(next.businessEmpire!).lastAnnual!;assertReceipt(settled);assert.deepEqual(settled,snapshot.operatingReceipt);
 assert.equal(line(forecast.receipt,'salary'),settled.ownerCompensation);assert.equal(line(next.lastBudget!.receipt!,'salary'),settled.ownerCompensation);
 assert.equal(line(next.lastBudget!.receipt!,'business-dividend'),settled.ownerDividend);
 assert.equal(applyCompanyOperations(next.businessEmpire!,settled),next.businessEmpire);assert.equal(applyCompanyOperations(next.businessEmpire!,{...settled,year:settled.year-1}),next.businessEmpire);
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(next)))!;assert.deepEqual(loaded.businessEmpire!.treasury,next.businessEmpire!.treasury);
 const legacy=JSON.parse(JSON.stringify(s)) as CharacterState;delete legacy.businessEmpire!.treasury;
 const restored=migrateCharacterState(legacy)!;assert.equal(treasuryOf(restored.businessEmpire!).cash,0);assert.equal(restored.credits,s.credits);
 const q=quoteBusinessTransfer(loaded,c,'return-capital',1000);assert.ok(q.eligible,q.reason);
 const returned=transferBusinessCapital(loaded,c,'return-capital',1000,q);assert.ok(returned.success,returned.message);assert.equal(returned.state.credits,loaded.credits+1000);
 assert.equal(treasuryOf(returned.state.businessEmpire!).returnedCapital,1000);assertReceipt(treasuryOf(returned.state.businessEmpire!).lastAction!);
 const noReceipt=JSON.parse(JSON.stringify(s)) as CharacterState;Object.assign(noReceipt.businessEmpire!.treasury!,{cash:1000000,contributed:1000000});
 const noReceiptLoaded=migrateCharacterState(noReceipt)!;assert.equal(treasuryOf(noReceiptLoaded.businessEmpire!).quarantined,true);
 const phantomDraw=transferBusinessCapital(noReceiptLoaded,c,'return-capital',100000);assert.equal(phantomDraw.success,false);assert.equal(phantomDraw.state.credits,s.credits);
 const fabricatedCapital=JSON.parse(JSON.stringify(returned.state)) as CharacterState;fabricatedCapital.businessEmpire!.treasury!.contributed+=1000000;
 const badCapital=migrateCharacterState(fabricatedCapital)!;assert.equal(treasuryOf(badCapital.businessEmpire!).quarantined,true);assert.equal(transferBusinessCapital(badCapital,c,'return-capital',1000).state,badCapital);
 const corrupt=JSON.parse(JSON.stringify(returned.state)) as CharacterState;corrupt.businessEmpire!.treasury!.cash+=12345;
 const quarantined=migrateCharacterState(corrupt)!;assert.equal(treasuryOf(quarantined.businessEmpire!).quarantined,true);assert.equal(computeBusinessEmpireSnapshot(quarantined,c).annualOwnerCompensation,0);assert.equal(transferBusinessCapital(quarantined,c,'contribute',1).success,false);
 const future=JSON.parse(JSON.stringify(returned.state)) as CharacterState;future.businessEmpire!.treasury!.lastAction!.year=future.currentYear+10;assert.equal(treasuryOf(migrateCharacterState(future)!.businessEmpire!).quarantined,true);
 const heir=inheritBusinessEmpireForHeir(returned.state,base());assert.equal(heir.businessEmpire!.charterId,returned.state.businessEmpire!.charterId);assert.deepEqual(heir.businessEmpire!.treasury,returned.state.businessEmpire!.treasury);assert.equal(heir.credits,base().credits);
});

test('actual annual market loss is an arrear, no household guarantor; contribution and explicit company payment recover',()=>{
 // Mature controlled balance-sheet stress, not a claim of naturally earned Tier20.
 const s=founder(),planet=c.planets.find(p=>p.id===s.currentPlanetId)!,winds=opening(s,c),living=ensureLivingGalaxy5(s,c);
 const condition=makeWorldCondition(planet.id,planet.name,'blockade',s.currentYear,3,s.factionId,'Controlled adverse environment','QA fixture');
 const mature=syncBusinessEmpireOnJobChange({...s,currentJobId:t(20).id},c);
 // This controlled stress scenario explicitly supplies a real, available
 // local adult confidant. 11.1 no longer invents a local witness from an
 // adult-start family whose present location was never established.
 const witness={id:'enterprise-local-witness',name:'Local mentor witness',role:'Mentor',age:35,alive:true,affinity:80,species:'Human',speciesId:'human',currentPlanetId:planet.id,currentHomeworld:planet.name};
 const distressed={...mature,relationships:[witness],businessEmpire:{...mature.businessEmpire!,staffCount:250000,isPublic:true},galactic_heat:100,
  winds:{...winds,regions:winds.regions.map(r=>r.name===planet.region?{...r,jobs:0}:r)},livingGalaxy5:{...living,worldConditions:{...living.worldConditions,[planet.id]:condition}}};
 const q=computeBusinessEmpireSnapshot(distressed,c),annual=q.operatingReceipt;assert.ok(q.annualOperatingLoss>0);assert.ok(annual.closingArrears>0);assertReceipt(annual);assert.equal(annual.ownerCompensation,0);assert.equal(annual.ownerDividend,0);
 const next=ageUpYear(distressed,c,()=>.97),b=treasuryOf(next.businessEmpire!);assert.deepEqual(b.lastAnnual,annual);
 assert.equal(line(next.lastBudget!.receipt!,'salary'),0);assert.equal(line(next.lastBudget!.receipt!,'business-dividend'),0);
 assert.equal(b.cash,0);assert.equal(b.arrears,annual.closingArrears);assert.equal(hireBusinessStaff(next,c).success,false);
 // The severe heat fixture produces a real annual decision. Resolve it using
 // the engine before the company can receive capital; no extra cash/AP granted.
 assert.equal(next.pendingProceduralEvent?.id,'reactive_notoriety_home_stakeout');assert.ok(next.pendingProceduralEvent?.prompt.includes(witness.name));assert.equal(transferBusinessCapital(next,c,'contribute',b.arrears+1000).success,false);
 const resolved=resolveEventChoice(next,next.pendingProceduralEvent!.choices[0].id,c,()=>.97);assert.ok(resolved.success,resolved.message);
 const ready=resolved.state;assert.equal(ready.pendingEventId,null);assert.equal(ready.pendingProceduralEvent,null);assert.ok(ready.credits>=b.arrears+1000);
 const funded=fund(ready,b.arrears+1000),household=funded.credits;
 const paid=transferBusinessCapital(funded,c,'pay-arrears',b.arrears);assert.ok(paid.success,paid.message);assert.equal(paid.state.credits,household);assert.equal(treasuryOf(paid.state.businessEmpire!).cash,1000);assert.equal(treasuryOf(paid.state.businessEmpire!).arrears,0);assertReceipt(treasuryOf(paid.state.businessEmpire!).lastAction!);
});

test('company tender funded bid, real next-year delivery and explicit stale/pending/foreign denial; private cash unchanged',()=>{
 const s=fund(syncBusinessEmpireOnJobChange({...founder('standard',true),currentJobId:t(2).id},c),12000),preview=getBusinessGovernmentContractPreview(s,c);assert.ok(preview.canFulfill,preview.lockedReason??'');assert.equal(preview.phase,'bid');
 assert.equal(runBusinessGovernmentContract({...s,pendingEventId:'crisis'},c,preview).success,false);
 const bid=runBusinessGovernmentContract(s,c,preview);assert.ok(bid.success,bid.message);assert.equal(bid.state.credits,s.credits);assert.equal(treasuryOf(bid.state.businessEmpire!).cash,treasuryOf(s.businessEmpire!).cash-preview.cost);assertReceipt(treasuryOf(bid.state.businessEmpire!).lastAction!);
 const tender=treasuryOf(bid.state.businessEmpire!).tender!;assert.deepEqual(tender.procurementReceipt,treasuryOf(bid.state.businessEmpire!).lastAction);assert.equal(tender.procurementReceipt.referenceId,tender.id);
 assert.equal(bid.state.businessEmpire?.contractsFulfilled??0,0);assert.equal(runBusinessGovernmentContract(bid.state,c).success,false);
 // A legitimate contribution is not proof of procurement; an invented tender cannot mint a payout.
 const malformed=JSON.parse(JSON.stringify(s)) as CharacterState;
 const book=malformed.businessEmpire!.treasury!,fakeYear=s.currentYear-1;
 Object.assign(book,{tender:{id:'tender/'+book.charterId+'/'+s.id+'/'+fakeYear,charterId:book.charterId,ownerId:s.id,year:fakeYear,dueYear:s.currentYear,planetId:s.currentPlanetId,eraId:s.eraId,industryId:s.businessEmpire!.industryId,agencyName:'Fake Authority',deliverable:'Nothing supplied',cost:1,payout:1000000}});
 const forged=migrateCharacterState(malformed)!;assert.equal(treasuryOf(forged.businessEmpire!).quarantined,true);assert.equal(runBusinessGovernmentContract(forged,c).state,forged);
 // Later legitimate actions may replace lastAction, but the tender retains its paid proof.
 const afterward=fund(bid.state,100),saved=migrateCharacterState(JSON.parse(JSON.stringify(afterward)))!;
 assert.equal(treasuryOf(saved.businessEmpire!).lastAction!.lines[0].source,'contribute');assert.deepEqual(treasuryOf(saved.businessEmpire!).tender!.procurementReceipt,tender.procurementReceipt);
 const advanced=migrateCharacterState(JSON.parse(JSON.stringify(ageUpYear(saved,c,()=>.97))))!,delivery=getBusinessGovernmentContractPreview(advanced,c);assert.equal(delivery.phase,'delivery');assert.ok(delivery.canFulfill,delivery.lockedReason??'');
 const fakeAuthority=JSON.parse(JSON.stringify(advanced)) as CharacterState;fakeAuthority.businessEmpire!.treasury!.tender!.agencyName='Fake Authority';
 const importedAuthority=migrateCharacterState(fakeAuthority)!;assert.equal(runBusinessGovernmentContract(importedAuthority,c).state,importedAuthority);
 const fakePayment=JSON.parse(JSON.stringify(advanced)) as CharacterState;fakePayment.businessEmpire!.treasury!.tender!.procurementReceipt.lines[0].cashDelta--;
 const importedPayment=migrateCharacterState(fakePayment)!;assert.equal(treasuryOf(importedPayment.businessEmpire!).quarantined,true);assert.equal(runBusinessGovernmentContract(importedPayment,c).state,importedPayment);
 assert.equal(runBusinessGovernmentContract({...advanced,id:'foreign'},c,delivery).success,false);
 assert.equal(runBusinessGovernmentContract(advanced,c,preview).success,false);
 const r=runBusinessGovernmentContract(advanced,c,delivery);assert.ok(r.success,r.message);assert.equal(r.state.credits,advanced.credits);assert.equal(treasuryOf(r.state.businessEmpire!).cash,treasuryOf(advanced.businessEmpire!).cash+preview.payout);assert.equal(r.state.businessEmpire?.contractsFulfilled,1);assert.equal(runBusinessGovernmentContract(r.state,c).success,false);
});

test('difficulty reduces actual founder wages and taxes realized living-world/Farshore private income once',()=>{
 const standard=computeBusinessEmpireSnapshot(founder(),c),hard=computeBusinessEmpireSnapshot(founder('hard'),c),survival=computeBusinessEmpireSnapshot(founder('survival'),c);
 assert.equal(hard.annualOwnerCompensation,Math.round(standard.annualOwnerCompensation*.94));assert.equal(survival.annualOwnerCompensation,Math.round(standard.annualOwnerCompensation*.85));
 let s=activateWorld({...base('survival'),actionsRemaining:30});
 s={...s,world:{...s.world!,land:{[s.currentPlanetId]:5},role:0,rank:2,firms:[{kind:0,staff:8,product:4,sites:4,crisis:false,lastProfit:0}]}};
 // Actual site mission and development, not a forged production payout.
 s=perform(s,{do:'board',site:0,crew:0});for(let n=0;n<9&&s.farshore?.mission?.logs!==7;n++)s=perform(s,{do:'assist'});
 s=perform(s,{do:'resolve',choice:0});s=perform(s,{do:'build',site:0,kind:'Colony',name:'Audit settlement'});assert.ok(s.farshore&&production(s.farshore).credits>0);
 const forecast=getAnnualEconomyBreakdown(s,c,true),n=ageUpYear(s,c,()=>.97),actual=n.lastBudget!.receipt!;
 assert.ok(line(forecast.receipt,'world-income')>10000);assert.ok(line(actual,'farshore')>0);
 assert.equal(line(forecast.receipt,'world-income'),line(actual,'world-income'));assert.equal(line(forecast.receipt,'farshore'),line(actual,'farshore'));
 assert.equal(line(forecast.receipt,'difficulty-passive-contribution'),line(actual,'difficulty-passive-contribution'));assert.ok(line(actual,'difficulty-passive-contribution')<0);
 assert.equal(Math.round((actual.closingCredits-actual.openingCredits)*100),Math.round((n.credits-s.credits)*100));
});
