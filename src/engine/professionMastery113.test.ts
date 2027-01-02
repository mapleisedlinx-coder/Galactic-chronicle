import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,applyForJob,getAvailableJobOperations,executeJobOperation,getMinigamesForJob,applyMinigameOutcome,travelToPlanet,resolveCurrentWorldArrivalChoice,migrateCharacterState} from './engine';
import {getProfessionMastery,resolveProfessionMastery,credentialReadiness,masteryMeritBonus} from './professionMastery';
import {getMasteryCase,masterySpecialties} from './professionMasteryCases';
import {getMeritSpecialty} from './simulation/jobMeritProfiles';
import {getJobArchetype} from './catalogIndex';
import {getRequiredPlanetsForJob} from './jobLocation';
import {actualCareerStation} from './careerNetwork';
import {forkLife,present} from './butterfly';
import {SAVE_SLOT_IDS} from './saveSlots';
import {chooseSchoolFocus,chooseGraduation} from './lifePath';
import {schoolRecommendationMentor,hasSchoolRecommendation,scholarshipDiscount} from './schoolBenefits';
import {identityFor} from './people/personality';
import type {CharacterState as Life} from './types';
const c=buildCatalogForEra('old_republic');
function hire(specialty:'medicine'|'engineering'){
 const job=c.jobs.find(j=>j.rankTier===1&&j.faction==='independent_civilian'&&getMeritSpecialty(j,getJobArchetype(j))===specialty&&!j.requirements.species?.length&&!j.requirements.originId&&!j.requirements.force.requiredSensitive)!;assert.ok(job,specialty);
 const planet=getRequiredPlanetsForJob(job,c)[0]??c.planets.find(p=>p.id==='coruscant')!;
 const created=createCharacter(c,{name:'Actual '+specialty,eraId:'old_republic',speciesId:'human',factionId:job.faction,homeworld:planet.name,startingAge:28,startingYear:-3675,sandboxRules:{instability:0}},makeSeededRng(113202));
 const s:Life={...created,credits:100000,peakCredits:100000,actionsRemaining:8,stats:{...created.stats,health:100,intellect:95,combat:95,charisma:95,morale:95}};
 const r=applyForJob(s,job.id,c);assert.ok(r.success,r.message);assert.ok(actualCareerStation(r.state,c));return {state:r.state,job};
}
function work(s:Life,job:ReturnType<typeof hire>['job']){
 const field=getAvailableJobOperations(s,c)[0];assert.ok(field);const f=executeJobOperation(s,field.id,c,()=>0);assert.ok(f.passed,f.message);
 const mg=getMinigamesForJob(job,c)[0];assert.ok(mg);const d=applyMinigameOutcome(f.state,{mode:'job',id:mg.id,title:mg.title,won:true,score:96},c,()=>0);assert.ok(d.success,d.message);return d.state;
}
function go(s:Life,id:string){
 const r=travelToPlanet(s,id,c,()=>.99);assert.ok(r.success,r.message);
 if(!r.state.worldStory?.pendingArrival)return r.state;
 const v=resolveCurrentWorldArrivalChoice(r.state,'arrival_continue',c,()=>.99);assert.ok(v.success,v.message);return v.state;
}
test('actual appointments create source-stamped distinct specialty portfolios; raw unverified job and forged v2 grades award nothing',()=>{
 const a=hire('medicine'),b=hire('engineering');
 const raw={...a.state,careerHistory:[],careerNetwork:undefined};
 const op=getAvailableJobOperations(raw,c)[0];const attempted=op?executeJobOperation(raw,op.id,c,()=>0).state:raw;
 assert.equal(getProfessionMastery(attempted,c)?.proofCount,0);
 const duty=getMinigamesForJob(a.job,c)[0];const fake=applyMinigameOutcome(attempted,{mode:'job',id:duty.id,title:duty.title,won:true,score:96},c,()=>0).state;
 assert.equal(getProfessionMastery(fake,c)?.proofCount,0);assert.equal(getProfessionMastery(fake,c)?.appointmentConfirmed,false);
 const medical=work(a.state,a.job),technical=work(b.state,b.job),m=getProfessionMastery(medical,c)!,t=getProfessionMastery(technical,c)!;
 assert.equal(m.proofCount,2);assert.equal(t.proofCount,2);assert.notEqual(m.specialty,t.specialty);assert.notEqual(m.cases[0].evidence,t.cases[0].evidence);
 assert.equal(medical.professionMastery?.version,2);
 const record=medical.professionMastery!.records[m.key];assert.ok(record.evidence?.every(p=>p.owner===medical.id&&p.jobId===a.job.id&&p.year===medical.currentYear&&p.usage>0));
 const forged={...medical,professionMastery:{owner:medical.id,version:2 as const,records:{[m.key]:{...record,evidence:[],fieldProofs:['routine' as const,'high_stakes' as const],dutyProofs:['invented'],grade:'distinguished' as const,awardedYear:medical.currentYear}}}};
 assert.equal(getProfessionMastery(forged,c)?.proofCount,0);assert.equal(credentialReadiness(forged,a.job),0);assert.equal(masteryMeritBonus(forged,a.job),0);
 assert.equal(new Set(masterySpecialties.flatMap(s=>Array.from({length:5},(_,i)=>getMasteryCase(s,i).situation))).size,150);
});
test('actual prior portfolio survives a lawful visit and fork while practical assessment and stale tokens do not',()=>{
 const {state,job}=hire('medicine'),s=work(state,job),q=getProfessionMastery(s,c)!;
 assert.equal(q.missing.length,0,q.missing.join(';'));
 const station=actualCareerStation(s,c)!.employer.planetId,dest=station==='naboo'?'coruscant':'naboo';
 const away=go(s,dest),remote=getProfessionMastery(away,c)!;
 assert.equal(remote.missing.length,0,remote.missing.join(';'));assert.ok(remote.cases.find(x=>x.id==='demonstration')?.lock);
 assert.equal(resolveProfessionMastery(away,c,q.jobId,q.year,'review',q.assessmentToken).state,away);
 const fork=forkLife(away,SAVE_SLOT_IDS[0],present(away),'Professional fork',{history:'adaptive'},'career-mastery-fork')!;assert.ok(fork);
 const panel=getProfessionMastery(fork,c)!;assert.equal(panel.proofCount,2);
 assert.equal(resolveProfessionMastery(fork,c,remote.jobId,remote.year,'review',remote.assessmentToken).state,fork);
 const result=resolveProfessionMastery(fork,c,panel.jobId,panel.year,'review',panel.assessmentToken);assert.ok(result.success&&result.passed,result.message);
 assert.equal(result.state.actionsRemaining,fork.actionsRemaining-1);assert.equal(credentialReadiness(result.state,job),5);
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(result.state)),false)!;assert.equal(getProfessionMastery(restored,c)?.grade,'certified');
 assert.equal(restored.professionMastery?.records[panel.key].award?.route,'career-mastery-fork');
 assert.ok(restored.professionMastery?.records[panel.key].evidence?.every(p=>p.route==='career-mastery-fork'&&p.earnedRoute===s.id));
 assert.equal(result.state.currentJobId,job.id);assert.equal(result.state.highestRankTier,s.highestRankTier);
});
test('old documented review plus actual matching career history survives; ambiguous historical categories do not mint readiness',()=>{
 const {state,job}=hire('medicine'),s=work(state,job),q=getProfessionMastery(s,c)!;
 const reviewed=resolveProfessionMastery(s,c,q.jobId,q.year,'review',q.assessmentToken);assert.ok(reviewed.passed,reviewed.message);
 const current=reviewed.state.professionMastery!.records[q.key];
 // Recreate the old v1 save shape from a genuine completed review.
 const old={...reviewed.state,professionMastery:{owner:s.id,records:{[q.key]:{fieldProofs:current.fieldProofs,dutyProofs:current.dutyProofs,exemplary:current.exemplary,grade:'certified' as const,awardedYear:s.currentYear,attemptedYear:s.currentYear}}}};
 assert.equal(credentialReadiness(old,job),5);
 const unknown={...old,chronicle:old.chronicle.filter(e=>!e.id.startsWith('profession_review')),milestoneArchive:undefined};
 assert.equal(credentialReadiness(unknown,job),0);assert.ok((getProfessionMastery(unknown,c)?.legacyUnverified??0)>0);
});
test('actual school source is unique and an available mentor is required only for issuing new written aid',()=>{
 const s=createCharacter(c,{name:'School witness',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:7,startingYear:-3675},makeSeededRng(113203));
 const project=chooseSchoolFocus(s,'science',c);assert.notEqual(project,s);
 const mentor=schoolRecommendationMentor(project)!;assert.ok(mentor);
 // Controlled elapsed school years; project, source identity and actual
 // graduation action remain genuine engine results.
 const teen={...project,age:17,currentYear:project.currentYear+10};
 const remote={...teen,relationships:teen.relationships.map(r=>r.id===mentor.id?{...r,currentPlanetId:'naboo'}:r)};
 assert.equal(chooseGraduation(remote,'scholarship'),remote);
 const estranged={...teen,relationships:teen.relationships.map(r=>r.id===mentor.id?{...r,sharedLife:{owner:teen.id,moments:[],mail:{},estranged:true}}:r)};
 assert.equal(chooseGraduation(estranged,'scholarship'),estranged);
 const foreignHistory={...teen,relationships:teen.relationships.map(r=>r.id===mentor.id?{...r,sharedLife:{owner:'different-life',moments:[],mail:{},estranged:true}}:r)};
 assert.notEqual(chooseGraduation(foreignHistory,'scholarship'),foreignHistory);
 const duplicate={...teen,relationships:[...teen.relationships,{...mentor,id:'alias',personality:identityFor(mentor)}]};
 assert.equal(chooseGraduation(duplicate,'scholarship'),duplicate);
 const written=chooseGraduation(teen,'scholarship');assert.notEqual(written,teen);assert.ok(hasSchoolRecommendation(written));
 const memorial={...written,relationships:written.relationships.map(r=>r.id===mentor.id?{...r,alive:false,currentPlanetId:'naboo'}:r)};
 assert.ok(hasSchoolRecommendation(memorial));assert.equal(scholarshipDiscount(memorial,1000),300);
});
