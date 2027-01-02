import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import {getRequiredPlanetsForJob} from './jobLocation';
import {actualCareerStation} from './careerNetwork';
import { createCharacter, getJobsForEra, getAnnualEconomyBreakdown, applyForJob, continueAsChild, ageUpYear } from './engine';
import { chooseSchoolFocus, mentorChildPath, lifePathStories, professionFor } from './lifePath';
import { sagaStories, book, careerJourneys, chooseSagaBequest, readStorySaga } from './lifeSaga';
import { chooseAspiration, youthDreams } from './lifeSaga/aspiration';
import { careerCredentialMultiplier } from './lifeSaga/career';
import { respondSagaThread } from './lifeSaga/threads';
import { answerInheritedStory, useInheritedCareerReference } from './lifeSaga/inherit';
import { preserveServicePerson, servicePersonId, syncServicePeople } from './lifeSaga/service';
import { isJobAgeEligible } from './ageAndRoleGates';
import { getBusinessTierFromJobId } from './businessEmpire';
import { yearAgenda } from './yearAgenda';
import type { CharacterState as Life, GameCatalog, JobData, MilitarySquadmateRecord, RelationshipRecord } from './types';
import type { Profession } from './lifeSaga/catalog';

const c=buildCatalogForEra('clone_wars');
function life(age:number,catalog=c,eraId='clone_wars',homeworld?:string):Life{
  const era=catalog.eras.find(e=>e.id===eraId)!;
  const s=createCharacter(catalog,{name:'Story test',eraId:era.id,speciesId:era.speciesPool[0].id,factionId:era.defaultFactionId,startingAge:age,homeworld},()=>.42);
  return {...s,credits:100000,actionsRemaining:4,relationships:[],pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null};
}
const person=(id:string,age:number,role='Friend'):RelationshipRecord=>({id,name:'Friend '+id,role,age,alive:true,species:'Human',speciesId:'human',affinity:65,currentPlanetId:'coruscant'});
const child=(id:string,age:number):RelationshipRecord=>({...person(id,age,'Child'),isChild:true});
const later=(s:Life,n:number):Life=>({...s,age:s.age+n,currentYear:s.currentYear+n,actionsRemaining:4,pendingEventId:null,pendingPromotionOffer:null,pendingTransitionId:null,pendingCareerMilestoneId:null,relationships:s.relationships.map(r=>({...r,age:r.age===undefined?undefined:r.age+n}))});
function act(s:Life,catalog:GameCatalog,id:string,choice:string):Life {
  const stage=sagaStories(s,catalog).find(t=>t.id===id);
  assert.ok(stage,'Missing scene '+id);
  const answer=stage.choices.find(o=>o.id===choice);
  assert.ok(answer&&!answer.lock,'Missing choice '+choice+' for '+id);
  const next=answer.run();
  assert.notEqual(next,s,'Choice failed '+id);
  return next;
}
function professionJobs(){
  const out=new Map<Profession,{c:GameCatalog;job:JobData;era:string}>();
  for(const e of BASE_CATALOG.eras){
    const catalog=buildCatalogForEra(e.id);
    for(const job of getJobsForEra(catalog,e.id)){
      const kind=professionFor(job) as Profession;
      if(!out.has(kind)&&job.rankTier===1&&isJobAgeEligible(25,job))out.set(kind,{c:catalog,job,era:e.id});
    }
  }
  return out;
}
test('every profession gets distinct training, review, failure recovery, senior and retirement stages',()=>{
  const jobs=professionJobs();assert.equal(jobs.size,Object.keys(careerJourneys).length);
  for(const [p,{c:catalog,job,era}] of jobs){
    let s:Life={...life(25,catalog,era),currentJobId:job.id,promotionMerit:0,stats:{health:90,morale:80,intellect:0,charisma:0,combat:0}};
    const d=careerJourneys[p], initial=s;
    s=act(s,catalog,'saga-career-training-'+p,'accept');
    assert.ok(s.relationships.some(r=>r.name===d.mentor));
    assert.equal(s.actionsRemaining,initial.actionsRemaining-1);
    assert.ok(!sagaStories(s,catalog).some(t=>t.id==='saga-career-training-'+p));
    s=later(s,2);s={...s,stats:{...s.stats,intellect:0,charisma:0}};
    s=act(s,catalog,'saga-career-review-'+p,'bold');
    const failed=book(s).careers[p]!;assert.ok(failed.scar);assert.equal(failed.credential,false);
    assert.equal(careerCredentialMultiplier(s,catalog),1);
    s=later(s,2);s=act(s,catalog,'saga-career-recovery-'+p,'repair');
    const repaired=book(s).careers[p]!;assert.equal(repaired.scar,failed.scar);assert.equal(repaired.credential,true);
    assert.equal(careerCredentialMultiplier(s,catalog),1.03);
    s=later(s,3);s=act(s,catalog,'saga-career-senior-'+p,'archive');
    s={...s,currentJobId:null,retirement:{retiredYear:s.currentYear,retiredAge:s.age,formerJobTitle:job.title,formerFactionId:job.faction,formerRankTier:job.rankTier,totalYearsServed:12,annualPension:200}};
    s=act(s,catalog,'saga-career-retirement-'+p,'accept');
    assert.deepEqual(book(s).careers[p]?.chapters.map(x=>x.stage),['training','review','recovery','senior','retirement']);
    assert.equal(s.retirement?.annualPension,200);
  }
});
test('a normal credential increases only matching salary in forecast; actual annual rates agree',()=>{
  const era='old_republic',catalog=buildCatalogForEra(era);
  const job=getJobsForEra(catalog,era).find(j=>professionFor(j)==='technical'&&j.rankTier===1&&j.faction==='independent_civilian'&&!j.requirements.originId&&!j.requirements.species?.length&&!j.requirements.force.requiredSensitive)!;
  assert.ok(job);
  const station=getRequiredPlanetsForJob(job,catalog)[0]??catalog.planets.find(p=>p.id==='coruscant')!;
  const created=createCharacter(catalog,{name:'Credential witness',eraId:era,speciesId:'human',factionId:job.faction,homeworld:station.name,startingAge:28,startingYear:-3675},()=>.42);
  // Actual lawful appointment and genuine saga training/review, not a
  // contradictory raw currentJobId or injected credential/annual salary.
  const hired=applyForJob({...created,credits:100000,actionsRemaining:4,stats:{health:90,morale:90,intellect:95,charisma:90,combat:50},factionRep:{...created.factionRep,[job.faction]:95}},job.id,catalog);
  assert.ok(hired.success,hired.message);assert.ok(actualCareerStation(hired.state,catalog));
  let s:Life={...hired.state,promotionMerit:5};
  s=act(s,catalog,'saga-career-training-technical','archive');s=later(s,2);s=act(s,catalog,'saga-career-review-technical','careful');
  const plain={...s,storySaga:undefined}, paid=getAnnualEconomyBreakdown(s,catalog,true),base=getAnnualEconomyBreakdown(plain,catalog,true);
  assert.ok(base.salary>0,'Actual documented appointment pays ordinary salary');assert.ok(paid.salary>base.salary);assert.ok(Math.abs(paid.salary-base.salary*1.03)<=2);
  const other=getJobsForEra(catalog,era).find(j=>professionFor(j)!=='technical'&&j.rankTier===1&&isJobAgeEligible(30,j))!;
  assert.equal(careerCredentialMultiplier({...s,currentJobId:other.id},catalog),1);
  const turn=ageUpYear(s,catalog,()=>.82);assert.equal(turn.lastBudget?.expected,paid.net);
});
test('childhood aspirations are safe, optional, one-time and shape actual readiness',()=>{
  const infant=life(5);assert.equal(chooseAspiration(infant,'medical'),infant);
  const young={...life(9),forceSensitive:false};
  const story=sagaStories(young,c).find(x=>x.id==='saga-aspiration')!;
  assert.equal(story.choices.length,Object.keys(youthDreams).length-1);
  assert.ok(!story.choices.some(x=>x.id==='underworld'||x.id==='force'));
  const s=chooseAspiration(young,'medical');assert.equal(book(s).aspiration,'medical');
  assert.equal(s.currentJobId,young.currentJobId);assert.equal(chooseAspiration(s,'technical'),s);
  assert.equal(chooseAspiration({...young,age:18},'medical').storySaga,undefined);
});
test('school friend returns in adulthood, after another seven years, and never resurrects after death',()=>{
  let s=chooseSchoolFocus(life(9),'science');
  const friend=s.relationships.find(r=>r.role==='School friend')!;
  assert.ok(yearAgenda(s,c).some(m=>m.story?.id==='saga-thread-school'));
  s=act(s,c,'saga-thread-school','reach');const t=book(s).threads[0];
  assert.equal(t.contact?.id,friend.id);assert.equal(respondSagaThread(s,c,'school',t.originYear,0,'reach'),s);
  s=later(s,8);assert.ok(!sagaStories(s,c).some(x=>x.id==='saga-thread-school'));
  s=later(s,1);s=act(s,c,'saga-thread-school','stand');
  assert.equal(book(s).threads[0].chapters.length,2);
  s=later(s,7);s={...s,relationships:s.relationships.map(r=>r.id===friend.id?{...r,alive:false}:r)};
  const death=s.relationships.find(r=>r.id===friend.id)!;
  s=act(s,c,'saga-thread-school','reach');
  assert.equal(s.relationships.find(r=>r.id===friend.id)!.alive,false);assert.equal(s.relationships.find(r=>r.id===friend.id)!.affinity,death.affinity);
  assert.ok(book(s).threads[0].closed);assert.ok(!sagaStories(s,c).some(x=>x.id==='saga-thread-school'));
});
test('service identity survives replacement and death without confusing a new officer with a veteran',()=>{
  let s=life(35);
  const member:MilitarySquadmateRecord={id:'sol',name:'Veteran Sol',species:'Human',role:'Officer',specialtyTrait:'Service',trust:75,tours:4,readyYear:s.currentYear,lastPost:'Coruscant',status:'ready'};
  s=preserveServicePerson(s,member);
  const oldId=servicePersonId(s,member);
  const kia={...member,status:'kia' as const,kiaYear:s.currentYear};s=preserveServicePerson(s,kia);
  const replacement={...member,replacementNumber:1,name:'New officer',tours:1,trust:35};s=preserveServicePerson(s,replacement);
  assert.notEqual(servicePersonId(s,replacement),oldId);
  assert.equal(s.relationships.find(r=>r.id===oldId)?.alive,false);
  assert.equal(s.relationships.find(r=>r.id===servicePersonId(s,replacement))?.alive,true);
  s=act(s,c,'saga-thread-service','reach');
  assert.ok(book(s).threads.some(x=>x.source==='service'));
  const refreshed=syncServicePeople(s);assert.equal(refreshed.relationships.length,s.relationships.length);
});
test('business rivalry has bounded actual effect and old company cannot receive a later valuation boost',()=>{
  let s=life(30);
  const job=getJobsForEra(c,s.eraId).find(j=>getBusinessTierFromJobId(j.id)===1&&j.faction===s.factionId)
    ??getJobsForEra(c,s.eraId).find(j=>getBusinessTierFromJobId(j.id)===1)!;
  const applied=applyForJob({...s,factionId:job.faction,stats:{...s.stats,intellect:95,charisma:95,combat:95}},job.id,c);
  assert.ok(applied.success);s=applied.state;const old=s.businessEmpire!.valuationMultiplier;
  s=act(s,c,'saga-thread-business','reach');assert.ok(s.businessEmpire!.valuationMultiplier>old);
  const next=later(s,4);
  const company={...next.businessEmpire!,ticker:'OTHER'};s=act({...next,businessEmpire:company},c,'saga-thread-business','reach');
  assert.equal(s.businessEmpire!.valuationMultiplier,company.valuationMultiplier);
});
test('family disagreements affect exact family ties, and memory passes on without inheriting romantic roles',()=>{
  const parent={...life(35),relationships:[{...person('spouse',33,'Spouse'),married:true,affinity:52},child('heir',10)]};
  let s=act(parent,c,'saga-thread-family','reach');
  assert.equal(s.relationships.find(r=>r.id==='spouse')?.affinity,60);
  s=chooseSagaBequest(s,'saga-thread-family');const heir=continueAsChild(s,'heir',c,()=>.5);assert.ok(heir.success);
  const t=book(heir.state).inheritance[0];assert.equal(t.parent,s.name);
  assert.ok(heir.state.relationships.some(r=>r.id===t.contact?.id&&r.role==='Parent'));
  const answered=answerInheritedStory(heir.state,t.id,'reach');assert.equal(book(answered).inheritance[0].resolved,'reach');
  assert.equal(answerInheritedStory(answered,t.id,'reach'),answered);
});
test('a mentored heir can form their own classmates, keep inherited aptitude and later callback',()=>{
  // Controlled local child fixture: actual known shared world, not an
  // unrelated remotely located dependent that could bypass mentorship access.
  let parent:Life={...life(35,c,'clone_wars','Coruscant'),relationships:[{...child('heir',9),birthPlanetId:'coruscant',birthHomeworld:'Coruscant',currentPlanetId:'coruscant',currentHomeworld:'Coruscant'}]};
  assert.equal(parent.currentPlanetId,'coruscant');const before=parent;
  parent=mentorChildPath(parent,c,'heir','science');
  assert.notEqual(parent,before);assert.equal(parent.actionsRemaining,before.actionsRemaining-1);
  assert.ok((parent.relationships[0].mentorStatBonuses?.intellect??0)>0);
  const heir=continueAsChild(parent,'heir',c,()=>.5);assert.ok(heir.success);
  let s=heir.state;assert.equal(s.lifePath?.inherited?.focus,'science');
  assert.ok(lifePathStories(s,c).some(t=>t.id==='school-focus'));
  s=chooseSchoolFocus(s,'service',c);assert.equal(s.lifePath?.focus,'service');assert.equal(s.lifePath?.inherited?.focus,'science');
  assert.ok(s.relationships.some(r=>r.role==='School friend'));assert.equal(chooseSchoolFocus(s,'craft',c),s);
  s=act(s,c,'saga-thread-school','reach');assert.equal(book(s).threads[0].contact?.name,'Tavi Ren');
});
test('inherited career reference pays only on matching legitimate entry-level roles, once',()=>{
  const jobs=professionJobs(),{job}=jobs.get('technical')!,other=jobs.get('civic')!.job;
  const s=life(20);
  const parent={...s,storySaga:{owner:s.id,careers:{},threads:[],inheritance:[{id:'lesson',parent:'Parent',generation:1,source:'career' as const,profession:'technical' as const,title:'Guild story',fact:'A true record',outcome:'A learned lesson',inheritedYear:s.currentYear}]}};
  const accepted=answerInheritedStory(parent,'lesson','reach');assert.equal(book(accepted).legacyReference,'technical');
  assert.equal(useInheritedCareerReference(accepted,other),accepted);
  const hired=useInheritedCareerReference(accepted,job);assert.equal(hired.promotionMerit,(accepted.promotionMerit??0)+5);
  assert.equal(useInheritedCareerReference(hired,job),hired);
});
test('open mandatory decisions and children do not bypass profession, family, politics or business age gates',()=>{
  const job=professionJobs().get('technical')!.job;
  const minor:Life={...life(10),currentJobId:job.id};
  assert.ok(!sagaStories(minor,c).some(x=>x.id.startsWith('saga-career')||x.id.endsWith('business')||x.id.endsWith('politics')||x.id.endsWith('service')));
  const blocked={...life(25),pendingEventId:'mandatory'};assert.deepEqual(sagaStories(blocked,c),[]);
});

test('political history uses the actual election opponent and cannot boost an unrelated office',()=>{
  const base=life(35), faction=base.factionId;
  let s:Life={...base,electionState:{activeCampaign:null,pendingResolution:null,history:[{id:'election-1',year:base.currentYear,tierId:'tier_1' as never,tierNumber:1,officeTitle:'District Council',factionId:faction,regimeMode:'democratic_election',won:true,playerSharePct:56,rivalSharePct:44,rivalName:'Ari Vale',inductedJobTitle:null}],heldOffice:{tierId:'tier_1' as never,tierNumber:1,tierRoman:'I',officeTitle:'District Council',factionId:faction,eraId:base.eraId,regimeMode:'democratic_election',planetId:base.currentPlanetId,planetName:'Coruscant',electedYear:base.currentYear,termYears:4,termYearsLeft:4,annualStipend:100,approvalRating:50,inductedAsJob:false,linkedJobId:null,termsServed:1}}};
  s=act(s,c,'saga-thread-politics','reach');
  assert.equal(s.electionState?.heldOffice?.approvalRating,54);
  assert.equal(book(s).threads[0].contact?.name,'Ari Vale');
  s=later(s,4);s={...s,electionState:{...s.electionState!,heldOffice:{...s.electionState!.heldOffice!,officeTitle:'Sector Council',approvalRating:65}}};
  s=act(s,c,'saga-thread-politics','reach');
  assert.equal(s.electionState?.heldOffice?.approvalRating,65);
});
test('school friendship links into later business story when actual friend remains in circle',()=>{
  let s=chooseSchoolFocus(life(12),'craft');
  s=act(s,c,'saga-thread-school','reach');s=later(s,13);
  const job=getJobsForEra(c,s.eraId).find(j=>getBusinessTierFromJobId(j.id)===1&&j.faction===s.factionId)??getJobsForEra(c,s.eraId).find(j=>getBusinessTierFromJobId(j.id)===1)!;
  const applied=applyForJob({...s,factionId:job.faction,stats:{...s.stats,intellect:95,charisma:95,combat:95}},job.id,c);
  assert.ok(applied.success);
  const story=sagaStories(applied.state,c).find(t=>t.id==='saga-thread-business');
  assert.match(story?.text??'',/Jessa Korr, your old classmate/);
});

test('succession preserves actual deceased co-parent and sibling location even when not selected as a story bequest',()=>{
  const parent:Life={...life(42),relationships:[{...person('dead-parent',40,'Spouse'),married:true,alive:false,deceasedYear:2,causeOfDeath:'Passed away',currentPlanetId:'taris'},child('heir',11),{...child('sibling',14),currentPlanetId:'naboo',occupation:'Student'}]};
  const heir=continueAsChild(parent,'heir',c,()=>.5);
  assert.ok(heir.success);
  const co=heir.state.relationships.find(r=>r.id==='coparent_dead-parent')!;
  assert.equal(co.alive,false);assert.equal(co.age,40);assert.equal(co.currentPlanetId,'taris');
  const sib=heir.state.relationships.find(r=>r.id==='sibling_sibling')!;
  assert.equal(sib.currentPlanetId,'naboo');assert.equal(sib.age,14);assert.equal(sib.occupation,'Student');
});
test('current-life story record retains owner, exact contact and chapter phase',()=>{
  let s=chooseSchoolFocus(life(9),'science');s=act(s,c,'saga-thread-school','reach');
  const expected=book(s),restored=readStorySaga(JSON.parse(JSON.stringify(expected)),s.id,s.currentYear);
  assert.equal(restored?.owner,s.id);assert.equal(restored?.threads[0].contact?.id,expected.threads[0].contact?.id);
  assert.equal(restored?.threads[0].chapters.length,1);
  assert.equal(readStorySaga(expected,'other life',s.currentYear),undefined);
});
