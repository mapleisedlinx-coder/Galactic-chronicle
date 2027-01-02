import {Capacitor} from '@capacitor/core';
import {checkOfflineShellReady} from './offlineShell';
import type { EraData } from './types';
import {OFFLINE_INSTALLED_CACHE_PREFIX,OFFLINE_MARKER_PATH,OFFLINE_REQUIRED_ASSET_COUNT,OFFLINE_SHARED_DATA_FILES,OFFLINE_VERSION_QUERY,installedCacheName,offlineShellCacheId,offlineShellCacheName,type OfflineAssetManifest,type OfflineManifestEntry} from './offlineCatalogContract';
import {installFetchUrl,installedAssetUrl,installedMarkerUrl,offlineAssetManifest,offlineScope,readOfflinePackMarker,verifyOfflineResponse,type OfflinePackMarker} from './offlineCatalogIdentity';

/** Legacy marker is deliberately never trusted; actual cache bytes and the
 * immutable manifest are the authority. Retained constant for compatibility. */
export const OFFLINE_CACHE_STATUS_KEY = 'gc_offline_eras_cached_v1';
export interface OfflinePackStatus {
 cached:boolean;cachedAt:string|null;eraCount:number;assetCount:number;
 requiredCount:number;mode:'browser-cache'|'packaged'|'unavailable';
 phase:'unchecked'|'checking'|'ready'|'partial'|'unavailable'|'error';
 sourceId:string|null;reason:string|null;shellReady:boolean|null;playReady:boolean;
}
export interface OfflinePrecacheProgress {completed:number;total:number;failed:number;currentLabel:string}
export interface OfflinePackOptions {
 /** Explicit controlled runtime for tests; production uses the bundled manifest. */
 manifest?:OfflineAssetManifest;scope?:string;storage?:CacheStorage;fetcher?:typeof fetch;packaged?:boolean;
}
export function buildOfflineAssetManifest(eras:EraData[]):Array<{url:string;label:string}>{
 const entries=OFFLINE_SHARED_DATA_FILES.map(file=>({url:'./data/'+file+'.json',label:file+'.json'}));
 const seen=new Set(entries.map(e=>e.url));
 for(const era of eras){
   const items=[{url:'./data/jobs_'+era.id+'.json',label:era.name+' careers'},{url:'./data/events_'+era.id+'.json',label:era.name+' events'},...(era.bannerImage?[{url:era.bannerImage,label:era.name+' banner'}]:[])];
   for(const item of items)if(!seen.has(item.url)){seen.add(item.url);entries.push(item);}
 }
 return entries;
}
function packagedRuntime(scope:string):boolean{
 try{return new URL(scope).protocol==='file:'||Capacitor.isNativePlatform();}catch{return false;}
}
type Context={manifest:OfflineAssetManifest;scope:string;storage:CacheStorage|undefined;fetcher:typeof fetch|undefined;packaged:boolean};
function runtimeStorage():CacheStorage|undefined{try{return typeof caches==='undefined'?undefined:caches;}catch{return;}}
function context(eras:EraData[],options:OfflinePackOptions):Context|undefined{
 const manifest=options.manifest??offlineAssetManifest(),scope=offlineScope(options.scope);
 if(!manifest||manifest.schema!==2||!/^[a-f0-9]{64}$/.test(manifest.id)||manifest.entries.length!==OFFLINE_REQUIRED_ASSET_COUNT||manifest.eraIds.length!==15||JSON.stringify(eras.map(e=>e.id))!==JSON.stringify(manifest.eraIds)||
 JSON.stringify(buildOfflineAssetManifest(eras).map(e=>e.url))!==JSON.stringify(manifest.entries.map(e=>e.path))||
 manifest.entries.some(e=>!/^[a-f0-9]{64}$/.test(e.sha256)||!Number.isSafeInteger(e.bytes)||e.bytes<1))return;
 return {manifest,scope,storage:options.storage??runtimeStorage(),fetcher:options.fetcher??(typeof fetch==='undefined'?undefined:fetch.bind(globalThis)),packaged:options.packaged??packagedRuntime(scope)};
}
const state=(ctx:Context|undefined,phase:OfflinePackStatus['phase'],assetCount=0,reason:string|null=null,cachedAt:string|null=null,eraCount=0):OfflinePackStatus=>({
 cached:phase==='ready',shellReady:ctx?.packaged?null:false,playReady:phase==='ready'&&!!ctx?.packaged,cachedAt:phase==='ready'?cachedAt:null,assetCount,eraCount,requiredCount:ctx?.manifest.entries.length??OFFLINE_REQUIRED_ASSET_COUNT,mode:ctx?.packaged?'packaged':ctx?.storage?'browser-cache':'unavailable',phase,sourceId:ctx?.manifest.id??null,reason
});
/** Initial render never displays a stale localStorage claim as installed.
 * Call checkOfflinePackStatus for actual current readiness. */
export function getOfflinePackStatus():OfflinePackStatus{
 const manifest=offlineAssetManifest(),scope=offlineScope();
 return {cached:false,cachedAt:null,eraCount:0,assetCount:0,requiredCount:manifest?.entries.length??OFFLINE_REQUIRED_ASSET_COUNT,mode:packagedRuntime(scope)?'packaged':runtimeStorage()?'browser-cache':'unavailable',phase:'unchecked',sourceId:manifest?.id??null,reason:null,shellReady:packagedRuntime(scope)?null:false,playReady:false};
}
function completedEras(ctx:Context,paths:Set<string>):number{
 return ctx.manifest.eraIds.filter((era,i)=>paths.has('./data/jobs_'+era+'.json')&&paths.has('./data/events_'+era+'.json')&&paths.has(ctx.manifest.entries[OFFLINE_SHARED_DATA_FILES.length+i*3+2].path)).length;
}
async function batches<T>(items:readonly T[],fn:(item:T)=>Promise<void>){
 for(let i=0;i<items.length;i+=4)await Promise.all(items.slice(i,i+4).map(fn));
}
async function localXHR(url:string,entry:OfflineManifestEntry):Promise<Response>{
 return new Promise((resolve,reject)=>{
  if(typeof XMLHttpRequest==='undefined'){reject(new Error('Packaged local asset reader unavailable'));return;}
  const xhr=new XMLHttpRequest();xhr.open('GET',url,true);xhr.responseType='arraybuffer';
  xhr.onload=()=>{if((xhr.status===0||xhr.status>=200&&xhr.status<300)&&xhr.response instanceof ArrayBuffer)resolve(new Response(xhr.response,{headers:{'Content-Type':entry.kind==='json'?'application/json':'image/jpeg'}}));else reject(Error('Local asset unavailable'));};
  xhr.onerror=()=>reject(Error('Local asset unavailable'));xhr.send();
 });
}
async function fetchEntry(ctx:Context,entry:OfflineManifestEntry):Promise<Response|undefined>{
 const url=ctx.packaged?installedAssetUrl(entry,ctx.manifest,ctx.scope):installFetchUrl(entry,ctx.manifest,ctx.scope);
 try{if(ctx.fetcher){const response=await ctx.fetcher(url,{cache:'no-store'});if(await verifyOfflineResponse(response,entry))return response;}}catch{}
 if(ctx.packaged&&new URL(url).protocol==='file:'){
  try{const response=await localXHR(url,entry);if(await verifyOfflineResponse(response,entry))return response;}catch{}
 }
 return;
}
async function verifyCache(ctx:Context,cache:Cache):Promise<Set<string>>{
 const paths=new Set<string>();
 await batches(ctx.manifest.entries,async e=>{try{
  const response=await cache.match(installedAssetUrl(e,ctx.manifest,ctx.scope));
  if(response&&await verifyOfflineResponse(response,e))paths.add(e.path);
 }catch{}});
 return paths;
}
async function verifyPackaged(ctx:Context,onProgress?:(p:OfflinePrecacheProgress)=>void):Promise<OfflinePackStatus>{
 const paths=new Set<string>();let processed=0,failed=0;
 await batches(ctx.manifest.entries,async e=>{
  if(await fetchEntry(ctx,e))paths.add(e.path);else failed++;
  onProgress?.({completed:++processed,total:ctx.manifest.entries.length,failed,currentLabel:e.label});
 });
 const ready=paths.size===ctx.manifest.entries.length;
 return state(ctx,ready?'ready':'error',paths.size,ready?null:'Some packaged assets could not be verified. Repair or reinstall the correct app bundle; existing lives are unchanged.',ready?new Date().toISOString():null,completedEras(ctx,paths));
}
async function withShell(ctx:Context,status:OfflinePackStatus):Promise<OfflinePackStatus>{
 if(!status.cached||ctx.packaged||!ctx.storage)return status;
 const shellReady=await checkOfflineShellReady(ctx.manifest,ctx.scope,ctx.storage);
 if(!shellReady)return {...status,shellReady:false,playReady:false,reason:'Era data and banners are verified, but the current browser shell is not yet verified. Recheck after the app update is activated.'};
 // The shell check takes time. Recheck committed pack identity and presence;
 // quota eviction or a competing install must never leave a false play claim.
 try{
  const cache=await ctx.storage.open(installedCacheName(ctx.manifest.id));
  let marker=await readOfflinePackMarker(cache,ctx.manifest,ctx.scope);
  let attemptedPlayMarker=false;
  if(marker&&!marker.playVerifiedAt){
   attemptedPlayMarker=true;
   const next={...marker,playVerifiedAt:new Date().toISOString()};
   try{await cache.put(installedMarkerUrl(ctx.manifest,ctx.scope),new Response(JSON.stringify(next),{headers:{'Content-Type':'application/json'}}));}catch{}
   marker=await readOfflinePackMarker(cache,ctx.manifest,ctx.scope);
  }
  const present=new Set((await cache.keys()).map(r=>r.url));
  if(!marker||marker.entryUrls.some(u=>!present.has(u))){
   const paths=await verifyCache(ctx,cache);
   return {...state(ctx,'partial',paths.size,'Browser storage changed before offline play was verified; recheck this exact version.',null,completedEras(ctx,paths)),shellReady:true};
  }
  // A durable historical play marker is only used to choose conservative
  // rollback retention. Never clean older packs during a partial upgrade.
  // The extra marker write itself may trigger quota eviction in the shell.
  if(attemptedPlayMarker&&!await checkOfflineShellReady(ctx.manifest,ctx.scope,ctx.storage))return {...status,shellReady:false,playReady:false,reason:'The browser shell changed while saving offline readiness. Recheck after the current worker activates.'};
  if(marker.playVerifiedAt)await cleanupOldPacks(ctx);
  return {...status,shellReady:true,playReady:true,reason:null};
 }catch{return {...status,shellReady:true,playReady:false,reason:'The browser cache changed while offline play was being verified. Recheck storage.'};}
}
export async function checkOfflinePackStatus(eras:EraData[],options:OfflinePackOptions={}):Promise<OfflinePackStatus>{
 const ctx=context(eras,options);
 if(!ctx)return state(undefined,'unavailable',0,'The exact installed asset manifest is unavailable.');
 if(ctx.packaged)return verifyPackaged(ctx);
 if(!ctx.storage)return state(ctx,'unavailable',0,'Persistent browser cache is unavailable.');
 try{
  const name=installedCacheName(ctx.manifest.id);
  if(!await ctx.storage.has(name))return state(ctx,'partial',0,'This version has not been installed for offline play.');
  const cache=await ctx.storage.open(name),marker=await readOfflinePackMarker(cache,ctx.manifest,ctx.scope),paths=await verifyCache(ctx,cache);
  const count=paths.size,ready=!!marker&&count===ctx.manifest.entries.length;
  return withShell(ctx,state(ctx,ready?'ready':'partial',count,ready?null:'Offline pack incomplete or no longer verified; download or repair this exact version.',marker?.verifiedAt??null,completedEras(ctx,paths)));
 }catch{return state(ctx,'error',0,'The browser cache could not be read. Existing lives are unchanged.');}
}
/** Scope-local retention only, never delete other origins/apps or an entire
 * installed-cache namespace. Keep the current and recent verified prior
 * rollback packs/shells. Only called after actual current play readiness. */
async function cleanupOldPacks(ctx:Context){
 const storage=ctx.storage;if(!storage)return;
 try{
  const old:{cache:Cache;marker:OfflinePackMarker;key:string}[]=[];
  for(const name of await storage.keys()){
   if(!name.startsWith(OFFLINE_INSTALLED_CACHE_PREFIX)||name===installedCacheName(ctx.manifest.id))continue;
   const id=name.slice(OFFLINE_INSTALLED_CACHE_PREFIX.length);if(!/^[a-f0-9]{64}$/.test(id))continue;
   const key=new URL(OFFLINE_MARKER_PATH,ctx.scope);key.searchParams.set(OFFLINE_VERSION_QUERY,id);
   const cache=await storage.open(name),raw=await cache.match(key.href);
   if(!raw?.ok)continue;const m=await raw.json() as Partial<OfflinePackMarker>;
   if(m.schema!==2||m.id!==id||m.scope!==ctx.scope||typeof m.verifiedAt!=='string'||!Number.isFinite(Date.parse(m.verifiedAt))||!Array.isArray(m.entryUrls)||m.entryUrls.length!==OFFLINE_REQUIRED_ASSET_COUNT||new Set(m.entryUrls).size!==m.entryUrls.length)continue;
   // Only the exact marker's own known local URLs are eligible for cleanup.
   if(m.entryUrls.some(url=>{
     try{const u=new URL(url),base=new URL(ctx.scope),relative=u.pathname.slice(base.pathname.length);
      return u.origin!==base.origin||!u.pathname.startsWith(base.pathname)||u.hash!==''||
       !(/^(?:data\/[^/]+\.json|src\/assets\/images\/era_[a-z0-9_]+\.jpg)$/i.test(relative))||
       (relative.startsWith('data/')?u.searchParams.get(OFFLINE_VERSION_QUERY)!==id||Array.from(u.searchParams).length!==1:u.search!=='');
     }catch{return true;}
   }))continue;
   old.push({cache,marker:m as OfflinePackMarker,key:key.href});
  }
  old.sort((a,b)=>Date.parse(b.marker.verifiedAt)-Date.parse(a.marker.verifiedAt));
  const keep=new Set([ctx.manifest.id]);
  if(old[0])keep.add(old[0].marker.id);
  const oldPlay=old.filter(x=>typeof x.marker.playVerifiedAt==='string'&&Number.isFinite(Date.parse(x.marker.playVerifiedAt))).sort((a,b)=>Date.parse(b.marker.playVerifiedAt!)-Date.parse(a.marker.playVerifiedAt!))[0];
  if(oldPlay)keep.add(oldPlay.marker.id);
  for(const {cache,marker,key} of old)if(!keep.has(marker.id)){await cache.delete(key);await Promise.all(marker.entryUrls.map(u=>cache.delete(u)));}
  // Workbox's default cleanup would delete every prior scoped precache on
  // activation, before our data pack can be committed. Only after actual
  // verified play, delete exact older same-scope shell cache names; never
  // delete another deployment's scope or any retained rollback version.
  const prefix=offlineShellCacheId(''),suffix='-precache-v2-'+ctx.scope;
  for(const name of await storage.keys())if(name.startsWith(prefix)&&name.endsWith(suffix)){
   const id=name.slice(prefix.length,name.length-suffix.length);
   if(/^[a-f0-9]{64}$/.test(id)&&name===offlineShellCacheName(id,ctx.scope)&&!keep.has(id))await storage.delete(name);
  }
 }catch{}
}
/** Exact immutable namespace is staged in-place: entries are individually
 * content verified, but the completion marker is written only after every
 * required byte has been written and read back. A failed new version never
 * modifies the previous verified version. No percentage-based success. */
export async function precacheAllErasForOffline(eras:EraData[],onProgress?:(progress:OfflinePrecacheProgress)=>void,options:OfflinePackOptions={}):Promise<{success:boolean;completed:number;failed:number;total:number;status:OfflinePackStatus}>{
 const ctx=context(eras,options),total=ctx?.manifest.entries.length??OFFLINE_REQUIRED_ASSET_COUNT;
 const result=(status:OfflinePackStatus)=>({success:status.cached,completed:status.assetCount,failed:total-status.assetCount,total,status});
 if(!ctx)return result(state(undefined,'unavailable',0,'The exact installed asset manifest is unavailable.'));
 if(ctx.packaged)return result(await verifyPackaged(ctx,onProgress));
 if(!ctx.storage)return result(state(ctx,'unavailable',0,'Persistent browser cache is unavailable.'));
 let cache:Cache;try{cache=await ctx.storage.open(installedCacheName(ctx.manifest.id));}catch{return result(state(ctx,'error',0,'The browser could not open the offline cache; storage may be restricted.'));}
 let processed=0,failed=0;
 await batches(ctx.manifest.entries,async e=>{
  const url=installedAssetUrl(e,ctx.manifest,ctx.scope);
  try{
   const existing=await cache.match(url);
   if(!existing||!await verifyOfflineResponse(existing,e)){
    const response=await fetchEntry(ctx,e);if(!response)throw Error('Invalid or unavailable asset');
    await cache.put(url,response.clone());
   }
  }catch{failed++;}
  onProgress?.({completed:++processed,total,failed,currentLabel:e.label});
 });
 // All entries must still be present and content-valid after the last write.
 const paths=await verifyCache(ctx,cache),count=paths.size;
 onProgress?.({completed:total,total,failed:total-count,currentLabel:'Verifying installed assets'});
 if(count!==total)return result(state(ctx,'partial',count,'Offline pack incomplete; some assets were unavailable, invalid, or could not be written. Retry to repair it.',null,completedEras(ctx,paths)));
 try{
  const previous=await readOfflinePackMarker(cache,ctx.manifest,ctx.scope);
  const marker:OfflinePackMarker={schema:2,id:ctx.manifest.id,scope:ctx.scope,verifiedAt:previous?.verifiedAt??new Date().toISOString(),assetCount:count,eraCount:ctx.manifest.eraIds.length,entryUrls:ctx.manifest.entries.map(e=>installedAssetUrl(e,ctx.manifest,ctx.scope))};
  if(!previous)await cache.put(installedMarkerUrl(ctx.manifest,ctx.scope),new Response(JSON.stringify(marker),{headers:{'Content-Type':'application/json'}}));
  if(!await readOfflinePackMarker(cache,ctx.manifest,ctx.scope))throw Error('Readiness marker unavailable');
  // Quota eviction can occur while writing the completion record. Confirm
  // every just-verified entry still exists before acknowledging readiness.
  const present=new Set((await cache.keys()).map(r=>r.url));
  if(marker.entryUrls.some(u=>!present.has(u))){
   const retained=await verifyCache(ctx,cache);
   return result(state(ctx,'partial',retained.size,'Browser storage evicted an installed asset before completion.',null,completedEras(ctx,retained)));
  }
  return result(await withShell(ctx,state(ctx,'ready',count,null,marker.verifiedAt,marker.eraCount)));
 }catch{return result(state(ctx,'error',count,'All assets were read back, but the durable completion record could not be verified. Offline readiness was not saved.',null,completedEras(ctx,paths)));}
}
