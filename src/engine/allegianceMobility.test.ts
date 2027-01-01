import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,applyForJob,checkJobEligibility,defectToFaction,quoteAllegianceChange,resolveAllegianceReview,travelToPlanet,migrateCharacterState,retireFromCareer} from './engine';
import {resolveCurrentWorldArrivalChoice} from './worldStory/arrivals';
import {actualCareerStation} from './careerNetwork';
import {mobilityCareerView,resolveCareerMobility} from './borderShiftImpact';
import {affiliationContext,forkAllegianceReview,readLastAllegianceChange} from './allegianceReview';
import {createHeirFromDynastyVault} from './expansion/dynastyVault';
import {forkLife,present} from './butterfly';
import {declareCandidacy,runCampaignAction,resolveElectionDay,dismissPendingElectionResolution} from './elections';
import type {CharacterState,GameCatalog} from './types';
const c=buildCatalogForEra('clone_wars');
function start(factionId='galactic_republic',age=28,speciesId='human',catalog:GameCatalog=c){
 const base=createCharacter(catalog,{name:'Mobility witness',eraId:catalog.jobs[0].era[0],speciesId,factionId,homeworld:'Coruscant',startingAge:age},()=>.5);
 return {...base,credits:30000,stats:{health:90,morale:90,intellect:85,charisma:85,combat:85},actionsRemaining:4,factionRep:Object.fromEntries(catalog.factions.map(f=>[f.id,90]))};
}
function hire(s:CharacterState,p:(j:GameCatalog['jobs'][number])=>boolean,catalog=c){const job=catalog.jobs.find(j=>j.rankTier===1&&p(j)&&checkJobEligibility(s,j,catalog).eligible);assert.ok(job);const r=applyForJob(s,job.id,catalog);assert.ok(r.success,r.message);return r.state;}
function visit(s:CharacterState,destination:string,catalog=c){const t=travelToPlanet(s,destination,catalog,()=>.99);assert.ok(t.success,t.message);const pending=t.state.worldStory?.pendingArrival; if(!pending)return t.state;const resolved=resolveCurrentWorldArrivalChoice(t.state,pending.choices[0].id,catalog,()=>.99);assert.ok(resolved.success,resolved.message);return resolved.state;}
test('membership and review are personal, once per year, source-bound and do not grant standing, new appointment or money',()=>{
 const s=hire(start(),j=>j.faction==='galactic_republic'&&!!j.civilianInstitution);
 const before=actualCareerStation(s,c)!,q=quoteAllegianceChange(s,'independent_civilian',c);assert.ok(q.eligible);assert.ok(!q.closesJob);assert.ok(q.reviewEligible);
 const moved=resolveAllegianceReview(s,c,q.ticket,'change',()=>.99);assert.ok(moved.success,moved.message);const n=moved.state;
 assert.equal(n.factionId,'independent_civilian');assert.equal(n.factionRep.independent_civilian,s.factionRep.independent_civilian);assert.equal(n.factionRep.galactic_republic,s.factionRep.galactic_republic-q.oldFactionPenalty);assert.equal(n.currentJobId,s.currentJobId);assert.equal(actualCareerStation(n,c)!.employer.id,before.employer.id);assert.equal(n.credits,s.credits);assert.equal(n.actionsRemaining,s.actionsRemaining);
 assert.equal(defectToFaction(n,'galactic_republic',c,()=>.99).state,n);assert.equal(resolveAllegianceReview(n,c,q.ticket,'change').state,n);
 const nextYear={...n,age:n.age+1,currentYear:n.currentYear+1};const returnQuote=quoteAllegianceChange(nextYear,'galactic_republic',c);assert.ok(returnQuote.canReconcile);const reconciled=resolveAllegianceReview(nextYear,c,returnQuote.ticket,'reconcile',()=>.99);assert.ok(reconciled.success,reconciled.message);assert.equal(reconciled.state.allegianceReview?.choice,'reconcile');assert.equal(reconciled.state.factionRep.galactic_republic,n.factionRep.galactic_republic);
 const commissionedJob=c.jobs.find(j=>j.id==='cw_mando_foundling')!;
 const neutralCareer=hire(start('independent_civilian'),j=>j.faction==='galactic_republic'&&!!j.civilianInstitution);assert.equal(neutralCareer.factionId,'independent_civilian');
 const previouslyAligned=resolveAllegianceReview(neutralCareer,c,quoteAllegianceChange(neutralCareer,'galactic_republic',c).ticket,'change',()=>.99);
 assert.ok(previouslyAligned.success);const locked=applyForJob(previouslyAligned.state,commissionedJob.id,c);assert.equal(locked.state,previouslyAligned.state);assert.match(locked.message,/already reviewed or changed affiliation/);
 const commissionNextYear={...previouslyAligned.state,currentYear:previouslyAligned.state.currentYear+1,age:previouslyAligned.state.age+1};
 const commissioned=applyForJob(commissionNextYear,commissionedJob.id,c);assert.ok(commissioned.success,commissioned.message);assert.equal(commissioned.state.factionId,'mandalorians');assert.equal(commissioned.state.allegianceReview?.choice,'commission');assert.equal(commissioned.state.allegianceReview?.commissionJobId,commissionedJob.id);assert.deepEqual(commissioned.state.factionRep,commissionNextYear.factionRep);assert.equal(commissioned.state.credits,commissionNextYear.credits);assert.equal(defectToFaction(commissioned.state,'independent_civilian',c).state,commissioned.state);
 const restoredCommission=migrateCharacterState(JSON.parse(JSON.stringify(commissioned.state)))!;assert.equal(restoredCommission.allegianceReview?.choice,'commission');assert.equal(defectToFaction(restoredCommission,'independent_civilian',c).state,restoredCommission);
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(n)))!;assert.equal(loaded.allegianceReview?.choice,'change');assert.equal(defectToFaction(loaded,'galactic_republic',c).state,loaded);
 const fork={...n,timeline:{id:'qa-mobility'} as CharacterState['timeline']};fork.allegianceReview=forkAllegianceReview(n,fork);assert.equal(defectToFaction(fork,'galactic_republic',c).state,fork);
 const bad={...s,credits:s.credits-1};assert.equal(resolveAllegianceReview(bad,c,q.ticket,'change').state,bad);
 const neutral=resolveAllegianceReview(s,c,q.ticket,'reconsider');assert.ok(neutral.success);assert.deepEqual(neutral.state.factionRep,s.factionRep);assert.equal(neutral.state.factionId,s.factionId);assert.equal(neutral.state.credits,s.credits);assert.equal(defectToFaction(neutral.state,'independent_civilian',c).state,neutral.state);
});
test('unresolved decisions and underage assigned service block independent appointment and allegiance changes; signed release remains lawful',()=>{
 const s=hire(start(),j=>j.faction==='galactic_republic'&&!!j.civilianInstitution);
 const job=c.jobs.find(j=>j.rankTier===1&&j.id!==s.currentJobId&&!!j.civilianInstitution&&checkJobEligibility(s,j,c).eligible)!;assert.ok(job);
 const busy={...s,pendingEventId:'test_pending'};assert.equal(defectToFaction(busy,'independent_civilian',c).state,busy);assert.equal(applyForJob(busy,job.id,c).state,busy);
 const child=start('galactic_republic',12);assert.equal(defectToFaction(child,'independent_civilian',c).state,child);
 const clone=start('galactic_republic',16,'clone');assert.equal(clone.serviceObligation?.status,'active');assert.equal(defectToFaction(clone,'independent_civilian',c).state,clone);
 const adult={...start('galactic_republic',25,'clone'),credits:-741.25};const q=quoteAllegianceChange(adult,'independent_civilian',c);assert.equal(q.serviceExit?.credits,0);const leave=resolveAllegianceReview(adult,c,q.ticket,'change',()=>.99);assert.ok(leave.success,leave.message);assert.equal(leave.state.credits,-741.25);assert.equal(leave.state.serviceObligation?.status,'released');assert.equal(leave.state.currentJobId,null);
});
test('actual appointment departure clears stale employer, proof and merit while retaining earned history; election result must be acknowledged',()=>{
 const s={...hire(start(),j=>j.id==='cw_rep_senate_aide'),credits:-741.25,promotionMerit:77,workplace:{salaryBonusPct:15} as CharacterState['workplace']};
 const leave=defectToFaction(s,'independent_civilian',c,()=>.99);assert.ok(leave.success,leave.message);assert.equal(leave.state.currentJobId,null);assert.equal(leave.state.careerNetwork?.active,undefined);assert.equal(leave.state.promotionMerit,0);assert.equal(leave.state.workplace?.salaryBonusPct,0);assert.equal(leave.state.credits,s.credits);assert.equal(leave.state.careerHistory.at(-1)?.endYear,s.currentYear);
 const forged={...s,careerHistory:[],careerNetwork:undefined};const unverified=defectToFaction(forged,'independent_civilian',c,()=>.99);assert.ok(unverified.success);assert.deepEqual(unverified.state.divergenceEngine,forged.divergenceEngine,'unverified imported job cannot create political pressure');
 const hurt={...start('galactic_republic',25,'clone'),stats:{...s.stats,health:2},credits:0};const hurtExit=defectToFaction(hurt,'independent_civilian',c,()=>0);assert.ok(hurtExit.success);assert.equal(hurtExit.state.stats.health,2,'service release cannot heal a low-health player via minimum clamp');
 const paid=start();const filed=declareCandidacy(paid,'municipal',['hyperlane_prosperity','civic_relief'],c,()=>.5);assert.ok(filed.success,filed.message);
 let candidate=runCampaignAction(filed.state,'rally',c,()=>.8).state;candidate=runCampaignAction(candidate,'debate',c,()=>.95).state;
 const due=candidate.electionState!.activeCampaign!.electionYear-candidate.currentYear;
 const result=resolveElectionDay({...candidate,currentYear:candidate.currentYear+due,age:candidate.age+due},c,()=>.9);assert.ok(result.won);assert.ok(result.state.electionState?.heldOffice);assert.equal(defectToFaction(result.state,'cis_separatists',c).state,result.state);
 const acknowledged=dismissPendingElectionResolution(result.state);const q=quoteAllegianceChange(acknowledged,'cis_separatists',c);assert.ok(q.eligible);assert.ok(q.officeExit);const parted=resolveAllegianceReview(acknowledged,c,q.ticket,'change',()=>.99);assert.ok(parted.success,parted.message);assert.equal(parted.state.electionState?.heldOffice,null);assert.equal(parted.state.currentJobId,null);
 const annexed={...acknowledged,galacticState:{...acknowledged.galacticState!,timelineMode:'divergent' as const,planetControlOverrides:{coruscant:'cis_separatists'}}};const changed=quoteAllegianceChange(annexed,'independent_civilian',c);assert.ok(changed.closesJob);assert.ok(changed.officeExit);assert.equal(changed.jobTitle,acknowledged.electionState!.heldOffice!.officeTitle);const displaced=resolveAllegianceReview(annexed,c,changed.ticket,'change',()=>.99);assert.ok(displaced.success);assert.equal(displaced.state.currentJobId,null);assert.equal(displaced.state.electionState?.heldOffice,null);assert.equal(displaced.state.allegianceReview?.closedJob,true);assert.equal(displaced.state.credits,annexed.credits);
});
test('a new posting is only a real eligible application at the actual visited location; a visitor never changes station by travel alone',()=>{
 const s=hire(start('independent_civilian'),j=>!!j.civilianInstitution&&j.faction==='galactic_republic'&&j.civilianInstitution.category==='medical_science');
 const at=actualCareerStation(s,c)!;const arrived=visit(s,'naboo');assert.equal(actualCareerStation(arrived,c)?.employer.id,at.employer.id);
 const v=mobilityCareerView(arrived,c)!;assert.ok(v.relevant);assert.ok(!v.here);assert.ok(v.departureTicket);assert.ok(v.candidateJobs.length,'actual eligible new local job');
 const o=v.candidateJobs[0];assert.ok(checkJobEligibility(arrived,o.job,c).eligible);const stale={...arrived,currentPlanetId:'tatooine'};assert.equal(resolveCareerMobility(stale,c,o.ticket).state,stale);
 const res=resolveCareerMobility(arrived,c,o.ticket);assert.ok(res.success,res.message);assert.equal(res.state.currentJobId,o.job.id);assert.equal(res.state.factionId,arrived.factionId);assert.equal(res.state.currentPlanetId,'naboo');assert.equal(res.state.credits,arrived.credits);assert.equal(actualCareerStation(res.state,c)?.employer.planetId,'naboo');assert.equal(res.state.careerHistory.at(-2)?.endYear,res.state.currentYear);
 assert.equal(resolveCareerMobility(res.state,c,o.ticket).state,res.state);
});


test('11.1 deliberate neutrality retains an actual former affiliation after quiet review, save and same-owner fork',()=>{
 const initial=hire(start(),j=>j.faction==='galactic_republic'&&!!j.civilianInstitution);
 const left=resolveAllegianceReview(initial,c,quoteAllegianceChange(initial,'independent_civilian',c).ticket,'change',()=>.99);
 assert.ok(left.success,left.message);const n=left.state;
 const a=affiliationContext(n,c);
 assert.equal(a.unaligned,true);assert.equal(a.localWorldName,'Coruscant');assert.equal(a.appointmentTitle,c.jobs.find(j=>j.id===initial.currentJobId)?.title);
 assert.equal(a.forceSensitive,initial.forceSensitive);assert.equal(n.currentPlanetId,initial.currentPlanetId);assert.deepEqual(n.settlements,initial.settlements);assert.equal(a.lastChange?.fromFactionId,'galactic_republic');
 const year={...n,currentYear:n.currentYear+1,age:n.age+1};
 const quiet=resolveAllegianceReview(year,c,quoteAllegianceChange(year,'independent_civilian',c).ticket,'remain');
 assert.ok(quiet.success,quiet.message);assert.match(quiet.message,/remain unaligned/);assert.deepEqual(quiet.state.factionRep,year.factionRep);
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(quiet.state)))!;
 assert.equal(readLastAllegianceChange(loaded)?.year,n.currentYear);
 const later={...loaded,currentYear:loaded.currentYear+1,age:loaded.age+1};
 const fork=forkLife(later,'slot_1',present(later),'Identity alternate',{history:'adaptive'},'identity-fork');assert.ok(fork);
 assert.equal(fork.lastAllegianceChange?.route,'identity-fork');
 const q=quoteAllegianceChange(fork,'galactic_republic',c);assert.ok(q.canReconcile);
 const forged={...fork,id:'different-life'};assert.equal(readLastAllegianceChange(forged),undefined);
 assert.equal(quoteAllegianceChange(forged,'galactic_republic',c).canReconcile,false);
 assert.equal(resolveAllegianceReview(fork,c,quoteAllegianceChange(later,'galactic_republic',c).ticket,'reconcile').state,fork);
 const returned=resolveAllegianceReview(fork,c,q.ticket,'reconcile',()=>.99);assert.ok(returned.success,returned.message);
 assert.equal(returned.state.lastAllegianceChange?.choice,'reconcile');
 assert.deepEqual(returned.state.factionRep,fork.factionRep);
 assert.equal(returned.state.currentJobId,fork.currentJobId);assert.equal(returned.state.currentPlanetId,fork.currentPlanetId);
 assert.equal(returned.state.credits,fork.credits);
});

test('11.1 voluntary review is adult-only, independent of historical youth choices and assigned service',()=>{
 const teen=start('galactic_republic',17);const q=quoteAllegianceChange(teen,'independent_civilian',c);
 assert.equal(q.reviewEligible,false);assert.match(q.reviewLock!,/18\+/);assert.equal(resolveAllegianceReview(teen,c,q.ticket,'remain').state,teen);
 assert.equal(defectToFaction(teen,'independent_civilian',c).state,teen);
 const grown={...teen,age:18,currentYear:teen.currentYear+1};assert.ok(quoteAllegianceChange(grown,'independent_civilian',c).eligible);
 const busy={...grown,pendingTransitionId:'historical'};assert.equal(quoteAllegianceChange(busy,'independent_civilian',c).reviewEligible,false);
 const assigned={...start('galactic_republic',25,'clone'),credits:125.25};
 const service=affiliationContext(assigned,c);assert.equal(service.serviceStatus,'active');assert.match(service.serviceName!,/Republic/);
 const serviceQuote=quoteAllegianceChange(assigned,'independent_civilian',c);assert.equal(serviceQuote.serviceExit?.credits,125.25);
 const release=resolveAllegianceReview(assigned,c,serviceQuote.ticket,'change',()=>.99);assert.ok(release.success,release.message);
 assert.equal(release.state.credits,0);assert.equal(release.state.lastAllegianceChange?.releaseCredits,125.25);
 assert.equal(affiliationContext(release.state,c).serviceStatus,'released');
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(release.state)))!;
 assert.equal(loaded.allegianceReview?.releaseCredits,125.25);assert.equal(quoteAllegianceChange(loaded,'galactic_republic',c).reviewEligible,false);
});

test('11.1 history is not proof of current membership, and a vault heir cannot claim an adult predecessor review',()=>{
 const parent=defectToFaction(start(),'independent_civilian',c,()=>.99).state;
 const later={...parent,currentYear:parent.currentYear+1,age:parent.age+1,factionId:'cis_separatists'};
 assert.equal(quoteAllegianceChange(later,'galactic_republic',c).canReconcile,false);
 const heir=createHeirFromDynastyVault({...parent,alive:false},c,'Identity heir');
 assert.notEqual(heir.id,parent.id);assert.equal(readLastAllegianceChange(heir),undefined);assert.equal(affiliationContext(heir,c).recentReview,undefined);
 const assigned=start('galactic_republic',25,'clone');assert.equal(assigned.serviceObligation?.status,'active');
 const successor=createHeirFromDynastyVault({...assigned,alive:false},c,'Service heir');
 assert.equal(successor.serviceObligation,undefined,'inherited assets cannot inherit assigned posting');
 assert.equal(successor.currentJobId,null);
 assert.equal(heir.allegianceReview,undefined);assert.equal(heir.lastAllegianceChange,undefined);

});

test('11.1 retired ordinary adult can remain neutral without altering earned pension, former occupation or Force ability',()=>{
 const worker=hire({...start('galactic_republic'),age:62},j=>j.faction==='galactic_republic'&&!!j.civilianInstitution);
 const retired=retireFromCareer(worker,c);assert.ok(retired.success,retired.message);
 const s=retired.state,q=quoteAllegianceChange(s,'independent_civilian',c);
 assert.ok(q.eligible);assert.equal(q.serviceExit,null);
 const n=resolveAllegianceReview(s,c,q.ticket,'change',()=>.99);assert.ok(n.success,n.message);
 assert.equal(affiliationContext(n.state,c).retired,true);assert.equal(n.state.currentJobId,null);
 assert.deepEqual(n.state.retirement,s.retirement);assert.deepEqual(n.state.careerHistory,s.careerHistory);
 assert.equal(n.state.forceSensitive,s.forceSensitive);assert.equal(n.state.forceLevel,s.forceLevel);assert.equal(n.state.forceAlignment,s.forceAlignment);
 assert.equal(n.state.credits,s.credits);assert.equal(n.state.currentPlanetId,s.currentPlanetId);
});
