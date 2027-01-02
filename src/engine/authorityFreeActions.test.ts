import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter } from './engine';
import { WORKPLACE_ARCS, meetWorkplaceTeam, startWorkplaceArc, resolveWorkplaceArcChoice, claimWorkplaceConsequence, performWorkplaceAction, getLocalWorkplaceRoster } from './workplaceStories';
import { ensureWorkplaceState, type WorkplaceChoiceId } from './workplaceStories';
import { triggerCourtMartialNotice, resolveCourtMartialAppeal } from './recoveryArcs';
import { executeSenatePolicyWarTactic } from './districtAndSenateOps';
import { answerErrand } from './dockside';
import { liveLegend, pitch } from './legends';
import { act, options } from './galaxyPulse';
import { executeRegimeDecree } from './household/property';
import {withFixtureCurrentAppointment} from '../testing/careerProofFixture';
import {buildReplayLaunchOptions} from './replay/setup';
import {getSovereigntyStatecraftOptions,executeSovereigntyStatecraftAction} from './sovereigntyActions';
import {getSovereignTreasuryView} from './sovereignScenario/treasury';
import { contacts } from './letters';
import { dispatch, loads, quote } from './freight';
import type { CharacterState } from './types';

const catalog=buildCatalogForEra('clone_wars');
function make():CharacterState{
  const s=createCharacter(catalog,{name:'Free action test',eraId:'clone_wars',factionId:'galactic_republic',speciesId:'human',homeworld:'Coruscant',startingAge:30,livingGalaxy:true},()=>.5);
  const job=catalog.jobs.find(j=>j.id==='cw_rep_naval_captain')!;
  assert.ok(job);
  return {...s,currentJobId:job.id,highestRankTier:job.rankTier,actionsRemaining:0,credits:0,relationships:[{id:'pal',name:'Lee',age:42,alive:true,role:'Friend',species:'human',affinity:85}]};
}
test('all eighteen workplace story branches remain genuinely free at zero AP and credits, and claim once',()=>{
  const appointment=withFixtureCurrentAppointment({...make(),actionsRemaining:1,credits:1000},catalog);
  const s={...appointment,actionsRemaining:0,credits:0};
  const met=meetWorkplaceTeam(s,catalog);
  assert.equal(met.success,true,met.message);
  const roster=getLocalWorkplaceRoster(met.state,catalog);
  assert.equal(roster.teamCount,3);
  assert.equal(new Set([roster.boss?.id,roster.coworker?.id,roster.rival?.id]).size,3);
  assert.ok([roster.boss,roster.coworker,roster.rival].every(person=>person?.currentPlanetId===s.currentPlanetId&&person.workplaceEmployer===s.careerNetwork?.active?.id));
  assert.equal(met.state.credits,0);
  assert.equal(met.state.actionsRemaining,0);
  assert.equal(performWorkplaceAction(met.state,catalog,'back_team').success,false);
  const arcIds=Object.keys(WORKPLACE_ARCS) as (keyof typeof WORKPLACE_ARCS)[];
  let choices=0;
  for (const id of arcIds){
    const state={...met.state,workplace:{...ensureWorkplaceState(met.state),activeArc:null,completedArcIds:arcIds.filter(other=>other!==id)}};
    const opened=startWorkplaceArc(state,catalog);
    assert.equal(opened.success,true,id);
    assert.equal(opened.state.credits,0);
    assert.equal(opened.state.actionsRemaining,0);
    for(const choice of Object.keys(WORKPLACE_ARCS[id].choices) as WorkplaceChoiceId[]){
      choices++;
      const decided=resolveWorkplaceArcChoice(opened.state,catalog,choice);
      assert.equal(decided.success,true,id+' '+choice);
      assert.equal(decided.state.credits,0);
      assert.equal(decided.state.actionsRemaining,0);
      const nextYear={...decided.state,age:s.age+1,currentYear:s.currentYear+1};
      const result=claimWorkplaceConsequence(nextYear,catalog);
      assert.equal(result.success,true);
      assert.ok(result.state.credits>=0);
      assert.equal(result.state.actionsRemaining,0);
      assert.equal(claimWorkplaceConsequence(result.state,catalog).success,false);
    }
  }
  assert.equal(choices,18);
});
test('personal court-martial defense has no fee or AP but losing the appeal incurs the stated fine',()=>{
  const s={...make(),credits:100000};
  const pending=triggerCourtMartialNotice(s,catalog,'Test summons');
  assert.ok(pending.pendingCourtMartial);
  const won=resolveCourtMartialAppeal(pending,'personal_defense',catalog,()=>0);
  assert.equal(won.overturned,true);
  assert.equal(won.state.credits,pending.credits);
  assert.equal(won.state.actionsRemaining,0);
  const lost=resolveCourtMartialAppeal(pending,'personal_defense',catalog,()=>.999);
  assert.equal(lost.overturned,false);
  assert.equal(lost.state.credits,pending.credits-Math.round(pending.pendingCourtMartial!.penaltyCredits*.75));
  assert.equal(lost.state.actionsRemaining,0);
});
test('credit-free Senate address spends one AP, not credits; unlimited sandbox spends neither',()=>{
  const s=make();
  assert.equal(executeSenatePolicyWarTactic(s,catalog,'public_floor_speech').state,s);
  const next=executeSenatePolicyWarTactic({...s,actionsRemaining:1},catalog,'public_floor_speech');
  assert.equal(next.success,true,next.message);
  assert.equal(next.state.actionsRemaining,0);
  assert.equal(next.state.credits,0);
  const sandbox=executeSenatePolicyWarTactic({...s,sandboxRules:{...s.sandboxRules,unlimitedActions:true}},catalog,'public_floor_speech');
  assert.equal(sandbox.success,true,sandbox.message);
  assert.equal(sandbox.state.credits,0);
  assert.equal(sandbox.state.actionsRemaining,0);
});
test('free legacy conversation and declining an inherited promise work with no AP or credits',()=>{
  const s=make();
  const person=contacts(s).find(p=>p.id==='pal')!;
  assert.ok(person);
  const next=liveLegend(s,{kind:'start',id:'pal',dream:pitch(s,person),opening:'listen'});
  assert.notEqual(next,s);
  assert.equal(next.credits,0);
  assert.equal(next.actionsRemaining,0);
  const errand={parent:'Parent',name:'Lee',id:'pal',text:'An appointment',year:s.currentYear-1};
  const withPromise={...s,dock:{...s.dock,errand}};
  const refused=answerErrand(withPromise,'refuse');
  assert.notEqual(refused,withPromise);
  assert.equal(refused.credits,0);
  assert.equal(refused.actionsRemaining,0);
  assert.equal(answerErrand(refused,'refuse'),refused);
});
test('guild-funded relief spends exactly one AP and no credits',()=>{
  const blocked={...make(),currentPlanetId:'coruscant',actionsRemaining:1};
  assert.match(quote(blocked,catalog,'tatooine',loads[0])!.blocked,/actual regional blockade/);
  assert.equal(dispatch(blocked,catalog,'tatooine',loads[0],'relief'),blocked);
  // The initial authored Coruscant blockade closes the route even for guild aid.
  // Isolate the credit-free AP contract on a genuinely open route.
  const s={...blocked,livingGalaxy5:undefined};
  assert.equal(quote(s,catalog,'tatooine',loads[0])!.blocked,'');
  const sent=dispatch(s,catalog,'tatooine',loads[0],'relief');
  assert.notEqual(sent,s);
  assert.equal(sent.credits,0);
  assert.equal(sent.actionsRemaining,0);
  assert.equal(sent.winds!.manifest!.owner,s.id);
  assert.equal(sent.winds!.manifest!.cost,0);
  assert.equal(sent.winds!.manifest!.paidNow,0);
  assert.equal(sent.winds!.manifest!.mode,'relief');
  assert.equal(dispatch(sent,catalog,'tatooine',loads[0],'relief'),sent);
});

test('sandbox AP waiver preserves explicit Galaxy Pulse prices and real public appropriations without personal cash or AP',()=>{
  const s={...make(),credits:1000,sandboxRules:{...make().sandboxRules,unlimitedActions:true}};
  const move=options(s,catalog).find(m=>m.id==='seat');
  assert.ok(move);
  assert.equal(move.cost,240);
  const next=act(s,catalog,move.id);
  assert.notEqual(next,s);
  assert.equal(next.actionsRemaining,0);
  assert.equal(next.credits,760);
  const c=buildCatalogForEra('reign_of_empire');
  const opts=buildReplayLaunchOptions('sovereign_emperor',11602,'standard','Sandbox public QA',{situation:'established'})!;
  const ruler=createCharacter(c,opts);
  const sovereign={...ruler,credits:-6000,actionsRemaining:0,sandboxRules:{...ruler.sandboxRules,unlimitedActions:true}};
  const terms=getSovereigntyStatecraftOptions(sovereign,c).find(q=>q.id==='convene_sector_assembly')!;
  assert.ok(terms.unlocked,terms.lockReason??'');
  const opening=getSovereignTreasuryView(sovereign,c)!.cash;
  const decree=executeSovereigntyStatecraftAction(sovereign,terms.id,c,()=>0,terms.signature);
  assert.ok(decree.success,decree.message);
  assert.equal(decree.state.actionsRemaining,0);
  assert.equal(decree.state.credits,-6000,'the actual appropriation never draws from household cash');
  assert.equal(getSovereignTreasuryView(decree.state,c)!.cash,opening-terms.publicCostCredits);
  assert.equal(executeSovereigntyStatecraftAction(decree.state,terms.id,c,()=>0).state,decree.state);
  const historic={...sovereign,currentJobId:null,careerHistory:sovereign.careerHistory.map(h=>({...h,endYear:sovereign.currentYear}))};
  assert.equal(executeRegimeDecree(historic,'siphon_sector_treasury',c,()=>.999).state,historic);
  assert.equal(executeRegimeDecree(sovereign,'siphon_sector_treasury',c,()=>.999).state,sovereign);
});
