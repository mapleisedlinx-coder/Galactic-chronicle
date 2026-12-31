import test from 'node:test';
import assert from 'node:assert/strict';
import {doCareerOperation,withFixtureTenure} from '../testing/careerProofFixture';
import {BASE_CATALOG} from './catalog';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,applyForJob,migrateCharacterState,promoteCharacter} from './engine';
import {getRequiredPlanetsForJob} from './jobLocation';
import {actSettlement,settlementView,tickSettlements,inheritSettlements,type SettlementAction} from './settlements';
import {readSettlementBook,type InstitutionKind,type Settlement} from './settlements/model';
import {createEmptyAnnualApLedger} from './actionPoints';
import type {CharacterState as Life,GameCatalog} from './types';
const base=(c:GameCatalog,era:string):Life=>{
 const s=createCharacter(c,{name:'Community QA',eraId:era,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:30},()=>.44);
 return {...s,livingGalaxy5:undefined,age:30,currentJobId:null,serviceObligation:undefined,retirement:null,prison:null,forceSensitive:false,forceLevel:0,stats:{health:95,morale:90,intellect:95,combat:95,charisma:95},factionRep:Object.fromEntries(c.factions.map(f=>[f.id,85])),credits:999,actionsRemaining:8,annualApLedger:createEmptyAnnualApLedger(),pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null};
};
function quote(s:Life,c:GameCatalog,a:SettlementAction){const o=settlementView(s,c)!.choices.find(x=>x.ticket.action===a);assert.ok(o,a);return o;}
function go(s:Life,c:GameCatalog,a:SettlementAction){const o=quote(s,c,a);assert.equal(o.lock,'',o.lock);const n=actSettlement(s,c,o.ticket);assert.notEqual(n,s);return n;}
function year(s:Life,c:GameCatalog){return tickSettlements(s,{...s,age:s.age+1,currentYear:s.currentYear+1,actionsRemaining:8,annualApLedger:createEmptyAnnualApLedger()},c);}
function withNeed(s:Life,c:GameCatalog,k:InstitutionKind):Life{
 const v=settlementView(s,c)!;const record: Settlement={...v.record,metrics:{clinic:80,school:80,market:80,housing:80,[k]:15}};
 return {...s,settlements:{...v.book,worlds:{...v.book.worlds,[record.planet]:record}}};
}
test('All 15 eras have actual local civilian staff routes, exact public/personal ledger and stale tickets reject',()=>{
 let routes=0;
 for(const era of BASE_CATALOG.eras){
  const c=buildCatalogForEra(era.id),s=base(c,era.id);
  const job=c.jobs.find(j=>j.civilianInstitution?.specialty==='medicine'&&j.rankTier===1&&j.faction==='independent_civilian')!;
  assert.ok(job,era.id);
  const h=applyForJob({...s,currentPlanetId:getRequiredPlanetsForJob(job,c)[0]?.id??s.currentPlanetId},job.id,c);assert.ok(h.success,h.message);
  const p=go(withNeed(h.state,c,'clinic'),c,'start');
  const o=quote(p,c,'staff');assert.equal(o.credits,0);assert.equal(o.ap,1);
  const n=actSettlement({...p,credits:-20},c,o.ticket);assert.equal(n.credits,-20);assert.equal(n.settlements,p.settlements,'changed quote must not settle');
  const neg={...p,credits:-20};const staff=go(neg,c,'staff'),r=staff.settlements!.projectReceipts![0];assert.equal(staff.credits,-20);assert.equal(staff.actionsRemaining,neg.actionsRemaining-1);assert.equal(r.owner,staff.id);assert.equal(r.era,era.id);assert.equal(r.jobId,job.id);assert.equal(r.role,'worker');assert.equal(r.publicBefore-r.publicSpent,r.publicAfter);assert.equal(r.publicSpent,6*(r.progressAfter-r.progressBefore));assert.equal(staff.promotionMerit,neg.promotionMerit);
  assert.equal(actSettlement(staff,c,o.ticket),staff);assert.equal(actSettlement({...p,id:'different'},c,o.ticket).id,'different');
  const b=staff.settlements!.worlds[staff.currentPlanetId].project!.budget!;assert.equal(b.initial+b.allocated-b.spent,b.balance);
  assert.deepEqual(JSON.parse(JSON.stringify(readSettlementBook(JSON.parse(JSON.stringify(staff.settlements)))!.projectReceipts)),JSON.parse(JSON.stringify(staff.settlements!.projectReceipts)));
  assert.ok(!settlementView({...p,currentPlanetId:'naboo'},c)!.choices.some(x=>x.ticket.action==='staff'));
  routes++;
 }
 assert.equal(routes,15);
});
test('Actual manager coordination costs public materials, not household/company money, no rank or payout; open history and active appointment required',()=>{
 const c=buildCatalogForEra('clone_wars');const s=base(c,'clone_wars'),job=c.jobs.find(j=>j.civilianInstitution?.specialty==='medicine'&&j.rankTier===4&&j.faction==='independent_civilian')!;
 const entry=c.jobs.find(j=>j.civilianInstitution?.lineId===job.civilianInstitution?.lineId&&j.faction===job.faction&&j.rankTier===1)!;const h=applyForJob(s,entry.id,c);assert.ok(h.success,h.message);let manager=h.state;for(let tier=2;tier<=4;tier++){const target=c.jobs.find(j=>j.civilianInstitution?.lineId===job.civilianInstitution?.lineId&&j.faction===job.faction&&j.rankTier===tier)!;const promoted=promoteCharacter(doCareerOperation(withFixtureTenure({...manager,promotionMerit:99999,actionsRemaining:8,annualApLedger:createEmptyAnnualApLedger()},8),c),c,target.id);assert.ok(promoted.success,promoted.message);manager=promoted.state;}
 const p=go(withNeed(manager,c,'clinic'),c,'start'),o=quote(p,c,'coordinate');
 const checks=[{...p,alive:false},{...p,pendingTurningPoint:{id:'pending'} as Life['pendingTurningPoint']},{...p,careerHistory:[]},{...p,careerNetwork:undefined},{...p,age:17},{...p,currentJobId:null},{...p,actionsRemaining:0}];
 for(const invalid of checks)assert.equal(actSettlement(invalid,c,o.ticket),invalid);
 assert.equal(actSettlement(p,c,{...o.ticket,project:'forged'}),p);
 const n=go(p,c,'coordinate'),receipt=n.settlements!.projectReceipts![0];
 assert.equal(receipt.role,'manager');assert.equal(receipt.publicSpent,132);assert.equal(n.credits,p.credits);assert.equal(n.currentJobId,p.currentJobId);assert.equal(n.businessEmpire,p.businessEmpire);
 assert.equal(actSettlement(n,c,o.ticket),n);assert.ok(quote(n,c,'volunteer').lock);
});
test('Volunteer and donor remain independent, decline is free and expires annually, and successor inherits recorded public history not appointment authority',()=>{
 const c=buildCatalogForEra('clone_wars');const s=base(c,'clone_wars');const p=go(withNeed(s,c,'clinic'),c,'start');
 const youth={...p,age:16};assert.ok(quote({...p,age:15},c,'volunteer').lock);assert.ok(quote(youth,c,'fund').lock);
 const d=go(youth,c,'decline');assert.equal(d.credits,youth.credits);assert.equal(d.actionsRemaining,youth.actionsRemaining);assert.equal(d.settlements!.projectReceipts![0].action,'decline');assert.ok(quote(d,c,'volunteer').lock);
 let n=year(d,c);const v=go(n,c,'volunteer');assert.equal(v.credits,n.credits);assert.equal(v.settlements!.projectReceipts![0].publicSpent,0);n=year({...v,age:18},c);
 const f=quote(n,c,'fund'),debt={...n,credits:-120};assert.ok(quote(debt,c,'fund').lock);assert.equal(actSettlement(debt,c,f.ticket),debt);
 n=go(n,c,'fund');assert.equal(n.settlements!.projectReceipts![0].personalCredits,f.credits);assert.equal(n.credits,v.credits-f.credits);
 const heir={...s,id:'heir',currentYear:n.currentYear};const inherited=inheritSettlements(n,heir,c);
 assert.equal(inherited.settlements!.owner,heir.id);assert.equal(inherited.settlements!.projectReceipts![0].owner,n.id);
 assert.equal(actSettlement(inherited,c,quote(n,c,'decline').ticket),inherited);
 for(let i=0;i<20&&n.settlements!.worlds[n.currentPlanetId].project;i++)n=year(n,c);
 const complete=n.settlements!.projectCompletions![0];assert.ok(complete);assert.equal(complete.budget.initial+complete.budget.allocated-complete.budget.spent,complete.returned);
 assert.equal(n.credits,v.credits-f.credits);assert.deepEqual(migrateCharacterState(JSON.parse(JSON.stringify(n)))!.settlements!.projectCompletions,n.settlements!.projectCompletions);
});
test('Harder difficulty reduces the actual annual public envelope; corrupted public budget cannot mint a replacement grant',()=>{
 const c=buildCatalogForEra('clone_wars');const p=go(withNeed(base(c,'clone_wars'),c,'clinic'),c,'start');
 const standard=year(p,c),hard=year({...p,sandboxRules:{...p.sandboxRules,difficulty:'survival'}},c);
 const b=standard.settlements!.worlds[p.currentPlanetId].project!.budget!,h=hard.settlements!.worlds[p.currentPlanetId].project!.budget!;assert.ok(h.allocated<b.allocated);
 const malformed=structuredClone(p.settlements!);malformed.worlds[p.currentPlanetId].project!.budget!.balance=500;
 const safe=readSettlementBook(malformed)!.worlds[p.currentPlanetId].project!.budget!;assert.equal(safe.balance,0);assert.equal(safe.initial,0);
});

test('Unlimited actions preserve actual AP receipts and stale waiver quotes reject',()=>{
 const c=buildCatalogForEra('clone_wars'),s=withNeed(base(c,'clone_wars'),c,'clinic');
 const o=quote(s,c,'start'),unlimited={...s,sandboxRules:{...s.sandboxRules,unlimitedActions:true}};
 assert.equal(actSettlement(unlimited,c,o.ticket),unlimited);
 const p=go(unlimited,c,'start'),n=go(p,c,'volunteer');assert.equal(n.actionsRemaining,s.actionsRemaining);
 const receipts=readSettlementBook(JSON.parse(JSON.stringify(n.settlements)))!.projectReceipts!;
 assert.equal(receipts.length,2);assert.ok(receipts.every(r=>r.ap===0&&r.apWaived===true));
});
