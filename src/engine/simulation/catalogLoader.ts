import { withCivilianInstitutionJobs } from '../civilianCareerCatalog';
import type {
  ActivityData,
  CareerMilestoneData,
  EraTransition,
  EventData,
  ForcePowerData,
  GameCatalog,
  JobData,
  LoadEraDataOptions,
  PlanetData,
  StarshipData,
} from '../types';
import { getEraById } from '../catalogIndex';
import { withServiceJobs } from '../serviceJobCatalog';
import {offlineCatalogSourceKey,catalogAssetUrl,readVerifiedInstalledCatalogResponse,verifyCatalogPayload} from '../offlineCatalogIdentity';

export const DEFAULT_DATA_BASE_PATH = './data';

export const DEFAULT_JOBS_BASE_PATH = DEFAULT_DATA_BASE_PATH;


/** Process-local source provenance only. Never a save field. */
type SourceIdentity = NonNullable<GameCatalog['catalogSource']>;
type EraRows = { jobs: JobData[]; events: EventData[] };
type SharedRows = Pick<GameCatalog,'transitions'|'planets'|'starships'|'forcePowers'|'careerMilestones'|'activities'>;
type Snapshot = { identity: SourceIdentity; shared: SharedRows; eras: Map<string,EraRows> };
type Parts = SharedRows & EraRows & { catalogSource: SourceIdentity };
type Scope = {
  key:string; epoch:number; snapshot?:Snapshot;
  staged: Map<string,Promise<unknown[]>>; standalone:Map<string,unknown[]>;
  pending:Map<string,Promise<Parts>>; stagedShared?:Promise<SharedRows>; refresh?:{era:string;promise:Promise<Parts>};
};
const scopes=new Map<string,Scope>();
const fetcherIds=new WeakMap<NonNullable<LoadEraDataOptions['fetcher']>,number>();
let nextFetcherId=0, nextRevision=0;
function sourceKey(options:LoadEraDataOptions={}):string {
 let custom=0;
 if(options.fetcher){custom=fetcherIds.get(options.fetcher)??++nextFetcherId;fetcherIds.set(options.fetcher,custom);}
 return JSON.stringify([offlineCatalogSourceKey(options.basePath??DEFAULT_DATA_BASE_PATH),custom,options.sourceKey??null]);
}
function scopeFor(options:LoadEraDataOptions):Scope {
 const key=sourceKey(options);let scope=scopes.get(key);
 if(!scope){scope={key,epoch:0,staged:new Map(),standalone:new Map(),pending:new Map()};scopes.set(key,scope);}
 return scope;
}
function current(scope:Scope,epoch:number){return scopes.get(scope.key)===scope&&scope.epoch===epoch;}
export class CatalogLoadError extends Error {
 constructor(readonly kind:'offline'|'unavailable'|'invalid'|'superseded',message:string){super(message);this.name='CatalogLoadError';}
}
function superseded(){return new CatalogLoadError('superseded','A newer catalog request replaced this load.');}
function invalidate(scope:Scope){scope.epoch++;scope.pending.clear();scope.staged.clear();scope.stagedShared=undefined;scope.refresh=undefined;}
/** Historical/transition fallback requires the exact active complete snapshot,
 * not an independently fetched preview or a differently versioned registry. */
export function cachedEraJobs(eraId:string,catalog?:GameCatalog):JobData[]|undefined {
 const identity=catalog?.catalogSource;
 if(!identity)return undefined;
 const active=scopes.get(identity.key)?.snapshot;
 return active?.identity===identity?active.eras.get(eraId)?.jobs:undefined;
}
export function findCachedJob(jobId:string,options:LoadEraDataOptions={}):JobData|undefined {
 const s=scopes.get(sourceKey(options));if(!s)return;
 for(const era of s.snapshot?.eras.values()??[]){const job=era.jobs.find(x=>x.id===jobId);if(job)return job;}
 for(const [key,rows] of s.standalone){if(key.startsWith('jobs_')){const job=(rows as JobData[]).find(x=>x.id===jobId);if(job)return job;}}
}
export function clearEraJobsCache(eraId?:string):void{
 for(const s of scopes.values()){
   invalidate(s);
   if(eraId){s.snapshot?.eras.delete(eraId);s.standalone.delete('jobs_'+eraId);}
   else{if(s.snapshot)s.snapshot.eras.clear();for(const key of s.standalone.keys())if(key.startsWith('jobs_'))s.standalone.delete(key);}
 }
}
export function clearEraDataCaches(eraId?:string):void{
 if(!eraId){for(const s of scopes.values())invalidate(s);scopes.clear();return;}
 for(const s of scopes.values()){invalidate(s);s.snapshot?.eras.delete(eraId);s.standalone.delete('jobs_'+eraId);s.standalone.delete('events_'+eraId);}
}
function dataUrl(file: string, basePath = DEFAULT_DATA_BASE_PATH): string {
  return basePath.replace(/\/+$/, '') + '/' + file + '.json';
}

export function getEraJobsUrl(eraId: string, basePath = DEFAULT_DATA_BASE_PATH): string {
  return dataUrl('jobs_' + encodeURIComponent(eraId.trim()), basePath);
}

export function getEraEventsUrl(eraId: string, basePath = DEFAULT_DATA_BASE_PATH): string {
  return dataUrl('events_' + encodeURIComponent(eraId.trim()), basePath);
}

function readLocalJsonViaXhr(url: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    if (typeof XMLHttpRequest === 'undefined') {
      reject(new Error(`XMLHttpRequest unavailable for local asset ${url}`));
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.overrideMimeType?.('application/json');
    xhr.onload = () => {
      if (xhr.status === 0 || (xhr.status >= 200 && xhr.status < 300)) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch (parseErr) {
          reject(parseErr);
        }
      } else {
        reject(new Error(`Local XHR failed for ${url} (status ${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error(`Local XHR network error for ${url}`));
    xhr.send();
  });
}


function immutable<T>(input:T):T{
 // The authored JSON is data only; copy before freezing so a supplied fetcher
 // cannot mutate published nested rows or be mutated by our catalog.
 const snapshot=typeof structuredClone==='function'?structuredClone(input):JSON.parse(JSON.stringify(input)) as T;
 function freeze(value:unknown){if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const v of Object.values(value))freeze(v);Object.freeze(value);}}
 freeze(snapshot);return snapshot;
}
async function fetchJsonArray<T>(url:string,label:string,options:LoadEraDataOptions):Promise<T[]>{
 let payload:unknown;
 if(options.fetcher){payload=await options.fetcher(url);}
 else{
   const exactUrl=catalogAssetUrl(url);
   try{
     const response=await readVerifiedInstalledCatalogResponse(exactUrl)??await fetch(exactUrl,{headers:{Accept:'application/json'}});
     if(!response.ok&&response.status!==0)throw new CatalogLoadError('unavailable','Unable to load '+label+' (HTTP '+response.status+').');
     try{payload=await response.json();}catch{throw new CatalogLoadError('invalid','Invalid JSON for '+label+'.');}
   }catch(err){
     if(err instanceof CatalogLoadError&&err.kind==='invalid')throw err;
     if(typeof window!=='undefined'&&window.location?.protocol==='file:')payload=await readLocalJsonViaXhr(url);
     else if(err instanceof CatalogLoadError)throw err;
     else throw new CatalogLoadError(typeof navigator!=='undefined'&&navigator.onLine===false?'offline':'unavailable','Unable to load '+label+'.');
   }
   if(!await verifyCatalogPayload(exactUrl,payload))throw new CatalogLoadError('invalid','Catalog content does not match the installed build: '+label+'.');
 }
 if(!Array.isArray(payload))throw new CatalogLoadError('invalid','Invalid '+label+' payload at '+url+': expected JSON array.');
 if(!payload.length||payload.some(row=>!row||typeof row!=='object'||typeof row.id!=='string'||!row.id.trim()))
   throw new CatalogLoadError('invalid','Invalid '+label+' payload at '+url+': expected nonempty registry rows with IDs.');
 if(new Set(payload.map(row=>row.id)).size!==payload.length)throw new CatalogLoadError('invalid','Duplicate registry IDs in '+label+'.');
 return payload as T[];
}
function jobsValid(rows:JobData[],eraId:string){
 return rows.every(job=>Array.isArray(job.era)&&job.era.includes(eraId)&&typeof job.title==='string'&&Number.isFinite(job.rankTier)&&job.requirements&&job.riskLevel);
}
function eventsValid(rows:EventData[]){return rows.every(event=>typeof event.title==='string'&&Array.isArray(event.choices)&&event.choices.length>0);}
function sharedValid(file:string,rows:unknown[]):boolean{
 switch(file){
 case 'transitions':return (rows as EraTransition[]).every(row=>!!row.from_era&&!!row.to_era&&!!row.faction_outcomes);
 case 'planets':return (rows as PlanetData[]).every(row=>typeof row.name==='string'&&!!row.controlling_faction_by_era);
 case 'starships':return (rows as StarshipData[]).every(row=>typeof row.name==='string'&&Array.isArray(row.eras)&&Number.isFinite(row.price));
 case 'force_powers':return (rows as ForcePowerData[]).every(row=>typeof row.name==='string'&&Number.isFinite(row.min_force_stat));
 case 'career_milestones':return (rows as CareerMilestoneData[]).every(row=>Array.isArray(row.choices)&&row.choices.length>0);
 case 'activities':return (rows as ActivityData[]).every(row=>typeof row.name==='string'&&Number.isFinite(row.cost));
 default:return false;
 }
}
async function readRows(s:Scope,epoch:number,file:string,options:LoadEraDataOptions):Promise<unknown[]>{
 const key=epoch+':'+file;let pending=s.staged.get(key);if(pending)return pending;
 pending=(async()=>{
   const jobs=file.startsWith('jobs_'),events=file.startsWith('events_'),era=file.slice(jobs?5:7);
   const raw=await fetchJsonArray<unknown>(dataUrl(jobs?'jobs_'+encodeURIComponent(era.trim()):events?'events_'+encodeURIComponent(era.trim()):file,options.basePath),file,options);
   let rows=raw;
   if(jobs){
     if(!jobsValid(raw as JobData[],era))throw new CatalogLoadError('invalid','Malformed jobs for '+era+'.');
     rows=withCivilianInstitutionJobs(era,withServiceJobs(era,raw as JobData[]));
     if(!jobsValid(rows as JobData[],era)||new Set((rows as JobData[]).map(j=>j.id)).size!==rows.length)throw new CatalogLoadError('invalid','Malformed jobs for '+era+'.');
   }else if(events?!eventsValid(raw as EventData[]):!sharedValid(file,raw)){
     throw new CatalogLoadError('invalid',events?'Malformed events for '+era+'.':'Malformed shared galactic registry '+file+'.');
   }
   if(!current(s,epoch))throw superseded();
   return immutable(rows);
 })();
 s.staged.set(key,pending);
 // Keep only in-flight requests. A successful staged row is NOT committed
 // unless the complete required cohort validates; failures retry all rows.
 void pending.finally(()=>{if(s.staged.get(key)===pending)s.staged.delete(key);}).catch(()=>{});
 return pending;
}
const sharedFiles={transitions:'transitions',planets:'planets',starships:'starships',forcePowers:'force_powers',careerMilestones:'career_milestones',activities:'activities'} as const;
function committed(s:Scope,file:string):unknown[]|undefined{
 const a=s.snapshot;if(!a)return;
 if(file.startsWith('jobs_'))return a.eras.get(file.slice(5))?.jobs;
 if(file.startsWith('events_'))return a.eras.get(file.slice(7))?.events;
 const key=(Object.keys(sharedFiles) as (keyof SharedRows)[]).find(k=>sharedFiles[k]===file);return key?a.shared[key]:undefined;
}
async function standalone<T>(file:string,options:LoadEraDataOptions={}):Promise<T[]>{
 const s=scopeFor(options),epoch=s.epoch;
 if(!options.forceReload){const cached=committed(s,file)??s.standalone.get(file);if(cached)return cached as T[];}
 const rows=await readRows(s,epoch,file,options);
 if(!current(s,epoch))throw superseded();
 // Useful for explicit standalone callers, but not authoritative fallback.
 s.standalone.set(file,rows);return rows as T[];
}
export function loadJobsForEra(eraId:string,options:LoadEraDataOptions={}):Promise<JobData[]>{
 if(!eraId.trim())return Promise.reject(new CatalogLoadError('invalid','Cannot load era jobs without a valid eraId.'));
 return standalone<JobData>('jobs_'+eraId.trim(),options);
}
export function loadEventsForEra(eraId:string,options:LoadEraDataOptions={}):Promise<EventData[]>{
 if(!eraId.trim())return Promise.reject(new CatalogLoadError('invalid','Cannot load era events without a valid eraId.'));
 return standalone<EventData>('events_'+eraId.trim(),options);
}
function sharedCatalog<T>(file:string){
 return {url:(basePath=DEFAULT_DATA_BASE_PATH)=>dataUrl(file,basePath),load:(options:LoadEraDataOptions={})=>standalone<T>(file,options)};
}
export const {load:loadTransitions,url:getTransitionsUrl}=sharedCatalog<EraTransition>('transitions');
export const {load:loadPlanets,url:getPlanetsUrl}=sharedCatalog<PlanetData>('planets');
export const {load:loadStarships,url:getStarshipsUrl}=sharedCatalog<StarshipData>('starships');
export const {load:loadForcePowers,url:getForcePowersUrl}=sharedCatalog<ForcePowerData>('force_powers');
export const {load:loadCareerMilestones,url:getCareerMilestonesUrl}=sharedCatalog<CareerMilestoneData>('career_milestones');
export const {load:loadActivities,url:getActivitiesUrl}=sharedCatalog<ActivityData>('activities');
function parts(snapshot:Snapshot,era:EraRows):Parts{return {...snapshot.shared,...era,catalogSource:snapshot.identity};}
async function prepare(s:Scope,era:string,options:LoadEraDataOptions):Promise<Parts>{
 const force=!!options.forceReload;
 if(!force&&s.refresh?.era===era)return s.refresh.promise;
 if(!force&&s.refresh){try{await s.refresh.promise;}catch{/* retry only the same source */}return prepare(s,era,options);}
 if(!force){
   const snap=s.snapshot,existing=snap?.eras.get(era);if(snap&&existing)return parts(snap,existing);
   const pending=s.pending.get(era);if(pending)return pending;
 }else invalidate(s);
 const epoch=s.epoch,opening=s.snapshot;
 const load=(file:string)=>readRows(s,epoch,file,options);
 const pending=(async()=>{
   const shared=force||!opening?(s.stagedShared??=Promise.all(Object.entries(sharedFiles).map(async([key,file])=>[key,await load(file)] as const)).then(entries=>Object.fromEntries(entries) as SharedRows)):Promise.resolve(opening.shared);
   const [jobs,events,stagedShared]=await Promise.all([load('jobs_'+era),load('events_'+era),shared]);
   if(!current(s,epoch))throw superseded();
   // Normal concurrent first loads may share one staged immutable source; use
   // its committed shared snapshot (same exact identity) rather than replacing
   // it and discarding another era. Forced reload commits a wholly new snapshot.
   let snap=s.snapshot;
   if(force||!snap){
     snap={identity:Object.freeze({key:s.key,revision:++nextRevision}),shared:stagedShared,eras:new Map()};
     s.snapshot=snap;s.standalone.clear();
   }
   const data={jobs:jobs as JobData[],events:events as EventData[]};
   snap.eras.set(era,data);
   return parts(snap,data);
 })();
 s.pending.set(era,pending);if(force)s.refresh={era,promise:pending};
 void pending.finally(()=>{if(s.pending.get(era)===pending)s.pending.delete(era);if(s.refresh?.promise===pending)s.refresh=undefined;if(current(s,epoch)&&s.pending.size===0)s.stagedShared=undefined;}).catch(()=>{});
 return pending;
}
export async function hydrateCatalogForEra(baseCatalog:GameCatalog,eraId:string,options:LoadEraDataOptions={}):Promise<GameCatalog>{
 if(!getEraById(baseCatalog,eraId))throw new CatalogLoadError('invalid','Unknown galactic era: '+eraId);
 return {...baseCatalog,...await prepare(scopeFor(options),eraId,options)};
}
/**
 * Startup helper that resolves the target era and dynamically fetches
 * `data/jobs_[era_id].json`, `data/events_[era_id].json`, and `data/transitions.json`.
 */
export async function initializeEngineForEra(
  baseCatalog: GameCatalog,
  eraId: string,
  options: LoadEraDataOptions = {}
): Promise<{
  catalog: GameCatalog;
  jobs: JobData[];
  events: EventData[];
  transitions: EraTransition[];
  eraId: string;
}> {
  const validEra = getEraById(baseCatalog, eraId) ?? baseCatalog.eras[0];
  if (!validEra) {
    throw new Error('Catalog must contain at least one era.');
  }
  const catalog = await hydrateCatalogForEra(baseCatalog, validEra.id, options);
  return {
    eraId: validEra.id,
    jobs: catalog.jobs,
    events: catalog.events,
    transitions: catalog.transitions,
    catalog,
  };
}
