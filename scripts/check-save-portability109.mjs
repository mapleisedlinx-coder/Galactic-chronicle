// 10.8 matched adult economic windows; not complete lives. Run with node --import tsx scripts/check-enterprise-profiles.mjs
// --start=0 --count=180 [--out=/tmp/economy.json]. Exact ranges are independently shardable.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BASE_CATALOG} from '../src/engine/catalog.ts';
import {buildCatalogForEra,makeSeededRng,jobsForEra,TRANSITIONS,MILESTONES} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,resolveEventChoice,getEventById,resolveEraTransition,getTransitionOutcomeForCharacter,resolveCareerMilestone,applyForJob,getJobsForEra} from '../src/engine/engine.ts';
import {resolveTurningPointChoice} from '../src/engine/dramaticPacing.ts';
import {deferPromotionReminder} from '../src/engine/simulation/promotionOffer.ts';
import {resolveCurrentWorldArrivalChoice,getWorldArrivalView} from '../src/engine/worldStory/arrivals.ts';
import {dismissPendingElectionResolution} from '../src/engine/elections.ts';
import {socialLock} from '../src/engine/closeTies.ts';
import {adoptFoundling,ADOPTION_COST} from '../src/engine/dynasty/parenthood.ts';
import {checkRetirementEligibility,retireFromCareer} from '../src/engine/simulation/retirement.ts';
import {getAnnualEconomyBreakdown} from '../src/engine/simulation/annualEconomy.ts';
import {getLoanOffersForCharacter,takeLoan,repayLoan,ensureDebtState} from '../src/engine/creditSinks.ts';
import {fileGalacticBankruptcy} from '../src/engine/personal/finances.ts';
import {familyBudgetQuote,setHouseholdPlan} from '../src/engine/lifePath.ts';
import {selectHousingTier,getHousingTierById} from '../src/engine/everydayLife.ts';
import {checkJobEligibility} from '../src/engine/simulation/employment.ts';
import {getJobById} from '../src/engine/catalogIndex.ts';
import {trainOnce} from '../src/engine/training.ts';
const arg=(key,def)=>process.argv.find(a=>a.startsWith('--'+key+'='))?.slice(key.length+3)??def;
const start=Number(arg('start',0)),count=Number(arg('count',180)),out=arg('out',null),journal=arg('journal',null),difficulty=arg('difficulty','standard');
assert.ok(['casual','standard','hard','survival'].includes(difficulty),'valid difficulty');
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
  for(const choice of getWorldArrivalView(s,c)?.choices??[]){const a=resolveCurrentWorldArrivalChoice(s,choice.id,c,rng);if(a.success){s=a.state;break;}}
 }
 return s;
}

// Actual age-205 droid generated from ordinary birth and advanced with the
// documented no-age-limit sandbox. Only the explicit signed credit stress
// at age204 is controlled; the actual next-year opening/closing is simulated.
import {exportCharacterSaveJson} from '../src/engine/saves/slots.ts';
import {parseImportedSaveJson} from '../src/engine/saves/importSave.ts';
import {migrateCharacterState} from '../src/engine/engine.ts';
const c=catalogs.get('legacy_era'),rng=makeSeededRng(109205);Math.random=rng;let now=1701090000000;Date.now=()=>now++;
let d=createCharacter(c,{name:'Long Archive QA',eraId:'legacy_era',speciesId:'droid',factionId:'independent_civilian',sandboxRules:{difficulty:'standard',noAgeLimit:true,instability:0,startingCreditsOverride:500000}},rng);
assert.equal(d.age,0);assert.equal(d.speciesId,'droid');assert.equal(d.replay,undefined);
const birthId=d.id;let years=0,stressed=false;
while(d.alive&&d.age<205){
 d=settlePending(d,catalogs.get(d.eraId),rng,'droid age '+d.age);
 if(d.age===204&&!stressed){d={...d,credits:-741.25};stressed=true;}
 const before=d,n=ageUpYear(d,catalogs.get(d.eraId),()=>.997);
 if(n.age===d.age)throw Error('Unresolved actual droid pending decision age '+d.age);
 assertReceipt(n.lastBudget?.receipt,before,n.currentYear,n.credits,'droid annual');
 assert.equal(n.id,birthId);assert.equal(n.speciesId,'droid');d=n;years++;
}
assert.ok(d.alive,'droid survives controlled no-age-limit test');assert.equal(d.age,205);assert.equal(years,205);assert.ok(stressed);assert.equal(d.lastBudget.receipt.openingCredits,-741.25);
const serialized=exportCharacterSaveJson(d),parsed=parseImportedSaveJson(serialized);assert.ok(parsed.success,parsed.error);
const loaded=parsed.state;assert.equal(loaded.age,205);assert.equal(loaded.speciesId,'droid');assert.equal(loaded.currentYear,d.currentYear);assert.equal(cents(loaded.credits),cents(d.credits));assert.equal(cents(loaded.lastBudget.receipt.openingCredits),-74125);assertReceipt(loaded.lastBudget.receipt,{...d,credits:-741.25},d.currentYear,loaded.credits,'restored droid');
assert.deepEqual(loaded.chronicle,d.chronicle);assert.deepEqual(loaded.milestoneArchive,d.milestoneArchive);assert.deepEqual(loaded.careerHistory,d.careerHistory);assert.equal(loaded.replay,undefined);
const again=migrateCharacterState(JSON.parse(JSON.stringify(loaded)),false);assert.ok(again);assert.equal(again.age,loaded.age);assert.equal(again.credits,loaded.credits);assert.deepEqual(again.chronicle,loaded.chronicle);assert.deepEqual(again.milestoneArchive,loaded.milestoneArchive);
const fixtures=[];
for(const name of ['fleet','family']){
 const old=JSON.parse(fs.readFileSync('scripts/fixtures/'+name+'.json','utf8')),r=parseImportedSaveJson(JSON.stringify(old));assert.ok(r.success,name+': '+r.error);assert.equal(r.state.age,old.age);assert.equal(r.state.credits,old.credits);assert.equal(r.state.id,old.id);fixtures.push({name,age:old.age,credits:old.credits});
}
for(const payload of [{...d,version:999},{format:'galactic-chronicle-save',schemaVersion:999,state:d},{format:'unknown-future-save',schemaVersion:1,state:d},{format:'galactic-chronicle-save',schemaVersion:1,state:{...d,age:999,sandboxRules:{difficulty:'standard'}}}]){
 const reject=parseImportedSaveJson(JSON.stringify(payload));assert.equal(reject.success,false,'future or invalid shape should fail: '+JSON.stringify(payload).slice(0,200));
}
const report={years,age:loaded.age,droidId:loaded.id,opening:loaded.lastBudget.receipt.openingCredits,closing:loaded.credits,chronicleEntries:loaded.chronicle.length,archiveEntries:loaded.milestoneArchive?.entries?.length??0,serializedBytes:Buffer.byteLength(serialized),fixtures,futureSchemaRejected:4};
Math.random=nativeRandom;Date.now=nativeNow;
console.log(JSON.stringify(report));if(out)fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
