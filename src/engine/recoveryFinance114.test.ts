import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,applyForJob,checkJobEligibility,ageUpYear,migrateCharacterState,getAnnualEconomyBreakdown} from './engine';
import {actualCareerStation} from './careerNetwork';
import {getRequiredPlanetsForJob} from './jobLocation';
import {getBusinessTierFromJobId} from './businessEmpire';
import {getJobArchetype} from './careerCategories';
import {creditDebt,creditTotal,creditRecoveryPolicy} from './creditBook';
import {getLoanOffersForCharacter,quoteTakeLoan,takeLoan,quoteRepayLoan,repayLoan,getCreditSinkActionsForCharacter,executeCreditSinkAction} from './creditSinks';
import {getBankruptcyQuote,fileGalacticBankruptcy} from './creditRestructure';
import {buildPreYearLedger,issueEmergencyWarBond} from './preYearLedger';
import {getInsurancePlanQuote,toggleInsurancePlan,getAnnualInsurancePremiumTotal} from './personal/finances';
import type {CharacterState as Life,EventData} from './types';
import {treatActiveIllness,attendRehabForVice} from './personal/wellbeing';
import {evaluateLifetimeAchievements} from './personal/achievements';
const c=buildCatalogForEra('old_republic');
const modes=['casual','standard','hard','survival'] as const;
type Mode=typeof modes[number];
function fresh(mode:Mode='standard',credits=0,startingAge=28):Life{
 const s=createCharacter(c,{name:'Recovery finance QA',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge,sandboxRules:{difficulty:mode}},makeSeededRng(114011));
 return {...s,credits,factionRep:{...s.factionRep,[s.factionId]:100}};
}
function annual(s:Life){
 const n=ageUpYear(s,c,()=>.97);assert.equal(n.currentYear,s.currentYear+1);assert.ok(n.lastBudget?.receipt);
 const r=n.lastBudget.receipt;assert.equal(r.ownerId,s.id);assert.equal(r.openingCredits,s.credits);
 assert.equal(Math.round((r.openingCredits+r.lines.reduce((v,l)=>v+l.amount,0))*100)/100,r.closingCredits);
 assert.equal(r.closingCredits,n.credits);
 return n;
}
const pending={id:'recovery-qa-procedural'} as EventData;
const sink=(s:Life,id='adult_spice_futures')=>getCreditSinkActionsForCharacter(s).find(v=>v.action.id===id)!;
const noRng=()=>{throw Error('blocked expense drew random outcome');};
test('only actual maximum downside can be purchased; documented hardship reserve remains on each difficulty',()=>{
 for(const mode of modes){
   const a=takeLoan(fresh(mode),'igbc_citizen_loan');assert.ok(a.success);let s=a.state;
   for(let i=0;i<3;i++)s=annual(s);
   assert.equal(creditTotal(creditDebt(s).activeLoans),5000);assert.ok(s.credits<0);
   const quote=sink(s),reserve=creditRecoveryPolicy(mode).reserve;assert.equal(quote.maximumCost,6500);assert.equal(quote.protectedReserve,reserve);
   assert.equal(quote.eligible,false);assert.equal(executeCreditSinkAction(s,'adult_spice_futures',noRng).state,s);
   // Controlled exact cash boundaries (not a relief payout). The same actual overdue note remains.
   const short={...s,credits:quote.maximumCost+reserve-1};assert.equal(sink(short).eligible,false);
   assert.equal(executeCreditSinkAction(short,'adult_spice_futures',noRng).state,short);
   const funded={...s,credits:quote.maximumCost+reserve};assert.ok(sink(funded).eligible);
   const draws=[0,1];const result=executeCreditSinkAction(funded,'adult_spice_futures',()=>draws.shift()!);
   assert.ok(result.success);assert.equal(result.creditsDelta,-quote.maximumCost);assert.equal(result.state.credits,reserve);
   assert.equal(creditTotal(creditDebt(result.state).activeLoans),5000);
   assert.equal(executeCreditSinkAction(result.state,'adult_spice_futures',noRng).state,result.state);
 }
 const youth=fresh('standard',220,10),q=sink(youth,'youth_holocard_packs');assert.equal(q.maximumCost,420);assert.equal(q.eligible,false);
 assert.equal(executeCreditSinkAction(youth,'youth_holocard_packs',noRng).state,youth);
 const funded={...youth,credits:420};const draws=[0,1];const spent=executeCreditSinkAction(funded,'youth_holocard_packs',()=>draws.shift()!);
 assert.ok(spent.success);assert.equal(spent.state.credits,0);assert.equal(spent.creditsDelta,-420);
});
test('actual two-year posting and signed private annual income provide commercial credit, raw or malformed evidence does not',()=>{
 let s=fresh('standard',50000);
 s={...s,stats:{health:90,morale:90,intellect:90,combat:90,charisma:90}};
 const job=c.jobs.find(j=>j.rankTier===1&&j.faction==='independent_civilian'&&['civilian_tech','medical_science','artisan_merchant'].includes(getJobArchetype(j))&&!getBusinessTierFromJobId(j.id)&&!getRequiredPlanetsForJob(j,c).length&&checkJobEligibility(s,j,c).eligible)!;
 assert.ok(job);const hired=applyForJob(s,job.id,c);assert.ok(hired.success,hired.message);s=hired.state;
 assert.ok(actualCareerStation(s,c));s=annual(s);s=annual(s);
 assert.equal(s.yearsInCurrentJob,2);assert.equal(s.careerHistory.at(-1)?.yearsServed,2);
 const legacy={...s,lastBudget:undefined};const q=quoteTakeLoan(legacy,'coronet_merchant_note',c);assert.ok(q.eligible,q.reason??'');
 assert.equal(getLoanOffersForCharacter(legacy,c).find(v=>v.offer.id==='coronet_merchant_note')?.eligible,true);
 assert.equal(quoteTakeLoan(legacy,'coronet_merchant_note').eligible,false,'catalog unavailable cannot certify a posting');
 const n=takeLoan(legacy,'coronet_merchant_note',q,c);assert.ok(n.success,n.message);assert.equal(n.state.credits,legacy.credits+20000);
 assert.equal(creditTotal(creditDebt(n.state).activeLoans),20000);
 const r=n.state.debtState!.creditBook!.lastAction!;assert.equal(r.openingCredits+r.cashIn-r.cashOut,r.closingCredits);
 const raw={...legacy,careerNetwork:undefined};assert.equal(quoteTakeLoan(raw,'coronet_merchant_note',c).eligible,false);assert.equal(takeLoan(raw,'coronet_merchant_note',q,c).state,raw);
 const duplicate={...legacy,careerHistory:[...legacy.careerHistory,legacy.careerHistory.at(-1)!]};assert.equal(quoteTakeLoan(duplicate,'coronet_merchant_note',c).eligible,false);
 const badReceipt={...raw,lastBudget:{...s.lastBudget!,receipt:{...s.lastBudget!.receipt!,openingCredits:s.lastBudget!.receipt!.openingCredits-1}}};
 assert.equal(quoteTakeLoan(badReceipt,'coronet_merchant_note',c).eligible,false);
 const recent={...legacy,deepLife:{...legacy.deepLife!,lastBankruptcyYear:s.currentYear-2}};assert.equal(quoteTakeLoan(recent,'coronet_merchant_note',c).eligible,false);assert.equal(takeLoan(recent,'coronet_merchant_note',q,c).state,recent);
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(n.state)),false)!;assert.ok(loaded);assert.equal(creditTotal(creditDebt(loaded).activeLoans),20000);
 assert.equal(takeLoan(loaded,'coronet_merchant_note',q,c).state,loaded);
});
test('pending procedural choices block credit, bankruptcy and expense; minors never service adult notes',()=>{
 const a=takeLoan(fresh('standard',10000),'igbc_citizen_loan');assert.ok(a.success);const s=a.state;
 const p={...s,pendingProceduralEvent:pending};const id=s.debtState!.activeLoans[0].loanId;
 assert.equal(quoteTakeLoan(p,'hutt_syndicate_tab').eligible,false);assert.equal(takeLoan(p,'hutt_syndicate_tab').state,p);
 assert.equal(quoteRepayLoan(p,id,'full').eligible,false);assert.equal(repayLoan(p,id,'full').state,p);
 assert.equal(getBankruptcyQuote(p,c).allowed,false);assert.equal(fileGalacticBankruptcy(p,undefined,c).state,p);
 assert.equal(sink(p).eligible,false);assert.equal(executeCreditSinkAction(p,'adult_spice_futures',noRng).state,p);
 const youth={...s,age:17};assert.equal(quoteRepayLoan(youth,id,'full').eligible,false);assert.equal(repayLoan(youth,id,'full').state,youth);
 // An independent procedural payload is a mandatory choice even if its older
 // pendingEventId alias is missing. Emergency money must follow the same gate.
 const short=fresh('standard',-1000),bond=buildPreYearLedger(short,c).warBond.quote;assert.ok(bond.eligible);
 const blocked={...short,pendingProceduralEvent:pending};assert.equal(buildPreYearLedger(blocked,c).warBond.eligible,false);
 assert.equal(issueEmergencyWarBond(blocked,c,bond).state,blocked);assert.equal(issueEmergencyWarBond(blocked,c).state,blocked);
 const drawn=issueEmergencyWarBond(short,c,bond);assert.ok(drawn.success);assert.equal(drawn.state.credits,500);
 assert.equal(creditTotal(creditDebt(drawn.state).activeLoans),1800);assert.equal(issueEmergencyWarBond(drawn.state,c,bond).state,drawn.state);
});
test('medical insurance exact paid quote, unsupported claims blocked, duplicate legacy premium counted once and unpaid renewal lapses',()=>{
 const s=fresh('standard',30000);const q=getInsurancePlanQuote(s,'medbay_life');assert.ok(q.eligible);assert.equal(q.premium,650);
 const bought=toggleInsurancePlan(s,'medbay_life',q);assert.ok(bought.ok);assert.equal(bought.state.credits,s.credits-650);
 assert.equal(toggleInsurancePlan(bought.state,'medbay_life',q).state,bought.state);
 const changed={...s,credits:s.credits-1};assert.equal(toggleInsurancePlan(changed,'medbay_life',q).state,changed);
 const other={...s,timeline:{...s.timeline!,id:'other-route'}} as Life;assert.equal(toggleInsurancePlan(other,'medbay_life',q).state,other);
 for(const id of ['starship_hull','property_siege'] as const){assert.equal(getInsurancePlanQuote(s,id).eligible,false);assert.equal(toggleInsurancePlan(s,id).state,s);}
 const duplicate={...bought.state,deepLife:{...bought.state.deepLife!,activeIllnesses:[{id:'krytos_virus',name:'Krytos Strain Infection',severity:'severe' as const,contractedYear:s.currentYear,yearsActive:0}],activeInsuranceIds:['medbay_life','medbay_life','starship_hull','property_siege'] as ('medbay_life'|'starship_hull'|'property_siege')[]}};
 assert.equal(getAnnualInsurancePremiumTotal(duplicate),650);
 const legacy={...duplicate,credits:-2000};const cancel=getInsurancePlanQuote(legacy,'starship_hull');assert.ok(cancel.eligible);assert.equal(cancel.premium,0);
 const cancelled=toggleInsurancePlan(legacy,'starship_hull',cancel);assert.ok(cancelled.ok);assert.equal(cancelled.state.credits,legacy.credits);
 const forecast=getAnnualEconomyBreakdown(duplicate,c,true).receipt;assert.equal(forecast.lines.find(l=>l.sourceId==='insurance')?.amount,-650);
 const paid=annual(duplicate);assert.equal(paid.lastBudget!.receipt!.lines.find(l=>l.sourceId==='insurance')?.amount,-650);
 assert.equal(paid.deepLife!.activeInsuranceIds.filter(x=>x==='medbay_life').length,1);
 const lapse=annual({...cancelled.state,credits:-2000});assert.equal(lapse.deepLife!.activeInsuranceIds.includes('medbay_life'),false);
 assert.equal(lapse.lastBudget!.receipt!.lines.find(l=>l.sourceId==='insurance')?.amount??0,0);
 assert.match(lapse.chronicle.map(e=>e.body).join('\n'),/Medical insurance lapsed/);
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(lapse)),false)!;assert.ok(loaded);assert.equal(getAnnualInsurancePremiumTotal(loaded),0);assert.equal(loaded.deepLife!.activeInsuranceIds.includes('medbay_life'),false);
 const protectedCare={...paid,credits:1000},insured=treatActiveIllness(protectedCare,'krytos_virus');assert.ok(insured.ok);assert.equal(protectedCare.credits-insured.state.credits,578);
 const unaffordableCare={...loaded,credits:1000};assert.equal(treatActiveIllness(unaffordableCare,'krytos_virus').state,unaffordableCare);
 const actualCare={...loaded,credits:2000},treated=treatActiveIllness(actualCare,'krytos_virus');assert.ok(treated.ok);assert.equal(actualCare.credits-treated.state.credits,1650);
 const p={...s,pendingProceduralEvent:pending};assert.equal(toggleInsurancePlan(p,'medbay_life',q).state,p);
 assert.equal(getInsurancePlanQuote(fresh('standard',10000,16),'medbay_life').eligible,false);
});

test('unsupported legacy policies cannot newly unlock an insured achievement, while paid medical coverage and old acquired badges remain valid',()=>{
 const s=fresh('standard',30000),legacy:Life={...s,deepLife:{...s.deepLife!,activeInsuranceIds:['starship_hull','property_siege']}};
 const noNew=evaluateLifetimeAchievements(legacy,{});assert.equal(noNew.newlyUnlockedIds.includes('ach_insured_mogul'),false);
 const old='2025-01-01T00:00:00.000Z',history=evaluateLifetimeAchievements(legacy,{ach_insured_mogul:old});
 assert.equal(history.unlockedMap.ach_insured_mogul,old);assert.equal(history.newlyUnlockedIds.includes('ach_insured_mogul'),false);
 const q=getInsurancePlanQuote(s,'medbay_life'),paid=toggleInsurancePlan(s,'medbay_life',q);assert.ok(paid.ok);
 const earned=evaluateLifetimeAchievements(paid.state,{});assert.ok(earned.newlyUnlockedIds.includes('ach_insured_mogul'));
 assert.equal(evaluateLifetimeAchievements({...paid.state,age:16},{}).newlyUnlockedIds.includes('ach_insured_mogul'),false);
 const active={...paid.state,credits:1000,deepLife:{...paid.state.deepLife!,activeIllnesses:[{id:'krytos_virus',name:'Krytos Strain Infection',severity:'severe' as const,contractedYear:s.currentYear,yearsActive:0}],vices:{glitterstim_spice:{id:'glitterstim_spice',severity:20,lastIndulgedYear:s.currentYear}}}};
 assert.equal(active.credits-treatActiveIllness(active,'krytos_virus').state.credits,578);
 assert.equal(active.credits-attendRehabForVice(active,'glitterstim_spice').state.credits,700);
 const minor={...active,age:16};assert.equal(treatActiveIllness(minor,'krytos_virus').state,minor);assert.equal(attendRehabForVice(minor,'glitterstim_spice').state,minor);
});
