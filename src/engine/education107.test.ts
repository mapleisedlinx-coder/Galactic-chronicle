import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra, makeSeededRng } from './testCatalog';
import { ageUpYear, createCharacter, migrateCharacterState } from './engine';
import { educationYearProgress, enrollEducation, getEducationSalaryMultiplier, getEducationStatus,
  quoteEducationEnrollment, setEducationPaused, studyEducationYear } from './simulation/education';
import { apprenticeshipStatus, redeemReference, schoolOptions, study } from './fieldNotes';
import { chooseGraduation, chooseSchoolFocus, lifePathStories } from './lifePath';
import { tuitionQuote } from './sharedLife';
import { isJobAgeEligible } from './ageAndRoleGates';
import type { CharacterState as Life, RelationshipRecord } from './types';

const c=buildCatalogForEra('old_republic');
const diploma=c.life.educationPrograms!.find(x=>x.id==='edu_sector_diploma')!;
const force=c.life.educationPrograms!.find(x=>x.requiresForceSensitive)!;
function life(age=14,difficulty:'casual'|'standard'|'hard'|'survival'='standard'):Life {
  const s=createCharacter(c,{name:'Actual student',eraId:'old_republic',speciesId:'human',startingAge:age,
    homeworld:'Coruscant',factionId:'independent_civilian',forceSensitive:false,
    sandboxRules:{difficulty,frequency:0}},makeSeededRng(197));
  return {...s,credits:10000,actionsRemaining:4,alive:true};
}
// Annual economics and normal settlement actually run; no synthetic degree counter
// updates. Clear only unrelated waiting decisions in this controlled fixture.
function year(s:Life):Life {
  return ageUpYear({...s,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,
    pendingTurningPoint:null,pendingPromotionOffer:null,electionState:undefined},c,()=>.99);
}
function reload(s:Life):Life {
  const resumed=migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
  assert.ok(resumed);return resumed;
}

test('canonical education quote exact tuition and one AP, no enrollment when busy, insolvent, too young or ineligible',()=>{
 const s=life();
 const q=quoteEducationEnrollment(s,diploma.id,c);assert.equal(q.eligible,true);assert.equal(q.cost,400);assert.equal(q.apCost,1);
 const enrolled=enrollEducation(s,diploma.id,c);assert.ok(enrolled.success,enrolled.message);
 assert.equal(enrolled.state.credits,s.credits-q.cost);assert.equal(enrolled.state.actionsRemaining,s.actionsRemaining-q.apCost);
 assert.equal(enrolled.state.activeEducation?.receipt?.tuitionPaid,q.cost);
 assert.equal(enrolled.state.activeEducation?.receipt?.owner,s.id);
 assert.equal(enrolled.state.activeEducation?.receipt?.planetId,s.currentPlanetId);
 assert.deepEqual(reload(enrolled.state).activeEducation,enrolled.state.activeEducation);
 assert.equal(s.activeEducation,null);
 for(const blocked of [life(13),{...s,credits:-10},{...s,actionsRemaining:0},{...s,pendingEventId:'pending'},
   {...s,pendingTurningPoint:{id:'pending'} as never},{...s,pendingPromotionOffer:{id:'pending'} as never},
   {...s,currentPlanetId:'nonexistent-world'},{...s,alive:false}]) {
   assert.equal(quoteEducationEnrollment(blocked,diploma.id,c).eligible,false);
   assert.equal(enrollEducation(blocked,diploma.id,c).state,blocked);
 }
 assert.equal(quoteEducationEnrollment(life(17),force.id,c).eligible,false);
 assert.equal(enrollEducation(enrolled.state,diploma.id,c).state,enrolled.state);
});

test('paid years persist through pause/reload/resume, no second tuition, eventual real graduation',()=>{
 let s=enrollEducation(life(),diploma.id,c).state;
 s=year(s);assert.equal(s.activeEducation?.yearsRemaining,1);
 const before=s.credits,paused=setEducationPaused(s,true,c);assert.ok(paused.success,paused.message);
 assert.equal(paused.state.credits,before);
 s=reload(paused.state);assert.equal(getEducationStatus(s,c)?.paused,true);
 assert.equal(setEducationPaused(s,true,c).state,s);
 const beforeYear=s.age;s=year(s);assert.equal(s.age,beforeYear+1);assert.equal(s.activeEducation?.yearsRemaining,1);
 const available=s.credits,resumed=setEducationPaused(s,false,c);assert.ok(resumed.success,resumed.message);
 assert.equal(resumed.state.credits,available);
 assert.equal(resumed.state.activeEducation?.receipt?.tuitionPaid,diploma.cost);
 s=year(reload(resumed.state));assert.equal(s.activeEducation,null);
 assert.deepEqual(s.completedEducationIds,[diploma.id]);assert.equal(getEducationSalaryMultiplier(s,c),1.08);
 assert.equal(s.chronicle.filter(e=>e.title===`Graduated: ${diploma.name}`).length,1);
 assert.equal(enrollEducation(s,diploma.id,c).state,s);
});

test('Hard and Survival study years are earned once by AP; missing work and forged evidence cannot progress',()=>{
 for(const mode of ['hard','survival'] as const){
   let s=enrollEducation(life(16,mode),diploma.id,c).state;
   assert.equal(getEducationStatus(s,c)?.studiedThisYear,true);
   s=year(s);assert.equal(s.activeEducation?.yearsRemaining,1);
   const stale={...s,activeEducation:{...s.activeEducation!,studiedYear:s.currentYear}};
   assert.equal(getEducationStatus(stale,c)?.studiedThisYear,false);
   assert.equal(educationYearProgress(stale,c,false).active?.yearsRemaining,1);
   s=year(s);assert.equal(s.activeEducation?.yearsRemaining,1);
   assert.equal(getEducationStatus(s,c)?.studyRequired,true);
   const poor={...s,actionsRemaining:0};assert.equal(studyEducationYear(poor,c).state,poor);
   const paid=studyEducationYear(s,c);assert.ok(paid.success,paid.message);
   assert.equal(paid.state.actionsRemaining,s.actionsRemaining-1);assert.equal(paid.state.credits,s.credits);
   s=reload(paid.state);assert.equal(getEducationStatus(s,c)?.studiedThisYear,true);
   assert.equal(studyEducationYear(s,c).state,s);
   s=year(s);assert.ok(s.completedEducationIds?.includes(diploma.id));
 }
});

test('duplicate and forged degrees cannot multiply salary or graduate; legitimate legacy progress is retained, unknown price not invented',()=>{
 const base=life(18);
 const duplicated={...base,completedEducationIds:[diploma.id,diploma.id,'forged',diploma.id]};
 assert.equal(getEducationSalaryMultiplier(duplicated,c),1.08);
 assert.deepEqual(reload(duplicated).completedEducationIds,[diploma.id]);
 const invalid={...base,activeEducation:{programId:diploma.id,programName:'Counterfeit',yearsRemaining:-5,totalYears:0}};
 assert.equal(reload(invalid).activeEducation,null);
 assert.equal(educationYearProgress(invalid,c,false).graduated,undefined);
 assert.equal(year(invalid).completedEducationIds?.includes(diploma.id),false);
 const old={...base,activeEducation:{programId:diploma.id,programName:diploma.name,yearsRemaining:1,totalYears:diploma.years}};
 const resumed=reload(old);assert.equal(resumed.activeEducation?.yearsRemaining,1);
 assert.equal(getEducationStatus(resumed,c)?.tuitionPaid,undefined);
 assert.ok(year(resumed).completedEducationIds?.includes(diploma.id));
 const paid=enrollEducation(base,diploma.id,c).state;
 const forged={...paid,activeEducation:{...paid.activeEducation!,receipt:{...paid.activeEducation!.receipt!,tuitionPaid:0}}};
 assert.equal(reload(forged).activeEducation,null);
});

test('impossible new-format education receipt cannot graduate after import; the original enrollment world is revalidated on hydration',()=>{
 const base=life(18), paid=enrollEducation(base,diploma.id,c).state;
 const active=paid.activeEducation!, receipt=active.receipt!;
 const counterfeit={...base,activeEducation:{...active,yearsRemaining:1,receipt:{...receipt,
   enrolledAge:14,enrolledYear:base.currentYear,tuitionPaid:0,sponsorDiscount:400,
   sponsorId:'never-existed',scholarship:0,planetId:'not-a-world'}}};
 const imported=reload(counterfeit);
 assert.equal(imported.activeEducation,null);
 const advanced=year(imported);
 assert.equal(advanced.completedEducationIds?.includes(diploma.id),false);
 assert.equal(getEducationSalaryMultiplier(advanced,c),1);
 // Even internally consistent chronology cannot claim study before the first year.
 const premature={...paid,activeEducation:{...active,yearsRemaining:1}};
 assert.equal(reload(premature).activeEducation,null);
 // Base migration cannot resolve actual planets, but hydrated study and settlement can.
 const invalidWorld={...paid,activeEducation:{...active,receipt:{...receipt,planetId:'not-a-world'}}};
 const loaded=reload(invalidWorld);
 assert.equal(getEducationStatus(loaded,c),null);
 assert.equal(year(loaded).activeEducation,null);
 assert.equal(year(loaded).completedEducationIds?.includes(diploma.id),false);
 // A lawful paid enrollment follows the player between real worlds, and pause does not consume years.
 let valid=year(paid);assert.equal(valid.activeEducation?.yearsRemaining,1);
 valid=setEducationPaused(valid,true,c).state;valid=year(reload(valid));
 const another=c.planets.find(p=>p.id!==base.currentPlanetId)!;
 valid=reload({...valid,currentPlanetId:another.id});
 assert.equal(valid.activeEducation?.receipt?.planetId,receipt.planetId);
 assert.equal(valid.activeEducation?.yearsRemaining,1);
 const resumed=setEducationPaused(valid,false,c);assert.ok(resumed.success,resumed.message);
 assert.ok(year(resumed.state).completedEducationIds?.includes(diploma.id));
});

test('real sponsor eligibility: dead/detained/estranged or foreign/duplicate actors cannot pay tuition',()=>{
 const s=life(19);
 const mentor:RelationshipRecord={id:'actual-mentor',name:'Same name',role:'School friend',species:'Human',age:19,
   alive:true,affinity:70,sharedLife:{owner:s.id,moments:[],mail:{reference:{age:15,due:19,answered:19}},trusted:true,tuition:true}};
 const sponsored={...s,relationships:[mentor],credits:-120};
 assert.equal(tuitionQuote(sponsored,diploma.cost).cost,0);
 const covered=enrollEducation(sponsored,diploma.id,c);assert.ok(covered.success,covered.message);
 assert.equal(covered.state.credits,-120);assert.equal(covered.state.activeEducation?.receipt?.sponsorId,mentor.id);
 assert.equal(covered.state.relationships[0].sharedLife?.tuition,false);
 // A lawful past bursary remains paid even if its historical sponsor dies.
 const deceasedFormerSponsor=reload({...covered.state,relationships:covered.state.relationships.map(r=>({...r,alive:false}))});
 assert.equal(deceasedFormerSponsor.activeEducation?.receipt?.tuitionPaid,0);
 assert.equal(deceasedFormerSponsor.activeEducation?.receipt?.sponsorId,mentor.id);
 assert.ok(year(year(deceasedFormerSponsor)).completedEducationIds?.includes(diploma.id));
 for(const contact of [{...mentor,alive:false},{...mentor,detained:true},
   {...mentor,sharedLife:{...mentor.sharedLife!,estranged:true}},
   {...mentor,sharedLife:{...mentor.sharedLife!,owner:'foreign'}}]){
   const blocked={...s,relationships:[contact],credits:0};
   assert.equal(tuitionQuote(blocked,diploma.cost).cost,diploma.cost);
   assert.equal(enrollEducation(blocked,diploma.id,c).state,blocked);
 }
 assert.equal(tuitionQuote({...s,relationships:[mentor,mentor]},diploma.cost).cost,diploma.cost);
});

test('apprenticeship is owner, mentor and world-bound, blocks pending and isolated world, no ghost rival or reference',()=>{
 const s=life(13);
 const pending={...s,pendingTurningPoint:{id:'pending'} as never};
 assert.deepEqual(schoolOptions(pending,c),[]);assert.equal(study(pending,c,'garage'),pending);
 const remote={...s,currentPlanetId:'dagobah'};
 assert.deepEqual(schoolOptions(remote,c),[]);
 const x=study(s,c,'garage');assert.notEqual(x,s);assert.equal(x.actionsRemaining,s.actionsRemaining-1);
 const a=x.apprenticeship!;assert.equal(a.owner,s.id);assert.equal(a.sourcePlanet,s.currentPlanetId);
 const teen=reload({...x,age:16});const status=apprenticeshipStatus(teen,c);
 assert.equal(status.referenceReady,true);assert.equal(status.mentor?.id,a.mentorId);assert.equal(status.rival?.id,a.rivalId);
 assert.equal(status.mentor?.currentPlanetId,s.currentPlanetId);
 const job=c.jobs.find(j=>j.rankTier===1&&/swoop|mechanic|engineer|droid|repair|tech/i.test(j.title)&&isJobAgeEligible(16,j));
 assert.ok(job,'actual matching lawful entry-level job');
 const hired={...teen,currentJobId:job.id,promotionMerit:20};
 assert.equal(redeemReference({...hired,currentJobId:null},job).promotionMerit,20);
 const unavailable={...hired,relationships:hired.relationships.map(r=>r.id===a.mentorId?{...r,alive:false}:r)};
 assert.equal(redeemReference(unavailable,job),unavailable);
 const noRival={...hired,relationships:hired.relationships.filter(r=>r.id!==a.rivalId)};
 const earned=redeemReference(noRival,job);assert.equal(earned.promotionMerit,30);
 assert.equal(earned.relationships.length,noRival.relationships.length);assert.equal(earned.apprenticeship?.used,true);
 assert.equal(redeemReference(earned,job),earned);
 assert.equal(apprenticeshipStatus({...teen,apprenticeship:{school:a.school,year:a.year}},c).referenceReady,false);
});

test('isolated youth use an honest guided school alternative with no imaginary teacher/classmate or university credit',()=>{
 const s={...life(9),currentPlanetId:'dagobah',relationships:[]};
 const story=lifePathStories(s,c).find(x=>x.id==='school-focus');assert.ok(story);assert.equal(story.title,'Your first guided project');
 const out=chooseSchoolFocus(s,'science',c);assert.equal(out.lifePath?.schoolSource?.mode,'guided');
 assert.equal(out.relationships.length,0);
 const teen={...out,age:16};assert.equal(chooseGraduation(teen,'scholarship'),teen);
});
