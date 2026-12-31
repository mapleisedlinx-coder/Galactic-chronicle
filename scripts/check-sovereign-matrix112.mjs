// Independent actual optional launch, treasury, guards, year settlement, and lawful exit.
// 2 authorized offices ×3 situations ×4 difficulty modes; no synthetic rank/manual appointment.
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,migrateCharacterState,resolveEventChoice,getEventById} from '../src/engine/engine.ts';
import {buildReplayLaunchOptions} from '../src/engine/replay/index.ts';
import {SOVEREIGN_SCENARIO_IDS,SOVEREIGN_SITUATIONS,sovereignScenarioDefinition,sovereignAppointment,sovereignScenarioRecord} from '../src/engine/sovereignScenario/model.ts';
import {getSovereignTreasuryView,readSovereignTreasury,executeSovereignTreasuryAction,quoteSovereignAnnual} from '../src/engine/sovereignScenario/treasury.ts';
import {sovereignExitQuote,abdicateSovereignScenario} from '../src/engine/sovereignScenario/exit.ts';
import {resolveTurningPointChoice} from '../src/engine/dramaticPacing.ts';
import {checkPromotionEligibility} from '../src/engine/simulation/promotions.ts';
const modes=['casual','standard','hard','survival'];
const previousNow=Date.now,previousRandom=Math.random;let clock=1711128000000;Date.now=()=>clock++;Math.random=makeSeededRng(112800);
const owners=new Set(),rows=[];let actualActions=0,annuals=0,exits=0,hadTwo=0,invalids=0,diversionChecks=0;
function execute(s,c,q){
 const res=executeSovereignTreasuryAction(s,c,q);assert.ok(res.success,q.id+' '+res.message);
 const n=res.state,t=getSovereignTreasuryView(n,c);assert.ok(t&&t.lastAction);
 const r=t.lastAction;
 assert.deepEqual(r.opening,s.sovereignTreasury.balance);
 assert.deepEqual(r.closing,n.sovereignTreasury.balance);
 assert.equal(r.publicDebit,q.cost);assert.equal(r.privateDelta,q.privateDelta);
 assert.equal(n.credits,s.credits+q.privateDelta);
 assert.equal(n.actionsRemaining,s.actionsRemaining-q.ap);
 assert.equal(n.currentYear,s.currentYear);assert.equal(n.id,s.id);
 assert.equal(r.closing.cash,r.opening.cash-r.publicDebit+(q.id==='restitute'?-q.privateDelta:0));
 if(q.id==='divert')assert.equal(r.closing.restitutionDue-r.opening.restitutionDue,q.privateDelta);
 const duplicate=executeSovereignTreasuryAction(n,c,q);assert.equal(duplicate.success,false);assert.equal(duplicate.state,n);invalids++;
 actualActions++;return n;
}
function settle(s,c){
 for(let i=0;i<5;i++){
  if(s.pendingTurningPoint){const r=resolveTurningPointChoice(s,s.pendingTurningPoint.choices[0].id,c);if(r.state===s)break;s=r.state;continue;}
  if(s.pendingEventId){const ev=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;let changed=false;
   for(const ch of ev?.choices??[]){const r=resolveEventChoice(s,ch.id,c);if(r.success||!r.state.pendingEventId){s=r.state;changed=true;break;}}if(changed)continue;}
  break;
 }
 return s;
}
try{
 for(const [i,[id,situation,mode]] of SOVEREIGN_SCENARIO_IDS.flatMap(id=>SOVEREIGN_SITUATIONS.flatMap(s=>modes.map(m=>[id,s,m]))).entries()){
  const d=sovereignScenarioDefinition(id),c=buildCatalogForEra(d.eraId),seed=112900+i;
  let s=createCharacter(c,buildReplayLaunchOptions(id,seed,mode,undefined,{situation}));
  const appt=sovereignAppointment(s,c);assert.ok(appt,id+'/'+situation+'/'+mode+' actual legal appointment');
  assert.equal(appt.job.id,d.jobId);assert.equal(s.highestRankTier,1,'scenario title is not earned ordinary rank');
  assert.ok(!owners.has(s.id));owners.add(s.id);
  assert.equal(s.eraId,d.eraId);assert.equal(s.currentPlanetId,d.siteId);
  const t=getSovereignTreasuryView(s,c);assert.ok(t?.active&&t.cash>0&&t.cash===t.initialCash);assert.ok(readSovereignTreasury(s.sovereignTreasury,s));
  const originalCash=s.credits,publicOpening=t.cash,acted=[];
  const other=createCharacter(c,buildReplayLaunchOptions(id,seed,mode,undefined,{situation}));
  const foreign=t.actions.find(q=>q.eligible);
  if(foreign){const denied=executeSovereignTreasuryAction(other,c,foreign);assert.equal(denied.success,false);assert.equal(denied.state,other);invalids++;}
  // Use two eligible non-diversion actions when actual funds/consent permit;
  // genuine crisis may have fewer lawful choices. Do not force an artificial action.
  for(let year=0;year<2&&s.alive&&sovereignAppointment(s,c);year++){
   s=settle(s,c);
   for(const action of ['clinic-support','pay-arrears','approve-compensation','restitute']){
    if(acted.length>=2)break;
    const q=getSovereignTreasuryView(s,c)?.actions.find(x=>x.id===action&&x.eligible);
    if(q){s=execute(s,c,q);acted.push(q.id);}
   }
   if(year===0){
    // Actual unlawful diversion checked on parallel candidate only when offered;
    // this branch is not the lawful path used for annual and exit validation.
    const q=getSovereignTreasuryView(s,c)?.actions.find(x=>x.id==='divert'&&x.eligible);
    if(q){const v=execute(s,c,q);assert.ok(v.sovereignTreasury.balance.restitutionDue>0);diversionChecks++;}
   }
   const forecast=quoteSovereignAnnual(s,c);
   if(!forecast)break;
   const n=ageUpYear(s,c,()=>.94);
   if(n===s)break;
   assert.equal(n.currentYear,s.currentYear+1);const annual=getSovereignTreasuryView(n,c)?.lastAnnual;
   assert.ok(annual,'actual public annual settlement');assert.deepEqual(annual,forecast);
   assert.equal(annual.closing.cash,annual.opening.cash+annual.revenue-annual.servicePaid-annual.salaryPaid);
   assert.equal(annual.closing.serviceArrears,annual.serviceDue-annual.servicePaid);
   if(!annual.detained)assert.equal(annual.closing.salaryArrears,annual.salaryDue-annual.salaryPaid);
   const receipt=n.lastBudget?.receipt;assert.ok(receipt);
   assert.equal(receipt.openingCredits,s.credits);assert.equal(receipt.closingCredits,n.credits);
   assert.equal(receipt.lines.filter(l=>l.sourceId==='salary').reduce((a,l)=>a+l.amount,0),annual.salaryPaid,'actual private office salary only when public treasury paid');
   assert.equal(Math.round(receipt.openingCredits*100)+receipt.lines.reduce((a,l)=>a+Math.round(l.amount*100),0),Math.round(receipt.closingCredits*100));
   annuals++;s=n;
   const loaded=migrateCharacterState(JSON.parse(JSON.stringify(s)),false);assert.ok(loaded);assert.equal(loaded.id,s.id);assert.deepEqual(readSovereignTreasury(loaded.sovereignTreasury,loaded),readSovereignTreasury(s.sovereignTreasury,s));s=loaded;
  }
  if(acted.length>=2)hadTwo++;
  s=settle(s,c);const q=sovereignExitQuote(s,c);let exit=false;
  if(q&&!q.reason){
   const before=s,ex=abdicateSovereignScenario(s,c,q.ticket);assert.ok(ex.success,ex.message);s=ex.state;exit=true;exits++;
   assert.equal(s.credits,before.credits,'abdication not private windfall');assert.equal(s.highestRankTier,1);
   assert.ok(!sovereignAppointment(s,c));assert.ok(!getSovereignTreasuryView(s,c)?.active);
   assert.ok(sovereignScenarioRecord(s)?.endedYear!==undefined);
   assert.equal(abdicateSovereignScenario(s,c,q.ticket).success,false);
  }
  rows.push({id,situation,mode,seed,privateOpening:originalCash,publicOpening,acted,exit,alive:s.alive,privateClosing:s.credits,publicClosing:getSovereignTreasuryView(s,c)?.cash,unavailable:getSovereignTreasuryView(s,c)?.actions.filter(a=>!a.eligible).map(a=>a.id+': '+a.reason)});
 }
 assert.equal(rows.length,24);assert.ok(actualActions>=24&&annuals>=24&&exits>=12);
 console.log(JSON.stringify({profiles:rows.length,actualActions,actualAnnuals:annuals,lawfulExits:exits,twoLawfulActions:hadTwo,invalids,diversionChecks,rows}));
}finally{Date.now=previousNow;Math.random=previousRandom;}
