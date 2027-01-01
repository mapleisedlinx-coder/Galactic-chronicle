import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {makeContextPlan,assertContextPlan,contextHash,contextBase,contextInput,contextRow,writeContextJsonExclusive,assertWorkerContext,writeContextCompletion,scanCareerContexts,assertContextResumable,verifyRecoveryPrefix} from './job-career-context.mjs';
import {inspectOriginalBatchContexts} from './job-career-phase1-context.mjs';
const hash='a'.repeat(64),protocol='b'.repeat(64),token='c'.repeat(64);
const meta={mode:'official',source:'pin',tree:'tree',manifestHash:hash,phase1ManifestHash:'d'.repeat(64),protocolHash:protocol,watchdog:280};
const manifest=Array.from({length:10},(_,index)=>({index,eraId:index<8?'era-a':'era-b'}));
const requested=manifest.map(x=>x.index);
function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'career-context-fixture-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));fs.mkdirSync(path.join(dir,'batches'));
 const plan=makeContextPlan(manifest,requested,4,meta),batch=plan.batches[0],base=path.join(dir,'batches',contextBase(plan,batch));
 return {dir,plan,batch,base};
}
const row=(plan,batch,i,elapsedMs=10)=>({index:batch.ids[i],auditBatch:contextRow(plan,batch,i),elapsedMs,actualEntry:true,actualYears:3,finalCredits:-123,attempts:[{attemptSeed:1,reason:'retired'}]});
const validate=r=>r.actualEntry&&r.actualYears===3&&Number.isFinite(r.finalCredits)?[]:['canonical result invalid'];
const save=(base,rows)=>fs.writeFileSync(base+'.jsonl',rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
test('freeze exact actual 12652-key ordered manifest before first worker; changed policy/order differs',()=>{
 const raw=gunzipSync(fs.readFileSync('docs/audit/job-career-phase2-manifest.jsonl.gz'));
 const sha=createHash('sha256').update(raw).digest('hex');assert.equal(sha,'73bb2ab7e8daef25a874ea71567b3876adb0478539e754e8ceb69cebe834b885');
 const real=raw.toString().trimEnd().split('\n').map(JSON.parse),keys=real.map(x=>x.index),m={...meta,manifestHash:sha};
 const p=makeContextPlan(real,keys,24,m),actual=p.batches.flatMap(b=>b.ids);
 assert.equal(actual.length,12652);assert.equal(new Set(actual).size,12652);
 assert.ok(p.batches.every(b=>b.ids.every(i=>real[i].eraId===real[b.ids[0]].eraId)));
 const parsed=assertContextPlan(JSON.parse(JSON.stringify(p)),real,keys,m);
 assert.equal(contextHash(parsed),contextHash(p));assert.ok(Object.isFrozen(parsed.batches[0].ids));
 assert.notEqual(contextHash(makeContextPlan(real,keys,16,m)),contextHash(p));
 const bad=structuredClone(p);bad.batches[0].ids.reverse();assert.throws(()=>assertContextPlan(bad,real,keys,m),/ordered phase2 plan differs/);
 assert.throws(()=>assertContextPlan(p,real,keys,{...m,protocolHash:'e'.repeat(64)}),/ordered phase2 plan differs/);
});
test('valid partial status is an exact prior prefix, not missing-key regroup; refuse restart and leave bytes',t=>{
 const {dir,plan,batch,base}=fixture(t);
 writeContextJsonExclusive(base+'.indices.json',contextInput(plan,batch,token));
 assert.deepEqual(assertWorkerContext(dir,base+'.indices.json',plan,batch.ids,token),batch);
 const original=[row(plan,batch,0),row(plan,batch,1)];save(base,original);
 // In-flight tail can even be an incomplete multibyte UTF-8 sequence. Do not
 // count it, corrupt prior records, or falsely claim a complete batch.
 fs.appendFileSync(base+'.jsonl',Buffer.from([123,34,0xe2,0x82]));
 const before=fs.readFileSync(base+'.jsonl');
 const scan=scanCareerContexts(dir,plan,validate);
 assert.deepEqual([...scan.seen.keys()],batch.ids.slice(0,2));assert.equal(scan.invalid.length,0);assert.equal(scan.complete.size,0);
 assert.deepEqual(scan.partial[0].missing,batch.ids.slice(2));assert.ok(scan.partial[0].unterminatedTail);
 assert.throws(()=>assertContextResumable(scan),/unfinished ordered/);
 assert.deepEqual(fs.readFileSync(base+'.jsonl'),before);
 assert.throws(()=>writeContextCompletion(dir,plan,batch),/nonterminated/);
});
test('full ordered journal needs exact completion proof; hash tamper and duplicate write fail closed',t=>{
 const {dir,plan,batch,base}=fixture(t);writeContextJsonExclusive(base+'.indices.json',contextInput(plan,batch,token));
 save(base,batch.ids.map((_,i)=>row(plan,batch,i)));
 let scan=scanCareerContexts(dir,plan,validate);assert.equal(scan.seen.size,batch.ids.length);assert.equal(scan.complete.size,0);assert.throws(()=>assertContextResumable(scan),/unfinished ordered/);
 const done=writeContextCompletion(dir,plan,batch);assert.equal(done.rows,batch.ids.length);
 scan=scanCareerContexts(dir,plan,validate);assert.equal(scan.complete.size,1);assert.equal(scan.partial.length,0);assertContextResumable(scan);
 assert.throws(()=>writeContextCompletion(dir,plan,batch),/EEXIST/);
 fs.appendFileSync(base+'.jsonl','\n');scan=scanCareerContexts(dir,plan,validate);
 assert.ok(scan.invalid.length>=1);assert.throws(()=>assertContextResumable(scan),/invalid ordered/);
});
test('mismatched input, row ordinal, unrelated artifact and nonregular evidence refuse context',t=>{
 const {dir,plan,batch,base}=fixture(t);
 writeContextJsonExclusive(base+'.indices.json',{...contextInput(plan,batch,token),ids:[...batch.ids].reverse()});
 assert.throws(()=>assertWorkerContext(dir,base+'.indices.json',plan,batch.ids,token),/frozen ordered plan/);
 let scan=scanCareerContexts(dir,plan,validate);assert.equal(scan.invalid[0].reason,'invalid-ordered-input');
 fs.unlinkSync(base+'.indices.json');writeContextJsonExclusive(base+'.indices.json',contextInput(plan,batch,token));
 save(base,[row(plan,batch,1)]);scan=scanCareerContexts(dir,plan,validate);assert.equal(scan.seen.size,0);assert.equal(scan.invalid[0].reason,'invalid-ordered-row');
 fs.unlinkSync(base+'.jsonl');fs.symlinkSync(base+'.indices.json',base+'.jsonl');
 scan=scanCareerContexts(dir,plan,validate);assert.equal(scan.invalid[0].reason,'invalid-journal-artifact');
 fs.unlinkSync(base+'.jsonl');save(base,[row(plan,batch,0)]);
 fs.writeFileSync(path.join(dir,'batches','official-forged.jsonl'),JSON.stringify(row(plan,batch,0))+'\n');
 scan=scanCareerContexts(dir,plan,validate);assert.ok(scan.invalid.some(x=>x.reason==='artifact-not-in-frozen-plan'));
 assert.throws(()=>assertContextResumable(scan),/invalid ordered/);
});
test('canonical row validator exception is explicit invalid; scratch suffix must pass canonical validation',t=>{
 const {dir,plan,batch,base}=fixture(t);writeContextJsonExclusive(base+'.indices.json',contextInput(plan,batch,token));
 const prior=[row(plan,batch,0),row(plan,batch,1)];save(base,prior);
 const scan=scanCareerContexts(dir,plan,()=>{throw Error('malformed nested record');});
 assert.equal(scan.seen.size,0);assert.equal(scan.invalid[0].reason,'invalid-row');assert.match(scan.invalid[0].errors[0],/malformed nested/);
 const replay=batch.ids.map((_,i)=>row(plan,batch,i,999));
 const proof=verifyRecoveryPrefix(plan,batch,prior,replay,validate);
 assert.equal(proof.verifiedPrefix,2);assert.deepEqual(proof.remaining,replay.slice(2));
 const wrong=structuredClone(replay);wrong[0].finalCredits+=1;assert.throws(()=>verifyRecoveryPrefix(plan,batch,prior,wrong,validate),/semantic result mismatch/);
 const invalid=structuredClone(replay);invalid[3].actualEntry=false;assert.throws(()=>verifyRecoveryPrefix(plan,batch,prior,invalid,validate),/canonical validation/);
 assert.throws(()=>verifyRecoveryPrefix(plan,batch,prior,replay.slice(0,3),validate),/full original ordered batch/);
 const outOfOrder=structuredClone(replay);[outOfOrder[1],outOfOrder[2]]=[outOfOrder[2],outOfOrder[1]];assert.throws(()=>verifyRecoveryPrefix(plan,batch,prior,outOfOrder,validate),/row order differs/);
});
test('Phase1 exact original ordered context gate rejects same globally valid but regrouped rows',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'founder-context-fixture-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const expected=new Map([1,2,3].map(i=>[i,{era:'a',difficulty:'standard',path:'civilian'}]));
 fs.writeFileSync(path.join(dir,'a-standard-1-prior.indices.json'),JSON.stringify([1,2]));
 fs.writeFileSync(path.join(dir,'a-standard-1-prior.jsonl'),JSON.stringify({case:1})+'\n');
 fs.writeFileSync(path.join(dir,'a-standard-2-retry.indices.json'),JSON.stringify([2,3]));
 fs.writeFileSync(path.join(dir,'a-standard-2-retry.jsonl'),[2,3].map(caseId=>JSON.stringify({case:caseId})).join('\n')+'\n');
 const status=inspectOriginalBatchContexts(dir,expected);
 assert.equal(status.terminalRowsChecked,3);assert.equal(status.claimedKeys,3);assert.ok(status.requiresRecovery);
 assert.ok(status.issues.some(x=>x.reason==='incomplete-original-batch'));assert.ok(status.issues.some(x=>x.reason==='duplicate-original-key'));
});
