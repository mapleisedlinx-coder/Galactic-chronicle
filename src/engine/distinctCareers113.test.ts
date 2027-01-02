import test from 'node:test';
import assert from 'node:assert/strict';
import {BASE_CATALOG} from './catalog';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,applyForJob,checkJobEligibility,ageUpYear,getAvailableJobOperations,executeJobOperation,getAnnualEconomyBreakdown,promoteCharacter,migrateCharacterState,resignFromJob,getRequiredPlanetsForJob} from './engine';
import {careerArcContext} from './careerArcs/context';
import {careerArcDefinitions,careerArcViews,resolveCareerArc,careerArcBook,tickCareerArcs} from './careerArcs';
import {getProfessionMastery} from './professionMastery';
import {masterySpecialties,getMasteryCase} from './professionMasteryCases';
import {professionFor,professions,decideProfession} from './lifePath';
import {isJobAgeEligible} from './ageAndRoleGates';
import {isGarCloneJob} from './serviceJobCatalog';
import {actualCareerStation} from './careerNetwork';
import {careerWorkView,resolveCareerWork} from './careerWork';
import {getEarnedCareerPromotionGate,readApexProof} from './governance/apexProof';
import {checkPromotionEligibility} from './simulation/promotions';
import {rememberPersonalBoundary,identityFor} from './people/personality';
import {getBusinessTierFromJobId,quoteBusinessTransfer,transferBusinessCapital,computeBusinessEmpireSnapshot} from './businessEmpire';
import {treasuryOf} from './businessTreasury';
import {quoteServiceExit} from './serviceObligations';
import {deferPromotionReminder} from './simulation/promotionOffer';
import {travelToPlanet} from './simulation/travel';
import {getWorldArrivalView,resolveWorldArrivalChoice} from './worldStory/arrivals';
import type {CharacterState as Life,GameCatalog,JobData,RelationshipRecord as Person} from './types';

const modes=['casual','standard','hard','survival'] as const;
const families=Object.keys(professions) as (keyof typeof professions)[];
const noRoll=()=>{throw Error('Blocked choice consumed RNG');};
const cents=(n:number)=>Math.round(n*100);
const clone=(s:Life)=>structuredClone(s);
function qualified(c:GameCatalog,j:JobData,mode:typeof modes[number],seed:number):Life{
 const era=c.eras.find(e=>e.id===j.era[0])!,place=getRequiredPlanetsForJob(j,c)[0]?.name??'Coruscant';
 const force=!!(j.requirements.force.requiredSensitive||j.requirements.force_sensitivity);
 const s=createCharacter(c,{name:'Distinct-career QA '+j.id,eraId:era.id,startingYear:era.startYear,startingAge:30,speciesId:isGarCloneJob(j)?'clone':'human',factionId:j.faction,homeworld:place,forceSensitive:force,sandboxRules:{difficulty:mode,instability:0,childMortality:'off'}},makeSeededRng(seed));
 // Controlled qualification, liquidity, and AP allowance for one comparison
 // year. No simulated claim of organically earning the opening stats.
 return {...s,stats:{...s.stats,health:100,morale:90,intellect:95,combat:95,charisma:95},factionRep:Object.fromEntries(c.factions.map(f=>[f.id,90])),forceLevel:force?95:0,forceAlignment:j.requirements.force.allowedAlignment?.includes('dark')?-70:j.requirements.force.allowedAlignment?.includes('light')?70:0,credits:50000.25,peakCredits:50000.25,actionsRemaining:10,maxActionsPerYear:10,relationships:[]};
}
function actualStarter(c:GameCatalog,p:keyof typeof professions,mode:typeof modes[number],seed:number){
 const jobs=c.jobs.filter(j=>j.rankTier===1&&professionFor(j)===p&&isJobAgeEligible(30,j)&&!j.requirements.originId&&(!j.requirements.species?.length||j.requirements.species.includes('human'))&&!isGarCloneJob(j)&&!getBusinessTierFromJobId(j.id));
 for(const j of jobs){
  const initial=qualified(c,j,mode,seed);
  if(!checkJobEligibility(initial,j,c).eligible)continue;
  const hired=applyForJob(initial,j.id,c);if(!hired.success||hired.state.currentJobId!==j.id||!actualCareerStation(hired.state,c))continue;
  return {s:hired.state,j};
 }
 return undefined;
}
function receiptAnnual(s:Life,c:GameCatalog){
 if(s.pendingPromotionOffer)s=deferPromotionReminder(s);
 assert.ok(!s.pendingEventId&&!s.pendingProceduralEvent&&!s.pendingTransitionId&&!s.pendingCareerMilestoneId&&!s.pendingTurningPoint,'actual annual start must be unobstructed');
 const quote=getAnnualEconomyBreakdown(s,c,true).receipt,next=ageUpYear(s,c,()=>.99),r=next.lastBudget?.receipt;assert.ok(r);
 assert.equal(next.currentYear,s.currentYear+1);assert.equal(next.age,s.age+1);assert.equal(r.ownerId,s.id);assert.equal(r.year,next.currentYear);
 assert.equal(cents(r.openingCredits),cents(s.credits));assert.equal(cents(r.openingCredits)+r.lines.reduce((a,l)=>a+cents(l.amount),0),cents(r.closingCredits));
 assert.equal(r.lines.filter(l=>l.sourceId==='salary').reduce((a,l)=>a+cents(l.amount),0),quote.lines.filter(l=>l.sourceId==='salary').reduce((a,l)=>a+cents(l.amount),0));return next;
}
function knownColleague(s:Life,c:GameCatalog,id:string,role='Coworker'):Person{
 const e=actualCareerStation(s,c)!.employer;
 const p:Person={id,name:'Known '+id,role,age:31,alive:true,affinity:80,species:'Human',speciesId:'human',currentPlanetId:e.planetId,workplaceEmployer:e.id};
 return {...p,personality:identityFor(p)};
}
function localArc(s:Life,c:GameCatalog){
 const n=tickCareerArcs(s,c),v=careerArcViews(n,c).find(x=>x.stage==='decision');assert.ok(v);return {n,v,def:careerArcDefinitions.find(d=>d.id===v.id)!};
}

test('the original 150 specialty/band cases, 22 authored arcs and distinct approaches retain unique semantic contracts',t=>{
 assert.equal(masterySpecialties.length,30);const cases=new Set<string>();for(const specialty of masterySpecialties)for(let band=0;band<5;band++){
  const x=getMasteryCase(specialty,band);assert.ok(x.situation.length>35);assert.notEqual(x.review,x.demonstration);assert.ok(!cases.has(x.situation));cases.add(x.situation);
 }
 assert.equal(cases.size,150);assert.equal(careerArcDefinitions.length,22);assert.equal(new Set(careerArcDefinitions.map(d=>d.id)).size,22);
 for(const p of families){const defs=careerArcDefinitions.filter(d=>d.profession===p);assert.equal(defs.length,2);for(const d of defs){assert.deepEqual(new Set(d.approaches.map(x=>x.mode)),new Set(['performance','collaboration','evidence']));assert.equal(new Set(d.approaches.map(x=>x.label)).size,3);}}
 t.diagnostic(JSON.stringify({authoredCases:cases.size,specialties:masterySpecialties.length,authoredArcs:careerArcDefinitions.length,professionFamilies:families.length}));
});

test('actual hire matched active versus passive at representative first grades across all eras and 11 families; three distinct risk classes, signed wages/proof and no rank skip',t=>{
 let cells=0,annuals=0,activeProof=0,paidOps=0,attempts=0,passCount=0,gateReady=0,offered=0;const eras=new Set<string>(),seen=new Set<string>(),risks=new Set<string>(),titles=new Set<string>(),arcIds=new Set<string>(),blocked:string[]=[];
 for(const [i,era] of BASE_CATALOG.eras.entries()){
  const c=buildCatalogForEra(era.id);
  for(const [j,p] of families.entries()){
   const mode=modes[(i+j)%modes.length],cell=actualStarter(c,p,mode,19711301+i*families.length+j);
   if(!cell){blocked.push(era.id+'/'+p);continue;}
   const {s,job}= {s:cell.s,job:cell.j};const station=actualCareerStation(s,c)!;assert.equal(station.job.id,job.id);assert.equal(station.employer.planetId,s.currentPlanetId);assert.equal(s.careerHistory.filter(h=>h.endYear===null).length,1);
   assert.equal(readApexProof(s,c,job),undefined);assert.equal(s.yearsInCurrentJob,0);assert.equal(getProfessionMastery(s,c)?.proofCount,0);
   const ops=getAvailableJobOperations(s,c);assert.deepEqual(new Set(ops.map(o=>o.riskTier)),new Set(['routine','tactical','high_stakes']),job.id);
   let active=clone(s);
   for(const risk of ['routine','tactical','high_stakes'] as const){
    const op=getAvailableJobOperations(active,c).find(o=>o.riskTier===risk);assert.ok(op,job.id+'/'+risk);
    const result=executeJobOperation(active,op.id,c,()=>0);assert.ok(result.success,job.id+'/'+result.message);attempts++;risks.add(risk);titles.add(op.title);
    assert.equal(active.actionsRemaining-result.state.actionsRemaining,1);assert.equal(result.state.currentJobId,active.currentJobId);
    if(result.passed){
     passCount++;if(result.state.credits>active.credits)paidOps++;
     const proof=readApexProof(result.state,c,job)?.outcomes.find(x=>x.id===op.id&&x.year===s.currentYear);assert.ok(proof,job.id+'/'+op.id);
     assert.equal(proof.evidence?.owner,s.id);assert.equal(proof.evidence?.route,s.timeline?.id??s.id);assert.equal(proof.evidence?.jobId,job.id);
    }
    active=result.state;
   }
   const unique=readApexProof(active,c,job)?.outcomes.length??0;assert.ok(unique>0,job.id);activeProof+=unique;
   const routine=getAvailableJobOperations(active,c).find(o=>o.riskTier==='routine')!;const repeated=executeJobOperation(active,routine.id,c,()=>0);assert.ok(repeated.success);assert.equal(readApexProof(repeated.state,c,job)?.outcomes.length,unique,'same-year routine repetition cannot duplicate proof');
   const passive=receiptAnnual(clone(s),c),worked=receiptAnnual(active,c);annuals+=2;
   assert.equal(passive.currentJobId,job.id,job.id);assert.equal(worked.currentJobId,job.id,job.id);
   assert.equal(readApexProof(passive,c,job)?.outcomes.length??0,0);assert.equal(getEarnedCareerPromotionGate(passive,2,c,job).met,false);
   assert.ok(!checkPromotionEligibility(passive,c).options.some(o=>o.targetJob.rankTier>job.rankTier&&o.eligible));
   assert.ok((readApexProof(worked,c,job)?.outcomes.length??0)>0,job.id);
   if(getEarnedCareerPromotionGate(worked,2,c,job).met)gateReady++;
   for(const o of checkPromotionEligibility(worked,c).options)assert.ok(o.targetJob.rankTier<=job.rankTier+1,job.id+' illegal skip');
   const arc=careerArcViews(tickCareerArcs(s,c),c).find(v=>v.stage==='decision');if(arc){const d=careerArcDefinitions.find(x=>x.id===arc.id);assert.ok(d&&d.profession===p);assert.ok(arc.text.includes(job.title));arcIds.add(arc.id);offered++;}
   eras.add(era.id);seen.add(p);cells++;
  }
 }
 assert.equal(eras.size,15);assert.equal(seen.size,11);assert.equal(risks.size,3);assert.ok(cells>=120,cells.toString());assert.equal(annuals,cells*2);assert.equal(attempts,cells*3);assert.ok(passCount>=cells*2);assert.ok(titles.size>=30);assert.ok(arcIds.size>=11);
 t.diagnostic(JSON.stringify({cells,blocked,eraCount:eras.size,professions:seen.size,riskClasses:risks.size,distinctDutyTitles:titles.size,actualAttempts:attempts,actualPasses:passCount,actualPaidOperations:paidOps,annualReceipts:annuals,actualProof:activeProof,activePromotionGateReady:gateReady,authoredOpeningOffers:offered,distinctOpeningArcs:arcIds.size}));
});

test('four ordinary institution pilots: distinct medical, research, technical and logistics cases, actual earned evidence, no invented appointment/payment, lawful later branch',()=>{
 const c=buildCatalogForEra('old_republic');
 for(const [i,p] of (['medical','research','technical','logistics'] as const).entries()){
  const cell=actualStarter(c,p,'standard',19711400+i);assert.ok(cell,p);const {s,j}=cell;
  assert.ok(careerWorkView(s,c),'genuine ordinary appointment '+j.id);
  const {n,v,def}=localArc(s,c),evidence=def.approaches.find(a=>a.mode==='evidence')!;
  const missing=resolveCareerArc(n,c,v.ticket,evidence.id);assert.ok(missing.success,missing.message);assert.equal(careerArcBook(missing.state).arcs[0].receipts.at(-1)?.outcome,'failure');
  const duty=getAvailableJobOperations(n,c).find(o=>o.riskTier==='routine')!;const paid=executeJobOperation(n,duty.id,c,()=>0);assert.ok(paid.success&&paid.passed,paid.message);
  const fresh=careerArcViews(paid.state,c).find(x=>x.stage==='decision')!;const accepted=resolveCareerArc(paid.state,c,fresh.ticket,evidence.id);assert.ok(accepted.success,accepted.message);
  const receipt=careerArcBook(accepted.state).arcs.find(a=>a.id===fresh.id)!.receipts.at(-1)!;assert.equal(receipt.outcome,'success');assert.equal(receipt.ap,0);assert.equal(accepted.state.credits,paid.state.credits);assert.equal(accepted.state.currentJobId,j.id);assert.equal(accepted.state.highestRankTier,paid.state.highestRankTier);
  assert.equal(resolveCareerArc(accepted.state,c,fresh.ticket,evidence.id).state,accepted.state);
  const next=receiptAnnual(accepted.state,c),returned=careerArcViews(next,c).find(x=>x.id===fresh.id&&x.stage==='return');assert.ok(returned,j.id+' actual annual callback');
  const follow=resolveCareerArc(next,c,returned.ticket,'followup');assert.ok(follow.success,follow.message);assert.equal(follow.state.credits,next.credits);assert.equal(follow.state.currentJobId,j.id);assert.equal(careerArcBook(follow.state).arcs.find(a=>a.id===fresh.id)?.receipts.at(-1)?.outcome,'success');
  const left=resignFromJob(accepted.state,c);assert.equal(left.currentJobId,null);
  const rehired=applyForJob(left,j.id,c);assert.ok(rehired.success,rehired.message);assert.equal(readApexProof(rehired.state,c,j)?.outcomes.length??0,0);assert.equal(resolveCareerArc(rehired.state,c,fresh.ticket,evidence.id).state,rehired.state);
 }
});

test('protected clone service is an actual assigned posting; unearned human title and unpaid minor release are never permitted',()=>{
 const c=buildCatalogForEra('clone_wars');const j=c.jobs.find(x=>isGarCloneJob(x)&&x.rankTier===1)!;assert.ok(j);
 for(const mode of modes){
  const s=qualified(c,j,mode,19711320);assert.equal(s.speciesId,'clone');assert.equal(s.serviceObligation?.status,'active');assert.equal(s.serviceObligation?.entryJobId,s.currentJobId);assert.equal(s.serviceObligation?.assignedYear,s.currentYear);assert.ok(s.currentJobId);const open=s.careerHistory.filter(row=>row.endYear===null);assert.equal(open.length,1);assert.equal(open[0].jobId,s.currentJobId);assert.equal(open[0].factionId,s.factionId);assert.equal(open[0].startYear,s.currentYear);
  const op=getAvailableJobOperations(s,c).find(x=>x.riskTier==='routine')!;assert.ok(op);const done=executeJobOperation(s,op.id,c,()=>0);assert.ok(done.success&&done.passed);assert.ok(readApexProof(done.state,c)?.outcomes.length);
  const next=receiptAnnual(done.state,c);assert.equal(next.currentJobId,s.currentJobId);assert.ok(actualCareerStation(next,c),'annual materializes actual assigned service station');
  const human={...s,speciesId:'human',speciesName:'Human',currentJobId:null,careerHistory:[],careerNetwork:undefined,serviceObligation:undefined};assert.equal(checkJobEligibility(human,j,c).eligible,false);
  const ward={...s,age:16};assert.equal(resignFromJob(ward,c),ward);
  const q=quoteServiceExit(s,c);assert.ok(q);const left=resignFromJob(s,c);assert.equal(left.currentJobId,null);assert.equal(cents(s.credits)-cents(left.credits),cents(q.credits));assert.equal(quoteServiceExit(left,c),null);
 }
});

test('genuine rank-one role cannot gain phantom promotion, duty or authority from malformed current appointment; actual physical away/return rule remains',()=>{
 const c=buildCatalogForEra('old_republic'),cell=actualStarter(c,'medical','standard',19711420);assert.ok(cell);
 const {s,j}=cell,duty=getAvailableJobOperations(s,c)[0];assert.ok(duty);
 const malformed={...s,careerHistory:[],careerNetwork:undefined};assert.equal(actualCareerStation(malformed,c),undefined);
 const listed=getAvailableJobOperations(malformed,c).length,attempt=executeJobOperation(malformed,duty.id,c,()=>0);
 assert.deepEqual([listed,attempt.success,attempt.state===malformed,readApexProof(attempt.state,c,j)?.outcomes.length??0],[0,false,true,0],'raw title with no actual appointment cannot offer paid work or proof');
});

test('actual physical away and paid return preserve verified posting, and rank skipping is always denied',()=>{
 const c=buildCatalogForEra('old_republic'),cell=actualStarter(c,'medical','standard',19711420);assert.ok(cell);
 const {s,j}=cell,duty=getAvailableJobOperations(s,c)[0];
 const remote=travelToPlanet(s,s.currentPlanetId==='naboo'?'coruscant':'naboo',c,()=>.99);assert.ok(remote.success,remote.message);
 let away=remote.state;if(away.worldStory?.pendingArrival){const v=getWorldArrivalView(away,c)!;away=resolveWorldArrivalChoice(away,v.choices.find(x=>x.id==='arrival_continue')!.ticket,c,noRoll).state;}
 assert.equal(getAnnualEconomyBreakdown(away,c,true).salary,0);assert.equal(getAvailableJobOperations(away,c).length,0);
 assert.ok(executeJobOperation(away,duty.id,c,noRoll).state===away);
 const back=travelToPlanet(away,s.currentPlanetId,c,()=>.99);assert.ok(back.success,back.message);let at=back.state;if(at.worldStory?.pendingArrival){const v=getWorldArrivalView(at,c)!;at=resolveWorldArrivalChoice(at,v.choices.find(x=>x.id==='arrival_continue')!.ticket,c,noRoll).state;}
 assert.equal(actualCareerStation(at,c)?.employer.id,actualCareerStation(s,c)?.employer.id);assert.ok(getAnnualEconomyBreakdown(at,c,true).salary>0);assert.ok(getAvailableJobOperations(at,c).length>0);
 const forbidden=c.jobs.find(x=>x.rankTier>=4&&x.id!==j.id)!;assert.ok(promoteCharacter(s,c,forbidden.id).state===s);
});

test('career arc actual colleague must be local, unique, available and consent-compatible; missing open career history cannot confer authority',()=>{
 const c=buildCatalogForEra('old_republic'),cell=actualStarter(c,'research','standard',19711422);assert.ok(cell);
 const {s}=cell,p=knownColleague(s,c,'peer'),actual={...s,relationships:[p]};const {n,v,def}=localArc(actual,c),collab=def.approaches.find(a=>a.mode==='collaboration')!;
 const successful=resolveCareerArc(n,c,v.ticket,collab.id);assert.ok(successful.success,successful.message);assert.equal(careerArcBook(successful.state).arcs[0].receipts.at(-1)?.personId,p.id);
 const invalid=[
  {...n,relationships:[{...p,currentPlanetId:p.currentPlanetId==='naboo'?'coruscant':'naboo'}]},
  {...n,relationships:[{...p,alive:false}]},
  {...n,relationships:[p,{...p,id:'ambiguous'}]},
  {...n,relationships:[p,{...p,name:'duplicate ID'}]},
  {...n,relationships:[rememberPersonalBoundary(n,p,'contact','I need space.')]},
 ];
 const denied=invalid.map(x=>resolveCareerArc(x,c,v.ticket,collab.id).state===x);
 assert.deepEqual(denied,[true,true,true,true,true],'remote, dead, duplicate identity, duplicate ID and boundary reject collaboration independently');
});

test('active employer record without open career history cannot establish an authored appointment case',()=>{
 const c=buildCatalogForEra('old_republic'),cell=actualStarter(c,'research','standard',19711422);assert.ok(cell);
 const {s}=cell,p=knownColleague(s,c,'peer'),actual={...s,relationships:[p]};const {n,v}=localArc(actual,c),gone={...n,careerHistory:[]};
 assert.ok(careerArcContext(gone,c)===undefined,'actual career arc context requires a documented current history row');assert.ok(resolveCareerArc(gone,c,v.ticket,'decline').state===gone);
});

test('profession mastery mentor assistance requires a real unique available local supervisor, not a remote or withdrawn named contact',()=>{
 const c=buildCatalogForEra('old_republic'),cell=actualStarter(c,'medical','standard',19711424);assert.ok(cell);const {s}=cell;
 const p=knownColleague(s,c,'supervisor','Boss'),actual={...s,relationships:[p]};assert.equal(getProfessionMastery(actual,c)?.cases[0].assistedBy,p.name);
 const invalid=[
  {...s,relationships:[{...p,currentPlanetId:p.currentPlanetId==='naboo'?'coruscant':'naboo'}]}, {...s,relationships:[{...p,alive:false}]},
  {...s,relationships:[p,{...p,id:'same-identity'}]},{...s,relationships:[p,{...p,name:'same id'}]},
  {...s,relationships:[rememberPersonalBoundary(s,p,'contact','I need space.')]},
 ];
 assert.deepEqual(invalid.map(x=>!!getProfessionMastery(x,c)?.cases[0].assistedBy),[false,false,false,false,false]);
});

test('old generic profession team action cannot create a named workplace peer, free merit, or physical interaction without actual colleague',()=>{
 const c=buildCatalogForEra('old_republic'),cell=actualStarter(c,'medical','standard',19711425);assert.ok(cell);const {s,j}=cell;
 assert.equal(s.relationships.length,0);const r=decideProfession(s,c,j.id,'team');
 assert.deepEqual([r===s,r.relationships.length,(r.promotionMerit??0)-(s.promotionMerit??0),r.actionsRemaining-s.actionsRemaining],[true,0,0,0],'no fabricated named workplace actor or free merit/AP');
 const missing={...s,careerNetwork:undefined,careerHistory:[]};assert.ok(decideProfession(missing,c,j.id,'quality')===missing);
});

test('real founder contributes personal capital explicitly and actual annual company receipts reconcile separately from household cash',()=>{
 const c=buildCatalogForEra('old_republic'),job=c.jobs.find(j=>getBusinessTierFromJobId(j.id)===1)!;assert.ok(job);
 const s=qualified(c,job,'hard',19711427);assert.ok(checkJobEligibility(s,job,c).eligible);
 const hired=applyForJob(s,job.id,c);assert.ok(hired.success,hired.message);
 const q=quoteBusinessTransfer(hired.state,c,'contribute',8000);assert.ok(q.eligible,q.reason);const paid=transferBusinessCapital(hired.state,c,'contribute',8000,q);assert.ok(paid.success,paid.message);
 assert.equal(cents(hired.state.credits)-cents(paid.state.credits),cents(8000));assert.equal(treasuryOf(paid.state.businessEmpire!).cash,8000);
 const forecast=computeBusinessEmpireSnapshot(paid.state,c).operatingReceipt;const n=receiptAnnual(paid.state,c),r=treasuryOf(n.businessEmpire!).lastAnnual!;assert.deepEqual(r,forecast);
 assert.equal(r.openingCash+r.lines.reduce((sum,l)=>sum+l.cashDelta,0),r.closingCash);assert.equal(r.openingArrears+r.lines.reduce((sum,l)=>sum+l.arrearsDelta,0),r.closingArrears);
 assert.equal(transferBusinessCapital(n,c,'contribute',8000,q).state,n);const saved=migrateCharacterState(JSON.parse(JSON.stringify(n)))!;assert.deepEqual(treasuryOf(saved.businessEmpire!),treasuryOf(n.businessEmpire!));
});

test('lawful civilian career break stops annual wages; real reentry starts a distinct appointment and cannot replay previous proof',()=>{
 const c=buildCatalogForEra('old_republic'),cell=actualStarter(c,'technical','hard',19711429);assert.ok(cell);const {s,j}=cell;
 const op=getAvailableJobOperations(s,c).find(o=>o.riskTier==='routine')!;const earned=executeJobOperation(s,op.id,c,()=>0);assert.ok(earned.success&&earned.passed);
 const v=careerWorkView(earned.state,c)!;assert.ok(v);const paused=resolveCareerWork(earned.state,c,v.ticket,'pause');assert.notEqual(paused,earned.state);assert.equal(paused.currentJobId,null);
 assert.equal(getAnnualEconomyBreakdown(paused,c,true).salary,0);const next=receiptAnnual(paused,c);assert.equal(next.currentJobId,null);assert.equal(next.lastBudget?.receipt?.lines.find(l=>l.sourceId==='salary')?.amount??0,0);
 const reentry=careerWorkView(next,c)!;assert.ok(reentry&&!reentry.choices.find(o=>o.id==='reenter')?.lock);
 const again=resolveCareerWork(next,c,reentry.ticket,'reenter');assert.equal(again.currentJobId,j.id);assert.ok(actualCareerStation(again,c));assert.equal(again.yearsInCurrentJob,0);assert.equal(readApexProof(again,c,j)?.outcomes.length??0,0);assert.ok(resolveCareerWork(again,c,v.ticket,'pause')===again);
});

test('legitimate catalog civilian terminal grade has real paid work and unchanged rank, not a manufactured higher branch',()=>{
 const c=buildCatalogForEra('legacy_era'),job=c.jobs.find(j=>j.id==='civilian_legacy_era_independent_civilian_independent_community_health_t5')!;assert.ok(job);
 const raw=qualified(c,job,'standard',19711431);
 // Controlled exact historical rehire prerequisite; actual current hire and duties use the engine.
 const prior={...raw,highestRankTier:job.rankTier,careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:raw.currentYear-5,endYear:raw.currentYear-1,yearsServed:4}]};
 assert.ok(checkJobEligibility(prior,job,c).eligible);const r=applyForJob(prior,job.id,c);assert.ok(r.success,r.message);assert.ok(actualCareerStation(r.state,c));assert.equal(checkPromotionEligibility(r.state,c).pathEnd,'ceiling');
 const routine=getAvailableJobOperations(r.state,c).find(o=>o.riskTier==='routine')!;const result=executeJobOperation(r.state,routine.id,c,()=>0);assert.ok(result.success&&result.passed);assert.ok(result.state.credits>r.state.credits);
 assert.equal(result.state.currentJobId,job.id);assert.ok(promoteCharacter(result.state,c).state===result.state);
});
