import {OFFLINE_INSTALL_QUERY,OFFLINE_MARKER_PATH,OFFLINE_REQUIRED_ASSET_COUNT,OFFLINE_VERSION_QUERY,installedCacheName,type OfflineAssetManifest,type OfflineManifestEntry} from './offlineCatalogContract';

declare const __GC_OFFLINE_MANIFEST__:OfflineAssetManifest|undefined;
export function offlineAssetManifest():OfflineAssetManifest|undefined {
 return typeof __GC_OFFLINE_MANIFEST__==='undefined'?undefined:__GC_OFFLINE_MANIFEST__;
}
export interface OfflinePackMarker {schema:2;id:string;scope:string;verifiedAt:string;assetCount:number;eraCount:number;entryUrls:string[];playVerifiedAt?:string}
export function offlineScope(base?:string):string {
 const fallback=typeof document!=='undefined'?document.baseURI:typeof location!=='undefined'?location.href:'https://local.invalid/';
 const u=new URL('./',base||fallback);u.search='';u.hash='';
 return u.href;
}
export function offlineCatalogSourceKey(basePath='./data'):string {
 const scope=offlineScope(),base=new URL(basePath.replace(/\/+$/,'')+'/',scope);
 base.search='';base.hash='';
 return JSON.stringify([offlineAssetManifest()?.id??'unbundled',base.href]);
}
export function assetEntry(path:string,manifest:OfflineAssetManifest,scope=offlineScope()):OfflineManifestEntry|undefined {
 try{
  const u=new URL(path,scope);u.search='';u.hash='';
  return manifest.entries.find(e=>new URL(e.path,scope).href===u.href);
 }catch{return;}
}
/** Canonical JSON requests carry the full immutable content identity. Stamped
 * banner paths remain exactly as authored, and file:// XHR keeps its path. */
export function installedAssetUrl(entry:OfflineManifestEntry,manifest:OfflineAssetManifest,scope=offlineScope()):string{
 const u=new URL(entry.path,scope);
 if(entry.kind==='json'&&u.protocol!=='file:')u.searchParams.set(OFFLINE_VERSION_QUERY,manifest.id);
 return u.href;
}
export function catalogAssetUrl(path:string):string {
 const manifest=offlineAssetManifest();if(!manifest)return path;
 const scope=offlineScope(),entry=assetEntry(path,manifest,scope);
 if(!entry||new URL(entry.path,scope).protocol==='file:')return path;
 return installedAssetUrl(entry,manifest,scope);
}
export function installFetchUrl(entry:OfflineManifestEntry,manifest:OfflineAssetManifest,scope=offlineScope()):string{
 const u=new URL(installedAssetUrl(entry,manifest,scope));
 if(u.protocol!=='file:')u.searchParams.set(OFFLINE_INSTALL_QUERY,'1');
 return u.href;
}
export function installedMarkerUrl(manifest:OfflineAssetManifest,scope=offlineScope()):string{
 const u=new URL(OFFLINE_MARKER_PATH,scope);u.searchParams.set(OFFLINE_VERSION_QUERY,manifest.id);return u.href;
}
export async function sha256Hex(bytes:ArrayBuffer):Promise<string|undefined>{
 try{
  const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
 }catch{return;}
}
function canonicalBytes(payload:unknown):ArrayBuffer|undefined{
 try{
  // Installed catalogs are all authored JSON arrays with meaningful registry
  // rows, never HTML or an arbitrary successful response.
  if(!Array.isArray(payload)||!payload.length||payload.some(x=>!x||typeof x!=='object'||typeof x.id!=='string'||!x.id))return;
  const raw=new TextEncoder().encode(JSON.stringify(payload));return raw.buffer;
 }catch{return;}
}
export async function verifyCatalogPayload(path:string,payload:unknown,manifest=offlineAssetManifest(),scope=offlineScope()):Promise<boolean>{
 if(!manifest)return true; // no Vite build in unit-test/custom fetcher environment
 const entry=assetEntry(path,manifest,scope);if(!entry||entry.kind!=='json')return false;const requested=new URL(path,scope);if(requested.searchParams.has(OFFLINE_VERSION_QUERY)&&requested.searchParams.get(OFFLINE_VERSION_QUERY)!==manifest.id)return false;
 const bytes=canonicalBytes(payload);return !!bytes&&bytes.byteLength===entry.bytes&&await sha256Hex(bytes)===entry.sha256;
}
export async function verifyOfflineResponse(response:Response,entry:OfflineManifestEntry):Promise<boolean>{
 if(!response.ok)return false;
 try{
   const bytes=entry.kind==='json'?canonicalBytes(await response.clone().json()):await response.clone().arrayBuffer();
   return !!bytes&&bytes.byteLength===entry.bytes&&await sha256Hex(bytes)===entry.sha256;
 }catch{return false;}
}
export function validOfflinePackMarker(raw:unknown,manifest:OfflineAssetManifest,scope=offlineScope()):raw is OfflinePackMarker{
 if(!raw||typeof raw!=='object')return false;const m=raw as Partial<OfflinePackMarker>;
 return m.schema===2&&m.id===manifest.id&&m.scope===scope&&m.assetCount===OFFLINE_REQUIRED_ASSET_COUNT&&m.assetCount===manifest.entries.length&&m.eraCount===manifest.eraIds.length&&Array.isArray(m.entryUrls)&&JSON.stringify(m.entryUrls)===JSON.stringify(manifest.entries.map(e=>installedAssetUrl(e,manifest,scope)))&&typeof m.verifiedAt==='string'&&Number.isFinite(Date.parse(m.verifiedAt))&&(m.playVerifiedAt===undefined||typeof m.playVerifiedAt==='string'&&Number.isFinite(Date.parse(m.playVerifiedAt)));
}
export async function readOfflinePackMarker(cache:Cache,manifest:OfflineAssetManifest,scope=offlineScope()):Promise<OfflinePackMarker|undefined>{
 try{
  const response=await cache.match(installedMarkerUrl(manifest,scope));
  if(!response?.ok)return;const m:unknown=await response.json();return validOfflinePackMarker(m,manifest,scope)?m:undefined;
 }catch{return;}
}
/** Never read another version or scope and never treat a stale marker as the
 * requested response: even a committed entry is rechecked before hydration. */
export async function readVerifiedInstalledCatalogResponse(path:string):Promise<Response|undefined>{
 const manifest=offlineAssetManifest();if(!manifest||typeof caches==='undefined')return;
 const scope=offlineScope(),entry=assetEntry(path,manifest,scope);
 if(!entry||entry.kind!=='json')return;const requested=new URL(path,scope);if(requested.searchParams.has(OFFLINE_VERSION_QUERY)&&requested.searchParams.get(OFFLINE_VERSION_QUERY)!==manifest.id)return;
 try{
  const cacheName=installedCacheName(manifest.id);
  if(!(await caches.has(cacheName)))return;
  const cache=await caches.open(cacheName);
  if(!await readOfflinePackMarker(cache,manifest,scope))return;
  const response=await cache.match(installedAssetUrl(entry,manifest,scope));
  return response&&await verifyOfflineResponse(response,entry)?response:undefined;
 }catch{return;}
}
