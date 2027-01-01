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
import {fileGalacticBankruptcy} from '../src/engine/creditRestructure.ts';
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
  s=resolveEraTransition(s,route.id,tc).state;c=catalogs.get(s.eraId);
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
   const r=resolveEventChoice(s,choice.id,c);
   if(r.success||!r.state.pendingEventId){s=r.state;resolved=true;break;}
  }
  if(!resolved&&s.age<18){
   const r=resolveEventChoice(s,'age_safe_observe',c);if(r.success){s=r.state;resolved=true;}
  }
  assert.ok(resolved,label+' blocked '+event.id);
 }
 if(s.pendingPromotionOffer)s=deferPromotionReminder(s);
 if(s.worldStory?.pendingArrival&&s.alive&&!s.prison){
  for(const choice of getWorldArrivalView(s,c)?.choices??[]){const a=resolveCurrentWorldArrivalChoice(s,choice.id,c);if(a.success){s=a.state;break;}}
 }
 return s;
}

// 90 matched seed pairs (180 actually launched lives), canonical optional
// templates and actual annual decisions. Not full lifetimes and not human fun scores.
import {REPLAY_TEMPLATES,buildReplayLaunchOptions,replayStartPreview,replayView,tickReplayProgress} from '../src/engine/replay/index.ts';
import {replayRun} from '../src/engine/replay/model.ts';
import {getAvailableJobOperations,executeJobOperation,bondWithRelationship,travelToPlanet,studyEducationYear,migrateCharacterState} from '../src/engine/engine.ts';
import {settlementView,actSettlement} from '../src/engine/settlements/index.ts';
import {getActiveWorldStoryChapter,advanceWorldStoryChapter} from '../src/engine/worldStory/chapters.ts';
import {getEducationStatus} from '../src/engine/simulation/education.ts';
import {evaluateLifetimeAchievements} from '../src/engine/personal/achievements.ts';
import {createEmptyLegacyVault,recordCompletedLifeToVault,computeLifeScorecard} from '../src/engine/simulation/legacyScorecard.ts';
const selectedModes=['casual','standard','hard','survival'],owners=new Set(),rows=[];
const totalPairs=90,pairStart=Number(arg('start',0)),pairCount=Number(arg('count',90));
const safe=(x)=>x===undefined?null:x;
const normalizeHistory=(lines)=>lines?.map(({id,...r})=>r);
const normalizeReceipt=(receipt)=>receipt?{year:receipt.year,openingCredits:receipt.openingCredits,closingCredits:receipt.closingCredits,revised:receipt.revised,lines:receipt.lines}:null;
function projection(s){
 const rel=s.relationships.map(x=>({name:x.name,role:x.role,age:x.age,affinity:x.affinity,alive:x.alive,child:x.isChild,species:x.speciesId,currentPlanet:x.currentPlanetId,track:x.autonomousLife?.track,job:x.autonomousLife?.jobTitle}));
 const r=s.replay;
 return {age:s.age,year:s.currentYear,alive:s.alive,era:s.eraId,faction:s.factionId,species:s.speciesId,planet:s.currentPlanetId,home:s.homeworld,origin:s.originId,name:s.name,forceSensitive:s.forceSensitive,forceLevel:s.forceLevel,forceAlignment:s.forceAlignment,stats:s.stats,credits:s.credits,peakCredits:s.peakCredits,actions:s.actionsRemaining,maxActions:s.maxActionsPerYear,job:s.currentJobId,rank:s.highestRankTier,tenure:s.yearsInCurrentJob,merit:s.promotionMerit,careerHistory:s.careerHistory,education:s.activeEducation&&{programId:s.activeEducation.programId,yearsRemaining:s.activeEducation.yearsRemaining,totalYears:s.activeEducation.totalYears},degrees:s.completedEducationIds,relationships:rel,receipt:normalizeReceipt(s.lastBudget?.receipt),pendingEvent:s.pendingEventId,turning:s.pendingTurningPoint?.kind,transition:s.pendingTransitionId,worldRecords:Object.fromEntries(Object.entries(s.worldStory?.worldRecords??{}).map(([id,v])=>[id,{storyChapter:v.storyChapter,storyCompleted:v.storyCompleted,standing:v.standing,visitCount:v.visitCount}])),residence:s.settlements?.residence?.planet,world:s.world&&{climate:s.world.climate,role:s.world.role,rank:s.world.rank,land:s.world.land,firms:s.world.firms},galaxy:s.galacticState&&{timelineMode:s.galacticState.timelineMode,factionPowerBalance:s.galacticState.factionPowerBalance,planetControlOverrides:s.galacticState.planetControlOverrides},chronicle:normalizeHistory(s.chronicle),archive:normalizeHistory(s.milestoneArchive?.entries),replay:r&&{templateId:r.templateId,seed:r.seed,difficulty:r.difficulty,startedAge:r.startedAge,startedYear:r.startedYear,completedGoalIds:r.completedGoalIds,completedYear:r.completedYear}};
}
function comparison(a,b,label){
 const x=projection(a),y=projection(b);const differences=Object.keys(x).filter(k=>JSON.stringify(x[k])!==JSON.stringify(y[k]));
 if(differences.length){const data={label,keys:differences,examples:Object.fromEntries(differences.slice(0,3).map(k=>[k,[x[k],y[k]]]))};throw Error('Replay semantic divergence: '+JSON.stringify(data).slice(0,14000));}
}
const storage=new Map([['galactic_chronicle_achievements_v1',JSON.stringify({qa_existing:'before'})]]);
globalThis.window={localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)}};
const existing={qa_existing:'before'};
const emptyVault=createEmptyLegacyVault();
function isolated(s,c){
 const x=evaluateLifetimeAchievements(s,existing);assert.deepEqual(x.unlockedMap,existing);assert.deepEqual(x.newlyUnlockedIds,[]);
 const score=computeLifeScorecard(s,c),award=recordCompletedLifeToVault(emptyVault,s,score);assert.equal(award.newlyAwarded,false);assert.equal(award.vault,emptyVault);
 assert.equal(storage.get('galactic_chronicle_achievements_v1'),JSON.stringify(existing));
}
function hire(s,c){
 if(s.currentJobId||s.age<18||s.prison)return s;
 const available=getJobsForEra(c,s.eraId,'independent_civilian',s).filter(j=>j.rankTier===1);
 for(const j of available){if(checkJobEligibility(s,j,c).eligible){const r=applyForJob(s,j.id,c);if(r.success)return r.state;}}return s;
}
function actPolicy(s,c,template){
 if(s.prison||!s.alive)return s;let changed;
 const adopt=s.relationships.find(r=>r.isChild&&r.alive!==false);
 if(template==='caregiver'&&adopt&&s.actionsRemaining>0){changed=bondWithRelationship(s,adopt.id);if(changed.success)s=changed.state;}
 if(template==='scholar'&&s.activeEducation&&s.actionsRemaining>0){const status=getEducationStatus(s,c);if(status?.studyRequired&&!status.studiedThisYear){changed=studyEducationYear(s,c);if(changed.success)s=changed.state;}}
 if(template==='worker'||template==='survivor'||template==='caregiver'||template==='scholar'&&!s.activeEducation)s=hire(s,c);
 if((template==='worker'||template==='survivor')&&s.currentJobId&&s.actionsRemaining>0){
  const op=getAvailableJobOperations(s,c)[0];if(op){changed=executeJobOperation(s,op.id,c);if(changed.success)s=changed.state;}
 }
 if(template==='exile'){
  const v=settlementView(s,c);const q=v?.choices.find(x=>x.ticket.action==='settle'&&!x.lock);if(q)s=actSettlement(s,c,q.ticket);
 }
 if(template==='explorer'&&s.actionsRemaining>0){
  const records=Object.keys(s.worldStory?.worldRecords??{});
  if(records.length<3){const target=['coruscant','naboo','corellia'].find(id=>id!==s.currentPlanetId&&!records.includes(id));if(target){changed=travelToPlanet(s,target,c);if(changed.success)s=changed.state;}}
  else{const view=getActiveWorldStoryChapter(s,c),q=view.chapter?.choices?.[0];if(view.canAdvanceThisYear&&q){changed=advanceWorldStoryChapter(s,q.id,c);if(changed.success)s=changed.state;}}
 }
 return tickReplayProgress(s);
}
let annualPairs=0,receiptPairs=0,launchPairs=0,migrationChecks=0;
try{
 const natural=createCharacter(catalogs.get('old_republic'),{name:'Natural birth QA',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian'},makeSeededRng(109));assert.equal(natural.age,0);assert.equal(natural.replay,undefined);
 for(const invalid of [['unknown',10,'standard'],['worker',-1,'hard'],['worker',2**32,'survival'],['worker',1,'impossible']])assert.equal(buildReplayLaunchOptions(...invalid),null);
 for(let index=0;index<pairCount;index++){const i=pairStart+index*Number(arg('stride',1));
  const t=REPLAY_TEMPLATES[Math.floor(i/15)],seed=(109000+1009*(i%15))>>>0,difficulty=selectedModes[i%4],c=catalogs.get(t.eraId),label=t.id+'/'+seed+'/'+difficulty;
  // Distinct ambient random/time streams must not choose different scenario setup.
  Math.random=makeSeededRng(seed+111);let now=1701090000000+i*100000;Date.now=()=>now++;
  const options=buildReplayLaunchOptions(t.id,seed,difficulty);assert.ok(options,label);
  const preview=replayStartPreview(t.id,seed,difficulty,c);assert.ok(preview.ok,label+' '+preview.error);
  let a=createCharacter(c,options);
  Math.random=makeSeededRng(seed+222);let later=1801090000000+i*100000;Date.now=()=>later++;
  let b=createCharacter(c,{...options,startingAge:30,sandboxRules:{...options.sandboxRules,startingCreditsOverride:100000000,unlimitedActions:true}});
  assert.notEqual(a.id,b.id,label+' unique owners');assert.ok(!owners.has(a.id)&&!owners.has(b.id));owners.add(a.id);owners.add(b.id);
  assert.equal(a.replay.owner,a.id);assert.equal(b.replay.owner,b.id);assert.equal(a.age,t.startingAge);assert.equal(a.currentYear,t.startingYear);assert.equal(a.sandboxRules.difficulty,difficulty);assert.equal(a.sandboxRules.unlimitedActions,undefined);assert.equal(a.credits,preview.preview.credits);assert.equal(a.currentPlanetId,preview.preview.planetId);assert.equal(a.actionsRemaining,preview.preview.actionsRemaining);
  if(t.id==='worker')assert.ok(a.currentJobId&&a.careerHistory.some(h=>h.jobId===a.currentJobId));
  else if(t.id==='caregiver')assert.ok(a.relationships.find(r=>r.isChild));
  else if(t.id==='scholar'){assert.ok(a.activeEducation);assert.ok(!(a.completedEducationIds??[]).includes('edu_sector_diploma'));}
  else if(t.id==='exile')assert.notEqual(a.currentPlanetId,a.birthPlanetId);
  else assert.equal(a.currentJobId,null);
  comparison(a,b,label+' start');launchPairs++;isolated(a,c);
  let years=0;
  for(let k=0;k<8&&a.alive;k++){
   Math.random=makeSeededRng(seed+k*37+111);Date.now=()=>now++;
   a=settlePending(a,catalogs.get(a.eraId),null,label);if(!a.alive)break;a=actPolicy(a,catalogs.get(a.eraId),t.id);a=settlePending(a,catalogs.get(a.eraId),null,label);
   Math.random=makeSeededRng(seed+k*37+222);Date.now=()=>later++;
   b=settlePending(b,catalogs.get(b.eraId),null,label);b=actPolicy(b,catalogs.get(b.eraId),t.id);b=settlePending(b,catalogs.get(b.eraId),null,label);
   comparison(a,b,label+' same actions year '+a.currentYear);
   if(!a.alive)break;
   const ca=catalogs.get(a.eraId),cb=catalogs.get(b.eraId);
   Math.random=makeSeededRng(seed+k*47+111);Date.now=()=>now++;
   const na=tickReplayProgress(ageUpYear(a,ca));
   Math.random=makeSeededRng(seed+k*47+222);Date.now=()=>later++;
   const nb=tickReplayProgress(ageUpYear(b,cb));
   assert.equal(na.currentYear,a.currentYear+1,label+' annual decision lock');assert.equal(nb.currentYear,b.currentYear+1);
   assertReceipt(na.lastBudget.receipt,a,na.currentYear,na.credits,label+' receipt A');assertReceipt(nb.lastBudget.receipt,b,nb.currentYear,nb.credits,label+' receipt B');receiptPairs+=2;
   comparison(na,nb,label+' annual '+na.currentYear);annualPairs++;a=na;b=nb;years++;isolated(a,ca);
   if(k===2){const loaded=migrateCharacterState(JSON.parse(JSON.stringify(a)),false);assert.ok(loaded,label+' replay migration');assert.deepEqual(replayRun(loaded),replayRun(a));assert.equal(loaded.id,a.id);assert.equal(loaded.credits,a.credits);migrationChecks++;}
  }
  const view=replayView(a);assert.ok(view,label);rows.push({template:t.id,seed,difficulty,years,completed:view.completed,goals:view.goals.filter(g=>g.completed).map(g=>g.id),age:a.age,credits:a.credits,alive:a.alive});
  if(journal)fs.appendFileSync(journal,JSON.stringify(rows.at(-1))+'\n');
 }
}finally{Math.random=nativeRandom;Date.now=nativeNow;delete globalThis.window;}
const report={pairStart,pairCount,launchPairs,actualLaunches:owners.size,annualPairs,actualAnnualReceipts:receiptPairs,migrationChecks,templateCoverage:Object.fromEntries(REPLAY_TEMPLATES.map(t=>[t.id,rows.filter(x=>x.template===t.id).length])),completed:rows.filter(x=>x.completed).length,rows};
if(out)fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,rows:undefined}));
