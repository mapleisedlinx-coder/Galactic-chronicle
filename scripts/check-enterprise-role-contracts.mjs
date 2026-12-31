// Representative exact-job contracts using explicitly controlled eligibility
// fixtures (not full lives, no synthetic appointed roles). Actual entry API
// must accept the catalog row before any annual duty or proof is counted.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BASE_CATALOG} from '../src/engine/catalog.ts';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,applyForJob,checkJobEligibility,getRequiredPlanetsForJob,getAvailableJobOperations,executeJobOperation,resignFromJob,getAnnualEconomyBreakdown,migrateCharacterState} from '../src/engine/engine.ts';
import {professionFor,professions} from '../src/engine/lifePath.ts';
import {getJobMinimumAge} from '../src/engine/ageAndRoleGates.ts';
import {readApexProof} from '../src/engine/governance/apexProof.ts';
const W=fs.existsSync('src/engine/careerWork/index.ts')?await import('../src/engine/careerWork/index.ts'):null;
const rows=[];let checks=0,scheduleCases=0;
for(const [ei,era] of BASE_CATALOG.eras.entries()){
 const c=buildCatalogForEra(era.id);
 for(const family of Object.keys(professions)){
  const candidates=c.jobs.filter(j=>j.era.includes(era.id)&&j.rankTier===1&&professionFor(j)===family&&getJobMinimumAge(j)<=30&&!j.requirements.originId);
  let selected=null;const refusals=[];
  for(const j of candidates){
   const rng=makeSeededRng(108500+ei*151+rows.length),force=!!(j.requirements.force.requiredSensitive||j.requirements.force_sensitivity);
   const base=createCharacter(c,{name:'Duty QA',eraId:era.id,factionId:j.faction,speciesId:j.requirements.species?.[0]??'human',forceSensitive:force,startingAge:30,startingYear:era.startYear+1},rng);
   const s={...base,credits:50000,actionsRemaining:8,forceSensitive:force,forceLevel:force?100:0,
    forceAlignment:j.requirements.force.allowedAlignment?.includes('dark')?-90:j.requirements.force.allowedAlignment?.includes('light')?90:0,
    currentPlanetId:getRequiredPlanetsForJob(j,c)[0]?.id??base.currentPlanetId,
    stats:{...base.stats,health:100,morale:100,intellect:100,charisma:100,combat:100},factionRep:Object.fromEntries(c.factions.map(f=>[f.id,90]))};
   const q=checkJobEligibility(s,j,c);if(!q.eligible){refusals.push(q.reasons[0]??'not eligible');continue;}
   const r=applyForJob(s,j.id,c);if(!r.success){refusals.push(r.message);continue;}
   const jobState=r.state;assert.equal(jobState.currentJobId,j.id);assert.ok(jobState.careerHistory.some(h=>h.jobId===j.id));
   const ops=getAvailableJobOperations(jobState,c);if(!ops.length){refusals.push('No duties after legal admission');continue;}
   const op=ops[0],before=JSON.stringify(jobState),duty=executeJobOperation(jobState,op.id,c,()=>0);assert.equal(JSON.stringify(jobState),before);
   assert.ok(duty.success,era.id+'/'+family+' '+duty.message);assert.ok(duty.state.actionsRemaining<jobState.actionsRemaining);assert.equal(duty.state.currentJobId,j.id);
   // Invalid operation must not spend AP, resources, or record proof.
   for(const inactive of [{...jobState,alive:false},{...jobState,actionsRemaining:0},{...jobState,pendingEventId:'qa-pending'},{...jobState,currentJobId:null}]){
     const result=executeJobOperation(inactive,op.id,c,()=>0);assert.equal(result.success,false);assert.deepEqual(result.state,inactive);checks++;
   }
   const invalid=executeJobOperation(jobState,'qa-unknown-operation',c,()=>0);assert.equal(invalid.success,false);assert.deepEqual(invalid.state,jobState);checks++;
   let reduced=false;
   if(W){const v=W.careerWorkView(jobState,c),option=v?.choices.find(x=>x.id==='reduced'&&!x.lock);
    if(option){const full=getAnnualEconomyBreakdown(jobState,c,true).salary,reducedLife=W.resolveCareerWork(jobState,c,v.ticket,'reduced');assert.notEqual(reducedLife,jobState);
     assert.equal(reducedLife.credits,jobState.credits);assert.equal(reducedLife.actionsRemaining,jobState.actionsRemaining);assert.equal(reducedLife.currentJobId,j.id);assert.deepEqual(reducedLife.careerHistory,jobState.careerHistory);
     const little=getAnnualEconomyBreakdown(reducedLife,c,true).salary;assert.ok(Math.abs(little-full*.6)<=1,era.id+'/'+family+' reduced canonical pay '+little+' vs '+full);
     assert.equal(W.resolveCareerWork(reducedLife,c,v.ticket,'reduced'),reducedLife);const newer=W.careerWorkView(reducedLife,c);assert.ok(newer.choices.find(x=>x.id==='full')?.lock);
     for(const invalid of [{...jobState,id:'foreign-owner'},{...jobState,alive:false},{...jobState,age:12},{...jobState,pendingEventId:'pending'},{...jobState,currentYear:jobState.currentYear+1},{...jobState,currentJobId:null}])assert.equal(W.resolveCareerWork(invalid,c,v.ticket,'reduced'),invalid);
     const loaded=migrateCharacterState(JSON.parse(JSON.stringify(reducedLife)));assert.ok(loaded);assert.equal(W.careerWorkView(loaded,c)?.schedule,'reduced');
     reduced=true;scheduleCases++;checks+=10;
    }
   }
   selected={job:j.id,operation:op.id,passed:duty.passed,ap:jobState.actionsRemaining-duty.state.actionsRemaining,proofs:readApexProof(duty.state)?.outcomes.length??0,actualEntry:true,reduced};checks++;
   break;
  }
  rows.push({era:era.id,family,candidates:candidates.length,selected,refusals:[...new Set(refusals)].slice(0,5)});
 }
 console.log(era.id,rows.filter(r=>r.era===era.id&&r.selected).length,'of',Object.keys(professions).length);
}
const report={scheduleCases,cells:rows.length,entered:rows.filter(r=>r.selected).length,passed:rows.filter(r=>r.selected?.passed).length,checks,rows};
console.log(JSON.stringify({...report,rows:undefined}));if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n');
