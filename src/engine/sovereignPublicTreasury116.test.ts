import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,ageUpYear,migrateCharacterState,applyForJob,getEventById,resolveEventChoice,resignFromJob} from './engine';
import {buildReplayLaunchOptions} from './replay/setup';
import {getAnnualEconomyBreakdown} from './simulation/annualEconomy';
import {getSovereignTreasuryView,executeSovereignTreasuryAction,quoteSovereignPublicExpense,spendSovereignPublicExpense,readSovereignTreasury,quoteSovereignAnnual,hasSovereignPublicExpenseReceipt,type PublicAnnualReceipt} from './sovereignScenario/treasury';
import {governingAppointment} from './governance/historicalAuthority';
import {withPreviouslyHeldJob,acknowledgeCareerCeremony} from '../testing/careerProofFixture';
import {getJobMinimumAge} from './ageAndRoleGates';
import {getRequiredPlanetsForJob} from './jobLocation';
import {checkJobEligibility} from './simulation/employment';
import type {GameCatalog,CharacterState,JobData} from './types';

const empire=buildCatalogForEra('reign_of_empire'),nr=buildCatalogForEra('new_republic');
function launch(c:GameCatalog,id:'sovereign_emperor'|'sovereign_chancellor',mode:'standard'|'survival'='standard',situation:'established'|'inherited-crisis'='established'){
 const options=buildReplayLaunchOptions(id,481210,mode,'Public mandate QA',{situation});assert.ok(options);
 return createCharacter(c,options,makeSeededRng(481210));
}
function check(r:PublicAnnualReceipt){
 assert.equal(r.opening.cash+r.revenue-r.servicePaid-r.salaryPaid,r.closing.cash);
 assert.equal(r.serviceDue-r.servicePaid,r.closing.serviceArrears);
 assert.equal(r.salaryDue-r.salaryPaid,r.closing.salaryArrears);
 assert.equal(r.opening.restitutionDue,r.closing.restitutionDue);
}
test('public mandate quotes use canonical costs and protect the reserve; stale/duplicate and foreign commitments cannot move private cash',()=>{
 const s=launch(empire,'sovereign_emperor');
 const q=quoteSovereignPublicExpense(s,empire,'sovereignty:convene_sector_assembly');assert.ok(q?.eligible,q?.reason);
 assert.equal(q.cost,5350);
 assert.equal(spendSovereignPublicExpense(s,empire,{...q,cost:0}).state,s);
 const paid=spendSovereignPublicExpense(s,empire,q);assert.ok(paid.success,paid.message);
 assert.equal(paid.state.credits,s.credits);
 assert.equal(paid.state.sovereignTreasury!.balance.cash,s.sovereignTreasury!.balance.cash-q.cost);
 assert.equal(hasSovereignPublicExpenseReceipt(paid.state,q.sourceId,s.currentYear,'coruscant'),true);
 assert.equal(spendSovereignPublicExpense(paid.state,empire,q).state,paid.state);
 const other=quoteSovereignPublicExpense(paid.state,empire,'agenda:defer');assert.ok(other?.eligible);
 const zero=spendSovereignPublicExpense(paid.state,empire,other);assert.ok(zero.success);
 assert.equal(zero.state.credits,s.credits);assert.equal(zero.state.sovereignTreasury!.balance.cash,paid.state.sovereignTreasury!.balance.cash);
 assert.equal(quoteSovereignPublicExpense(zero.state,empire,'agenda:emergency_stipend')?.eligible,false);
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(zero.state)),false);assert.ok(restored);
 assert.ok(readSovereignTreasury(restored.sovereignTreasury,restored));
 assert.equal(hasSovereignPublicExpenseReceipt(restored,q.sourceId,s.currentYear,'coruscant'),true);
 const forged={...restored,sovereignTreasury:{...restored.sovereignTreasury!,balance:{...restored.sovereignTreasury!.balance,cash:999999}}};
 assert.equal(readSovereignTreasury(forged.sovereignTreasury,forged),undefined);
 for(const v of [{...s,alive:false},{...s,retirement:{} as CharacterState['retirement']},{...s,currentPlanetId:'naboo'},{...s,timeline:{...s.timeline!,id:'foreign'}}])assert.equal(spendSovereignPublicExpense(v,empire,q).state,v);
});
test('direct Survival inherited crisis has finite public arrears and only actually funded salary, not private decree/tribute',()=>{
 let s=launch(nr,'sovereign_chancellor','survival','inherited-crisis');
 const forecast=quoteSovereignAnnual(s,nr)!;check(forecast);assert.equal(forecast.salaryPaid,100);
 s=ageUpYear(s,nr,makeSeededRng(481211));const a=s.sovereignTreasury!.history.at(-1) as PublicAnnualReceipt;check(a);
 assert.equal(a.closing.cash,0);assert.equal(a.closing.salaryArrears,5000);
 const paid=quoteSovereignPublicExpense(s,nr,'sovereignty:convene_sector_assembly');
 assert.ok(!paid?.eligible);if(paid)assert.equal(spendSovereignPublicExpense(s,nr,paid).state,s);
 const household=s.lastBudget!.receipt!;
 assert.equal(household.lines.find(l=>l.sourceId==='salary')?.amount,100);
 assert.ok(!household.lines.some(l=>['decree-revenue','decree-upkeep','sovereign-tribute','supremacy-stipend','treaty-dividend'].includes(l.sourceId)&&l.amount!==0));
});
function earned(){
 const qualified=(job:JobData)=>{
   const b=createCharacter(empire,{name:'Actual earned governance QA',eraId:'reign_of_empire',speciesId:'human',factionId:job.faction,homeworld:getRequiredPlanetsForJob(job,empire)[0]?.name??'Coruscant',startingAge:30,sandboxRules:{instability:0}},makeSeededRng(481213));
   return withPreviouslyHeldJob({...b,age:Math.max(44,getJobMinimumAge(job)),credits:100000,stats:{health:95,morale:95,intellect:95,combat:95,charisma:95},factionRep:{...b.factionRep,[job.faction]:98},forceLevel:90},job);
 };
 for(const job of empire.jobs.filter(j=>j.faction==='galactic_empire'&&j.rankTier>=15&&!j.civilianInstitution)){
  const b=qualified(job);if(!checkJobEligibility(b,job,empire).eligible)continue;
  const hired=applyForJob(b,job.id,empire);if(!hired.success)continue;
  let s=acknowledgeCareerCeremony(hired.state,empire);
  if(s.pendingEventId){const event=getEventById(empire,s.pendingEventId,s)??s.pendingProceduralEvent;if(!event)continue;for(const ch of event.choices){const result=resolveEventChoice(s,ch.id,empire,()=>.999);if(result.success||!result.state.pendingEventId){s=result.state;break;}}}
  if(!s.pendingEventId&&governingAppointment(s,empire)?.source==='earned')return s;
 }
 assert.fail('Expected a real lawful catalog appointment by reapplication');
}
test('genuine organic ruler builds a separate zero-opening public account from annual service, not personal funds or title alone',()=>{
 const s=earned();const a=governingAppointment(s,empire);assert.ok(a);
 const v=getSovereignTreasuryView(s,empire);assert.ok(v?.active);assert.equal(v.cash,0);
 const q=quoteSovereignPublicExpense(s,empire,'sovereignty:convene_sector_assembly');assert.ok(q);assert.equal(q.eligible,false);
 const annual=quoteSovereignAnnual(s,empire)!;check(annual);assert.equal(annual.opening.cash,0);assert.equal(annual.salaryPaid,0);assert.ok(annual.closing.cash>0);
 const forecast=getAnnualEconomyBreakdown(s,empire,true);
 const n=ageUpYear(s,empire,makeSeededRng(481214)),actual=n.sovereignTreasury!.history.at(-1) as PublicAnnualReceipt;
 assert.equal(n.sovereignTreasury?.source,'earned');assert.deepEqual(actual,annual);check(actual);
 assert.equal(n.lastBudget!.receipt!.lines.find(l=>l.sourceId==='salary')?.amount,forecast.receipt.lines.find(l=>l.sourceId==='salary')?.amount);
 assert.ok((forecast.receipt.lines.find(l=>l.sourceId==='salary')?.amount??0)>0);
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(n)),false);assert.ok(restored);assert.ok(readSovereignTreasury(restored.sovereignTreasury,restored));
 const zeroQuote=quoteSovereignPublicExpense(s,empire,'agenda:defer');assert.ok(zeroQuote?.eligible);const zero=spendSovereignPublicExpense(s,empire,zeroQuote);assert.ok(zero.success);
 const former=resignFromJob(zero.state,empire);assert.equal(former.currentJobId,null);assert.equal(quoteSovereignPublicExpense(former,empire,q.sourceId),undefined);
 assert.equal(getSovereignTreasuryView(former,empire)?.active,false);
 const raw={...s,careerHistory:[],careerNetwork:undefined};assert.equal(getSovereignTreasuryView(raw,empire),undefined);
});

test('real inherited-crisis fiscal reform is a difficult but recoverable public option, not debt erasure',()=>{
 const opening=launch(nr,'sovereign_chancellor','survival','inherited-crisis');
 const first=ageUpYear(opening,nr,()=>.97),old=first.sovereignTreasury!.balance;
 assert.equal(first.currentYear,opening.currentYear+1);assert.equal(old.salaryArrears,5000);
 const q=getSovereignTreasuryView(first,nr)!.actions.find(a=>a.id==='fiscal-reform')!;
 assert.ok(q.eligible,q.reason);assert.equal(q.cost,0);assert.equal(q.privateDelta,0);assert.ok(q.standingDelta<0&&q.stabilityDelta<0);
 const reformed=executeSovereignTreasuryAction(first,nr,q);assert.ok(reformed.success,reformed.message);
 assert.deepEqual(reformed.state.sovereignTreasury!.balance,old);
 assert.equal(reformed.state.credits,first.credits);
 assert.equal(reformed.state.factionRep.new_republic-first.factionRep.new_republic,q.standingDelta);
 assert.equal(executeSovereignTreasuryAction(reformed.state,nr,q).state,reformed.state);
 const annual=quoteSovereignAnnual(reformed.state,nr)!;check(annual);
 assert.equal(annual.reformRevenue,7425);assert.equal(annual.reformSavings,30960);
 const actual=ageUpYear(reformed.state,nr,()=>.97),receipt=actual.sovereignTreasury!.history.at(-1) as PublicAnnualReceipt;
 assert.deepEqual(receipt,annual);assert.equal(receipt.closing.salaryArrears,0);assert.ok(receipt.closing.cash>0);
 const baseline=ageUpYear(first,nr,()=>.97),unreformed=baseline.sovereignTreasury!.history.at(-1) as PublicAnnualReceipt;
 assert.ok(unreformed.closing.serviceArrears+unreformed.closing.salaryArrears>receipt.closing.serviceArrears+receipt.closing.salaryArrears);
 assert.ok(migrateCharacterState(JSON.parse(JSON.stringify(actual)),false));
});

test('temporary absence suspends actual ruler compensation, not the public institution fiscal year',()=>{
 const local=launch(empire,'sovereign_emperor');
 // Controlled physical absence of a currently documented appointment.
 const away={...local,currentPlanetId:'naboo'};
 assert.equal(governingAppointment(away,empire),undefined);
 assert.equal(quoteSovereignPublicExpense(away,empire,'sovereignty:convene_sector_assembly'),undefined);
 const forecast=quoteSovereignAnnual(away,empire)!;assert.ok(forecast);check(forecast);
 assert.equal(forecast.away,true);assert.equal(forecast.detained,false);assert.equal(forecast.salaryPaid,0);
 const next=ageUpYear(away,empire,()=>.97),actual=next.sovereignTreasury!.history.at(-1) as PublicAnnualReceipt;
 assert.deepEqual(actual,forecast);assert.equal(next.lastBudget!.receipt!.lines.find(l=>l.sourceId==='salary')?.amount??0,0);
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(next)),false);assert.ok(restored);assert.ok(readSovereignTreasury(restored.sovereignTreasury,restored));
});

test('source receipt guard independently rejects unauthorised rank, disabled and territorial spending before any debit',()=>{
 const s=launch(nr,'sovereign_chancellor','standard','established');
 const valid=quoteSovereignPublicExpense(s,nr,'sovereignty:convene_sector_assembly');assert.ok(valid?.eligible);
 for(const sourceId of ['mythic:transcendent_eternal_pax','mythic:dynastic_heir_investiture','directive:annex_planet','directive:theater_offensive','regime-decree:suspend_elections','sovereignty:proclaim_eternal_hegemony','mythic:__proto__','sovereignty:convene_sector_assembly:extra']){
   assert.equal(quoteSovereignPublicExpense(s,nr,sourceId),undefined,sourceId);
   assert.equal(spendSovereignPublicExpense(s,nr,{...valid,sourceId}).state,s,sourceId);
 }
 const emperor=launch(empire,'sovereign_emperor');
 for(const sourceId of ['mythic:dynastic_heir_investiture','directive:annex_planet','directive:theater_offensive','mythic:galactic_armada_mobilization','mythic:superweapon_orbital_deterrence'])assert.equal(quoteSovereignPublicExpense(emperor,empire,sourceId),undefined,sourceId);
 const siege={id:'scope-siege',eraId:emperor.eraId,planetId:'coruscant',planetName:'Coruscant',attackerFactionId:'rebel_alliance',defenderFactionId:emperor.factionId,warfrontProgress:60,intensity:50,blockadeActive:true,startedYear:emperor.currentYear,yearsActive:0};
 assert.ok(quoteSovereignPublicExpense({...emperor,activeSieges:[siege]},empire,'mythic:galactic_armada_mobilization')?.eligible);
 assert.equal(quoteSovereignPublicExpense({...emperor,activeSieges:[siege,{...siege,planetId:'naboo',planetName:'Naboo'}]},empire,'mythic:galactic_armada_mobilization'),undefined);
 const legitimate=quoteSovereignPublicExpense(emperor,empire,'mythic:transcendent_eternal_pax');assert.ok(legitimate?.eligible,legitimate?.reason);
 const success=spendSovereignPublicExpense(emperor,empire,legitimate);assert.ok(success.success);
 assert.ok(readSovereignTreasury(success.state.sovereignTreasury,success.state));
 const forged=structuredClone(success.state.sovereignTreasury!);
 const receipt=forged.history.at(-1)!;assert.equal(receipt.kind,'expense');
 if(receipt.kind==='expense'){receipt.sourceId='mythic:dynastic_heir_investiture';receipt.publicDebit=12000;receipt.closing.cash=receipt.opening.cash-12000;forged.balance=receipt.closing;}
 assert.equal(readSovereignTreasury(forged,success.state),undefined,'even arithmetic-correct disabled receipt is invalid');
 const low=structuredClone(s.sovereignTreasury!);
 const opening=structuredClone(low.balance),closing={...opening,cash:opening.cash-30000};
 low.officeSalary=governingAppointment(s,nr)!.job.salary;low.history=[{kind:'expense',year:s.currentYear,sourceId:'mythic:transcendent_eternal_pax',publicDebit:30000,opening,closing}];low.balance=closing;
 assert.equal(readSovereignTreasury(low,s),undefined,'even arithmetic-correct unsupported rank receipt is invalid');
});
