// Static partition proof only; no game workers launched.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {planCareerBatches} from './job-career-batches.mjs';
const raw=gunzipSync(fs.readFileSync('docs/audit/job-career-phase2-manifest.jsonl.gz'));
const manifest=raw.toString().trimEnd().split('\n').map(JSON.parse);
const ids=manifest.map(r=>r.index);
test('all exact manifest keys partition once, only origin-era batches, regardless of batch size',()=>{
 assert.equal(createHash('sha256').update(raw).digest('hex'),'73bb2ab7e8daef25a874ea71567b3876adb0478539e754e8ceb69cebe834b885');
 for(const limit of [1,8,16,24,30]){
  const batches=planCareerBatches(manifest,ids,new Map(),limit),flat=batches.flat();
  assert.equal(flat.length,12652);assert.equal(new Set(flat).size,12652);assert.ok(batches.every(b=>b.length<=limit&&new Set(b.map(i=>manifest[i].eraId)).size===1));
  assert.equal(new Set(batches.slice(0,15).map(b=>manifest[b[0]].eraId)).size,15);
  assert.deepEqual(flat.toSorted((a,b)=>a-b),ids);
 }
});
test('resume filters immutable already processed keys; smoke subset and duplicate guard',()=>{
 const seen=new Map(ids.filter(i=>i%7===0).map(i=>[i,true]));
 const planned=planCareerBatches(manifest,ids,seen,8).flat();
 assert.deepEqual(planned.toSorted((a,b)=>a-b),ids.filter(i=>!seen.has(i)));assert.ok(planned.every(i=>!seen.has(i)));
 const small=[1,700,5000,12651];assert.deepEqual(planCareerBatches(manifest,small,new Map(),2).flat().toSorted((a,b)=>a-b),small);
 assert.throws(()=>planCareerBatches(manifest,[1,1],new Map(),8));assert.throws(()=>planCareerBatches(manifest,[12652],new Map(),8));
});
