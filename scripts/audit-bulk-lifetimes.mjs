// Standalone audit coordinator, no production engine edits. Exact 15k manifest.
// node --import tsx scripts/audit-bulk-lifetimes.mjs [--directory=...] [--workers=2] [--batch-size=12] [--limit-batches=...]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn,execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {BASE_CATALOG} from '../src/engine/catalog.ts';
import {readHostCapacity,decideExtraCapacity} from './audit-bulk-capacity.mjs';
import {inspectOriginalBatchContexts} from './audit-bulk-context.mjs';
const opt=(name,def)=>process.argv.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3)??def;
const dir=path.resolve(opt('directory','audit/bulk-111'));
const workers=Number(opt('workers','2')),batchSize=Number(opt('batch-size','12')),maxBatches=Number(opt('limit-batches','Infinity'));
assert.ok([1,2,3,4].includes(workers)&&Number.isSafeInteger(batchSize)&&batchSize>0&&batchSize<=50&&(Number.isSafeInteger(maxBatches)&&maxBatches>=0||maxBatches===Infinity));
const pin='fee8dcc98221849ce7cb6f085c46d373c5c57c96';
const tree='488749ad8e4fa1549edbab8a07c9a216be18bce5';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
// The durable GitHub commit and original local pin are byte-identical trees.
// Keep the original label in every manifest/journal after cloud restoration.
const runtimeGit='9850ac19ecae654730c1f0e57d80f39da73759b9';
assert.equal(git('rev-parse',runtimeGit+'^{tree}'),tree);
const actualRuntimeDiff=git('diff','--name-only',runtimeGit,'--','src','public','package.json','package-lock.json','bun.lock');
assert.equal(actualRuntimeDiff,'','runtime source and authored catalog must match pin');
assert.equal(git('ls-files','--others','--exclude-standard','--','src','public'),'','no untracked runtime/catalog files');
const workerHarnessHash=createHash('sha256').update(fs.readFileSync('scripts/check-lifetimes.mjs')).digest('hex');
assert.equal(workerHarnessHash,'31fe3b5581b9a0efe913da1b4c5064d01ea98bb9d36fc3a97f65d9b13ceab1c3','exact original audit worker hash');
const eras=BASE_CATALOG.eras.map(e=>e.id),modes=['casual','standard','hard','survival'],paths=['civilian','force','military','political','criminal','business'];
assert.equal(eras.length,15);
fs.mkdirSync(path.join(dir,'batches'),{recursive:true});
const manifest={version:1,pin,tree,goal:15000,perEra:1000,perEraMode:250,founderStart:1080,seedFormula:'82000+index',ambientSeedFormula:'197000000+index',policy:'definitive/adaptive, ordinary birth, one actual terminal founder; actual engine RNG separate ambient seeded stream per founder',eras,modes,paths,groups:[]};
for(let e=0;e<eras.length;e++)for(let m=0;m<modes.length;m++){
 const indices=[],perPath={};
 // 41 each + four extras rotating by era and mode.
 for(let p=0;p<paths.length;p++){
  const n=41+Number((p-e-m+60)%6<4);perPath[paths[p]]=n;
  for(let k=0;k<n;k++)indices.push(1080+90*(m*42+k)+e*6+p);
 }
 assert.equal(indices.length,250);
 indices.sort((a,b)=>a-b);
 manifest.groups.push({era:eras[e],difficulty:modes[m],perPath,indices});
}
const expected=new Map();
for(const g of manifest.groups)for(const index of g.indices){
 assert.ok(!expected.has(index),'globally unique index');
 expected.set(index,{era:g.era,difficulty:g.difficulty,path:paths[index%6]});
}
assert.equal(expected.size,15000);
const stable=JSON.stringify(manifest,null,2)+'\n',manifestPath=path.join(dir,'manifest.json');
if(fs.existsSync(manifestPath))assert.equal(fs.readFileSync(manifestPath,'utf8'),stable,'manifest must not change while resuming');
else fs.writeFileSync(manifestPath,stable);
const manifestHash=createHash('sha256').update(stable).digest('hex');
const lockPath=path.join(dir,'coordinator.lock');
const confirmedIdle=process.argv.includes('--confirm-idle-local-release');
if(process.argv.includes('--status')){}else{
 // Refuse before creating any new job or touching the active lock.
 if(fs.existsSync(lockPath))throw Error('Existing coordinator lock: inspect live PID before removing stale lock; use --status to read progress.');
 if(workers>2&&maxBatches>0){
  const capacity=readHostCapacity(),decision=decideExtraCapacity({workers,confirmedIdle,capacity});
  console.log(JSON.stringify({stage:'capacity',workers,phase:'startup',capacity,decision}));
  if(!decision.allowed)throw Error('Extra-worker guard: '+decision.reason+'; resume with --workers=2 or wait for capacity.');
 }
 try{fs.writeFileSync(lockPath,JSON.stringify({pid:process.pid,host:os.hostname(),started:new Date().toISOString()}),{flag:'wx'});}catch(e){throw new Error('Existing coordinator lock: inspect live PID before removing stale lock; use --status to read progress. '+e.message);}
 process.on('exit',()=>{try{fs.unlinkSync(lockPath)}catch{}});
}
function scan(){
 const complete=new Map(),invalid=[];
 const entries=fs.readdirSync(path.join(dir,'batches'),{withFileTypes:true}).filter(n=>n.name.endsWith('.jsonl')).sort((a,b)=>a.name.localeCompare(b.name));
 for(const entry of entries){
  const name=entry.name,bname=path.join(dir,'batches',name);
  if(!entry.isFile()){invalid.push({name,reason:'non-regular journal'});continue;}
  let raw;try{raw=fs.readFileSync(bname,'utf8')}catch(e){invalid.push({name,reason:'unreadable journal',detail:String(e.message)});continue;}
  // Only newline-terminated rows are committed. Interrupted tail is never counted.
  const lines=raw.split('\n');if(!raw.endsWith('\n'))lines.pop();
  for(const [j,line] of lines.entries()){
   if(!line.trim())continue;
   let r;try{r=JSON.parse(line)}catch{invalid.push({name,line:j+1,reason:'invalid JSON'});continue;}
   const want=expected.get(r.case);
   const valid=want&&r.era===want.era&&r.difficulty===want.difficulty&&r.path===want.path&&r.pin===pin&&r.seed===82000+r.case&&r.ambientSeed===197000000+r.case&&r.initialAge===0&&r.terminal===true&&r.alive===false&&r.initialOwner===r.finalOwner&&Number.isSafeInteger(r.years)&&r.years>=0&&r.finalAge>=0&&Number.isFinite(r.finalCash)&&Number.isSafeInteger(r.receipts)&&r.receipts>=0&&r.receipts<=r.years&&r.receipts+(r.missingReceipts??0)===r.years&&Array.isArray(r.anomalies);
   if(!valid){invalid.push({name,line:j+1,case:r.case,reason:'invalid terminal manifest row'});continue;}
   if(complete.has(r.case)){invalid.push({name,line:j+1,case:r.case,reason:'duplicate terminal row'});continue;}
   complete.set(r.case,r);
  }
 }
 return {complete,invalid};
}
const median=a=>a.length?(a.sort((x,y)=>x-y)[Math.floor((a.length-1)/2)]+a[Math.ceil((a.length-1)/2)])/2:null;
function knownBlocked(rows){
 const f=path.join(dir,'failures.jsonl');if(!fs.existsSync(f))return [];
 const set=new Set();
 for(const line of fs.readFileSync(f,'utf8').split('\n'))if(line.trim()){
  const a=JSON.parse(line);if(Number.isSafeInteger(a.blockedCase)&&expected.has(a.blockedCase)&&!rows.has(a.blockedCase))set.add(a.blockedCase);
 }
 return [...set].sort((a,b)=>a-b);
}
function summary(rows,invalid,contextRecovery){
 const byEra={},byMode={},byGroup={};
 for(const g of manifest.groups){
  const a=g.indices.flatMap(i=>rows.has(i)?[rows.get(i)]:[]);
  const cell={expected:250,complete:a.length,annualYears:a.reduce((n,r)=>n+r.years,0),receipts:a.reduce((n,r)=>n+r.receipts,0),anomalies:a.reduce((n,r)=>n+r.anomalies.length,0),entered:a.filter(r=>r.entered).length,minorDeaths:a.filter(r=>r.finalAge<18).length,medianFinalCash:median(a.map(r=>r.finalCash)),maxRank:Math.max(0,...a.map(r=>r.highestActualRank??0)),negativeEnds:a.filter(r=>r.finalCash<0).length};
  byGroup[g.era+'/'+g.difficulty]=cell;
  for(const [dict,key,exp] of [[byEra,g.era,1000],[byMode,g.difficulty,3750]]){const z=dict[key]??={expected:exp,complete:0,annualYears:0,receipts:0,anomalies:0};for(const k of ['complete','annualYears','receipts','anomalies'])z[k]+=cell[k];}
 }
 const result={manifestHash,pin,tree,runtimeGit,workerHarnessHash,...(contextRecovery?{contextRecovery}:{}),goal:15000,completed:rows.size,remaining:15000-rows.size,blocked:knownBlocked(rows),annualYears:[...rows.values()].reduce((n,r)=>n+r.years,0),receipts:[...rows.values()].reduce((n,r)=>n+r.receipts,0),anomalies:[...rows.values()].flatMap(r=>r.anomalies.map(a=>({case:r.case,era:r.era,difficulty:r.difficulty,...a}))),invalid,byEra,byMode,byGroup};
 const tmp=path.join(dir,'checkpoint.json.tmp.'+process.pid);if(!process.argv.includes('--status')){fs.writeFileSync(tmp,JSON.stringify(result,null,2)+'\n');fs.renameSync(tmp,path.join(dir,'checkpoint.json'));}
 return result;
}
const readContext=()=>({...inspectOriginalBatchContexts(path.join(dir,'batches'),expected),activeObservation:process.argv.includes('--status')&&fs.existsSync(lockPath)});
let {complete,invalid}=scan();const batchContext=readContext();const begin=summary(complete,invalid,batchContext);
console.log(JSON.stringify({stage:'resume',completed:begin.completed,remaining:begin.remaining,annualYears:begin.annualYears,manifestHash,workerHarnessHash,contextRequiresRecovery:batchContext.requiresRecovery,invalid:invalid.length}));
if(process.argv.includes('--status')){console.log(JSON.stringify(begin,null,2));process.exit(0);}
assert.equal(invalid.length,0,'inspect invalid/duplicate checkpoint rows before continuing');
assert.equal(batchContext.requiresRecovery,false,'incomplete original batch context: preserve original order and recover explicitly, never repartition');
const planned=[],blocked=new Set(process.argv.includes('--retry-blocked')?[]:knownBlocked(complete));
for(let round=0;;round++){
 let added=0;
 for(const g of modes.flatMap((_,m)=>eras.map((era,e)=>manifest.groups[e*4+((m+e+round)%4)]))){
  const remaining=g.indices.filter(i=>!complete.has(i)&&!blocked.has(i)),indices=remaining.slice(round*batchSize,(round+1)*batchSize);
  if(indices.length){planned.push({era:g.era,difficulty:g.difficulty,indices});added++;}
 }
 if(!added)break;
}
const allPlanned=planned.flatMap(job=>job.indices);
assert.equal(new Set(allPlanned).size,allPlanned.length,'overlapping planned founder keys');
assert.ok(allPlanned.every(i=>expected.has(i)&&!complete.has(i)&&!blocked.has(i)),'planned only exact uncommitted keys');
const queue=planned.slice(0,maxBatches),attemptTag=new Date().toISOString().replace(/[:.]/g,'-')+'-'+process.pid;
let cursor=0,failed=0,done=0;
async function run(job){
 const base=path.join(dir,'batches',job.era+'-'+job.difficulty+'-'+job.indices[0]+'-'+attemptTag);
 const input=base+'.indices.json',journal=base+'.jsonl',log=base+'.log';
 fs.writeFileSync(input,JSON.stringify(job.indices)+'\n');
 const fd=fs.openSync(log,'a');
 const proc=spawn(process.execPath,['--import','tsx','scripts/check-lifetimes.mjs','0','0','--definitive','--work-policy=adaptive','--difficulty='+job.difficulty,'--seed-ambient','--indices-file='+input,'--audit-journal='+journal,'--audit-pin='+pin,'--audit-resource'],{stdio:['ignore',fd,fd]});
 const code=await new Promise(resolve=>{proc.on('error',e=>resolve('spawn error '+e.message));proc.on('exit',(n,s)=>resolve(n??s));});
 fs.closeSync(fd);
 // Actual child peak RSS is observation only. On Linux resourceUsage.maxRSS
 // reports KiB. Older or interrupted logs may have no measurement.
 let resource=null;try{const last=fs.readFileSync(log,'utf8').trimEnd().split('\n').at(-1),r=JSON.parse(last);if(r.stage==='worker-resource'&&Number.isFinite(r.maxRSSKiB))resource=r;}catch{}
 // Revalidate exact global set; a partial batch only counts completed valid rows.
 const latest=scan();complete=latest.complete;invalid=latest.invalid;
 const still=job.indices.filter(i=>!complete.has(i));
 const status=summary(complete,invalid);
 if(code!==0||still.length||invalid.length){
  failed++;fs.appendFileSync(path.join(dir,'failures.jsonl'),JSON.stringify({base:path.basename(base),code,expected:job.indices,remaining:still,blockedCase:code!==0?still[0]??null:null,invalid,log:path.basename(log),terminalCount:job.indices.length-still.length})+'\n');
  summary(complete,invalid);
 }else done++;
 console.log(JSON.stringify({stage:'batch',era:job.era,difficulty:job.difficulty,exit:code,requested:job.indices.length,committed:job.indices.length-still.length,total:status.completed,annualYears:status.annualYears,failed,done,resource}));
 if(invalid.length||code!==0||still.length)cursor=queue.length;
}
await Promise.all(Array.from({length:workers},async(_,slot)=>{
 while(cursor<queue.length){
  if(slot>=2){
   const capacity=readHostCapacity(),decision=decideExtraCapacity({workers,confirmedIdle,phase:'refill',capacity});
   if(!decision.allowed){
    // Retire this optional slot after its prior completed batch. The default
    // two workers drain the remaining disjoint queue; never kill active work.
    console.log(JSON.stringify({stage:'extra-slot-retired',slot,capacity,reason:decision.reason}));
    return;
   }
  }
  const job=queue[cursor++];await run(job);
 }
}));
const end=scan(),endContext=readContext(),report=summary(end.complete,end.invalid,endContext);
console.log(JSON.stringify({stage:'end',completed:report.completed,remaining:report.remaining,annualYears:report.annualYears,receipts:report.receipts,failedBatches:failed,anomalies:report.anomalies.length,invalid:report.invalid.length,contextRequiresRecovery:endContext.requiresRecovery,workerHarnessHash}));
if(failed||report.invalid.length||endContext.requiresRecovery)process.exitCode=1;
