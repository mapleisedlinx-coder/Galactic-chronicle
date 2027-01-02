import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createOfflineAssetManifest} from '../../scripts/offline-asset-manifest.mjs';
import {BASE_CATALOG} from './catalog';
import {buildOfflineAssetManifest,checkOfflinePackStatus,getOfflinePackStatus,precacheAllErasForOffline,type OfflinePackOptions} from './offlinePrecache';
import {installedCacheName,type OfflineAssetManifest} from './offlineCatalogContract';
import {installedAssetUrl,installedMarkerUrl,readOfflinePackMarker,verifyCatalogPayload,verifyOfflineResponse} from './offlineCatalogIdentity';

const scope='https://offline.example/game/',otherScope='https://offline.example/another/';
const eras=BASE_CATALOG.eras;
const manifest=(version='a')=>createOfflineAssetManifest(process.cwd(),{VITE_APP_VERSION:'12.0.0',VITE_BUILD_NUMBER:version,VITE_COMMIT_SHA:'test-content-source'}) as OfflineAssetManifest;
// Fault/upgrade controls use the exact same 51 real paths with small
// deterministic verified bytes. The initial success and native packaged
// witnesses still read all actual shipped content, avoiding redundant
// hundreds of MB of hashing in every CI fault permutation.
const fixtureBytes=new Map<string,Map<string,Buffer>>();
const digest=(x:Buffer|string)=>createHash('sha256').update(x).digest('hex');
function fixtureManifest(version:string){
 const actual=manifest(version),files=new Map<string,Buffer>();
 const entries=actual.entries.map(e=>{
  const relative=e.path.slice(2),bytes=e.kind==='json'?Buffer.from(JSON.stringify([{id:relative,fixture:version}])):Buffer.from('fixture-image:'+relative+':'+version);
  files.set(relative,bytes);return {...e,bytes:bytes.length,sha256:digest(bytes)};
 });
 const m={...actual,id:digest(JSON.stringify({build:actual.build,eraIds:actual.eraIds,entries})),entries};
 fixtureBytes.set(m.id,files);return m;
}
const key=(r:RequestInfo|URL)=>typeof r==='string'?r:r instanceof URL?r.href:r.url;

class MemoryCache {
 entries=new Map<string,Response>();
 rejectWrite:(url:string)=>boolean=()=>false;
 evictOnMarker:string|undefined;
 async match(r:RequestInfo|URL){return this.entries.get(key(r))?.clone();}
 async put(r:RequestInfo|URL,response:Response){
  const url=key(r);if(this.rejectWrite(url))throw new Error('QuotaExceededError');
  this.entries.set(url,response.clone());
  if(this.evictOnMarker&&url.includes('__gc-offline-pack-status'))this.entries.delete(this.evictOnMarker);
 }
 async delete(r:RequestInfo|URL){return this.entries.delete(key(r));}
 async keys(){return [...this.entries.keys()].map(url=>new Request(url));}
}
class MemoryStorage {
 entries=new Map<string,MemoryCache>();
 rejectOpen=false;
 async has(name:string){return this.entries.has(name);}
 async open(name:string){if(this.rejectOpen)throw new Error('QuotaExceededError');if(!this.entries.has(name))this.entries.set(name,new MemoryCache());return this.entries.get(name)!;}
 async keys(){return [...this.entries.keys()];}
}
const api=(storage:MemoryStorage)=>storage as unknown as CacheStorage;
// Actual shipped JSON and era banner bytes, not manufactured fixture content.
const assets=new Map<string,Buffer>();
async function localBytes(relative:string):Promise<Buffer>{
 if(!assets.has(relative)){const file=relative.startsWith('data/')?'public/'+relative:relative;assets.set(relative,await readFile(file));}
 return assets.get(relative)!;
}
function runtime(m:OfflineAssetManifest,storage:MemoryStorage,scopeUrl=scope,mutate?:(relative:string,bytes:Buffer)=>Response|undefined){
 const calls:string[]=[];
 const fetcher=async(input:RequestInfo|URL):Promise<Response>=>{
  const url=new URL(key(input)),base=new URL(scopeUrl);
  assert.equal(url.origin,base.origin);assert.ok(url.pathname.startsWith(base.pathname));
  const relative=url.pathname.slice(base.pathname.length);calls.push(relative);
  const bytes=fixtureBytes.get(m.id)?.get(relative)??await localBytes(relative),override=mutate?.(relative,bytes);
  return override??new Response(new Uint8Array(bytes),{headers:{'Content-Type':relative.endsWith('.json')?'application/json':'image/jpeg'}});
 };
 const options:OfflinePackOptions={manifest:m,scope:scopeUrl,storage:api(storage),fetcher:fetcher as typeof fetch,packaged:false};
 return {options,calls};
}
test('12.0 exact manifest covers all 36 required registries and all 15 stamped era banners with shipped canonical byte identity',async()=>{
 const m=manifest();assert.equal(m.entries.length,51);assert.equal(m.eraIds.length,15);
 assert.deepEqual(buildOfflineAssetManifest(eras).map(x=>x.url),m.entries.map(e=>e.path));
 assert.equal(m.entries.filter(e=>e.kind==='json').length,36);assert.equal(m.entries.filter(e=>e.kind==='image').length,15);
 assert.ok(m.entries.some(e=>e.path==='./data/transitions.json'));assert.ok(m.entries.some(e=>e.path==='./data/force_powers.json'));
 assert.equal(m.entries.reduce((n,e)=>n+e.bytes,0)>10_000_000,true);
 const transitions=m.entries.find(e=>e.path==='./data/transitions.json')!,raw=await localBytes('data/transitions.json');
 assert.equal(await verifyOfflineResponse(new Response(new Uint8Array(raw)),transitions),true);
 assert.equal(await verifyCatalogPayload(transitions.path,JSON.parse(raw.toString()),m,scope),true);
 assert.equal(await verifyCatalogPayload(transitions.path,[{id:'wrong-data'}],m,scope),false);
 assert.notEqual(manifest('other-build').id,m.id);assert.equal(getOfflinePackStatus().cached,false);
});
test('12.0 successful actual pack installs all 51 verified bytes and scoped marker; eviction or corruption revokes readiness, retry repairs',async()=>{
 const m=manifest(),storage=new MemoryStorage(),run=runtime(m,storage);
 const progress: number[]=[];
 const complete=await precacheAllErasForOffline(eras,p=>progress.push(p.completed),run.options);
 assert.equal(complete.success,true);assert.equal(complete.completed,51);assert.equal(complete.failed,0);assert.equal(complete.status.phase,'ready');assert.equal(complete.status.shellReady,false);assert.equal(complete.status.playReady,false,'asset pack without an actual active worker must not imply cold play readiness');assert.equal(run.calls.length,51);
 assert.equal(progress.at(-1),51);
 const c=await storage.open(installedCacheName(m.id));assert.equal(c.entries.size,52);
 assert.ok(await readOfflinePackMarker(c as unknown as Cache,m,scope));
 assert.equal((await checkOfflinePackStatus(eras,run.options)).cached,true);
 const first=m.entries[0],second=m.entries[1];
 await c.delete(installedAssetUrl(first,m,scope));
 await c.put(installedAssetUrl(second,m,scope),new Response('[{"id":"forged"}]'));
 const damaged=await checkOfflinePackStatus(eras,run.options);assert.equal(damaged.cached,false);assert.equal(damaged.assetCount,49);assert.equal(damaged.phase,'partial');
 const retry=runtime(m,storage);const fixed=await precacheAllErasForOffline(eras,undefined,retry.options);
 assert.equal(fixed.success,true);assert.equal(retry.calls.length,2);assert.equal((await checkOfflinePackStatus(eras,retry.options)).assetCount,51);
});
test('12.0 successful HTTP with wrong bytes, unavailable registry, quota/cache failure and lost marker can never publish readiness',async()=>{
 const m=fixtureManifest('faults'),badStorage=new MemoryStorage();
 const bad=runtime(m,badStorage,scope,(rel)=>rel==='data/force_powers.json'?new Response('[{"id":"wrong"}]'):rel==='data/transitions.json'?new Response('offline',{status:503}):undefined);
 const incomplete=await precacheAllErasForOffline(eras,undefined,bad.options);
 assert.equal(incomplete.success,false);assert.equal(incomplete.completed,49);assert.equal(incomplete.failed,2);
 const partial=await badStorage.open(installedCacheName(m.id));assert.equal(await partial.match(installedMarkerUrl(m,scope)),undefined);
 assert.equal((await checkOfflinePackStatus(eras,bad.options)).cached,false);
 const quotaStorage=new MemoryStorage(),quota=runtime(m,quotaStorage),quotaCache=await quotaStorage.open(installedCacheName(m.id));
 quotaCache.rejectWrite=url=>url.includes('/data/planets.json');const blocked=await precacheAllErasForOffline(eras,undefined,quota.options);
 assert.equal(blocked.success,false);assert.equal(blocked.completed,50);assert.equal(blocked.failed,1);assert.equal(await quotaCache.match(installedMarkerUrl(m,scope)),undefined);
 quotaCache.rejectWrite=url=>url.includes('__gc-offline-pack-status');const markerFailed=await precacheAllErasForOffline(eras,undefined,quota.options);
 assert.equal(markerFailed.completed,51);assert.equal(markerFailed.success,false);assert.equal(markerFailed.status.phase,'error');assert.equal((await checkOfflinePackStatus(eras,quota.options)).cached,false);
 quotaCache.rejectWrite=()=>false;quotaCache.evictOnMarker=installedAssetUrl(m.entries[0],m,scope);
 const evicted=await precacheAllErasForOffline(eras,undefined,quota.options);assert.equal(evicted.success,false);assert.equal(evicted.completed,50);
 const unavailable=new MemoryStorage();unavailable.rejectOpen=true;
 assert.equal((await precacheAllErasForOffline(eras,undefined,runtime(m,unavailable).options)).success,false);
});
test('12.0 exact version and scope isolate concurrent local installs and preserve prior packs throughout incomplete shell upgrade',async()=>{
 const storage=new MemoryStorage(),old=fixtureManifest('older'),middle=fixtureManifest('middle'),fresh=fixtureManifest('fresh');
 const oldRun=runtime(old,storage),other=runtime(old,storage,otherScope);
 const [oldResult,otherResult]=await Promise.all([precacheAllErasForOffline(eras,undefined,oldRun.options),precacheAllErasForOffline(eras,undefined,other.options)]);
 assert.ok(oldResult.success&&otherResult.success);
 const interrupted=runtime(middle,storage,scope,(rel)=>rel==='data/transitions.json'?new Response('offline',{status:503}):undefined);
 const partial=await precacheAllErasForOffline(eras,undefined,interrupted.options);
 assert.equal(partial.success,false);assert.equal((await checkOfflinePackStatus(eras,oldRun.options)).cached,true);
 const repaired=await precacheAllErasForOffline(eras,undefined,runtime(middle,storage).options);assert.equal(repaired.success,true);
 const next=await precacheAllErasForOffline(eras,undefined,runtime(fresh,storage).options);assert.equal(next.success,true);
 assert.equal((await checkOfflinePackStatus(eras,runtime(middle,storage).options)).cached,true,'previous verified version retained');
 assert.equal((await checkOfflinePackStatus(eras,oldRun.options)).cached,true,'without a verified new shell, even older complete rollback packs remain untouched');
 assert.equal((await checkOfflinePackStatus(eras,other.options)).cached,true,'other scope untouched');
 assert.equal((await checkOfflinePackStatus(eras,runtime(fresh,storage,otherScope).options)).cached,false,'new version in another scope is not ready');
});
test('12.0 native packaged verification reads actual assets without claiming CacheStorage writes',async()=>{
 const m=manifest(),storage=new MemoryStorage(),ok=runtime(m,storage);ok.options.packaged=true;
 const installed=await checkOfflinePackStatus(eras,ok.options);assert.equal(installed.mode,'packaged');assert.equal(installed.cached,true);assert.equal(installed.shellReady,null);assert.equal(installed.playReady,true);assert.equal(installed.assetCount,51);assert.equal(storage.entries.size,0);
 const fail=runtime(fixtureManifest('native-fault'),storage,scope,(rel)=>rel.endsWith('force_powers.json')?new Response('missing',{status:404}):undefined);fail.options.packaged=true;
 const bad=await precacheAllErasForOffline(eras,undefined,fail.options);assert.equal(bad.status.mode,'packaged');assert.equal(bad.success,false);assert.equal(bad.completed,50);assert.equal(storage.entries.size,0);
});
