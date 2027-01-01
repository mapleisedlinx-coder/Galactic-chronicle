import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter } from './engine';
import { buildCatalogForEra } from './testCatalog';
import {getRequiredPlanetsForJob} from './jobLocation';
import { contactPortrait } from './contactPortrait';
import type { RelationshipRecord } from './types';
const catalog=buildCatalogForEra('clone_wars');
const life=createCharacter(catalog,{name:'Test',speciesId:'human',factionId:'independent_civilian',eraId:'clone_wars',startingAge:30},()=>.5);
const job=catalog.jobs.find(j=>j.rankTier===1&&j.faction==='galactic_republic'&&j.title==='Clone Trooper')??catalog.jobs.find(j=>j.id==='cw_rep_clone_trooper')!;
const r:RelationshipRecord={id:'contact',name:'CT-71',age:25,species:'Clone',speciesId:'clone',gender:'male',affinity:80,role:'Former classmate',occupation:job.title,alive:true,currentPlanetId:getRequiredPlanetsForJob(job,catalog)[0]?.id??'coruscant',autonomousLife:{contactId:'contact',track:'service',careerStep:1,yearsInRole:2,income:3000,lastIncome:3000,savings:3000,factionId:job.faction,loyalty:80,controller:job.faction,posting:{id:job.id,faction:job.faction,years:2,education:[]},lastYear:life.currentYear,children:0,history:[]}};
test('contact portrait uses their actual independent career, species and allegiance, never the player occupation',()=>{
 const p=contactPortrait(life,catalog,r);
 assert.equal(p.job?.id,job.id);assert.equal(p.factionId,job.faction);assert.equal(p.speciesId,'clone');assert.equal(p.rankTier,job.rankTier);
 assert.deepEqual(contactPortrait({...life,factionId:'hutt_cartel',currentJobId:'not-contact'},catalog,r),p);
});
test('stale postings, children and alternate occupations never receive an unrelated active role',()=>{
 assert.equal(contactPortrait(life,catalog,{...r,age:2}).job,undefined);
 assert.equal(contactPortrait(life,catalog,{...r,currentPlanetId:undefined}).job,undefined);
 assert.equal(contactPortrait(life,catalog,{...r,alive:false}).job,undefined);
 assert.equal(contactPortrait(life,catalog,{...r,detained:true}).job,undefined);
 assert.equal(contactPortrait(life,catalog,{...r,autonomousLife:{...r.autonomousLife!,posting:{...r.autonomousLife!.posting!,training:'Actual training'}}}).job,undefined);
 const retired=contactPortrait(life,catalog,{...r,occupation:'Retired · Gardening'});
 assert.equal(retired.job,undefined);assert.equal(retired.jobTitle,'Retired · Gardening');
 const wrong=contactPortrait(life,catalog,{...r,autonomousLife:{...r.autonomousLife!,posting:{...r.autonomousLife!.posting!,faction:'hutt_cartel'}}});
 assert.equal(wrong.job,undefined);
});
