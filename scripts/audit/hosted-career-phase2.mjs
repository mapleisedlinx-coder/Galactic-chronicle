// Audit-only hosted wrapper checks, no runtime code changes.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const DIR='audit/job-career-phase2';
const SOURCE='fee8dcc98221849ce7cb6f085c46d373c5c57c96';
const TREE='488749ad8e4fa1549edbab8a07c9a216be18bce5';
const MANIFEST='73bb2ab7e8daef25a874ea71567b3876adb0478539e754e8ceb69cebe834b885';
const FOUNDERS='4481b35cfb5c69c6898edca0817b3b6bea41df00e7ae178b6f1e95a15b98c774';
const hex64=/^[a-f0-9]{64}$/;
const hex40=/^[a-f0-9]{40}$/;
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const hash=x=>createHash('sha256').update(x).digest('hex');
const integer=(x,min=0)=>assert.ok(Number.isSafeInteger(x)&&x>=min);
const write=(file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n',{flag:'wx'});
function founderStatus(q){
 assert.equal(q.manifestHash,FOUNDERS); assert.equal(q.pin,SOURCE); assert.equal(q.tree,TREE);
 assert.equal(q.workerHarnessHash,'31fe3b5581b9a0efe913da1b4c5064d01ea98bb9d36fc3a97f65d9b13ceab1c3');
 assert.equal(q.goal,15000); assert.equal(q.completed,15000); assert.equal(q.remaining,0);
 assert.equal(q.invalid.length,0); assert.equal(q.blocked.length,0);
 integer(q.annualYears); integer(q.receipts); assert.equal(q.receipts,q.annualYears,'every founder year has a reconciled receipt');
 assert.ok(Array.isArray(q.anomalies)); assert.equal(q.anomalies.length,0,'unresolved recorded founder anomaly');
 const c=q.contextRecovery; assert.equal(c.activeObservation,false); assert.equal(c.requiresRecovery,false);
 assert.equal(c.incompleteBatches,0); assert.equal(c.inputFiles,c.completeBatches);
 assert.equal(c.journalFiles,c.completeBatches); assert.equal(c.claimedKeys,15000); assert.equal(c.terminalRowsChecked,15000);
 for(const [obj,size,expected] of [[q.byEra,15,1000],[q.byMode,4,3750],[q.byGroup,60,250]]){
  assert.equal(Object.keys(obj).length,size);
  for(const value of Object.values(obj))assert.equal(value.complete,expected);
 }
 return {completed:q.completed,annualYears:q.annualYears,receipts:q.receipts,anomalies:q.anomalies.length,closedBatches:c.completeBatches};
}
function careerStatus(q,mode='official'){
 assert.equal(q.version,2); assert.equal(q.mode,mode); assert.equal(q.source,SOURCE); assert.equal(q.tree,TREE);
 assert.equal(q.manifestHash,MANIFEST); assert.equal(q.requestedRows,12652); assert.equal(q.phase1ManifestHash,mode==='official'?FOUNDERS:null);
 assert.equal(q.contextVersion,1); assert.ok(hex64.test(q.protocolHash)); assert.ok(hex64.test(q.orderedBatchPlanHash));
 assert.equal(q.watchdog,280); assert.equal(q.batchSize,mode==='official'?16:1);
 assert.equal(q.orderedBatches,mode==='official'?797:1);
 assert.equal(q.contextObservation.coordinatorLockPresent,false); assert.equal(q.contextObservation.workerMarkersObserved,0);
 assert.equal(q.contextObservation.ordinaryResumeReady,true); assert.equal(q.partialOrderedContexts.length,0); assert.equal(q.invalid.length,0);
 const t=q.total; for(const k of ['rows','actualEntry','careerEnded','firstAppointmentEnded','entryIneligible','blocked','censored','error','annualReceipts'])integer(t[k]);
 assert.equal(t.rows,t.careerEnded+t.entryIneligible+t.blocked+t.censored+t.error);
 assert.ok(t.rows<=12652); assert.ok(q.reasonCounts&&typeof q.reasonCounts==='object'&&!Array.isArray(q.reasonCounts));
 const reasonTotals=Object.values(q.reasonCounts); reasonTotals.forEach(x=>integer(x,1)); assert.equal(reasonTotals.reduce((a,b)=>a+b,0),t.rows);
 assert.ok(t.careerEnded<=t.firstAppointmentEnded&&t.firstAppointmentEnded<=t.actualEntry&&t.actualEntry<=t.rows);
 if(mode==='official'){
  assert.equal(q.officialProcessed,t.rows); assert.equal(q.officialCareerEnds,t.careerEnded);
  assert.equal(q.remainingManifestRows,12652-q.officialProcessed);
 }else{
  assert.equal(q.officialProcessed,0); assert.equal(q.officialCareerEnds,0); assert.equal(q.remainingManifestRows,12652);
 }
 integer(q.completedOrderedBatches); assert.ok(q.completedOrderedBatches<=q.orderedBatches);
 if(q.officialProcessed===12652){assert.equal(q.completedOrderedBatches,797);assert.equal(q.remainingManifestRows,0);}
 if(mode==='non-counting-smoke'){
  assert.deepEqual(t,{rows:1,actualEntry:1,careerEnded:1,firstAppointmentEnded:1,entryIneligible:0,blocked:0,censored:0,error:0,annualReceipts:3});
  assert.deepEqual(q.reasonCounts,{'era-closure':1}); assert.equal(q.completedOrderedBatches,1);
 }
 return q;
}
function fingerprint(q){
 return Object.fromEntries(['version','mode','source','tree','manifestHash','phase1ManifestHash','requestedRows','contextVersion','protocolHash','watchdog','batchSize','orderedBatchPlanHash','orderedBatches'].map(k=>[k,q[k]]));
}
function readSmoke(dir,status){
 const q=careerStatus(read(status),'non-counting-smoke');comparePlan(q,dir);
 const files=fs.readdirSync(dir+'/batches').filter(x=>x.endsWith('.jsonl'));
 assert.equal(files.length,1);
 const raw=fs.readFileSync(dir+'/batches/'+files[0]);
 assert.equal(raw.at(-1),10);
 const row=JSON.parse(raw.toString('utf8'));
 assert.equal(row.schemaVersion,2);assert.equal(row.source,SOURCE);assert.equal(row.auditMode,'non-counting-smoke');assert.equal(row.manifestHash,MANIFEST);
 assert.equal(row.index,1642);assert.equal(row.actualEntry,true);assert.equal(row.status,'career-ended');assert.equal(row.reason,'era-closure');
 assert.ok(row.firstAppointmentEnd&&row.careerEnd);assert.equal(row.careerEnd.reason,'era-closure');
 assert.equal(row.auditBatch.version,1);assert.equal(row.auditBatch.planHash,q.orderedBatchPlanHash);assert.equal(row.auditBatch.batchOrdinal,0);assert.equal(row.auditBatch.rowOrdinal,0);
 assert.equal(row.actualYears,3);assert.equal(row.annualReceipts,3);
 const {elapsedMs,...semantic}=row;assert.ok(Number.isFinite(elapsedMs)&&elapsedMs>=0);
 return {sha256:hash(raw),elapsedMs,semantic};
}
function comparePlan(q,dir=DIR){
 const execution=read(dir+'/execution.json');
 const {orderedBatches:_,...expected}=fingerprint(q);
 assert.deepEqual(execution,expected,'execution metadata changed');
 const raw=fs.readFileSync(dir+'/ordered-batch-plan.json');
 assert.equal(hash(raw),q.orderedBatchPlanHash,'frozen ordered plan bytes changed');
 const plan=JSON.parse(raw);
 const official=q.mode==='official', expectedRows=official?12652:1;
 assert.equal(plan.batches.length,official?797:1);assert.equal(plan.requested.length,expectedRows);
 assert.equal(new Set(plan.batches.flatMap(x=>x.ids)).size,expectedRows);
 if(!official)assert.deepEqual(plan.requested,[1642]);
}
const [cmd,...args]=process.argv.slice(2);
if(cmd==='trigger'){
 const t=read(args[0]);assert.ok(hex40.test(t.foundersSha));assert.ok(typeof t.nonce==='string'&&t.nonce.length>0);
 assert.deepEqual(Object.keys(t).sort(),['foundersSha','nonce']);
 console.log(t.foundersSha);
}else if(cmd==='founders'){
 console.log(JSON.stringify(founderStatus(read(args[0]))));
}else if(cmd==='preflight'){
 const [status,founder,founderSha,smokeA,statusA,smokeB,statusB,proofFile,repeatFile]=args;
 assert.ok(hex40.test(founderSha));
 const q=careerStatus(read(status)), f=founderStatus(read(founder));
 const a=readSmoke(smokeA,statusA),b=readSmoke(smokeB,statusB);
 assert.deepEqual(a.semantic,b.semantic,'same-context hosted smoke semantic mismatch');
 const stable={schemaVersion:1,founderSha,founders:f,phase2Base:'e70d83fbaacdb84a020ff7659a61fa10b1fb7576',node:process.version,v8:process.versions.v8,bun:'1.5.0',fingerprint:fingerprint(q),smokeSemanticSha256:hash(JSON.stringify(a.semantic)),smokeSemanticRow:a.semantic};
 assert.equal(process.version,'v24.24.0');
 if(fs.existsSync(proofFile)){assert.deepEqual(read(proofFile),stable,'preflight source/runtime/ordered plan or smoke semantic evidence changed');}
 else{
  assert.equal(q.officialProcessed,0,'prior official rows without immutable preflight proof');
  for(const name of ['execution.json','ordered-batch-plan.json','checkpoint.json'])assert.ok(!fs.existsSync(DIR+'/'+name),'fresh phase2 already initialized');
  write(proofFile,stable);
 }
 if(q.officialProcessed>0)comparePlan(q);
 const proof={source:process.env.GITHUB_SHA,run:process.env.GITHUB_RUN_ID,attempt:process.env.GITHUB_RUN_ATTEMPT,officialProcessedAtPreflight:q.officialProcessed,nonCounting:true,smokeRows:2,officialSmokeCount:0,originalSmokeSha256:a.sha256,repeatedSmokeSha256:b.sha256,elapsedMs:[a.elapsedMs,b.elapsedMs],semanticSha256:stable.smokeSemanticSha256,exactSemanticMatch:true};
 write(repeatFile,proof);console.log(JSON.stringify(proof));
}else if(cmd==='status'){
 const q=careerStatus(read(args[0]));const proof=read(args[1]);
 assert.deepEqual(fingerprint(q),proof.fingerprint);
 if(q.officialProcessed>0)comparePlan(q);
 console.log(JSON.stringify({processed:q.officialProcessed,entered:q.total.actualEntry,careerEnded:q.officialCareerEnds,firstAppointmentEnded:q.total.firstAppointmentEnded,entryIneligible:q.total.entryIneligible,blocked:q.total.blocked,censored:q.total.censored,error:q.total.error,annualReceipts:q.total.annualReceipts,closedBatches:q.completedOrderedBatches,remaining:q.remainingManifestRows}));
}else if(cmd==='staged'){
 const [kind,repeatFile]=args;
 const rows=execFileSync('git',['diff','--cached','--name-status','-z'],{encoding:'utf8'}).split('\0'); assert.equal(rows.pop(),'');
 let checkpoint=0,add=0,proof=0,repeat=0,execution=0,plan=0;
 assert.equal(rows.length%2,0);
 const prior=(name)=>{try{execFileSync('git',['cat-file','-e','HEAD:'+DIR+'/'+name],{stdio:'ignore'});return true;}catch{return false;}};
 for(let i=0;i<rows.length;i+=2){
  const [status,file]=rows.slice(i,i+2);assert.ok(status==='A'||status==='M','only append-only additions or checkpoint update allowed');
  if(kind==='preflight'){
   assert.equal(status,'A');
   if(file===DIR+'/hosted-preflight.json'){proof++;continue;}
   if(file===repeatFile){repeat++;continue;}
  }else if(kind==='epoch'){
   if(file===DIR+'/checkpoint.json'){checkpoint++;continue;}
   if(status==='A'&&file===DIR+'/execution.json'){execution++;continue;}
   if(status==='A'&&file===DIR+'/ordered-batch-plan.json'){plan++;continue;}
   if(status==='A'&&/^audit\/job-career-phase2\/batches\/official-b\d+-[a-f0-9]{16}\.(indices\.json|jsonl|done\.json|jsonl\.failure-\d+\.json)$/.test(file)){add++;continue;}
  }
  throw Error('unexpected staged path '+status+' '+file);
 }
 if(kind==='preflight'){assert.equal(repeat,1);assert.ok(proof===0||proof===1);}
 else{assert.equal(checkpoint,1);assert.ok(add>0);assert.equal(execution,prior('execution.json')?0:1);assert.equal(plan,prior('ordered-batch-plan.json')?0:1);}
}else{throw Error('unknown hosted audit helper command');}
