import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CharacterState as Life, RelationshipRecord } from './types';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter, continueAsChild, ageUpYear, applyForJob } from './engine';
import { yearAgenda } from './yearAgenda';
import { chooseAspiration } from './lifeSaga/aspiration';
import { chooseSchoolFocus, chooseGraduation, mentorChildPath } from './lifePath';
import { checkJobEligibility } from './simulation/employment';
import { migrateCharacterState } from './simulation/saveGame';
import { ensureGalacticExpansionState } from './travelLog';
import { forkLife, present, routeId } from './butterfly';
import {
  actualWorkingYears, ambitionStage, personalAmbitionBook, personalAmbitionHistory,
  personalAmbitionOptions, personalAmbitionStories, personalAmbitionSummary,
  readPersonalAmbition, resolvePersonalAmbition, type PersonalAmbitionTicket,
} from './personalAmbition';

const c=buildCatalogForEra('clone_wars');
let serial=0;
function life(age:number):Life {
  const era=c.eras.find(e=>e.id==='clone_wars')!;
  const s=createCharacter(c,{name:'Personal ambition QA '+(++serial),eraId:era.id,speciesId:'human',factionId:era.defaultFactionId,startingAge:age},()=>.42);
  return {...s,id:'ambition-qa-'+serial,age,credits:10000,actionsRemaining:4,relationships:[],currentJobId:null,careerHistory:[],
    retirement:null,pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTurningPoint:null};
}
const later=(s:Life,n=1):Life=>({...s,age:s.age+n,currentYear:s.currentYear+n,actionsRemaining:4,
  pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTurningPoint:null});
const person=(id:string,affinity=60):RelationshipRecord=>({id,name:id,species:'Human',speciesId:'human',role:'Friend',age:18,alive:true,affinity});
const child=(id:string,age=9):RelationshipRecord=>({...person(id),role:'Child',isChild:true,age});
const retired=(s:Life):Life=>({...s,retirement:{retiredYear:s.currentYear,retiredAge:s.age,formerJobTitle:'Retired worker',formerFactionId:s.factionId,formerRankTier:1,totalYearsServed:10,annualPension:100}});
const ticket=(s:Life,action:PersonalAmbitionTicket['action'],goal?:PersonalAmbitionTicket['goal']):PersonalAmbitionTicket=>
  ({owner:s.id,route:routeId(s),year:s.currentYear,active:personalAmbitionBook(s).active?.id,action,goal});
function answer(s:Life,id:string):Life {
  // The same annual agenda entry is used by the player on My Life.
  const row=yearAgenda(s,c).find(x=>x.story?.id==='personal-ambition');
  assert.ok(row?.story,'Missing personal ambition in the actual year agenda');
  const choice=row.story.choices.find(x=>x.id===id);
  assert.ok(choice&&!choice.lock,'Missing eligible choice '+id);
  const next=choice.run();
  assert.notEqual(next,s);
  return next;
}
const untouched=(s:Life,before:Life)=>{
  for(const key of ['credits','actionsRemaining','maxActionsPerYear','promotionMerit','currentJobId','age','currentYear','pinnedTodayGoalId','lifeLine','storySaga','stats','relationships','careerHistory','lifePath','memoirsPublished'] as const)
    assert.deepEqual(s[key],before[key],'Journal should not mutate '+key);
};

test('ambition stages show relevant real choices and cannot bypass adulthood or actual prerequisite gates',()=>{
  const infant=life(7);assert.equal(ambitionStage(infant),undefined);assert.deepEqual(personalAmbitionStories(infant,c),[]);
  const youth=life(8);
  assert.equal(ambitionStage(youth),'youth');
  assert.deepEqual(personalAmbitionOptions(youth,c).map(o=>o.goal),['school','study','connections']);
  for(const goal of ['career','savings','mentor','memoir','explore'] as const)
    assert.equal(resolvePersonalAmbition(youth,c,ticket(youth,'choose',goal)),youth);
  const teen=life(16);assert.equal(ambitionStage(teen),'coming_of_age');
  assert.deepEqual(personalAmbitionOptions(teen,c).map(o=>o.goal),['study','connections','explore']);
  const prepared={...teen,lifePath:{focus:'science' as const,schoolProjectYear:teen.currentYear-1}};
  assert.ok(personalAmbitionOptions(prepared,c).some(o=>o.goal==='education'));
  const adult=life(18);assert.equal(ambitionStage(adult),'adult');
  assert.ok(personalAmbitionOptions(adult,c).some(o=>o.goal==='career'));
  assert.ok(!personalAmbitionOptions(adult,c).some(o=>o.goal==='mentor'||o.goal==='memoir'||o.goal==='education'));
  const late={...life(42),relationships:[child('student')]};assert.equal(ambitionStage(late),'later');
  assert.ok(personalAmbitionOptions(late,c).some(o=>o.goal==='mentor'));
  assert.ok(personalAmbitionOptions(late,c).some(o=>o.goal==='memoir'));
  assert.ok(!personalAmbitionOptions(retired(late),c).some(o=>o.goal==='career'));
  assert.ok(!personalAmbitionOptions({...late,memoirsPublished:true},c).some(o=>o.goal==='memoir'));
});

test('a school ambition advances through the real school action, records completion, and keeps childhood dreams and other goals unchanged',()=>{
  let s:Life={...life(10),pinnedTodayGoalId:'hone_skills',lifeLine:{goal:'ties',reward:undefined}};
  s=chooseAspiration(s,'research');
  assert.equal(s.storySaga?.aspiration,'research');
  const before=s;
  s=answer(s,'choose-school');
  untouched(s,before);
  assert.equal(personalAmbitionSummary(s,c)?.current,0);
  assert.equal(personalAmbitionStories(s,c).length,0,'One response per year');
  s=chooseSchoolFocus(s,'science',c);
  assert.ok(s.lifePath?.schoolProjectYear!==undefined);
  assert.equal(personalAmbitionSummary(s,c)?.ready,true,'Actual school project meets plan');
  assert.equal(resolvePersonalAmbition(s,c,ticket(s,'complete')),s,'No repeat response this year');
  s=later(s);
  const checkpoint=s;
  s=answer(s,'complete');
  untouched(s,checkpoint);
  assert.equal(s.personalAmbition?.active,undefined);
  assert.equal(personalAmbitionHistory(s).length,1);
  assert.equal(personalAmbitionHistory(s)[0].outcome,'completed');
  assert.ok(s.chronicle.some(v=>v.type==='milestone'&&v.title.startsWith('Personal ambition fulfilled')));
  assert.equal(s.storySaga?.aspiration,'research');
  assert.equal(s.lifeLine?.goal,'ties');
  assert.equal(s.pinnedTodayGoalId,'hone_skills');
  // The original dream remains; another goal may now guide the next stage.
  s=later(s,5);
  assert.ok(personalAmbitionOptions(s,c).some(o=>o.goal==='education'));
  s=answer(s,'choose-education');
  s=chooseGraduation(s,'reference');
  assert.equal(personalAmbitionSummary(s,c)?.ready,true);
  assert.equal(s.storySaga?.aspiration,'research');
});

test('revision records the previous plan, and choosing, continuing and declining do not grant a single reward',()=>{
  let s=life(24);
  const before=s;
  s=answer(s,'choose-savings');untouched(s,before);
  s=later({...s,credits:before.credits+1000});
  assert.equal(personalAmbitionSummary(s,c)?.current,1000);
  const revise=ticket(s,'revise','explore'), checkpoint=s;
  s=resolvePersonalAmbition(s,c,revise);untouched(s,checkpoint);
  assert.equal(s.personalAmbition?.active?.goal,'explore');
  assert.equal(s.personalAmbition?.history[0].goal,'savings');
  assert.equal(s.personalAmbition?.history[0].outcome,'revised');
  assert.equal(s.personalAmbition?.history[0].progress,1000);
  assert.equal(resolvePersonalAmbition(s,c,revise),s,'Duplicate/stale action blocked');
  s=later(s);
  const continueBefore=s;
  s=answer(s,'continue');untouched(s,continueBefore);
  assert.equal(s.chronicle,continueBefore.chronicle,'Continuing does not clutter the log');
  s=later(s);
  s=answer(s,'decline');
  assert.equal(s.personalAmbition?.active,undefined);
  assert.equal(s.personalAmbition?.history.at(-1)?.outcome,'released');
  assert.equal(s.personalAmbition?.history.at(-1)?.goal,'explore');
  assert.equal(personalAmbitionStories(later(s),c).length,0);
  assert.equal(personalAmbitionStories(later(s,2),c).length,0);
  assert.equal(personalAmbitionStories(later(s,3),c).length,1);
});

test('an opt-out can return at the next life stage, while stale owners and future tickets cannot resolve',()=>{
  const base=life(15);
  let s=answer(base,'decline');
  assert.equal(s.personalAmbition?.nextOfferYear,s.currentYear+3);
  s=later(s);
  assert.ok(personalAmbitionStories(s,c).length,'New stage can reconsider');
  for(const bad of [
    {...ticket(s,'choose','study'),owner:'other'},
    {...ticket(s,'choose','study'),route:'other-timeline'},
    {...ticket(s,'choose','study'),year:s.currentYear-1},
    {...ticket(s,'choose','study'),year:s.currentYear+1},
    {...ticket(s,'choose','study'),active:'old'},
    {...ticket(s,'choose','study'),goal:'garbled' as never},
  ])assert.equal(resolvePersonalAmbition(s,c,bad),s);
  for(const blocked of [
    {...s,alive:false}, {...s,pendingEventId:'mandatory'}, {...s,pendingPromotionOffer:{} as never},
    {...s,prison:{} as never},{...s,sandboxRules:{challenge:'score' as never} as never},
  ]) {
    assert.deepEqual(personalAmbitionStories(blocked,c),[]);
    assert.equal(resolvePersonalAmbition(blocked,c,ticket(blocked,'choose','study')),blocked);
  }
});

test('savings are actual credits, not projected income or a free grant; completed records survive later spending and reload',()=>{
  let s=answer(life(25),'choose-savings');
  s=later({...s,credits:s.credits+2499,peakCredits:99999});
  assert.equal(personalAmbitionSummary(s,c)?.ready,false);
  assert.equal(resolvePersonalAmbition(s,c,ticket(s,'complete')),s);
  s={...s,credits:s.credits+1};
  assert.equal(personalAmbitionSummary(s,c)?.ready,true);
  const completed=answer(s,'complete');
  untouched(completed,s);
  const spent=later({...completed,credits:0,peakCredits:0});
  const restored=migrateCharacterState(JSON.parse(JSON.stringify(spent)));
  assert.ok(restored);assert.deepEqual(restored.personalAmbition,spent.personalAmbition);
  assert.equal(restored.personalAmbition?.history[0].outcome,'completed');
  assert.equal(restored.personalAmbition?.history[0].progress,2500);
  assert.equal(restored.credits,spent.credits);
});

test('working progress counts elapsed role service, including real annual service, not promotions or transferred tenure twice',()=>{
  let s=answer(life(24),'choose-career');
  s={...s,stats:{...s.stats,intellect:80,charisma:80,combat:70}};
  const job=c.jobs.find(j=>j.rankTier===1&&checkJobEligibility(s,j,c).eligible);
  assert.ok(job,'At least one eligible entry job');
  const hired=applyForJob(s,job.id,c);
  assert.ok(hired.success);s=hired.state;
  assert.equal(personalAmbitionSummary(s,c)?.current,0);
  const advanced=ageUpYear(s,c,()=>.92);
  assert.equal(advanced.age,s.age+1);assert.equal(actualWorkingYears(advanced),1);
  assert.equal(personalAmbitionSummary(advanced,c)?.current,1);
  const current=advanced.currentYear;
  const switched:Life={...advanced,careerHistory:[...advanced.careerHistory.map(r=>({...r,endYear:current})),{
    jobId:'same-appointment-new-era',title:'Continuation',factionId:advanced.factionId,rankTier:1,startYear:current,endYear:null,yearsServed:1,
  }]};
  assert.equal(actualWorkingYears(switched),1,'Preserved tenure is not a newly worked year');
  const elapsed=later(switched);
  const worked={...elapsed,careerHistory:elapsed.careerHistory.map((r,i,a)=>i===a.length-1?{...r,yearsServed:2}:r)};
  assert.equal(actualWorkingYears(worked),2);
  assert.equal(personalAmbitionSummary(worked,c)?.ready,true);
});

test('close bonds, travel destinations and mentorship derive from actual unique living facts',()=>{
  let s:Life={...life(30),relationships:[person('Ada',70),person('Beren',60)]};
  s=answer(s,'choose-connections');
  const withDead={...s,relationships:[...s.relationships,person('Ada',99),{...person('Dead',100),alive:false},{...person('Detained',100),detained:true}]};
  assert.equal(personalAmbitionSummary(withDead,c)?.current,0);
  const improved={...withDead,relationships:withDead.relationships.map(r=>r.id==='Beren'?{...r,affinity:72}:r)};
  assert.equal(personalAmbitionSummary(improved,c)?.ready,true);

  let travel=answer(life(30),'choose-explore');
  const worlds=c.planets.filter(p=>p.id!==travel.currentPlanetId&&p.id!==travel.birthPlanetId).slice(0,2);
  const original=ensureGalacticExpansionState(travel,c);
  travel={...travel,expansionState:{...original,visitedPlanetIds:[...original.visitedPlanetIds,worlds[0].id,worlds[0].id,'invalid']}};
  assert.equal(personalAmbitionSummary(travel,c)?.current,1);
  travel={...travel,expansionState:{...travel.expansionState!,visitedPlanetIds:[...travel.expansionState!.visitedPlanetIds,worlds[1].id]}};
  assert.equal(personalAmbitionSummary(travel,c)?.ready,true);

  const local=life(42),world=c.planets.find(p=>p.id===local.currentPlanetId)!;
  assert.ok(world,'The controlled family is at an actual known world');
  let parent:Life={...local,relationships:[{...child('heir'),currentPlanetId:world.id,currentHomeworld:world.name}]};
  parent=answer(parent,'choose-mentor');
  const mentored=mentorChildPath(parent,c,'heir','science');
  assert.notEqual(mentored,parent,'Existing real mentorship action resolves');
  assert.equal(personalAmbitionSummary(mentored,c)?.ready,true);
  assert.ok(mentored.relationships[0].mentorshipPoints);
});

test('active records validate owner, age/year, target, and legacy saves; an heir has an entirely new ambition journal',()=>{
  let parent:Life={...life(43),relationships:[child('heir')]};
  parent=answer(parent,'choose-mentor');
  const b=parent.personalAmbition!;
  const active=b.active!;
  const read=(raw:unknown)=>readPersonalAmbition(raw,parent.id,parent.currentYear,parent.age);
  assert.equal(read({...b,owner:'someone else'}),undefined);
  assert.equal(read({...b,version:9}),undefined);
  assert.equal(read({...b,active:{...active,startedYear:active.startedYear+1}})?.active,undefined);
  assert.equal(read({...b,active:{...active,target:0}})?.active,undefined);
  assert.equal(read({...b,active:{...active,baseline:Infinity}})?.active,undefined);
  const restored=migrateCharacterState(JSON.parse(JSON.stringify(parent)));
  assert.ok(restored);
  assert.deepEqual(restored.personalAmbition,parent.personalAmbition);
  const legacy=migrateCharacterState(JSON.parse(JSON.stringify({...parent,personalAmbition:undefined})));
  assert.ok(legacy);assert.equal(legacy.personalAmbition,undefined);
  const heir=continueAsChild(parent,'heir',c,()=>.5);
  assert.ok(heir.success);
  assert.notEqual(heir.state.id,parent.id);
  assert.equal(personalAmbitionBook(heir.state).active,undefined);
  assert.equal(personalAmbitionBook(heir.state).history.length,0);
  assert.equal(personalAmbitionBook(heir.state).owner,heir.state.id);
  assert.ok(personalAmbitionStories(heir.state,c).length,'The child can choose their own ambition');
  assert.equal(resolvePersonalAmbition(heir.state,c,ticket(parent,'complete')),heir.state);
});

test('ambition tickets are timeline-scoped while a fork retains its own deep-cloned journal snapshot',()=>{
  let source=answer(life(29),'choose-savings');
  source=later({...source,credits:source.credits+500});
  source=answer(source,'revise-career');
  source=later(source);
  const oldTicket=ticket(source,'revise','explore');
  const fork=forkLife(source,'slot_1',present(source),'Alternate ambition',{history:'adaptive'},'alternate-ambition-qa');
  assert.ok(fork);assert.equal(fork.id,source.id);assert.equal(fork.currentYear,source.currentYear);
  assert.notEqual(routeId(fork),routeId(source));
  assert.deepEqual(fork.personalAmbition,source.personalAmbition);
  assert.notEqual(fork.personalAmbition,source.personalAmbition);
  assert.equal(resolvePersonalAmbition(fork,c,oldTicket),fork,'Source ticket is stale on fork');
  assert.equal(resolvePersonalAmbition(source,c,ticket(fork,'revise','explore')),source,'Fork ticket is stale on source');
  const forkEdited=answer(fork,'revise-explore');
  assert.equal(forkEdited.personalAmbition?.active?.goal,'explore');
  assert.equal(forkEdited.personalAmbition?.history.at(-1)?.goal,'career');
  assert.equal(source.personalAmbition?.active?.goal,'career','Source journal remains unchanged');
  assert.equal(source.personalAmbition?.history.length,1);
  const restored=migrateCharacterState(JSON.parse(JSON.stringify(forkEdited)));
  assert.ok(restored);
  assert.equal(routeId(restored),routeId(forkEdited));
  assert.deepEqual(restored.personalAmbition,forkEdited.personalAmbition);
  assert.equal(resolvePersonalAmbition(restored,c,oldTicket),restored);
});
