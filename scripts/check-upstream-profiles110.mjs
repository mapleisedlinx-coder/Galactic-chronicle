// 11.0-only controlled regional acceptance sentinel; NOT official founder/job audit.
// 15 eras × 4 modes × 3 profiles, max 3 actual annual transitions per matched pair.
// Explicitly constructed adult opening and upstream incident; hires, company capital,
// freight and settlements use production actions. Run ordered cases in fresh outputs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {performance} from 'node:perf_hooks';
import {execFileSync} from 'node:child_process';
import {availableParallelism} from 'node:os';
import {BASE_CATALOG} from '../src/engine/catalog.ts';
import {buildCatalogForEra,makeSeededRng,jobsForEra,TRANSITIONS,MILESTONES} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,resolveEventChoice,getEventById,resolveEraTransition,getTransitionOutcomeForCharacter,resolveCareerMilestone,applyForJob,getJobsForEra,migrateCharacterState} from '../src/engine/engine.ts';
import {resolveTurningPointChoice} from '../src/engine/dramaticPacing.ts';
import {dismissPendingElectionResolution} from '../src/engine/elections.ts';
import {deferPromotionReminder} from '../src/engine/simulation/promotionOffer.ts';
import {resolveCurrentWorldArrivalChoice,getWorldArrivalView} from '../src/engine/worldStory/arrivals.ts';
import {checkJobEligibility} from '../src/engine/simulation/employment.ts';
import {actualCareerStation} from '../src/engine/careerNetwork.ts';
import {getAnnualEconomyBreakdown} from '../src/engine/simulation/annualEconomy.ts';
import {planetEconomy,opening} from '../src/engine/regions.ts';
import {regionalBlockade,regionalCausesAt,regionalRoutePressureFactsAt} from '../src/engine/regionalCauses.ts';
import {regionalLedger,recordRegionalCauses} from '../src/engine/regionalLedger.ts';
import {makeWorldCondition} from '../src/engine/livingGalaxy/world.ts';
import {ensureLivingGalaxy5} from '../src/engine/livingGalaxy5.ts';
import {quote,dispatch,loads} from '../src/engine/freight.ts';
import {getBusinessTierFromJobId,transferBusinessCapital,computeBusinessEmpireSnapshot} from '../src/engine/businessEmpire.ts';
import {registeredResidenceId} from '../src/engine/settlements/model.ts';
const arg=(key,def)=>process.argv.find(a=>a.startsWith('--'+key+'='))?.slice(key.length+3)??def;
const start=Number(arg('start',0)),count=Number(arg('count',180)),out=arg('out',null),journal=arg('journal',null);
assert.ok(Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(count)&&count>0&&start+count<=180);
for(const f of [journal,out].filter(Boolean))assert.ok(!fs.existsSync(f),'Output exists: '+f);
const sourcePin='55fe8346016beac33c0e08c6e38c57693f23f41e';
const pinnedInputs={src:'38694d04db4ee39d949de1972aef076188e67160',public:'95f98b7c19946d3f38ebcbc41315ac7f9d5a0113','bun.lock':'9182be3c7f91c55b4d16dfbb5f05979d70c3a9f8','package.json':'3848769b14e0aa99f03438835faa20596ffa6e7d'};
const git=args=>execFileSync('git',args,{encoding:'utf8'}).trim();
for(const [path,sha] of Object.entries(pinnedInputs))assert.equal(git(['rev-parse','HEAD:'+path]),sha,'Exact 11.0 input mismatch: '+path);
assert.equal(git(['status','--porcelain','--untracked-files=all','--',...Object.keys(pinnedInputs)]),'','Exact input tree has local changes');
const runCommit=git(['rev-parse','HEAD']),runtime={node:process.version,platform:process.platform,availableCpu:availableParallelism(),timing:'host elapsed; not Android device'};
const modes=['casual','standard','hard','survival'],profiles=['near-worker-freight','near-company','distant-worker-freight'];
const catalogs=new Map(BASE_CATALOG.eras.map(e=>[e.id,buildCatalogForEra(e.id)]));
const hub='coruscant',near='corellia',far='naboo';
const cents=x=>Math.round(x*100),line=(r,id)=>r?.lines?.filter(l=>l.sourceId===id).reduce((n,l)=>n+l.amount,0)??0;
const route=s=>s.timeline?.id??s.id,nativeRandom=Math.random,nativeNow=Date.now,rows=[];
function seededContext(seed,clock){Math.random=makeSeededRng(seed);let time=clock;Date.now=()=>time++;return makeSeededRng(seed+1);}
function clean(s,c){
 const neutral={...s,credits:100000,peakCredits:Math.max(s.peakCredits,100000),stats:{...s.stats,health:99,intellect:95,charisma:95,combat:80,morale:90},
  factionRep:{...s.factionRep,independent_civilian:90},actionsRemaining:6,maxActionsPerYear:6,annualApLedger:undefined,
  world:undefined,activeSieges:[],holoNetNews:[],settlements:undefined,divergenceEngine:undefined,regionalCauses:undefined,
  galacticState:{...s.galacticState,activeCrises:[],crisisHistory:[],lastCrisisYear:null,planetControlOverrides:{}},
  sandboxRules:{...s.sandboxRules,instability:1,history:'fixed'}};
 const living=ensureLivingGalaxy5(neutral,c);return {...neutral,livingGalaxy5:{...living,worldConditions:{}},winds:opening(neutral,c)};
}
function settlePending(state,c,rng,label){
 let s=state;
 if(s.pendingTransitionId){
  const tr=TRANSITIONS.find(t=>t.id===s.pendingTransitionId);
  assert.ok(tr,label+' unknown transition');
  const tc=buildCatalogForEra(tr.from_era,jobsForEra(tr.to_era));
  const route=getTransitionOutcomeForCharacter(tr,s,tc).choices[0];assert.ok(route,label+' route');
  s=resolveEraTransition(s,route.id,tc,rng).state;c=catalogs.get(s.eraId);
 }
 if(s.electionState?.pendingResolution)s=dismissPendingElectionResolution(s);
 if(s.pendingTurningPoint){const p=s.pendingTurningPoint;s=resolveTurningPointChoice(s,p.choices[0].id,c).state;assert.ok(!s.pendingTurningPoint,label+' turning-point lock');}
 if(s.pendingCareerMilestoneId){const m=MILESTONES.find(m=>m.id===s.pendingCareerMilestoneId);assert.ok(m,label+' unknown milestone');s=resolveCareerMilestone(s,m.choices[0].id,c).state;}
 for(let j=0;s.alive&&s.pendingEventId&&j<10;j++){
  const event=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;
  assert.ok(event,label+' unknown event '+s.pendingEventId);
  let resolved=false;
  // Prefer neutral choices by title; otherwise try every actual allowed choice.
  const choices=[...event.choices].sort((a,b)=>Number(/decline|avoid|stay|observe|ignore|leave|refuse/i.test(b.id))-Number(/decline|avoid|stay|observe|ignore|leave|refuse/i.test(a.id)));
  for(const choice of choices){
   const r=resolveEventChoice(s,choice.id,c,rng);
   if(r.success||!r.state.pendingEventId){s=r.state;resolved=true;break;}
  }
  if(!resolved&&s.age<18){
   const r=resolveEventChoice(s,'age_safe_observe',c,rng);if(r.success){s=r.state;resolved=true;}
  }
  assert.ok(resolved,label+' blocked '+event.id);
 }
 if(s.pendingPromotionOffer)s=deferPromotionReminder(s);
 if(s.worldStory?.pendingArrival&&s.alive&&!s.prison){
  for(const choice of getWorldArrivalView(s,c)?.choices??[]){const a=resolveCurrentWorldArrivalChoice(s,choice.id,c,rng);if(a.success){s=a.state;break;}}
 }
 return s;
}

function hire(s,c,company,label){
 const candidates=getJobsForEra(c,s.eraId,'independent_civilian',s).filter(j=>j.rankTier===1&&Boolean(getBusinessTierFromJobId(j.id))===company);
 for(const j of candidates){if(!checkJobEligibility(s,j,c).eligible)continue;const r=applyForJob(s,j.id,c);
  if(r.success&&actualCareerStation(r.state,c)?.employer.planetId===s.currentPlanetId&&r.state.currentJobId===j.id)return r.state;}
 throw Error(label+' no lawful local rank-1 hire');
}
const withCondition=(s,condition)=>({...s,livingGalaxy5:{...s.livingGalaxy5,worldConditions:{...s.livingGalaxy5?.worldConditions,[condition.planetId]:condition}}});
function assertHousehold(r,s,n,label){
 assert.ok(r,label+' missing receipt');assert.equal(r.ownerId,s.id);assert.equal(r.year,n.currentYear);
 assert.equal(cents(r.openingCredits),cents(s.credits));assert.equal(cents(r.closingCredits),cents(n.credits));
 const sum=r.lines.reduce((total,l)=>{assert.equal(l.owner,'household');assert.equal(l.year,r.year);assert.ok(l.sourceId&&l.reason&&Number.isFinite(l.amount));for(const e of l.causes??[]){assert.equal(e.eraId,s.eraId);assert.equal(e.openingYear,s.currentYear);assert.ok(e.planetId&&e.sourceId&&e.label&&Number.isFinite(e.percent)&&e.weight>0&&e.weight<=1);}return total+cents(l.amount);},0);
 assert.equal(sum,cents(r.closingCredits)-cents(r.openingCredits),label+' signed household reconciliation');assert.equal(sum,cents(n.lastBudget.actual));return sum;
}
function assertCompany(r,s,n,label){
 const a=s.businessEmpire.treasury,b=n.businessEmpire?.treasury;assert.ok(r&&b,label+' actual company receipt');assert.equal(r.charterId,a.charterId);assert.equal(r.year,n.currentYear);
 assert.equal(r.openingCash,a.cash);assert.equal(r.openingArrears,a.arrears);assert.equal(r.closingCash,b.cash);assert.equal(r.closingArrears,b.arrears);
 assert.equal(r.openingCash+r.lines.reduce((v,l)=>v+l.cashDelta,0),r.closingCash);assert.equal(r.openingArrears+r.lines.reduce((v,l)=>v+l.arrearsDelta,0),r.closingArrears);
 assert.equal(r.lines.reduce((v,l)=>v+l.householdDelta,0),r.ownerCompensation+r.ownerDividend);return {revenue:r.lines.find(l=>l.source==='operating-receipts')?.cashDelta??0,ownerCompensation:r.ownerCompensation,ownerDividend:r.ownerDividend,receipt:r};
}
function assertBook(s,n,c,label){
 const b=regionalLedger(n);assert.equal(b.owner,n.id);assert.equal(b.route,route(n));assert.equal(b.throughYear,n.currentYear);
 const keys=new Set(b.records.map(r=>r.key));assert.equal(keys.size,b.records.length);assert.equal(new Set(b.effects.map(e=>e.id)).size,b.effects.length);
 assert.ok(b.effects.every(e=>keys.has(JSON.stringify([e.causeId,e.planet]))));assert.equal(recordRegionalCauses(s,n,c),n,label+' recording again inert');return b;
}
const compactBook=(b,source)=>({record:b.records.filter(r=>r.cause.originCauseId===source),effects:b.effects.filter(e=>b.records.some(r=>r.cause.originCauseId===source&&r.cause.id===e.causeId&&r.cause.planet===e.planet))});
function assertLineEffect(r,b,id,source,label){
 const site=r.lines.find(l=>l.sourceId===id)?.causes?.find(e=>e.sourceId===source);assert.ok(site,label+' actual source '+id);
 const e=b.effects.find(e=>e.causeId===source&&e.planet===site.planetId&&e.sourceId===id&&e.year===r.year);assert.ok(e,label+' signed archive '+id);assert.equal(e.owner,r.ownerId);assert.equal(e.amount,line(r,id));assert.equal(e.amountScope,'whole-line');assert.deepEqual(e.rate,{channel:site.channel,percent:site.percent,weight:site.weight,openingYear:site.openingYear});
}
function ship(s,c,to,item,label){
 const q=quote(s,c,to,item);assert.ok(q&&!q.blocked,label+' lawful quote '+q?.blocked);const n=dispatch(s,c,to,item,'fixed');assert.notEqual(n,s);const m=n.winds.manifest;
 assert.equal(m.from,s.currentPlanetId);assert.equal(m.to,to);assert.equal(m.owner,s.id);assert.equal(m.route,route(s));assert.equal(n.credits,s.credits-m.paidNow);assert.equal(n.actionsRemaining,s.actionsRemaining-1);
 return {state:n,manifest:m,quote:{paidNow:q.paidNow,fixed:q.fixed,dest:to,item}};
}
function settleFreight(n,s,m,label){
 assert.ok(m&&n.alive,label+' actual live shipment');
 const pending=n.winds.manifest;
 if(pending){
  // A new, independent actual physical closure can occur during the year.
  // The upstream economic cause itself never supplies this authority.
  for(const key of ['from','to','item','mode','cost','quote','year','owner','route','paidNow','heldBasis','id'])assert.equal(pending[key],m[key],label+' held obligation '+key);
  const where=pending.heldPlanetId,source=pending.heldCauseId;
  assert.ok(where&&(where===m.from||where===m.to)&&source&&!source.startsWith('route/'),label+' actual direct hold identity');
  const current=regionalCausesAt(n,where).find(c=>c.id===source&&c.blockade&&c.source!=='region');
  const opening=regionalCausesAt(s,where).find(c=>c.id===source&&c.blockade&&c.source!=='region');
  assert.ok(current||opening,label+' actual authoritative independent blockade required');
  assert.ok(regionalBlockade(n,where)||regionalBlockade(s,where),label+' actual physical restriction required');
  assert.equal(n.winds.completed,s.winds.completed,label+' no completed shipment');
  assert.equal(n.winds.net,s.winds.net,label+' no new fee or payout recorded');
  assert.equal(line(n.lastBudget.receipt,'freight'),0,label+' no household delivery credit or second fee');
  const r=n.winds.reports.find(x=>x.shipmentId===m.id&&x.action==='held'&&x.causeId===source&&x.planetId===where);
  assert.ok(r,label+' actual hold receipt');assert.equal(r.amount,0);assert.equal(r.owner,n.id);assert.equal(r.route,route(n));
  if(m.heldCauseId!==source||m.heldPlanetId!==where){assert.equal(r.year,n.currentYear);assert.equal(pending.heldSinceYear,n.currentYear);}
  else assert.equal(pending.heldSinceYear,m.heldSinceYear);
  return r;
 }
 assert.equal(n.winds.completed,s.winds.completed+1,label+' open route completes');
 const r=n.winds.reports.find(x=>x.shipmentId===m.id&&x.action==='delivered');assert.ok(r);assert.equal(r.amount,m.quote);assert.equal(r.owner,n.id);assert.equal(r.route,route(n));assert.equal(r.year,n.currentYear);
 assert.equal(n.winds.net,s.winds.net+m.quote-m.cost,label+' once-only net');assert.equal(line(n.lastBudget.receipt,'freight'),m.quote,label+' one actual delivery gross in household receipt');return r;
}
const quoteFacts=(s,c,p)=>({regional:planetEconomy(s,c,p),upstream:regionalRoutePressureFactsAt(s,c,p),forecast:getAnnualEconomyBreakdown(s,c,true).receipt,companyForecast:s.businessEmpire?computeBusinessEmpireSnapshot(s,c,s.currentYear+1,!!s.prison).operatingReceipt:undefined});
try{
 for(let i=start;i<start+count;i++){
  const t0=performance.now(),cell=Math.floor(i/4),mode=modes[i%4],profile=profiles[cell%3],era=BASE_CATALOG.eras[Math.floor(cell/3)],c=catalogs.get(era.id),seed=110500+i,clock=1711000000000+i*10000000,label=[era.id,mode,profile].join('/');
  const company=profile==='near-company',distant=profile==='distant-worker-freight',place=distant?far:near,rng=seededContext(seed,clock);
  let s=createCharacter(c,{name:'Upstream '+i,eraId:era.id,speciesId:'human',forceSensitive:false,factionId:'independent_civilian',startingAge:25,homeworld:c.planets.find(p=>p.id===place).name,sandboxRules:{difficulty:mode,instability:1,history:'fixed'}},rng);
  s=clean(settlePending(s,c,rng,label),c);assert.equal(s.eraId,era.id);assert.equal(s.currentPlanetId,place);assert.ok(!registeredResidenceId(s)||registeredResidenceId(s)===place);
  s=hire(s,c,company,label);const hireId=s.currentJobId;
  if(company){const before=s,r=transferBusinessCapital(s,c,'contribute',15000);assert.ok(r.success,label+' lawful capital: '+r.message);s=r.state;assert.equal(s.credits,before.credits-15000);assert.equal(s.businessEmpire.treasury.cash,15000);assert.equal(s.businessEmpire.treasury.contributed,15000);assert.equal(s.businessEmpire.branches.find(x=>x.isHeadquarters).planetId,near);}
  const condition=makeWorldCondition(hub,'Coruscant','blockade',s.currentYear-1,3,era.defaultFactionId??'independent_civilian','QA actual authority','Controlled upstream blockade',s.eraId);
  let a=structuredClone(s),b=withCondition(structuredClone(s),condition);
  const source=regionalCausesAt(b,hub).find(x=>x.blockade)?.id;assert.ok(source);
  assert.deepEqual(planetEconomy(b,c,hub),planetEconomy({...b,winds:undefined},c,hub),label+' direct hub unchanged');
  assert.ok(regionalBlockade(b,hub));assert.ok(!regionalBlockade(a,hub)&&!regionalBlockade(b,near)&&!regionalBlockade(b,far));
  const prop=planetEconomy(b,c,near).cause;assert.ok(prop);assert.equal(prop.originPlanet,hub);assert.equal(prop.originCauseId,source);assert.equal(prop.blockade,false);assert.equal(prop.startedYear,condition.startedYear+1);assert.equal(prop.endsYear,condition.expiresYear);
  assert.ok(prop.pay<0&&prop.cost>0&&prop.business<0&&prop.cargo>0&&[prop.pay,prop.cost,prop.business,prop.cargo].every(v=>Math.abs(v)<=5));
  assert.deepEqual(planetEconomy(a,c,far),planetEconomy(b,c,far),label+' unrelated quote unchanged');
  const gated={sameYear:withCondition(a,{...condition,startedYear:s.currentYear}),instabilityOff:{...b,sandboxRules:{...b.sandboxRules,instability:0}},challenge:{...b,sandboxRules:{...b.sandboxRules,challenge:110}},staleWinds:{...b,winds:{...b.winds,year:b.currentYear-1}},wrongPort:{...b,winds:{...b.winds,regions:b.winds.regions.map(r=>r.port===hub?{...r,port:'alderaan'}:r)}}};
  for(const [name,x] of Object.entries(gated)){assert.equal(regionalRoutePressureFactsAt(x,c,near).length,0,label+' gate '+name);assert.ok(regionalBlockade(x,hub));}
  const wrong=withCondition(a,{...condition,eraId:'wrong-era'});assert.ok(!regionalBlockade(wrong,hub));assert.equal(regionalRoutePressureFactsAt(wrong,c,near).length,0);
  const local=makeWorldCondition(near,'Corellia','shortage',s.currentYear,1,era.defaultFactionId??'independent_civilian','QA authority','Direct neighbor shortage',s.eraId);
  const masked=withCondition(b,local);assert.equal(planetEconomy(masked,c,near).cause.source,'condition');assert.ok(regionalRoutePressureFactsAt(masked,c,near).some(x=>x.originCauseId===source));
  assert.ok(quote({...b,currentPlanetId:far},c,hub,'bacta_vials')?.blocked,label+' actual direct hub route blocked');
  let freight=null;
  if(!company){
   const to=distant?'tatooine':far,options=loads.map(item=>({item,a:quote(a,c,to,item),b:quote(b,c,to,item)})).filter(x=>x.a&&!x.a.blocked&&x.b&&!x.b.blocked);
   const pick=distant?options[0]:options.find(x=>x.b.paidNow>x.a.paidNow);assert.ok(pick,label+' commodity/route comparison');
   const aa=ship(a,c,to,pick.item,label+' control'),bb=ship(b,c,to,pick.item,label+' treatment');a=aa.state;b=bb.state;freight={control:aa.manifest,affected:bb.manifest,quotes:[aa.quote,bb.quote]};
   if(distant)assert.deepEqual(aa.quote,bb.quote,label+' distant freight quote unchanged');else assert.ok(bb.manifest.paidNow>aa.manifest.paidNow);
  }
  const initial=[quoteFacts(a,c,place),quoteFacts(b,c,place)];
  if(distant){for(const id of ['salary','living-cost'])assert.equal(line(initial[0].forecast,id),line(initial[1].forecast,id));}
  else if(!company){assert.ok(line(initial[1].forecast,'salary')<line(initial[0].forecast,'salary'));assert.ok(line(initial[1].forecast,'living-cost')<line(initial[0].forecast,'living-cost'));}
  const row={case:i,sourcePin,seed,era:era.id,mode,profile,openingAge:s.age,openingYear:s.currentYear,owner:s.id,station:place,home:registeredResidenceId(s),hireId,condition,source,propagatedSource:prop.id,gateChecks:Object.keys(gated).length+2,opening:initial,freight,years:[],stop:'three-year-window'};
  for(let k=0;k<3;k++){
   if(!a.alive||!b.alive){row.stop='actual death';break;}
   a=settlePending(a,c,seededContext(seed+10+k*11,clock+10000+k*1000),label+' control');
   b=settlePending(b,c,seededContext(seed+10+k*11,clock+10000+k*1000),label+' treatment');
   if(!a.alive||!b.alive){row.stop='actual decision death';break;}
   if(a.eraId!==era.id||b.eraId!==era.id){row.stop='actual era transition';break;}
   const qa=quoteFacts(a,c,place),qb=quoteFacts(b,c,place),ta=performance.now();
   const na=ageUpYear(a,c,seededContext(seed+100+k*13,clock+30000+k*1000)),elapsedA=performance.now()-ta,tb=performance.now();
   const nb=ageUpYear(b,c,seededContext(seed+100+k*13,clock+30000+k*1000)),elapsedB=performance.now()-tb;
   assert.equal(na.currentYear,a.currentYear+1,label+' control actual year');assert.equal(nb.currentYear,b.currentYear+1,label+' treatment actual year');
   const ra=na.lastBudget.receipt,rb=nb.lastBudget.receipt,totals=[assertHousehold(ra,a,na,label+' control'),assertHousehold(rb,b,nb,label+' treatment')],books=[assertBook(a,na,c,label),assertBook(b,nb,c,label)];
   let treasury=null,deliveries=null,freightOutcomes=null;
   if(freight){freightOutcomes=[a.winds?.manifest&&na.alive?settleFreight(na,a,a.winds.manifest,label+' control'):null,b.winds?.manifest&&nb.alive?settleFreight(nb,b,b.winds.manifest,label+' treatment'):null];if(freightOutcomes.every(x=>x?.action==='delivered'))deliveries=freightOutcomes;}
   if(k===0){
    if(distant){for(const id of ['salary','living-cost'])assert.equal(line(ra,id),line(rb,id),label+' distant actual '+id);assert.equal(compactBook(books[1],source).record.length,0,label+' no personal neighbor exposure');}
    else{assert.ok(books[1].records.some(r=>r.cause.originCauseId===source&&r.cause.planet===near));assertLineEffect(rb,books[1],'living-cost',prop.id,label);
      if(!company){assert.ok(line(rb,'salary')<line(ra,'salary'),label+' actual nearby wage');assert.ok(line(rb,'living-cost')<line(ra,'living-cost'),label+' actual nearby cost');assertLineEffect(rb,books[1],'salary',prop.id,label);}}
   }
   if(company){
    const ca=na.businessEmpire?.treasury?.lastAnnual,cb=nb.businessEmpire?.treasury?.lastAnnual;
    if(ca?.year===na.currentYear&&cb?.year===nb.currentYear){
     treasury=[assertCompany(ca,a,na,label+' control'),assertCompany(cb,b,nb,label+' treatment')];
     if(k===0){const site=cb.marketSites?.find(x=>x.sourceId===prop.id&&x.planetId===near);assert.ok(site);assert.equal(site.channel,'business');assert.ok(treasury[1].revenue<treasury[0].revenue,label+' realized company receipts');const e=books[1].effects.find(x=>x.system==='company'&&x.sourceId==='operating-receipts'&&x.causeId===prop.id);assert.ok(e);assert.equal(e.amount,treasury[1].revenue);assert.equal(e.amountScope,'whole-line');}
    }else if(k===0)throw Error(label+' missing actual first-year company receipts');
   }
   assert.equal(compactBook(books[0],source).record.length,0,label+' control no fabricated source history');
   const record=compactBook(books[1],source),facts=regionalRoutePressureFactsAt(nb,c,near),sourceActive=regionalCausesAt(nb,hub).some(x=>x.id===source);
   if(record.record.length&&facts.some(x=>x.originCauseId===source))assert.ok(record.record.some(r=>r.endedYear===undefined),label+' active source not falsely ended');
   if(record.record.length&&b.currentPlanetId===near&&nb.currentPlanetId===near&&!sourceActive)assert.ok(record.record.every(r=>r.endedYear!==undefined),label+' actual source withdrawal/expiry closes observed episode');
   row.years.push({openingYear:a.currentYear,year:na.currentYear,age:[na.age,nb.age],alive:[na.alive,nb.alive],elapsedMs:[elapsedA,elapsedB],forecast:[qa.forecast,qb.forecast],actual:[ra,rb],companyForecast:[qa.companyForecast,qb.companyForecast],settledCents:totals,regional:[qa.regional,qb.regional],sourceActiveAtClose:sourceActive,neighborFactsAtClose:facts,book:record,treasury,deliveries,freightOutcomes});
   if(k===0){const loaded=migrateCharacterState(JSON.parse(JSON.stringify(nb)),false);assert.ok(loaded);assert.equal(loaded.id,nb.id);assert.equal(loaded.currentYear,nb.currentYear);assert.equal(loaded.credits,nb.credits);assert.deepEqual(JSON.parse(JSON.stringify(compactBook(regionalLedger(loaded),source))),JSON.parse(JSON.stringify(record)),label+' exact source/receipt history survives migration');b=loaded;}else b=nb;
   a=na;
  }
  assert.ok(row.years.length>=1,label+' first annual window reached');row.elapsedMs=performance.now()-t0;row.end=[a.credits,b.credits];rows.push(row);if(journal)fs.appendFileSync(journal,JSON.stringify(row)+'\n');
 }
}finally{Math.random=nativeRandom;Date.now=nativeNow;}
const pairedYears=rows.reduce((n,r)=>n+r.years.length,0),durations=rows.flatMap(r=>r.years.flatMap(y=>y.elapsedMs)).sort((a,b)=>a-b),pct=p=>durations.length?durations[Math.floor((durations.length-1)*p)]:null;
const freightRows=rows.flatMap(r=>r.years.flatMap(y=>y.freightOutcomes??[])).filter(Boolean);
const report={sourcePin,pinnedInputs,runCommit,runtime,start,count,completed:rows.length,controlledProfilePairs:rows.length,actualPairedYears:pairedYears,actualAnnualReceipts:pairedYears*2,actualCompanyReceiptPairs:rows.flatMap(r=>r.years).filter(y=>y.treasury).length,actualFreightDeliveryPairs:rows.flatMap(r=>r.years).filter(y=>y.deliveries).length,actualFreightDeliveredReceipts:freightRows.filter(x=>x.action==='delivered').length,actualFreightHeldObservations:freightRows.filter(x=>x.action==='held').length,uniquePhysicalHolds:new Set(freightRows.filter(x=>x.action==='held').map(x=>JSON.stringify([x.owner,x.route,x.shipmentId,x.causeId,x.planetId,x.year]))).size,gateChecks:rows.reduce((n,r)=>n+r.gateChecks,0),scopeCoverage:Object.fromEntries(profiles.map(p=>[p,rows.filter(r=>r.profile===p).length])),stops:Object.fromEntries([...new Set(rows.map(r=>r.stop))].map(s=>[s,rows.filter(r=>r.stop===s).length])),elapsedMs:{p10:pct(.1),p50:pct(.5),p90:pct(.9)},rows};
if(out)fs.writeFileSync(out,JSON.stringify(report)+'\n');console.log(JSON.stringify({...report,rows:undefined}));
