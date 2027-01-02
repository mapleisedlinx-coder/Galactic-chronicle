import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,applyForJob,ageUpYear,getAvailableJobOperations,executeJobOperation,promoteCharacter,getEventById,resolveEventChoice,checkEventChoiceAvailable} from '../src/engine/engine.ts';
import {checkPromotionEligibility} from '../src/engine/simulation/promotions.ts';
import {enforceAttributeHardCaps} from '../src/engine/statGrowth.ts';
import {actualCareerStation} from '../src/engine/careerNetwork.ts';
import {historicalApexGate} from '../src/engine/governance/historicalAuthority.ts';
import {getGalacticDirectivesForCharacter} from '../src/engine/governance/directives.ts';
import {executeGalacticDirective} from '../src/engine/governance/executeDirective.ts';
import {getSovereignTreasuryView,quoteSovereignAnnual,readSovereignTreasury} from '../src/engine/sovereignScenario/treasury.ts';
import {getYearlySovereignAgenda,resolveYearlySovereignAgenda} from '../src/engine/sovereignAgenda.ts';
import {deferPromotionReminder} from '../src/engine/simulation/promotionOffer.ts';
import {acknowledgeCareerCeremony} from '../src/testing/careerProofFixture.ts';
const source={commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),tree:execFileSync('git',['rev-parse','HEAD^{tree}'],{encoding:'utf8'}).trim()},fixed=process.argv.includes('--expect-fixed');
const c=buildCatalogForEra('dawn_of_jedi'),job=c.jobs.find(j=>j.id==='doj_rep_first_chancellor_t14'),target=c.jobs.find(j=>j.id==='doj_rep_first_chancellor_t15'),seed=6;
const now=Date.now,rand=Math.random;let clock=1711168000000;Date.now=()=>clock++;Math.random=makeSeededRng(seed+199);
try{
 const raw=createCharacter(c,{name:'Earned promotion sovereign witness',eraId:'dawn_of_jedi',factionId:job.faction,speciesId:'human',homeworld:'Coruscant',startingAge:30,startingYear:-24980,sandboxRules:{difficulty:'standard',instability:0}},makeSeededRng(seed));
 const q=enforceAttributeHardCaps({...raw,age:40,credits:2000000,peakCredits:2000000,stats:{...raw.stats,intellect:100,charisma:100,combat:100,health:100,morale:100},factionRep:{...raw.factionRep,[job.faction]:100},careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:raw.currentYear,endYear:raw.currentYear,yearsServed:0}]});
 const hire=applyForJob(q,job.id,c);assert.ok(hire.success,hire.message);let s=hire.state;assert.ok(actualCareerStation(s,c));assert.equal(s.yearsInCurrentJob,0);assert.equal(checkPromotionEligibility(s,c,target.id).eligible,false);
 const work=[],annual=[],events=[];
 function ready(v){if(v.pendingPromotionOffer)v=deferPromotionReminder(v);if(v.pendingCareerMilestoneId)v=acknowledgeCareerCeremony(v,c);if(v.pendingEventId){const e=getEventById(c,v.pendingEventId,v)??v.pendingProceduralEvent;const choice=e?.choices.find(x=>x.id.startsWith('div_fp_canon::'))??e?.choices.find(x=>checkEventChoiceAvailable(v,x,c,e).eligible);assert.ok(choice);const r=resolveEventChoice(v,choice.id,c,()=>.97);assert.ok(r.success,r.message);events.push({year:v.currentYear,event:e.id,choice:choice.id});v=r.state;}assert.ok(v.alive&&!v.pendingTransitionId&&!v.pendingEventId&&!v.pendingCareerMilestoneId&&!v.pendingPromotionOffer);return v;}
 function duties(v){v=ready(v);for(const op of getAvailableJobOperations(v,c).filter(o=>o.riskTier!=='high_stakes')){const r=executeJobOperation(v,op.id,c,()=>.01);assert.ok(r.success&&r.passed,r.message);v=r.state;work.push({year:v.currentYear,job:v.currentJobId,id:op.id});}return v;}
 function turn(v){const before=v;n: {v=ageUpYear(v,c,()=>.97);};assert.equal(v.currentYear,before.currentYear+1);const r=v.lastBudget?.receipt;assert.ok(r);assert.equal(Math.round(r.openingCredits*100)+r.lines.reduce((n,l)=>n+Math.round(l.amount*100),0),Math.round(r.closingCredits*100));annual.push(r);return ready(v);}
 let years=0;while(!checkPromotionEligibility(s,c,target.id).eligible&&years<12){s=duties(s);s=turn(s);years++;}
 const gate=checkPromotionEligibility(s,c,target.id);assert.ok(gate.eligible,JSON.stringify(gate.reasons));const earned=promoteCharacter(s,c,target.id);assert.ok(earned.success,earned.message);s=ready(earned.state);assert.equal(s.currentJobId,target.id);assert.equal(s.yearsInCurrentJob,0);const promoted={year:s.currentYear,job:s.currentJobId,priorYears:years,history:s.careerHistory,station:actualCareerStation(s,c)?.employer};
 assert.ok(historicalApexGate(s,c).lock);s=duties(s);s=turn(s);s=duties(s);assert.ok(!historicalApexGate(s,c).lock);
 const quote=getGalacticDirectivesForCharacter(s,c).find(x=>x.id==='diverge_timeline');assert.ok(quote.unlocked,quote.lockReason);const f=executeGalacticDirective(s,'diverge_timeline',c,()=>.1);assert.ok(f.success,f.message);assert.equal(s.credits-f.state.credits,quote.costCredits);const founded=f.state;
 const view=getSovereignTreasuryView(founded,c),agenda=getYearlySovereignAgenda(founded,c),choice=agenda.agenda?.choices.find(x=>x.affordable&&!x.lockReason&&x.creditDelta===0&&x.stabilityDelta>=0);let n=founded;const act=choice?resolveYearlySovereignAgenda(founded,c,choice.id,choice.signature):null;if(act?.success)n=act.state;
 if(fixed){assert.ok(view?.active);assert.equal(view.initialCash,0);assert.ok(act?.success,act?.message);assert.equal(n.credits,founded.credits);const fiscal=quoteSovereignAnnual(n,c);assert.ok(fiscal);const y=ageUpYear(n,c,()=>.97);assert.equal(y.currentYear,n.currentYear+1);const actual=y.sovereignTreasury?.history.findLast(r=>r.kind==='annual'&&r.year===y.currentYear);assert.deepEqual(actual,fiscal);assert.ok(readSovereignTreasury(y.sovereignTreasury,y));assert.equal(y.lastBudget.receipt.lines.find(x=>x.sourceId==='salary')?.amount??0,actual.salaryPaid);annual.push(y.lastBudget.receipt);n=y;}
 console.log(JSON.stringify({source,policy:'Controlled dated T14 historical rehire, actual current-grade duties and paid service, actual T14→T15 promotion (not a T15 rehire), actual fresh T15 proof and legal local founding charge; not full birth-to-apex claim.',years,work,annual,events,promoted,founded:{job:founded.currentJobId,cost:quote.costCredits,private:founded.credits,view: view??null,agenda:{unlocked:agenda.unlocked,choice,success:act?.success,personalBefore:founded.credits,personalAfter:act?.state.credits},afterPublic:n.sovereignTreasury?.balance??null}},null,2));
}finally{Date.now=now;Math.random=rand;}
