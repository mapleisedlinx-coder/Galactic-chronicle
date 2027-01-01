// Actual preflight red→green: debt-free decisions, exact fork callback scope,
// lawful independent institution appointment and real promotion goal.
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,applyForJob,getAvailableJobOperations,executeJobOperation,resolveEventChoice,getEventById,migrateCharacterState} from '../src/engine/engine.ts';
import {buildReplayLaunchOptions} from '../src/engine/replay/index.ts';
import {runSmartYears} from '../src/engine/annualRoutine.ts';
import {directorStories,directorBook,directorChoiceTicket,resolveDirectorChoice} from '../src/engine/storyDirector/index.ts';
import {yearAgenda,yearMomentCategory,yearSessionKey} from '../src/engine/yearAgenda.ts';
import {forkLife,present} from '../src/engine/butterfly.ts';
import {checkJobEligibility,resignFromJob} from '../src/engine/simulation/employment.ts';
import {checkPromotionEligibility,promoteCharacter} from '../src/engine/simulation/promotions.ts';
import {setPinnedTodayGoal,evaluatePinnedGoalProgress} from '../src/engine/todayDeck.ts';
import {readPromotionGoal,currentPromotionAppointment} from '../src/engine/promotionGoal.ts';
import {actualCareerStation} from '../src/engine/careerNetwork.ts';
import {resolveTurningPointChoice} from '../src/engine/dramaticPacing.ts';
import {deferPromotionReminder} from '../src/engine/simulation/promotionOffer.ts';
const oldNow=Date.now,oldRandom=Math.random;let clock=1711133000000;Date.now=()=>clock++;Math.random=makeSeededRng(113300);
function settle(s,c,rng){
 for(let j=0;j<12&&s.alive;j++){
  if(s.pendingTurningPoint){const p=s.pendingTurningPoint,r=resolveTurningPointChoice(s,p.choices[0].id,c);if(r.state===s)break;s=r.state;continue;}
  if(s.pendingPromotionOffer){s=deferPromotionReminder(s);continue;}
  if(s.pendingEventId){const e=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;let ok=false;for(const ch of [...(e?.choices??[])].sort((a,b)=>Number(/decline|avoid|observe|stay|continue/i.test(b.id))-Number(/decline|avoid|observe|stay|continue/i.test(a.id)))){const r=resolveEventChoice(s,ch.id,c,rng);if(r.success||!r.state.pendingEventId){s=r.state;ok=true;break;}}if(ok)continue;}
  break;
 }
 return s;
}
try{
 const c=buildCatalogForEra('reign_of_empire');
 let s=createCharacter(c,buildReplayLaunchOptions('survivor',987,'standard')),x=runSmartYears(s,1,c);
 assert.equal(x.yearsAdvanced,1);s=x.state;assert.ok(s.credits<0,'real low-income deficit');const beforeDecision=directorBook(s);
 // No hidden cooldown when actual mandatory decision blocks visible director.
 const offeredBefore=directorStories(s,c);if(s.pendingEventId)assert.equal(offeredBefore.length,0);
 s=settle(s,c,makeSeededRng(113301));assert.ok(s.credits<0,'signed balance persists');
 const scenes=directorStories(s,c),scene=scenes.find(x=>x.choices.some(o=>o.id==='decline'&&!o.lock));assert.ok(scene,'same-year actual eligible free director choice on negative cash');
 const decline=scene.choices.find(o=>o.id==='decline');assert.equal(decline.lock,undefined);
 const fork=forkLife(s,'slot_1',present(s),'Different route',{history:'free',difficulty:'standard',credits:100000},'qa113-fork');assert.ok(fork);assert.equal(fork.credits,s.credits,'no fork cash mint');
 assert.notEqual(yearSessionKey(fork),yearSessionKey(s),'route-scoped UI cache');
 assert.equal(decline.run(fork),fork,'stale source-fork choice rejected');
 const fresh=directorStories(fork,c).find(x=>x.title===scene.title)?.choices.find(o=>o.id==='decline'&&!o.lock);
 assert.ok(fresh,'current fork actual offer');const out=fresh.run(fork);assert.notEqual(out,fork);assert.equal(out.credits,fork.credits);assert.equal(out.actionsRemaining,fork.actionsRemaining);
 assert.equal(fresh.run(out),out,'duplicate decline denied');assert.equal(s.credits,fork.credits,'old source unchanged');
 // Same-year same-ID actual institution rehire has a new appointment scope.
 const oc=buildCatalogForEra('old_republic'),rng=makeSeededRng(113302);
 let adult=createCharacter(oc,{name:'Lawful institution worker',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:22},rng);
 const j=oc.jobs.find(j=>j.civilianInstitution&&j.rankTier===1&&j.faction!==adult.factionId&&checkJobEligibility(adult,j,oc).eligible&&j.promotionPath.nextJobId);
 assert.ok(j,'actual eligible independent resident institution role');const hired=applyForJob(adult,j.id,oc);assert.ok(hired.success,hired.message);adult=hired.state;assert.ok(actualCareerStation(adult,oc));assert.notEqual(j.faction,adult.factionId,'actual affiliation distinct from employer');
 let pinned=setPinnedTodayGoal(adult,'earn_promotion'),g=readPromotionGoal(pinned.promotionGoal,pinned);assert.ok(g?.appointment);
 const initial=evaluatePinnedGoalProgress(pinned,'earn_promotion',oc);assert.equal(initial.completed,false);
 const oldId=currentPromotionAppointment(pinned).index;
 const resign=resignFromJob(pinned,oc);assert.notEqual(resign,pinned);
 const rehire=applyForJob(resign,j.id,oc);assert.ok(rehire.success,rehire.message);pinned=rehire.state;
 assert.notEqual(currentPromotionAppointment(pinned).index,oldId);
 assert.equal(evaluatePinnedGoalProgress(pinned,'earn_promotion',oc).status,'reselect','same ID new history is not old appointment');
 pinned=setPinnedTodayGoal(pinned,'earn_promotion');assert.equal(evaluatePinnedGoalProgress(pinned,'earn_promotion',oc).completed,false);
 let earned=false,years=0,duties=0;
 for(let k=0;k<14&&pinned.alive;k++){
  pinned=settle(pinned,oc,rng);if(pinned.currentJobId!==j.id)break;
  for(let d=0;d<3&&pinned.actionsRemaining>0;d++){const op=getAvailableJobOperations(pinned,oc).find(x=>x.riskTier==='routine');if(!op)break;const r=executeJobOperation(pinned,op.id,oc,rng);if(!r.success)break;pinned=r.state;duties++;}
  const check=checkPromotionEligibility(pinned,oc),view=evaluatePinnedGoalProgress(pinned,'earn_promotion',oc);
  assert.equal(view.completed,false,'merit/eligibility is not earned promotion');
  if(check.options.some(o=>o.eligible)){
   assert.equal(view.status,'ready');const option=check.options.find(o=>o.eligible),p=promoteCharacter(pinned,oc,option.targetJob.id);assert.ok(p.success,p.message);pinned=p.state;earned=true;
   const completed=evaluatePinnedGoalProgress(pinned,'earn_promotion',oc);assert.equal(completed.completed,true);assert.equal(completed.status,'complete');const loaded=migrateCharacterState(JSON.parse(JSON.stringify(pinned)),false);assert.ok(loaded);assert.equal(evaluatePinnedGoalProgress(loaded,'earn_promotion',oc).completed,true);break;
  }
  const n=ageUpYear(pinned,oc,rng);if(n===pinned)break;pinned=n;years++;
 }
 assert.ok(earned,'actual legal progression completed goal');
 const professionMoments=yearAgenda(pinned,oc).filter(m=>m.story?.id.startsWith('director-')&&m.story?.category==='career');
 for(const m of professionMoments)assert.equal(yearMomentCategory(m),'career');
 console.log(JSON.stringify({signedFreeDecline:{balance:s.credits,oldMandatoryOffer:beforeDecision.offer?.seedId??null,currentScene:scene.title,staleForkDenied:true,duplicateDenied:true},actualInstitution:{job:j.id,personalFaction:adult.factionId,employerFaction:j.faction,actualYears:years,duties,earned,professionMoments:professionMoments.length}}));
}finally{Math.random=oldRandom;Date.now=oldNow;}
