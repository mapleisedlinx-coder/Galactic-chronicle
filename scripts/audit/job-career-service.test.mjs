// Static graph and retained two-record non-counting smoke only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildCatalogForEra} from '../../src/engine/testCatalog.ts';
import {serviceJobGroup} from '../../src/engine/serviceJobCatalog.ts';
import {getBranchTargetIds} from '../../src/engine/simulation/promotions.ts';
import {servicePredecessorPath} from './job-career-worker.mjs';
import {validateCareerResult} from './job-career-result-validation.mjs';
const manifest=gunzipSync(fs.readFileSync('docs/audit/job-career-phase2-manifest.jsonl.gz')).toString().trimEnd().split('\n').map(JSON.parse);
const ctx={pin:'fee8dcc98221849ce7cb6f085c46d373c5c57c96',mode:'non-counting-smoke',hash:'73bb2ab7e8daef25a874ea71567b3876adb0478539e754e8ceb69cebe834b885'};
test('50 exact higher assigned-service rows have an actual legal same-group/faction Tier1 predecessor route',t=>{
 const cache=new Map(),rows=manifest.filter(r=>r.serviceGroup&&r.tier>1);
 for(const r of rows){const c=cache.get(r.eraId)??buildCatalogForEra(r.eraId);cache.set(r.eraId,c);const target=c.jobs.find(j=>j.id===r.jobId),path=servicePredecessorPath(c,target);assert.ok(path,r.jobId);assert.equal(path[0].rankTier,1);assert.equal(path.at(-1).id,r.jobId);assert.ok(path.every(j=>serviceJobGroup(j)===r.serviceGroup&&j.faction===r.faction));for(let i=1;i<path.length;i++)assert.ok(getBranchTargetIds(path[i-1],c).includes(path[i].id));}
 assert.equal(rows.length,50);t.diagnostic('50 static compatible predecessor paths, not 50 executed career lives');
});
test('actual assigned clone and conscript predecessor work reaches exact requested Tier2 then actual career end',()=>{
 const files=process.env.CAREER_SERVICE_SMOKE_JOURNALS?.split(':')??[],rows=files.flatMap(f=>fs.readFileSync(f,'utf8').trimEnd().split('\n').map(JSON.parse));assert.equal(rows.length,2,'provide actual retained non-counting smoke');
 assert.deepEqual(rows.map(r=>r.index).sort((a,b)=>a-b),[1696,12158]);
 for(const r of rows){assert.deepEqual(validateCareerResult(r,manifest[r.index],ctx),[],String(r.index));const route=r.controlledFixture.servicePredecessor;assert.equal(r.status,'career-ended');assert.equal(r.actualEntry,true);assert.equal(r.entry.jobId,manifest[r.index].jobId);assert.equal(r.entry.rank,2);assert.equal(route.rootAppointment.rank,1);assert.equal(route.closed.length,1);assert.equal(route.closed[0].continuation.toKey,r.entry.key);assert.equal(r.entry.history.promoted,true);assert.equal(r.controlledFixture.qualification.priorHistory,null);assert.equal(r.preEntryPromotions.length,1);assert.ok(r.preEntryPromotions[0].gateMet&&r.preEntryPromotions[0].proof.outcomes.length>0);assert.equal(r.preEntryYears,1);assert.ok(r.firstAppointmentEnd&&r.careerEnd);}
 assert.equal(rows.reduce((n,r)=>n+r.annualReceipts,0),45);
 for(const change of [r=>delete r.controlledFixture.servicePredecessor,r=>r.controlledFixture.qualification.priorHistory={fake:true},r=>r.controlledFixture.servicePredecessor.closed[0].end.closedHistory.endYear=null,r=>r.controlledFixture.servicePredecessor.closed[0].continuation.toKey='unearned',r=>r.preEntryPromotions=[],r=>r.preEntryPromotions[0].proof.owner='wrong-life',r=>r.controlledFixture.servicePredecessor.rootAppointment.key='invented',r=>r.entry.history.promoted=false]){const bad=structuredClone(rows[0]);change(bad);assert.ok(validateCareerResult(bad,manifest[bad.index],ctx).length);}
});
