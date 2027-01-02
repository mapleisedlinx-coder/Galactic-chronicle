import {test} from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, getAvailableJobOperations, executeJobOperation, getMinigamesForJob, applyMinigameOutcome } from './engine';
import { buildCatalogForEra } from './testCatalog';
import { BASE_CATALOG } from './catalog';
import { getProfessionMastery, resolveProfessionMastery, masteryMeritBonus } from './professionMastery';
import { getMasteryCase } from './professionMasteryCases';
import { getJobMinimumAge } from './ageAndRoleGates';
import { interviewBrief, activeEmployer, careerNetwork,syncCareerNetwork } from './careerNetwork';
import { getJobById, checkJobMinigameEligibility } from './catalogIndex';
import {getRequiredPlanetsForJob} from './jobLocation';
import {canonicalCareerEmployerKey} from './careerStationCore';
import {ALL_ORIGIN_IDS} from './origins';
import type { CharacterState,GameCatalog,JobData } from './types';

const catalog=buildCatalogForEra('clone_wars');
const base=createCharacter(catalog,{name:'Craft QA',startingAge:30,eraId:'clone_wars',factionId:'galactic_republic'},()=>.5);
const role=(id:string)=>({...base,currentJobId:id,age:30,actionsRemaining:10,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTurningPoint:null,pendingProceduralEvent:null,stats:{...base.stats,intellect:100,charisma:100,combat:100,health:100,morale:100},forceSensitive:true,forceLevel:100,retirement:null,prison:null});
/** Controlled already-held appointment solely for the assessment unit tests.
 * The actual job/field/duty settlement is still executed, never synthetic proof. */
function documentedRole(id:string,age=30):CharacterState{
 const job=getJobById(catalog,id)!;
 const raw=role(id);
 const p=getRequiredPlanetsForJob(job,catalog)[0]?.id??raw.currentPlanetId;
 const s:CharacterState={...raw,age,currentPlanetId:p,factionId:job.faction,careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:raw.currentYear,endYear:null,yearsServed:0}]};
 return age>=18?syncCareerNetwork(s,catalog):s;
}
/** Matrix-only controlled existing appointment; every row uses its own
 * canonical legal station, species/origin and dated history. No grade or
 * successful operation is injected; this checks the actual available slates. */
function matrixRole(job:JobData,c:GameCatalog,eraId:string,age:number):CharacterState{
 const era=c.eras.find(e=>e.id===eraId)!;
 const planet=getRequiredPlanetsForJob(job,c)[0]??c.planets.find(p=>p.id==='coruscant')??c.planets[0];
 assert.ok(planet,job.id);
 const raw=role(job.id);
 const sp=era.speciesPool.find(x=>job.requirements.species?.includes(x.id))??era.speciesPool.find(x=>x.id==='human')??era.speciesPool[0];
 const speciesId=job.requirements.species?.length?(job.requirements.species.includes(sp.id)?sp.id:job.requirements.species[0]):sp.id;
 const s:CharacterState={...raw,eraId:era.id,currentYear:era.startYear,age,currentPlanetId:planet.id,birthPlanetId:planet.id,homeworld:planet.name,speciesId,speciesName:sp.name,originId:ALL_ORIGIN_IDS.find(id=>id===job.requirements.originId)??raw.originId,factionId:job.faction,
 careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:era.startYear,endYear:null,yearsServed:0}],careerNetwork:undefined};
 if(age<18)return s;
 return {...s,careerNetwork:{owner:s.id,records:[],serviceReceipts:{},assignedYear:s.currentYear,active:{...canonicalCareerEmployerKey(job,planet.id),name:'Documented catalog fixture'}}};
}
const fill=(state:CharacterState,count=1)=>{
 let s=state;
 const job=getJobById(catalog,s.currentJobId)!;
 const ops=getAvailableJobOperations(s,catalog);
 for(const op of ops.slice(0,count)){const result=executeJobOperation(s,op.id,catalog,()=>0);assert.ok(result.passed);s=result.state;}
 const mg=getMinigamesForJob(job,catalog)[0];
 const result=applyMinigameOutcome(s,{mode:'job',id:mg.id,title:mg.title,won:true,score:96},catalog,()=>0);assert.ok(result.success);
 return result.state;
};
test('live assignments earn evidence once, win a real specialist review, and change actual merit reward',()=>{
 const initial=documentedRole('cw_ind_bacta_surgeon'), first=getProfessionMastery(initial,catalog)!;
 assert.equal(first.proofCount,0);assert.match(first.title,/Clinical care/);
 let s=fill(initial,2);
 assert.equal(getProfessionMastery(s,catalog)!.proofCount,3);
 const routine=getAvailableJobOperations(s,catalog)[0];
 s=executeJobOperation(s,routine.id,catalog,()=>0).state;
 assert.equal(getProfessionMastery(s,catalog)!.proofCount,3);
 let q=getProfessionMastery(s,catalog)!;assert.equal(q.missing.length,0,q.missing.join(';'));
 const r=resolveProfessionMastery(s,catalog,q.jobId,q.year,'demonstration');assert.ok(r.success&&r.passed);
 assert.equal(r.state.actionsRemaining,s.actionsRemaining-1);assert.equal(masteryMeritBonus(r.state,getJobById(catalog,q.jobId)!),20);
 assert.equal(getProfessionMastery(r.state,catalog)!.grade,'distinguished');
 assert.equal(getAvailableJobOperations(r.state,catalog)[0].meritReward,Math.round(routine.meritReward*1.2));
 const restored=JSON.parse(JSON.stringify(r.state));assert.equal(getProfessionMastery(restored,catalog)!.grade,'distinguished');
 assert.equal(resolveProfessionMastery(restored,catalog,q.jobId,q.year,'review').state,restored);
 assert.equal(getProfessionMastery({...restored,id:'next-generation'},catalog)!.proofCount,0);
 assert.equal(getProfessionMastery({...restored,currentJobId:'cw_rep_senate_aide'},catalog)!.bonus,0);
});
test('both review options disclose threshold and real recoverable failure; youth, active decisions, no AP and stale reviews blocked',()=>{
 let s=fill(documentedRole('cw_ind_bacta_surgeon'),2);
 const q=getProfessionMastery(s,catalog)!;
 for(const state of [{...s,age:17},{...s,actionsRemaining:0},{...s,pendingEventId:'alert'},{...s,currentJobId:'cw_rep_senate_aide'},{...s,currentYear:s.currentYear+1}]){
   assert.equal(resolveProfessionMastery(state,catalog,q.jobId,q.year,'review').state,state);
 }
 const weak={...s,stats:{...s.stats,intellect:0,charisma:0,combat:0},forceLevel:0};
 const failure=resolveProfessionMastery(weak,catalog,q.jobId,q.year,'demonstration');
 assert.ok(failure.success&&!failure.passed);
 assert.equal(failure.state.actionsRemaining,weak.actionsRemaining-1);
 assert.equal(failure.state.stats.morale,weak.stats.morale-6);
 assert.equal(resolveProfessionMastery(failure.state,catalog,q.jobId,q.year,'review').state,failure.state);
 assert.ok(getProfessionMastery({...failure.state,currentYear:q.year+1},catalog)!.missing.every(x=>!x.includes('next year')));
});
test('all era registries have matching specialty and rank-band qualification plans; advanced reviews require substantial proof',()=>{
 let youthCount=0;const titles=new Set<string>();const specialties=new Set<NonNullable<ReturnType<typeof getProfessionMastery>>['specialty']>();let count=0;
 for(const era of BASE_CATALOG.eras){
  const c=buildCatalogForEra(era.id);
  for(const job of c.jobs){
   const s=matrixRole(job,c,era.id,Math.max(30,job.requirements.minAge??job.requirements.min_age??18));
   const q=getProfessionMastery(s,c);
   if(!q)continue;
   count++;titles.add(q.title);specialties.add(q.specialty);
   assert.ok(q.appointmentConfirmed,job.id+' no documented actual assessment station');
   assert.equal(q.jobId,job.id);assert.equal(q.cases.length,2);
   assert.ok(q.required>=2&&q.required<=6);
   assert.ok(q.cases[1].threshold>q.cases[0].threshold);
   assert.ok(q.cases.every(c=>c.task.length>10));
   const ops=getAvailableJobOperations(s,c), games=getMinigamesForJob(job,c).filter(m=>checkJobMinigameEligibility(s,m,c).eligible);
   assert.ok(new Set(ops.map(op=>op.riskTier)).size+new Set(games.map(m=>m.type)).size>=q.required,job.id);
   assert.ok(ops.length>0&&games.length>0,job.id);
   if(job.rankTier>=6)assert.ok(q.missing.some(s=>s.includes('Exemplary')));
   if(getJobMinimumAge(job)<18){
     const trainee=matrixRole(job,c,era.id,getJobMinimumAge(job));const y=getProfessionMastery(trainee,c)!;youthCount++;
     assert.ok(y?.appointmentConfirmed,job.id+' no documented supervised training');
     assert.ok(y?.youth&&y.key.startsWith('youth:'),job.id);
     assert.ok(y.cases.every(option=>option.failRep===0&&option.label.includes('instructor')),job.id);
     const youthGames=getMinigamesForJob(job,c).filter(game=>checkJobMinigameEligibility(trainee,game,c).eligible);
     assert.ok(getAvailableJobOperations(trainee,c).length>0&&youthGames.length>0,job.id);
     assert.equal(getProfessionMastery({...trainee,age:trainee.age-1},c),null,job.id);
   }
  }
 }
 assert.equal(count,12652);assert.equal(youthCount,866);assert.ok(titles.size>=90,titles.size.toString());assert.equal(specialties.size,30);
 const authored=new Set<string>();
 for(const specialty of specialties)for(let band=0;band<5;band++){
   const c=getMasteryCase(specialty,band);assert.ok(c.situation.length>35&&c.review.length>10&&c.demonstration.length>10);
   assert.notEqual(c.review,c.demonstration);assert.ok(!authored.has(c.situation),specialty+':'+band);authored.add(c.situation);
 }
 assert.equal(authored.size,150);
 console.log(`Professional qualification matrix: ${count} eligible adult roles, ${specialties.size} specialties, ${authored.size} unique review situations, ${youthCount} supervised youth roles; all portfolios attainable with real assignment slates.`);
});

test('underage trainees earn a separate instructor-supervised certificate, never a commercial or adult qualification',()=>{
 const young=catalog.jobs.find(j=>getJobMinimumAge(j)===4)!;
 const start=documentedRole(young.id,4);
 const q0=getProfessionMastery(start,catalog)!;assert.ok(q0.youth);assert.match(q0.title,/training certificate/);
 assert.ok(q0.cases.every(c=>/instructor/i.test(c.label)&&c.failRep===0));
 const s=fill(start);
 const q=getProfessionMastery(s,catalog)!;assert.equal(q.missing.length,0,q.missing.join(';'));
 const r=resolveProfessionMastery(s,catalog,q.jobId,q.year,'review');assert.ok(r.passed);
 assert.equal(getProfessionMastery(r.state,catalog)!.grade,'certified');
 assert.equal(getProfessionMastery({...r.state,age:18},catalog)!.proofCount,0);
 assert.equal(getProfessionMastery({...start,age:3},catalog),null);
});

test('certification remains useful for the actual employer and can be upgraded only with later evidence',()=>{
 const s=fill(documentedRole('cw_ind_bacta_surgeon'),2),q=getProfessionMastery(s,catalog)!;
 const cert=resolveProfessionMastery(s,catalog,q.jobId,q.year,'review');assert.ok(cert.passed);
 const job=getJobById(catalog,q.jobId)!;
 assert.match(interviewBrief(cert.state,catalog,job,'practical').detail,/\+5 interview readiness/);
 const early={...cert.state,currentYear:q.year+1,actionsRemaining:10};
 assert.equal(resolveProfessionMastery(early,catalog,q.jobId,q.year+1,'demonstration').state,early);
 let later={...early,currentYear:q.year+2};
 assert.match(getProfessionMastery(later,catalog)!.missing.join(' '),/new exemplary duty/);
 const mg=getMinigamesForJob(job,catalog)[0];
 later=applyMinigameOutcome(later,{mode:'job',id:mg.id,title:mg.title,won:true,score:96},catalog,()=>0).state;
 const r=resolveProfessionMastery(later,catalog,q.jobId,q.year+2,'demonstration');assert.ok(r.passed,r.message);
 assert.equal(getProfessionMastery(r.state,catalog)!.grade,'distinguished');
 const employer=activeEmployer(s,catalog)!;
 const mentor={...s.relationships[0],id:'mentor-qa',role:'Boss',name:'Actual Mentor',age:40,affinity:80,alive:true,currentPlanetId:employer.planetId,workplaceEmployer:employer.id};
 const assisted=getProfessionMastery({...s,careerNetwork:{...careerNetwork(s),active:employer},relationships:[mentor]},catalog)!;
 assert.equal(assisted.cases[0].assistedBy,'Actual Mentor');
 assert.equal(assisted.cases[1].assistedBy,undefined);
});

test('malformed or cross-life mastery data is sanitized and writes are bounded to legitimate keys',()=>{
 const s=documentedRole('cw_ind_bacta_surgeon'),q=getProfessionMastery(s,catalog)!;
 const corrupt={...s,professionMastery:{owner:s.id,records:{[q.key]:{fieldProofs:'oops',dutyProofs: [1,{},'x'.repeat(200)],grade:'distinguished',awardedYear:s.currentYear+99,attemptedYear:Infinity,exemplary:'yes'},fake:{grade:'distinguished'}}}} as unknown as CharacterState;
 const read=getProfessionMastery(corrupt,catalog)!;assert.equal(read.proofCount,0);assert.equal(read.grade,undefined);
 assert.ok(!read.missing.includes('Review panel returns next year'));
 const op=getAvailableJobOperations(corrupt,catalog)[0],result=executeJobOperation(corrupt,op.id,catalog,()=>0);
 assert.ok(result.passed);assert.equal(getProfessionMastery(result.state,catalog)!.proofCount,1);
 assert.deepEqual(Object.keys(result.state.professionMastery!.records),[q.key]);
});

test('a malformed imported distinction without a valid portfolio never boosts work or authority',()=>{
 const s=documentedRole('cw_ind_bacta_surgeon');
 const q=getProfessionMastery(s,catalog)!;
 const forged={...s,professionMastery:{owner:s.id,records:{[q.key]:{fieldProofs:[],dutyProofs:['invented_game'],grade:'distinguished',awardedYear:s.currentYear-1,exemplary:false}}}} as unknown as CharacterState;
 const result=getProfessionMastery(forged,catalog)!;
 assert.equal(result.grade,undefined);
 assert.equal(result.bonus,0);
 assert.equal(result.proofCount,0);
});

test('duty settlement rejects invalid scores, wrong-life/year/job tokens and pending content without spending',()=>{
 const s=documentedRole('cw_ind_bacta_surgeon'),job=getJobById(catalog,s.currentJobId)!;
 const op=getAvailableJobOperations(s,catalog)[0],mg=getMinigamesForJob(job,catalog)[0];
 const launch={owner:s.id,year:s.currentYear,jobId:job.id};
 const payload={mode:'job' as const,id:mg.id,title:mg.title,won:true,score:95,launch};
 for(const score of [NaN,Infinity,-1])assert.equal(applyMinigameOutcome(s,{...payload,score},catalog).state,s);
 for(const t of [{...launch,owner:'other'},{...launch,year:s.currentYear-1},{...launch,jobId:'other'}])
   assert.equal(applyMinigameOutcome(s,{...payload,launch:t},catalog).state,s);
 const pending={...s,pendingTurningPoint:{id:'critical'}} as unknown as CharacterState;
 assert.equal(getAvailableJobOperations(pending,catalog).length,0);
 assert.equal(executeJobOperation(pending,op.id,catalog).state,pending);
 assert.equal(applyMinigameOutcome(pending,payload,catalog).state,pending);
 const won=applyMinigameOutcome(s,{...payload,score:120},catalog);
 assert.ok(won.success,won.message);
 assert.equal(won.state.minigameStats?.bestScoreByType[mg.type],100);
 assert.equal(getProfessionMastery(won.state,catalog)!.proofCount,1);
});
