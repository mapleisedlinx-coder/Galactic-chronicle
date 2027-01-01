// No production game or official careers. Spawn only a tiny audit-lease test child.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {acquireCoordinatorLease,releaseCoordinatorLease,assertCoordinatorLease,assertNoWorkerMarkers} from './job-career-lease.mjs';
import {validFounderRow} from './job-career-founder-gate.mjs';
const mode='official',hash='fixture-manifest-sha',pin='fixture-pinned-source';
const manifest=[{index:0,eraId:'era-a'},{index:1,eraId:'era-a'},{index:2,eraId:'era-b'}];
const moduleUrl=new URL('./job-career-lease.mjs',import.meta.url).href;
const code=`import fs from 'node:fs'; import {readWorkerBatch,assertCoordinatorLease,acquireWorkerMarker,releaseWorkerMarker} from ${JSON.stringify(moduleUrl)}; const {dir,input,token,mode,hash,manifest}=JSON.parse(process.argv[1]);const batch=readWorkerBatch(dir,input,token,mode,hash,manifest);const marker=acquireWorkerMarker(dir,batch.journal,token,mode,hash);let fd;try{assertCoordinatorLease(dir,token,mode,hash);fd=fs.openSync(batch.journal,'wx');assertCoordinatorLease(dir,token,mode,hash);fs.writeFileSync(fd,JSON.stringify({fixture:true,indices:batch.ids})+'\\n');}finally{if(fd!==undefined)fs.closeSync(fd);releaseWorkerMarker(marker);}`;
function child(dir,input,token,m=mode,h=hash){return spawnSync(process.execPath,['--input-type=module','-e',code,JSON.stringify({dir,input,token,mode:m,hash:h,manifest})],{encoding:'utf8'});}
function fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gc-job-lease-test-'));fs.mkdirSync(path.join(dir,'batches'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;}
function writeBatch(dir,lease,name='official-0-fixture.indices.json',ids=[0,1],where='batches'){
 const p=path.join(dir,where,name);fs.writeFileSync(p,JSON.stringify({token:lease.token,mode:lease.mode,manifestHash:lease.manifestHash,ids})+'\n',{flag:'wx'});return p;
}
test('actual spawned child commits only its active exact batch once; duplicate and foreign token deny',t=>{
 const dir=fixture(t),lease=acquireCoordinatorLease(dir,mode,hash);const input=writeBatch(dir,lease);
 assert.throws(()=>acquireCoordinatorLease(dir,mode,hash),/EEXIST/);
 const wrong=child(dir,input,'f'.repeat(64));assert.notEqual(wrong.status,0);assert.match(wrong.stderr,/lease mismatch/);
 const ok=child(dir,input,lease.token);assert.equal(ok.status,0,ok.stderr);const journal=input.replace(/\.indices\.json$/,'.jsonl');
 assert.equal(fs.readFileSync(journal,'utf8'),'{"fixture":true,"indices":[0,1]}\n');assertNoWorkerMarkers(dir);
 const duplicate=child(dir,input,lease.token);assert.notEqual(duplicate.status,0);assert.match(duplicate.stderr,/EEXIST/);assert.equal(fs.readFileSync(journal,'utf8'),'{"fixture":true,"indices":[0,1]}\n');
 const outside=writeBatch(dir,lease,'official-0-outside.indices.json',[0],'.');assert.notEqual(child(dir,outside,lease.token).status,0);
 const mixed=writeBatch(dir,lease,'official-0-mixed.indices.json',[0,2]);assert.notEqual(child(dir,mixed,lease.token).status,0);
 assert.notEqual(child(dir,input,lease.token,'non-counting-smoke').status,0);
 assert.throws(()=>assertCoordinatorLease(dir,lease.token,mode,hash,process.pid+1),/not a child/);
 releaseCoordinatorLease(dir,lease);assert.equal(fs.existsSync(path.join(dir,'coordinator.lock')),false);
});
test('stale worker cannot append after coordinator lease replacement; old cleanup never removes new lock',t=>{
 const dir=fixture(t),old=acquireCoordinatorLease(dir,mode,hash),input=writeBatch(dir,old);releaseCoordinatorLease(dir,old);
 const current=acquireCoordinatorLease(dir,mode,hash);assert.notEqual(current.token,old.token);
 const denied=child(dir,input,old.token);assert.notEqual(denied.status,0);assert.match(denied.stderr,/lease mismatch/);
 assert.equal(fs.existsSync(input.replace(/\.indices\.json$/,'.jsonl')),false);
 // Production rechecks this exact guard immediately before every terminal append.
 assert.throws(()=>assertCoordinatorLease(dir,old.token,mode,hash,process.pid),/lease mismatch/);
 assert.equal(assertCoordinatorLease(dir,current.token,mode,hash,process.pid).token,current.token);
 releaseCoordinatorLease(dir,old);assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'coordinator.lock'),'utf8')).token,current.token);
 const orphanMarker=path.join(dir,'batches','official-0-orphan.jsonl.worker.json');fs.writeFileSync(orphanMarker,JSON.stringify({token:old.token,pid:999999}));
 assert.throws(()=>assertNoWorkerMarkers(dir),/Existing worker marker/);
 // Operator would inspect/resolve a stale marker; test fixture is known synthetic.
 fs.unlinkSync(orphanMarker);assertNoWorkerMarkers(dir);
 releaseCoordinatorLease(dir,current);
});
test('phase-one strict founder gate rejects duplicate owners, wrong terminal statuses and incoherent receipts',()=>{
 const expected={era:'era-a',difficulty:'standard',path:'civilian'};const base={...expected,case:23,pin,seed:82023,ambientSeed:197000023,initialAge:0,workPolicy:'adaptive',finalAge:75,finalYear:-3000,years:75,annualRecords:75,receipts:75,missingReceipts:0,finalCash:-42,terminal:true,alive:false,initialOwner:'founder_23',finalOwner:'founder_23',anomalies:[]};
 const good=(r,rows=new Set(),owners=new Set())=>validFounderRow(r,expected,pin,rows,owners);
 assert.equal(good(base),true);assert.equal(good({...base,receipts:74,missingReceipts:1,anomalies:[{kind:'actual missing receipt'}]}),true);
 for(const candidate of [{...base,terminal:1},{...base,alive:0},{...base,initialOwner:'',finalOwner:''},{...base,initialOwner:' ',finalOwner:' '},{...base,finalOwner:'other'},{...base,finalAge:76},{...base,workPolicy:'fixed'},{...base,annualRecords:74},{...base,finalYear:NaN},{...base,years:75.5},{...base,receipts:74},{...base,receipts:76,missingReceipts:-1},{...base,missingReceipts:null},{...base,finalCash:Infinity},{...base,ambientSeed:999},{...base,anomalies:null}])assert.equal(good(candidate),false,JSON.stringify(candidate));
 assert.equal(good(base,new Set([23])),false);assert.equal(good(base,new Set(),new Set(['founder_23'])),false);
});
