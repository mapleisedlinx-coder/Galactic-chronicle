
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {readFileSync} from 'node:fs';
import {BASE_CATALOG,ERA_JOB_COUNTS,ERA_EVENT_COUNTS} from '../src/engine/catalog.ts';
import {cachedEraJobs,clearEraDataCaches,hydrateCatalogForEra,loadJobsForEra} from '../src/engine/simulation/catalogLoader.ts';
import {createLocalFileFetcher} from '../src/testing/catalogFetcher.ts';
const source={commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),tree:execFileSync('git',['rev-parse','HEAD^{tree}'],{encoding:'utf8'}).trim()};
const fixed=process.argv.includes('--expect-isolated'),calls=[],fetcher=createLocalFileFetcher(calls),ids=BASE_CATALOG.eras.map(e=>e.id),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const stats=rows=>({count:rows.length,idsSha256:hash(rows.map(x=>x.id)),dataSha256:hash(rows)});
function snapshot(c){return Object.fromEntries(['jobs','events','transitions','planets','starships','forcePowers','careerMilestones','activities'].map(k=>[k,stats(c[k])]))}
clearEraDataCaches();const t0=performance.now(),a=new Map(),rows=[];
for(const era of ids){const c=await hydrateCatalogForEra(BASE_CATALOG,era,{fetcher,sourceKey:'A'});a.set(era,c);assert.equal(c.jobs.length,ERA_JOB_COUNTS[era]);assert.equal(c.events.length,JSON.parse(readFileSync('public/data/events_'+era+'.json','utf8')).length);assert.equal(c.jobs.every(j=>j.era.includes(era)),true);for(const k of ['jobs','events','transitions','planets','starships','forcePowers','careerMilestones','activities'])assert.equal(new Set(c[k].map(x=>x.id)).size,c[k].length);rows.push({era,advertisedEvents:ERA_EVENT_COUNTS[era],...snapshot(c)});}
const coldMs=performance.now()-t0,readCount=calls.length;assert.equal(readCount,2*ids.length+6);
const first=ids[0],last=ids.at(-1),aFirst=a.get(first),aLast=a.get(last);
const warm0=performance.now();for(const era of ids){const c=await hydrateCatalogForEra(BASE_CATALOG,era,{fetcher,sourceKey:'A'});assert.equal(c.jobs,a.get(era).jobs);assert.equal(c.events,a.get(era).events);}
const warmMs=performance.now()-warm0;assert.equal(calls.length,readCount);
let extra;
if(fixed){
 for(const c of a.values()){assert.equal(c.catalogSource,aFirst.catalogSource);assert.equal(c.planets,aFirst.planets);assert.ok(Object.isFrozen(c.jobs)&&Object.isFrozen(c.jobs[0].requirements));}
 assert.equal(cachedEraJobs(last,aFirst),aLast.jobs);
 const b0=performance.now(),beforeB=calls.length,b=new Map();
 for(const era of ids){const c=await hydrateCatalogForEra(BASE_CATALOG,era,{fetcher,sourceKey:'B'});b.set(era,c);assert.notEqual(c.catalogSource.key,aFirst.catalogSource.key);assert.notEqual(c.jobs,a.get(era).jobs);assert.deepEqual(snapshot(c),snapshot(a.get(era)));assert.equal(cachedEraJobs(era,c),c.jobs);if(era===first)assert.equal(cachedEraJobs(last,c),undefined);}
 const bMs=performance.now()-b0,bReads=calls.length-beforeB;assert.equal(bReads,2*ids.length+6);
 const bFirst=b.get(first),bLast=b.get(last);assert.equal(cachedEraJobs(last,bFirst),bLast.jobs);assert.equal(cachedEraJobs(first,BASE_CATALOG),undefined);
 clearEraDataCaches(first);assert.equal(cachedEraJobs(first,aFirst),undefined);assert.equal(cachedEraJobs(first,bFirst),undefined);
 assert.equal(cachedEraJobs(last,aFirst),aLast.jobs);assert.equal(cachedEraJobs(last,bFirst),bLast.jobs);
 const readAfterClear=calls.length;
 const standalone=await loadJobsForEra(first,{fetcher,sourceKey:'A'});assert.equal(standalone.length,aFirst.jobs.length);assert.equal(cachedEraJobs(first,aFirst),undefined);
 const restored=await hydrateCatalogForEra(BASE_CATALOG,first,{fetcher,sourceKey:'A'});
 assert.equal(cachedEraJobs(first,aLast),restored.jobs);assert.equal(cachedEraJobs(first,bLast),undefined);assert.deepEqual(snapshot(restored),snapshot(aFirst));
 const scopedClearReads=calls.length-readAfterClear;assert.equal(scopedClearReads,3);
 clearEraDataCaches();assert.equal(cachedEraJobs(last,aLast),undefined);assert.equal(cachedEraJobs(last,bLast),undefined);
 const beforeFresh=calls.length,rehydrated=await hydrateCatalogForEra(BASE_CATALOG,last,{fetcher,sourceKey:'B'});
 assert.equal(calls.length-beforeFresh,8);assert.deepEqual(snapshot(rehydrated),snapshot(bLast));assert.notEqual(rehydrated.catalogSource,bLast.catalogSource);assert.equal(cachedEraJobs(last,bLast),undefined);
 extra={bMs,bReads,scopedClearReads,globalClearReads:calls.length-beforeFresh,isolatedSources:2,standaloneCannotAuthorize:true,oldSourceAfterClearDenied:true,allCatalogRowsImmutable:true};
}
console.log(JSON.stringify({source,mode:fixed?'candidate-isolated':'baseline',rows,jobs:rows.reduce((n,e)=>n+e.jobs.count,0),events:rows.reduce((n,e)=>n+e.events.count,0),transitions:rows[0].transitions.count,readCount,coldMs,warmMs,extra},null,2));
