import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
const dirs=['/tmp/gc111-resim-casual-standard-saves','/tmp/gc112-opt-actual-saves'];
const files=dirs.flatMap(dir=>fs.readdirSync(dir).sort().filter(f=>f.endsWith('60.json')).slice(0,6).map(f=>path.join(dir,f)));
const states=files.map(f=>JSON.parse(fs.readFileSync(f,'utf8')));
let bytes=0;
for(const s of states){
 const serial=JSON.stringify(s);
 assert.equal(JSON.stringify(s),serial,'plain original snapshot serialization is stable');
 assert.deepEqual(JSON.parse(serial),JSON.parse(JSON.stringify(s)));
 bytes+=Buffer.byteLength(serial);
}
const baseline=s=>{const size=Buffer.byteLength(JSON.stringify(s));const restored=JSON.parse(JSON.stringify(s));return size+(restored.age??0);};
const reuse=s=>{const json=JSON.stringify(s);const size=Buffer.byteLength(json);const restored=JSON.parse(json);return size+(restored.age??0);};
const runs=[];
for(let k=0;k<4;k++){
 let b=0,n=0;let first,second,t=performance.now();
 if(k%2===0){for(const s of states)b+=baseline(s);first=performance.now()-t;t=performance.now();for(const s of states)n+=reuse(s);second=performance.now()-t;}
 else{for(const s of states)n+=reuse(s);second=performance.now()-t;t=performance.now();for(const s of states)b+=baseline(s);first=performance.now()-t;}
 assert.equal(b,n);
 runs.push({doubleStringifyMs:first,reusedStringifyMs:second});
}
console.log(JSON.stringify({snapshotCount:states.length,serializedBytes:bytes,actualOlderSnapshots:true,identicalSerializedAndParsedValues:true,runs}));
