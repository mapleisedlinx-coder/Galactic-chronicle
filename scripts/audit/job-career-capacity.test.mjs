// No official gameplay, no manifest writes or worker launch.
import assert from 'node:assert/strict';
import test from 'node:test';
import {decideExtraCapacity,readHostCapacity,MEMORY_PER_WORKER,MEMORY_RESERVE} from './job-career-capacity.mjs';
const G=1024**3;
const host={cpu:9,memoryAvailable:6.2*G,load1:3.3};
test('two-worker default is unchanged and extra fan-out requires explicit operator confirmation',()=>{
 assert.equal(decideExtraCapacity({workers:2}).allowed,true);
 assert.equal(decideExtraCapacity({workers:4,capacity:host}).allowed,false);
 assert.equal(decideExtraCapacity({workers:5,confirmedIdle:true,capacity:host}).allowed,false);
});
test('actual-like idle capacity can allow three and four; startup reserves worker memory and CPU',()=>{
 for(const workers of [3,4])assert.equal(decideExtraCapacity({workers,confirmedIdle:true,capacity:host}).allowed,true);
 assert.equal(decideExtraCapacity({workers:4,confirmedIdle:true,capacity:{...host,cpu:5}}).allowed,false);
 assert.equal(decideExtraCapacity({workers:4,confirmedIdle:true,capacity:{...host,memoryAvailable:MEMORY_RESERVE+4*MEMORY_PER_WORKER-1}}).allowed,false);
 assert.equal(decideExtraCapacity({workers:4,confirmedIdle:true,capacity:{...host,load1:4.01}}).allowed,false);
 assert.equal(decideExtraCapacity({workers:3,confirmedIdle:true,capacity:{...host,load1:5.01}}).allowed,false);
});
test('refill can retire only an optional slot under pressure and rejects unknown capacity',()=>{
 const ok={workers:4,confirmedIdle:true,phase:'refill',capacity:{...host,memoryAvailable:2.6*G,load1:5.8}};
 assert.equal(decideExtraCapacity(ok).allowed,true);
 assert.equal(decideExtraCapacity({...ok,capacity:{...ok.capacity,memoryAvailable:2.49*G}}).allowed,false);
 assert.equal(decideExtraCapacity({...ok,capacity:{...ok.capacity,load1:8.01}}).allowed,false);
 assert.equal(decideExtraCapacity({workers:3,confirmedIdle:true,capacity:{}}).allowed,false);
});
test('read-only actual host snapshot has finite metrics; never starts worker',()=>{
 const c=readHostCapacity();
 assert.ok(c.cpu>=1&&Number.isFinite(c.memoryAvailable)&&c.memoryAvailable>=0&&Number.isFinite(c.load1));
 console.log(JSON.stringify({capacity:c,three:decideExtraCapacity({workers:3,confirmedIdle:true,capacity:c}),four:decideExtraCapacity({workers:4,confirmedIdle:true,capacity:c})}));
});
