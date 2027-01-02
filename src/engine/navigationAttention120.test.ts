import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,ageUpYear,applyForJob,getAvailableJobOperations,executeJobOperation,getEventById,resolveEventChoice} from './engine';
import {computeNavigationSnapshot,currentNavigationDirective} from './navigation';
import {navigationLifePriorities} from './navigation/snapshot';
import {declareCandidacy,runCampaignAction} from './elections/campaign';
import {annualAdvancementBlock} from './lifeAvailability';
import {queueGuardianRescue} from './childMortality';
import {getTravelCost} from './simulation/travel';
import {quoteHyperspaceVoyage,boardQuotedVoyage} from './frontier/hyperspace';
import {getWorldArrivalView} from './worldStory/arrivals';
import {evaluateAgeUpPromotionCheck,deferPromotionReminder} from './simulation/promotionOffer';
import {acknowledgeCareerCeremony} from '../testing/careerProofFixture';
import {enforceAttributeHardCaps} from './statGrowth';
import {buildReplayLaunchOptions} from './replay/setup';
import {getYearlySovereignAgenda,resolveYearlySovereignAgenda} from './sovereignAgenda';
import {medbayPatchQuote,treatWoundsMedbay} from './simulation/medicalCare';
import type {CharacterState as Life} from './types';
const c=buildCatalogForEra('clone_wars');
const fresh=(age=30):Life=>({...createCharacter(c,{name:'Unity QA',speciesId:'human',eraId:'clone_wars',homeworld:'Coruscant',startingAge:age,factionId:'galactic_republic',sandboxRules:{instability:0}},makeSeededRng(12001)),credits:50000,actionsRemaining:5});
const noRoll=()=>{throw Error('blocked annual decision consumed RNG');};
function quietMandatory(s:Life,key:string,cat=c){
 const n=computeNavigationSnapshot(s,cat);
 assert.equal(n.directive.id,key);assert.equal(n.directive.status,'mandatory');assert.ok(n.attention.decision?.blocksYear);
 assert.strictEqual(ageUpYear(s,cat,noRoll),s);assert.deepEqual(n.suggestions,[]);
 assert.equal(n.badges.self.count,1);assert.equal(n.badges.self.items[0].status,'mandatory');assert.equal(n.badges.path.count,0);assert.equal(n.badges.galaxy.count,0);assert.equal(n.badges.assets.count,0);
 assert.deepEqual(n.lifePriorities().map(x=>x.key),['year']);assert.equal(n.lifePriorities(()=>false).length,0);
 return n;
}

test('actual guardian, authored pending event and historical transition override medical and optional notices',()=>{
 const adult=fresh(),hurt={...adult,stats:{...adult.stats,health:10},credits:-500};
 const event=c.events.find(e=>e.eras?.includes('clone_wars'))??c.events[0];assert.ok(event);
 quietMandatory({...hurt,pendingEventId:event.id},'pending_event');
 const tr=c.transitions.find(t=>t.from_era==='clone_wars');
 assert.ok(tr);quietMandatory({...hurt,pendingTransitionId:tr.id,pendingEventId:event.id},'pending_transition');
 const milestone=c.careerMilestones[0];assert.ok(milestone);quietMandatory({...hurt,pendingCareerMilestoneId:milestone.id,pendingEventId:event.id},'pending_milestone');
 // Existing mandatory-turning-point predicate is the actual annual gate.
 const child=fresh(8),rescue=queueGuardianRescue(child,{kind:'annual-accident',sourceId:'condition-witness',label:'Actual recorded accident',hazardAge:child.age},c);
 assert.ok(rescue.guardianRescue&&rescue.pendingTurningPoint);
 quietMandatory(rescue,'guardian_rescue');
 const guardianOnly={...rescue,pendingTurningPoint:null};const view=computeNavigationSnapshot(guardianOnly,c);
 assert.equal(view.directive.id,'guardian_rescue');assert.equal(view.attention.decision?.blocksYear,false);assert.equal(annualAdvancementBlock(guardianOnly),undefined,'no new annual blocker');
});

test('real paid voyage encounter and landfall stop the year and hide noncurrent actions; detention does not invent a year gate',()=>{
 const s=fresh(),fare=getTravelCost(s,'naboo',c);
 const transitQ=quoteHyperspaceVoyage(s,'naboo',fare,'shadow_run',c);assert.ok(transitQ.allowed&&transitQ.ticket);
 const transit=boardQuotedVoyage(s,transitQ.ticket,c,()=>.01);assert.ok(transit.success&&transit.triggeredEncounter);
 quietMandatory(transit.state,'pending_passage');
 const landingQ=quoteHyperspaceVoyage(s,'naboo',fare,'safe_core',c);assert.ok(landingQ.allowed&&landingQ.ticket);
 const landing=boardQuotedVoyage(s,landingQ.ticket,c,()=>.99);assert.ok(landing.success&&getWorldArrivalView(landing.state,c));
 quietMandatory(landing.state,'pending_arrival');
 const detained={...s,prison:{facilityName:'Detention',yearsRemaining:2,totalSentence:2,securityLevel:5,crimeReason:'Sedition',escapeAttempts:0,rulingFactionId:'galactic_republic'}};
 quietMandatory({...transit.state,prison:detained.prison},'pending_passage');
 const n=computeNavigationSnapshot(detained,c);assert.equal(n.directive.id,'detention_lockdown');assert.equal(n.attention.yearBlock,undefined);assert.equal(n.badges.self.count,1);assert.equal(n.badges.path.count+n.badges.galaxy.count+n.badges.assets.count,0);assert.equal(n.suggestions.length,0);
 assert.equal(ageUpYear(detained,c,()=>.99).currentYear,detained.currentYear+1);
});

test('actual earned promotion offer produces one deferrable badge, no fake extra year gate, and stale offer is review only',()=>{
 const cat=buildCatalogForEra('old_republic');
 const created=createCharacter(cat,{name:'Appointment QA',speciesId:'human',eraId:'old_republic',startingAge:30,startingYear:-3675,homeworld:'Coruscant',factionId:'galactic_republic',sandboxRules:{instability:0}},makeSeededRng(6));
 const job=cat.jobs.find(j=>j.id==='or_rep_cruiser_captain')!;
 const prior=enforceAttributeHardCaps({...created,credits:2e6,stats:{...created.stats,intellect:100,charisma:100,combat:100,health:100,morale:100},factionRep:{...created.factionRep,[job.faction]:100},careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:created.currentYear-3,endYear:created.currentYear-1,yearsServed:2}]});
 const hired=applyForJob(prior,job.id,cat);assert.ok(hired.success,hired.message);let s=acknowledgeCareerCeremony(hired.state,cat);
 for(let y=0;y<2;y++){
  for(const op of getAvailableJobOperations(s,cat)){const r=executeJobOperation(s,op.id,cat,()=>.01);assert.ok(r.success&&r.passed,r.message);s=r.state;}
  const annual=ageUpYear(s,cat,()=>.97);assert.equal(annual.currentYear,s.currentYear+1);s=acknowledgeCareerCeremony(annual,cat);
  if(s.pendingEventId){const event=getEventById(cat,s.pendingEventId,s)??s.pendingProceduralEvent;assert.ok(event);const choice=event.choices.find(x=>x.id.startsWith('div_fp_canon::'))??event.choices[0];const settled=resolveEventChoice(s,choice.id,cat,()=>.97);assert.ok(settled.success);s=settled.state;}
 }
 const actual=evaluateAgeUpPromotionCheck(s,cat);assert.ok(actual.qualified&&actual.offer,actual.allOptions.flatMap(x=>x.reasons).join("; "));
 const offered={...s,pendingPromotionOffer:actual.offer};const n=computeNavigationSnapshot(offered,cat);
 assert.equal(n.directive.id,'promotion_ready');assert.equal(n.directive.status,'deferrable');assert.equal(n.attention.yearBlock,undefined);assert.equal(n.badges.path.items.filter(x=>/promotion/i.test(x.text)).length,1);assert.equal(n.suggestions.length,0);
 const stale={...offered,pendingPromotionOffer:{...actual.offer,fromJobId:'foreign-role'}};
 const old=computeNavigationSnapshot(stale,cat);assert.equal(old.directive.id,'promotion_reminder');assert.equal(old.directive.status,'deferrable');assert.equal(old.badges.path.items[0].text,'Review or dismiss promotion reminder');
 const blocked={...offered,pendingEventId:'qa-current-event'};quietMandatory(blocked,'pending_event',cat);
 const deferred=deferPromotionReminder(offered);assert.equal(computeNavigationSnapshot(deferred,cat).attention.promotionReady,false);assert.equal(ageUpYear(deferred,cat,()=>.97).currentYear,deferred.currentYear+1);
});

test('actual municipal campaign produces a mandatory election result rather than new optional action notices',()=>{
 const initial=fresh();const s={...initial,credits:80000,actionsRemaining:6,stats:{...initial.stats,charisma:90,intellect:90},factionRep:{...initial.factionRep,galactic_republic:80},relationships:[]};
 const filed=declareCandidacy(s,'municipal',['hyperlane_prosperity','sector_defense'],c,()=>.5);assert.ok(filed.success,filed.message);
 const rallied=runCampaignAction(filed.state,'rally',c,()=>.8);assert.ok(rallied.success,rallied.message);
 const debated=runCampaignAction(rallied.state,'debate',c,()=>.95);assert.ok(debated.success,debated.message);
 const won=ageUpYear(debated.state,c,()=>.99);assert.ok(won.electionState?.pendingResolution);
 quietMandatory(won,'pending_election');
});

test('critical health uses exact affordability and stale directive tokens reject changed life, route, year and quote',()=>{
 const s=fresh(),hurt={...s,stats:{...s.stats,health:10},credits:250,actionsRemaining:1};
 const ok=computeNavigationSnapshot(hurt,c);assert.equal(ok.directive.actionKind,'medbay');assert.equal(ok.directive.status,'actionable');assert.equal(currentNavigationDirective(ok,ok.directive),ok.directive);assert.equal(medbayPatchQuote(hurt).lock,undefined);
 const treated=treatWoundsMedbay(hurt,c);assert.ok(treated.success);assert.equal(treated.state.credits,0);
 for(const bad of [{...hurt,credits:249},{...hurt,actionsRemaining:0},{...hurt,currentYear:hurt.currentYear+1},{...hurt,id:'different-life'},{...hurt,timeline:{id:'fork'} as Life['timeline']}]){
   const n=computeNavigationSnapshot(bad,c);assert.equal(currentNavigationDirective(n,ok.directive),undefined);
   if(medbayPatchQuote(bad).lock){assert.equal(n.directive.actionKind,'switch_tab');assert.equal(n.directive.status,'review');assert.equal(treatWoundsMedbay(bad,c).state,bad);}
 }
 const broke={...hurt,credits:-1000,actionsRemaining:0};assert.equal(annualAdvancementBlock(broke),undefined);assert.equal(computeNavigationSnapshot(broke,c).directive.actionKind,'switch_tab');
});

test('direct ruler top optional agenda uses the existing actual public quote, actual resolution clears the same badge',()=>{
 const cat=buildCatalogForEra('reign_of_empire'),opts=buildReplayLaunchOptions('sovereign_emperor',481213,'standard','Unity ruler',{situation:'fragile'})!;
 const ruler=createCharacter(cat,opts,makeSeededRng(481213));const q=getYearlySovereignAgenda(ruler,cat);assert.ok(q.actionable);
 const n=computeNavigationSnapshot(ruler,cat);assert.equal(n.directive.id,'yearly_sovereign_agenda');assert.equal(n.directive.status,'actionable');assert.equal(n.attention.yearBlock,undefined);assert.equal(n.badges.path.items.filter(i=>/Agenda|decree/i.test(i.text)).length,1);assert.ok(!n.suggestions.some(x=>x.id===n.directive.id));
 const defer=q.agenda!.choices.find(x=>x.id==='defer')!;
 const closed=resolveYearlySovereignAgenda(ruler,cat,defer.id,defer.signature);assert.ok(closed.success);const after=computeNavigationSnapshot(closed.state,cat);assert.notEqual(after.directive.id,n.directive.id);assert.equal(currentNavigationDirective(after,n.directive),undefined);
 const away={...ruler,currentPlanetId:'naboo'};const lost=computeNavigationSnapshot(away,cat);assert.ok(!lost.attention.agenda?.actionable);assert.notEqual(lost.directive.id,n.directive.id);
});

 test('explicit suspended snapshot never computes Life priorities from stale props; isolated no-provider fallback remains',()=>{
  const s=fresh(),snapshot=computeNavigationSnapshot(s,c);assert.ok(snapshot.lifePriorities().length>0);
  assert.deepEqual(navigationLifePriorities(null,s,c),[]);assert.deepEqual(navigationLifePriorities(snapshot,{...s},c),[]);assert.deepEqual(navigationLifePriorities(snapshot,s,{...c}),[]);
  assert.deepEqual(navigationLifePriorities(snapshot,s,c),snapshot.lifePriorities());assert.deepEqual(navigationLifePriorities(undefined,s,c),snapshot.lifePriorities());
 });
