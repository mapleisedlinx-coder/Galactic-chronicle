// Conservative optional fan-out guard, audit only. The default two workers do
// not depend on host metrics. The operator must explicitly confirm that no
// heavy local release/testing process is running; sandbox-visible process
// lists cannot establish that independently.
import os from 'node:os';
import fs from 'node:fs';
const GiB=1024**3;
export const MEMORY_PER_WORKER=GiB;
export const MEMORY_RESERVE=1.5*GiB;
export function readHostCapacity(){
 const cpu=typeof os.availableParallelism==='function'?os.availableParallelism():os.cpus().length;
 let memoryAvailable=os.freemem();
 try{
  const m=fs.readFileSync('/proc/meminfo','utf8').match(/^MemAvailable:\s+(\d+)\s+kB/m);
  if(m)memoryAvailable=Number(m[1])*1024;
 }catch{}
 const constrained=process.constrainedMemory?.()??0;
 const runtimeAvailable=process.availableMemory?.()??0;
 if(constrained>0&&runtimeAvailable>=0)memoryAvailable=Math.min(memoryAvailable,runtimeAvailable);
 const load=os.loadavg();
 return {cpu,memoryAvailable,totalMemory:os.totalmem(),constrainedMemory:constrained||null,load1:load[0],load5:load[1],load15:load[2]};
}
/** Startup requires sufficient free headroom for the entire requested worker
 * pool and two CPUs outside it. In-run checks are made only before launching
 * an additional worker's next batch (other active workers already own RAM).
 * No existing worker is stopped or killed if pressure changes. */
export function decideExtraCapacity({workers,confirmedIdle=false,phase='startup',capacity}){
 if(!Number.isSafeInteger(workers)||workers<1||workers>4)return {allowed:false,reason:'workers must be 1–4'};
 if(workers<=2)return {allowed:true,reason:'default bounded worker count'};
 if(!confirmedIdle)return {allowed:false,reason:'3–4 workers require --confirm-idle-local-release; do not use during heavy local tests/builds'};
 const {cpu,memoryAvailable,load1}=capacity??{};
 if(!Number.isFinite(cpu)||!Number.isFinite(memoryAvailable)||!Number.isFinite(load1)||load1<0)return {allowed:false,reason:'host capacity unavailable'};
 if(cpu<workers+2)return {allowed:false,reason:'insufficient CPU parallelism with two reserved CPUs'};
 const startup=phase==='startup';
 const minMemory=MEMORY_RESERVE+MEMORY_PER_WORKER*(startup?workers:1);
 if(memoryAvailable<minMemory)return {allowed:false,reason:`available RAM below ${(minMemory/GiB).toFixed(1)} GiB conservative headroom`};
 const maxLoad=startup?Math.max(1,cpu-workers-1):Math.max(1,cpu-1);
 if(load1>maxLoad)return {allowed:false,reason:`one-minute host load exceeds ${maxLoad.toFixed(1)} headroom threshold`};
 return {allowed:true,reason:'measured CPU/RAM headroom and explicit idle-local-release confirmation'};
}
