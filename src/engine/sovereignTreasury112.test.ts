import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,ageUpYear,migrateCharacterState} from './engine';
import {buildReplayLaunchOptions} from './replay/setup';
import {getAnnualEconomyBreakdown} from './simulation/annualEconomy';
import {getSovereignTreasuryView,executeSovereignTreasuryAction,readSovereignTreasury,quoteSovereignAnnual,forkSovereignTreasury,type PublicAnnualReceipt} from './sovereignScenario/treasury';
import {sovereignExitQuote,abdicateSovereignScenario} from './sovereignScenario/exit';
import {sovereignAppointment} from './sovereignScenario/model';
import {settlementView} from './settlements';
import type {CharacterState,GameCatalog} from './types';

const empire=buildCatalogForEra('reign_of_empire'),nr=buildCatalogForEra('new_republic');
function launch(c:GameCatalog,id:'sovereign_emperor'|'sovereign_chancellor',mode:'standard'|'survival'|'casual'='standard',situation:'established'|'inherited-crisis'='established'){
 const options=buildReplayLaunchOptions(id,481210,mode,'Treasury test',{situation});assert.ok(options);
 const s=createCharacter(c,options,makeSeededRng(481210));assert.ok(sovereignAppointment(s,c));
 assert.ok(readSovereignTreasury(s.sovereignTreasury,s));return s;
}
const check=(r:PublicAnnualReceipt)=>{
 assert.equal(r.opening.cash+r.revenue-r.servicePaid-r.salaryPaid,r.closing.cash);
 assert.equal(r.serviceDue-r.servicePaid,r.closing.serviceArrears);
 assert.equal(r.salaryDue-r.salaryPaid,r.closing.salaryArrears);
 assert.equal(r.closing.restitutionDue,r.opening.restitutionDue);
};
test('actual Imperial office receives only funded public pay, clinic and corruption settle separately',()=>{
 let s=launch(empire,'sovereign_emperor'),v=getSovereignTreasuryView(s,empire)!;
 assert.equal(s.credits,3000);assert.equal(v.cash,160000);assert.equal(v.annual!.salaryPaid,8000);
 const clinic=v.actions.find(q=>q.id==='clinic-support')!;
 assert.ok(clinic.eligible,clinic.reason);const old=settlementView(s,empire,'coruscant')!.institutions.find(i=>i.kind==='clinic')!.score;
 const funded=executeSovereignTreasuryAction(s,empire,clinic);assert.ok(funded.success,funded.message);
 assert.equal(funded.state.credits,s.credits);assert.equal(funded.state.sovereignTreasury!.balance.cash,160000-5000);
 assert.equal(settlementView(funded.state,empire,'coruscant')!.institutions.find(i=>i.kind==='clinic')!.score,old+clinic.serviceEffect);
 assert.equal(executeSovereignTreasuryAction(funded.state,empire,clinic).success,false);
 s=funded.state;v=getSovereignTreasuryView(s,empire)!;
 const approval=v.actions.find(q=>q.id==='approve-compensation')!;
 assert.ok(approval.eligible,approval.reason);assert.equal(approval.approved,2000);
 const missing={...s,relationships:s.relationships.filter(r=>r.id!==s.sovereignScenario!.councilIds[0])};
 assert.equal(executeSovereignTreasuryAction(missing,empire,approval).success,false);
 const authorized=executeSovereignTreasuryAction(s,empire,approval);assert.ok(authorized.success,authorized.message);assert.equal(authorized.state.credits,s.credits);
 assert.equal(authorized.state.sovereignTreasury!.balance.cash,s.sovereignTreasury!.balance.cash);s=authorized.state;v=getSovereignTreasuryView(s,empire)!;
 const div=v.actions.find(q=>q.id==='divert')!;assert.ok(div.eligible,div.reason);
 const forged={...div,privateDelta:999999};assert.equal(executeSovereignTreasuryAction(s,empire,forged).state,s);
 const before=s;const taken=executeSovereignTreasuryAction(s,empire,div);assert.ok(taken.success,taken.message);s=taken.state;
 assert.equal(s.credits-before.credits,div.privateDelta);assert.equal(s.sovereignTreasury!.balance.cash-before.sovereignTreasury!.balance.cash,div.publicDelta);
 assert.equal(s.sovereignTreasury!.balance.restitutionDue,div.privateDelta);assert.equal(s.politicalCorruption-before.politicalCorruption,div.corruptionDelta);
 assert.equal(s.sovereignAgenda!.stabilityScore-before.sovereignAgenda!.stabilityScore,div.stabilityDelta);
 const repay=getSovereignTreasuryView(s,empire)!.actions.find(q=>q.id==='restitute')!;
 assert.ok(repay.eligible,repay.reason);const repaid=executeSovereignTreasuryAction(s,empire,repay);assert.ok(repaid.success);
 assert.equal(repaid.state.credits-s.credits,repay.privateDelta);assert.equal(repaid.state.sovereignTreasury!.balance.restitutionDue,0);s=repaid.state;
 const forecast=getAnnualEconomyBreakdown(s,empire,true),annual=quoteSovereignAnnual(s,empire)!;
 check(annual);assert.equal(annual.discretionary,2000);assert.equal(annual.salaryPaid,10000);assert.equal(forecast.receipt.lines.find(x=>x.sourceId==='salary')?.amount,annual.salaryPaid);
 for(const id of ['supremacy-stipend','decree-revenue','senate-stipend','office-stipend','treaty-dividend'])assert.equal(forecast.receipt.lines.some(x=>x.sourceId===id),false);
 assert.ok(forecast.livingCost<30000,'scenario does not invent private rank lifestyle charge');
 const next=ageUpYear(s,empire,makeSeededRng(481211));assert.equal(next.currentYear,s.currentYear+1);
 const a=next.sovereignTreasury!.history.at(-1) as PublicAnnualReceipt;check(a);
 assert.equal(next.lastBudget!.receipt!.lines.find(x=>x.sourceId==='salary')?.amount??0,a.salaryPaid);
 assert.deepEqual(next.sovereignTreasury!.balance,a.closing);assert.ok(readSovereignTreasury(JSON.parse(JSON.stringify(next.sovereignTreasury)),next));
});
test('severe inherited crisis has actual unpaid service and no fictional salary, archived funds cannot be withdrawn',()=>{
 const s=launch(nr,'sovereign_chancellor','survival','inherited-crisis'),v=getSovereignTreasuryView(s,nr)!;
 assert.equal(v.cash,28000);assert.equal(v.annual!.revenue,49500);assert.equal(v.annual!.mandatory,82500);
 check(v.annual!);assert.equal(v.annual!.salaryPaid,100);assert.equal(v.annual!.closing.cash,0); // essential service allocation: mandatory less 5100 salary
 assert.equal(v.annual!.closing.salaryArrears,5000);
 assert.ok(!v.actions.find(x=>x.id==='clinic-support')!.eligible || v.actions.find(x=>x.id==='clinic-support')!.cost===5000);
 const exit=sovereignExitQuote(s,nr)!;
 const left=abdicateSovereignScenario(s,nr,exit.ticket);assert.ok(left.success,left.message);
 assert.equal(left.state.credits,s.credits);assert.equal(left.state.sovereignTreasury!.balance.cash,v.cash);
 assert.equal(getSovereignTreasuryView(left.state,nr)!.active,false);
 assert.equal(quoteSovereignAnnual(left.state,nr),undefined);
 for(const a of getSovereignTreasuryView(left.state,nr)!.actions)assert.equal(a.eligible,false);
 const forged=structuredClone(s.sovereignTreasury!);forged.balance.cash+=1;assert.equal(readSovereignTreasury(forged,s),undefined);
 const foreign={...s.sovereignTreasury!,owner:'other'};assert.equal(readSovereignTreasury(foreign,s),undefined);
 const route={...s,timeline:{...s.timeline!,id:'branch'},sovereignScenario:{...s.sovereignScenario!,route:'branch'},replay:{...s.replay!,route:'branch'}} as CharacterState;
 const copied=forkSovereignTreasury(s,route);assert.ok(copied);assert.equal(copied.route,'branch');assert.equal(copied.balance.cash,v.cash);assert.ok(readSovereignTreasury(copied,route));
});

test('disclosed optional corruption is polity/difficulty gated; restitution remains after actual exit',()=>{
 const casual=launch(nr,'sovereign_chancellor','casual');
 assert.equal(getSovereignTreasuryView(casual,nr)!.actions.find(q=>q.id==='divert')!.eligible,false);
 let s=launch(empire,'sovereign_emperor');
 const div=getSovereignTreasuryView(s,empire)!.actions.find(q=>q.id==='divert')!;
 const a=executeSovereignTreasuryAction(s,empire,div);assert.ok(a.success);s=a.state;
 const exit=sovereignExitQuote(s,empire)!;const e=abdicateSovereignScenario(s,empire,exit.ticket);assert.ok(e.success);
 const archived=getSovereignTreasuryView(e.state,empire)!;assert.equal(archived.active,false);assert.equal(archived.restitutionDue,div.privateDelta);
 const pay=archived.actions.find(q=>q.id==='restitute')!;assert.ok(pay.eligible,pay.reason);
 const paid=executeSovereignTreasuryAction(e.state,empire,pay);assert.ok(paid.success,pay.reason);
 assert.equal(paid.state.credits-e.state.credits,pay.privateDelta);assert.equal(paid.state.sovereignTreasury!.balance.restitutionDue,0);
 assert.equal(paid.state.sovereignTreasury!.balance.cash-e.state.sovereignTreasury!.balance.cash,pay.publicDelta);
 assert.ok(readSovereignTreasury(paid.state.sovereignTreasury,paid.state));
});

test('temporary detention suspends private compensation, not the actual public fiscal year, and release preserves chronology',()=>{
 const opened=launch(empire,'sovereign_emperor');
 // Controlled detention fixture on an actual lawful scenario appointment, not
 // a claim the player committed a synthetic offense in the ordinary route.
 let s:CharacterState={...opened,prison:{facilityName:'Imperial detention',rulingFactionId:opened.factionId,yearsRemaining:2,totalSentence:2,securityLevel:60,crimeReason:'Controlled temporary detention',escapeAttempts:0}};
 for(let i=0;i<2;i++){
  assert.equal(sovereignAppointment(s,empire),undefined);
  const forecast=quoteSovereignAnnual(s,empire)!;
  assert.ok(forecast);assert.equal(forecast.detained,true);assert.equal(forecast.salaryPaid,0);
  const n=ageUpYear(s,empire,makeSeededRng(481212+i));
  assert.equal(n.currentYear,s.currentYear+1);
  const actual=n.sovereignTreasury!.history.at(-1) as PublicAnnualReceipt;
  assert.equal(actual.year,n.currentYear);assert.equal(actual.detained,true);assert.equal(actual.salaryDue,0);assert.equal(actual.salaryPaid,0);
  assert.equal(n.lastBudget!.receipt!.lines.find(l=>l.sourceId==='salary')?.amount??0,0);
  assert.equal(actual.revenue,110000);assert.equal(actual.servicePaid,72000);check(actual);
  assert.ok(readSovereignTreasury(n.sovereignTreasury,n));const loaded=migrateCharacterState(JSON.parse(JSON.stringify(n)),false);assert.ok(loaded);s=loaded;
 }
 assert.equal(s.prison,null);assert.ok(sovereignAppointment(s,empire));
 const recovered=quoteSovereignAnnual(s,empire)!;assert.equal(recovered.detained,false);assert.equal(recovered.salaryPaid,8000);check(recovered);
});
