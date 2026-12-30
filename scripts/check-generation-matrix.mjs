// Run full actual child lifetimes using stratified, seeded founder profiles.
// Usage: node scripts/check-generation-matrix.mjs [founders=90] [generations=3] [workers=3] [optional-json] [start-index=0]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
const count=Number(process.argv[2]??90), generations=Number(process.argv[3]??3), workers=Math.min(count,Number(process.argv[4]??3));
assert.ok(Number.isSafeInteger(count)&&count>=1&&Number.isSafeInteger(generations)&&generations>=2&&generations<=10&&Number.isSafeInteger(workers)&&workers>=1);
const startIndex=Number(process.argv[6]??0);
assert.ok(Number.isSafeInteger(startIndex)&&startIndex>=0,'nonnegative deterministic start index');
const shardSize=Math.ceil(count/workers);
function shard(start,size){
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,['--import','tsx','scripts/check-lifetimes.mjs',String(size),String(start),'--definitive','--generations='+generations],{stdio:['ignore','pipe','pipe']});
  let pending='',last,stderr='';
  child.stdout.setEncoding('utf8').on('data',chunk=>{
    pending+=chunk;const lines=pending.split('\n');pending=lines.pop()??'';
    for(const line of lines){try{last=JSON.parse(line);console.log(`Shard ${start}: ${last.dynasties}/${size} dynasties, ${last.lives} lives`);}catch{}}
  });
  child.stderr.setEncoding('utf8').on('data',chunk=>{stderr=(stderr+chunk).slice(-16000);});
  child.once('error',reject);child.once('close',code=>code||last?.dynasties!==size?reject(new Error(`Shard ${start} failed (${code}): ${stderr}`)):resolve(last));
 });
}
const summaries=await Promise.all(Array.from({length:workers},(_,i)=>[i*shardSize,Math.min(shardSize,count-i*shardSize)]).filter(([,n])=>n>0).map(([i,n])=>shard(startIndex+i,n)));
function merge(a,b){for(const [k,v] of Object.entries(b)){if(typeof v==='number')a[k]=(a[k]??0)+v;else if(v&&typeof v==='object')merge(a[k]??={},v);}return a;}
const report=summaries.reduce(merge,{});
assert.equal(report.dynasties,count);
assert.equal(report.lives,count+report.dynastyHandoffs,'every actual successor played through death');
assert.equal(report.dynastyNarratives,report.lives,'novels checked for all generations');
assert.equal(report.endedWithoutHeir+report.fullGenerationChains,count,'all chains completed or naturally ended');
if(count>=90){
 assert.equal(Object.keys(report.matrix).length,90,'all founder era/career combinations');
 assert.ok(report.generationLives[generations]>0&&report.fullGenerationChains>0,'must play actual final generation');
 assert.ok(report.adoptedHeirs>0&&report.inheritedDecisions>0&&report.peopleReplies>0&&report.directorCompleted>0&&report.settlementActions>0,'exercise nontrivial cross-system choices');
}
const body=JSON.stringify(report,null,2)+'\n';if(process.argv[5])await writeFile(process.argv[5],body);console.log(body);
