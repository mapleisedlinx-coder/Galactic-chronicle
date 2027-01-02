// Controlled financial-boundary fixtures. Actual game factories and outcome
// resolvers; no purported naturally earned high-tier/territorial history.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {withFixtureCurrentAppointment} from '../src/testing/careerProofFixture.ts';
import {splinterInteractionQuote} from '../src/engine/divergence/splinters.ts';
import {createCharacter,applyForJob} from '../src/engine/engine.ts';
import {checkJobEligibility} from '../src/engine/simulation/employment.ts';
import {createTacticalShowdownSession,resolveTacticalShowdownRound,applyTacticalShowdownOutcome,TACTICAL_SHOWDOWN_MOVES} from '../src/engine/forgeAndShowdowns.ts';
import {spawnDivergenceSplinter,interactWithDivergenceSplinter} from '../src/engine/divergence/splinters.ts';
import {ensureReactiveDivergenceState} from '../src/engine/divergence/threads.ts';
import {createHyperlaneConvoySession,advanceConvoyHop,commitConvoyOutcome} from '../src/engine/expansion/convoys.ts';
import {createSabaccSession,stepSabaccAction,commitSabaccOutcome,commitLiveCantinaResult} from '../src/engine/expansion/cantina.ts';
import {createKesselSabaccSession,applyKesselCheatResult} from '../src/engine/outlawsGambling.ts';
import {getEraCombatLore} from '../src/engine/eraLoreProfile.ts';
import {EXPANSION_CATALOG} from '../src/engine/galacticExpansion.ts';
import {maybeSpawnAnnualRival} from '../src/engine/expansion/rivals.ts';
import {executeRivalChapterStep} from '../src/engine/mentorshipRivals.ts';
import {getAvailableMilitaryDeployments,createMilitaryBattleSession,retreatFromMilitaryBattle,applyMilitaryBattleOutcome} from '../src/engine/militaryCombat.ts';
import {getUnderworldRoutesCatalog,executeSmugglingRouteAction} from '../src/engine/underworldSmuggling.ts';
import {executeUnderworldHustle} from '../src/engine/underworldRackets.ts';
export function runSignedSettlementChecks(){
const c=buildCatalogForEra('clone_wars');
const nativeRandom=Math.random;
const make=(credits=-741.25,seed=112051)=>({...createCharacter(c,{name:'Finance boundary',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',homeworld:'Coruscant',startingAge:30},makeSeededRng(seed)),credits});
const rows=[];
const entry=(id,s,next,expected,detail)=>{
 rows.push({id,opening:s.credits,closing:next.credits,expected,phantom:next.credits-expected,detail});
 assert.equal(next.credits,expected,id+' signed settlement');
};
try{
 let s=make(),session=createTacticalShowdownSession(s,'senate');
 const enemy=TACTICAL_SHOWDOWN_MOVES.senate[0],player=TACTICAL_SHOWDOWN_MOVES.senate.find(m=>m.id===enemy.beats);
 while(!session.finished)session=resolveTacticalShowdownRound(session,player.id,()=>0);
 assert.equal(session.won,false);const showdown=applyTacticalShowdownOutcome(s,session);
 assert.equal(showdown.creditsDelta,0);entry('tactical-showdown actual loss',s,showdown.state,s.credits,{stake:session.stakeCredits,engineReportedDelta:showdown.creditsDelta,rounds:session.roundLog.length,summary:showdown.summary});
 // The existing limited-loss behavior still applies to genuinely available cash.
 let positive=make(50),losing=createTacticalShowdownSession(positive,'senate');
 while(!losing.finished)losing=resolveTacticalShowdownRound(losing,player.id,()=>0);
 assert.equal(losing.won,false);const bounded=applyTacticalShowdownOutcome(positive,losing);assert.equal(bounded.creditsDelta,-50);assert.equal(bounded.state.credits,0);
 s=make();const role=c.jobs.find(j=>j.rankTier===6&&j.faction==='galactic_republic'&&!j.civilianInstitution);assert.ok(role);
 s=withFixtureCurrentAppointment({...s,currentJobId:role.id,highestRankTier:role.rankTier,actionsRemaining:2},c);
 const splinters=spawnDivergenceSplinter(s,c,{threadId:'rim_independence',homeworldId:s.currentPlanetId,foundingCause:'Controlled actual local source factory',posture:'contested'});
 s={...s,divergenceEngine:{...ensureReactiveDivergenceState(s),splinters}};
 const q=splinterInteractionQuote(s,c,splinters[0].id,'contain');assert.ok(q.eligible,q.reason);assert.equal(q.cost,0);
 const contain=interactWithDivergenceSplinter(s,c,splinters[0].id,'contain',q.signature);assert.ok(contain.success,contain.message);assert.equal(contain.state.actionsRemaining,s.actionsRemaining-1);
 entry('divergence actual contain/no cost',s,contain.state,s.credits,{message:contain.message});
 s=make(360);Math.random=()=>0;let convoy=createHyperlaneConvoySession(s,c,'corellian_run',2,'none');assert.ok(convoy);assert.equal(convoy.cargoInvestment,s.credits);
 for(let j=0;j<20&&!convoy.completed;j++)convoy=advanceConvoyHop(convoy,s,'standard');
 assert.ok(convoy.completed);const convoyResult=commitConvoyOutcome(s,convoy);
 entry('affordable convoy actual adverse settlement',s,convoyResult.state,s.credits+convoy.netProfit,{net:convoy.netProfit,outlay:convoy.cargoInvestment,closingHull:convoy.hullIntegrity});
 const stake=EXPANSION_CATALOG.sabaccStakes[0];s=make(stake.wager);
 const legacy=stepSabaccAction(createSabaccSession(stake.id),'cheat',s.stats.charisma);assert.equal(legacy.outcome,'caught');
 const legacyResult=commitSabaccOutcome(s,legacy);
 entry('legacy Sabacc actual caught fine',s,legacyResult.state,s.credits+legacy.payoutDelta,{wager:legacy.wager,payout:legacy.payoutDelta});
 let live=createKesselSabaccSession(stake.id,stake.wager,getEraCombatLore(s.eraId,s.factionId),4,()=>.5);
 for(let j=0;j<4&&live.phase!=='match_over';j++)live=applyKesselCheatResult(live,'double_draw',false,{family:'sand'},()=>.5);
 assert.equal(live.outcome,'caught');
 const liveResult=commitLiveCantinaResult(s,{payoutDelta:live.payoutDelta,won:false,caught:true,title:'Kessel result',summary:live.statusMessage});
 entry('live Kessel actual caught fine',s,liveResult.state,s.credits+live.payoutDelta,{wager:live.wager,payout:live.payoutDelta});
 s=make();s={...s,galactic_heat:70};const rival=maybeSpawnAnnualRival(s,c,()=>0).newRival;assert.ok(rival);
 s={...s,rivals:[rival]};const rivalry=executeRivalChapterStep(s,rival.id,'counter_sabotage',()=>0);assert.ok(rivalry.success);
 assert.ok(rivalry.message.includes('-550 cr'));const expected=s.credits-550;
 entry('generated rival chapter actual',s,rivalry.state,expected,{message:rivalry.message,threat:rival.threatLevel});
 s=make();const jobs=c.jobs.filter(j=>j.rankTier===1&&j.faction==='galactic_republic'&&/trooper|soldier|pilot|militia|infantry|security/i.test(j.title));
 const hire=jobs.map(j=>({j,result:checkJobEligibility(s,j,c).eligible?applyForJob(s,j.id,c):null})).find(x=>x.result?.success);
 assert.ok(hire);s=hire.result.state;
 const dep=getAvailableMilitaryDeployments(s,c,'ground')[0];assert.ok(dep);
 const battle=createMilitaryBattleSession(s,dep,c,()=>.5),retreated=retreatFromMilitaryBattle(battle),military=applyMilitaryBattleOutcome(s,retreated,c,()=>.5);
 entry('actual appointed military retreat',s,military.state,s.credits+military.summary.creditsDelta,{job:s.currentJobId,outcome:military.summary.outcome,reportedDelta:military.summary.creditsDelta});
 s=make();const route=getUnderworldRoutesCatalog(c)[0],smuggling=executeSmugglingRouteAction(s,c,route.id,'run_ghost_convoy',()=>.99);
 assert.equal(smuggling.success,false);assert.equal(smuggling.state,s);rows.push({id:'negative-balance smuggling guard',success:smuggling.success,same:smuggling.state===s,reason:smuggling.message});
 const hustle=executeUnderworldHustle(s,'hustle_customs_scrub',()=>.5);assert.equal(hustle.success,false);assert.equal(hustle.state,s);rows.push({id:'negative-balance racket hustle guard',success:hustle.success,same:hustle.state===s,reason:hustle.message});
}finally{Math.random=nativeRandom;}
return rows;
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log(JSON.stringify(runSignedSettlementChecks(),null,2));
