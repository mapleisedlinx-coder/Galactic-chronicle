// Independent UI-independent actual life workloads. No player saves.
// Generated ordinary lives; same seeded policies and stable clock per sample.
// Run with node --import tsx scripts/audit-runtime-hotpaths-next.mjs [report.json]
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import {performance} from 'node:perf_hooks';import {createHash} from 'node:crypto';
import {BASE_CATALOG} from '../src/engine/catalog.ts';
import {buildCatalogForEra,makeSeededRng,jobsForEra,TRANSITIONS,MILESTONES} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,applyForJob,getEventById,resolveEventChoice,resolveEraTransition,getTransitionOutcomeForCharacter,resolveCareerMilestone,migrateCharacterState,getAnnualEconomyBreakdown,getVoyageMapSummary,getQuickTravelSummary} from '../src/engine/engine.ts';
import {resolveTurningPointChoice} from '../src/engine/dramaticPacing.ts';
import {deferPromotionReminder} from '../src/engine/simulation/promotionOffer.ts';
import {dismissPendingElectionResolution} from '../src/engine/elections.ts';
import {getWorldArrivalView,resolveCurrentWorldArrivalChoice} from '../src/engine/worldStory/arrivals.ts';
import {checkJobEligibility,createJobEligibilityChecker} from '../src/engine/simulation/employment.ts';
import {computeTopArbitrageRoutes} from '../src/engine/tacticalFeedback.ts';
import {planetEconomy} from '../src/engine/regions.ts';
import {regionalCausesAt} from '../src/engine/regionalCauses.ts';
import {regionalLedger} from '../src/engine/regionalLedger.ts';
import {getGalacticMarketQuotes} from '../src/engine/galacticMarket.ts';
import {exportCharacterSaveJson} from '../src/engine/saves/slots.ts';
import {parseImportedSaveJson} from '../src/engine/saves/importSave.ts';
const cats=new Map(BASE_CATALOG.eras.map(e=>[e.id,buildCatalogForEra(e.id)]));
const nativeNow=Date.now,nativeRandom=Math.random,rows=[],measurements={},anomalies=[];
const modes=['standard','survival'];let clock=0;
function bind(seed){Math.random=makeSeededRng(seed);clock=1711121000000+seed*10000;Date.now=()=>clock++;return makeSeededRng(seed);}
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const bench=(name,fn,n=5)=>{const times=[];let value,firstHash;for(let i=0;i<n;i++){const t=performance.now();value=fn();times.push(performance.now()-t);const h=digest(name==='export'?(()=>{const {exportedAt,...rest}=JSON.parse(value);return rest;})():value);firstHash??=h;assert.equal(h,firstHash,name+' deterministic pure output');}(measurements[name]??=[]).push(...times);return {value,hash:firstHash};};
const q=a=>{const v=[...a].sort((x,y)=>x-y);return {n:v.length,p50:+v[Math.ceil(v.length*.5)-1].toFixed(3),p95:+v[Math.ceil(v.length*.95)-1].toFixed(3),max:+v.at(-1).toFixed(3)};};
function settle(s,rng){
 let c=cats.get(s.eraId);
 if(s.pendingTransitionId){const tr=TRANSITIONS.find(t=>t.id===s.pendingTransitionId);if(tr){const tc=buildCatalogForEra(tr.from_era,jobsForEra(tr.to_era));const route=getTransitionOutcomeForCharacter(tr,s,tc).choices[0];if(route)s=resolveEraTransition(s,route.id,tc,rng).state;c=cats.get(s.eraId);}}
 if(s.electionState?.pendingResolution)s=dismissPendingElectionResolution(s);
 if(s.pendingTurningPoint)s=resolveTurningPointChoice(s,s.pendingTurningPoint.choices[0].id,c).state;
 if(s.pendingCareerMilestoneId){const m=MILESTONES.find(x=>x.id===s.pendingCareerMilestoneId);if(m)s=resolveCareerMilestone(s,m.choices[0].id,c).state;}
 for(let j=0;s.alive&&s.pendingEventId&&j<10;j++){const e=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;if(!e)break;let ok=false;for(const choice of e.choices){const r=resolveEventChoice(s,choice.id,c,rng);if(r.success||!r.state.pendingEventId){s=r.state;ok=true;break;}}if(!ok)break;}
 if(s.pendingPromotionOffer)s=deferPromotionReminder(s);
 if(s.worldStory?.pendingArrival){for(const ch of getWorldArrivalView(s,c)?.choices??[]){const r=resolveCurrentWorldArrivalChoice(s,ch.id,c,rng);if(r.success){s=r.state;break;}}}
 return s;
}
const cpustart=process.cpuUsage(),memoryStart=process.memoryUsage(),wallStart=performance.now(),hostLoad=os.loadavg();
try{
 for(const [ei,era] of BASE_CATALOG.eras.entries())for(const [mi,mode] of modes.entries()){
  const seed=112000+ei*2+mi,r=bind(seed),c=cats.get(era.id);
  let s=createCharacter(c,{name:'Runtime audit '+era.id+' '+mode,eraId:era.id,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:25,sandboxRules:{difficulty:mode}},r);
  for(const j of c.jobs.filter(j=>j.rankTier===1&&j.faction==='independent_civilian')){if(checkJobEligibility(s,j,c).eligible){const h=applyForJob(s,j.id,c);if(h.success){s=h.state;break;}}}
  let annual=0;for(let k=0;k<8&&s.alive;k++){s=settle(s,bind(seed*10+k));if(!s.alive)break;const catalog=cats.get(s.eraId),input=structuredClone(s),t=performance.now(),n=ageUpYear(input,catalog,bind(seed*20+k));(measurements.ageup??=[]).push(performance.now()-t);
   if(n.currentYear!==s.currentYear+1){anomalies.push({era:era.id,mode,age:s.age,pending:s.pendingEventId??s.pendingTransitionId??'other'});break;}s=n;annual++;}
  if(!s.alive)continue;
  s=settle(s,bind(seed*30));const catalog=cats.get(s.eraId),inputHash=digest(s);
  // Unmodified actual snapshot after genuine 8-year adult window.
  const perJob=bench('careerEligibilityIndividual',()=>catalog.jobs.map(j=>checkJobEligibility(s,j,catalog)),3);
  const batch=bench('careerEligibilityBatched',()=>catalog.jobs.map(createJobEligibilityChecker(s,catalog)),3);
  assert.equal(perJob.hash,batch.hash,'batch check exact semantic equivalence');
  const annualQ=bench('annualForecast',()=>getAnnualEconomyBreakdown(s,catalog,true));
  const local=bench('singlePlanetEconomy',()=>planetEconomy(s,catalog,s.currentPlanetId),20);
  const whole=bench('allPlanetEconomy',()=>catalog.planets.map(p=>planetEconomy(s,catalog,p.id)),5);
  const causes=bench('allTypedCauses',()=>catalog.planets.map(p=>regionalCausesAt(s,p.id)),5);
  const ledger=bench('causalLedgerRead',()=>regionalLedger(s),12);
  const market=bench('localMarketQuotes',()=>getGalacticMarketQuotes(s,catalog),8);
  const map=bench('actualVoyageMap',()=>getVoyageMapSummary(s,catalog),5);
  const routes=bench('topArbitrageRoutes',()=>computeTopArbitrageRoutes(s,catalog,16),5);
  const exported=bench('export',()=>exportCharacterSaveJson(s),5);
  const imported=bench('importFull',()=>parseImportedSaveJson(exported.value),5);assert.ok(imported.value.success,imported.value.error);
  const migrated=bench('migration',()=>migrateCharacterState(JSON.parse(JSON.stringify(s)),false),5);assert.ok(migrated.value);
  assert.equal(digest(s),inputHash,'all previews and migration must not mutate source');
  rows.push({era:era.id,actualEra:s.eraId,mode,age:s.age,annual,credits:s.credits,jobs:catalog.jobs.length,planets:catalog.planets.length,stateBytes:Buffer.byteLength(JSON.stringify(s)),ledgerRecords:ledger.value.records.length,ledgerEffects:ledger.value.effects.length,hashes:{career:perJob.hash,annual:annualQ.hash,local:local.hash,all:whole.hash,causes:causes.hash,ledger:ledger.hash,market:market.hash,map:map.hash,routes:routes.hash,migration:migrated.hash,import:imported.hash}});
 }
 const actualDir=process.argv.find(a=>a.startsWith('--actual-saves='))?.slice('--actual-saves='.length);
 if(actualDir){
  for(const filename of fs.readdirSync(actualDir).filter(x=>x.endsWith('.json')&&x.includes('-60.')).sort()){
   const s=JSON.parse(fs.readFileSync(actualDir+'/'+filename,'utf8')),catalog=cats.get(s.eraId);if(!catalog||!s.alive)continue;
   const before=digest(s),annualQ=bench('matureAnnualForecast',()=>getAnnualEconomyBreakdown(s,catalog,true)),ledger=bench('matureLedgerRead',()=>regionalLedger(s),8),map=bench('matureVoyageMap',()=>getVoyageMapSummary(s,catalog),3),routes=bench('matureArbitrageRoutes',()=>computeTopArbitrageRoutes(s,catalog,16),3),migrate=bench('matureMigration',()=>migrateCharacterState(JSON.parse(JSON.stringify(s)),false),5);
   assert.ok(migrate.value);assert.equal(migrate.value.credits,s.credits);assert.equal(migrate.value.id,s.id);assert.equal(digest(s),before);
   rows.push({actualMatureFixture:filename,era:s.eraId,mode:s.sandboxRules?.difficulty,age:s.age,annual:0,credits:s.credits,stateBytes:Buffer.byteLength(JSON.stringify(s)),ledgerRecords:ledger.value.records.length,ledgerEffects:ledger.value.effects.length,hashes:{annual:annualQ.hash,ledger:ledger.hash,map:map.hash,routes:routes.hash,migration:migrate.hash}});
  }
 }
}finally{Math.random=nativeRandom;Date.now=nativeNow;}
const report={environment:{platform:os.platform(),node:process.version,cpus:os.cpus().length,hostLoadStart:hostLoad,hostLoadEnd:os.loadavg()},cpu:process.cpuUsage(cpustart),memoryStart,memoryEnd:process.memoryUsage(),wallMs:performance.now()-wallStart,profiles:rows.length,years:rows.reduce((n,r)=>n+r.annual,0),measurements:Object.fromEntries(Object.entries(measurements).map(([k,v])=>[k,q(v)])),rows,anomalies};
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,rows:undefined}));
