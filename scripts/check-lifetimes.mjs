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
const definitive=process.argv.includes('--definitive');
const ownStory=definitive||process.argv.includes('--own-story');
const galaxyAlive=ownStory||process.argv.includes('--galaxy-alive');
const catalogs = new Map(BASE_CATALOG.eras.map(e => [e.id, buildCatalogForEra(e.id)]));
const results = { lives: 0, dynastyHandoffs:0, inheritedDecisions:0, sagaChoices:{}, directorChoices:{},directorOutcomes:{},directorCompleted:0,directorHistory:0,directorMinor:0,directorInherited:0,autoForks:0,peopleReplies:0,peopleChoices:{},peopleEdges:{},peopleRomances:0,peopleMemories:0,peopleInherited:0,peopleMinorReplies:0, years: 0, replies: 0, conversations: 0, restores: 0, turningPoints: 0, endings: 0, contacts: 0, contactReplies: 0, contactTopics: {}, topics: {}, matrix:{}, trackYears:{}, acceptedRoles:{}, training:0,promotions:0,elections:0,businessYears:0,businessActions:0,crimeAttempts:0,crimeSuccesses:0,blockedAgeChecks:0,minorEventChoices:0,guardianTransitions:0,minorFactionChecks:0,jobAgeChecks:0,guardianObservedEvents:0,settlementActions:0,settlementCredits:0,settlementCompleted:0,settlementWorldYears:0,settlementYearChecks:0,settlementMigrationMoves:0,venuePurchases:0,venueDuplicateChecks:0,venueRevenueChecks:0 };
for (let i = start; i < start + count; i++) {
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
  }, rng);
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
    if (s.pendingCareerMilestoneId) {
      const ms = MILESTONES.find(m => m.id === s.pendingCareerMilestoneId);
      s = resolveCareerMilestone(s,ms.choices[0].id,c).state;
    }
    for (let n = 0; s.pendingEventId && n < 10; n++) {
      const event = getEventById(c,s.pendingEventId) ?? s.pendingProceduralEvent;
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
          const job=getJobById(c,res.state.currentJobId);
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
    if (!socialLock(s)) {
      if (s.age % 5 === 1 && s.age >= 6 && interrupted===0) {
        const person = s.relationships.find(r=>canVisit(r)&&!relationshipOffer(s,r,'deep_talk').lock);
        if (person) {
          const result = interactWithRelationship(s,person.id,'deep_talk',rng);
          assert.ok(result.success,label);
          assert.equal(result.state.actionsRemaining,s.actionsRemaining,label);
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
        const current=getJobById(c,s.currentJobId);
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
            const hired=applyForJob(s,job.id,c);
            if(hired.success){s=hired.state;assert.ok(s.age>=getJobMinimumAge(job),label+' hiring age');break;}
          }
          if(!s.currentJobId&&s.age>=6&&s.actionsRemaining>0){
            const focus=path==='force'?'force':path==='military'||path==='criminal'?'combat':path==='political'?'charisma':'intellect';
            const trained=trainOnce(s,c,focus,rng,0);
            if(trained.step){s=trained.state;results.training++;}
          }
        }else if(current&&s.age%2===0&&s.age>=16){
          const promotion=checkPromotionEligibility(s,c);
          const option=promotion.options.find(o=>o.eligible&&track(o.targetJob)===path);
          if(option){const p=promoteCharacter(s,c,option.targetJob.id);if(p.success){s=p.state;results.promotions++;}}
        }
        if(path==='political'&&s.age>=18&&s.age%5===0&&!s.electionState?.activeCampaign){
          const ec=getElectionCatalog(c), regime=resolveElectionRegimeMode(s.factionId,c);
          const tier=ec.tiers.find(t=>evaluateElectionTierEligibility(s,t,c).eligible);
          const planks=ec.planks.filter(p=>p.regimes.includes(regime.id)).slice(0,2).map(p=>p.id);
          if(tier&&planks.length===2){const election=declareCandidacy(s,tier.id,planks,c,rng);if(election.success){s=election.state;results.elections++;cell.elections++;entered=true;}}
        }
        if(path==='political'&&s.electionState?.activeCampaign&&s.actionsRemaining>0){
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
            assert.equal(s.credits,before.credits-offer.cost,label+' disclosed deed price');assert.equal(s.actionsRemaining,before.actionsRemaining,label+' deed no AP');assert.equal(s.currentJobId,before.currentJobId,label+' no fake promotion');
            assert.equal(acquireVenueBusiness(s,'spaceport_cantina',c).state,s,label+' duplicate deed prevented');
            const company=computeBusinessEmpireSnapshot(s,c);assert.ok(company.venueCount>=1&&company.annualVenueNetProfit>0,label+' actual company proceeds');
            assert.equal(getAnnualVenueAndDroidEconomy(s,c).venueIncome,oldPersonal,label+' company receipt not a personal asset payout');
            results.venuePurchases++;results.venueDuplicateChecks++;results.venueRevenueChecks++;
          }
        }
        const actual=track(getJobById(c,s.currentJobId));
        if(actual){results.trackYears[actual]=(results.trackYears[actual]??0)+1;}
        if(actual===path||path==='political'&&s.electionState?.heldOffice){
          entered=true;results.acceptedRoles[path]=(results.acceptedRoles[path]??0)+1;
        }
      }else if(!definitive&&s.age>=16&&!s.currentJobId&&!s.prison&&!s.pendingEventId){
        for(const job of getJobsForEra(c,s.eraId,s.factionId).filter(j=>j.rankTier===1)){
          const hired=applyForJob(s,job.id,c);
          if(hired.success){s=hired.state;break;}
        }
      }
      for(const prefix of ['school-focus','school-apprentice','school-graduation','profession-case','household-budget','household-mentor']){
        const scene=lifePathStories(s,c).find(x=>x.id.startsWith(prefix));
        const choice=scene?.choices.find(x=>!x.lock);
        if(choice)s=choice.run();
      }
      const offered=sagaStories(s,c).map(x=>x.id);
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
          if(s.age<18){results.directorMinor++;assert.equal(s.promotionMerit,prior.promotionMerit,label+' age-locked merit');assert.deepEqual(s.factionRep,prior.factionRep,label+' age-locked political standing');}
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
        if(s.age<18){results.peopleMinorReplies++;assert.equal(s.promotionMerit,before.promotionMerit,label+' no professional advancement for minor');assert.deepEqual(s.factionRep,before.factionRep,label+' no political rewards for minor');}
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
    if(definitive&&(s.pendingEventId||s.pendingTransitionId||s.pendingCareerMilestoneId||s.electionState?.pendingResolution)){assert.ok(++interrupted<20,label+' repeated interruption');continue;}
    interrupted=0;
    const next = ageUpYear(s,c,rng);
    assert.equal(next.age,s.age+1,label);
    assert.ok(next.age <= next.lifespanMax && Object.values(next.stats).every(Number.isFinite),label);
    s = next;
    results.years++;cell.years++;
  }
  results.settlementCompleted+=Object.values(settlementBook(s,catalogs.get(s.eraId)??startCatalog).worlds).reduce((n,w)=>n+Object.values(w.improvements).reduce((a,b)=>a+b,0),0);
  results.autoForks+=ensureReactiveDivergenceState(s).autoResolvedCount??0;
  for(const e of socialBook(s).edges){results.peopleEdges[e.kind]=(results.peopleEdges[e.kind]??0)+1;results.peopleMemories+=e.history.length;if(e.kind==='romance')results.peopleRomances++;}
  for(const p of s.relationships){const b=bondFor(s,p);assert.ok(b.trust>=0&&b.trust<=100&&b.grievance>=0&&b.grievance<=100,'case '+i+' valid social trust');}
  if(ownStory&&s.relationships.some(r=>r.isChild&&r.alive!==false)){
    const child=s.relationships.find(r=>r.isChild&&r.alive!==false&&r.age>=6)??s.relationships.find(r=>r.isChild&&r.alive!==false);
    const eraCatalog=catalogs.get(s.eraId);
    const inherited=continueAsChild(s,child.id,eraCatalog,rng);
    assert.ok(inherited.success,'case '+i+' succession');
    let heir=inherited.state;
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
  }
  results.lives++;cell.completed++;if(entered)cell.entered++;
  if (results.lives % 25 === 0) console.log(JSON.stringify(results));
}
if (results.lives % 25) console.log(JSON.stringify(results));
