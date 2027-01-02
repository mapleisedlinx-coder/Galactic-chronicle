import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, applyForJob, ageUpYear, migrateCharacterState, getAnnualEconomyBreakdown, getPromotionOptions, executeJobOperation, getAvailableJobOperations } from './engine';
import { buildCatalogForEra,makeSeededRng } from './testCatalog';
import { difficultyChangeBlock, difficultyPolicy, getLifeDifficulty, setLifeDifficulty, hardAnnualContribution, hardAnnualContributionBreakdown } from './difficulty';
import { receiptTotal,creditPrecision } from './annualReceipt';
import { getActionRepeatPreview,spendActionPoint } from './actionPoints';
import { relationshipOffer } from './yearChoices';
import { interactWithRelationship } from './simulation/relationships';
import { getEarnedCareerPromotionGate,readApexProof } from './governance/apexProof';
import { declareCandidacy,runCampaignAction,resolveElectionDay } from './elections';
import { requiredElectionCampaignActions } from './elections/campaign';
import {getRequiredPlanetsForJob} from './jobLocation';
import {actualCareerStation} from './careerNetwork';
import {withFixtureTenure} from '../testing/careerProofFixture';
import { accidentRisk } from './infiniteLives';
import { evaluateAnnualEraPressure } from './livingHistory';
import type { CharacterState } from './types';
const c=buildCatalogForEra('clone_wars');
const life=(age=25):CharacterState=>createCharacter(c,{name:'Difficulty test',eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',startingAge:age},makeSeededRng(100));
const hard=(s:CharacterState):CharacterState=>({...s,sandboxRules:{...s.sandboxRules,difficulty:'hard'}});
const severe=(s:CharacterState):CharacterState=>({...s,sandboxRules:{...s.sandboxRules,difficulty:'survival'}});
const casual=(s:CharacterState):CharacterState=>({...s,sandboxRules:{...s.sandboxRules,difficulty:'casual'}});

test('difficulty is explicit, save-owned, persistent, and changes only prospective rules',()=>{
 const s=life();
 assert.equal(getLifeDifficulty(s),'standard');
 assert.equal(getLifeDifficulty({...s,sandboxRules:{difficulty:'bogus' as never}}),'standard');
 const before=JSON.stringify(s);
 const selected=setLifeDifficulty(s,'hard');assert.ok(selected.success,selected.message);
 assert.equal(JSON.stringify(s),before);
 assert.deepEqual({...selected.state,sandboxRules:s.sandboxRules},s);
 assert.equal(getLifeDifficulty(migrateCharacterState(JSON.parse(JSON.stringify(selected.state)))!),'hard');
 assert.equal(getLifeDifficulty(life()),'standard');
 assert.equal(setLifeDifficulty(s,'forged').success,false);
 for(const locked of [{...s,alive:false},{...s,sandboxRules:{ironman:true}},{...s,sandboxRules:{challenge:12}},{...s,pendingEventId:'pending'}]){
   assert.ok(difficultyChangeBlock(locked));
   assert.equal(setLifeDifficulty(locked,'hard').state,locked);
 }
 assert.equal(getLifeDifficulty(setLifeDifficulty(selected.state,'standard').state),'standard');
});

test('harder household budgets are canonical and preserve signed balances, child and pension entitlements',()=>{
 let s={...life(30),credits:600000,stats:{health:95,morale:95,intellect:90,combat:90,charisma:90}};
 const job=c.jobs.find(j=>j.rankTier===1&&j.faction==='independent_civilian'&&!j.requirements.species?.length&&!(j.requirements.force?.requiredSensitive))!;
 const applied=applyForJob(s,job.id,c);
 assert.ok(applied.success,applied.message);s=applied.state;
 const [easy,standard,hardQuote,survival]=[casual(s),s,hard(s),severe(s)].map(v=>getAnnualEconomyBreakdown(v,c,true));
 assert.ok(easy.livingCost<standard.livingCost&&standard.livingCost<hardQuote.livingCost&&hardQuote.livingCost<survival.livingCost);
 assert.ok(easy.salary>standard.salary&&standard.salary>hardQuote.salary&&hardQuote.salary>survival.salary);
 assert.ok(easy.net>standard.net&&standard.net>hardQuote.net&&hardQuote.net>survival.net);
 assert.ok(hardQuote.sectorTax!>standard.sectorTax!);assert.ok(hardQuote.receipt.lines.some(l=>l.reason.includes('difficulty contribution')));
 for(const v of [hard(s),severe(s),hard({...s,credits:-1500}),severe({...s,credits:-1500})]){
   const before=JSON.stringify(v),q=getAnnualEconomyBreakdown(v,c,true);
   assert.equal(JSON.stringify(v),before);assert.equal(receiptTotal(q.receipt.lines),creditPrecision(q.receipt.closingCredits-q.receipt.openingCredits));
   const n=ageUpYear(v,c,makeSeededRng(22));
   assert.equal(n.lastBudget!.receipt!.closingCredits,creditPrecision(n.credits));
   assert.equal(receiptTotal(n.lastBudget!.receipt!.lines),creditPrecision(n.credits-v.credits));
 }
 assert.equal(hardAnnualContribution(hard(s),15800,74999,7999,30,false),0);
 assert.equal(hardAnnualContribution(hard(s),9000,-1500,0,30,false),0);
 const taxes=hardAnnualContributionBreakdown(hard(s),50000,300000,20000,30,false);
 assert.deepEqual(taxes,{wages:4830,passive:2160,wealth:15500,total:22490});
 assert.ok(hardAnnualContribution(severe(s),50000,300000,20000,30,false)>taxes.total);
 assert.ok(hardQuote.receipt.lines.some(l=>l.sourceId==='difficulty-wealth-contribution'&&l.amount<0));
 assert.equal(hardAnnualContribution(hard(s),50000,900000,90000,16,false),0);
 assert.equal(hardAnnualContribution(hard(s),50000,900000,90000,30,true),0);
 const child=life(12),beforeChild=getAnnualEconomyBreakdown(child,c,true).receipt;
 assert.deepEqual(getAnnualEconomyBreakdown(hard(child),c,true).receipt,beforeChild);
 const retired={...life(70),retirement:{retiredYear:0,retiredAge:63,formerJobTitle:'Former worker',formerFactionId:'independent_civilian',formerRankTier:4,totalYearsServed:20,annualPension:2000}};
 assert.equal(getAnnualEconomyBreakdown(hard(retired),c,true).pension,2000);
});

test('harder paid repetitions preserve first attempt; actual result equals visible quote',()=>{
 const s=life(),modes=[s,hard(s),severe(s)];
 for(const [i,v] of modes.entries()){
  const first=spendActionPoint(v,'career-X');assert.equal(first.multiplier,1);assert.ok(first.allowed);
  const quote=getActionRepeatPreview(first.state,'career-X'),second=spendActionPoint(first.state,'career-X');
  assert.ok(second.allowed);assert.equal(quote.multiplier,second.multiplier);
  assert.equal(second.multiplier,[.65,.5,.4][i]);
 }
});

test('adult deep talk is explicit AP tradeoff on hard and survival; once-only and childhood still free',()=>{
 const s=life(),person=s.relationships.find(r=>r.alive!==false&&!r.detained)!;
 assert.ok(person);
 let v={...hard(s),actionsRemaining:2};
 assert.equal(relationshipOffer(s,person,'deep_talk').cost,0);
 assert.equal(relationshipOffer(v,person,'deep_talk').cost,1);
 const first=interactWithRelationship(v,person.id,'deep_talk',()=>.5);
 assert.ok(first.success,first.message);assert.equal(first.state.actionsRemaining,1);
 assert.match(relationshipOffer(first.state,first.state.relationships.find(r=>r.id===person.id)!,'deep_talk').lock,/Done this year/);
 assert.equal(interactWithRelationship(first.state,person.id,'deep_talk',()=>.5).success,false);
 assert.equal(relationshipOffer({...v,actionsRemaining:0},person,'deep_talk').cost,1);
 assert.match(relationshipOffer({...v,actionsRemaining:0},person,'deep_talk').lock,/Needs 1 AP/);
 assert.equal(relationshipOffer({...v,actionsRemaining:0},person,'compliment').cost,0);
 for(const age of [8,16,17]){const kid=hard(life(age));assert.equal(relationshipOffer(kid,kid.relationships[0],'deep_talk').cost,0);}
});

test('career breadth and political campaigns require more actual work, without fabricating promotion receipts',()=>{
 const j=c.jobs.find(j=>j.rankTier===1&&j.faction==='independent_civilian'&&j.promotionPath.nextJobId)!;
 const founder={...life(35),age:35,actionsRemaining:8,credits:100000,stats:{health:100,morale:100,intellect:100,combat:100,charisma:100},
   factionRep:{independent_civilian:100}};
 const hired=applyForJob({...founder,currentPlanetId:getRequiredPlanetsForJob(j,c)[0]?.id??founder.currentPlanetId},j.id,c);
 assert.ok(hired.success,hired.message);
 // Controlled elapsed tenure only; every promotion proof still comes from the actual settled operation below.
 let s:CharacterState=withFixtureTenure({...hired.state,promotionMerit:100,actionsRemaining:8},8);
 assert.ok(actualCareerStation(s,c));
 assert.equal(getEarnedCareerPromotionGate(s,2).met,false);
 const [op,second]=getAvailableJobOperations(s,c);
 let perform=executeJobOperation(s,op.id,c,()=>0);assert.ok(perform.success&&perform.passed,perform.message);s=perform.state;
 assert.equal(getEarnedCareerPromotionGate(s,2).met,true);
 assert.equal(getEarnedCareerPromotionGate(hard(s),2).met,false);
 perform=executeJobOperation(hard(s),second.id,c,()=>0);assert.ok(perform.success&&perform.passed,perform.message);
 assert.equal(readApexProof(perform.state)?.outcomes.length,2);
 assert.equal(getEarnedCareerPromotionGate(perform.state,2).met,true);
 assert.equal(getEarnedCareerPromotionGate(severe(perform.state),2).met,false);
 const qualified=perform.state;
 const nextId=j.promotionPath.nextJobId!;
 const quote=(state:CharacterState)=>getPromotionOptions(state,c).find(o=>o.targetJob.id===nextId)!;
 const canonical=quote({...qualified,sandboxRules:undefined}),harder=quote(hard(qualified)),severer=quote(severe(qualified));
 assert.ok(canonical&&harder&&severer);
 assert.ok(typeof canonical.effectiveYearsRequired==='number'&&typeof harder.effectiveYearsRequired==='number'&&typeof severer.effectiveYearsRequired==='number');
 assert.ok(typeof canonical.requiredMerit==='number'&&typeof harder.requiredMerit==='number'&&typeof severer.requiredMerit==='number');
 assert.ok(harder.checklist);
 assert.ok(canonical.effectiveYearsRequired<harder.effectiveYearsRequired&&harder.effectiveYearsRequired<severer.effectiveYearsRequired);
 assert.ok(canonical.requiredMerit<harder.requiredMerit&&harder.requiredMerit<severer.requiredMerit);
 assert.match(harder.checklist.find(o=>o.kind==='tenure')?.note??'',/Hard service floor/);
 const candidate=hard({...createCharacter(c,{name:'Candidate',eraId:'clone_wars',factionId:'galactic_republic',homeworld:'Coruscant',startingAge:35},()=>.5),
  credits:100000,stats:{health:90,morale:90,intellect:90,combat:90,charisma:85},factionRep:{galactic_republic:80},actionsRemaining:8});
 const filed=declareCandidacy(candidate,'municipal',['hyperlane_prosperity','civic_relief'],c,()=>.5);assert.ok(filed.success,filed.message);
 // Controlled leading-poll boundary isolates required actual campaign actions;
 // use the genuine scheduled filing year, not a rewritten election date.
 const leading=(state:CharacterState)=>{const year=state.electionState!.activeCampaign!.electionYear;return {...state,currentYear:year,age:state.age+year-state.currentYear,electionState:{...state.electionState!,activeCampaign:{...state.electionState!.activeCampaign!,playerPollPct:80,rivalPollPct:15}}};};
 assert.equal(requiredElectionCampaignActions(1,candidate),2);
 const rally=runCampaignAction(filed.state,'rally',c,()=>.5);assert.ok(rally.success,rally.message);
 assert.equal(resolveElectionDay(leading(rally.state),c,()=>.5).won,false);
 const canvass=runCampaignAction(rally.state,'canvass',c,()=>.5);assert.ok(canvass.success,canvass.message);
 assert.ok(resolveElectionDay(leading(canvass.state),c,()=>.5).won);
});

test('galactic pressure scales actual costs and preserves documented exemption',()=>{
 const s={...life(25),currentJobId:null,credits:1000,stats:{...life().stats,charisma:10}};
 assert.ok(accidentRisk(casual(s),80,true)<accidentRisk(s,80,true));
 assert.ok(accidentRisk(s,80,true)<accidentRisk(hard(s),80,true));
 assert.ok(accidentRisk(hard(s),80,true)<accidentRisk(severe(s),80,true));
 const roll=(x:CharacterState)=>evaluateAnnualEraPressure(x,x.currentYear+1,x.age+1,c,()=>0);
 const standard=roll(s),demanding=roll(hard(s)),survival=roll(severe(s));
 assert.ok(standard.creditsDelta<0);assert.equal(demanding.creditsDelta,standard.creditsDelta*1.5);
 assert.equal(survival.creditsDelta,standard.creditsDelta*2);
 assert.equal(roll({...hard(s),stats:{...s.stats,charisma:90}}).creditsDelta,0);
 assert.equal(difficultyPolicy(hard(s)).occupationalRisk,1.55);
 assert.equal(roll({...hard(s),credits:-500}).creditsDelta,0);
});
