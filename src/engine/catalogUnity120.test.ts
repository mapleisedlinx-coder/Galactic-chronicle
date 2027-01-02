import test from 'node:test';
import assert from 'node:assert/strict';
import {BASE_CATALOG,ERA_EVENT_COUNTS,TOTAL_PLAYABLE_EVENTS} from './catalog';
import {readFileSync} from 'node:fs';
import {cachedEraJobs,clearEraDataCaches,findCachedJob,hydrateCatalogForEra,loadJobsForEra,loadPlanets} from './simulation/catalogLoader';
import {createLocalFileFetcher} from '../testing/catalogFetcher';
const era='clone_wars', other='reign_of_empire';
const file=createLocalFileFetcher();
function deferred(){let release!:()=>void;const promise=new Promise<void>(r=>release=r);return {promise,release};}
function clean(t:{after(fn:()=>void):void}){clearEraDataCaches();t.after(()=>clearEraDataCaches());}
test('complete catalog source keys isolate same-era base/version/fetcher and historic fallback',async t=>{
 clean(t);
 const fetcher=async(url:string)=>{
   const [scope,...path]=url.split('/');const rows=await file('./data/'+path.at(-1)) as Record<string,unknown>[];
   if(url.includes('jobs_'))rows[0].title=scope+':'+rows[0].title;
   if(url.endsWith('planets.json'))rows[0].name=scope+':'+rows[0].name;
   return rows;
 };
 const optsA={fetcher,basePath:'A/data',sourceKey:'v1'},optsB={fetcher,basePath:'B/data',sourceKey:'v1'};
 const a=await hydrateCatalogForEra(BASE_CATALOG,era,optsA),b=await hydrateCatalogForEra(BASE_CATALOG,era,optsB);
 assert.notEqual(a.catalogSource?.key,b.catalogSource?.key);assert.match(a.jobs[0].title,/^A:/);assert.match(b.jobs[0].title,/^B:/);
 assert.match(a.planets[0].name,/^A:/);assert.match(b.planets[0].name,/^B:/);
 assert.equal(cachedEraJobs(era,a),a.jobs);assert.equal(cachedEraJobs(era,{...b}),b.jobs);
 assert.equal(cachedEraJobs(era,BASE_CATALOG),undefined);assert.equal(cachedEraJobs(era),undefined);
 const version=await hydrateCatalogForEra(BASE_CATALOG,era,{...optsA,sourceKey:'v2'});
 assert.notEqual(version.catalogSource?.key,a.catalogSource?.key);
 const alternate=await hydrateCatalogForEra(BASE_CATALOG,era,{...optsA,fetcher:async u=>fetcher(u)});
 assert.notEqual(alternate.catalogSource?.key,a.catalogSource?.key);
 const dest=await hydrateCatalogForEra(BASE_CATALOG,other,optsA);
 assert.equal(cachedEraJobs(other,a),dest.jobs);assert.equal(cachedEraJobs(other,b),undefined);
 assert.equal(findCachedJob(a.jobs[0].id,optsA),a.jobs[0]);assert.ok(Object.isFrozen(a.jobs)&&Object.isFrozen(a.jobs[0].requirements));
});
test('initial failed full transaction leaves no usable partial source, retry reads every required registry',async t=>{
 clean(t);const calls:string[]=[];let bad=true;
 const fetcher=async(url:string)=>{calls.push(url);if(bad&&url.endsWith('events_'+era+'.json'))return [{id:'bad',title:'no choices'}];return file(url);};
 const options={fetcher};
 await assert.rejects(hydrateCatalogForEra(BASE_CATALOG,era,options),/Malformed events/);
 assert.equal(findCachedJob('cw_rep_clone_trooper',options),undefined);
 // The complete transaction retries even successful earlier reads.
 await new Promise(r=>setTimeout(r,30));calls.length=0;bad=false;
 const c=await hydrateCatalogForEra(BASE_CATALOG,era,options);
 assert.equal(calls.length,8);assert.ok(c.jobs.length>0&&c.events.length>0);
 const preview=await loadJobsForEra(other,options);assert.ok(preview.length);assert.equal(cachedEraJobs(other,c),undefined);
 await hydrateCatalogForEra(BASE_CATALOG,other,options);assert.equal(cachedEraJobs(other,c)?.length,preview.length);
});
test('concurrent duplicate and neighboring hydrations deduplicate same-source shared resources and publish immutable complete snapshots',async t=>{
 clean(t);const calls:string[]=[];const gate=deferred();
 const fetcher=async(url:string)=>{calls.push(url);await gate.promise;return file(url);};
 const a=hydrateCatalogForEra(BASE_CATALOG,era,{fetcher}),same=hydrateCatalogForEra(BASE_CATALOG,era,{fetcher}),b=hydrateCatalogForEra(BASE_CATALOG,other,{fetcher});
 gate.release();const [one,two,neighbor]=await Promise.all([a,same,b]);
 assert.equal(calls.length,10);assert.equal(new Set(calls).size,10);
 assert.equal(one.jobs,two.jobs);assert.equal(one.planets,neighbor.planets);assert.equal(one.catalogSource,neighbor.catalogSource);
 assert.equal(cachedEraJobs(other,one),neighbor.jobs);
});
test('failed forced refresh preserves prior good same-source cohort; new force cannot publish stale or cross-source rows',async t=>{
 clean(t);let mode='good';const delayed=deferred();let oldReadStarted=false;
 const fetcher=async(url:string)=>{
   const snapshot=mode;
   if(snapshot==='slow'){oldReadStarted=true;await delayed.promise;}
   const rows=await file(url) as Record<string,unknown>[];
   if(snapshot==='bad'&&url.endsWith('planets.json'))return [{id:'corrupt'}];
   if(url.includes('jobs_'))rows[0].title=snapshot+':'+rows[0].title;
   return rows;
 };
 const options={fetcher};const good=await hydrateCatalogForEra(BASE_CATALOG,era,options);
 mode='bad';await assert.rejects(hydrateCatalogForEra(BASE_CATALOG,era,{...options,forceReload:true}),/Malformed shared/);
 assert.equal((await hydrateCatalogForEra(BASE_CATALOG,era,options)).jobs,good.jobs);
 assert.equal(cachedEraJobs(era,good),good.jobs);
 mode='slow';const old=hydrateCatalogForEra(BASE_CATALOG,era,{...options,forceReload:true});const rejected=assert.rejects(old,/newer catalog request/);
 assert.ok(oldReadStarted);mode='new';const newest=await hydrateCatalogForEra(BASE_CATALOG,era,{...options,forceReload:true});
 delayed.release();await rejected;assert.match(newest.jobs[0].title,/^new:/);assert.match(good.jobs[0].title,/^good:/);
 assert.equal(cachedEraJobs(era,newest),newest.jobs);assert.equal(cachedEraJobs(era,good),undefined);
 assert.equal((await hydrateCatalogForEra(BASE_CATALOG,era,options)).jobs,newest.jobs);
});
test('clear generation prevents delayed source from reviving removed rows, and nonmatching source cannot borrow shared data',async t=>{
 clean(t);const gate=deferred();let wait=true;
 const fetcher=async(url:string)=>{if(wait)await gate.promise;return file(url);};
 const old=hydrateCatalogForEra(BASE_CATALOG,era,{fetcher});const rejected=assert.rejects(old,/newer catalog request/);
 clearEraDataCaches();wait=false;const newCatalog=await hydrateCatalogForEra(BASE_CATALOG,era,{fetcher});gate.release();await rejected;
 assert.equal(cachedEraJobs(era,newCatalog),newCatalog.jobs);
 const broken=async()=>({bad:true});await assert.rejects(loadPlanets({fetcher:broken}),/expected JSON array/);
 assert.equal(await loadPlanets({fetcher}),newCatalog.planets);
 clearEraDataCaches(era);assert.equal(cachedEraJobs(era,newCatalog),undefined);
});

test('actual historical career proof uses only the matching committed source, never cross-source jobs',async t=>{
 clean(t);
 const {createCharacter,resolveTransitionContinuationJob}=await import('./engine');
 const {verifiedHistoricalCareer}=await import('./governance/historicalCareer');
 const {classifyCareerAuthorityTrack}=await import('./governance/authority');
 const a={fetcher:file,sourceKey:'A'},b={fetcher:file,sourceKey:'B'};
 const origin=await hydrateCatalogForEra(BASE_CATALOG,era,a);
 const destA=await hydrateCatalogForEra(BASE_CATALOG,other,a);
 const destB=await hydrateCatalogForEra(BASE_CATALOG,other,b);
 const job=origin.jobs.find(j=>j.faction==='galactic_republic'&&j.rankTier===7&&classifyCareerAuthorityTrack(j).trackCategory==='military');
 assert.ok(job);
 const opened=createCharacter(origin,{name:'Exact source witness',eraId:era,speciesId:'human',factionId:'galactic_republic',startingAge:34},()=>.5);
 const state={...opened,currentYear:-19,currentJobId:job.id,highestRankTier:7,yearsInCurrentJob:6,promotionMerit:72,pendingTransitionId:'trans_19_bby_order_66',
  careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:7,startYear:-25,endYear:null,yearsServed:6}]};
 assert.equal(verifiedHistoricalCareer(state,destA)?.job,job);
 assert.equal(verifiedHistoricalCareer(state,destB),undefined);
 const valid=resolveTransitionContinuationJob(state,'imp_stormtrooper','galactic_empire',destA,destA.jobs,other);
 assert.ok(valid.eligible);assert.equal(valid.job?.rankTier,7);assert.equal(valid.preservedTenureYears,6);
 const foreign=resolveTransitionContinuationJob(state,'imp_stormtrooper','galactic_empire',destB,destB.jobs,other);
 assert.notEqual(foreign.job?.rankTier,7);assert.equal(foreign.preservedTenureYears,0);
});

test('all fifteen authored event registry counts match Title/PWA presentation metadata',()=>{
 const counts=Object.fromEntries(BASE_CATALOG.eras.map(era=>[era.id,JSON.parse(readFileSync('public/data/events_'+era.id+'.json','utf8')).length]));
 assert.deepEqual(ERA_EVENT_COUNTS,counts);
 assert.equal(TOTAL_PLAYABLE_EVENTS,Object.values(counts).reduce((n,count)=>n+count,0));
 assert.equal(TOTAL_PLAYABLE_EVENTS,454);
});
