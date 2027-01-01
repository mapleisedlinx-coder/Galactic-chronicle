import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASE_CATALOG} from './catalog';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {ageUpYear,createCharacter,applyForJob,checkJobEligibility,quoteAllegianceChange,resolveAllegianceReview,defectToFaction,migrateCharacterState,retireFromCareer,getAnnualEconomyBreakdown,resolveEraTransition,dismissPendingElectionResolution} from './engine';
import {readAllegianceReview} from './allegianceReview';
import {quoteServiceExit} from './serviceObligations';
import {identityFor,bondFor} from './people/personality';
import {documentedContactAffiliation} from './contactLives';
import {conversationOptions,talkToPerson,personalConversationText} from './people/stories';
import {setAutonomyPolicy,activeInterwoven} from './people/interwoven';
import {autonomyPolicy} from './people/interwovenModel';
import {applyDefectionRelationshipRipples,evaluateReactiveConsequenceEvent} from './reactiveConsequences';
import {forkLife,present} from './butterfly';
import {continueAsChild} from './dynasty/succession';
import {getTierAuthorityProfile} from './governance/authority';
import {declareCandidacy,runCampaignAction} from './elections';
import {heldOfficeJurisdictionLock} from './elections/jurisdiction';
import type {CharacterState as Life,GameCatalog,RelationshipRecord as Person} from './types';

const modes=['casual','standard','hard','survival'] as const;
const cents=(n:number)=>Math.round(n*100);
const roundTrip=(s:Life)=>{const n=migrateCharacterState(JSON.parse(JSON.stringify(s)),false);assert.ok(n);return n;};
const quiet=(s:Life)=>!s.pendingEventId&&!s.pendingProceduralEvent&&!s.pendingTransitionId&&!s.pendingCareerMilestoneId&&!s.pendingTurningPoint&&!s.pendingPromotionOffer&&!s.guardianRescue&&!s.electionState?.pendingResolution;
function base(eraId:string,c:GameCatalog,mode:typeof modes[number],factionId='independent_civilian',age=30,seed=19711101,speciesId='human'){
 const e=c.eras.find(x=>x.id===eraId)!;
 const raw=createCharacter(c,{name:'Identity QA '+eraId,eraId,startingYear:e.startYear,startingAge:age,speciesId,factionId,homeworld:'Coruscant',forceSensitive:false,sandboxRules:{difficulty:mode,instability:0,childMortality:'off'}},makeSeededRng(seed));
 // Controlled ordinary wallet and earned standing snapshot, not claimed as organic earnings.
 return {...raw,credits:40000,peakCredits:Math.max(40000,raw.peakCredits),stats:{...raw.stats,health:95,morale:90,combat:85,intellect:85,charisma:85},factionRep:Object.fromEntries(c.factions.map(f=>[f.id,80]))};
}
function actor(s:Life,id:string,faction:string,overrides:Partial<Person>={}):Person{
 const p:Person={id,name:'Contact '+id,role:'Friend',age:32,alive:true,species:'Human',speciesId:'human',affinity:80,currentPlanetId:s.currentPlanetId,currentHomeworld:s.homeworld,occupation:'Freight aide',...overrides};
 const personality=identityFor(p);
 // Controlled historical voluntary affiliation proof at a known world.
 // A later remote or unavailable location may differ from the joining site.
 const evidence=faction==='independent_civilian'?undefined:{kind:'voluntary' as const,identityKey:personality.key,factionId:faction,year:s.currentYear,planetId:s.currentPlanetId};
 return {...p,personality,autonomousLife:{contactId:id,track:'trade',careerStep:1,yearsInRole:3,income:2000,lastIncome:2000,savings:500,factionId:faction,controller:faction,loyalty:80,lastYear:s.currentYear,children:0,history:[],affiliationEvidence:evidence}};
}
function annual(s:Life,c:GameCatalog){
 assert.ok(quiet(s),'actual yearly start must be unobstructed');
 const forecast=getAnnualEconomyBreakdown(s,c,true).receipt,n=ageUpYear(s,c,()=>.99),r=n.lastBudget?.receipt;
 assert.equal(n.age,s.age+1);assert.equal(n.currentYear,s.currentYear+1);assert.equal(n.id,s.id);assert.ok(r);
 assert.equal(r.ownerId,s.id);assert.equal(r.year,n.currentYear);assert.equal(cents(r.openingCredits),cents(s.credits));
 assert.equal(cents(r.openingCredits)+r.lines.reduce((sum,l)=>sum+cents(l.amount),0),cents(r.closingCredits));
 assert.equal(cents(forecast.lines.find(l=>l.sourceId==='salary')?.amount??0),cents(r.lines.find(l=>l.sourceId==='salary')?.amount??0));
 return n;
}
test('15 eras × four difficulties: actual matched remain/change, next quiet year, saved review and voluntary membership never mint standing, wages, or an appointment',t=>{
 let cells=0,annuals=0,unblocked=0,realReturns=0,children=0;
 for(const [i,e] of BASE_CATALOG.eras.entries()){
  const c=buildCatalogForEra(e.id),neutral=c.factions.find(x=>x.id==='independent_civilian')!;
  const target=c.factions.find(f=>f.id!==neutral.id&&f.eras.includes(e.id)&&neutral.can_defect_to.includes(f.id)&&f.can_defect_to.includes(neutral.id));assert.ok(target,e.id+' reciprocal ordinary affiliation');
  for(const [j,mode] of modes.entries()){
   const label=e.id+'/'+mode,start=setAutonomyPolicy(base(e.id,c,mode,neutral.id,30,19711101+i*4+j),'minimal');
   assert.equal(start.factionId,neutral.id,label);assert.equal(start.currentJobId,null,label);assert.equal(start.serviceObligation,undefined,label);
   const q=quoteAllegianceChange(start,target.id,c);assert.ok(q.eligible,label+' '+q.reasons.join(', '));assert.equal(q.serviceExit,null);
   const r=resolveAllegianceReview(start,c,q.ticket,'remain'),joined=resolveAllegianceReview(start,c,q.ticket,'change',()=>.99);assert.ok(r.success&&joined.success,label);
   for(const n of [r.state,joined.state]){
    assert.equal(n.currentJobId,null,label);assert.equal(n.credits,start.credits,label);assert.equal(n.actionsRemaining,start.actionsRemaining,label);assert.deepEqual(n.factionRep,start.factionRep,label);assert.equal(n.currentPlanetId,start.currentPlanetId);assert.equal(n.birthPlanetId,start.birthPlanetId);assert.equal(n.originId,start.originId);assert.equal(n.forceLevel,start.forceLevel);assert.equal(n.forceSensitive,start.forceSensitive);
    assert.equal(getTierAuthorityProfile(n,c).effectiveAuthorityTier,0,label);
    assert.equal(resolveAllegianceReview(n,c,q.ticket,'change').state,n,label);
    const saved=roundTrip(n);assert.equal(readAllegianceReview(saved.allegianceReview,saved)?.year,saved.currentYear,label);assert.equal(autonomyPolicy(saved),'minimal');assert.equal(quoteAllegianceChange(saved,target.id,c).reviewEligible,false);
    const next=annual(saved,c);annuals++;assert.equal(next.factionId,n.factionId,label);assert.equal(autonomyPolicy(next),'minimal');assert.equal(activeInterwoven(next,c),undefined,label);assert.equal(next.currentJobId,null,label);
    if(quiet(next))unblocked++;
    if(n===joined.state&&quiet(next)&&next.alive){
      const leave=quoteAllegianceChange(next,neutral.id,c);assert.ok(leave.eligible,label+' lawful neutral return '+leave.reasons.join(' '));const back=resolveAllegianceReview(next,c,leave.ticket,'change',()=>.99);assert.ok(back.success);assert.equal(back.state.factionId,neutral.id);assert.equal(back.state.factionRep[neutral.id],next.factionRep[neutral.id]);assert.equal(back.state.currentJobId,null);assert.equal(back.state.credits,next.credits);realReturns++;
    }
   }
   assert.equal(r.state.factionId,neutral.id);assert.equal(joined.state.factionId,target.id);
   const young=base(e.id,c,mode,neutral.id,10,19711101+i*4+j),cq=quoteAllegianceChange(young,target.id,c);
   assert.equal(cq.eligible,false,label);assert.equal(cq.reviewEligible,false,label);assert.equal(resolveAllegianceReview(young,c,cq.ticket,'change').state,young,label);children++;cells++;
  }
 }
 assert.equal(cells,60);assert.equal(children,60);assert.equal(annuals,120);assert.ok(unblocked>0&&realReturns>0);
 t.diagnostic(JSON.stringify({cells,childBlocks:children,actualAnnualReceipts:annuals,unblockedFollowingYears:unblocked,actualNeutralReturns:realReturns}));
});

test('assigned clone departure versus matched adult voluntary member and underage assigned ward distinguishes real release terms',()=>{
 const c=buildCatalogForEra('clone_wars');
 for(const mode of modes){
  const v=base('clone_wars',c,mode,'galactic_republic',25),a=base('clone_wars',c,mode,'galactic_republic',25,19711101,'clone');
  assert.equal(v.serviceObligation,undefined);assert.equal(a.serviceObligation?.status,'active');assert.ok(a.currentJobId);
  const vq=quoteAllegianceChange(v,'independent_civilian',c),aq=quoteAllegianceChange(a,'independent_civilian',c);assert.ok(vq.eligible&&aq.eligible);assert.equal(vq.serviceExit,null);assert.deepEqual(aq.serviceExit,quoteServiceExit(a,c));assert.ok(aq.serviceExit);
  const voluntary=resolveAllegianceReview(v,c,vq.ticket,'change',()=>.99),assigned=resolveAllegianceReview(a,c,aq.ticket,'change',()=>.99);
  assert.ok(voluntary.success&&assigned.success);assert.equal(voluntary.state.credits,v.credits);assert.equal(voluntary.state.stats.health,v.stats.health);assert.equal(assigned.state.credits,a.credits-aq.serviceExit.credits);assert.equal(assigned.state.serviceObligation?.status,'released');assert.equal(assigned.state.currentJobId,null);assert.equal(assigned.state.allegianceReview?.releaseCredits,aq.serviceExit.credits);
  assert.equal(quoteServiceExit(assigned.state,c),null);assert.equal(defectToFaction(assigned.state,'galactic_republic',c).state,assigned.state);
  const youth=base('clone_wars',c,mode,'galactic_republic',16,19711101,'clone');
  assert.equal(youth.serviceObligation?.status,'active');assert.equal(quoteAllegianceChange(youth,'independent_civilian',c).eligible,false);
 }
});

test('genuine correspondence permits a free boundary without forced contact, commitment, cash, or transfer; stale/dead/duplicate actor fails closed',()=>{
 const c=buildCatalogForEra('clone_wars'),start=base('clone_wars',c,'hard'),local=actor(start,'local','galactic_republic'),remote=actor(start,'remote','galactic_republic',{currentPlanetId:'naboo',currentHomeworld:'Naboo'});
 const s={...start,relationships:[local,remote]},o=conversationOptions(s,remote,c).find(x=>x.id==='boundary')!;assert.equal(o.lock,undefined);assert.match(personalConversationText(s,remote,c),/message|correspondence/i);
 const blocked=[{...remote,alive:false},{...remote,detained:true},{...remote,currentPlanetId:'unknown-world'},{...remote,sharedLife:{owner:s.id,estranged:true,moments:[],mail:{}}}];
 for(const r of blocked){const n={...s,relationships:[local,r]};assert.ok(conversationOptions(n,r,c).every(x=>x.lock));assert.equal(talkToPerson(n,r.id,n.currentYear,'boundary',o.anchorId,undefined,o.ticket,c),n);}
 const ambiguous={...s,relationships:[local,remote,{...remote,id:'other-remote'}]};assert.equal(talkToPerson(ambiguous,remote.id,s.currentYear,'boundary',o.anchorId,undefined,o.ticket,c),ambiguous);
 const n=talkToPerson(s,remote.id,s.currentYear,'boundary',o.anchorId,undefined,o.ticket,c);assert.notEqual(n,s);assert.equal(n.credits,s.credits);assert.equal(n.actionsRemaining,s.actionsRemaining);assert.equal(n.relationships[0],local);assert.equal(n.relationships[1].currentPlanetId,remote.currentPlanetId);assert.equal(n.relationships[1].affinity,remote.affinity);assert.equal(n.relationships[1].autonomousLife,remote.autonomousLife);
 assert.equal(bondFor(n,n.relationships[1]).lastConversationYear,s.currentYear);
 const saved=roundTrip(n);assert.equal(talkToPerson(saved,remote.id,s.currentYear,'boundary',o.anchorId,undefined,o.ticket,c),saved);
 const branched=forkLife(n,'slot_1',present(n),'Boundary branch',{history:'adaptive'},'identity-boundary');assert.ok(branched);assert.equal(talkToPerson(branched,remote.id,s.currentYear,'boundary',o.anchorId,undefined,o.ticket,c),branched);
});

test('real retirement retained after personal affiliation change; heir gets no appointment, office, review or retirement and fork cannot replay review',()=>{
 const c=buildCatalogForEra('clone_wars'),raw=base('clone_wars',c,'standard','galactic_republic',30);
 // Accepted older-life checkpoint; creation caps selectable starting age at 30.
 const s=roundTrip({...raw,age:60});assert.equal(s.age,60);
 const job=c.jobs.find(j=>j.rankTier===1&&!!j.civilianInstitution&&j.faction==='galactic_republic'&&checkJobEligibility(s,j,c).eligible);assert.ok(job);
 const hired=applyForJob(s,job.id,c);assert.ok(hired.success,hired.message);const retired=retireFromCareer(hired.state,c);assert.ok(retired.success,retired.message);assert.ok(retired.state.retirement);
 const parent={...retired.state,relationships:[actor(retired.state,'heir','galactic_republic',{role:'Child',isChild:true,age:28})]};
 const q=quoteAllegianceChange(parent,'independent_civilian',c),moved=resolveAllegianceReview(parent,c,q.ticket,'change',()=>.99);assert.ok(moved.success,moved.message);
 const n=roundTrip(moved.state);assert.deepEqual(n.retirement,parent.retirement);assert.equal(n.currentJobId,null);assert.equal(getTierAuthorityProfile(n,c).effectiveAuthorityTier,0);
 const branch=forkLife(n,'slot_1',present(n),'Retirement branch',{history:'adaptive'},'identity-retirement');assert.ok(branch);assert.equal(branch.allegianceReview?.route,'identity-retirement');assert.equal(resolveAllegianceReview(branch,c,q.ticket,'change').state,branch);
 const successor=continueAsChild(n,'heir',c,()=>.99);assert.ok(successor.success,successor.message);const heir=roundTrip(successor.state);assert.notEqual(heir.id,n.id);assert.equal(heir.currentJobId,null);assert.equal(heir.electionState?.heldOffice??null,null);assert.equal(heir.retirement,null);assert.equal(heir.allegianceReview,undefined);assert.equal(getTierAuthorityProfile(heir,c).effectiveAuthorityTier,0);
});

test('defection must not apply duplicate-identity political penalties',()=>{
 const c=buildCatalogForEra('clone_wars'),start=base('clone_wars',c,'standard','galactic_republic');
 const old=c.factions.find(f=>f.id==='galactic_republic')!,neutral=c.factions.find(f=>f.id==='independent_civilian')!;
 const a=actor(start,'identity-a',old.id),originalB=actor(start,'identity-b',old.id);
 const b={...originalB,personality:a.personality,autonomousLife:{...originalB.autonomousLife!,affiliationEvidence:{...originalB.autonomousLife!.affiliationEvidence!,identityKey:identityFor(a).key}}};
 assert.equal(documentedContactAffiliation({...start,relationships:[a]},c,a),old.id);
 assert.equal(documentedContactAffiliation({...start,relationships:[b]},c,b),old.id);
 const dup={...start,relationships:[a,b]};
 const ripple=applyDefectionRelationshipRipples(dup,old,neutral,c);
 assert.equal(ripple.memorySubjects.length,0,'ambiguous identity should not receive a factual political consequence');
 assert.deepEqual(ripple.relationships,dup.relationships);
});

for(const kind of ['remote','dead','minor','neutral','detained','unknown'] as const)test('post-defection confrontation does not invent an unavailable or irrelevant '+kind+' actor',()=>{
 const c=buildCatalogForEra('clone_wars'),start=base('clone_wars',c,'standard','galactic_republic');
 const old=c.factions.find(f=>f.id==='galactic_republic')!,neutral=c.factions.find(f=>f.id==='independent_civilian')!;
 const actors=[actor(start,'remote',old.id,{role:'Spouse',currentPlanetId:'naboo'}),actor(start,'dead',old.id,{role:'Spouse',alive:false}),actor(start,'minor',old.id,{role:'Child',age:12,isChild:true}),actor(start,'neutral',neutral.id,{role:'Spouse'}),actor(start,'detained',old.id,{role:'Spouse',detained:true}),actor(start,'unknown',old.id,{role:'Spouse',currentPlanetId:'no-such-world'})];
 const p=actors.find(r=>r.id===kind)!;
  const before={...start,relationships:[p]};
  assert.equal(documentedContactAffiliation(before,c,p),['remote','unknown'].includes(kind)?old.id:undefined,'known historic source separated from actual current availability');
  const r=resolveAllegianceReview(before,c,quoteAllegianceChange(before,neutral.id,c).ticket,'change',()=>.99);assert.ok(r.success);
  const event=evaluateReactiveConsequenceEvent(r.state,c,()=>.99);
  assert.ok(!event?.id.startsWith('reactive_defection_'),p.id+' unavailable/irrelevant actor must not generate forced local confrontation: '+(event?.prompt??''));
});

test('a unique local documented political peer has a real consequence and matching actor-bound confrontation; legacy raw controller alone does not',()=>{
 const c=buildCatalogForEra('clone_wars'),start=base('clone_wars',c,'standard','galactic_republic');
 const old=c.factions.find(f=>f.id==='galactic_republic')!,neutral=c.factions.find(f=>f.id==='independent_civilian')!;
 const p=actor(start,'documented-local',old.id,{role:'Spouse'});
 const raw=actor(start,'controller-only',old.id,{role:'Spouse'}),legacy={...raw,autonomousLife:{...raw.autonomousLife!,affiliationEvidence:undefined}};
 const before={...start,relationships:[p,legacy]};
 assert.equal(documentedContactAffiliation(before,c,p),old.id);assert.equal(documentedContactAffiliation(before,c,legacy),undefined);
 const ripple=applyDefectionRelationshipRipples(before,old,neutral,c);assert.deepEqual(ripple.memorySubjects.map(r=>r.id),[p.id]);
 const q=quoteAllegianceChange(before,neutral.id,c),r=resolveAllegianceReview(before,c,q.ticket,'change',()=>.99);assert.ok(r.success,r.message);
 assert.equal(r.state.relationships[0].affinity,p.affinity-4);assert.equal(r.state.relationships[1],legacy);
 const event=evaluateReactiveConsequenceEvent(r.state,c,()=>.99);assert.ok(event);assert.ok(event.id.startsWith('reactive_defection_'));assert.ok(event.prompt.includes(p.name));assert.ok(!event.prompt.includes(legacy.name));
});

test('elected local office has an actual annual mandate, personal exit closes it, and a successor never inherits office',()=>{
 const c=buildCatalogForEra('clone_wars'),start=base('clone_wars',c,'standard','galactic_republic');
 const file=declareCandidacy(start,'municipal',['hyperlane_prosperity','sector_defense'],c,()=>.5);assert.ok(file.success,file.message);
 const speech=runCampaignAction(file.state,'rally',c,()=>.8);assert.ok(speech.success,speech.message);const debate=runCampaignAction(speech.state,'debate',c,()=>.95);assert.ok(debate.success,debate.message);
 const elected=annual(debate.state,c);assert.ok(elected.electionState?.heldOffice);const office=elected.electionState.heldOffice;assert.equal(office.owner,start.id);
 const current=dismissPendingElectionResolution(elected);assert.ok(!current.electionState?.pendingResolution);
 const before={...current,relationships:[actor(current,'heir-of-office','galactic_republic',{role:'Child',isChild:true,age:19})]};
 const branch=forkLife(before,'slot_1',present(before),'Office branch',{history:'adaptive'},'identity-office');assert.ok(branch);assert.equal(branch.electionState?.heldOffice?.route,'identity-office');assert.equal(heldOfficeJurisdictionLock(branch,c,branch.electionState!.heldOffice!),'');assert.equal(before.electionState!.heldOffice!.route,start.id);
 const heir=continueAsChild(before,'heir-of-office',c,()=>.99);assert.ok(heir.success,heir.message);assert.equal(heir.state.currentJobId,null);assert.equal(heir.state.electionState?.heldOffice??null,null);assert.equal(getTierAuthorityProfile(heir.state,c).effectiveAuthorityTier,0);
 const q=quoteAllegianceChange(before,'independent_civilian',c);assert.ok(q.eligible&&q.officeExit&&q.closesJob);const exit=resolveAllegianceReview(before,c,q.ticket,'change',()=>.99);assert.ok(exit.success,exit.message);assert.equal(exit.state.currentJobId,null);assert.equal(exit.state.electionState?.heldOffice??null,null);assert.equal(exit.state.allegianceReview?.closedOffice,true);assert.equal(exit.state.allegianceReview?.closedJob,true);assert.equal(getTierAuthorityProfile(exit.state,c).effectiveAuthorityTier,0);
 const loaded=roundTrip(exit.state);assert.equal(loaded.electionState?.heldOffice??null,null);assert.equal(loaded.allegianceReview?.closedOffice,true);
});

test('historical Order 66 has an actual annual transition: civilian choice preserves a world and no political office or compulsory service appears',()=>{
 const c=buildCatalogForEra('clone_wars'),dest=buildCatalogForEra('reign_of_empire');
 for(const mode of modes){
  // Controlled historical checkpoint prior to the authored transition; annual advances the actual year.
  const start=base('clone_wars',c,mode,'galactic_republic'),s={...start,currentYear:-20};
  const n=annual(s,c);assert.equal(n.currentYear,-19);assert.equal(n.pendingTransitionId,'trans_19_bby_order_66');
  assert.equal(quoteAllegianceChange(n,'independent_civilian',c).eligible,false);
  const settled=resolveEraTransition(n,'o66_rep_civilian',dest,()=>.99);assert.ok(settled.success,settled.message);
  assert.equal(settled.state.currentYear,n.currentYear);assert.equal(settled.state.age,n.age);assert.equal(settled.state.eraId,'reign_of_empire');assert.equal(settled.state.factionId,'independent_civilian');assert.equal(settled.state.currentJobId,null);assert.equal(settled.state.currentPlanetId,n.currentPlanetId);assert.equal(settled.state.serviceObligation,undefined);assert.equal(getTierAuthorityProfile(settled.state,dest).effectiveAuthorityTier,0);
  assert.match(settled.message,/No employment wages/);assert.equal(resolveEraTransition(settled.state,'o66_rep_civilian',dest,()=>{throw Error('stale transition used RNG')}).state,settled.state);
  const loaded=roundTrip(settled.state);assert.equal(loaded.factionId,'independent_civilian');assert.equal(loaded.eraId,'reign_of_empire');
 }
});

test('one genuine quiet year permits reconciliation with documented former active faction across difficulties, not a free standing farm',()=>{
 const c=buildCatalogForEra('old_republic');
 for(const mode of modes){
  const s=setAutonomyPolicy({...base('old_republic',c,mode,'galactic_republic'),relationships:[]},'minimal'),leave=quoteAllegianceChange(s,'independent_civilian',c);
  assert.ok(leave.eligible);const r=resolveAllegianceReview(s,c,leave.ticket,'change',()=>.99);assert.ok(r.success);
  assert.equal(r.state.factionRep.galactic_republic,s.factionRep.galactic_republic-leave.oldFactionPenalty);
  const wait=annual(r.state,c);assert.ok(quiet(wait),JSON.stringify([mode,wait.pendingEventId,wait.pendingTransitionId,wait.pendingCareerMilestoneId,wait.pendingTurningPoint?.kind,wait.pendingPromotionOffer?.fromJobId]));const q=quoteAllegianceChange(wait,'galactic_republic',c);assert.ok(q.eligible&&q.canReconcile);
  const a=resolveAllegianceReview(wait,c,q.ticket,'reconcile',()=>.99);assert.ok(a.success,a.message);
  assert.equal(a.state.factionId,'galactic_republic');assert.equal(a.state.allegianceReview?.choice,'reconcile');assert.deepEqual(a.state.factionRep,wait.factionRep);assert.equal(a.state.currentJobId,null);assert.equal(a.state.credits,wait.credits);
  assert.equal(resolveAllegianceReview(a.state,c,q.ticket,'reconcile').state,a.state);
 }
});
