// Audit coordination only, not a security boundary against someone editing local files.
// A spawned worker may commit rows only under its current parent coordinator lease.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
const lockPath=dir=>path.join(dir,'coordinator.lock');
const tokenPattern=/^[a-f0-9]{64}$/;
export function acquireCoordinatorLease(dir,mode,hash){
 const lease={pid:process.pid,host:os.hostname(),started:new Date().toISOString(),token:randomBytes(32).toString('hex'),mode,manifestHash:hash};
 fs.writeFileSync(lockPath(dir),JSON.stringify(lease),{flag:'wx'});return lease;
}
export function releaseCoordinatorLease(dir,lease){
 try{const current=JSON.parse(fs.readFileSync(lockPath(dir),'utf8'));if(current.token===lease.token&&current.pid===lease.pid&&current.host===lease.host)fs.unlinkSync(lockPath(dir));}catch{}
}
export function assertCoordinatorLease(dir,token,mode,hash,parentPid=process.ppid){
 assert.ok(typeof token==='string'&&tokenPattern.test(token),'worker requires a coordinator token');
 const lease=JSON.parse(fs.readFileSync(lockPath(dir),'utf8'));
 assert.ok(lease.token===token&&lease.mode===mode&&lease.manifestHash===hash&&lease.host===os.hostname(),'worker coordinator lease mismatch');
 assert.ok(Number.isSafeInteger(lease.pid)&&lease.pid>1&&lease.pid===parentPid,'worker is not a child of the active coordinator');
 try{process.kill(lease.pid,0);}catch{throw Error('worker coordinator parent is no longer active');}
 return lease;
}
export function readWorkerBatch(dir,input,token,mode,hash,manifest){
 assertCoordinatorLease(dir,token,mode,hash);
 const realInput=fs.realpathSync(input),realBatches=fs.realpathSync(path.join(dir,'batches'));
 assert.ok(path.dirname(realInput)===realBatches&&path.basename(realInput).startsWith(mode+'-')&&realInput.endsWith('.indices.json'),'worker batch must be inside the exact audit directory and mode');
 const batch=JSON.parse(fs.readFileSync(realInput,'utf8'));
 assert.ok(batch.token===token&&batch.mode===mode&&batch.manifestHash===hash,'worker batch lease mismatch');
 const ids=batch.ids;
 assert.ok(Array.isArray(ids)&&ids.length>0&&ids.length<=30&&new Set(ids).size===ids.length&&ids.every(i=>Number.isSafeInteger(i)&&manifest[i]?.index===i),'invalid worker manifest keys');
 assert.ok(ids.every(i=>manifest[i].eraId===manifest[ids[0]].eraId),'worker batch must contain one origin era');
 return {ids,journal:realInput.replace(/\.indices\.json$/,'.jsonl')};
}
/** The marker exists before any journal write. A new coordinator refuses to
 * plan while an old child could still be active, even if a stale lock was
 * manually removed. A killed worker's marker needs explicit inspection. */
export function acquireWorkerMarker(dir,journal,token,mode,hash){
 assertCoordinatorLease(dir,token,mode,hash);
 const marker=journal+'.worker.json',record={pid:process.pid,host:os.hostname(),parentPid:process.ppid,token,mode,manifestHash:hash,journal:path.basename(journal)};
 fs.writeFileSync(marker,JSON.stringify(record),{flag:'wx'});
 return {marker,record};
}
export function releaseWorkerMarker({marker,record}){
 try{const current=JSON.parse(fs.readFileSync(marker,'utf8'));if(current.token===record.token&&current.pid===record.pid&&current.host===record.host)fs.unlinkSync(marker);}catch{}
}
export function assertNoWorkerMarkers(dir){
 const markers=fs.readdirSync(path.join(dir,'batches')).filter(f=>f.endsWith('.jsonl.worker.json'));
 assert.equal(markers.length,0,'Existing worker marker(s): inspect parent/worker PID, host and journal before removing stale markers: '+markers.join(', '));
}
