
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,applyForJob,ageUpYear,getAnnualEconomyBreakdown,getAvailableJobOperations,executeJobOperation,getMinigamesForJob,applyMinigameOutcome,adoptFoundling,migrateCharacterState,resignFromJob,resolveCurrentWorldArrivalChoice} from '../src/engine/engine.ts';
import {getCreditRecovery,takeLoan,getLoanOffersForCharacter} from '../src/engine/creditSinks.ts';
import {getBankruptcyQuote,fileGalacticBankruptcy} from '../src/engine/creditRestructure.ts';
import {buyOrLeaseProperty} from '../src/engine/realEstateHousehold.ts';
import {setHouseholdPlan,familyBudgetQuote} from '../src/engine/lifePath.ts';
import {actualCareerStation,careerAttendance} from '../src/engine/careerNetwork.ts';
import {quoteCurrentVoyage} from '../src/engine/simulation/voyageQuote.ts';
import {boardQuotedVoyage} from '../src/engine/frontier/hyperspace.ts';
import {makeWorldCondition} from '../src/engine/livingGalaxy/world.ts';
import {ensureLivingGalaxy5} from '../src/engine/livingGalaxy5.ts';
import {deferPromotionReminder} from '../src/engine/simulation/promotionOffer.ts';
import {acknowledgeCareerCeremony} from '../src/testing/careerProofFixture.ts';
import {planetEconomy} from '../src/engine/regions.ts';
import {execFileSync} from 'node:child_process';
const source = {commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),tree:execFileSync('git',['rev-parse','HEAD^{tree}'],{encoding:'utf8'}).trim()};
const c=buildCatalogForEra('old_republic'),job='or_ind_med_orderly',modes=['standard','hard','survival'];
const round=v=>Math.round(v*100)/100;
const cts=v=>Math.round(v*100);
function ready(s){
 if(s.pendingPromotionOffer)s=deferPromotionReminder(s);
 if(s.pendingCareerMilestoneId)s=acknowledgeCareerCeremony(s,c);
 if(s.worldStory?.pendingArrival){const q=resolveCurrentWorldArrivalChoice(s,'arrival_continue',c,()=>.99);assert.ok(q.success,q.message);s=q.state;}
 assert.ok(s.alive&&!s.pendingEventId&&!s.pendingProceduralEvent&&!s.pendingTransitionId&&!s.pendingCareerMilestoneId&&!s.pendingTurningPoint&&!s.guardianRescue,'unresolved actual decision '+JSON.stringify([s.pendingEventId,s.pendingProceduralEvent?.id,s.pendingTransitionId,s.pendingTurningPoint?.id,s.guardianRescue?.id]));
 return s;
}
function annual(s){
 s=ready(s);const forecast=getAnnualEconomyBreakdown(s,c,true).receipt;
 const n=ageUpYear(s,c,()=>.97),r=n.lastBudget?.receipt;assert.ok(r);
 assert.equal(r.ownerId,s.id);assert.equal(r.year,s.currentYear+1);assert.equal(cts(r.openingCredits),cts(s.credits));assert.equal(cts(r.closingCredits),cts(n.credits));assert.equal(cts(r.openingCredits)+r.lines.reduce((a,l)=>a+cts(l.amount),0),cts(r.closingCredits));
 return {state:ready(n),salary:r.lines.find(l=>l.sourceId==='salary')?.amount??0,family:r.lines.find(l=>l.sourceId==='family-care')?.amount??0,interest:r.lines.find(l=>l.sourceId==='debt-interest')?.amount??0,actual:r};
}
function travel(s,id){
 s=ready(s);const q=quoteCurrentVoyage(s,id,c);if(!q.allowed)return {state:s,blocked:q.reason,quote:q};
 const v=boardQuotedVoyage(s,q.ticket,c,()=>.99);assert.ok(v.success,v.message);assert.equal(cts(s.credits-v.state.credits),cts(q.fare));return {state:ready(v.state),quote:q};
}
function hire(s){const h=applyForJob(ready(s),job,c);assert.ok(h.success,h.message);return ready(h.state);}
function run(mode,seed,strategy){
 const now=Date.now,random=Math.random;let clock=1711100000000+seed*1000;Date.now=()=>clock++;Math.random=makeSeededRng(seed+991);
 try {
 let s=createCharacter(c,{name:'Recovery matched witness',eraId:'old_republic',startingYear:-3675,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:28,livingGalaxy:true,sandboxRules:{difficulty:mode,instability:0}},makeSeededRng(seed));s={...s,credits:12000,peakCredits:12000,actionsRemaining:8,stats:{health:95,morale:95,intellect:95,combat:95,charisma:95},factionRep:{...s.factionRep,independent_civilian:95},livingGalaxy5:{...s.livingGalaxy5,worldConditions:{}},activeSieges:[]};
 const loan=takeLoan(s,'igbc_citizen_loan');assert.ok(loan.success,loan.message);s=loan.state;
 const p=buyOrLeaseProperty(s,'outer_rim_hab_unit','owned');assert.ok(p.success,p.message);s=p.state;
 const child=adoptFoundling(s,c,undefined,()=>.42);assert.ok(child.success,child.message);s=child.state;s=setHouseholdPlan(s,'essentials');
 s=hire(s);assert.equal(actualCareerStation(s,c).employer.planetId,'coruscant');
 const receipts=[],events=[],trips=[],work=[];
 const actual=x=>{receipts.push(x.actual);events.push([x.state.currentYear,x.state.activeTempEvent??null,x.state.promotionMerit]);};
 const setup=[];for(let i=0;i<2;i++){const x=annual(s);s=x.state;actual(x);setup.push([s.currentYear,s.credits,s.yearsInCurrentJob,x.salary,x.family]);}
 assert.equal(s.yearsInCurrentJob,2);
 // Disclosed positive liquidity checkpoint after actual paid tenure and household purchases.
 s={...s,credits:1500,promotionMerit:0};
 const t=travel(s,'naboo');assert.ok(!t.blocked,t.blocked);s=t.state;trips.push({year:s.currentYear,from:'coruscant',to:'naboo',fare:t.quote.fare});const arrival=s.credits;
 const cond=makeWorldCondition('coruscant','Coruscant','famine',s.currentYear,7,'independent_civilian','Controlled regional disruption','Matched fixture');cond.eraId=s.eraId;
 s={...s,livingGalaxy5:{...ensureLivingGalaxy5(s,c),worldConditions:{coruscant:cond}}};
 const away=[];let filing=null,closure=null;
 for(let i=0;i<5;i++){
  const x=annual(s);s=x.state;actual(x);assert.equal(x.salary===0,true,'away salary must be zero');away.push([s.currentYear,s.credits,s.currentJobId,s.yearsInCurrentJob,x.salary,x.family,x.interest,getCreditRecovery(s).principal,planetEconomy(s,c,'coruscant').cause?.id,planetEconomy(s,c,'coruscant').pay,planetEconomy(s,c,'coruscant').business,s.promotionMerit,s.careerNetwork?.notice?.observedYears]);
  if(!s.currentJobId&&!closure)closure=s.currentYear;
  const q=getBankruptcyQuote(s,c);
  if(q.allowed&&q.eligibleOverdraft>0){const f=fileGalacticBankruptcy(s,q,c);assert.ok(f.ok,f.message);filing={year:s.currentYear,opening:s.credits,closing:f.state.credits,forgiven:q.forgiven,overdraft:q.overdraftDischarged,remaining:q.remainingPrincipal,quote:q,receipt:f.state.debtState?.creditBook?.lastAction??null};assert.equal(cts(q.closingCredits),cts(f.state.credits));assert.ok(!fileGalacticBankruptcy(f.state,q,c).ok,'stale filing cannot repeat');s=f.state;break;}
 }
 assert.ok(filing,'actual seasoned debt filing not reached');
 const block=travel(s,'coruscant');
 const out={mode,seed,strategy,setup,arrival,away,closure,filing,returnBlocked:block.blocked??null,principal:getCreditRecovery(s).principal,loanOffers:getLoanOffersForCharacter(s,c).map(x=>[x.offer.id,x.eligible,x.reasons])};
 if(!block.blocked){s=block.state;trips.push({year:s.currentYear,from:'naboo',to:'coruscant',fare:block.quote.fare});}
 if(s.currentJobId&&careerAttendance(s,c).unpaidAway)s=resignFromJob(s,c);
 if(!s.currentJobId)s=hire(s);
 const recovered=[];let ops=0,first,returnYear;
 for(let i=0;i<8;i++){
  s=ready(s);
  if(strategy==='return'&&s.currentPlanetId!=='coruscant'){
   const travelAttempt=travel(s,'coruscant');
   if(!travelAttempt.blocked){s=travelAttempt.state;returnYear=s.currentYear;trips.push({year:s.currentYear,from:'naboo',to:'coruscant',fare:travelAttempt.quote.fare});if(s.currentJobId&&careerAttendance(s,c).unpaidAway)s=resignFromJob(s,c);if(!s.currentJobId)s=hire(s);}
  }
  for(const op of getAvailableJobOperations(s,c).filter(o=>o.riskTier!=='high_stakes')){if(s.actionsRemaining<1)break;const x=executeJobOperation(s,op.id,c,()=>.01);if(x.success){s=x.state;ops+=Number(x.passed);work.push([s.currentYear,op.id,!!x.passed]);}}
  const mg=getMinigamesForJob(c.jobs.find(j=>j.id===s.currentJobId),c)[0];if(mg&&s.actionsRemaining>0){const d=applyMinigameOutcome(s,{mode:'job',id:mg.id,title:mg.title,won:true,score:96},c,()=>.01);if(d.success)s=d.state;}
  const x=annual(s);s=x.state;actual(x);recovered.push([s.currentYear,s.credits,x.salary,x.family,getCreditRecovery(s).principal]);if(s.credits>=0&&!first)first=i+1;
 }
 out.recovered=recovered;out.ops=ops;out.first=first??null;out.closing=s.credits;out.remaining=getCreditRecovery(s).principal;out.site=s.currentPlanetId;out.returnYear=returnYear??null;out.receipts=receipts;out.events=events;out.trips=trips;out.work=work;
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(s)),false);assert.ok(restored);assert.equal(restored.credits,s.credits);assert.equal(getCreditRecovery(restored).principal,getCreditRecovery(s).principal);
 return out;
 }finally{Date.now=now;Math.random=random;}
}
const count=Number(process.argv.find(x=>x.startsWith('--seeds='))?.split('=')[1]??1);
assert.ok(Number.isInteger(count)&&count>=1&&count<=10);
const rows=[],errors=[];
for(let seed=114001;seed<114001+count;seed++)for(const mode of modes)for(const strategy of ['local','return']){
 try{rows.push(run(mode,seed,strategy));}catch(error){errors.push({mode,seed,strategy,error:String(error.stack??error)});}
}
const percentile=(xs,p)=>xs.length?xs.slice().sort((a,b)=>a-b)[Math.max(0,Math.ceil(xs.length*p)-1)]:null;
const summary=modes.flatMap(mode=>['local','return'].map(strategy=>{
 const xs=rows.filter(r=>r.mode===mode&&r.strategy===strategy),recovered=xs.filter(r=>r.first!==null);
 return {mode,strategy,completed:xs.length,recovered:recovered.length,censored:xs.length-recovered.length,returned:xs.filter(r=>r.returnYear!==null).length,closing: [0.1,0.5,0.9].map(p=>percentile(xs.map(r=>r.closing),p)),timeToPositive:[0.1,0.5,0.9].map(p=>percentile(recovered.map(r=>r.first),p))};
}));
console.log(JSON.stringify({source,policy:{count,setup:'controlled positive cash12000, high stats, then after genuine paid tenure cash1500 and merit0; typed famine, fixed annual RNG .97, actual legal transactions and no post-checkpoint cash injection',horizon:8,annualRng:.97,seedStart:114001,strategies:['local','return'],scope:'matched controlled Old Republic human medical orderly witness, not representative full lives; quantiles descriptive only'},summary,rows,errors},null,2));
if(errors.length)process.exitCode=1;
