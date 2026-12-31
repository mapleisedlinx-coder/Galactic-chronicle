// Experimental sibling gc111-authority-opt replaces per-edge linear scans with
// a no-cross-state-cache, per-invocation first-match map. Exact graph and annual equality.
import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import {performance} from 'node:perf_hooks';
import {BASE_CATALOG} from '../src/engine/catalog.ts';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {getJobTrackInfo as oldGraph,getTierAuthorityProfile as oldProfile} from '../src/engine/governance/authority.ts';
const candidateRoot=process.env.AUDIT_AUTHORITY_PURE==='1'?'../../gc111-authority-pure-opt':process.env.AUDIT_AUTHORITY_INDEX==='1'?'../../gc111-authority-index-opt':'../../gc111-authority-opt';
const {getJobTrackInfo:newGraph,getTierAuthorityProfile:newProfile}=await import(candidateRoot+'/src/engine/governance/authority.ts');
import {ageUpYear as oldAge} from '../src/engine/engine.ts';
const {ageUpYear:newAge}=await import(candidateRoot+'/src/engine/engine.ts');
const dir=process.argv[2]??'/tmp/gc-next-actual-saves',out=process.argv[3],cats=new Map(),rows=[],loadStart=os.loadavg();
let jobCount=0;
function timed(fn){const t=performance.now(),v=fn();return {v,ms:performance.now()-t};}
function paired(name,a,b,n=5){const warm1=a(),warm2=b();assert.deepEqual(warm1,warm2,name+' warm equality');const samples=[];for(let i=0;i<n;i++){const x=i%2?timed(b):timed(a),y=i%2?timed(a):timed(b),o=i%2?y:x,z=i%2?x:y;assert.deepEqual(o.v,z.v,name+' exact pair');samples.push({old:o.ms,candidate:z.ms,ratio:z.ms/o.ms});}return samples;}
for(const era of BASE_CATALOG.eras){const c=buildCatalogForEra(era.id);cats.set(era.id,c);jobCount+=c.jobs.length;
 const x=c.jobs.map(j=>oldGraph(j,c)),y=c.jobs.map(j=>newGraph(j,c));assert.deepEqual(x,y,era.id+' every exact graph');}
let annualExact=0;const files=fs.readdirSync(dir).filter(x=>x.endsWith('-60.json')).sort();
for(const [i,filename] of files.entries()){const s=JSON.parse(fs.readFileSync(dir+'/'+filename,'utf8'));if(!s.alive)continue;const c=cats.get(s.eraId);
 rows.push({name:'authority-read',filename,samples:paired(filename+' profile',()=>Array.from({length:50},()=>oldProfile(s,c)),()=>Array.from({length:50},()=>newProfile(s,c)))});
 const invoke=fn=>{let now=1711127000000+i*10000;Date.now=()=>now++;Math.random=makeSeededRng(112700+i);return fn(structuredClone(s),c,makeSeededRng(112800+i));};
 rows.push({name:'annual',filename,samples:paired(filename+' annual',()=>invoke(oldAge),()=>invoke(newAge),3)});annualExact++;}
const c=cats.get('clone_wars'),source=c.jobs.find(j=>j.promotionPath?.nextJobId),next=c.jobs.find(j=>j.id===source.promotionPath.nextJobId),duplicate={...c,jobs:[...c.jobs,{...next,rankTier:99}]};assert.deepEqual(oldGraph(source,duplicate),newGraph(source,duplicate),'duplicate first match preserves canonical graph');
const quant=a=>{const s=[...a].sort((x,y)=>x-y);return {p50:s[Math.ceil(s.length*.5)-1],p25:s[Math.ceil(s.length*.25)-1],p75:s[Math.ceil(s.length*.75)-1]};};
const groups={};for(const name of ['authority-read','annual']){const a=rows.filter(r=>r.name===name).flatMap(r=>r.samples);groups[name]={pairs:a.length,oldMs:quant(a.map(x=>x.old)),candidateMs:quant(a.map(x=>x.candidate)),ratio:quant(a.map(x=>x.ratio))};}
const report={jobCount,actualMatureStates:annualExact,hostLoadStart:loadStart,hostLoadEnd:os.loadavg(),groups,rows};if(out)fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,rows:undefined}));
