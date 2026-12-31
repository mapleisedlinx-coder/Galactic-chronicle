import fs from 'node:fs';
import { treasuryOf } from '../src/engine/businessTreasury.ts';
import {REGIONAL_RECORD_LIMIT,REGIONAL_EFFECT_LIMIT} from '../src/engine/regionalLedger.ts';
import { getApexPromotionGate, getEarnedCareerPromotionGate, readApexProof } from '../src/engine/governance/apexProof.ts';
import { acquireVenueBusiness,getVenuePurchaseOffer,getAnnualVenueAndDroidEconomy } from '../src/engine/companions/venues.ts';
import { settlementBook, settlementView, actSettlement } from '../src/engine/settlements/index.ts';
import { MAX_WORLDS,institutionKinds,settlementEconomy } from '../src/engine/settlements/model.ts';
import { peopleStories, talkToPerson } from '../src/engine/people/stories.ts';
import { socialBook, resolveCircleNotice } from '../src/engine/people/network.ts';
import { identityFor,bondFor } from '../src/engine/people/personality.ts';
import { directorBook, directorStories, resolveDirectorChoice, directorStoryId } from '../src/engine/storyDirector/index.ts';
import { ensureReactiveDivergenceState } from '../src/engine/divergenceEngine.ts';
// Run with node --import tsx scripts/check-lifetimes.mjs [count] [start index].
// Exercise real year transitions and reply to one personal message per year.
import assert from 'node:assert/strict';
import { resolveTurningPointChoice } from '../src/engine/dramaticPacing.ts';
import { adoptFoundling, ADOPTION_COST } from '../src/engine/dynasty/parenthood.ts';
import { unwrittenStories } from '../src/engine/unwritten/index.ts';
import { careerNetworkStories, savePreparedInterview, careerNetwork } from '../src/engine/careerNetwork.ts';
import { familyRealismStories } from '../src/engine/familyRealism.ts';
import { getProfessionMastery, resolveProfessionMastery } from '../src/engine/professionMastery.ts';
import { getAvailableJobOperations, executeJobOperation, getMinigamesForJob, applyMinigameOutcome } from '../src/engine/engine.ts';
import { lifeDecisionBusy } from '../src/engine/lifeAvailability.ts';
import {getActiveHyperspaceEncounterView,resolveHyperspaceEncounter} from '../src/engine/frontier/hyperspace.ts';
import {resolveCurrentWorldArrivalChoice} from '../src/engine/worldStory/arrivals.ts';
import { designateDynastyHeir } from '../src/engine/dynasty/estate.ts';
import { composeLifeStory } from '../src/engine/narrative/lifeStory.ts';
import { BASE_CATALOG } from '../src/engine/catalog.ts';
import { buildCatalogForEra, makeSeededRng, jobsForEra, TRANSITIONS, MILESTONES } from '../src/engine/testCatalog.ts';
import {
  createCharacter, ageUpYear, resolveEventChoice, getEventById, resolveEraTransition,
  getTransitionOutcomeForCharacter, resolveCareerMilestone, migrateCharacterState,
} from '../src/engine/engine.ts';
import { answerPersonalMail, personalMail } from '../src/engine/personalMail.ts';
import { interactWithRelationship } from '../src/engine/simulation/relationships.ts';
import { answerTurningPoint, turningPointStories } from '../src/engine/turningPoints/decisions.ts';
import { book } from '../src/engine/turningPoints/record.ts';
import { relationshipOffer, takeSmallAction } from '../src/engine/yearChoices.ts';
import { contactInvitations, contactReplyLocked, replyToContact } from '../src/engine/contactLives.ts';
import { sagaStories, book as sagaBook } from '../src/engine/lifeSaga/index.ts';
import { lifePathStories } from '../src/engine/lifePath.ts';
import { applyForJob, getJobsForEra, continueAsChild } from '../src/engine/engine.ts';
import { canVisit, socialLock } from '../src/engine/closeTies.ts';
import { classifyCareerAuthorityTrack } from '../src/engine/governance/authority.ts';
import { getBusinessTierFromJobId, renameBusinessEmpire, computeBusinessEmpireSnapshot } from '../src/engine/businessEmpire.ts';
import { getRequiredPlanetsForJob, checkJobEligibility } from '../src/engine/simulation/employment.ts';
import { getJobMinimumAge } from '../src/engine/ageAndRoleGates.ts';
import { MIN_DEFECTION_AGE } from '../src/engine/enginePrimitives.ts';
import { JEDI_YOUNGLING_CONFIG } from '../src/engine/jediYounglingRecruitment.ts';
import { checkPromotionEligibility, promoteCharacter } from '../src/engine/simulation/promotions.ts';
import { getActiveFactionsForEra, getJobById, checkCrimeEligibility } from '../src/engine/catalogIndex.ts';
import { commitCrimeSidegig } from '../src/engine/prisonAndCrime.ts';
import { trainOnce } from '../src/engine/training.ts';
import { declareCandidacy, getElectionCatalog, resolveElectionRegimeMode, evaluateElectionTierEligibility, runCampaignAction, dismissPendingElectionResolution } from '../src/engine/elections.ts';
const profiles=['civilian','force','military','political','criminal','business'];
function track(job) {
  if(!job)return '';
  if(getBusinessTierFromJobId(job.id))return 'business';
  const category=classifyCareerAuthorityTrack(job).trackCategory;
  return category==='corporate_science'?'civilian':category==='underworld'?'criminal':category;
}
function candidates(c,era,path) {
  const valid=new Set(getActiveFactionsForEra(c,era).map(f=>f.id));
  return c.jobs.filter(j=>j.era.includes(era)&&j.rankTier===1&&valid.has(j.faction)&&track(j)===path)
  .sort((a,b)=>Number(path==='force'&&b.faction==='jedi_order')-Number(path==='force'&&a.faction==='jedi_order')||getJobMinimumAge(a)-getJobMinimumAge(b)||a.riskLevel.annualFatalityChance-b.riskLevel.annualFatalityChance||a.id.localeCompare(b.id));
}

const count = Number(process.argv[2] ?? 1000);
const start = Number(process.argv[3] ?? 0);
const indicesFile=process.argv.find(a=>a.startsWith('--indices-file='))?.split('=')[1];
const explicitIndices=indicesFile?JSON.parse(fs.readFileSync(indicesFile,'utf8')):null;
if(explicitIndices)assert.ok(Array.isArray(explicitIndices)&&explicitIndices.length>0&&new Set(explicitIndices).size===explicitIndices.length&&explicitIndices.every(i=>Number.isSafeInteger(i)&&i>=0),'valid unique founder index list');
const seedAmbient=process.argv.includes('--seed-ambient');
const auditPin=process.argv.find(a=>a.startsWith('--audit-pin='))?.split('=')[1];
const auditJournal=process.argv.find(a=>a.startsWith('--audit-journal='))?.split('=')[1];
const auditYearly=process.argv.find(a=>a.startsWith('--audit-yearly='))?.split('=')[1];
const auditSaveDir=process.argv.find(a=>a.startsWith('--audit-save-dir='))?.split('=')[1];
if(auditSaveDir)fs.mkdirSync(auditSaveDir,{recursive:true});
const difficulty=process.argv.find(a=>a.startsWith('--difficulty='))?.split('=')[1]??'standard';
assert.ok(['casual','standard','hard','survival'].includes(difficulty),'valid difficulty');
const workPolicy=process.argv.find(a=>a.startsWith('--work-policy='))?.split('=')[1]??'adaptive';
assert.ok(['adaptive','fixed','passive'].includes(workPolicy),'valid work policy');
const generationLimit=Number(process.argv.find(a=>a.startsWith('--generations='))?.split('=')[1]??1);
assert.ok(Number.isSafeInteger(generationLimit)&&generationLimit>=1&&generationLimit<=10,'generation count 1–10');
const multi=generationLimit>1;
const definitive=multi||process.argv.includes('--definitive');
const ownStory=definitive||process.argv.includes('--own-story');
const galaxyAlive=ownStory||process.argv.includes('--galaxy-alive');
const catalogs = new Map(BASE_CATALOG.eras.map(e => [e.id, buildCatalogForEra(e.id)]));
const results = { lives: 0, dynasties:0, fullGenerationChains:0, endedWithoutHeir:0, adoptedHeirs:0, generationLives:{}, dynastyNarratives:0, majorDecisions:0, authorityReviews:0, interviews:0, designatedHeirs:0, livingEchoes:0, inheritedEchoes:0, careerStories:0, serviceReunions:0, familyAgreements:0, dutyProofs:0, fieldProofs:0, professionalReviews:0, qualifications:0, dynastyHandoffs:0, inheritedDecisions:0, sagaChoices:{}, directorChoices:{},directorOutcomes:{},directorCompleted:0,directorHistory:0,directorMinor:0,directorInherited:0,autoForks:0,peopleReplies:0,peopleChoices:{},peopleEdges:{},peopleRomances:0,peopleMemories:0,peopleInherited:0,peopleMinorReplies:0, years: 0, replies: 0, conversations: 0, restores: 0, turningPoints: 0, endings: 0, contacts: 0, contactReplies: 0, contactTopics: {}, topics: {}, matrix:{}, trackYears:{}, acceptedRoles:{}, training:0,promotions:0,elections:0,businessYears:0,businessActions:0,crimeAttempts:0,crimeSuccesses:0,blockedAgeChecks:0,minorEventChoices:0,guardianTransitions:0,minorFactionChecks:0,jobAgeChecks:0,guardianObservedEvents:0,settlementActions:0,settlementCredits:0,settlementCompleted:0,settlementWorldYears:0,settlementYearChecks:0,settlementMigrationMoves:0,venuePurchases:0,venueDuplicateChecks:0,venueRevenueChecks:0,causalLedgerYears:0,causalNoNewSourceYears:0,causalRecordCapYears:0,causalEffectCapYears:0,causalRecordsObserved:0,causalEffectsObserved:0 };
const stride=Number(process.argv.find(a=>a.startsWith("--stride="))?.split("=")[1]??1);
assert.ok(Number.isSafeInteger(stride)&&stride>0);
const founderIndices=explicitIndices??Array.from({length:count},(_,offset)=>start+offset*stride);
const nativeRandom=Math.random;
for (const i of founderIndices){
  if(seedAmbient)Math.random=makeSeededRng(197000000+i);
  // Persisted identities are part of deterministic story seeds. Wall-clock
  // character IDs previously made identical founder indices diverge across
  // parallel shards. Use a per-founder monotonic clock only in this test.
  if(definitive){
    let logicalTime=1700000000000+i*1000000;
    Date.now=()=>logicalTime++;
  }
  const era = BASE_CATALOG.eras[(definitive?Math.floor(i/profiles.length):i) % BASE_CATALOG.eras.length];
  const path=profiles[i%profiles.length], startCatalog=catalogs.get(era.id);
  const initialJobs=definitive?candidates(startCatalog,era.id,path):[];
  const chosen=initialJobs.length ? initialJobs[Math.floor(i/90)%initialJobs.length] : null;
  const targetWorld=chosen?getRequiredPlanetsForJob(chosen,startCatalog)[0]?.name:undefined;
  const matrixKey=era.id+'/'+path;
  const cell=results.matrix[matrixKey]??={started:0,completed:0,entered:0,years:0,elections:0};
  cell.started++;let entered=false;let interrupted=0;
  const rng = makeSeededRng(82000 + i);
  let s = createCharacter(catalogs.get(era.id), {
    name: 'Case ' + i, eraId: era.id, speciesId: 'human', forceSensitive: definitive?path==='force':i % 2 === 0,
    ...(definitive?{factionId:chosen?.faction??(path==='political'?era.defaultFactionId:undefined),homeworld:targetWorld}:{}),
    ...(difficulty==='standard'?{}:{sandboxRules:{difficulty}}),
  }, rng);
  const audit={case:i,seed:82000+i,ambientSeed:seedAmbient?197000000+i:null,pin:auditPin??null,initialAge:s.age,initialOwner:s.id,era:era.id,path,difficulty,workPolicy,initialCredits:s.credits,initialPlanet:s.currentPlanetId,initialFaction:s.factionId,years:0,receipts:0,missingReceipts:0,negativeYears:0,receiptsRevised:0,annualSalary:0,annualPension:0,annualPropertyNet:0,annualCompanyDividends:0,annualPassiveContribution:0,annualWealthContribution:0,annualLiving:0,companyArrearsYears:0,highestActualRank:0,apexYears:0,careerReviewWarnings:0,careerDisruptionClosures:0,actualDismissals:0,allegianceTransitions:0,actualAppointmentChanges:0,annualRecords:0,anomalies:[],firstJobAge:null,firstJobId:null,maxCash:s.credits,minCash:s.credits};
  for(let gen=1;gen<=generationLimit;gen++){
  if(gen>1){cell.started++;entered=false;interrupted=0;}
  assert.equal(s.generation??1,gen,'generation number matches actual handoff');
  while (s.alive) {
    const label = 'case ' + i + ' age ' + s.age + ' era ' + s.eraId;
    if (s.pendingTransitionId) {
      const tr = TRANSITIONS.find(t => t.id === s.pendingTransitionId);
      const c = buildCatalogForEra(tr.from_era, jobsForEra(tr.to_era));
      const routes = getTransitionOutcomeForCharacter(tr,s,c).choices;
      if(s.age<MIN_DEFECTION_AGE){
        assert.equal(routes.length,1,label+' one guardian-led transition, no voluntary allegiance ballot');
        results.guardianTransitions++;
      }
      const route=routes[0];
      const previous=s;
      s = resolveEraTransition(s,route.id,c,rng).state;
      if(previous.age<MIN_DEFECTION_AGE){
        assert.equal(s.alive,previous.alive,label+' no adult political mortality roll for child');
        assert.equal(s.eraId,tr.to_era,label+' guardian transition actually completed');
      }
    }
    const c = catalogs.get(s.eraId);
    if(s.electionState?.pendingResolution)s=dismissPendingElectionResolution(s);
    if(s.pendingTurningPoint){
      const point=s.pendingTurningPoint;
      const option=point.choices[(i+gen+s.age)%point.choices.length];
      const before=s;
      s=resolveTurningPointChoice(s,option.id,c).state;
      assert.ok(!s.pendingTurningPoint,label+' resolved major decision');
      assert.equal(s.currentYear,before.currentYear,label+' turning point does not advance time');
      results.majorDecisions++;
      if(point.kind.endsWith('_confidence'))results.authorityReviews++;
    }
    if (s.pendingCareerMilestoneId) {
      const ms = MILESTONES.find(m => m.id === s.pendingCareerMilestoneId);
      s = resolveCareerMilestone(s,ms.choices[0].id,c).state;
    }
    for (let n = 0; s.pendingEventId && n < 10; n++) {
      const event = getEventById(c, s.pendingEventId, s) ?? s.pendingProceduralEvent;
      assert.ok(event,label + ' missing ' + s.pendingEventId);
      const offset = Math.floor(rng() * event.choices.length);
      let resolved = false;
      for (const choice of [...event.choices.slice(offset), ...event.choices.slice(0,offset)]) {
        const res = resolveEventChoice(s,choice.id,c,rng);
        if (!res.success) {
          // Age-invalid pending events may be dismissed by the resolver; do not
          // interpret a cleared stale event as a successful restricted choice.
          if(!res.state.pendingEventId){s=res.state;resolved=true;break;}
          continue;
        }
        if(s.age<MIN_DEFECTION_AGE){
          results.minorEventChoices++;
          const legacyScout=event.id==='cw_ev_27_child_jedi_scout'&&choice.id==='scout_join'&&s.age>=4&&s.age<=12;
          if(event.id!==JEDI_YOUNGLING_CONFIG.eventId&&!legacyScout){
            assert.equal(res.state.factionId,s.factionId,label+' no independent child allegiance through '+event.id+'/'+choice.id);
            results.minorFactionChecks++;
          }else if(res.state.factionId!==s.factionId){
            if(!legacyScout)assert.equal(s.age,JEDI_YOUNGLING_CONFIG.triggerAge,label+' precise family-approved Jedi entry age');
            assert.equal(res.state.factionId,JEDI_YOUNGLING_CONFIG.factionId,label+' authorised Jedi destination');
            assert.equal(choice.id,legacyScout?'scout_join':'join_jedi_temple_coruscant',label+' actual family-approved entry');
          }
        }
        if(res.state.currentJobId&&res.state.currentJobId!==s.currentJobId){
          const job=getJobById(c,res.state.currentJobId,res.state);
          if(job){assert.ok(s.age>=getJobMinimumAge(job),label+' event job minimum age');results.jobAgeChecks++;}
        }
        s = res.state;
        resolved = true;
        break;
      }
      if(!resolved&&s.age<18){
        const before=s;const observation=resolveEventChoice(s,'age_safe_observe',c,rng);
        if(observation.success){
          s=observation.state;resolved=true;results.guardianObservedEvents++;
          for(const key of ['factionId','currentJobId','credits','actionsRemaining','currentPlanetId','alive'])
            assert.equal(s[key],before[key],label+' guardian observation must not change '+key);
        }
      }
      assert.ok(resolved, label + ' blocked ' + event.id);
    }
    if (!s.alive) break;
    // A dynasty test uses actual adoption/family mechanics rather than
    // injecting synthetic child records. Start early enough that the child
    // can live independently by the end of the parent's career.
    if(multi&&s.age>=22&&s.age<50&&!s.prison&&!socialLock(s)&&!s.relationships.some(r=>r.isChild&&r.alive!==false)&&s.credits>=ADOPTION_COST&&s.actionsRemaining>0){
      const before=s, adoption=adoptFoundling(s,c,'Heir '+gen,rng);
      if(adoption.success){
        s=adoption.state;
        assert.equal(s.credits,before.credits-ADOPTION_COST,label+' adoption cost');
        assert.equal(s.actionsRemaining,before.actionsRemaining-1,label+' adoption AP');
        assert.ok(s.relationships.some(r=>r.id===adoption.child.id&&r.isChild),label+' adopted actual child');
        results.adoptedHeirs++;
        const designated=designateDynastyHeir(s,adoption.child.id);
        assert.ok(designated.success,label+' designate living heir');
        s=designated.state;results.designatedHeirs++;
      }
    }
    if (!socialLock(s)) {
      if (s.age % 5 === 1 && s.age >= 6 && interrupted===0) {
        const person = s.relationships.find(r=>canVisit(r)&&!relationshipOffer(s,r,'deep_talk').lock);
        if (person) {
          const quotedCost=relationshipOffer(s,person,'deep_talk').cost;
          const result = interactWithRelationship(s,person.id,'deep_talk',rng);
          assert.ok(result.success,label);
          assert.equal(result.state.actionsRemaining,s.actionsRemaining-(s.sandboxRules?.unlimitedActions?0:quotedCost),label+' actual conversation AP matches offer');
          s = result.state;
          assert.equal(relationshipOffer(s,person,'deep_talk').lock,'Done this year',label);
          results.conversations++;
        }
      }
      if (s.age >= 6 && s.age < 18 && !book(s).stories.some(t => t.source === 'club')) {
        s = takeSmallAction(s,'club').state;
      }
      if (s.age === 12) {
        const friend = s.relationships.find(canVisit);
        if (friend) s = takeSmallAction(s,'keepsake',friend.id).state;
      }
      const moment = turningPointStories(s,c)[0];
      if (moment) {
        const route = (i + s.age) % 2 ? 'keep' : 'share';
        const after = answerTurningPoint(s,c,moment.id,route);
        assert.notEqual(s,after,label);
        assert.equal(s.actionsRemaining,after.actionsRemaining,label);
        assert.equal(answerTurningPoint(after,c,moment.id,route),after,label);
        s = after;
        results.turningPoints++;
        if (moment.id.endsWith('-return')) results.endings++;
      }
      const letter = personalMail(s,c)[0];
      if (letter) {
        const reply = answerPersonalMail(s,letter.key,Math.floor(rng() * letter.options.length),c);
        assert.ok(reply,label);
        assert.equal(s.actionsRemaining,reply.state.actionsRemaining,label);
        s = reply.state;
        assert.ok(!personalMail(s,c).some(item => item.key === letter.key),label);
        results.replies++;
        results.topics[letter.topic] = (results.topics[letter.topic] ?? 0) + 1;
      }
    }
    if(galaxyAlive){
      const invitation=contactInvitations(s)[0];
      if(invitation&&!contactReplyLocked(s)){
        const after=replyToContact(s,invitation.invitation.id,'listen');
        assert.notEqual(after,s,label+' encounter');
        assert.equal(after.actionsRemaining,s.actionsRemaining,label);
        assert.equal(replyToContact(after,invitation.invitation.id,'listen'),after,label+' duplicate reply');
        s=after;results.contactReplies++;
        const kind=invitation.invitation.kind;
        results.contactTopics[kind]=(results.contactTopics[kind]??0)+1;
      }
      for(const r of s.relationships){
        const n=r.autonomousLife;
        if(!n)continue;
        assert.equal(n.contactId,r.id,label+' identity');
        assert.ok(n.history.length<=8 && n.savings>=0 && Number.isFinite(n.income),label+' bounded profile');
        assert.ok(!n.invitation||n.invitation.owner===s.id,label+' inbox owner');
        if((r.age??0)<16)assert.equal(n.income,0,label+' child income');
        results.contacts++;
      }
    }
    if(ownStory){
      // Fresh lives, actual normal hiring gates and voluntary choices only.
      if(definitive&&!s.prison&&!s.pendingEventId){
        const current=getJobById(c,s.currentJobId,s);
        const target=candidates(c,s.eraId,path);
        if(s.age<18){
          const business=candidates(c,s.eraId,'business')[0];
          if(business&&s.age<getJobMinimumAge(business)){
            assert.equal(checkJobEligibility(s,business,c).eligible,false,label+' company minimum age');
            results.blockedAgeChecks++;
          }
        }
        if((!current||track(current)!==path)&&s.age>=(path==='force'?4:16)){
          const list=target.length?target:path==='political'?candidates(c,s.eraId,'civilian'):[];
          for(const job of list.slice().sort((a,b)=>Number(b.faction===s.factionId)-Number(a.faction===s.factionId))){
            if(multi&&s.age>=18&&!lifeDecisionBusy(s)&&checkJobEligibility(s,job,c).eligible){
              const prepared=savePreparedInterview(s,c,job,(i+gen)%2?'references':'practical');
              if(prepared!==s){assert.equal(prepared.credits,s.credits,label+' no interview fee');s=prepared;results.interviews++;}
            }
            const hired=applyForJob(s,job.id,c);
            if(hired.success){s=hired.state;assert.ok(s.age>=getJobMinimumAge(job),label+' hiring age');break;}
          }
          if(!s.currentJobId&&s.age>=6&&s.actionsRemaining>0){
            const focus=path==='force'?'force':path==='military'||path==='criminal'?'combat':path==='political'?'charisma':'intellect';
            const trained=trainOnce(s,c,focus,rng,0);
            if(trained.step){s=trained.state;results.training++;}
          }
        }else if(current&&!lifeDecisionBusy(s)&&s.age>=getJobMinimumAge(current)){
          let promotion=checkPromotionEligibility(s,c);
          const target=promotion.options.find(o=>o.targetJob.rankTier>current.rankTier&&track(o.targetJob)===path)?.targetJob;
          if(target&&s.actionsRemaining>0&&workPolicy!=='passive'){
            const gate=target.rankTier>=15?getApexPromotionGate(s,target.rankTier):getEarnedCareerPromotionGate(s,target.rankTier);
            if(workPolicy==='fixed'||!gate.met){
              const proof=readApexProof(s)?.outcomes??[];
              const seen=new Set(proof.map(o=>o.id));
              const ops=getAvailableJobOperations(s,c);
              const needSubstantial=target.rankTier>=6&&!gate.substantive;
              const choices=ops.filter(op=>!proof.some(o=>o.id===op.id&&o.year===s.currentYear));
              const ready=choices.filter(op=>!op.statCheck||(op.statCheck.stat==='forceLevel'?s.forceLevel:s.stats[op.statCheck.stat]??0)>=op.statCheck.threshold-5);
              const op=workPolicy==='fixed'?(ready.length?ready[(i+s.age)%ready.length]:undefined)
                :(needSubstantial?ready.find(o=>o.riskTier!=='routine'&&!seen.has(o.id)):undefined)
                ??ready.find(o=>!seen.has(o.id))??ready.find(o=>o.riskTier==='routine');
              if(op){const work=executeJobOperation(s,op.id,c,rng);if(work.success){s=work.state;if(work.passed)results.fieldProofs++;}}
              // When field expertise is not ready, practice a genuine duty minigame
              // through its engine outcome path, not a synthetic proof mutation.
              if(workPolicy==='adaptive'&&s.alive&&s.actionsRemaining>0&&!lifeDecisionBusy(s)){
                const updated=target.rankTier>=15?getApexPromotionGate(s,target.rankTier):getEarnedCareerPromotionGate(s,target.rankTier);
                if(!updated.met&&!updated.substantive&&target.rankTier>=6){
                  const game=getMinigamesForJob(current,c).find(g=>!seen.has(g.id));
                  if(game){const duty=applyMinigameOutcome(s,{mode:'job',id:game.id,title:game.title,won:true,score:90+Math.floor(rng()*10)},c,rng);if(duty.success){s=duty.state;results.dutyProofs++;}}
                }
              }
            }
          }
          promotion=checkPromotionEligibility(s,c);
          const option=promotion.options.find(o=>o.eligible&&track(o.targetJob)===path);
          if(option){const p=promoteCharacter(s,c,option.targetJob.id);if(p.success){s=p.state;results.promotions++;}}
        }
        if(path==='political'&&s.age>=18&&s.age%5===0&&!s.electionState?.activeCampaign){
          const ec=getElectionCatalog(c), regime=resolveElectionRegimeMode(s.factionId,c);
          const tier=ec.tiers.find(t=>evaluateElectionTierEligibility(s,t,c).eligible);
          const planks=ec.planks.filter(p=>p.regimes.includes(regime.id)).slice(0,2).map(p=>p.id);
          if(tier&&planks.length===2){const election=declareCandidacy(s,tier.id,planks,c,rng);if(election.success){s=election.state;results.elections++;cell.elections++;entered=true;}}
        }
        if(path==='political'&&s.electionState?.activeCampaign&&s.actionsRemaining>0&&workPolicy!=='passive'){
          const action=runCampaignAction(s,'fundraise',c,rng); if(action.success)s=action.state;
        }
        if(s.businessEmpire&&path==='business'){
          results.businessYears++;
          if(s.age>=16&&s.age%10===0){
            const renamed=renameBusinessEmpire(s,c,'Case '+i+' Trading');if(renamed.success){s=renamed.state;results.businessActions++;}
          }
        }
        if(path==='criminal'&&s.age>=18&&s.age%5===0&&s.actionsRemaining>0&&!s.prison){
          const crime=c.crimes.find(cr=>checkCrimeEligibility(s,cr).eligible);
          if(crime){const attempt=commitCrimeSidegig(s,crime.id,c,0,rng);if(attempt.state!==s){s=attempt.state;results.crimeAttempts++;entered=true;if(attempt.success)results.crimeSuccesses++;}}
        }
        if(path==='business'&&s.age>=18&&getBusinessTierFromJobId(s.currentJobId)>0&&!s.ownedVenues?.some(v=>v.companyOwned)){
          const offer=getVenuePurchaseOffer(s,'spaceport_cantina',c);
          if(offer.allowed){const before=s,oldPersonal=getAnnualVenueAndDroidEconomy(s,c).venueIncome;
            const bought=acquireVenueBusiness(s,'spaceport_cantina',c);assert.notEqual(bought.state,s,label+' company deed');s=bought.state;
            assert.equal(s.credits,before.credits,label+' corporate deed leaves household credits unchanged');assert.ok(before.businessEmpire&&s.businessEmpire,label+' actual company');assert.equal(treasuryOf(s.businessEmpire).cash,treasuryOf(before.businessEmpire).cash-offer.cost,label+' disclosed corporate deed price');assert.equal(s.actionsRemaining,before.actionsRemaining,label+' deed no AP');assert.equal(s.currentJobId,before.currentJobId,label+' no fake promotion');
            assert.equal(acquireVenueBusiness(s,'spaceport_cantina',c).state,s,label+' duplicate deed prevented');
            const company=computeBusinessEmpireSnapshot(s,c);assert.ok(company.venueCount>=1&&company.annualVenueNetProfit>0,label+' actual company proceeds');
            assert.equal(getAnnualVenueAndDroidEconomy(s,c).venueIncome,oldPersonal,label+' company receipt not a personal asset payout');
            results.venuePurchases++;results.venueDuplicateChecks++;results.venueRevenueChecks++;
          }
        }
        const actual=track(getJobById(c,s.currentJobId,s));
        if(actual){results.trackYears[actual]=(results.trackYears[actual]??0)+1;}
        if(actual===path||path==='political'&&s.electionState?.heldOffice){
          entered=true;results.acceptedRoles[path]=(results.acceptedRoles[path]??0)+1;
        }
      }else if(!definitive&&s.age>=16&&!s.currentJobId&&!s.prison&&!s.pendingEventId){
        for(const job of getJobsForEra(c,s.eraId,s.factionId,s).filter(j=>j.rankTier===1)){
          const hired=applyForJob(s,job.id,c);
          if(hired.success){s=hired.state;break;}
        }
      }
      for(const prefix of ['school-focus','school-apprentice','school-graduation','profession-case','household-budget','household-mentor']){
        const scene=lifePathStories(s,c).find(x=>x.id.startsWith(prefix));
        const choice=scene?.choices.find(x=>!x.lock);
        if(choice)s=choice.run();
      }
      const offered=sagaStories(s,c).filter(x=>!x.id.startsWith('career-network-')&&!x.id.startsWith('service-reunion-')).map(x=>x.id);
      for(const id of offered){
        const scene=sagaStories(s,c).find(x=>x.id===id);
        const choices=scene?.choices.filter(x=>!x.lock)??[];
        if(!choices.length)continue;
        const picked=choices[(i+s.age)%choices.length];
        const prior=s;
        s=picked.run();
        assert.notEqual(s,prior,label+' '+id);
        assert.equal(s.credits,prior.credits,label+' no involuntary fee');
        assert.ok(!sagaStories(s,c).some(x=>x.id===id),label+' one decision per chapter');
        const key=id.replace(/^(saga-career-(?:training|review|senior|retirement|recovery)).*$/,'$1').replace(/^saga-heir-.*/,'saga-heir');
        results.sagaChoices[key]=(results.sagaChoices[key]??0)+1;
      }
      for(const id of directorStories(s,c).map(x=>x.id)){
        const scene=directorStories(s,c).find(x=>x.id===id);
        const choices=scene?.choices.filter(x=>!x.lock)??[];
        if(!scene||!choices.length)continue;
        const prior=s;
        const selected=choices[(i+s.age)%choices.length];
        s=selected.run();
        assert.notEqual(s,prior,label+' director '+id);
        assert.equal(s.credits,prior.credits-(selected.id==='relief'?120:0),label+' exact disclosed contribution only');
        assert.ok(s.actionsRemaining>=prior.actionsRemaining-1,label+' at most 1 AP');
        assert.ok(!directorStories(s,c).some(x=>x.id===id),label+' no duplicate story chapter');
        const b=directorBook(s);
        const arc=b.arcs.find(a=>a.chapters.at(-1)?.year===s.currentYear&&id===directorStoryId({...a,chapters:a.chapters.slice(0,-1)}));
        if(arc){
          const chapter=arc.chapters.at(-1);
          assert.equal(resolveDirectorChoice(s,c,arc.id,s.currentYear,arc.chapters.length-1,selected.id),s,label+' stale director ticket');
          results.directorChoices[arc.seedId]=(results.directorChoices[arc.seedId]??0)+1;
          results.directorOutcomes[chapter.outcome]=(results.directorOutcomes[chapter.outcome]??0)+1;
          if(arc.closed)results.directorCompleted++;
          if(arc.origin?.threadId)results.directorHistory++;
          if(s.age<18){results.directorMinor++;assert.equal(s.promotionMerit??0,prior.promotionMerit??0,label+' age-locked merit');assert.deepEqual(s.factionRep,prior.factionRep,label+' age-locked political standing');}
        }
        assert.ok(b.arcs.length<=48&&b.seen.length<=256&&b.arcs.every(a=>a.chapters.length<=3),label+' bounded director archive');
      }
      for(const id of peopleStories(s,c).map(x=>x.id)){
        const scene=peopleStories(s,c).find(x=>x.id===id);
        const opts=scene?.choices.filter(o=>!o.lock)??[];
        if(!opts.length)continue;
        const selected=opts[(i+s.age)%opts.length],before=s;
        s=selected.run();
        assert.notEqual(s,before,label+' people '+id);
        assert.equal(s.credits,before.credits,label+' no unrequested payment');
        assert.ok(s.actionsRemaining>=before.actionsRemaining-1,label+' at most one AP');
        if(id.startsWith('people-circle-'))assert.equal(resolveCircleNotice(s,id.slice('people-circle-'.length),selected.id),s,label+' one reply per notice');
        if(id.startsWith('people-talk-'))assert.equal(talkToPerson(s,id.slice('people-talk-'.length),s.currentYear,selected.id),s,label+' one conversation per person per year');
        results.peopleReplies++;results.peopleChoices[selected.id]=(results.peopleChoices[selected.id]??0)+1;
        if(s.age<18){results.peopleMinorReplies++;assert.equal(s.promotionMerit??0,before.promotionMerit??0,label+' no professional advancement for minor');assert.deepEqual(s.factionRep,before.factionRep,label+' no political rewards for minor');}
      }
      if(multi) {
        // Exercise each new 9.6 system using the same displayed choice callbacks
        // used by My Life, not a fabricated contact or a direct state mutation.
        for(const [provider,counter] of [[unwrittenStories,'livingEchoes'],[careerNetworkStories,'careerStories'],[familyRealismStories,'familyAgreements']]){
          const ids=provider(s,c).map(story=>story.id);
          for(const id of ids){
            const story=provider(s,c).find(st=>st.id===id);
            const options=story?.choices.filter(ch=>!ch.lock)??[];
            if(!options.length)continue;
            const choice=options[(i+gen+s.age)%options.length],before=s;
            const next=choice.run();
            assert.notEqual(next,before,label+' actual new story response '+id);
            assert.equal(next.currentYear,before.currentYear,label+' decision does not advance year');
            assert.ok(Number.isFinite(next.credits)&&next.actionsRemaining>=0,label+' finite costs');
            if(counter!=='careerStories')assert.equal(next.credits,before.credits,label+' free family/living consequence decision');
            if(id.startsWith('service-reunion'))results.serviceReunions++;
            if(counter==='livingEchoes'&&story.title.includes('family record'))results.inheritedEchoes++;
            results[counter]++;
            s=next;
            assert.ok(!provider(s,c).some(st=>st.id===id),label+' one response per annual story');
          }
        }
        // Profession certificates require real field work and duty proof;
        // simulate duty scores using engine outcome entry point, not pretend
        // that this is a human browser minigame playthrough.
        if(s.currentJobId&&s.age>=18&&s.age%3===0&&!lifeDecisionBusy(s)){
          const job=getJobById(c,s.currentJobId,s);
          const panel=getProfessionMastery(s,c);
          if(job&&panel&&panel.grade!=='distinguished'){
            const op=getAvailableJobOperations(s,c).find(o=>o.riskTier==='routine');
            if(op&&s.actionsRemaining>0&&(!panel.fieldProofs.length||panel.grade==='certified')){
              const r=executeJobOperation(s,op.id,c,rng);
              if(r.success){s=r.state;if(r.passed)results.fieldProofs++;}
            }
            const game=getMinigamesForJob(job,c).find(g=>!panel.dutyProofs.includes(g.type))??getMinigamesForJob(job,c)[0];
            if(s.alive&&game&&s.actionsRemaining>0&&!lifeDecisionBusy(s)){
              const r=applyMinigameOutcome(s,{mode:'job',id:game.id,title:game.title,won:true,score:90+Math.floor(rng()*10)},c,rng);
              if(r.success){s=r.state;results.dutyProofs++;}
            }
            const now=getProfessionMastery(s,c);
            if(now&&now.missing.length===0&&now.cases.length){
              const before=s;const choice=now.cases.find(ch=>ch.check.passed)??now.cases[0];
              const r=resolveProfessionMastery(s,c,job.id,s.currentYear,choice.id);
              assert.ok(r.success,label+' actual qualified review');s=r.state;results.professionalReviews++;
              assert.equal(s.credits,before.credits,label+' professional review never changes credits');
              assert.equal(s.actionsRemaining,before.actionsRemaining-1,label+' review exactly one AP');
              assert.equal(s.currentJobId,before.currentJobId,label+' credential never grants promotion');
              assert.equal(resolveProfessionMastery(s,c,job.id,s.currentYear,choice.id).state,s,label+' no duplicate review');
              if(r.passed)results.qualifications++;
            }
          }
        }
        assert.equal(careerNetwork(s).owner,s.id,label+' employer record owner');
        if(s.unwrittenPaths)assert.equal(s.unwrittenPaths.owner,s.id,label+' living consequence book owner');
      }
      // The local institutions are independent of story RNG and keep developing across years.
      if(s.age>=16&&s.age%4===0){
        const view=settlementView(s,c);
        const available=view?.choices.filter(o=>!o.lock&&['start','volunteer','fund'].includes(o.ticket.action))??[];
        const option=available[(i+Math.floor(s.age/4))%Math.max(1,available.length)];
        if(option){const prior=s;const n=actSettlement(s,c,option.ticket);assert.notEqual(n,prior,label+' settlement choice');
          assert.equal(n.credits,prior.credits-option.credits,label+' exact settlement credits');
          assert.equal(n.actionsRemaining,prior.actionsRemaining-(prior.sandboxRules?.unlimitedActions?0:option.ap),label+' exact settlement AP');
          assert.equal(actSettlement(n,c,option.ticket),n,label+' duplicate settlement action');
          s=n;results.settlementActions++;results.settlementCredits+=option.credits;
        }
      }
      const sb=settlementBook(s,c);assert.equal(sb.owner,s.id,label+' world owner');assert.ok(Object.keys(sb.worlds).length<=MAX_WORLDS,label+' bounded world records');
      for(const w of Object.values(sb.worlds)){
        assert.ok(w.history.length<=6&&w.lastYear<=s.currentYear,label+' bounded settlement history');
        for(const k of institutionKinds)assert.ok(w.metrics[k]>=0&&w.metrics[k]<=100&&w.improvements[k]>=0&&w.improvements[k]<=3,label+' bounded institution');
        if(w.project)assert.ok(w.project.progress>=0&&w.project.progress<100,label+' project completes only at annual settlement');
        const bonus=settlementEconomy(s,w.planet);assert.ok(bonus.pay<=8&&bonus.cost>=-8&&bonus.business<=8&&bonus.cargo>=-6,label+' bounded economy benefits');
        results.settlementWorldYears++;
        if(w.migration?.year===s.currentYear)results.settlementMigrationMoves+=w.migration.arrivals;
      }
      results.settlementYearChecks++;
      const peopleBook=socialBook(s);
      assert.equal(peopleBook.owner,s.id,label+' social graph owner');
      assert.ok(peopleBook.edges.length<=48&&peopleBook.notices.length<=3,label+' bounded social graph');
      const degree=new Map();
      for(const edge of peopleBook.edges.filter(e=>!e.closed)){
        degree.set(edge.a,(degree.get(edge.a)??0)+1);degree.set(edge.b,(degree.get(edge.b)??0)+1);
        assert.ok(edge.history.length<=9,label+' bounded edge history');
        const a=s.relationships.find(p=>identityFor(p).key===edge.a),b=s.relationships.find(p=>identityFor(p).key===edge.b);
        if(edge.kind==='romance'&&a&&b){assert.ok(a.age>=18&&b.age>=18,label+' adults only');assert.ok(a.speciesId!=='droid'&&b.speciesId!=='droid',label+' no droid romance');}
      }
      assert.ok([...degree.values()].every(n=>n<=4),label+' bounded degree');
      const b=sagaBook(s);
      assert.equal(b.owner,s.id,label+' archive owner');
      assert.ok(b.threads.length<=5&&b.inheritance.length<=4,label+' bounded chapters');
      for(const t of b.threads)assert.ok(t.chapters.length<=3,label+' bounded storyline');
    }
    if (!galaxyAlive && s.age % 20 === 16) {
      const restored = migrateCharacterState(JSON.parse(JSON.stringify(s)));
      assert.deepEqual(personalMail(restored,c).map(l => l.key), personalMail(s,c).map(l => l.key),label);
      assert.deepEqual(JSON.parse(JSON.stringify(book(restored))), JSON.parse(JSON.stringify(book(s))),label);
      s = restored;
      results.restores++;
    }
    if(!s.alive)break;
    if(definitive&&(s.pendingEventId||s.pendingTransitionId||s.pendingCareerMilestoneId||s.electionState?.pendingResolution||s.pendingTurningPoint)){assert.ok(++interrupted<20,label+' repeated interruption');continue;}
    // Actual pending mobility must finish within its recorded year. No such
    // passage is manufactured by this harness; settle only a real open episode.
    if(s.frontier?.pendingTransit){
      const view=getActiveHyperspaceEncounterView(s,c),choice=view?.choices.find(o=>o.canAfford);
      assert.ok(choice,label+' actual affordable transit decision');
      const result=resolveHyperspaceEncounter(s,choice.ticket,c,rng);
      assert.ok(result.success,label+' transit decision completed');s=result.state;
    }
    if(s.worldStory?.pendingArrival){
      const result=resolveCurrentWorldArrivalChoice(s,'arrival_continue',c,rng);
      assert.ok(result.success,label+' neutral arrival completed');s=result.state;
    }
    if(!s.alive)break;
    interrupted=0;
    const next = ageUpYear(s,c,rng);
    assert.equal(next.age,s.age+1,label);
    assert.ok(next.age <= next.lifespanMax && Object.values(next.stats).every(Number.isFinite),label+' '+JSON.stringify({generation:s.generation,age:next.age,lifeSpan:next.lifespanMax,species:s.speciesId,alive:next.alive,stats:next.stats}));
    if(next.regionalCauses){
      const ledger=next.regionalCauses,prior=s.regionalCauses;
      assert.equal(ledger.owner,next.id,label+' causal ledger owner');
      assert.equal(ledger.route,next.timeline?.id??next.id,label+' causal ledger route');
      assert.ok(ledger.throughYear<=next.currentYear,label+' no future causal settlement');
      assert.ok(ledger.records.length<=REGIONAL_RECORD_LIMIT&&ledger.effects.length<=REGIONAL_EFFECT_LIMIT,label+' bounded causal records/effects');
      const keys=new Set(ledger.records.map(r=>r.key));assert.equal(keys.size,ledger.records.length,label+' unique causal identities');
      assert.ok(ledger.effects.every(e=>keys.has(JSON.stringify([e.causeId,e.planet]))&&e.year<=next.currentYear),label+' causal effects tied to actual source record');
      const priorKeys=new Set(prior?.records.map(r=>r.key)??[]),priorEffects=new Set(prior?.effects.map(e=>e.id)??[]);
      const created=ledger.records.filter(r=>!priorKeys.has(r.key)).length;
      results.causalLedgerYears++;results.causalNoNewSourceYears+=Number(created===0);
      results.causalRecordsObserved+=created;results.causalEffectsObserved+=ledger.effects.filter(e=>!priorEffects.has(e.id)).length;
      results.causalRecordCapYears+=Number(ledger.records.length===REGIONAL_RECORD_LIMIT);
      results.causalEffectCapYears+=Number(ledger.effects.length===REGIONAL_EFFECT_LIMIT);
    }
    if(auditJournal){
      if(auditSaveDir&&i%6===0&&[45,60].includes(s.age))fs.writeFileSync(auditSaveDir+'/'+difficulty+'-'+i+'-'+s.age+'.json',JSON.stringify(s));
      if(auditYearly)fs.appendFileSync(auditYearly,JSON.stringify({i,age:next.age,year:next.currentYear,era:next.eraId,opening:s.credits,closing:next.credits,job:s.currentJobId,nextJob:next.currentJobId,housing:s.housingTierId,planet:s.currentPlanetId,alive:next.alive,health:next.stats.health,loans:next.debtState?.activeLoans,lines:next.lastBudget?.receipt?.lines,chronicle:next.chronicle.filter(x=>x.year===next.currentYear).slice(0,12),history:next.careerHistory.slice(0,4)})+'\n');
      const receipt=next.lastBudget?.receipt,cents=x=>Math.round(x*100),source=id=>receipt?.lines.filter(l=>l.sourceId===id).reduce((n,l)=>n+l.amount,0)??0;
      audit.years++;audit.maxCash=Math.max(audit.maxCash,next.credits,s.credits);audit.minCash=Math.min(audit.minCash,next.credits,s.credits);audit.negativeYears+=Number(next.credits<0);
      if(receipt?.year===next.currentYear){
        audit.receipts++;audit.receiptsRevised+=Number(receipt.revised);
        const sum=receipt.lines.reduce((n,l)=>n+cents(l.amount),0);
        if(receipt.ownerId!==s.id||cents(receipt.openingCredits)!==cents(s.credits)||cents(receipt.closingCredits)!==cents(next.credits)||sum!==cents(receipt.closingCredits)-cents(receipt.openingCredits))audit.anomalies.push({kind:'annual-receipt-reconcile',year:next.currentYear,age:next.age,opening:s.credits,receiptOpening:receipt.openingCredits,closing:next.credits,receiptClosing:receipt.closingCredits,sum,owner:receipt.ownerId,stateOwner:s.id});
        audit.annualSalary+=source('salary');audit.annualPension+=source('pension');audit.annualPropertyNet+=source('property-net');audit.annualCompanyDividends+=source('business-dividend');audit.annualPassiveContribution-=source('difficulty-passive-contribution');audit.annualWealthContribution-=source('difficulty-wealth-contribution');audit.annualLiving-=source('living-cost');
      }else{audit.missingReceipts++;if(next.alive)audit.anomalies.push({kind:'missing-live-annual-receipt',year:next.currentYear,age:next.age});}
      const job=getJobById(c,s.currentJobId,s),actualRank=job?.rankTier??0;
      if(job&&!audit.firstJobId){audit.firstJobId=job.id;audit.firstJobAge=s.age;}
      audit.highestActualRank=Math.max(audit.highestActualRank,actualRank);audit.apexYears+=Number(actualRank>=15);
      audit.actualAppointmentChanges+=Number(s.currentJobId!==next.currentJobId);audit.allegianceTransitions+=Number(s.factionId!==next.factionId);
      audit.companyArrearsYears+=Number((next.businessEmpire?.treasury?.arrears??0)>0);
      const disruption=next.careerNetwork?.lastDisruption;if(disruption?.year===next.currentYear&&disruption.outcome==='closed')audit.careerDisruptionClosures++;
      const review=next.careerWork?.reviews?.at(-1);if(review?.year===next.currentYear){audit.careerReviewWarnings+=Number(review.status==='warning'||review.status==='probation');audit.actualDismissals+=Number(review.status==='dismissed');}
      audit.annualRecords+=Number(!!next.regionalCauses);
    }
    s = next;
    results.years++;cell.years++;
  }
  results.settlementCompleted+=Object.values(settlementBook(s,catalogs.get(s.eraId)??startCatalog).worlds).reduce((n,w)=>n+Object.values(w.improvements).reduce((a,b)=>a+b,0),0);
  results.autoForks+=ensureReactiveDivergenceState(s).autoResolvedCount??0;
  for(const e of socialBook(s).edges){results.peopleEdges[e.kind]=(results.peopleEdges[e.kind]??0)+1;results.peopleMemories+=e.history.length;if(e.kind==='romance')results.peopleRomances++;}
  for(const p of s.relationships){const b=bondFor(s,p);assert.ok(b.trust>=0&&b.trust<=100&&b.grievance>=0&&b.grievance<=100,'case '+i+' valid social trust');}
  if(multi){
    const narrative=composeLifeStory(s,catalogs.get(s.eraId));
    assert.ok(narrative.wordCount>0&&narrative.chapters.length>0,'nonempty generation novel');
    assert.ok(narrative.chapters.every(c=>c.paragraphs.length>0),'no empty chapters');
    if(gen>1)assert.ok(narrative.subtitle.includes('Generation '+gen),'novel records generation');
    results.dynastyNarratives++;
  }
  let nextHeir;
  if(ownStory&&(!multi||gen<generationLimit)&&s.relationships.some(r=>r.isChild&&r.alive!==false)){
    const child=s.relationships.find(r=>r.id===s.designatedHeirId&&r.isChild&&r.alive!==false)??s.relationships.find(r=>r.isChild&&r.alive!==false&&r.age>=6)??s.relationships.find(r=>r.isChild&&r.alive!==false);
    const eraCatalog=catalogs.get(s.eraId);
    const inherited=continueAsChild(s,child.id,eraCatalog,rng);
    assert.ok(inherited.success,'case '+i+' succession');
    let heir=inherited.state;
    assert.notEqual(heir.id,s.id,'heir is separate identity');
    assert.equal(heir.parentEntryId,s.id,'heir linked to actual parent');
    assert.equal(heir.age,child.age??0,'heir keeps actual age');
    assert.equal(heir.currentYear,s.currentYear,'no calendar reset');
    assert.equal(heir.generation,(s.generation??1)+1,'generation advances exactly once');
    assert.equal(heir.parentSummary.name,s.name,'heir preserves parent name');
    assert.equal(heir.parentSummary.diedYear,s.currentYear,'posthumous record retains actual death year');
    assert.ok(heir.alive&&!heir.pendingEventId&&!heir.pendingTransitionId&&!heir.pendingTurningPoint,'heir receives fresh decisions');
    assert.ok(Number.isFinite(heir.credits),'finite inheritance');
    assert.equal(sagaBook(heir).owner,heir.id);
    assert.equal(Object.keys(sagaBook(heir).careers).length,0,'parent career not inherited');
    assert.ok(sagaBook(heir).inheritance.length<=4);
    results.dynastyHandoffs++;
    assert.equal(directorBook(heir).owner,heir.id);
    assert.equal(directorBook(heir).arcs.length,0);
    if(directorBook(heir).inheritance)results.directorInherited++;
    assert.equal(socialBook(heir).owner,heir.id);assert.equal(socialBook(heir).notices.length,0);results.peopleInherited+=socialBook(heir).edges.length;
    for(const id of sagaStories(heir,eraCatalog).filter(t=>t.id.startsWith('saga-heir-')).map(t=>t.id)){
      const story=sagaStories(heir,eraCatalog).find(t=>t.id===id);
      if(story){const before=heir;heir=story.choices[0].run();assert.notEqual(heir,before);results.inheritedDecisions++;}
    }
    if(multi){
      // A real handoff never passes on a previous year's action tickets.
      assert.ok(!heir.careerNetwork?.interview,'heir has no pending parent interview');
      assert.ok(!heir.familyFinance,'household agreement is not inherited from the parent');
      if(heir.unwrittenPaths){
        assert.equal(heir.unwrittenPaths.owner,heir.id);
        assert.ok(heir.unwrittenPaths.echoes.every(e=>e.owner===heir.id&&e.inheritedFrom),'inherited paths retain provenance');
      }
      const restored=migrateCharacterState(JSON.parse(JSON.stringify(heir)));
      assert.equal(restored.id,heir.id,'roundtrip actual heir identity');
      assert.equal(restored.currentYear,heir.currentYear,'roundtrip heir year');
      heir=restored;results.restores++;
    }
    nextHeir=heir;
  }
  results.lives++;cell.completed++;if(entered)cell.entered++;
  results.generationLives[gen]=(results.generationLives[gen]??0)+1;
  if(multi&&gen===generationLimit)results.fullGenerationChains++;
  else if(multi&&!nextHeir){results.endedWithoutHeir++;break;}
  if(!nextHeir||gen===generationLimit)break;
  s=nextHeir;
  }
  if(auditJournal){
    audit.finalOwner=s.id;audit.terminal=s.alive===false;
    audit.finalAge=s.age;audit.finalYear=s.currentYear;audit.finalEra=s.eraId;audit.finalFaction=s.factionId;audit.finalPlanet=s.currentPlanetId;audit.finalCash=s.credits;audit.peakCredits=s.peakCredits;audit.highestHistoryTier=s.highestRankTier;audit.finalJob=s.currentJobId;audit.entered=entered;audit.alive=s.alive;audit.totalCareerHistory=s.careerHistory.length;audit.totalLoans=s.debtState?.activeLoans?.reduce((v,l)=>v+l.principalRemaining,0)??null;audit.stateBytes=Buffer.byteLength(JSON.stringify(s));
    const m=migrateCharacterState(JSON.parse(JSON.stringify(s)),false);
    if(!m||m.id!==s.id||m.credits!==s.credits||m.currentYear!==s.currentYear||m.eraId!==s.eraId||m.factionId!==s.factionId) audit.anomalies.push({kind:'terminal-save-migration',id:s.id,credits:s.credits,restoredCredits:m?.credits,year:s.currentYear,restoredYear:m?.currentYear});
    if(explicitIndices){assert.equal(audit.initialAge,0,'ordinary birth');assert.equal(audit.alive,false,'actual terminal state');assert.equal(audit.initialOwner,audit.finalOwner,'same founder');}
    fs.appendFileSync(auditJournal,JSON.stringify(audit)+'\n');
  }
  results.dynasties++;
  if (results.dynasties % 25 === 0) console.log(JSON.stringify(results));
}
Math.random=nativeRandom;
if (results.dynasties % 25) console.log(JSON.stringify(results));
if(process.argv.includes('--audit-resource')){
 const usage=process.resourceUsage();
 console.log(JSON.stringify({stage:'worker-resource',maxRSSKiB:usage.maxRSS,userCPUms:Math.round(usage.userCPUTime/1000),systemCPUms:Math.round(usage.systemCPUTime/1000),terminalFounders:results.dynasties,annualYears:results.years}));
}
