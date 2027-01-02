import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { ageUpYear, applyForJob, checkJobEligibility, createCharacter, continueAsChild, getAnnualEconomyBreakdown, getJobsForEra } from './engine';
import { chooseSchoolFocus, chooseGraduation, useSchoolReference, professionFor, professions, decideProfession, lifePathStories, setHouseholdPlan, familyBudgetQuote, mentorChildPath, tickLifePath } from './lifePath';
import { study } from './fieldNotes';
import { tuitionQuote } from './sharedLife';
import { enrollEducation } from './simulation/education';
import { annualPropertyQuote, buyOrLeaseProperty, tickAnnualRealEstate } from './realEstateHousehold';
import { getEffectiveAnnualHousingCost } from './dailyLife';
import {meetWorkplaceTeam} from './workplace/team';
import { isJobAgeEligible } from './ageAndRoleGates';
import { yearAgenda } from './yearAgenda';
import type { CharacterState as Life, RelationshipRecord } from './types';

const c=buildCatalogForEra('clone_wars');
function life(age:number):Life{
  const era=c.eras.find(e=>e.id==='clone_wars')!;
  const s=createCharacter(c,{name:'Life journey test',eraId:era.id,speciesId:era.speciesPool[0].id,factionId:era.defaultFactionId,startingAge:age},()=>.42);
  return {...s,credits:100000,actionsRemaining:4,relationships:[],pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null};
}
const child=(id:string,age:number):RelationshipRecord=>({id,name:'Child '+id,role:'Child',isChild:true,age,alive:true,species:'Human',speciesId:'human',affinity:60});
const next=(s:Life):Life=>({...s,age:s.age+1,currentYear:s.currentYear+1});

test('school choices are age-gated, stable, visible and grant only one real eligible tuition discount',()=>{
  const infant=life(5);assert.equal(chooseSchoolFocus(infant,'science'),infant);
  let s=life(9);assert.ok(yearAgenda(s,c).some(x=>x.story?.id==='school-focus'));
  s=chooseSchoolFocus(s,'science');assert.equal(s.relationships.length,2);
  assert.equal(chooseSchoolFocus(s,'craft'),s);
  assert.equal(chooseGraduation(s,'scholarship'),s);
  s={...s,age:13};s=study(s,c,'garage');assert.ok(s.apprenticeship&&s.relationships.find(r=>r.role==='Childhood rival'));
  s={...s,age:17};s=chooseGraduation(s,'scholarship');assert.equal(chooseGraduation(s,'reference'),s);
  const program=c.life.educationPrograms!.find(p=>p.minAge<=17&&!p.requiresForceSensitive&&p.cost>0)!;
  assert.ok(program);
  assert.equal(tuitionQuote(s,program.cost).cost,Math.max(0,program.cost-300));
  const en=enrollEducation(s,program.id,c);assert.ok(en.success);assert.equal(en.state.credits,s.credits-Math.max(0,program.cost-300));
  assert.ok(en.state.lifePath?.benefitUsed); assert.equal(tuitionQuote(en.state,program.cost).cost,program.cost);
});
test('school reference is constrained to matching entry-level careers and cannot be replayed',()=>{
  let s=chooseSchoolFocus(life(10),'science');s=chooseGraduation({...s,age:17},'reference');
  const jobs=getJobsForEra(c,s.eraId).filter(j=>j.rankTier===1&&isJobAgeEligible(17,j));
  const yes=jobs.find(j=>['technical','medical','research'].includes(professionFor(j)))!;
  const no=jobs.find(j=>!['technical','medical','research'].includes(professionFor(j)))!;
  assert.ok(yes&&no);assert.equal(useSchoolReference(s,no),s);
  const hired=useSchoolReference({...s,promotionMerit:20},yes);
  assert.equal(hired.promotionMerit,28);assert.equal(useSchoolReference(hired,yes),hired);
});
test('eleven defined professional scenarios classify the entire job catalog across all eras',()=>{
  const seen=new Set<string>();let count=0;
  for(const e of BASE_CATALOG.eras){const catalog=buildCatalogForEra(e.id);for(const j of getJobsForEra(catalog,e.id)){const k=professionFor(j);assert.ok(professions[k]);seen.add(k);count++;}}
  assert.ok(count>5000);assert.equal(seen.size,Object.keys(professions).length);
});
test('professional choices are tied to the actual job, age and annual cooldown; later outcomes do not reward a new unrelated job',()=>{
  const base={...life(25),stats:{health:90,morale:90,intellect:90,combat:90,charisma:90},factionRep:{...life(25).factionRep,independent_civilian:100}};
  const job=getJobsForEra(c,'clone_wars').find(j=>j.rankTier===1&&j.faction==='independent_civilian'&&professionFor(j)==='technical'&&checkJobEligibility(base,j,c).eligible)!;assert.ok(job);
  const other=getJobsForEra(c,'clone_wars').find(j=>j.id!==job.id)!;
  const raw={...base,currentJobId:job.id,promotionMerit:10};assert.equal(decideProfession(raw,c,job.id,'quality'),raw);
  const result=applyForJob(base,job.id,c);assert.ok(result.success,result.message);
  const initial={...result.state,promotionMerit:10,pendingCareerMilestoneId:null};
  assert.equal(decideProfession(initial,c,other.id,'quality'),initial);
  assert.equal(decideProfession(initial,c,job.id,'team'),initial,'No invented coworker or merit without a real partner');
  const solo=decideProfession(initial,c,job.id,'quality');assert.equal(solo.promotionMerit,14);assert.equal(solo.actionsRemaining,initial.actionsRemaining-1);
  assert.deepEqual(solo.relationships,initial.relationships);
  const infant={...initial,age:10};assert.equal(decideProfession(infant,c,job.id,'team'),infant);
  const blocked={...initial,pendingEventId:'blocked'};assert.equal(decideProfession(blocked,c,job.id,'team'),blocked);
  const met=meetWorkplaceTeam(initial,c);assert.ok(met.success,met.message);
  const team=met.state,offer=lifePathStories(team,c).find(v=>v.id==='profession-case')!.choices.find(v=>v.id==='team')!;
  let s=offer.run(team);assert.equal(s.promotionMerit,13);assert.equal(s.actionsRemaining,team.actionsRemaining-1);
  assert.equal(s.relationships.length,team.relationships.length);
  assert.equal(decideProfession(s,c,job.id,'quality'),s);
  const actor=s.lifePath?.cases?.at(-1)?.contact;assert.ok(actor);
  const away={...team,relationships:team.relationships.map(r=>r.id===actor?{...r,currentPlanetId:'not-here'}:r)};
  assert.equal(offer.run(away),away);
  const retained=tickLifePath(s,next(s));assert.equal(retained.promotionMerit,13,'No passive unearned follow-up merit');
  const moved=tickLifePath(s,{...next(s),currentJobId:other.id});assert.equal(moved.promotionMerit,13);
  assert.equal(tickLifePath(s,moved),moved);
});
test('household budget only includes living dependent children; forecast and settlement share the exact cost',()=>{
  const base={...life(31),relationships:[child('one',8),child('two',15),child('adult',21),{...child('dead',7),alive:false}]};
  const minor={...base,age:17};assert.equal(setHouseholdPlan(minor,'enrichment'),minor);
  const s=setHouseholdPlan(base,'enrichment');assert.equal(familyBudgetQuote(s).amount,600);
  assert.equal(setHouseholdPlan(s,'flexible'),s);
  const forecast=getAnnualEconomyBreakdown(s,c,true),plain=getAnnualEconomyBreakdown(base,c,true);
  assert.equal(forecast.net,plain.net-600);
  const a=ageUpYear(s,c,()=>.82), b=ageUpYear(base,c,()=>.82);
  assert.equal(a.lastBudget?.recurring,(b.lastBudget?.recurring??0)-600);
  const end=tickLifePath(s,next(s));assert.equal(end.relationships[0].affinity,64);assert.equal(end.relationships[2].affinity,60);
  assert.equal(tickLifePath(s,end),end);
});
test('local residence replaces duplicate tier rent; quoted property cash settles exactly once',()=>{
  const base=life(34);const bought=buyOrLeaseProperty(base,'sector_sky_apartment','owned');
  assert.ok(bought.success);const s=bought.state,q=annualPropertyQuote(s)!;
  assert.ok(q.localHome);assert.ok(q.net<0);
  const without={...s,realEstate:undefined};
  const expected=getAnnualEconomyBreakdown(without,c,true).net+getEffectiveAnnualHousingCost(without).effectiveCost+q.net;
  assert.equal(getAnnualEconomyBreakdown(s,c,true).receipt.lines.some(l=>l.sourceId==='housing-rent'),false);
  assert.equal(getAnnualEconomyBreakdown(s,c,true).net,expected);
  assert.equal(tickAnnualRealEstate(s,()=>.82,q).credits,s.credits);
  assert.equal(tickAnnualRealEstate(s,()=>.82).credits,s.credits+q.net);
});
test('age-gated child mentorship carries named focus and inherited aptitude into the heir, not the parent budget',()=>{
  const local=life(35),world=c.planets.find(p=>p.id===local.currentPlanetId)!;
  assert.ok(world,'The controlled family is at an actual known world');
  const base={...local,relationships:[child('baby',3),child('heir',10)].map(r=>({...r,currentPlanetId:world.id,currentHomeworld:world.name}))};
  assert.equal(mentorChildPath(base,c,'baby','science'),base);
  const s=mentorChildPath(base,c,'heir','science');
  assert.notEqual(s,base);assert.equal(s.relationships[1].lifePathFocus,'science');
  assert.equal(mentorChildPath(s,c,'heir','craft'),s);
  const heir=continueAsChild(setHouseholdPlan(s,'flexible'),'heir',c,()=>.5);
  assert.ok(heir.success);assert.equal(heir.state.lifePath?.focus,'science');assert.equal(heir.state.lifePath?.inherited?.parent,s.name);assert.equal(heir.state.lifePath?.budget,undefined);
  assert.ok(!lifePathStories({...s,age:15},c).some(x=>x.id.startsWith('household')));
});
