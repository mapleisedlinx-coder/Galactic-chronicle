// 180 matched controlled local-world policy windows, 15 eras × 4 difficulties × 3 profiles.
// Real adult hires/travel/relief/annual transitions; explicitly injected incidents, not naturally generated crises.
// --baseline records the published predecessor without applying new typed assertions.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BASE_CATALOG} from '../src/engine/catalog.ts';
import {buildCatalogForEra,makeSeededRng,jobsForEra,TRANSITIONS,MILESTONES} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,resolveEventChoice,getEventById,resolveEraTransition,getTransitionOutcomeForCharacter,resolveCareerMilestone,applyForJob,getJobsForEra} from '../src/engine/engine.ts';
import {resolveTurningPointChoice} from '../src/engine/dramaticPacing.ts';
import {deferPromotionReminder} from '../src/engine/simulation/promotionOffer.ts';
import {resolveCurrentWorldArrivalChoice,getWorldArrivalView} from '../src/engine/worldStory/arrivals.ts';
import {dismissPendingElectionResolution} from '../src/engine/elections.ts';
import {socialLock} from '../src/engine/closeTies.ts';
import {adoptFoundling,ADOPTION_COST} from '../src/engine/dynasty/parenthood.ts';
import {checkRetirementEligibility,retireFromCareer} from '../src/engine/simulation/retirement.ts';
import {getAnnualEconomyBreakdown} from '../src/engine/simulation/annualEconomy.ts';
import {getLoanOffersForCharacter,takeLoan,repayLoan,ensureDebtState} from '../src/engine/creditSinks.ts';
import {fileGalacticBankruptcy} from '../src/engine/creditRestructure.ts';
import {familyBudgetQuote,setHouseholdPlan} from '../src/engine/lifePath.ts';
import {selectHousingTier,getHousingTierById} from '../src/engine/everydayLife.ts';
import {checkJobEligibility} from '../src/engine/simulation/employment.ts';
import {getJobById} from '../src/engine/catalogIndex.ts';
import {trainOnce} from '../src/engine/training.ts';
const arg=(key,def)=>process.argv.find(a=>a.startsWith('--'+key+'='))?.slice(key.length+3)??def;
const start=Number(arg('start',0)),count=Number(arg('count',180)),out=arg('out',null),journal=arg('journal',null),baseline=process.argv.includes('--baseline');
assert.ok(Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(count)&&count>0);

const catalogs=new Map(BASE_CATALOG.eras.map(e=>[e.id,buildCatalogForEra(e.id)]));
const yearsByEra=new Map(BASE_CATALOG.eras.map(e=>[e.id,e.costOfLivingBase??1200]));
const cents=x=>Math.round(x*100);
const money=x=>Number(x.toFixed(2));
const debt=s=>ensureDebtState(s).activeLoans.reduce((sum,l)=>sum+l.principalRemaining,0);
const nativeRandom=Math.random,nativeNow=Date.now;
function assertReceipt(receipt,s,year,closing,label){
 assert.ok(receipt,label+' missing receipt');
 assert.equal(receipt.ownerId,s.id,label+' owner');
 assert.equal(receipt.year,year,label+' year');
 assert.equal(cents(receipt.openingCredits),cents(s.credits),label+' opening');
 assert.ok(Number.isFinite(receipt.closingCredits),label+' finite closing');
 assert.equal(cents(receipt.closingCredits),cents(closing),label+' closing');
 assert.ok(Array.isArray(receipt.lines),label+' lines');
 assert.ok(typeof receipt.revised==='boolean');
 const sum=receipt.lines.reduce((n,l)=>{
  assert.equal(l.owner,'household',label+' owner type');assert.equal(l.year,year,label+' line year');
  assert.ok(l.sourceId&&l.reason&&Number.isFinite(l.amount),label+' line provenance');
  return n+cents(l.amount);
 },0);
 assert.equal(sum,cents(receipt.closingCredits)-cents(receipt.openingCredits),label+' exact cents reconciliation');
 return sum;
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

import {planetEconomy,opening} from '../src/engine/regions.ts';
import {quote,dispatch} from '../src/engine/freight.ts';
import {ensureLivingGalaxy5} from '../src/engine/livingGalaxy5.ts';
import {makeWorldCondition} from '../src/engine/livingGalaxy/world.ts';
import {getGalacticMarketQuotes} from '../src/engine/galacticMarket.ts';
import {computePlanetMarketDemand} from '../src/engine/localMarketDemand.ts';
import {travelToPlanet,getAvailableJobOperations,executeJobOperation,migrateCharacterState} from '../src/engine/engine.ts';
import {registeredResidenceId} from '../src/engine/settlements/model.ts';
import {employerWagePlanetId} from '../src/engine/planetIdentity.ts';
import {getBusinessTierFromJobId} from '../src/engine/businessEmpire.ts';
import {settlementView,actSettlement} from '../src/engine/settlements/index.ts';
const regionalLedger=baseline?()=>({records:[],effects:[]}):(await import('../src/engine/regionalLedger.ts')).regionalLedger;

const modes=['casual','standard','hard','survival'],profiles=['local-worker','visiting-worker','relief-convoy'];
const rows=[];
const source=(r,id)=>r.lines.filter(l=>l.sourceId===id).reduce((sum,l)=>sum+l.amount,0);
const byPlanet=(s,c,p)=>c.planets.find(x=>x.id===p);
const market=(s,c,p)=>getGalacticMarketQuotes({...s,currentPlanetId:p},c).filter(q=>!q.def.illegal).map(q=>[q.def.id,q.unitPrice]);
function clean(s,c){
 // Neutral shared opening; scripted incident is the sole treatment. Ordinary state,
 // job and household identities are real. Credit buffer is explicitly a QA fixture.
 const living=ensureLivingGalaxy5(s,c);
 return {...s,credits:15000.25,peakCredits:Math.max(s.peakCredits,15000.25),livingGalaxy5:{...living,worldConditions:{}},activeSieges:[],holoNetNews:[],winds:opening(s,c),galacticState:{...s.galacticState,activeCrises:[],crisisHistory:[],planetControlOverrides:{}},sandboxRules:{...s.sandboxRules,instability:0,history:'fixed'}};
}
function hire(s,c,label){
 const candidates=getJobsForEra(c,s.eraId,'independent_civilian',s).filter(j=>j.rankTier===1&&!getBusinessTierFromJobId(j.id));
 for(const j of candidates){if(!checkJobEligibility(s,j,c).eligible)continue;const r=applyForJob(s,j.id,c);if(r.success)return r.state;}
 throw Error(label+' no actual eligible civilian hire at '+s.currentPlanetId);
}
function quoteFacts(s,c,place){
 const q=getAnnualEconomyBreakdown(s,c,true),r=planetEconomy(s,c,place);
 return {regional:{pay:r.pay,cost:r.cost,business:r.business,cargo:r.cargo,severity:r.severity,incident:r.incident,cause:r.cause},forecast:{salary:source(q.receipt,'salary'),living:source(q.receipt,'living-cost'),freight:source(q.receipt,'freight'),closing:q.receipt.closingCredits,causes:q.receipt.lines.flatMap(l=>(l.causes??[]).map(x=>({line:l.sourceId,...x})))},market:market(s,c,place),demand:computePlanetMarketDemand(byPlanet(s,c,place),s,c).venueMultipliers};
}
function assertExposure(s,r,openingYear,label){
 for(const line of r.lines){for(const e of line.causes??[]){
   assert.equal(e.eraId,s.eraId,label+' exposure era');
   assert.equal(e.openingYear,openingYear,label+' exposure opening year');
   assert.ok(e.sourceId&&e.planetId&&e.label,label+' typed exposure provenance');
   assert.ok(Number.isFinite(e.percent)&&Number.isFinite(e.weight)&&e.weight>=0&&e.weight<=1,label+' finite allocation');
  }}
}
try {
 for(let i=start;i<start+count;i++){
  const cell=Math.floor(i/4),mode=modes[i%4],profile=profiles[cell%3],era=BASE_CATALOG.eras[Math.floor(cell/3)%15],c=catalogs.get(era.id),seed=110000+cell,label=[era.id,mode,profile].join('/');
  const rng=makeSeededRng(seed);Math.random=rng;let clock=1711000000000+i*10000;Date.now=()=>clock++;
  let s=createCharacter(c,{name:'Connected profile '+cell,eraId:era.id,speciesId:'human',factionId:'independent_civilian',forceSensitive:false,startingAge:25,homeworld:'Coruscant',sandboxRules:{difficulty:mode,instability:0,history:'fixed'}},rng);
  s=clean(settlePending(s,c,rng,label),c);
  let hireId=null,travel=null,dispatchMode=null,site=s.currentPlanetId,aidDestination=null;
  if(profile!=='relief-convoy'){
    s=hire(s,c,label);hireId=s.currentJobId;site=employerWagePlanetId(s,c,getJobById(c,hireId));
    assert.ok(site&&hireId,label+' actual appointment');
    if(profile==='visiting-worker'){
      // Real travel; never change the current workplace by hand.
      for(const destination of c.planets.filter(p=>p.id!==s.currentPlanetId&&['naboo','corellia','tatooine','coruscant','chandrila'].includes(p.id))){
        const t=travelToPlanet(s,destination.id,c,()=>.99);if(t.success&&t.state.currentPlanetId===destination.id){s=settlePending(t.state,c,rng,label);travel=destination.id;break;}
      }
      assert.ok(travel,label+' actual travel');assert.notEqual(s.currentPlanetId,site,label+' separate work and visitor station');
    }
  }else{
    // Cargo destination in a different region; actual relief dispatch happens on both sides.
    for(const r of opening(s,c).regions){const q=quote(s,c,r.port,'bacta_vials');if(q&&!q.blocked){aidDestination=r.port;break;}}
    assert.ok(aidDestination,label+' actual legal freight destination');site=aidDestination;dispatchMode='relief';
  }
  const place=byPlanet(s,c,site);assert.ok(place,label+' affected world');
  const kind=profile==='local-worker'?'shortage':profile==='visiting-worker'?'government_shift':'blockade';
  const condition={...makeWorldCondition(site,place.name,kind,s.currentYear,2,s.factionId,'Current authority','Explicit QA incident boundary'),eraId:s.eraId};
  let control=structuredClone(s),affected={...structuredClone(s),livingGalaxy5:{...s.livingGalaxy5,worldConditions:{[site]:condition}}};
  const initial={control:quoteFacts(control,c,site),affected:quoteFacts(affected,c,site)};
  if(!baseline){
    assert.ok(initial.affected.regional.cause,label+' actual typed incident');
    assert.equal(initial.affected.regional.cause.planet,site,label+' scope');
    assert.equal(initial.affected.regional.cause.era,s.eraId,label+' era');
    assert.equal(initial.control.regional.cause,undefined,label+' neutral stable control');
  }
  if(dispatchMode){
    // Contract was real and lawful before the condition appeared. Both worlds
    // therefore begin with exactly the same obligated convoy; the affected
    // route becomes physically blocked only after its dispatch.
    const q=quote(control,c,site,'bacta_vials');assert.ok(q&&!q.blocked,label+' legal opening relief quote');
    const n=dispatch(control,c,site,'bacta_vials',dispatchMode);assert.notEqual(n,control,label+' actual relief dispatch');
    assert.equal(n.credits,control.credits,label+' guild supplied aid');assert.equal(control.actionsRemaining-n.actionsRemaining,1);
    const blockedAfter=quote(affected,c,site,'bacta_vials');
    if(!baseline)assert.ok(blockedAfter?.blocked,label+' new dispatch under active blockade is locked');
    control=n;affected={...structuredClone(n),livingGalaxy5:affected.livingGalaxy5};
  }
  const record={case:i,era:era.id,mode,profile,kind,site,home:registeredResidenceId(s),station:s.currentPlanetId,hireId,travel,aidDestination,initial,years:[]};
  for(let k=0;k<3&&control.alive&&affected.alive;k++){
    const a=settlePending(control,c,makeSeededRng(seed+k*19),label),b=settlePending(affected,c,makeSeededRng(seed+k*19),label);
    if(a.eraId!==era.id||b.eraId!==era.id||!a.alive||!b.alive)break;
    const qa=quoteFacts(a,c,site),qb=quoteFacts(b,c,site);
    if(!baseline&&k===0&&profile!=='relief-convoy'&&qb.regional.pay!==0){
      // The salary/living exposure must use actual work/residence/station identities.
      const es=qb.forecast.causes.filter(x=>x.planetId===site);
      assert.ok(es.some(x=>x.channel==='wage'),label+' work exposure at affected appointment');
    }
    Math.random=makeSeededRng(seed+k*47+1);let na=ageUpYear(a,c,makeSeededRng(seed+k*53+2));
    Math.random=makeSeededRng(seed+k*47+1);let nb=ageUpYear(b,c,makeSeededRng(seed+k*53+2));
    assert.equal(na.currentYear,a.currentYear+1,label+' quiet annual control');assert.equal(nb.currentYear,b.currentYear+1,label+' quiet annual affected');
    assertReceipt(na.lastBudget.receipt,a,na.currentYear,na.credits,label+' control');
    assertReceipt(nb.lastBudget.receipt,b,nb.currentYear,nb.credits,label+' affected');
    assertExposure(a,na.lastBudget.receipt,a.currentYear,label);assertExposure(b,nb.lastBudget.receipt,b.currentYear,label);
    const aa=na.lastBudget.receipt,ab=nb.lastBudget.receipt;
    const book=regionalLedger(nb),initialCause=initial.affected.regional.cause,observed=initialCause&&book.records.find(r=>r.cause.id===initialCause.id&&r.cause.planet===site);
    if(!baseline&&k===0){
      assert.ok(observed,label+' committed observation of scoped source');
      assert.ok(observed.perspectives.includes(dispatchMode?'freight':'employer'),label+' actual causal perspective');
      assert.equal(observed.originOwner,b.id);assert.equal(book.owner,b.id);assert.equal(book.throughYear,nb.currentYear);
      if(profile==='local-worker')assert.ok(observed.perspectives.includes('station'));
      if(dispatchMode)assert.ok(book.effects.some(e=>e.causeId===initialCause.id&&e.planet===site&&e.system==='freight'&&e.outcome==='held'&&e.amount===0&&e.owner===b.id));
    }
    record.years.push({year:na.currentYear,forecast:[qa.forecast,qb.forecast],actual:[aa,ab],regional:[qa.regional,qb.regional],completed:[na.winds?.completed,nb.winds?.completed],age:[na.age,nb.age],observed:observed&&{perspectives:observed.perspectives,cause:observed.cause.id,endedYear:observed.endedYear},effects:book.effects.filter(e=>e.causeId===initialCause?.id&&e.planet===site)});
    if(k===0&&dispatchMode){assert.equal(na.winds?.completed,1,label+' actual control relief');assert.equal(nb.winds?.completed,baseline?1:0,label+' affected route physical hold');if(!baseline){assert.ok(nb.winds?.manifest,label+' held cargo persists');assert.equal(source(ab,'freight'),0,label+' held delivery no payout');}}
    if(k===1){
      const loaded=migrateCharacterState(structuredClone(nb),false);assert.ok(loaded,label+' valid migration');assert.equal(loaded.id,nb.id);assert.equal(loaded.credits,nb.credits);nb=loaded;
    }
    control=na;affected=nb;
  }
  if(!baseline&&dispatchMode&&record.years.length>=2&&affected.winds?.completed===1){const effects=regionalLedger(affected).effects.filter(e=>e.causeId===initial.affected.regional.cause.id&&e.system==='freight');assert.ok(effects.some(e=>e.outcome==='delivered'&&e.amount>0),label+' actual released delivery receipt linked to same physical cause');}
  if(!baseline&&dispatchMode&&record.years.length===3){assert.equal(affected.winds?.completed,1,label+' finite blockage cleared and actual delivery completes once');assert.ok(!affected.winds?.manifest,label+' no repeated held obligation');}
  record.end=[control.credits,affected.credits];rows.push(record);
  if(journal)fs.appendFileSync(journal,JSON.stringify(record)+'\n');
 }
}finally{Math.random=nativeRandom;Date.now=nativeNow;}
const actualPairs=rows.reduce((n,r)=>n+r.years.length,0),report={baseline,start,count,profiles:rows.length,actualPairedYears:actualPairs,actualAnnualReceipts:actualPairs*2,hires:rows.filter(r=>r.hireId).length,travel:rows.filter(r=>r.travel).length,reliefDispatchPairs:rows.filter(r=>r.aidDestination).length,scopeCoverage:Object.fromEntries(profiles.map(p=>[p,rows.filter(r=>r.profile===p).length])),rows};
if(out)fs.writeFileSync(out,JSON.stringify(report)+'\n');console.log(JSON.stringify({...report,rows:undefined}));
