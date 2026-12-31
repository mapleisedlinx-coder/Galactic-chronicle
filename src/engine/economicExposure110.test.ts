import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,applyForJob,ageUpYear,getAnnualEconomyBreakdown,migrateCharacterState} from './engine';
import {checkJobEligibility} from './simulation/employment';
import {employerWagePlanetId} from './planetIdentity';
import {opening,planetEconomy} from './regions';
import {makeWorldCondition} from './livingGalaxy/world';
import {getLivingGalaxy5EconomyEffect} from './livingGalaxy/legacy';
import {worldMenu} from './worldActions';
import {statement,branchNet} from './companies';
import {market,worldIncome} from './livingWorld';
import {computeBusinessEmpireSnapshot,getBusinessTierFromJobId} from './businessEmpire';
import {receiptTotal,creditPrecision} from './annualReceipt';
import {actSettlement,noteSettlementArrival,settlementView} from './settlements';
import type {CharacterState as Life} from './types';
const c=buildCatalogForEra('old_republic');
const start=():Life=>{
 const s=createCharacter(c,{name:'Causal QA',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:28,livingGalaxy:true,sandboxRules:{instability:0}},()=>.44);
 return {...s,winds:opening(s,c),livingGalaxy5:{...s.livingGalaxy5!,worldConditions:{}},activeSieges:[],credits:50000.25,stats:{health:90,morale:90,intellect:90,combat:90,charisma:90},actionsRemaining:8,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null};
};
const block=(s:Life,id:string,year=s.currentYear):Life=>({...s,livingGalaxy5:{...s.livingGalaxy5!,worldConditions:{[id]:makeWorldCondition(id,id,'blockade',year,3,'old_republic','Old Republic','causal-fixture')}}});
const receipts=(s:Life)=>getAnnualEconomyBreakdown(s,c,true).receipt;
const line=(s:Life,id:string)=>receipts(s).lines.find(v=>v.sourceId===id);
const clear=(s:Life)=>({...s,livingGalaxy5:{...s.livingGalaxy5!,worldConditions:{}}});
test('challenge remote contested planet does not surcharge home; actual local condition remains effective',()=>{
 const a=start(),s={...a,sandboxRules:{...a.sandboxRules,challenge:123},livingGalaxy5:{...a.livingGalaxy5!,contestedPlanetId:'tatooine'}};
 const remote=block(s,'tatooine'),local=block(s,s.currentPlanetId);
 assert.equal(getLivingGalaxy5EconomyEffect(remote).activeCondition,null);
 assert.equal(line(remote,'living-cost')?.amount,line(s,'living-cost')?.amount);
 assert.ok(line(local,'living-cost')!.amount<line(s,'living-cost')!.amount);
 assert.equal(line(local,'living-cost')!.causes?.[0].planetId,s.currentPlanetId);
 assert.equal(line(block(s,s.currentPlanetId,s.currentYear+1),'living-cost')?.amount,line(s,'living-cost')?.amount);
 const wrongEra=structuredClone(local);
 Object.assign(wrongEra.livingGalaxy5!.worldConditions[s.currentPlanetId],{eraId:'age_of_rebellion'});
 assert.equal(line(wrongEra,'living-cost')?.amount,line(s,'living-cost')?.amount);
 const wrongSite=structuredClone(local);
 wrongSite.livingGalaxy5!.worldConditions[s.currentPlanetId].planetId='tatooine';
 assert.equal(line(wrongSite,'living-cost')?.amount,line(s,'living-cost')?.amount);
});
test('ordinary lawful employment uses exact employer site, and household source stays local across four difficulties',()=>{
 const base=start();
 const job=c.jobs.find(j=>j.rankTier===1&&j.faction==='independent_civilian'&&!getBusinessTierFromJobId(j.id)&&checkJobEligibility(base,j,c).eligible)!;
 const hired=applyForJob(base,job.id,c);assert.ok(hired.success,hired.message);
 const s=clear(hired.state),site=employerWagePlanetId(s,c,job);
 const distant=c.planets.find(p=>p.id!==site&&p.id!==s.currentPlanetId)!;
 for(const difficulty of ['casual','standard','hard','survival'] as const){
   const a={...s,sandboxRules:{...s.sandboxRules,difficulty}};
   const d=block(a,distant.id),b=block(a,site);
   assert.equal(line(d,'salary')!.amount,line(a,'salary')!.amount);
   assert.ok(line(b,'salary')!.amount<line(a,'salary')!.amount);
   assert.equal(line(b,'salary')!.causes?.[0].planetId,site);
   assert.equal(line(b,'salary')!.causes?.[0].channel,'wage');
   const actual=ageUpYear(b,c,()=>.45);
   assert.equal(actual.lastBudget?.receipt?.lines.find(v=>v.sourceId==='salary')?.amount,line(b,'salary')!.amount);
   assert.deepEqual(actual.lastBudget?.receipt?.lines.find(v=>v.sourceId==='salary')?.causes,line(b,'salary')!.causes);
   assert.equal(creditPrecision(actual.lastBudget!.receipt!.closingCredits-actual.lastBudget!.receipt!.openingCredits),receiptTotal(actual.lastBudget!.receipt!.lines));
   const saved=migrateCharacterState(JSON.parse(JSON.stringify(actual)))!;
   assert.deepEqual(saved.lastBudget?.receipt?.lines.find(v=>v.sourceId==='salary')?.causes,line(b,'salary')!.causes);
 }
});
test('a real Living World subsidiary uses affected workplace rather than owner location',()=>{
 let s=start();
 const shop=(state:Life,port='tatooine')=>worldMenu(state,c,'Work',undefined,{kind:2,price:800,term:3,name:'',port});
 const founding=shop(s).perform('firm2');assert.ok(founding.success,founding.message);s=founding.state;
 const branch=shop(s).perform('branch');assert.ok(branch.success,branch.message);s=branch.state;
 const f=s.world!.firms[0],hq=f.board!.hq,site=f.board!.branches[0];
 const b=block(s,site.id),hqBlock=block(s,hq.id),offSite={...b,currentPlanetId:'taris'};
 const books=(state:Life)=>statement(f,state.world!,market(state).demand,planetEconomy(state,c,state.currentPlanetId).business,state,c);
 assert.ok(branchNet(b,site,1,c)<branchNet(s,site,1,c));
 assert.equal(books(b).sales,books(s).sales);
 assert.ok(books(b).subsidiaries<books(s).subsidiaries);
 assert.equal(books(b).net,books(offSite).net);
 assert.ok(books(hqBlock).sales<books(s).sales);
 assert.equal(books(hqBlock).subsidiaries,books(s).subsidiaries);
 const worldLine=line(b,'world-income')!;
 assert.equal(worldLine.causes?.find(v=>v.planetId===site.id)?.channel,'business');
 const forecast=worldLine.amount;
 assert.equal(forecast,worldIncome(b,b.world!,planetEconomy(b,c,b.currentPlanetId).business,c));
 const actual=ageUpYear(b,c,()=>.45);
 assert.equal(actual.lastBudget?.receipt?.lines.find(v=>v.sourceId==='world-income')?.amount,forecast);
 assert.deepEqual(actual.lastBudget?.receipt?.lines.find(v=>v.sourceId==='world-income')?.causes,worldLine.causes);
});
test('actual corporate treasury receipt retains market site factor without new cash and rejects forged metadata',()=>{
 let s=start();
 const job=c.jobs.find(j=>j.rankTier===1&&getBusinessTierFromJobId(j.id)>0&&checkJobEligibility(s,j,c).eligible)!;
 const hired=applyForJob(s,job.id,c);assert.ok(hired.success,hired.message);s=clear(hired.state);
 const b=block(s,s.businessEmpire!.branches[0].planetId);
 const calm=computeBusinessEmpireSnapshot(s,c),shock=computeBusinessEmpireSnapshot(b,c);
 assert.ok(shock.annualRevenue<calm.annualRevenue);
 assert.equal(shock.operatingReceipt.marketSites?.[0].planetId,b.businessEmpire!.branches[0].planetId);
 assert.equal(shock.operatingReceipt.marketSites?.[0].percent,shock.marketAdjustmentPct);
 const actual=ageUpYear(b,c,()=>.45),r=actual.businessEmpire!.treasury!.lastAnnual!;
 assert.deepEqual(r.marketSites,shock.operatingReceipt.marketSites);
 assert.equal(r.openingCash+r.lines.reduce((sum,v)=>sum+v.cashDelta,0),r.closingCash);
 const raw=structuredClone(actual);raw.businessEmpire!.treasury!.lastAnnual!.marketSites![0].openingYear+=100;
 const recovered=migrateCharacterState(raw)!;
 assert.equal(recovered.businessEmpire!.treasury!.cash,actual.businessEmpire!.treasury!.cash);
 assert.equal(recovered.businessEmpire!.treasury!.lastAnnual!.marketSites,undefined);
});

test('an actual retained residence and station have distinct weighted exposure in the existing household line',()=>{
 const s=start(),arrived=noteSettlementArrival(s,{...s,currentPlanetId:'naboo'},c);
 const choice=settlementView(arrived,c)!.choices.find(x=>x.ticket.action==='settle')!;
 assert.equal(choice.lock,'');
 const resident=actSettlement(arrived,c,choice.ticket);
 assert.equal(resident.settlements!.residence.planet,'naboo');
 const visit=noteSettlementArrival(resident,{...resident,currentPlanetId:'coruscant'},c);
 const both={...visit,livingGalaxy5:{...visit.livingGalaxy5!,worldConditions:{
   ...block(visit,'naboo').livingGalaxy5!.worldConditions,
   ...block(visit,'coruscant').livingGalaxy5!.worldConditions,
 }}};
 const row=line(both,'living-cost')!;
 assert.deepEqual(row.causes?.map(v=>[v.planetId,v.weight]).sort(),[['coruscant',.3],['naboo',.7]]);
 assert.ok(row.amount<line(block(visit,'naboo'),'living-cost')!.amount);
 assert.ok(row.amount<line(block(visit,'coruscant'),'living-cost')!.amount);
 assert.ok(row.amount<line(visit,'living-cost')!.amount);
});
