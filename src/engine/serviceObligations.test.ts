import {doCareerOperation,withFixtureTenure} from '../testing/careerProofFixture';
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra, makeSeededRng, jobsForEra } from './testCatalog';
import { createCharacter, applyForJob, checkJobEligibility, resignFromJob, promoteCharacter, resolveEventChoice, checkEventChoiceAvailable, getEventChoiceOutcomePreview, resolveEraTransition } from './engine';
import { quoteServiceExit, syncServicePosting } from './serviceObligations';
import { isGarCloneJob } from './serviceJobCatalog';
import { getJobArchetype } from './catalogIndex';

const c=buildCatalogForEra('clone_wars'), rng=makeSeededRng(22);
function clone(age:number){return createCharacter(c,{name:'CT-1734',eraId:'clone_wars',speciesId:'clone',factionId:'galactic_republic',startingAge:age,forceSensitive:false},rng);}
test('clone character starts enlisted and all GAR clone roles reject ordinary humans',()=>{
 const s=clone(18);assert.equal(s.currentJobId,'cw_rep_clone_trooper');assert.equal(s.careerHistory.at(-1)?.jobId,s.currentJobId);
 const human=createCharacter(c,{name:'Human',eraId:'clone_wars',speciesId:'human',startingAge:30,factionId:'galactic_republic'},rng);
 for(const j of c.jobs.filter(isGarCloneJob)){assert.deepEqual(j.requirements.species,['clone']);assert.ok(checkJobEligibility(human,j,c).reasons.some(r=>r.includes('Restricted to Clone')),j.id);}
});
test('childhood training is pending and the posting starts only when age eligible',()=>{
 const s=clone(0);assert.equal(s.currentJobId,null);assert.equal(s.serviceObligation?.status,'pending');
 assert.equal(syncServicePosting({...s,age:9},c).currentJobId,null);
 const assigned=syncServicePosting({...s,age:10},c);assert.equal(assigned.currentJobId,'cw_rep_clone_trooper');
 assert.equal(resignFromJob(assigned,c),assigned);
});
test('service ladder promotions are free; adult departure costs credits and standing exactly once',()=>{
 let s=clone(18);s={...s,credits:10000,stats:{...s.stats,combat:90,intellect:90,charisma:90},factionRep:{...s.factionRep,galactic_republic:95},yearsInCurrentJob:5,promotionMerit:100};
 const p=c.jobs.find(j=>j.id==='cw_rep_clone_corporal')!;
 assert.equal(quoteServiceExit(s,c,p),null);
 s=doCareerOperation(withFixtureTenure(s),c);const promoted=promoteCharacter(s,c,p.id);assert.ok(promoted.success,promoted.message);assert.equal(promoted.state.serviceObligation?.status,'active');
 s=promoted.state;const q=quoteServiceExit(s,c)!;
 const departed=resignFromJob(s,c);assert.equal(departed.credits,s.credits-q.credits);assert.equal(departed.serviceObligation?.status,'released');
 assert.equal(departed.factionRep.galactic_republic,s.factionRep.galactic_republic-35);assert.equal(departed.currentJobId,null);assert.equal(quoteServiceExit(departed,c),null);assert.equal(syncServicePosting(departed,c).currentJobId,null);
 assert.equal(resignFromJob({...s,credits:20},c).credits,0);
});
test('droid military posting is specific to Separatist droids, not organics or civilian droids',()=>{
 const make=(speciesId:string,factionId:string)=>createCharacter(c,{name:'Unit',eraId:'clone_wars',speciesId,factionId,startingAge:18},rng);
 const d=make('droid','cis_separatists');const j=c.jobs.find(j=>j.id===d.currentJobId)!;assert.equal(j.title,'B1 Battle Droid');assert.equal(getJobArchetype(j),'military_combat');
 const h=make('human','cis_separatists');assert.ok(checkJobEligibility(h,j,c).reasons.some(r=>r.includes('Restricted to Droid')));
 assert.equal(make('droid','independent_civilian').currentJobId,null);
});
test('postwar clones serve in era-appropriate roles and First Order conscripts have an origin lock',()=>{
 for(const [eraId,factionId,title] of [['reign_of_empire','galactic_empire','Imperial Clone Trooper'],['reign_of_empire','rebel_alliance','Rebel Clone Veteran'],['age_of_rebellion','rebel_alliance','Rebel Clone Veteran']] as const){
  const cat=buildCatalogForEra(eraId);const s=createCharacter(cat,{name:'Clone',eraId,speciesId:'clone',factionId,startingAge:18},rng);assert.equal(cat.jobs.find(j=>j.id===s.currentJobId)?.title,title);
 }
 const cat=buildCatalogForEra('rise_of_first_order');const s=createCharacter(cat,{name:'FN-1027',eraId:'rise_of_first_order',speciesId:'human',factionId:'first_order',startingAge:18,originId:'clone_barrack_ward'},rng);
 const j=cat.jobs.find(j=>j.id===s.currentJobId)!;assert.equal(j.title,'First Order Conscript Trooper');
 assert.ok(checkJobEligibility({...s,currentJobId:null,serviceObligation:undefined,originId:'core_aristocrat'},j,cat).reasons.some(r=>r.includes('designated service upbringing')));
});
test('direct career switch settles the service obligation, a failed application does not',()=>{
 const s={...clone(18),credits:15000,stats:{health:90,morale:80,combat:90,intellect:90,charisma:90}};
 const target=c.jobs.find(j=>j.faction==='independent_civilian'&&j.rankTier===1&&checkJobEligibility(s,j,c).eligible)!;assert.ok(target);
 const denied=applyForJob(s,'missing',c);assert.equal(denied.state,s);
 const res=applyForJob(s,target.id,c);assert.ok(res.success,res.message);assert.equal(res.state.serviceObligation?.status,'released');assert.equal(res.state.credits,s.credits-quoteServiceExit(s,c,target)!.credits);
});
test('clan foundling, Chiss cadet and Force-sensitive Sith ward receive age-eligible related postings',()=>{
 for(const [eraId,speciesId,factionId,originId,group] of [
  ['clone_wars','human','mandalorians','mandalorian_foundling','clan'],
  ['clone_wars','chiss','chiss_ascendancy','chiss_syndic_cadet','cadet'],
  ['old_republic','human','sith_empire','sith_acolyte_ward','acolyte'],
 ] as const){
  const cat=buildCatalogForEra(eraId);
  const s=createCharacter(cat,{name:'Recruit',eraId,speciesId,factionId,originId,startingAge:18,forceSensitive:group==='acolyte'},rng);
  assert.equal(s.serviceObligation?.group,group);assert.equal(s.serviceObligation?.status,'active');
  const job=cat.jobs.find(j=>j.id===s.currentJobId)!;
  assert.equal(job.faction,factionId);assert.ok(s.age>=job.requirements.minAge);
 }
});

test('authored events cannot bypass compulsory release or offer clone service to humans',()=>{
 const event:import('./types').EventData={id:'service-probe',title:'A new allegiance',prompt:'Consider your assignment.',category:'galactic',weight:1,minAge:0,choices:[
 {id:'leave',label:'Switch factions',success_outcome:{text:'New allegiance',credits_delta:0,reputation_delta:{},stat_changes:{},death_chance:0,grant_faction:'cis_separatists'}},
 {id:'stay',label:'Remain',success_outcome:{text:'Stayed',credits_delta:0,reputation_delta:{},stat_changes:{},death_chance:0}},
 ]};
 const s={...clone(18),credits:10000,pendingEventId:event.id,pendingProceduralEvent:event};
 assert.equal(checkEventChoiceAvailable({...s,age:17},event.choices[0],c,event).eligible,false);
 assert.ok(getEventChoiceOutcomePreview(s,event.choices[0],c,event).specialFlags.some(f=>f.includes('assigned service')));
 const r=resolveEventChoice(s,'leave',c,rng);
 assert.equal(r.success,true,r.message);assert.equal(r.state.serviceObligation?.status,'released');assert.equal(r.state.credits,4600);
 const h=createCharacter(c,{name:'Civilian',speciesId:'human',eraId:'clone_wars',startingAge:18},rng);
 const assign={...event.choices[0],success_outcome:{...event.choices[0].success_outcome!,grant_faction:undefined,assign_job_id:'cw_rep_clone_trooper'}};
 assert.equal(checkEventChoiceAvailable(h,assign,c,event).eligible,false);
});
test('Order 66 continuing service preserves a clone-specific Imperial assignment rather than generic stormtrooper',()=>{
 const cat=buildCatalogForEra('clone_wars',jobsForEra('reign_of_empire'));
 const s={...clone(18),pendingTransitionId:'trans_19_bby_order_66',currentYear:-19};
 const out=resolveEraTransition(s,'o66_rep_empire',cat,()=>.99);
 assert.equal(out.success,true,out.message);
 assert.equal(out.state.eraId,'reign_of_empire');
 assert.equal(out.state.serviceObligation?.status,'active');
 assert.equal(cat.jobs.find(j=>j.id===out.state.currentJobId)?.title,'Imperial Clone Trooper');
});
