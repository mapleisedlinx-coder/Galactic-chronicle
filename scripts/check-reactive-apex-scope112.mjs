// Exact source-bound generic apex fork regression. The ordinary positive
// appointment is a controlled qualification fixture (not a claimed earned run).
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter} from '../src/engine/engine.ts';
import {buildReplayLaunchOptions} from '../src/engine/replay/index.ts';
import {ensureReactiveDivergenceState,getEffectiveDivergenceRankTier} from '../src/engine/divergence/threads.ts';
import {threadExistsInEra} from '../src/engine/divergence/context.ts';
import {previewReactiveApexFork,enactReactiveDivergenceFork} from '../src/engine/divergence/forks.ts';
import {getTierAuthorityProfile} from '../src/engine/governance/authority.ts';
import {sovereignAppointment} from '../src/engine/sovereignScenario/model.ts';
function pressure(s){
 const d=ensureReactiveDivergenceState(s),t=d.threads.find(t=>t.id==='diplomatic_reform'&&threadExistsInEra(t.id,s.eraId))??d.threads.find(t=>threadExistsInEra(t.id,s.eraId));assert.ok(t);
 return {state:{...s,divergenceEngine:{...d,threads:d.threads.map(x=>x.id===t.id?{...x,progress:80}:x)}},id:t.id};
}
function reject(label,s,c){
 const {state,id}=pressure(s),p=previewReactiveApexFork(state,c,id,'fracture_open'),r=enactReactiveDivergenceFork(state,c,id,'fracture_open');
 assert.ok(getEffectiveDivergenceRankTier(state,c)<15,label+' no effective generic apex authority');assert.ok(!p||p.blocked,label+' no usable generic apex quote');assert.equal(r.success,false,label);assert.equal(r.state,state);assert.equal(r.state.credits,state.credits);assert.equal(r.state.actionsRemaining,state.actionsRemaining);return {label,rank:getEffectiveDivergenceRankTier(state,c),reason:r.message};
}
const empire=buildCatalogForEra('reign_of_empire'),ruler=createCharacter(empire,buildReplayLaunchOptions('sovereign_emperor',112997,'standard','Actual ruler'));
assert.ok(sovereignAppointment(ruler,empire));assert.equal(getTierAuthorityProfile(ruler,empire).effectiveAuthorityTier,0);
const rows=[reject('actual ruler scenario',ruler,empire)];
const c=buildCatalogForEra('clone_wars'),job=c.jobs.find(j=>j.rankTier===20&&j.faction==='galactic_republic'&&!j.civilianInstitution),base=createCharacter(c,{name:'Controlled appointment',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',startingAge:30,homeworld:'Coruscant'},makeSeededRng(112998));assert.ok(job);
const raw={...base,age:Math.max(45,job.requirements.minAge),currentJobId:job.id,highestRankTier:job.rankTier,credits:100000,actionsRemaining:5};
rows.push(reject('raw missing open history',raw,c));
const prior={jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:raw.currentYear-2,endYear:raw.currentYear-1,yearsServed:1};
rows.push(reject('closed stale appointment',{...raw,careerHistory:[prior]},c));
const valid={...raw,careerHistory:[{...prior,endYear:null,yearsServed:2}],yearsInCurrentJob:2};
assert.ok(getTierAuthorityProfile(valid,c).effectiveAuthorityTier>=15,'actual controlled valid appointment');
const {state,id}=pressure(valid),q=previewReactiveApexFork(state,c,id,'fracture_open');assert.ok(q&&!q.blocked,q?.blocked??'missing controlled valid quote');
const enacted=enactReactiveDivergenceFork(state,c,id,'fracture_open');assert.ok(enacted.success,enacted.message);assert.equal(enacted.state.credits,state.credits-q.fee);assert.equal(enacted.state.actionsRemaining,state.actionsRemaining-q.actionCost);
console.log(JSON.stringify({denied:rows,accepted:{rank:q.rank,fee:q.fee,worlds:q.worldIds.length,credits:enacted.state.credits,ap:enacted.state.actionsRemaining}}));
