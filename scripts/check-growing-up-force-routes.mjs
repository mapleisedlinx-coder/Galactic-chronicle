// Targeted lawful entry probes, not full life simulations. No forged appointments.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,applyForJob,getJobsForEra} from '../src/engine/engine.ts';
import {checkJobEligibility,getRequiredPlanetsForJob} from '../src/engine/simulation/employment.ts';
import {classifyCareerAuthorityTrack} from '../src/engine/governance/authority.ts';
import {getJobMinimumAge} from '../src/engine/ageAndRoleGates.ts';
const modes=['casual','standard','hard','survival'],eras=['clone_wars','reign_of_empire'],ages=[12,16],rows=[];
for(const eraId of eras)for(const age of ages)for(const forceSensitive of [false,true])for(const mode of modes)for(const approach of ['local','faction']){
 const c=buildCatalogForEra(eraId),era=c.eras.find(e=>e.id===eraId);
 const forceRoute=j=>classifyCareerAuthorityTrack(j).trackCategory==='force'||/force relic seeker/i.test(j.title);
 const catalogRoles=c.jobs.filter(j=>j.rankTier===1&&j.era.includes(eraId)&&forceRoute(j));
 const role=catalogRoles.find(j=>j.faction==='jedi_order')??catalogRoles[0];
 const factionId=approach==='faction'&&role&&era.activeFactions.includes(role.faction)?role.faction:'independent_civilian';
 const homeworld=approach==='faction'&&role?getRequiredPlanetsForJob(role,c)[0]?.name:undefined;
 const rng=makeSeededRng(107700+eras.indexOf(eraId)*100+age*4+Number(forceSensitive)*2+Number(approach==='faction'));
 let s=createCharacter(c,{name:'Force path QA',eraId,speciesId:'human',startingAge:age,forceSensitive,factionId,homeworld,sandboxRules:{difficulty:mode}},rng);
 const row={eraId,age,forceSensitive,mode,approach,factionId:s.factionId,planet:s.currentPlanetId,catalogRoles:catalogRoles.length,lawful:[],blocked:[],entered:null,fallback:null};
 for(const job of catalogRoles.slice(0,60)){
   const q=checkJobEligibility(s,job,c),result=applyForJob(s,job.id,c);
   if(q.eligible){row.lawful.push(job.id);assert.ok(result.success,job.id+' eligible discrepancy');assert.equal(result.state.currentJobId,job.id);assert.ok(age>=getJobMinimumAge(job));if(job.requirements.force?.requiredSensitive)assert.ok(forceSensitive);row.entered??=job.id;}
   else{row.blocked.push({job:job.id,reasons:q.reasons});assert.equal(result.success,false,job.id+' unlawful application');assert.deepEqual(result.state,s,job.id+' rejected application state');}
 }
 if(!row.entered){for(const job of getJobsForEra(c,s.eraId,s.factionId,s).filter(j=>j.rankTier===1&&!forceRoute(j)&&getJobMinimumAge(j)<=age).slice(0,100)){
  const q=checkJobEligibility(s,job,c);if(!q.eligible)continue;const result=applyForJob(s,job.id,c);if(result.success){assert.equal(result.state.currentJobId,job.id);row.fallback=job.id;break;}
 }}
 rows.push(row);
}
assert.equal(rows.length,64);
const report={profiles:rows.length,eligibleProfiles:rows.filter(r=>r.lawful.length).length,enteredProfiles:rows.filter(r=>r.entered).length,fallbackProfiles:rows.filter(r=>r.fallback).length,blockedChecks:rows.reduce((a,r)=>a+r.blocked.length,0),eligibleChecks:rows.reduce((a,r)=>a+r.lawful.length,0),rows};
const out=process.argv.find(s=>s.startsWith('--out='))?.slice(6);if(out)fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,rows:undefined},null,2));
