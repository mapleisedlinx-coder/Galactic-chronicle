// Exact paired terminal rows only; rejects duplicates/missing identities.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const [priorPath,nextPath]=process.argv.slice(2);
function read(path){
 const rows=fs.readFileSync(path,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
 assert.equal(new Set(rows.map(r=>r.case)).size,rows.length,'duplicate terminal rows');
 assert.ok(rows.every(r=>Number.isInteger(r.case)&&r.seed===82000+r.case&&r.ambientSeed===197000000+r.case));
 return rows.sort((a,b)=>a.case-b.case);
}
const additive=['observedYears','mandatoryActiveYears','readyMoments','dueMoments','featuredMoments','quietEligibleYears','directorEligible','directorFeatured','directorNewEligible','directorNewNearRepeat','directorExactContextCount','directorActualChoices','directorActualDeclines','directorActualChapter3','directorActualExplicitClosed','directorExpiries','uniqueEligibleCallbacks','uniqueFeaturedCallbacks','answeredInWindow','explicitDeclinedOrBoundary','expiredEligible','censoredEligible'];
function sum(rows){
 const out={lives:rows.length,entered:rows.filter(r=>r.entered).length,terminal:rows.filter(r=>!r.alive).length,medianAge:rows.map(r=>r.age).sort((a,b)=>a-b)[Math.floor(rows.length/2)],featuredCategories:{},callbackClosureReasons:{}};
 for(const k of additive){if(rows.every(r=>Number.isFinite(r[k])))out[k]=rows.reduce((n,r)=>n+r[k],0);}
 for(const r of rows)for(const k of ['featuredCategories','callbackClosureReasons'])for(const [n,v] of Object.entries(r[k]??{}))out[k][n]=(out[k][n]??0)+v;
 return out;
}
const a=read(priorPath);
if(!nextPath){console.log(JSON.stringify(sum(a),null,2));process.exit(0);}
const b=read(nextPath);
assert.equal(a.length,b.length,'matched denominators');
for(let i=0;i<a.length;i++)for(const k of ['case','seed','ambientSeed','era','path'])assert.equal(a[i][k],b[i][k],k);
console.log(JSON.stringify({baseline:sum(a),candidate:sum(b),byPath:Object.fromEntries([...new Set(a.map(x=>x.path))].map(path=>[path,{baseline:sum(a.filter(x=>x.path===path)),candidate:sum(b.filter(x=>x.path===path))}]))},null,2));
