import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import fs from 'node:fs';
import os from 'node:os';
import {parseImportedSaveJson} from '../src/engine/saves/importSave.ts';
import {BASE_CATALOG} from '../src/engine/catalog.ts';
import {buildCatalogForEra,makeSeededRng,jobsForEra,TRANSITIONS,MILESTONES} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,resolveEventChoice,getEventById,resolveEraTransition,getTransitionOutcomeForCharacter,resolveCareerMilestone,applyForJob,migrateCharacterState,hydrateCatalogForEra} from '../src/engine/engine.ts';
import {resolveTurningPointChoice} from '../src/engine/dramaticPacing.ts';
import {deferPromotionReminder} from '../src/engine/simulation/promotionOffer.ts';
import {resolveCurrentWorldArrivalChoice,getWorldArrivalView} from '../src/engine/worldStory/arrivals.ts';
import {dismissPendingElectionResolution} from '../src/engine/elections.ts';
import {checkJobEligibility} from '../src/engine/simulation/employment.ts';
import {clearEraDataCaches} from '../src/engine/simulation/catalogLoader.ts';
import {createLocalFileFetcher} from '../src/testing/catalogFetcher.ts';
import {SAVE_SLOTS_STORAGE_KEY,getDurableSlotRevision,exportCharacterSaveJson,saveCharacterToSlot} from '../src/engine/saves/slots.ts';
const cats=new Map(BASE_CATALOG.eras.map(e=>[e.id,buildCatalogForEra(e.id)]));
const nativeNow=Date.now,nativeRandom=Math.random;
const modes=['casual','standard','hard','survival'];
function bind(seed){const r=makeSeededRng(seed);let n=1701500000000+seed*10000;Math.random=r;Date.now=()=>n++;return r}
function settle(s,rng){let c=cats.get(s.eraId);
 if(s.pendingTransitionId){const tr=TRANSITIONS.find(t=>t.id===s.pendingTransitionId);if(!tr)return s;const tc=buildCatalogForEra(tr.from_era,jobsForEra(tr.to_era));const route=getTransitionOutcomeForCharacter(tr,s,tc).choices[0];if(route)s=resolveEraTransition(s,route.id,tc,rng).state;c=cats.get(s.eraId)}
 if(s.electionState?.pendingResolution)s=dismissPendingElectionResolution(s);
 if(s.pendingTurningPoint)s=resolveTurningPointChoice(s,s.pendingTurningPoint.choices[0].id,c).state;
 if(s.pendingCareerMilestoneId){const m=MILESTONES.find(m=>m.id===s.pendingCareerMilestoneId);if(m)s=resolveCareerMilestone(s,m.choices[0].id,c).state}
 for(let j=0;s.alive&&s.pendingEventId&&j<10;j++){const event=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;if(!event)break;let ok=false;for(const o of event.choices){const a=resolveEventChoice(s,o.id,c,rng);if(a.success||!a.state.pendingEventId){s=a.state;ok=true;break}}if(!ok)break}
 if(s.pendingPromotionOffer)s=deferPromotionReminder(s);
 if(s.worldStory?.pendingArrival&&s.alive&&!s.prison){for(const o of getWorldArrivalView(s,c)?.choices??[]){const a=resolveCurrentWorldArrivalChoice(s,o.id,c,rng);if(a.success){s=a.state;break}}}
 return s;
}
const annual=[],migration=[],importTiming=[],serial=[],initial=[],final=[],states=[],pairs=[],idempotent=[],starts=[],failures=[],cold=[],warm=[],revisions=[];
const q=(a)=>{a=[...a].sort((x,y)=>x-y);return {n:a.length,p50:+a[Math.ceil(.5*a.length)-1].toFixed(3),p95:+a[Math.ceil(.95*a.length)-1].toFixed(3),max:+a.at(-1).toFixed(3)}};
try{
 for(const e of BASE_CATALOG.eras){
  clearEraDataCaches();const fetcher=createLocalFileFetcher();let t=performance.now();await hydrateCatalogForEra(BASE_CATALOG,e.id,{fetcher});cold.push(performance.now()-t);t=performance.now();await hydrateCatalogForEra(BASE_CATALOG,e.id,{fetcher});warm.push(performance.now()-t);
 }
 for(const [ei,era] of BASE_CATALOG.eras.entries())for(const [mi,mode] of modes.entries()){
  const seed=109000+ei*4+mi,r=bind(seed);const c=cats.get(era.id);
  let s=createCharacter(c,{name:'Portability QA '+ei+' '+mode,eraId:era.id,speciesId:'human',factionId:'independent_civilian',startingAge:25,forceSensitive:false,sandboxRules:{difficulty:mode}},r);
  for(const job of c.jobs.filter(j=>j.rankTier===1&&j.faction==='independent_civilian')){if(checkJobEligibility(s,job,c).eligible){const h=applyForJob(s,job.id,c);if(h.success){s=h.state;break}}}
  initial.push(Buffer.byteLength(JSON.stringify(s)));starts.push({era:era.id,mode,job:s.currentJobId});
  let ages=0;
  for(let step=0;step<8&&s.alive;step++){
   s=settle(s,bind(seed*10+step));const catalog=cats.get(s.eraId);if(!s.alive)break;
   const input=structuredClone(s),r1=bind(seed*20+step);let t=performance.now();const next=ageUpYear(input,catalog,r1);annual.push(performance.now()-t);if(next.age!==s.age+1){failures.push({era:era.id,mode,age:s.age,pending:s.pendingEventId??s.pendingTransitionId??s.pendingCareerMilestoneId??'other'});break}
   const r2=bind(seed*20+step);const replay=ageUpYear(structuredClone(s),catalog,r2);
   const a=JSON.stringify(next),b=JSON.stringify(replay);
   const keys=Object.keys(next).filter(k=>JSON.stringify(next[k])!==JSON.stringify(replay[k]));
   const normalizeHistory=(rows)=>rows?.map(({id,...rest})=>rest);
   const semanticKeys=keys.filter(k=>k==='chronicle'?JSON.stringify(normalizeHistory(next.chronicle))!==JSON.stringify(normalizeHistory(replay.chronicle)):k==='milestoneArchive'?JSON.stringify({...next.milestoneArchive,entries:normalizeHistory(next.milestoneArchive?.entries)})!==JSON.stringify({...replay.milestoneArchive,entries:normalizeHistory(replay.milestoneArchive?.entries)}):true);
   pairs.push({era:era.id,mode,age:next.age,equal:a===b,keys,semanticKeys});
   t=performance.now();const json=exportCharacterSaveJson(next);serial.push(performance.now()-t);const payload=JSON.parse(json);t=performance.now();const m=migrateCharacterState(payload.state,false);migration.push(performance.now()-t);if(!m){failures.push({era:era.id,mode,age:next.age,migration:false});break}
   t=performance.now();const parsed=parseImportedSaveJson(json);importTiming.push(performance.now()-t);if(!parsed.success){failures.push({era:era.id,mode,age:next.age,import:parsed.error});break;}
   const m2=migrateCharacterState(JSON.parse(JSON.stringify(m)),false);
   idempotent.push({era:era.id,mode,age:next.age,equal:JSON.stringify(m)===JSON.stringify(m2),keys:Object.keys(m).filter(k=>JSON.stringify(m[k])!==JSON.stringify(m2?.[k])).slice(0,12),difficulty:m.sandboxRules?.difficulty});
   s=next;ages++;
  }
  final.push(Buffer.byteLength(JSON.stringify(s)));states.push(s);
 }
 const top=states.sort((a,b)=>JSON.stringify(b).length-JSON.stringify(a).length).slice(0,5);
 const map=Object.fromEntries(top.map((s,i)=>['slot_'+(i+1),{slotId:'slot_'+(i+1),updatedAt:'2026-12-31T00:00:00.000Z',state:s}]));
 const raw=JSON.stringify(map);globalThis.window={localStorage:{getItem:k=>k===SAVE_SLOTS_STORAGE_KEY?raw:null}};
 for(let i=0;i<100;i++){let t=performance.now();const r=await getDurableSlotRevision('slot_'+(i%5+1));revisions.push(performance.now()-t);assert.ok(r)}
 const modernRows=new Map(),modernRevisions=[],modernWrites=[];
 globalThis.window={localStorage:{getItem:k=>modernRows.get(k)??null,setItem:(k,v)=>modernRows.set(k,String(v)),removeItem:k=>modernRows.delete(k)}};
 for(let i=0;i<top.length;i++){let t=performance.now();const committed=saveCharacterToSlot(top[i],'slot_'+(i+1),false,null);modernWrites.push(performance.now()-t);assert.ok(committed?.success,committed?.error);}
 for(let i=0;i<100;i++){let t=performance.now();const r=await getDurableSlotRevision('slot_'+(i%5+1));modernRevisions.push(performance.now()-t);assert.ok(typeof r==='string'&&r.length<256,'opaque current save token');}
 const data={environment:{platform:os.platform(),cpus:os.cpus().length,node:process.version},p50p95:{coldCatalogMs:q(cold),warmCatalogMs:q(warm),ageupMs:q(annual),migrationMs:q(migration),importMs:q(importTiming),exportMs:q(serial),initialStateBytes:q(initial),finalStateBytes:q(final),fiveLargestSlotsRevisionMs:q(revisions),modernFiveSlotWriteMs:q(modernWrites),modernFiveSlotRevisionMs:q(modernRevisions)},pairs:{n:pairs.length,equal:pairs.filter(x=>x.equal).length,differences:pairs.filter(x=>!x.equal).slice(0,10),sameExceptChronicleIds:pairs.filter(x=>!x.semanticKeys.length).length,keyCounts:Object.fromEntries([...new Set(pairs.flatMap(x=>x.keys))].map(k=>[k,pairs.filter(p=>p.keys.includes(k)).length])),semanticDifferences:pairs.filter(p=>p.semanticKeys.length).slice(0,20)},migration:{n:idempotent.length,idempotent:idempotent.filter(x=>x.equal).length,differences:idempotent.filter(x=>!x.equal).slice(0,10)},fiveSlotBytes:Buffer.byteLength(raw),modernFiveSlotBytes:Buffer.byteLength(modernRows.get(SAVE_SLOTS_STORAGE_KEY)??''),estimatedLocalStorageUtf16Bytes:raw.length*2,failures,starts,finalSizes:final};
 if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(data,null,2));console.log(JSON.stringify(data,null,2))
}finally{Date.now=nativeNow;Math.random=nativeRandom}
