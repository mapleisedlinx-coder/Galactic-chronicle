import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {buildCatalogForEra,jobsForEra,makeSeededRng,TRANSITIONS,MILESTONES} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,getTransitionOutcomeForCharacter,resolveEraTransition,migrateCharacterState,applyForJob,getAvailableJobOperations,executeJobOperation,getEventById,resolveEventChoice,checkEventChoiceAvailable,getAnnualEconomyBreakdown,adoptFoundling,continueAsChild} from '../src/engine/engine.ts';
import {enforceAttributeHardCaps} from '../src/engine/statGrowth.ts';
import {getGalacticDirectivesForCharacter} from '../src/engine/governance/directives.ts';
import {executeGalacticDirective} from '../src/engine/governance/executeDirective.ts';
import {getTierAuthorityProfile} from '../src/engine/governance/authority.ts';
import {actualCareerStation} from '../src/engine/careerNetwork.ts';
import {readApexProof} from '../src/engine/governance/apexProof.ts';
import {deferPromotionReminder} from '../src/engine/simulation/promotionOffer.ts';
import {acknowledgeCareerCeremony} from '../src/testing/careerProofFixture.ts';
import {planetEconomy} from '../src/engine/regions.ts';
import {getEffectivePlanetController} from '../src/engine/governance/timeline.ts';
import {forkLife,present} from '../src/engine/butterfly.ts';
const source={commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),tree:execFileSync('git',['rev-parse','HEAD^{tree}'],{encoding:'utf8'}).trim()};
const fixed=process.argv.includes('--expect-fixed');
const tr=TRANSITIONS.find(t=>t.id==='trans_36_aby_exegol'),c=buildCatalogForEra(tr.from_era,jobsForEra(tr.to_era)),seed=6;
const cents=x=>Math.round(x*100);
const brief=s=>({owner:s.id,route:s.timeline?.id??s.id,year:s.currentYear,age:s.age,era:s.eraId,planet:s.currentPlanetId,job:s.currentJobId,tenure:s.yearsInCurrentJob,credits:s.credits,ap:s.actionsRemaining,proof:readApexProof(s,c)??null,overrides:s.galacticState?.planetControlOverrides??{},power:s.galacticState?.factionPowerBalance??{},charter:s.galacticState?.activeGalacticDecrees?.[0]??null,alternate:s.galacticState?.activeAlternateEra?.id??null,mode:s.galacticState?.timelineMode,alive:s.alive});
function timed(f){const oldRandom=Math.random,oldNow=Date.now;let t=1711156000000;Math.random=makeSeededRng(seed+199);Date.now=()=>t++;try{return f()}finally{Math.random=oldRandom;Date.now=oldNow;}}
function setup(tier){
 const job=c.jobs.find(j=>j.id==='fo_fleet_admiral_t'+tier);const raw=createCharacter(c,{name:'Controlled apex current grade',eraId:tr.from_era,startingAge:30,startingYear:34,speciesId:'human',factionId:job.faction,homeworld:'Corellia',sandboxRules:{difficulty:'survival',instability:0},livingGalaxy:true},makeSeededRng(seed));
 const pre=enforceAttributeHardCaps({...raw,credits:2000000,peakCredits:2000000,stats:{...raw.stats,intellect:100,combat:100,charisma:100,health:100,morale:100},factionRep:{...raw.factionRep,[job.faction]:100},careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:raw.currentYear,endYear:raw.currentYear,yearsServed:0}]});
 const h=applyForJob(pre,job.id,c);assert.ok(h.success,h.message);assert.ok(actualCareerStation(h.state,c));assert.equal(h.state.yearsInCurrentJob,0);assert.equal(readApexProof(h.state,c),undefined);assert.equal(getTierAuthorityProfile(h.state,c).rankTier,tier);return h.state;
}
function ready(s){for(let i=0;i<10;i++){if(s.pendingPromotionOffer){s=deferPromotionReminder(s);continue;}if(s.pendingCareerMilestoneId){s=acknowledgeCareerCeremony(s,c);continue;}if(s.pendingEventId){const e=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;const choice=e?.choices.find(x=>x.id.startsWith('div_fp_canon::'))??e?.choices.filter(x=>checkEventChoiceAvailable(s,x,c,e).eligible).sort((a,b)=>(Math.max(a.success_outcome?.credits_delta??a.effects?.credits??0,a.fail_outcome?.credits_delta??0))-(Math.max(b.success_outcome?.credits_delta??b.effects?.credits??0,b.fail_outcome?.credits_delta??0)))[0];assert.ok(choice,'actual pending choice '+s.pendingEventId);const r=resolveEventChoice(s,choice.id,c,()=>.99);assert.ok(r.success,r.message);s=r.state;continue;}assert.ok(!s.pendingTurningPoint&&!s.pendingTransitionId&&!s.guardianRescue&&s.alive,'unresolved state');return s;}throw Error('bounded choice watchdog');}
function dutyYear(s,active,ops,receipts,beforeAdvance){
 s=ready(s);if(active)for(const op of getAvailableJobOperations(s,c)){const r=executeJobOperation(s,op.id,c,()=>.01);assert.ok(r.success&&r.passed,r.message);s=r.state;ops.push({id:op.id,year:s.currentYear,risk:op.riskTier});}
 if(beforeAdvance)beforeAdvance(s);
 const n=ageUpYear(s,c,()=>.97),r=n.lastBudget?.receipt;assert.ok(r);assert.equal(n.currentYear,s.currentYear+1);assert.equal(r.ownerId,s.id);assert.equal(cents(r.openingCredits),cents(s.credits));assert.equal(cents(r.closingCredits),cents(n.credits));assert.equal(cents(r.openingCredits)+r.lines.reduce((a,l)=>a+cents(l.amount),0),cents(r.closingCredits));assert.ok((r.lines.find(l=>l.sourceId==='salary')?.amount??0)>0,'actual paid current service');receipts.push(r);return n;
}
import {historicalApexGate} from '../src/engine/governance/historicalAuthority.ts';
const report=timed(()=>{
 let s=setup(15),initial=brief(s),ops=[],receipts=[];
 for(let i=0;i<2;i++)s=dutyYear(s,true,ops,receipts);
 const gate2=historicalApexGate(s,c);assert.equal(gate2.years,2);assert.equal(gate2.requiredYears,3);assert.ok(gate2.lock);
 assert.equal(s.pendingTransitionId,tr.id);let opts=getTransitionOutcomeForCharacter(tr,s,c).choices;assert.ok(!opts.some(x=>x.isTimelineDivergence));
 const preserve=opts.find(x=>x.isFactionPreservation);assert.ok(preserve);const before=brief(s),r=resolveEraTransition(s,preserve.id,c,()=>.99);assert.ok(r.success,r.message);s=r.state;assert.equal(s.currentJobId,initial.job);assert.equal(s.yearsInCurrentJob,2);
 s=ready(s);for(const op of getAvailableJobOperations(s,c)){const q=executeJobOperation(s,op.id,c,()=>.01);assert.ok(q.success&&q.passed,q.message);s=q.state;ops.push({id:op.id,year:s.currentYear,risk:op.riskTier});}
 const gate3=historicalApexGate(s,c);assert.equal(gate3.years,3);assert.ok(!gate3.lock,gate3.lock);
 const q=getGalacticDirectivesForCharacter(s,c).find(x=>x.id==='diverge_timeline');assert.ok(q?.unlocked,q?.lockReason);const opened=brief(s),d=executeGalacticDirective(s,'diverge_timeline',c,()=>.1);assert.ok(d.success,d.message);assert.equal(cents(s.credits-d.state.credits),cents(q.costCredits));assert.equal(q.rewardCredits,0);
 return {source,policy:'Survival controlled actual T15 legal local Corellia rehire, 2 paid years and actual preservation at Exegol; third distinct work year then actual direct founding, no injected tenure/proof or credits',initial,beforePreservation:before,gate2,preserve:preserve.id,gate3,opened,quote:q,after:brief(d.state),receipts,ops};
});console.log(JSON.stringify(report,null,2));
