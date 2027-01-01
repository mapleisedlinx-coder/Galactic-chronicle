// Ordered worker context is part of the pinned audit protocol. Ordinary deaths
// can persist process-local Hall records, so a remaining-key regroup is NOT a
// deterministic retry. No gameplay changes; only provenance/validation.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {planCareerBatches} from './job-career-batches.mjs';
export const CONTEXT_VERSION=1;
const sha=x=>createHash('sha256').update(x).digest('hex');
const tokenRe=/^[a-f0-9]{64}$/;
const bytes=x=>JSON.stringify(x)+'\n';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const hashes=new WeakMap();
function freezePlan(plan){for(const b of plan.batches){Object.freeze(b.ids);Object.freeze(b);}Object.freeze(plan.batches);Object.freeze(plan.requested);return Object.freeze(plan);}
export const contextHash=plan=>{if(!Object.isFrozen(plan))return sha(bytes(plan));let h=hashes.get(plan);if(!h){h=sha(bytes(plan));hashes.set(plan,h);}return h;};
export function writeContextJsonExclusive(file,value){
 const temp=file+'.tmp.'+process.pid+'.'+randomBytes(6).toString('hex');
 try{fs.writeFileSync(temp,bytes(value),{flag:'wx'});fs.linkSync(temp,file);}finally{try{fs.unlinkSync(temp);}catch{}}
}
export function makeContextPlan(manifest,requested,batchSize,meta){
 assert.ok(meta&&['official','non-counting-smoke'].includes(meta.mode)&&tokenRe.test(meta.manifestHash)&&tokenRe.test(meta.protocolHash)&&Number.isSafeInteger(meta.watchdog)&&meta.watchdog>0,'invalid context metadata');
 const batches=planCareerBatches(manifest,requested,new Map(),batchSize).map((ids,ordinal)=>({id:'b'+ordinal+'-'+sha(JSON.stringify(ids)).slice(0,16),ordinal,ids}));
 return freezePlan({version:CONTEXT_VERSION,mode:meta.mode,source:meta.source,tree:meta.tree,manifestHash:meta.manifestHash,phase1ManifestHash:meta.phase1ManifestHash,protocolHash:meta.protocolHash,watchdog:meta.watchdog,batchSize,requested:[...requested],batches});
}
export function assertContextPlan(plan,manifest,requested,meta){
 assert.ok(plan&&Number.isSafeInteger(plan.batchSize),'missing frozen ordered phase2 plan');
 assert.deepEqual(plan,makeContextPlan(manifest,requested,plan.batchSize,meta),'ordered phase2 plan differs; no regrouping is permitted');
 return freezePlan(plan);
}
export const contextBase=(plan,batch)=>plan.mode+'-'+batch.id;
export const contextInput=(plan,batch,token)=>({token,mode:plan.mode,manifestHash:plan.manifestHash,planHash:contextHash(plan),batchId:batch.id,batchOrdinal:batch.ordinal,ids:batch.ids});
export const contextRow=(plan,batch,rowOrdinal)=>({version:CONTEXT_VERSION,planHash:contextHash(plan),batchId:batch.id,batchOrdinal:batch.ordinal,rowOrdinal});
const assertRegular=file=>{const st=fs.lstatSync(file);assert.ok(st.isFile()&&!st.isSymbolicLink(),'context artifact must be an ordinary file: '+path.basename(file));};
const decode=raw=>new TextDecoder('utf-8',{fatal:true}).decode(raw);
const readRegularBytes=file=>{assertRegular(file);return fs.readFileSync(file);};
export const readRegular=file=>decode(readRegularBytes(file));
export const readContextJson=file=>JSON.parse(readRegular(file));
function validateInput(input,plan,batch){
 assert.ok(input&&tokenRe.test(input.token),'invalid batch lease token provenance');
 assert.deepEqual(input,contextInput(plan,batch,input.token),'batch input does not match frozen ordered plan');
}
export function assertWorkerContext(dir,inputFile,plan,ids,token){
 const input=readContextJson(inputFile),batch=plan.batches[input.batchOrdinal];
 assert.ok(batch&&batch.id===input.batchId,'worker batch is not in frozen plan');
 assert.equal(path.resolve(inputFile),path.resolve(dir,'batches',contextBase(plan,batch)+'.indices.json'),'worker input filename must match original ordered batch');
 validateInput(input,plan,batch);assert.equal(input.token,token);assert.deepEqual(ids,batch.ids);
 return batch;
}
/** Called after every planned row was appended and the worker closed its
 * exclusive journal. A full-looking file without this marker remains partial
 * if a worker was killed between append and closure. */
export function writeContextCompletion(dir,plan,batch){
 const base=path.join(dir,'batches',contextBase(plan,batch)),file=base+'.jsonl',raw=readRegularBytes(file);
 assert.ok(raw.length&&raw.at(-1)===10,'cannot complete a nonterminated journal');const text=decode(raw);
 const rows=text.slice(0,-1).split('\n').map(JSON.parse);
 assert.equal(rows.length,batch.ids.length,'cannot complete a partial journal');
 rows.forEach((r,i)=>{assert.equal(r.index,batch.ids[i]);assert.deepEqual(r.auditBatch,contextRow(plan,batch,i));});
 const done={version:CONTEXT_VERSION,planHash:contextHash(plan),batchId:batch.id,batchOrdinal:batch.ordinal,rows:rows.length,journalSha256:sha(raw)};
 writeContextJsonExclusive(base+'.done.json',done);return done;
}
/** Read-only scan. An active worker may have a valid committed prefix and an
 * in-flight tail. Verify/count only complete newline records in exact order;
 * report unfinished contexts rather than pretending they are complete. */
export function scanCareerContexts(dir,plan,validate=()=>[]){
 const seen=new Map(),invalid=[],partial=[],complete=new Map(),started=new Set();
 const files=fs.readdirSync(path.join(dir,'batches'));
 const bases=new Map(plan.batches.map(b=>[contextBase(plan,b),b])),artifacts=new Map();
 for(const file of files){
  const m=/^(.*)\.(indices\.json|jsonl|done\.json)$/.exec(file);if(!m)continue;
  const batch=bases.get(m[1]);
  if(!batch){invalid.push({file,reason:'artifact-not-in-frozen-plan'});continue;}
  const q=artifacts.get(batch.id)??{batch,base:m[1],files:new Map()};q.files.set(m[2],file);artifacts.set(batch.id,q);started.add(batch.id);
 }
 for(const {batch,base,files:types} of artifacts.values()){
  let input;try{
   assert.ok(types.has('indices.json'),'journal or completion without exact ordered input');
   input=readContextJson(path.join(dir,'batches',types.get('indices.json')));validateInput(input,plan,batch);
  }catch(e){invalid.push({file:base,reason:'invalid-ordered-input',detail:String(e?.message??e)});continue;}
  let raw=Buffer.alloc(0),text='';try{
   if(types.has('jsonl'))raw=readRegularBytes(path.join(dir,'batches',types.get('jsonl')));
   const boundary=raw.lastIndexOf(10)+1;text=decode(raw.subarray(0,boundary));
  }catch(e){invalid.push({file:base,reason:'invalid-journal-artifact',detail:String(e?.message??e)});continue;}
  const tail=raw.length>0&&raw.at(-1)!==10,lines=text.split('\n');lines.pop(); // only complete newline-terminated UTF-8 records
  let prefix=0,bad=false;
  for(let i=0;i<lines.length;i++){
   const file=base+'.jsonl';let row;
   try{assert.ok(i<batch.ids.length,'journal contains more than original ordered keys');row=JSON.parse(lines[i]);assert.equal(row.index,batch.ids[i],'row is not the next original ordered manifest key');assert.deepEqual(row.auditBatch,contextRow(plan,batch,i),'row context provenance mismatch');assert.ok(!seen.has(row.index),'duplicate committed key');}
   catch(e){invalid.push({file,line:i,index:row?.index,reason:'invalid-ordered-row',detail:String(e?.message??e)});bad=true;break;}
   let errors;try{errors=validate(row);assert.ok(Array.isArray(errors),'canonical row validator must return errors array');}catch(e){errors=[String(e?.message??e)];}
   if(errors.length){invalid.push({file,line:i,index:row.index,reason:'invalid-row',errors});bad=true;break;}
   seen.set(row.index,row);prefix++;
  }
  if(types.has('done.json')){
   try{
    const done=readContextJson(path.join(dir,'batches',types.get('done.json')));
    assert.ok(!bad&&!tail&&types.has('jsonl')&&prefix===batch.ids.length,'completion marker covers incomplete/invalid journal');
    assert.deepEqual(done,{version:CONTEXT_VERSION,planHash:contextHash(plan),batchId:batch.id,batchOrdinal:batch.ordinal,rows:prefix,journalSha256:sha(raw)},'completion proof differs from exact journal');
    complete.set(batch.id,done);continue;
   }catch(e){invalid.push({file:base,reason:'invalid-completion',detail:String(e?.message??e)});bad=true;}
  }
  if(!bad)partial.push({batchId:batch.id,batchOrdinal:batch.ordinal,planned:batch.ids.length,committedPrefix:prefix,missing:batch.ids.slice(prefix),unterminatedTail:tail,reason:'original-ordered-context-unfinished'});
 }
 partial.sort((a,b)=>a.batchOrdinal-b.batchOrdinal);
 return {seen,invalid,partial,complete,started};
}
export function assertContextResumable(scan){
 assert.equal(scan.invalid.length,0,'invalid ordered phase2 batch context; review existing artifacts before restart');
 assert.equal(scan.partial.length,0,'unfinished ordered phase2 batch context; reproduce original ordered prefix and verify suffix before restart');
}
const semantic=r=>{const {elapsedMs:_elapsed,...rest}=r;return rest;};
export function verifyRecoveryPrefix(plan,batch,priorRows,replayRows,validate){
 assert.equal(typeof validate,'function','manual recovery requires the canonical row validator');
 assert.ok(batch&&same(plan.batches[batch.ordinal],batch),'recovery batch is not frozen context');
 assert.ok(Array.isArray(priorRows)&&Array.isArray(replayRows)&&priorRows.length<=batch.ids.length&&replayRows.length===batch.ids.length,'recovery requires the full original ordered batch');
 for(const [label,rows] of [['prior',priorRows],['scratch',replayRows]])rows.forEach((r,i)=>{
  assert.equal(r.index,batch.ids[i],label+' row order differs');assert.deepEqual(r.auditBatch,contextRow(plan,batch,i),label+' row context differs');
  assert.ok(Number.isFinite(r.elapsedMs)&&r.elapsedMs>=0,label+' measured elapsedMs invalid');
  assert.deepEqual(validate(r),[],label+' row failed canonical validation');
 });
 priorRows.forEach((r,i)=>assert.deepEqual(semantic(r),semantic(replayRows[i]),'recovery prefix semantic result mismatch at original ordinal '+i));
 return {verifiedPrefix:priorRows.length,remaining:replayRows.slice(priorRows.length),batchId:batch.id,planHash:contextHash(plan)};
}
