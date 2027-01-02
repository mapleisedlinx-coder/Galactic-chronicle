import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {applyForJob,createCharacter,checkJobEligibility,executeJobOperation,ageUpYear,migrateCharacterState,resignFromJob} from './engine';
import {careerProjectView,resolveCareerProject,careerProjectBook} from './careerWork';
import {getAvailableJobOperations,quoteJobOperation} from './simulation/jobOperations';
import {readApexProof} from './governance/apexProof';
import {createEmptyAnnualApLedger} from './actionPoints';
import {actualCareerStation,syncCareerNetwork} from './careerNetwork';
import {settlementView,actSettlement} from './settlements';
import {liveMarkets} from './regions';
import {quote as freightQuote,dispatch} from './freight';
import {forkLife,present} from './butterfly';
import {createHeirFromDynastyVault} from './expansion/dynastyVault';
import {careerArcContext} from './careerArcs/context';
import {careerArcViews,resolveCareerArc,careerArcDefinitions} from './careerArcs';
import type {CharacterState as Life} from './types';
const c=buildCatalogForEra('clone_wars'),noRoll=()=>{throw new Error('Denied action consumed randomness')};
const roles={
 clinical:'civilian_clone_wars_galactic_republic_republic_public_clinics_t1',
 research:'civilian_clone_wars_jedi_order_jedi_temple_archives_t1',
 technical:'civilian_clone_wars_galactic_republic_republic_utilities_t1',
 commerce:'civilian_clone_wars_galactic_republic_republic_civil_transit_t1',
 community:'civilian_clone_wars_jedi_order_jedi_temple_guest_services_t1',
} as const;
function adult():Life{
 const s=createCharacter(c,{name:'Project witness',eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:28,sandboxRules:{instability:0}},()=>.5);
 return {...s,credits:50000,actionsRemaining:8,stats:{health:100,morale:90,intellect:100,charisma:100,combat:100},factionRep:Object.fromEntries(c.factions.map(f=>[f.id,100])),relationships:[],annualApLedger:createEmptyAnnualApLedger()};
}
function hire(kind:keyof typeof roles){
 const s=adult(),job=c.jobs.find(j=>j.id===roles[kind])!;assert.ok(job);assert.ok(checkJobEligibility(s,job,c).eligible);
 const h=applyForJob(s,job.id,c);assert.ok(h.success,h.message);assert.ok(actualCareerStation(h.state,c));assert.equal(h.state.factionId,s.factionId);
 assert.equal(careerProjectView(h.state,c)?.kind,kind);return h.state;
}
function protectedRole(){
 const raw=createCharacter(c,{name:'Assigned witness',eraId:'clone_wars',speciesId:'clone',factionId:'galactic_republic',homeworld:'Kamino',startingAge:25,sandboxRules:{instability:0}},()=>.5);
 // The authoritative service activation creates the actual open history row.
 // Independent branch can reconcile the existing service station; integrated
 // creation must already bind it (separate assigned-service regression).
 const s=actualCareerStation(raw,c)?raw:syncCareerNetwork(raw,c);
 assert.equal(s.serviceObligation?.status,'active');assert.equal(s.currentJobId,'cw_rep_clone_trooper');assert.ok(actualCareerStation(s,c));
 return {...s,actionsRemaining:8,annualApLedger:createEmptyAnnualApLedger(),stats:{health:100,morale:90,intellect:100,charisma:100,combat:100}};
}
function act(s:Life,id:'start'|'record'|'review'|'close'){
 const v=careerProjectView(s,c)!;assert.ok(v);const q=v.choices.find(x=>x.id===id)!;assert.ok(q&&!q.lock,id+' '+JSON.stringify(v));
 const next=resolveCareerProject(s,c,v.ticket,id);assert.notEqual(next,s);
 assert.equal(next.currentJobId,s.currentJobId);assert.equal(next.highestRankTier,s.highestRankTier);assert.equal(next.promotionMerit,s.promotionMerit);assert.equal(next.credits,s.credits);
 assert.deepEqual(next.apexPromotionProof,s.apexPromotionProof);assert.deepEqual(next.professionMastery,s.professionMastery);assert.deepEqual(next.careerHistory,s.careerHistory);
 assert.equal(next.actionsRemaining,s.actionsRemaining-Number(id==='review'));
 assert.equal(resolveCareerProject(next,c,v.ticket,id),next);
 return next;
}
function duty(s:Life,risk:'routine'|'tactical'){
 const op=getAvailableJobOperations(s,c).find(o=>o.riskTier===risk);assert.ok(op);
 const q=quoteJobOperation(s,c,op.id);assert.ok(q.operation&&!q.lock);
 const r=executeJobOperation(s,op.id,c,()=>0);assert.ok(r.success&&r.passed,r.message);
 assert.ok(readApexProof(r.state,c)?.outcomes.some(x=>x.id===op.id&&x.year===s.currentYear));return r.state;
}
function year(s:Life):Life {
 const after=ageUpYear(s,c,()=>.97);assert.equal(after.currentYear,s.currentYear+1);assert.equal(after.currentJobId,s.currentJobId);
 // Unrelated seeded event choices are excluded in this controlled project fixture.
 return {...after,actionsRemaining:8,pendingEventId:null,pendingProceduralEvent:null,pendingTurningPoint:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null};
}
function reload(s:Life){const n=migrateCharacterState(JSON.parse(JSON.stringify(s)));assert.ok(n);return n;}
test('11.3 actual local clinical, research and technical appointments capture two distinct paid duties across years only',()=>{
 for(const kind of ['clinical','research','technical'] as const){
  const s=hire(kind),begin=act(s,'start'),v=careerProjectView(begin,c)!;assert.ok(v.choices.find(x=>x.id==='record')?.lock);
  const first=act(duty(begin,'routine'),'record'),next=reload(first);assert.equal(careerProjectBook(next).projects[0].first?.year,first.currentYear);
  assert.equal(careerProjectView(next,c)?.stage,'review');assert.ok(careerProjectView(next,c)?.choices.find(x=>x.id==='review')?.lock);
  const later=year(next);assert.ok(careerProjectView(later,c)?.choices.find(x=>x.id==='review')?.lock);
  const repeated=duty(later,'routine');assert.ok(careerProjectView(repeated,c)?.choices.find(x=>x.id==='review')?.lock);
  const completed=act(duty(repeated,'tactical'),'review'),record=careerProjectBook(completed).projects[0];
  assert.equal(careerProjectView(completed,c)?.stage,'completed');assert.ok(record.review&&record.first);assert.notEqual(record.first.sourceId,record.review.source.sourceId);
  assert.equal(record.review.year,record.first.year+1);assert.equal(record.review.ap,1);assert.equal(careerProjectView(completed,c)?.choices.length,0);
 }
});
test('11.3 actual paid cargo delivery records cost, gross and signed margin before optional commercial review',()=>{
 const base=hire('commerce'),start=act(base,'start'),first=act(duty(start,'routine'),'record');
 const to=liveMarkets(first,c).regions.map(r=>r.port).find(p=>{const q=freightQuote(first,c,p,'aurodium_bullion');return q&&!q.blocked&&q.paidNow<=first.credits;});
 assert.ok(to);const terms=freightQuote(first,c,to,'aurodium_bullion')!,sent=dispatch(first,c,to,'aurodium_bullion','fixed');assert.notEqual(sent,first);
 assert.equal(first.credits-sent.credits,terms.paidNow);assert.ok(careerProjectView(sent,c)?.choices.find(x=>x.id==='review')?.lock);
 const after=year(sent),report=after.winds?.reports.find(x=>x.action==='delivered');assert.ok(report?.delivery);
 assert.equal(report.delivery.gross,report.amount);assert.equal(report.delivery.margin,report.delivery.gross-report.delivery.cost);assert.equal(report.delivery.paidNow+report.delivery.heldBasis,report.delivery.cost);
 assert.equal(after.lastBudget?.receipt?.lines.find(l=>l.sourceId==='freight')?.amount,report.delivery.gross);
 const old={...after,winds:{...after.winds!,reports:after.winds!.reports.map(r=>({...r,delivery:undefined}))}};assert.ok(careerProjectView(old,c)?.choices.find(x=>x.id==='review')?.lock);
 const done=act(after,'review'),proof=careerProjectBook(done).projects[0].review!.source;
 assert.equal(proof.kind,'freight');assert.equal(proof.margin,report.delivery.margin);assert.equal(proof.gross,report.delivery.gross);assert.equal(proof.cost,report.delivery.cost);
});
test('11.3 actual community contribution and distinct later role duty review never creates public funds or an office',()=>{
 let s=act(hire('community'),'start');assert.ok(careerProjectView(s,c)?.choices.find(x=>x.id==='record')?.lock);
 if(!settlementView(s,c)?.record.project){const q=settlementView(s,c)?.choices.find(x=>x.ticket.action==='start')!;assert.ok(q&&!q.lock);s=actSettlement(s,c,q.ticket);}
 const offer=settlementView(s,c)?.choices.find(x=>x.ticket.action==='volunteer')!;assert.ok(offer&&!offer.lock);
 const served=actSettlement(s,c,offer.ticket);assert.ok(served.settlements?.projectReceipts?.some(r=>r.progressAfter>r.progressBefore));
 const recorded=act(served,'record');assert.equal(careerProjectBook(recorded).projects[0].first?.kind,'community');
 const next=duty(year(recorded),'routine'),done=act(next,'review');
 assert.deepEqual(done.settlements,next.settlements);assert.deepEqual(done.electionState,next.electionState);assert.equal(done.factionId,next.factionId);
});
test('11.3 protected actual assigned service has own accountability account, no new rank/command/discharge',()=>{
 const s=protectedRole();assert.equal(careerProjectView(s,c)?.kind,'service');
 const first=act(duty(act(s,'start'),'routine'),'record'),after=duty(year(first),'tactical'),done=act(after,'review');
 assert.deepEqual(done.serviceObligation,after.serviceObligation);assert.equal(done.currentJobId,s.currentJobId);assert.deepEqual(done.militaryCombat,after.militaryCombat);
});
test('11.3 stale year/appointment/route, unknown station, pending and foreign project cannot create work or case',()=>{
 const s=hire('research'),v=careerProjectView(s,c)!;
 for(const bad of [{...s,careerHistory:[]},{...s,careerNetwork:undefined},{...s,currentPlanetId:'naboo'},{...s,pendingEventId:'busy'},{...s,id:'foreign'}]){
  const q=careerProjectView(bad,c);assert.ok(!q||q.choices.every(x=>x.lock));assert.equal(resolveCareerProject(bad,c,v.ticket,'start'),bad);
  assert.equal(getAvailableJobOperations(bad,c).length,0);
  assert.equal(executeJobOperation(bad,getAvailableJobOperations(s,c)[0].id,c,noRoll).state,bad);
 }
 const started=act(s,'start'),earned=act(duty(started,'routine'),'record');
 const forged=structuredClone(earned);forged.careerProject!.projects[0].first!.sourceId='invented-proof';assert.equal(careerProjectBook(reload(forged)).projects.length,0);
 const unsupported={...earned,apexPromotionProof:undefined};assert.equal(careerProjectBook(reload(unsupported)).projects.length,0);
 const fork=forkLife(earned,'slot_1',present(earned),'Case fork',{history:'adaptive'},'case-fork')!;assert.ok(fork);assert.equal(careerProjectBook(fork).projects[0].first?.sourceId,careerProjectBook(earned).projects[0].first?.sourceId);
 assert.equal(resolveCareerProject(fork,c,careerProjectView(earned,c)!.ticket,'review'),fork);
 const former=resignFromJob(earned,c);assert.equal(former.currentJobId,null);assert.equal(careerProjectView(former,c)?.stage,'closed');
 const heir=createHeirFromDynastyVault({...earned,alive:false},c,'Case heir');assert.equal(careerProjectBook(heir).projects.length,0);
});
test('11.3 authored collaboration only verified local stable unique contact with actual appointment',()=>{
 const s0=hire('research'),station=actualCareerStation(s0,c)!;
 const rel={id:'actual-peer',name:'Qualified peer',role:'Coworker',species:'Human',age:30,affinity:75,alive:true,workplaceEmployer:station.employer.id,currentPlanetId:s0.currentPlanetId};
 const s={...s0,relationships:[rel]},v=careerArcViews(s,c).find(x=>x.stage==='decision')!;
 assert.ok(v);const choice=careerArcDefinitions.find(d=>d.id===v.id)!.approaches.find(a=>a.mode==='collaboration')!;
 assert.equal(resolveCareerArc(s,c,v.ticket,choice.id).success,true);
 for(const bad of [{...s,relationships:[{...rel,currentPlanetId:'naboo'}]},{...s,relationships:[rel,rel]},{...s,careerHistory:[]}]){
  assert.equal(resolveCareerArc(bad,c,v.ticket,choice.id).state,bad);
 }
 assert.equal(careerArcContext({...s,careerHistory:[]},c),undefined);
});
