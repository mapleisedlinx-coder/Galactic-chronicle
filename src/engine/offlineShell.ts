import {OFFLINE_SHELL_MANIFEST_PATH,offlineShellCacheName,type OfflineAssetManifest,type OfflineShellManifest} from './offlineCatalogContract';
import {sha256Hex} from './offlineCatalogIdentity';

/** A waiting/previous worker cannot certify the current build's cold boot. */
async function currentWorkerMatches(manifest:OfflineAssetManifest,scope:string):Promise<boolean>{
 if(typeof navigator==='undefined'||!('serviceWorker' in navigator)||typeof MessageChannel==='undefined')return false;
 try{
  const controller=navigator.serviceWorker.controller;
  if(!controller||controller.state!=='activated')return false;
  const registration=await navigator.serviceWorker.getRegistration(scope);
  if(!registration||registration.scope!==scope||registration.active?.scriptURL!==controller.scriptURL)return false;
  return await new Promise<boolean>(resolve=>{
   const channel=new MessageChannel();
   const finish=(ok:boolean)=>{clearTimeout(timer);channel.port1.close();resolve(ok);};
   const timer=setTimeout(()=>finish(false),1200);
   channel.port1.onmessage=e=>finish(e.data?.type==='GC_OFFLINE_SHELL_ID'&&e.data.id===manifest.id);
   try{controller.postMessage({type:'GC_OFFLINE_SHELL_ID'},[channel.port2]);}catch{finish(false);}
  });
 }catch{return false;}
}
function validShell(raw:unknown,id:string):raw is OfflineShellManifest{
 if(!raw||typeof raw!=='object')return false;const m=raw as OfflineShellManifest;
 return m.schema===1&&m.id===id&&Array.isArray(m.files)&&m.files.length>2&&m.files.length<=1000&&
 m.files.some(e=>e.path==='index.html')&&m.files.some(e=>e.path.endsWith('.js'))&&m.files.some(e=>e.path.endsWith('.css'))&&
 new Set(m.files.map(e=>e.path)).size===m.files.length&&m.files.every(e=>!!e&&typeof e.path==='string'&&(e.path==='index.html'||/^assets\/[a-z0-9_.-]+\.(?:js|css)$/i.test(e.path))&&
 /^[a-f0-9]{64}$/.test(e.sha256)&&Number.isSafeInteger(e.bytes)&&e.bytes>=0);
}
/** Core shell readiness is independent of the catalog pack marker. Verify the
 * actual active same-build worker and each actual cached core shell byte. */
export async function checkOfflineShellReady(manifest:OfflineAssetManifest,scope:string,storage:CacheStorage):Promise<boolean>{
 if(!await currentWorkerMatches(manifest,scope))return false;
 try{
  const name=offlineShellCacheName(manifest.id,scope);
  if(!await storage.has(name))return false;
  const cache=await storage.open(name),requests=await cache.keys();
  const byPath=new Map<string,Request[]>();
  for(const r of requests){const url=new URL(r.url);url.search='';url.hash='';const a=byPath.get(url.href)??[];a.push(r);byPath.set(url.href,a);}
  const exact=(path:string)=>{const a=byPath.get(new URL(path,scope).href);return a?.length===1?a[0]:undefined;};
  const marker=exact(OFFLINE_SHELL_MANIFEST_PATH);if(!marker)return false;
  const response=await cache.match(marker);if(!response?.ok)return false;
  const raw:unknown=await response.json();if(!validShell(raw,manifest.id))return false;
  for(let i=0;i<raw.files.length;i+=4){
   const verified=await Promise.all(raw.files.slice(i,i+4).map(async file=>{
    const req=exact(file.path);if(!req)return false;const res=await cache.match(req);if(!res?.ok)return false;
    const bytes=await res.arrayBuffer();return bytes.byteLength===file.bytes&&await sha256Hex(bytes)===file.sha256;
   }));
   if(verified.some(x=>!x))return false;
  }
  return currentWorkerMatches(manifest,scope);
 }catch{return false;}
}
