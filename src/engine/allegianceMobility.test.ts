import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,applyForJob,checkJobEligibility,defectToFaction,quoteAllegianceChange,resolveAllegianceReview,travelToPlanet,migrateCharacterState} from './engine';
import {resolveCurrentWorldArrivalChoice} from './worldStory/arrivals';
import {actualCareerStation} from './careerNetwork';
import {mobilityCareerView,resolveCareerMobility} from './borderShiftImpact';
import {forkAllegianceReview} from './allegianceReview';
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
