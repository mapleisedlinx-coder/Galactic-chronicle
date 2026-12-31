// Local engineering benchmark, not a CI wall-clock gate.
// node --import tsx scripts/check-property-quote-performance.mjs [report.json]
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import os from 'node:os';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,migrateCharacterState,getAnnualEconomyBreakdown} from '../src/engine/engine.ts';
import {
 buyOrLeaseProperty,installHomeFurnishing,sellOrTerminateProperty,setPrimaryResidence,
 togglePropertyRentalMode,ensureRealEstateState,propertySaleProceeds,REAL_ESTATE_LISTINGS,quotePropertyAction,executePropertyAction,
} from '../src/engine/realEstateHousehold.ts';
import {usablePropertyRecords,restoreRealEstateState,propertyResidencePlanet} from '../src/engine/propertyIntegrity.ts';

const nativeNow=Date.now,nativeRandom=Math.random;
let clock=1701500000000;
Date.now=()=>clock++;
Math.random=makeSeededRng(111012);
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const percentile=(a,p)=>[...a].sort((x,y)=>x-y)[Math.floor((a.length-1)*p)];
const quick=process.env.PROPERTY_BENCH_QUICK==='1';
const samples=quick?5:15;
const repeat=quick?10:50;
const catalog=buildCatalogForEra('old_republic');
function actualAction(s,a,id){
 if(a==='buy'||a==='lease')return buyOrLeaseProperty(s,id,a==='buy'?'owned':'leased');
 if(a==='sell')return sellOrTerminateProperty(s,id);
 if(a==='primary')return setPrimaryResidence(s,id);
 if(a==='rental')return togglePropertyRentalMode(s,id);
 throw Error('Unknown benchmark action '+a);
}
/** Reference pre-10.12 repeated validation. This is intentionally test-side code,
 * not an additional game resolver, eligibility ruleset or persistent cache.
 * Both implementations call the existing dry-run transaction paths. */
function historicalQuote(s,a,id){
 const result=actualAction(s,a,id);
 const listing=REAL_ESTATE_LISTINGS.find(x=>x.id===id),property=usablePropertyRecords(s).find(x=>x.id===id)??ensureRealEstateState(s).properties.find(x=>x.id===id);
 return {owner:s.id,route:s.timeline?.id??s.id,year:s.currentYear,planetId:s.currentPlanetId,action:a,id,
  cost:a==='buy'?listing?.purchasePrice??0:a==='lease'?listing?.leaseCostAnnual??0:0,
  proceeds:a==='sell'&&property?propertySaleProceeds(property):0,ap:0,eligible:result.success,reason:result.message,
  signature:JSON.stringify([s.eraId,propertyResidencePlanet(s),s.credits,s.actionsRemaining,s.realEstate?.primaryPropertyId,s.housingTierId,s.realEstate?.accommodationTier,usablePropertyRecords(s).map(p=>[p.id,p.ownership,p.mode,p.condition,p.purchaseValue]),a==='buy'||a==='lease'?listing:property])};
}
function fixtures(){
 let s=createCharacter(catalog,{name:'Property performance QA',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:28,livingGalaxy:true,sandboxRules:{instability:0}},makeSeededRng(111012));
 // Explicit wealthy stress endowment, not a claim these resources are normally
 // earned. Each deed and furnishing performed through the actual paid engine.
 s={...s,credits:20_000_000.25,actionsRemaining:8,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,
  activeSieges:[],livingGalaxy5:{...s.livingGalaxy5,worldConditions:{}},relationships:[]};
 const result=[{label:'0 deeds',state:structuredClone(s)}];
 for(let i=0;i<80;i++){
  const l=REAL_ESTATE_LISTINGS[i%REAL_ESTATE_LISTINGS.length],p=buyOrLeaseProperty(s,l.id,'owned');
  assert.ok(p.success,p.message);assert.equal(s.credits-p.state.credits,l.purchasePrice);s=p.state;
  if(i%4===0){const r=installHomeFurnishing(s,s.realEstate.properties.at(-1).id,'cantina_bar');assert.ok(r.success,r.message);s=r.state;}
  if([3,24,80].includes(i+1)){assert.equal(usablePropertyRecords(s).length,i+1);result.push({label:(i+1)+' deeds',state:structuredClone(s)});}
 }
 for(const name of ['family','fleet']){
  const raw=JSON.parse(readFileSync(new URL('./fixtures/'+name+'.json',import.meta.url),'utf8')),state=migrateCharacterState(raw,false);
  assert.ok(state,name+' historical fixture must migrate');result.push({label:name+' legacy fixture',state});
 }
 return result;
}
function measure(fn,n){
 for(let i=0;i<5;i++)fn();
 const durations=[];let last;
 for(let j=0;j<(quick?3:5);j++){
  const t=performance.now();for(let i=0;i<n;i++)last=fn();durations.push((performance.now()-t)/n);
 }
 return {medianMs:percentile(durations,.5),samplesMs:durations,outputSha256:digest(last)};
}
function compareTab(s,tab){
 const actions=tab==='market'?REAL_ESTATE_LISTINGS.flatMap(l=>['buy','lease'].map(a=>[a,l.id])):(s.realEstate?.properties??[]).flatMap(p=>['primary','rental','sell'].map(a=>[a,p.id]));
 if(!actions.length)return null;
 function run(q){return actions.map(([a,id])=>q(s,a,id));}
 const baseline=run(historicalQuote),candidate=run(quotePropertyAction);
 assert.deepEqual(candidate,baseline,'The experimental performance path must not change quotes');
 for(let i=0;i<(quick?3:8);i++){run(historicalQuote);run(quotePropertyAction);}
 const reps=actions.length>=200?1:actions.length>=70?(quick?1:3):(quick?5:20);
 function time(q){const t=performance.now();for(let i=0;i<reps;i++)run(q);return (performance.now()-t)/reps;}
 const a=[],b=[],ratios=[];
 // Alternating order within the same process reduces cold starts and machine
 // contention effects; ratios pair the same workload on the same fixture.
 for(let i=0;i<samples;i++){
  let before,after;
  if(i%2===0){before=time(historicalQuote);after=time(quotePropertyAction);}
  else{after=time(quotePropertyAction);before=time(historicalQuote);}
  a.push(before);b.push(after);ratios.push(after/before);
 }
 return {tab,quoteCount:actions.length,semanticEquality:true,outputSha256:digest(baseline),pairedSamples:samples,
  baselineMedianMs:percentile(a,.5),candidateMedianMs:percentile(b,.5),pairedMedianRatio:percentile(ratios,.5),
  pairedRatioIQR:[percentile(ratios,.25),percentile(ratios,.75)],baselineSamplesMs:a,candidateSamplesMs:b};
}
try{
 const rows=[],inputs=fixtures();
 // Guard equivalence on malformed/stale conditions is separate from timed paid
 // portfolios: never treat invalid rows as a performance win.
 const positive=inputs.find(f=>f.label==='3 deeds').state,head=positive.realEstate.properties[0];
 const malformed=structuredClone(positive);malformed.realEstate.properties[0].purchaseValue=1_000_000_000;
 const duplicate=structuredClone(positive);duplicate.realEstate.properties.push(duplicate.realEstate.properties[0]);
 for(const s of [malformed,duplicate,{...positive,pendingEventId:'benchmark-pending'}])
  for(const [action,id] of [['sell',head.id],['primary',head.id],['rental',head.id],['buy','outer_rim_hab_unit']])assert.deepEqual(historicalQuote(s,action,id),quotePropertyAction(s,action,id));
 const stale={...positive,credits:positive.credits+1};
 for(const q of [quotePropertyAction(positive,'sell',head.id),historicalQuote(positive,'sell',head.id)]){
  const rejected=executePropertyAction(stale,q);assert.equal(rejected.success,false);assert.equal(rejected.state,stale);
 }
 for(const {label,state:s} of inputs){
  const hash=digest(s),json=JSON.stringify(s),cat=s.eraId==='old_republic'?catalog:buildCatalogForEra(s.eraId);
  const row={label,deeds:s.realEstate?.properties.length??0,stateBytes:Buffer.byteLength(json),
   annual:measure(()=>getAnnualEconomyBreakdown(s,cat,true),repeat),
   validation:measure(()=>[usablePropertyRecords(s),restoreRealEstateState(s.realEstate,s.currentYear,s.housingTierId)],repeat*2),
   migration:measure(()=>migrateCharacterState(JSON.parse(json),false),repeat),tabs:['market','portfolio'].map(tab=>compareTab(s,tab)).filter(Boolean)};
  assert.equal(digest(s),hash,'Benchmark mutated input '+label);rows.push(row);
  console.log(label,JSON.stringify(row.tabs.map(t=>({tab:t.tab,baselineMs:t.baselineMedianMs,candidateMs:t.candidateMedianMs,pairedRatio:t.pairedMedianRatio}))));
 }
 let commit='unknown';try{commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();}catch{}
 const report={commit,environment:{platform:os.platform(),arch:os.arch(),cpus:os.cpus().length,node:process.version},quick,notes:'Paid property stress snapshots; cloud timings only, not a physical device or ordinary-life wealth estimate. Production property quote uses same-call validated-list reuse; comparison with historical reference.',rows};
 if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(report,null,2));
 console.log(JSON.stringify({commit,fixtures:rows.length,actualQuoteComparisons:rows.reduce((n,r)=>n+r.tabs.reduce((m,t)=>m+t.quoteCount,0),0),allEqual:true}));
}finally{Date.now=nativeNow;Math.random=nativeRandom;}
