// Run real seeded fresh lifetimes with explicit era/path stratification.
// Usage: npm run playtest -- [count] [workers] [optional-report-file]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';

const count=Number(process.argv[2]??1000);
const workers=Math.min(count,Number(process.argv[3]??Math.min(6,availableParallelism())));
const difficulty=process.argv.find(a=>a.startsWith('--difficulty='))?.split('=')[1]??'standard';
assert.ok(['casual','standard','hard','survival'].includes(difficulty),'valid difficulty');
const workPolicy=process.argv.find(a=>a.startsWith('--work-policy='))?.split('=')[1]??'adaptive';
assert.ok(['adaptive','fixed','passive'].includes(workPolicy),'valid work policy');
assert.ok(Number.isSafeInteger(count)&&count>0&&Number.isSafeInteger(workers)&&workers>0,'count/workers must be positive integers');
function run(start,size) {
  return new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['--import','tsx','scripts/check-lifetimes.mjs',String(size),String(start),'--definitive','--difficulty='+difficulty,'--work-policy='+workPolicy],{stdio:['ignore','pipe','pipe']});
    let pending='',last=null,stderr='';
    child.stdout.setEncoding('utf8').on('data',chunk=>{
      pending+=chunk;const lines=pending.split('\n');pending=lines.pop()??'';
      for(const line of lines){try{last=JSON.parse(line);console.log(`Shard ${start}: ${last.lives}/${size} lives complete`);}catch{}}
    });
    child.stderr.setEncoding('utf8').on('data',chunk=>{stderr=(stderr+chunk).slice(-16000);});
    child.once('error',reject);
    child.once('close',code=>{
      if(code||last?.lives!==size){reject(new Error(`Shard ${start} failed (code ${code}): ${stderr}`));return;}
      resolve(last);
    });
  });
}
const size=Math.ceil(count/workers);
const ranges=Array.from({length:workers},(_,i)=>[i*size,Math.min(size,count-i*size)]).filter(([,n])=>n>0);
const results=await Promise.all(ranges.map(([start,n])=>run(start,n)));
function merge(target,source){
  for(const [k,v] of Object.entries(source)){
    if(typeof v==='number')target[k]=(target[k]??0)+v;
    else if(v&&typeof v==='object')merge(target[k]??={},v);
  }
  return target;
}
const summary=results.reduce(merge,{});
if(difficulty!=='standard')summary.difficulty=difficulty;
if(workPolicy!=='adaptive')summary.workPolicy=workPolicy;
assert.equal(summary.lives,count,'all requested lives must finish');
if(count>=1000){
  assert.equal(Object.keys(summary.matrix).length,90,'every era/path combination');
  for(const [key,cell] of Object.entries(summary.matrix)){
    assert.equal(cell.completed,cell.started,key+' completion');
    assert.ok(cell.entered>0,key+' actual entry');
  }
}
const body=JSON.stringify(summary,null,2)+'\n';
if(process.argv[4])await writeFile(process.argv[4],body);
console.log(body);
