import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {buildCatalogForEra,jobsForEra,makeSeededRng,TRANSITIONS,MILESTONES} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,getTransitionOutcomeForCharacter,resolveEraTransition,migrateCharacterState,applyForJob,getAvailableJobOperations,executeJobOperation,getEventById,resolveEventChoice,checkEventChoiceAvailable,getAnnualEconomyBreakdown} from '../src/engine/engine.ts';
import {enforceAttributeHardCaps} from '../src/engine/statGrowth.ts';
import {getGalacticDirectivesForCharacter} from '../src/engine/governance/directives.ts';
import {executeGalacticDirective} from '../src/engine/governance/executeDirective.ts';
import {getTierAuthorityProfile} from '../src/engine/governance/authority.ts';
import {actualCareerStation} from '../src/engine/careerNetwork.ts';
import {readApexProof} from '../src/engine/governance/apexProof.ts';
import {deferPromotionReminder} from '../src/engine/simulation/promotionOffer.ts';
import {acknowledgeCareerCeremony} from '../src/testing/careerProofFixture.ts';
import {forkLife,present} from '../src/engine/butterfly.ts';
const source={commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),tree:execFileSync('git',['rev-parse','HEAD^{tree}'],{encoding:'utf8'}).trim()};
const tr=TRANSITIONS.find(t=>t.id==='trans_36_aby_exegol'),c=buildCatalogForEra(tr.from_era,jobsForEra(tr.to_era)),seed=6;
const cents=x=>Math.round(x*100);
const brief=s=>({owner:s.id,route:s.timeline?.id??s.id,year:s.currentYear,age:s.age,era:s.eraId,planet:s.currentPlanetId,job:s.currentJobId,tenure:s.yearsInCurrentJob,credits:s.credits,ap:s.actionsRemaining,proof:readApexProof(s,c)??null,overrides:s.galacticState?.planetControlOverrides??{},power:s.galacticState?.factionPowerBalance??{},charter:s.galacticState?.activeGalacticDecrees?.[0]??null,alternate:s.galacticState?.activeAlternateEra?.id??null,mode:s.galacticState?.timelineMode,alive:s.alive});
function timed(f){const oldRandom=Math.random,oldNow=Date.now;let t=1711156000000;Math.random=makeSeededRng(seed+199);Date.now=()=>t++;try{return f()}finally{Math.random=oldRandom;Date.now=oldNow;}}
function setup(tier){
 const job=c.jobs.find(j=>j.id==='fo_fleet_admiral_t'+tier);const raw=createCharacter(c,{name:'Controlled apex current grade',eraId:tr.from_era,startingAge:30,startingYear:34,speciesId:'human',factionId:job.faction,homeworld:'Corellia',sandboxRules:{difficulty:'standard',instability:0},livingGalaxy:true},makeSeededRng(seed));
 const pre=enforceAttributeHardCaps({...raw,credits:2000000,peakCredits:2000000,stats:{...raw.stats,intellect:100,combat:100,charisma:100,health:100,morale:100},factionRep:{...raw.factionRep,[job.faction]:100},careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:raw.currentYear,endYear:raw.currentYear,yearsServed:0}]});
 const h=applyForJob(pre,job.id,c);assert.ok(h.success,h.message);assert.ok(actualCareerStation(h.state,c));assert.equal(h.state.yearsInCurrentJob,0);assert.equal(readApexProof(h.state,c),undefined);assert.equal(getTierAuthorityProfile(h.state,c).rankTier,tier);return h.state;
}
function ready(s){for(let i=0;i<10;i++){if(s.pendingPromotionOffer){s=deferPromotionReminder(s);continue;}if(s.pendingCareerMilestoneId){s=acknowledgeCareerCeremony(s,c);continue;}if(s.pendingEventId){const e=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;const choice=e?.choices.find(x=>x.id.startsWith('div_fp_canon::'))??e?.choices.filter(x=>checkEventChoiceAvailable(s,x,c,e).eligible).sort((a,b)=>(Math.max(a.success_outcome?.credits_delta??a.effects?.credits??0,a.fail_outcome?.credits_delta??0))-(Math.max(b.success_outcome?.credits_delta??b.effects?.credits??0,b.fail_outcome?.credits_delta??0)))[0];assert.ok(choice,'actual pending choice '+s.pendingEventId);const r=resolveEventChoice(s,choice.id,c,()=>.99);assert.ok(r.success,r.message);s=r.state;continue;}assert.ok(!s.pendingTurningPoint&&!s.pendingTransitionId&&!s.guardianRescue&&s.alive,'unresolved state');return s;}throw Error('bounded choice watchdog');}
function dutyYear(s,active,ops,receipts){
 s=ready(s);if(active)for(const op of getAvailableJobOperations(s,c)){const r=executeJobOperation(s,op.id,c,()=>.01);assert.ok(r.success&&r.passed,r.message);s=r.state;ops.push({id:op.id,year:s.currentYear,risk:op.riskTier});}
 const n=ageUpYear(s,c,()=>.97),r=n.lastBudget?.receipt;assert.ok(r);assert.equal(n.currentYear,s.currentYear+1);assert.equal(r.ownerId,s.id);assert.equal(cents(r.openingCredits),cents(s.credits));assert.equal(cents(r.closingCredits),cents(n.credits));assert.equal(cents(r.openingCredits)+r.lines.reduce((a,l)=>a+cents(l.amount),0),cents(r.closingCredits));assert.ok((r.lines.find(l=>l.sourceId==='salary')?.amount??0)>0,'actual paid current service');receipts.push(r);return n;
}
function one(tier,active){return timed(()=>{
 let s=setup(tier);const initial=brief(s),zeroQuote=getGalacticDirectivesForCharacter(s,c).find(x=>x.id==='diverge_timeline'),zeroResult=executeGalacticDirective(s,'diverge_timeline',c,()=>.1);const ops=[],receipts=[];
 for(let i=0;i<2;i++)s=dutyYear(s,active,ops,receipts);
 assert.equal(s.pendingTransitionId,tr.id);assert.equal(s.yearsInCurrentJob,2);assert.equal(s.currentJobId,initial.job);
 const choices=getTransitionOutcomeForCharacter(tr,s,c).choices,found=choices.find(x=>x.isTimelineDivergence),ordinary=choices.find(x=>!x.isTimelineDivergence&&!x.isFactionPreservation&&x.new_faction_id==='independent_civilian')??choices.find(x=>!x.isTimelineDivergence&&!x.isFactionPreservation);
 const original=JSON.stringify(s),point={before:s,point:{...present(s).point,kind:'Era',key:tr.id,title:tr.title,choice:ordinary.id}},fork=(id)=>forkLife(s,'slot_1',point,'Historical witness',{history:'adaptive'},id);
 const same1=fork('history-'+tier+'-'+active+'-same'),same2=fork('history-'+tier+'-'+active+'-same'),alternate=fork('history-'+tier+'-'+active+'-alt');assert.ok(same1&&same2&&alternate);assert.equal(JSON.stringify(s),original,'fork untouched original');
 const r1=resolveEraTransition(same1,ordinary.id,c,makeSeededRng(seed)),r2=resolveEraTransition(same2,ordinary.id,c,makeSeededRng(seed));assert.ok(r1.success&&r2.success);assert.deepEqual(brief(r1.state),brief(r2.state),'same commands/seed semantic outcomes deterministic');assert.equal(JSON.stringify(s),original,'ordinary branch untouched original');
 const selected=found?resolveEraTransition(alternate,found.id,c,makeSeededRng(seed)):null;const reloaded=selected?.success?migrateCharacterState(JSON.parse(JSON.stringify(selected.state)),false):null;if(selected?.success){assert.ok(reloaded);assert.equal(reloaded.credits,selected.state.credits);assert.equal(resolveEraTransition(reloaded,found.id,c,()=>.99).success,false);}
 return {tier,active,initial,zero:{unlocked:zeroQuote?.unlocked,cost:zeroQuote?.costCredits,reward:zeroQuote?.rewardCredits,success:zeroResult.success,after:brief(zeroResult.state)},ops,receipts,preChoice:brief(s),ordinary:{id:ordinary.id,after:brief(r1.state)},found:{choice:found?.id??null,success:!!selected?.success,after:selected?brief(selected.state):null,reloaded:reloaded?brief(reloaded):null,message:selected?.message??null},choices:choices.map(x=>x.id)};
 });}
const rows=[],errors=[];for(let tier=15;tier<=20;tier++)for(const active of [false,true])try{rows.push(one(tier,active));}catch(e){errors.push({tier,active,error:String(e.stack??e)});}
console.log(JSON.stringify({source,policy:{seed,mode:'standard',controlled:'Actual legal Corellia First Order controlled current-grade rehire from zero-service prior-grade history; 2m initial assets, high capped stats and standing; no injected current merit/work/tenure',work:'two years 34–35 actual paid duties, each available operation fixed success RNG .01, age-ups .97. Actual Exegol boundary at36; passive same years no operations. Same seed same route command comparison; alternate distinct route and actual outcome.'},rows,errors},null,2));if(errors.length)process.exitCode=1;
