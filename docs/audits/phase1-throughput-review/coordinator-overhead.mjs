import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
const roots=['gc111-bulk-checkpoint-190959','gc111-prefix-3384-narrative'];
const source=fs.readFileSync(path.join(roots[1],'scripts/audit-bulk-lifetimes.mjs'),'utf8');
const leaf=source.slice(source.indexOf('function scan(){'),source.indexOf('let {complete,invalid}=scan()'));
assert.ok(leaf.includes('if(!process.argv.includes(\'--status\'))'));
assert.ok(process.argv.includes('--status'),'must be read only');
// Exercise exact coordinator scan/summary implementations, no catalog/harness import.
for(const root of roots){
 const dir=path.resolve(root,'audit/bulk-111');
 const raw=fs.readFileSync(path.join(dir,'manifest.json'),'utf8'),manifest=JSON.parse(raw);
 const {pin,tree}=manifest,manifestHash=crypto.createHash('sha256').update(raw).digest('hex');
 const expected=new Map();
 for(const g of manifest.groups)for(const i of g.indices)expected.set(i,{era:g.era,difficulty:g.difficulty,path:manifest.paths[i%6]});
 const make=new Function('fs','path','dir','manifest','manifestHash','pin','tree','expected',leaf+'\nreturn {scan,summary};');
 const runtime=make(fs,path,dir,manifest,manifestHash,pin,tree,expected);
 const checkpoint=JSON.parse(fs.readFileSync(path.join(dir,'checkpoint.json'),'utf8'));
 const runs=[];
 for(let k=0;k<6;k++){
  const t=performance.now(),rows=runtime.scan(),w=performance.now(),result=runtime.summary(rows.complete,rows.invalid),e=performance.now();
  assert.deepEqual(result,checkpoint,'exact checkpoint summary equality');
  runs.push({scanMs:w-t,summaryMs:e-w,totalMs:e-t});
 }
 console.log(JSON.stringify({root,closedCases:checkpoint.completed,allExact:true,runs}));
}
