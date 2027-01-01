// Audit-only resumable controller. Official run is mechanically blocked until
// exact phase-one 15,000 terminal founder rows are independently validated.
// Non-counting smoke: --smoke=indices comma separated (max8) --directory=/tmp/...
import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {spawn,execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {runCareer} from './job-career-worker.mjs';
import {validateCareerResult} from './job-career-result-validation.mjs';
import {readHostCapacity,decideExtraCapacity} from './job-career-capacity.mjs';
import {planCareerBatches} from './job-career-batches.mjs';
import {acquireCoordinatorLease,releaseCoordinatorLease,assertCoordinatorLease,readWorkerBatch,acquireWorkerMarker,releaseWorkerMarker,assertNoWorkerMarkers} from './job-career-lease.mjs';
import {validFounderRow} from './job-career-founder-gate.mjs';
const PIN='fee8dcc98221849ce7cb6f085c46d373c5c57c96',TREE='488749ad8e4fa1549edbab8a07c9a216be18bce5';
const HASH='73bb2ab7e8daef25a874ea71567b3876adb0478539e754e8ceb69cebe834b885';
const PHASE1_HASH='4481b35cfb5c69c6898edca0817b3b6bea41df00e7ae178b6f1e95a15b98c774';
const hash=x=>createHash('sha256').update(x).digest('hex');
const arg=(k,d)=>process.argv.find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3)??d;
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
assert.equal(git('rev-parse',PIN+'^{tree}'),TREE);assert.equal(git('diff','--name-only',PIN,'--','src','public','package.json','package-lock.json'),'','frozen runtime/catalog must match');
const manifestRaw=gunzipSync(fs.readFileSync('docs/audit/job-career-phase2-manifest.jsonl.gz'));
assert.equal(hash(manifestRaw),HASH);const manifest=manifestRaw.toString().trimEnd().split('\n').map(JSON.parse);
assert.equal(manifest.length,12652);assert.equal(new Set(manifest.map(r=>r.seed)).size,12652);assert.equal(new Set(manifest.map(r=>r.eraId+'|'+r.jobId)).size,12652);
manifest.forEach((r,i)=>assert.equal(r.index,i));
const smoke=arg('smoke',null);const isSmoke=smoke!==null;
const worker=arg('worker-file',null);
const dir=path.resolve(arg('directory',isSmoke?'/tmp/gc-job-career-smoke':'audit/job-career-phase2'));
if(isSmoke)assert.ok(dir.startsWith('/tmp/'),'smoke outputs must be isolated from official audit data');
const phase1=path.resolve(arg('phase1-dir','../gc111-bulk-audit/audit/bulk-111'));
function checkPhase1(){
 const raw=fs.readFileSync(path.join(phase1,'manifest.json'));assert.equal(hash(raw),PHASE1_HASH,'phase1 exact expected manifest hash');
 const m=JSON.parse(raw),expected=new Map();
 assert.equal(m.pin,PIN);assert.equal(m.tree,TREE);assert.equal(m.goal,15000);assert.equal(m.groups.length,60);
 for(const g of m.groups){assert.equal(g.indices.length,250);for(const i of g.indices){assert.ok(!expected.has(i));expected.set(i,{era:g.era,difficulty:g.difficulty,path:m.paths[i%6]});}}
 assert.equal(expected.size,15000);
 const rows=new Set(),owners=new Set(),partial=[];
 for(const f of fs.readdirSync(path.join(phase1,'batches')).filter(x=>x.endsWith('.jsonl'))){
  const text=fs.readFileSync(path.join(phase1,'batches',f),'utf8'),lines=text.split('\n');if(text&&!text.endsWith('\n')){lines.pop();partial.push(f);}
  for(const line of lines){if(!line.trim())continue;const r=JSON.parse(line),e=expected.get(r.case);
   assert.ok(validFounderRow(r,e,PIN,rows,owners),'phase1 invalid/duplicate terminal founder or owner/accounting');
   rows.add(r.case);owners.add(r.initialOwner);
  }
 }
 assert.equal(rows.size,15000,`Official Phase2 remains LOCKED: actual validated Phase1 terminal founders ${rows.size}/15000.`);
 assert.equal(owners.size,15000,'official phase1 requires 15,000 unique life owners');
 assert.equal(partial.length,0,'official phase1 gate cannot accept a nonterminated journal tail');
 return {manifestHash:PHASE1_HASH,validated:rows.size,pin:PIN};
}
if(!isSmoke)checkPhase1();
if(!worker)fs.mkdirSync(path.join(dir,'batches'),{recursive:true});
const manifestInfo={version:2,mode:isSmoke?'non-counting-smoke':'official',source:PIN,tree:TREE,manifestHash:HASH,requestedRows:12652,phase1ManifestHash:isSmoke?null:PHASE1_HASH};
const infoPath=path.join(dir,'execution.json');if(!fs.existsSync(infoPath)){assert.ok(!worker,'worker requires an existing coordinator execution record');try{fs.writeFileSync(infoPath,JSON.stringify(manifestInfo,null,2)+'\n',{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;}}assert.deepEqual(JSON.parse(fs.readFileSync(infoPath)),manifestInfo);
function loadRows(){
 const seen=new Map(),invalid=[];
 for(const f of fs.readdirSync(path.join(dir,'batches')).filter(x=>x.endsWith('.jsonl')).sort()){
  const text=fs.readFileSync(path.join(dir,'batches',f),'utf8'),lines=text.split('\n');if(!text.endsWith('\n'))lines.pop();
  for(const [line,raw] of lines.entries())if(raw.trim()){
   let r;try{r=JSON.parse(raw);}catch(e){invalid.push({file:f,line,reason:'bad-json'});continue;}
   const m=manifest[r.index];
   const errors=validateCareerResult(r,m,{pin:PIN,mode:manifestInfo.mode,hash:HASH});
   if(errors.length||seen.has(r.index)){invalid.push({file:f,line,index:r.index,reason:errors.length?'invalid-row':'duplicate',errors});continue;}
   seen.set(r.index,r);
  }
 }
 return {seen,invalid};
}
function checkpoint(seen,invalid,write=true){
 const counters=()=>({rows:0,actualEntry:0,careerEnded:0,firstAppointmentEnded:0,entryIneligible:0,blocked:0,censored:0,error:0,annualReceipts:0});
 const total=counters(),byEra={},byTier={},byFamily={},reasonCounts={};
 for(const r of seen.values()){
  const m=manifest[r.index];
  for(const z of [total,byEra[r.eraId]??=counters(),byTier[r.tier]??=counters(),byFamily[m.archetype]??=counters()]){
   z.rows++;z.actualEntry+=Number(r.actualEntry);z.careerEnded+=Number(r.status==='career-ended');z.firstAppointmentEnded+=Number(!!r.firstAppointmentEnd);z.entryIneligible+=Number(r.status==='entry-ineligible');z.blocked+=Number(r.status==='blocked');z.censored+=Number(r.status==='censored');z.error+=Number(r.status==='error');z.annualReceipts+=r.annualReceipts;
  }
  reasonCounts[r.reason]=(reasonCounts[r.reason]??0)+1;
 }
 const report={...manifestInfo,officialProcessed:isSmoke?0:seen.size,officialCareerEnds:isSmoke?0:total.careerEnded,total,remainingManifestRows:isSmoke?12652:12652-seen.size,invalid,byEra,byTier,byFamily,reasonCounts};
 if(write){const tmp=path.join(dir,'checkpoint.tmp.'+process.pid);fs.writeFileSync(tmp,JSON.stringify(report,null,2)+'\n');fs.renameSync(tmp,path.join(dir,'checkpoint.json'));}
 return report;
}
if(worker){
 const token=arg('coordinator-token',null),{ids,journal}=readWorkerBatch(dir,worker,token,manifestInfo.mode,HASH,manifest);
 if(isSmoke){const allowed=smoke.split(',').map(Number);assert.ok(ids.every(i=>allowed.includes(i))&&allowed.length<=8);}
 const watchdog=Number(arg('watchdog','280'));assert.ok(Number.isSafeInteger(watchdog)&&watchdog>0&&(isSmoke||watchdog>=280));
 // Exclusive creation prevents even an accidental duplicate launch from writing
 // the same batch. Recheck parent token before every actual terminal append.
 const marker=acquireWorkerMarker(dir,journal,token,manifestInfo.mode,HASH);let fd;
 try{assertCoordinatorLease(dir,token,manifestInfo.mode,HASH);fd=fs.openSync(journal,'wx');for(const i of ids){
  assertCoordinatorLease(dir,token,manifestInfo.mode,HASH);
  const r=await runCareer(manifest[i],{watchdog,onFailure:info=>{
   assertCoordinatorLease(dir,token,manifestInfo.mode,HASH);
   const failure=journal+'.failure-'+i+'.json';fs.writeFileSync(failure,JSON.stringify(info,null,2)+'\n',{flag:'wx'});
  }});
  const result={...r,auditMode:manifestInfo.mode,manifestHash:HASH};
  assertCoordinatorLease(dir,token,manifestInfo.mode,HASH);
  fs.writeFileSync(fd,JSON.stringify(result)+'\n');
  console.log(JSON.stringify({index:i,status:r.status,reason:r.reason,actualEntry:r.actualEntry,actualYears:r.actualYears,actualPromotions:r.actualPromotions.length,elapsedMs:r.elapsedMs}));
 }}finally{if(fd!==undefined)fs.closeSync(fd);releaseWorkerMarker(marker);}
 const usage=process.resourceUsage();console.log(JSON.stringify({stage:'worker-resource',maxRSSKiB:usage.maxRSS,userCPUTimeMicros:usage.userCPUTime,systemCPUTimeMicros:usage.systemCPUTime}));
 process.exit(0);
}
if(process.argv.includes('--status')){const {seen,invalid}=loadRows();console.log(JSON.stringify(checkpoint(seen,invalid,false),null,2));process.exit(0);}
const nWorkers=Number(arg('workers','2')),batchSize=Number(arg('batch-size','8')),limit=Number(arg('limit-batches','Infinity'));
assert.ok([1,2,3,4].includes(nWorkers)&&Number.isSafeInteger(batchSize)&&batchSize>0&&batchSize<=30&&(limit===Infinity||Number.isSafeInteger(limit)&&limit>0));
const confirmedIdle=process.argv.includes('--confirm-idle-local-release');
const lock=path.join(dir,'coordinator.lock');
if(fs.existsSync(lock))throw Error('Existing coordinator lock: inspect live PID/host before removing stale lock; use --status to read progress.');
if(nWorkers>2){
 const capacity=readHostCapacity(),decision=decideExtraCapacity({workers:nWorkers,confirmedIdle,capacity});
 console.log(JSON.stringify({stage:'capacity',workers:nWorkers,phase:'startup',capacity,decision}));
 if(!decision.allowed)throw Error('Extra-worker guard: '+decision.reason+'; resume with --workers=2 or wait for capacity.');
}
const lease=acquireCoordinatorLease(dir,manifestInfo.mode,HASH);process.on('exit',()=>releaseCoordinatorLease(dir,lease));
// Plan from a fresh committed snapshot only after acquiring the exclusive lease.
// Refuse stale worker markers instead of racing a surviving previous child.
assertNoWorkerMarkers(dir);
const {seen,invalid}=loadRows();assert.equal(invalid.length,0,'invalid/duplicate official rows need investigation');
let requested;
if(isSmoke){requested=smoke.split(',').map(Number);assert.ok(requested.length<=8&&requested.length>0&&new Set(requested).size===requested.length&&requested.every(i=>manifest[i]),'small explicit smoke only');}
else requested=manifest.map(r=>r.index);
const batches=planCareerBatches(manifest,requested,seen,batchSize);
const queue=batches.slice(0,limit),tag=new Date().toISOString().replace(/[:.]/g,'-')+'-'+process.pid;
let cursor=0,errors=0;
async function execute(ids){
 const base=path.join(dir,'batches',manifestInfo.mode+'-'+ids[0]+'-'+tag),input=base+'.indices.json';fs.writeFileSync(input,JSON.stringify({token:lease.token,mode:manifestInfo.mode,manifestHash:HASH,ids})+'\n',{flag:'wx'});
 const fd=fs.openSync(base+'.log','a'),args=['--import','tsx','scripts/audit/run-job-career-phase2.mjs','--worker-file='+input,'--coordinator-token='+lease.token,'--directory='+dir,'--phase1-dir='+phase1];
 if(isSmoke)args.push('--smoke='+smoke,'--watchdog='+arg('watchdog','280'));
 const p=spawn(process.execPath,args,{stdio:['ignore',fd,fd]});
 const code=await new Promise(r=>{p.on('exit',(n,s)=>r(n??s));p.on('error',e=>r(String(e)));});fs.closeSync(fd);
 let resource=null;try{const row=JSON.parse(fs.readFileSync(base+'.log','utf8').trimEnd().split('\n').at(-1));if(row.stage==='worker-resource'&&Number.isFinite(row.maxRSSKiB))resource=row;}catch{}
 const v=loadRows();const report=checkpoint(v.seen,v.invalid);
 if(code!==0||ids.some(i=>!v.seen.has(i))||v.invalid.length){errors++;fs.appendFileSync(path.join(dir,'batch-failures.jsonl'),JSON.stringify({code,ids,missing:ids.filter(i=>!v.seen.has(i)),invalid:v.invalid,log:base+'.log'})+'\n');}
 console.log(JSON.stringify({batch:ids[0],code,processed:report.total.rows,actualEntry:report.total.actualEntry,careerEnded:report.total.careerEnded,annualReceipts:report.total.annualReceipts,officialCareerEnds:report.officialCareerEnds,errors,resource}));
 if(v.invalid.length)cursor=queue.length;
}
await Promise.all(Array.from({length:nWorkers},async(_,slot)=>{
 while(cursor<queue.length){
  if(slot>=2){
   const capacity=readHostCapacity(),decision=decideExtraCapacity({workers:nWorkers,confirmedIdle,phase:'refill',capacity});
   if(!decision.allowed){console.log(JSON.stringify({stage:'extra-slot-retired',slot,capacity,reason:decision.reason}));return;}
  }
  await execute(queue[cursor++]);
 }
}));
const end=loadRows(),final=checkpoint(end.seen,end.invalid);console.log(JSON.stringify({final:final.total,officialProcessed:final.officialProcessed,officialCareerEnds:final.officialCareerEnds,remainingManifestRows:final.remainingManifestRows,invalid:end.invalid.length,errors}));if(errors||end.invalid.length)process.exitCode=1;
