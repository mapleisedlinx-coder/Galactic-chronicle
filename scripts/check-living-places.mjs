// 10.5 independent targeted cohorts (not whole-game sentinel).
// node --import tsx scripts/check-living-places.mjs --start=0 --count=150 --out=/tmp/living.json
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BASE_CATALOG} from '../src/engine/catalog.ts';
import {buildCatalogForEra,makeSeededRng,jobsForEra,TRANSITIONS,MILESTONES} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,resolveEventChoice,getEventById,resolveEraTransition,getTransitionOutcomeForCharacter,resolveCareerMilestone,applyForJob,getJobsForEra} from '../src/engine/engine.ts';
import {resolveTurningPointChoice} from '../src/engine/dramaticPacing.ts';
import {deferPromotionReminder} from '../src/engine/simulation/promotionOffer.ts';
import {resolveCurrentWorldArrivalChoice,getWorldArrivalView} from '../src/engine/worldStory/arrivals.ts';
import {dismissPendingElectionResolution} from '../src/engine/elections.ts';
import {getTravelCost,travelToPlanet} from '../src/engine/simulation/travel.ts';
import {settlementView,actSettlement} from '../src/engine/settlements/index.ts';
import {lifeDecisionBusy} from '../src/engine/lifeAvailability.ts';
import {checkJobEligibility} from '../src/engine/simulation/employment.ts';
import {migrateCharacterState} from '../src/engine/simulation/saveGame.ts';
import {getHobbyTracks,practiceHobby,practiceQuietInterest,setAnnualInterest,readAnnualInterest,shareAnnualInterest,readInterestMementos} from '../src/engine/daily/hobbies.ts';
import {pinUsualRoutine,getUsualRoutine,runUsualRoutine} from '../src/engine/daily/routines.ts';
import {getLocalChapterInvitation,resolveLocalChapterInvitation,getLocalChapterRecords} from '../src/engine/daily/localChapters.ts';
const arg=(key,def)=>process.argv.find(a=>a.startsWith('--'+key+'='))?.slice(key.length+3)??def;
const start=Number(arg('start',0)),count=Number(arg('count',150)),out=arg('out',null),journal=arg('journal',null);
assert.ok(Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(count)&&count>0);
const cohorts=['resident','migrant','quiet'];
const catalogs=new Map(BASE_CATALOG.eras.map(e=>[e.id,buildCatalogForEra(e.id)]));
const nativeRandom=Math.random,nativeNow=Date.now;
const cents=x=>Math.round(x*100);
const clone=x=>JSON.parse(JSON.stringify(x));
const worlds=['coruscant','naboo','tatooine','corellia','alderaan','kashyyyk','mon_cala','chandrila','ryloth','lothal','pasaana','bespin','hoth','yavin_4','kessel','polis_massa'];
const mandatory=s=>[s.pendingEventId&&'event',s.pendingTransitionId&&'transition',s.pendingCareerMilestoneId&&'career',s.pendingTurningPoint&&'turning',s.electionState?.pendingResolution&&'election',s.worldStory?.pendingArrival&&'arrival',s.pendingPromotionOffer&&'promotion'].filter(Boolean);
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

function settleAll(s,rng,label){
 for(let j=0;s.alive&&mandatory(s).length&&j<12;j++){
  const before=s;s=settlePending(s,catalogs.get(s.eraId),rng,label);
  if(before===s)break;
 }
 return s;
}
function hire(s,c){
 if(s.currentJobId||lifeDecisionBusy(s))return s;
 const jobs=[...getJobsForEra(c,s.eraId,'independent_civilian',s)].filter(j=>j.rankTier===1).sort((a,b)=>(a.riskLevel?.annualFatalityChance??0)-(b.riskLevel?.annualFatalityChance??0)||b.salary-a.salary||a.id.localeCompare(b.id));
 for(const j of jobs){if(!checkJobEligibility(s,j,c).eligible)continue;const r=applyForJob(s,j.id,c);if(r.success)return r.state;}
 return s;
}
const records=[];
function metric(r,key,n=1){r[key]=(r[key]??0)+n;}
const sameResources=(a,b,label)=>{assert.equal(cents(a.credits),cents(b.credits),label+' credits');assert.equal(a.actionsRemaining,b.actionsRemaining,label+' AP');};
function recordKey(r){return r.id;}
function observe(r,s){
 const records=getLocalChapterRecords(s);
 assert.ok(records.length<=48,'bounded local chapter records');assert.equal(new Set(records.map(r=>r.year)).size,records.length,'one chapter record/year');
 for(const rec of records){
  assert.ok(rec.id&&rec.theme&&rec.planetId&&rec.owner===s.id, 'chapter record identity');
  if(rec.status!=='accepted')assert.ok(rec.closureYear>=rec.year&&rec.closureYear<=s.currentYear,'chapter closure calendar');
  if(!r.chapterRecords[rec.id]||r.chapterRecords[rec.id].status!==rec.status){r.chapterRecords[rec.id]=clone(rec);if(rec.year>=r.adultStartYear){if(rec.status==='completed')metric(r,'callbacks');if(rec.status==='expired')metric(r,rec.choice==='accept'||rec.choice==='fund'?'expiredAccepted':'expired');}}
 }
}
try{
for(let i=start;i<start+count;i++){
 const cohort=cohorts[i%3],era=BASE_CATALOG.eras[Math.floor(i/3)%BASE_CATALOG.eras.length],rng=makeSeededRng(1050000+i);
 Math.random=rng;let now=1700000000000+i*1000000;Date.now=()=>now++;
 const c0=catalogs.get(era.id),world=c0.planets.find(p=>p.id===worlds[Math.floor(i/3)%worlds.length]);
 let s=createCharacter(c0,{name:'Small Joys '+i,eraId:era.id,speciesId:'human',forceSensitive:false,factionId:'independent_civilian',homeworld:world?.name},rng);
 const r={case:i,cohort,startEra:era.id,birthPlanet:s.currentPlanetId,adultReached:false,completed20:false,years:0,mandatoryPrompts:{},optionalInvitations:0,eligibleThemes:{},accepted:0,declined:0,ignored:0,callbacks:0,expired:0,chapterRecords:{},travel:0,residences:0,repeatChecks:0,reloadChecks:0,wrongOwnerChecks:0,wrongPlaceChecks:0,expiryChecks:0,prisonChecks:0,freeYears:0,hobbyPractice:0,routineActivations:0,routineRepeatChecks:0,routineReloadChecks:0,interestGoals:0,interestShares:0,interestMementos:0,creditsStart:null,creditsEnd:null,finalAge:null,finalPlanet:null,roles:{}};
 while(s.alive&&s.age<18){
  s=settleAll(s,rng,'child '+i+' age '+s.age);
  if(!s.alive)break;
  const n=ageUpYear(s,catalogs.get(s.eraId),rng);
  assert.equal(n.age,s.age+1,'childhood age increment');s=n;
 }
 r.adultReached=s.alive&&s.age>=18;r.creditsStart=s.credits;
 // Childhood invitations may expire during ordinary age-up. Establish baseline
 // history but count only adult-window offers, outcomes and callbacks.
 for(const rec of getLocalChapterRecords(s))r.chapterRecords[rec.id]=clone(rec);
 r.adultStartYear=s.currentYear;
 const origin=s.currentPlanetId;
 const target=(offset,c)=>{for(let k=0;k<worlds.length;k++){const id=worlds[(Math.floor(i/3)+offset+k)%worlds.length];if(id!==s.currentPlanetId&&c.planets.some(p=>p.id===id&&!p.region.toLowerCase().includes('unknown')))return id;}return null;};
 while(s.alive&&r.years<20){
  const label='case '+i+' '+cohort+' year '+r.years+' age '+s.age;
  for(const kind of mandatory(s))metric(r.mandatoryPrompts,kind);
  s=settleAll(s,rng,label);if(!s.alive)break;let c=catalogs.get(s.eraId);
  observe(r,s);
  if(s.prison){assert.equal(getLocalChapterInvitation(s,c),null,label+' detention invitation');metric(r,'prisonChecks');}
  if(cohort==='quiet'){assert.equal(getUsualRoutine(s,c).status,'off',label+' quiet routine opt-out');assert.equal(readAnnualInterest(s),undefined,label+' no forced interest');metric(r,'quietOffChecks');}
  if(!lifeDecisionBusy(s)){
   s=hire(s,c);if(s.currentJobId)metric(r.roles,s.currentJobId);
   if(cohort==='migrant'&&[3,8,13].includes(r.years)){
    const destination=r.years===13&&origin!==s.currentPlanetId?origin:target(r.years,c);
    const fare=destination?getTravelCost(s,destination,c):Infinity;
    if(destination&&s.credits>=fare+1000){
     const stale=getLocalChapterInvitation(s,c),before=s,t=travelToPlanet(s,destination,c,rng);
     if(t.success){s=t.state;assert.equal(s.currentPlanetId,destination,label+' actual destination');const newEntries=s.chronicle.filter(e=>!before.chronicle.some(old=>e.id===old.id));
      const fees=newEntries.filter(e=>/^(Wartime Tariff Surcharge|Purge Patrol Sweep|Era Customs Inspection)/.test(e.title)).reduce((sum,e)=>sum+Number((e.body.match(/([\d,]+) cr/)?.[1]??'0').replaceAll(',','')),0);
      assert.equal(cents(before.credits-s.credits),cents(fare+fees),label+' actual fare plus recorded era customs surcharge');
      metric(r,'travel');metric(r,'travelFareTotal',fare);if(fees){metric(r,'travelFeeYears');metric(r,'travelFeeTotal',fees);}s=settleAll(s,rng,label+' arrival');c=catalogs.get(s.eraId);
      if(stale){const rejected=resolveLocalChapterInvitation(s,c,stale.id,'accept');assert.ok(!rejected.success,label+' stale other world');sameResources(rejected.state,s,label+' stale place');metric(r,'wrongPlaceChecks');}
      const move=settlementView(s,c)?.choices.find(x=>x.ticket.action==='settle'&&!x.lock);
      if(move){const before=s;s=actSettlement(s,c,move.ticket);assert.equal(s.settlements.residence.planet,s.currentPlanetId,label+' registered residence');assert.equal(cents(before.credits-s.credits),cents(move.credits),label+' move cost');metric(r,'residences');}
     }
    }
   }
   const priorMandatory=mandatory(s),inv=getLocalChapterInvitation(s,c);
   if(inv){
    metric(r,'optionalInvitations');metric(r.eligibleThemes,inv.theme);
    assert.equal(inv.planetId,s.currentPlanetId,label+' real location');assert.equal(inv.year,s.currentYear,label+' invitation year');
    assert.ok(c.planets.some(p=>p.id===inv.planetId),label+' catalog world');
    assert.equal(inv.owner,s.id,label+' owner');assert.equal(inv.eraId,s.eraId,label+' era');
    if(inv.contactId){const contact=s.relationships.find(p=>p.id===inv.contactId);assert.ok(contact&&contact.alive!==false&&!contact.detained&&contact.currentPlanetId===inv.planetId,label+' real local contact');}
    assert.deepEqual(getLocalChapterInvitation(s,c),inv,label+' deterministic invitation');
    // No new mandatory lock just by viewing an invitation.
    assert.deepEqual(mandatory(s),priorMandatory,label+' optional invitation');
    const wrong={...s,id:s.id+'-wrong-owner'};const wrongResult=resolveLocalChapterInvitation(wrong,c,inv.id,'accept');
    assert.ok(!wrongResult.success,label+' wrong owner ticket');sameResources(wrongResult.state,wrong,label+' owner rejection');metric(r,'wrongOwnerChecks');
    let choice=cohort==='quiet'?(r.years%2?'decline':'ignore'):['accept','decline','ignore'][(i+r.years)%3];
    if(choice==='accept'&&inv.choices.some(x=>x.id==='fund'&&!x.lock)&&(i+r.years)%2===0)choice='fund';
    if(choice==='ignore'){metric(r,'ignored');r.ignoredInvitation=inv.id;}
    else{
     const selected=inv.choices.find(x=>x.id===choice);const before=s,res=resolveLocalChapterInvitation(s,c,inv.id,choice);
     if(res.success){s=res.state;metric(r,choice==='decline'?'declined':'accepted');if(choice==='fund')metric(r,'funded');if(choice==='decline')sameResources(s,before,label+' optional refusal');
      else{assert.equal(cents(before.credits-s.credits),cents(selected.cost),label+' quoted cost');assert.equal(before.actionsRemaining-s.actionsRemaining,selected.apCost,label+' quoted AP');}
      const repeat=resolveLocalChapterInvitation(s,c,inv.id,choice);
      assert.ok(!repeat.success,label+' same-year replay');sameResources(repeat.state,s,label+' repeat');metric(r,'repeatChecks');
      const loaded=migrateCharacterState(clone(s),false);assert.ok(loaded,label+' reload state');
      const replay=resolveLocalChapterInvitation(loaded,c,inv.id,'accept');
      assert.ok(!replay.success,label+' reload replay');sameResources(replay.state,loaded,label+' reload');metric(r,'reloadChecks');
      observe(r,s);
     }else{metric(r,'resolutionRejected');sameResources(res.state,before,label+' failed choice');}
    }
   }else metric(r,'freeYears');
   if(cohort==='resident'&&r.years%3===0&&s.actionsRemaining>0){
    for(const h of getHobbyTracks(c)){
     const planned=setAnnualInterest(s,h.id,c);if(!planned.success)continue;s=planned.state;metric(r,'interestGoals');
     let completed=false;
     if((i+r.years)%2===0){
      for(const contact of s.relationships.filter(p=>p.alive!==false&&!p.detained&&p.currentPlanetId===s.currentPlanetId)){
       const shared=shareAnnualInterest(s,contact.id,c);if(shared.success){const before=s;s=shared.state;assert.equal(cents(before.credits),cents(s.credits),label+' share free');assert.equal(before.actionsRemaining-s.actionsRemaining,1,label+' share AP');metric(r,'interestShares');completed=true;break;}
      }
     }
     if(!completed){
      const hobby=h.cost===0?practiceHobby(s,h.id,c,rng):practiceQuietInterest(s,c);
      if(hobby.success){s=hobby.state;metric(r,'hobbyPractice');completed=true;}
     }
     if(completed){
      assert.equal(readAnnualInterest(s)?.status,'completed',label+' earned interest');
      const mementos=readInterestMementos(s),m=mementos.find(x=>x.year===s.currentYear&&x.ownerId===s.id);
      assert.ok(m&&m.planetId===s.currentPlanetId&&m.hobbyId===h.id,label+' real memento');
      if(m.contactId)assert.ok(s.relationships.some(p=>p.id===m.contactId&&p.currentPlanetId===m.planetId),label+' real memento contact');
      const repeat=practiceQuietInterest(s,c);assert.ok(!repeat.success,label+' interest repeat');sameResources(repeat.state,s,label+' interest repeat');metric(r,'interestRepeatChecks');
      const loaded=migrateCharacterState(clone(s),false);assert.ok(loaded,label+' interest reload');assert.equal(readAnnualInterest(loaded)?.status,'completed');assert.ok(readInterestMementos(loaded).some(x=>x.evidenceId===m.evidenceId),label+' persisted memento');metric(r,'interestReloadChecks');
     }
     r.interestMementos=Math.max(r.interestMementos,readInterestMementos(s).length);break;
    }
   }
   if(cohort==='resident'&&r.years%4===0){
    const pin=pinUsualRoutine(s,'rest',c);
    if(pin.success){s=pin.state;const previous=s,routine=runUsualRoutine(s,c);
     if(routine.success){s=routine.state;assert.equal(cents(previous.credits),cents(s.credits),label+' pinned no charge');metric(r,'routineActivations');
      const repeat=runUsualRoutine(s,c);assert.ok(!repeat.success,label+' routine repeat');sameResources(repeat.state,s,label+' routine repeat');metric(r,'routineRepeatChecks');
      const loaded=migrateCharacterState(clone(s),false);assert.ok(loaded,label+' pinned reload');
      const replay=runUsualRoutine(loaded,c);assert.ok(!replay.success,label+' pinned reload repeat');sameResources(replay.state,loaded,label+' routine reload');metric(r,'routineReloadChecks');
     }
    }
   }
  }
  const before=s,next=ageUpYear(s,c,rng);
  assert.equal(next.age,s.age+1,label+' normal age progression');assert.equal(next.currentYear,s.currentYear+1,label+' calendar');
  assert.ok(Object.values(next.stats).every(Number.isFinite)&&Number.isFinite(next.credits),label+' finite life');
  if(r.ignoredInvitation){const reject=resolveLocalChapterInvitation(next,c,r.ignoredInvitation,'accept');assert.ok(!reject.success,label+' old invitation replay');sameResources(reject.state,next,label+' expiry');metric(r,'expiryChecks');delete r.ignoredInvitation;}
  s=next;r.years++;observe(r,s);
 }
 r.completed20=r.years===20;r.creditsEnd=s.credits;r.finalAge=s.age;r.finalPlanet=s.currentPlanetId;r.residence=s.settlements?.residence?.planet??null;r.alive=s.alive;
 records.push(r);if(journal)fs.appendFileSync(journal,JSON.stringify(r)+'\n');
 if((i-start+1)%10===0)console.error('Completed '+(i-start+1)+'/'+count+' from '+start);
}
}finally{Math.random=nativeRandom;Date.now=nativeNow;}
assert.equal(records.length,count);
const data={policy:'Fresh actual childhood to 18; up to 20 adult years or death; actual job, travel, residence, invitation, hobby; no cash or contact injection; no pinned routine in quiet profile',start,count,records};
if(out)fs.writeFileSync(out,JSON.stringify(data,null,2)+'\n');
console.log(JSON.stringify({start,count,completed:records.length,adultYears:records.reduce((a,b)=>a+b.years,0),complete20:records.filter(x=>x.completed20).length},null,2));
