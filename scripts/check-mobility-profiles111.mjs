// 180 paired adult mobility windows; explicit controlled local source, real hire/adoption/travel/settlement.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BASE_CATALOG} from '../src/engine/catalog.ts';
import {buildCatalogForEra,makeSeededRng,jobsForEra,TRANSITIONS,MILESTONES} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,resolveEventChoice,getEventById,resolveEraTransition,getTransitionOutcomeForCharacter,resolveCareerMilestone,applyForJob,getJobsForEra} from '../src/engine/engine.ts';
import {resolveTurningPointChoice} from '../src/engine/dramaticPacing.ts';
import {deferPromotionReminder} from '../src/engine/simulation/promotionOffer.ts';
import * as arrivalApi from '../src/engine/worldStory/arrivals.ts';
import {dismissPendingElectionResolution} from '../src/engine/elections.ts';
import {socialLock} from '../src/engine/closeTies.ts';
import {adoptFoundling,ADOPTION_COST} from '../src/engine/dynasty/parenthood.ts';
import {checkRetirementEligibility,retireFromCareer} from '../src/engine/simulation/retirement.ts';
import {getAnnualEconomyBreakdown} from '../src/engine/simulation/annualEconomy.ts';
import {getLoanOffersForCharacter,takeLoan,repayLoan,ensureDebtState} from '../src/engine/creditSinks.ts';
import {fileGalacticBankruptcy} from '../src/engine/creditRestructure.ts';
import {familyBudgetQuote,setHouseholdPlan} from '../src/engine/lifePath.ts';
import {selectHousingTier,getHousingTierById} from '../src/engine/everydayLife.ts';
import {checkJobEligibility} from '../src/engine/simulation/employment.ts';
import {getJobById} from '../src/engine/catalogIndex.ts';
import {trainOnce} from '../src/engine/training.ts';
const arg=(key,def)=>process.argv.find(a=>a.startsWith('--'+key+'='))?.slice(key.length+3)??def;
const start=Number(arg('start',0)),count=Number(arg('count',180)),out=arg('out',null),journal=arg('journal',null),baseline=process.argv.includes('--baseline');
assert.ok(Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(count)&&count>0);

const catalogs=new Map(BASE_CATALOG.eras.map(e=>[e.id,buildCatalogForEra(e.id)]));
const yearsByEra=new Map(BASE_CATALOG.eras.map(e=>[e.id,e.costOfLivingBase??1200]));
const cents=x=>Math.round(x*100);
const money=x=>Number(x.toFixed(2));
const debt=s=>ensureDebtState(s).activeLoans.reduce((sum,l)=>sum+l.principalRemaining,0);
const nativeRandom=Math.random,nativeNow=Date.now;
function assertReceipt(receipt,s,year,closing,label){
 assert.ok(receipt,label+' missing receipt');
 assert.equal(receipt.ownerId,s.id,label+' owner');
 assert.equal(receipt.year,year,label+' year');
 assert.equal(cents(receipt.openingCredits),cents(s.credits),label+' opening');
 assert.ok(Number.isFinite(receipt.closingCredits),label+' finite closing');
 assert.equal(cents(receipt.closingCredits),cents(closing),label+' closing');
 assert.ok(Array.isArray(receipt.lines),label+' lines');
 assert.ok(typeof receipt.revised==='boolean');
 const sum=receipt.lines.reduce((n,l)=>{
  assert.equal(l.owner,'household',label+' owner type');assert.equal(l.year,year,label+' line year');
  assert.ok(l.sourceId&&l.reason&&Number.isFinite(l.amount),label+' line provenance');
  return n+cents(l.amount);
 },0);
 assert.equal(sum,cents(receipt.closingCredits)-cents(receipt.openingCredits),label+' exact cents reconciliation');
 return sum;
}
function settlePending(state,c,rng,label){
 let s=state;
 if(s.pendingTransitionId){
  const tr=TRANSITIONS.find(t=>t.id===s.pendingTransitionId);
  assert.ok(tr,label+' unknown transition');
  const tc=buildCatalogForEra(tr.from_era,jobsForEra(tr.to_era));
  const route=getTransitionOutcomeForCharacter(tr,s,tc).choices[0];assert.ok(route,label+' route');
  s=resolveEraTransition(s,route.id,tc,rng).state;c=catalogs.get(s.eraId);
 }
 if(s.electionState?.pendingResolution)s=dismissPendingElectionResolution(s);
 if(s.pendingTurningPoint){const p=s.pendingTurningPoint;s=resolveTurningPointChoice(s,p.choices[0].id,c).state;assert.ok(!s.pendingTurningPoint,label+' turning-point lock');}
 if(s.pendingCareerMilestoneId){const m=MILESTONES.find(m=>m.id===s.pendingCareerMilestoneId);assert.ok(m,label+' unknown milestone');s=resolveCareerMilestone(s,m.choices[0].id,c).state;}
 for(let j=0;s.alive&&s.pendingEventId&&j<10;j++){
  const event=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;
  assert.ok(event,label+' unknown event '+s.pendingEventId);
  let resolved=false;
  // Prefer neutral choices by title; otherwise try every actual allowed choice.
  const choices=[...event.choices].sort((a,b)=>Number(/decline|avoid|stay|observe|ignore|leave|refuse/i.test(b.id))-Number(/decline|avoid|stay|observe|ignore|leave|refuse/i.test(a.id)));
  for(const choice of choices){
   const r=resolveEventChoice(s,choice.id,c,rng);
   if(r.success||!r.state.pendingEventId){s=r.state;resolved=true;break;}
  }
  if(!resolved&&s.age<18){
   const r=resolveEventChoice(s,'age_safe_observe',c,rng);if(r.success){s=r.state;resolved=true;}
  }
  assert.ok(resolved,label+' blocked '+event.id);
 }
 if(s.pendingPromotionOffer)s=deferPromotionReminder(s);
 if(s.worldStory?.pendingArrival&&s.alive&&!s.prison){
  for(const choice of (baseline?s.worldStory.pendingArrival:arrivalApi.getWorldArrivalView(s,c)).choices){const a=resolveWorldArrivalChoice(s,choice.id,c,rng);if(a.success){s=a.state;break;}}
 }
 return s;
}

import {getTravelCost,quoteCurrentVoyage,canDefectToFaction,defectToFaction,travelToPlanet,migrateCharacterState} from '../src/engine/engine.ts';
import * as voyages from '../src/engine/frontier/hyperspace.ts';
import {ensureFrontierState} from '../src/engine/frontier/state.ts';
import {settlementView,actSettlement} from '../src/engine/settlements/index.ts';
import {registeredResidenceId} from '../src/engine/settlements/model.ts';
import {makeWorldCondition} from '../src/engine/livingGalaxy/world.ts';
import {ensureLivingGalaxy5} from '../src/engine/livingGalaxy5.ts';
import {getBusinessTierFromJobId} from '../src/engine/businessEmpire.ts';
import {getJobMinimumAge} from '../src/engine/ageAndRoleGates.ts';
import {employerWagePlanetId} from '../src/engine/planetIdentity.ts';
const resolveWorldArrivalChoice=(s,id,c,rng)=>baseline?arrivalApi.resolveWorldArrivalChoice(s,id,c,rng):arrivalApi.resolveCurrentWorldArrivalChoice(s,id,c,rng);
const modes=['casual','standard','hard','survival'],profiles=['employment-move','caregiver-home','affiliation-return'],rows=[];
function hire(s,c,label){
 for(const j of getJobsForEra(c,s.eraId,'independent_civilian',s).filter(j=>j.rankTier===1&&!getBusinessTierFromJobId(j.id)&&getJobMinimumAge(j)<=25)){
  if(!checkJobEligibility(s,j,c).eligible)continue;const r=applyForJob(s,j.id,c);if(r.success)return r.state;
 }throw Error(label+' no ordinary actual hire');
}
function travel(s,c,planet,label){
 const quote=quoteCurrentVoyage(s,planet,c);
 assert.ok(quote.allowed,label+' canonical travel: '+quote.reason);
 const actual=baseline?voyages.initiateHyperspaceVoyage(s,planet,getTravelCost(s,planet,c),ensureFrontierState(s).selectedRouteId,c,()=>.99):voyages.boardQuotedVoyage(s,quote.ticket,c,()=>.99);
 assert.ok(actual.success,label+' actual trip: '+actual.message);
 assert.ok(!actual.triggeredEncounter,label+' controlled smooth voyage');
 assert.equal(actual.state.currentPlanetId,planet,label+' actual destination');
 assert.equal(cents(s.credits-actual.state.credits),cents(quote.fare),label+' exact debit');
 assert.equal(s.actionsRemaining-actual.state.actionsRemaining,quote.apCost,label+' exact AP');
 return {quote,actual:actual.state};
}
function resolveArrival(s,c,label){
 if(!s.worldStory?.pendingArrival)return s;
 for(const choice of (baseline?s.worldStory.pendingArrival:arrivalApi.getWorldArrivalView(s,c)).choices){const a=resolveWorldArrivalChoice(s,choice.id,c,()=>.99);if(a.success)return a.state;}
 throw Error(label+' no legal arrival choice');
}
function settled(s,c,action,label){
 const view=settlementView(s,c),q=view?.choices.find(x=>x.ticket.action===action&&!x.lock);
 if(!q)return {state:s,reason:view?.choices.find(x=>x.ticket.action===action)?.lock??'not available'};
 const n=actSettlement(s,c,q.ticket);
 assert.notEqual(n,s,label+' committed relocation');assert.equal(cents(s.credits-n.credits),cents(q.credits),label+' exact relocation debit');assert.equal(s.actionsRemaining-n.actionsRemaining,q.ap,label+' AP');
 assert.equal(registeredResidenceId(n),s.currentPlanetId,label+' actual new residence');
 return {state:n,quote:q,members:view.members.map(x=>x.id)};
}
function receipts(s,c){const q=getAnnualEconomyBreakdown(s,c,true);return q.receipt;}
function preserved(before,after,label){
 assert.equal(after.birthPlanetId,before.birthPlanetId,label+' birthplace remains');
 assert.deepEqual(after.ownedAssetIds,before.ownedAssetIds,label+' property inventory remains');
 assert.deepEqual(after.realEstate,before.realEstate,label+' real estate unchanged by personal travel');
 assert.equal(after.currentJobId,before.currentJobId,label+' existing posting unchanged by travel');
 assert.deepEqual(after.careerHistory,before.careerHistory,label+' career history remains');
 assert.equal(after.factionId,before.factionId,label+' visit never changes allegiance');
}
try{
 for(let i=start;i<start+count;i++){
  const cell=Math.floor(i/4),difficulty=modes[i%4],profile=profiles[cell%3],era=BASE_CATALOG.eras[Math.floor(cell/3)%15],c=catalogs.get(era.id),seed=111000+cell,label=[era.id,difficulty,profile].join('/');
  const rng=makeSeededRng(seed);Math.random=rng;let clock=1711111000000+i*10000;Date.now=()=>clock++;
  let s=createCharacter(c,{name:'Mobility QA '+cell,eraId:era.id,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',forceSensitive:false,startingAge:25,sandboxRules:{difficulty,history:'fixed',instability:0}},rng);
  // Explicit controlled household buffer, not a reward or naturally earned wealth.
  s={...settlePending(s,c,rng,label),credits:20000.25,peakCredits:Math.max(s.peakCredits,20000.25),activeSieges:[],livingGalaxy5:{...ensureLivingGalaxy5(s,c),worldConditions:{}},galacticState:{...s.galacticState,activeCrises:[],crisisHistory:[],planetControlOverrides:{}}};
  const original=s.currentPlanetId;
  if(profile==='employment-move')s=hire(s,c,label);
  if(profile==='caregiver-home'){const q=adoptFoundling(s,c,undefined,makeSeededRng(seed+9));assert.ok(q.success,q.message);s=q.state;}
  if(profile==='affiliation-return'){
    // Citizenship standing fixture is explicit; actual oath must go through canonical function.
    s={...s,factionRep:{...s.factionRep,...Object.fromEntries(c.factions.map(f=>[f.id,85]))}};
  }
  const destination=['naboo','corellia','tatooine','coruscant'].find(p=>p!==original&&c.planets.some(v=>v.id===p));assert.ok(destination);
  const p=c.planets.find(v=>v.id===destination),incident={...makeWorldCondition(destination,p.name,'blockade',s.currentYear,2,s.factionId,'Authority','Controlled actual local disruption'),eraId:s.eraId};
  const record={case:i,era:era.id,difficulty,profile,original,destination,job:s.currentJobId,child:s.relationships.find(r=>r.isChild)?.id,branches:[]};
  for(const affected of [false,true]){
   let z=structuredClone(s);
   if(affected)z={...z,livingGalaxy5:{...z.livingGalaxy5,worldConditions:{[destination]:incident}}};
   const before=z;
   const actual=travel(z,c,destination,label);z=actual.actual;preserved(before,z,label);
   const initialCredits=z.credits;z=resolveArrival(z,c,label);
   const child=z.relationships.find(r=>r.id===record.child);
   const childBefore=child?.currentPlanetId??null;
   const relocation=settled(z,c,profile==='caregiver-home'?'household':'settle',label);
   z=relocation.state;
   if(profile==='caregiver-home'&&!baseline){
    assert.equal(childBefore,original,label+' actual newly adopted dependent remains at original home until paid move');
    if(relocation.quote){
      assert.ok(relocation.members.includes(record.child),label+' actual child counted');
      assert.equal(z.relationships.find(r=>r.id===record.child)?.currentPlanetId,destination,label+' actual relocated child');
    }else{
      assert.ok(affected&&relocation.reason,label+' lawful restriction may block registration; open control must have a legal household move');
      assert.equal(z.relationships.find(r=>r.id===record.child)?.currentPlanetId,original,label+' blocked household stays at origin');
    }
   }
   const branch={affected,paidFare:actual.quote.fare,apFare:actual.quote.apCost,arrivalGain:cents(z.credits-initialCredits+(relocation.quote?.credits??0))/100,moveCost:relocation.quote?.credits,moveAvailable:!!relocation.quote,dependentBefore:childBefore,dependentAfter:z.relationships.find(r=>r.id===record.child)?.currentPlanetId??null,years:[]};
   if(profile==='affiliation-return'){
    const target=c.factions.find(f=>f.id!=='independent_civilian'&&canDefectToFaction(z,f.id,c).eligible)?.id;
    if(target){const r=defectToFaction(z,target,c,()=>.99);if(r.success){branch.pledge=target;z=r.state;}}
    if(branch.pledge&&!baseline){const r=defectToFaction(z,'independent_civilian',c,()=>.99);assert.equal(r.success,false,label+' same-year reversing affiliation denied');}
   }
   for(let k=0;k<3&&z.alive;k++){
    z=settlePending(z,c,makeSeededRng(seed+k*73),label);if(z.eraId!==era.id||!z.alive)break;
    if(k===1&&profile==='affiliation-return'&&z.currentPlanetId!==original&&!z.prison){const q=quoteCurrentVoyage(z,original,c);if(q.allowed){const prev=z;const returned=travel(z,c,original,label);z=resolveArrival(returned.actual,c,label);preserved(prev,returned.actual,label);branch.returned=z.currentPlanetId;}}
    const q=receipts(z,c),prev=z;Math.random=makeSeededRng(seed+k*37+5);z=ageUpYear(z,c,makeSeededRng(seed+k*41+7));
    assert.equal(z.currentYear,prev.currentYear+1,label+' actual annual');assertReceipt(z.lastBudget.receipt,prev,z.currentYear,z.credits,label);
    branch.years.push({year:z.currentYear,forecast:q,actual:z.lastBudget.receipt});
    if(k===0){const r=migrateCharacterState(structuredClone(z),false);assert.ok(r);assert.equal(r.id,z.id);assert.equal(r.credits,z.credits);z=r;}
   }
   branch.endCredits=z.credits;branch.endAge=z.age;branch.endHome=registeredResidenceId(z);branch.endJob=z.currentJobId;branch.endFaction=z.factionId;record.branches.push(branch);
  }
  rows.push(record);if(journal)fs.appendFileSync(journal,JSON.stringify(record)+'\n');
 }
}finally{Math.random=nativeRandom;Date.now=nativeNow;}
const report={baseline,start,count,profiles:rows.length,actualTrips:rows.length*2,actualHomes:rows.flatMap(r=>r.branches).filter(b=>b.moveAvailable).length,actualAnnualReceipts:rows.flatMap(r=>r.branches).reduce((sum,b)=>sum+b.years.length,0),actualHires:rows.filter(r=>r.job).length,actualAdoptions:rows.filter(r=>r.child).length,actualPledges:rows.flatMap(r=>r.branches).filter(b=>b.pledge).length,actualReturns:rows.flatMap(r=>r.branches).filter(b=>b.returned).length,rows};
if(out)fs.writeFileSync(out,JSON.stringify(report)+'\n');console.log(JSON.stringify({...report,rows:undefined}));
