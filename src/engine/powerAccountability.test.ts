import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter, ageUpYear, getAnnualOfficeStipend, getBusinessTierFromJobId, syncBusinessEmpireOnJobChange } from './engine';
import { tickAuthorityAccountability, authorityAccountabilityStatus, pendingAuthorityReview, buildAuthorityReview, sanitizeAuthorityAccountability } from './powerAccountability';
import { evaluateDramaticPacingOnAgeUp, buildTurningPointRecord, resolveTurningPointChoice, sanitizePendingTurningPoint } from './dramaticPacing';
import { classifyMilitaryCareer } from './military/rules';
import { classifyCareerAuthorityTrack } from './governance/authority';
import { advanceBusinessEmpireOnAgeUp, companyAuthorityKey, computeBusinessEmpireSnapshot, renameBusinessEmpire, sanitizeBusinessEmpireState,transferBusinessCapital,launchBusinessIPO } from './businessEmpire';
import { migrateCharacterState } from './simulation/saveGame';
import { quoteBusinessExit } from './businessExit';
import { SUBSIDIARY_TARGETS, ensureTycoonEmpireState, getTycoonAnnualEconomy, getConsortiumValuation } from './simulation/tycoonEmpire';
import { activeEmployer } from './careerNetwork';
import type { CharacterState, HeldPoliticalOffice } from './types';

const c=buildCatalogForEra('clone_wars');
const adult=()=>({...createCharacter(c,{name:'Authority QA',speciesId:'human',eraId:'clone_wars',factionId:'galactic_republic',homeworld:'Coruscant',startingAge:30},()=>.5),age:35,currentYear:-21,alive:true,credits:100000,peakCredits:100000,galactic_heat:60,politicalCorruption:50,retirement:null,prison:null,pendingEventId:null,pendingProceduralEvent:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingTurningPoint:null,pendingPromotionOffer:null,stats:{health:90,morale:80,intellect:75,combat:65,charisma:80},forceSensitive:false,yearsInCurrentJob:3,factionRep:{galactic_republic:-35,independent_civilian:-35}});
const commandJob=c.jobs.find(j=>j.faction==='galactic_republic'&&j.rankTier===6&&classifyMilitaryCareer(j))!;
const leaderJob=c.jobs.find(j=>j.faction==='galactic_republic'&&j.rankTier>=6&&classifyCareerAuthorityTrack(j).trackCategory==='political'&&!classifyMilitaryCareer(j))!;
const office=(s:CharacterState,linked=false):HeldPoliticalOffice=>({tierId:'municipal',tierNumber:1,tierRoman:'I',officeTitle:'Municipal Council Representative',factionId:s.factionId,eraId:s.eraId,regimeMode:'democratic_election',planetId:s.currentPlanetId,planetName:s.homeworld,electedYear:s.currentYear-2,termYears:4,termYearsLeft:2,annualStipend:4500,approvalRating:20,inductedAsJob:linked,linkedJobId:linked?s.currentJobId:null,termsServed:1});
function atOffice(s:CharacterState,linked=false):CharacterState {return {...s,electionState:{heldOffice:office(s,linked),activeCampaign:null,pendingResolution:null,history:[]}}}
function opposed(s:CharacterState,kind:NonNullable<ReturnType<typeof pendingAuthorityReview>>,pressure=78):CharacterState{
  const t=tickAuthorityAccountability(s,c);
  const r=t.powerAccountability?.[kind];assert.ok(r,kind);
  const prepared={...t,powerAccountability:{...t.powerAccountability,[kind]:{...r,pressure}}};
  return {...prepared,pendingTurningPoint:buildAuthorityReview(kind,prepared,c)!};
}

test('institution pressure grows once per settled year, warns, and becomes an actual mandatory turning point without replacing other pending decisions',()=>{
 let s={...adult(),currentJobId:commandJob.id,promotionMerit:0} as CharacterState;
 s=tickAuthorityAccountability(s,c);assert.equal(s.powerAccountability?.command_confidence?.pressure,39);
 assert.deepEqual(tickAuthorityAccountability(s,c).powerAccountability,s.powerAccountability);
 let n:CharacterState={...s,currentYear:s.currentYear+1,age:s.age+1,pendingEventId:'already-blocking'};
 n=evaluateDramaticPacingOnAgeUp(s,n,c,()=>.99);
 assert.equal(n.powerAccountability?.command_confidence?.pressure,78);assert.equal(n.pendingTurningPoint,null);
 assert.equal(n.pendingEventId,'already-blocking');assert.ok(n.chronicle.some(e=>e.title.includes('raise concerns')));
 const triggered=evaluateDramaticPacingOnAgeUp(n,{...n,pendingEventId:null},c,()=>.99);
 assert.equal(triggered.pendingTurningPoint?.kind,'command_confidence');assert.equal(ageUpYear(triggered,c),triggered);
 assert.equal(sanitizePendingTurningPoint(triggered.pendingTurningPoint)?.kind,'command_confidence');
});

test('a failed command review discharges compulsory service without a voluntary-exit penalty, while preserving historical rank and specialist experience',()=>{
 const s=opposed({...adult(),currentJobId:commandJob.id,promotionMerit:0,highestRankTier:6,serviceObligation:{status:'active',group:'qa',factionId:'galactic_republic',entryJobId:commandJob.id}},'command_confidence');
 const r=resolveTurningPointChoice(s,'authority_hearing',c).state;
 assert.equal(r.currentJobId,null);assert.equal(r.serviceObligation?.status,'released');assert.equal(r.credits,s.credits);
 assert.equal(r.highestRankTier,6);assert.equal(r.factionRep[s.factionId],s.factionRep[s.factionId]-18);assert.equal(r.pendingTurningPoint,null);
 assert.equal(resolveTurningPointChoice(r,'authority_hearing',c).state,r);
});

test('actual political reform consumes disclosed funds and reduces corruption, while a failed independent mandate keeps employment',()=>{
 let s=opposed(atOffice({...adult(),currentJobId:commandJob.id,politicalCorruption:36,galactic_heat:40,electionState:undefined},false),'public_confidence',65);
 // Give enough record to accept a transparent reform despite genuine disapproval.
 s={...s,electionState:{...s.electionState!,heldOffice:{...s.electionState!.heldOffice!,approvalRating:60}}};
 s={...s,pendingTurningPoint:buildAuthorityReview('public_confidence',s,c)!};
 const reform=s.pendingTurningPoint!.choices.find(x=>x.id==='authority_reform');assert.ok(reform);assert.match(reform.consequenceHint,/−1,125 cr/);
 const fixed=resolveTurningPointChoice(s,'authority_reform',c).state;
 assert.equal(fixed.credits,s.credits-1125);assert.equal(fixed.electionState?.heldOffice?.approvalRating,68);
 assert.equal(fixed.politicalCorruption,26);assert.equal(fixed.powerAccountability?.public_confidence?.pressure,20);
 let failed=opposed(atOffice({...adult(),currentJobId:commandJob.id},false),'public_confidence',95);
 assert.equal(failed.pendingTurningPoint?.choices.some(x=>x.id==='authority_reform'),false);
 assert.ok(getAnnualOfficeStipend(failed,c)>0);
 const ended=resolveTurningPointChoice(failed,'authority_hearing',c).state;
 assert.equal(ended.electionState?.heldOffice,null);assert.equal(getAnnualOfficeStipend(ended,c),0);assert.equal(ended.currentJobId,commandJob.id);
});

test('appointed leaders face accountability without inventing an election and step down from the real job',()=>{
 assert.ok(leaderJob);
 const s=opposed({...adult(),currentJobId:leaderJob.id},'public_confidence');
 assert.match(s.pendingTurningPoint!.title,new RegExp('Confidence review:'));
 const r=resolveTurningPointChoice(s,'authority_step_down',c).state;
 assert.equal(r.currentJobId,null);assert.equal(r.factionRep[s.factionId],s.factionRep[s.factionId]+4);
 assert.equal(r.electionState?.heldOffice??null,null);
});

test('a board loss settles the real distressed company sale, removes corporate benefits and keeps personal assets',()=>{
 const job=c.jobs.find(j=>getBusinessTierFromJobId(j.id)===4)!;
 let s=syncBusinessEmpireOnJobChange({...adult(),factionId:job.faction,currentJobId:job.id},c);
 const firm=s.businessEmpire!;
 s={...s,businessEmpire:{...firm,staffCount:15,foundedYear:s.currentYear-5,peakTier:4}};
 s=opposed(s,'board_confidence',95);
 const quote=quoteBusinessExit(s,c,'forced exit')!;assert.ok(quote);
 const ended=resolveTurningPointChoice(s,'authority_hearing',c).state;
 assert.equal(ended.businessEmpire,undefined);assert.equal(ended.currentJobId,null);assert.equal(ended.credits,s.credits+quote.netProceeds);
 assert.ok(ended.chronicle.some(e=>e.title.startsWith('Sold ')));
});

test('a distressed consortium transfer ends subsidiary income but does not confiscate personal credits or unrelated job',()=>{
 const base=adult();const s=opposed({...base,currentJobId:commandJob.id,tycoonEmpire:{...ensureTycoonEmpireState(base),ipoPublic:true,acquiredSubsidiaryIds:[SUBSIDIARY_TARGETS[0].id]}},'consortium_confidence',95);
 const value=Math.round(getConsortiumValuation(s,c).subsidiariesValue*.15);
 assert.ok(getTycoonAnnualEconomy(s).annualDividend>0);
 const ended=resolveTurningPointChoice(s,'authority_step_down',c).state;
 assert.equal(ended.currentJobId,commandJob.id);assert.equal(ended.credits,s.credits+value);assert.equal(getTycoonAnnualEconomy(ended).annualDividend,0);
 assert.equal(ended.tycoonEmpire?.ipoPublic,true,'IPO history must not be reset and repeatable for cash');
});

test('real employer rivalry affects confidence score, recovery records shared history and a foreign heir cannot reuse pressure',()=>{
 let s={...adult(),currentJobId:commandJob.id,galactic_heat:20,factionRep:{galactic_republic:30},promotionMerit:60} as CharacterState;
 const employer=activeEmployer(s,c)!;
 const baseline=authorityAccountabilityStatus(s,c).find(v=>v.kind==='command_confidence')!;
 s={...s,relationships:[{id:'qa-rival',name:'Captain Taro',species:'Human',role:'Rival',affinity:25,alive:true,workplaceEmployer:employer.id}]};
 const contested=authorityAccountabilityStatus(s,c).find(v=>v.kind==='command_confidence')!;
 assert.ok(contested.performance<baseline.performance);assert.match(contested.reason,/Captain Taro/);
 s=opposed(s,'command_confidence',66);
 const review=resolveTurningPointChoice(s,'authority_reform',c).state;
 assert.equal(review.relationships[0].affinity,29);
 assert.deepEqual(sanitizeAuthorityAccountability(s.powerAccountability,'new-heir',s.currentYear),{});
});

test('underage, incarcerated and unaffiliated characters cannot incur or resolve institutional reviews; unavailable and stale choices cannot spend cash',()=>{
 const s=opposed({...adult(),currentJobId:commandJob.id,promotionMerit:0},'command_confidence',78);
 for(const bad of [{...s,age:17},{...s,alive:false},{...s,currentJobId:null},{...s,currentYear:s.currentYear+1}]){
   const r=resolveTurningPointChoice(bad,'authority_step_down',c).state;
   assert.equal(r.credits,bad.credits);assert.equal(r.currentJobId,bad.currentJobId);assert.equal(r.pendingTurningPoint,null);
 }
 assert.equal(resolveTurningPointChoice(s,'not-a-choice',c).state,s);
 assert.deepEqual(authorityAccountabilityStatus({...s,age:17},c),[]);
 assert.deepEqual(authorityAccountabilityStatus({...s,currentJobId:null},c),[]);
});

test('corporate bids cannot create free cash from a personal venue or spend unavailable funds, sale never increases equity',()=>{
 const firmJob=c.jobs.find(j=>getBusinessTierFromJobId(j.id)===4)!;
 let base=syncBusinessEmpireOnJobChange({...adult(),factionId:firmJob.faction,currentJobId:firmJob.id},c);
 base={...base,credits:0,businessEmpire:{...base.businessEmpire!,founderEquityPct:8,isPublic:true}};
 const bid=buildTurningPointRecord('hostile_takeover',base,c);
 assert.deepEqual(bid.choices.map(c=>c.id),['golden_parachute','decline_bid']);
 const pending={...base,pendingTurningPoint:bid};
 assert.equal(resolveTurningPointChoice(pending,'poison_pill',c).state,pending);
 const sale=resolveTurningPointChoice(pending,'golden_parachute',c).state;
 assert.equal(sale.businessEmpire?.founderEquityPct,1);
 assert.equal(computeBusinessEmpireSnapshot(sale,c).founderEquityPct,1);
 assert.equal(sanitizeBusinessEmpireState(sale.businessEmpire)?.founderEquityPct,1);
 assert.equal(migrateCharacterState(JSON.parse(JSON.stringify(sale)))?.businessEmpire?.founderEquityPct,1);
 const next=advanceBusinessEmpireOnAgeUp(sale,{...sale,currentYear:sale.currentYear+1,age:sale.age+1},c);
 assert.equal(next.businessEmpire?.founderEquityPct,1);
 assert.equal(quoteBusinessExit(sale,c)?.founderEquityPct,1);
 const snap=computeBusinessEmpireSnapshot(sale,c);
 assert.equal(snap.annualDividend,Math.round(snap.annualNetProfit*snap.effectiveDividendRate*.01));
 assert.equal(resolveTurningPointChoice({...next,pendingTurningPoint:bid},'golden_parachute',c).state.credits,next.credits);
 for(const invalid of [
  {...pending,currentJobId:null},{...pending,age:19},{...pending,age:pending.age+1},
  {...pending,businessEmpire:{...pending.businessEmpire!,isPublic:false}},
  {...pending,sandboxRules:{challenge:'qa'}} as unknown as CharacterState
 ]) assert.equal(resolveTurningPointChoice(invalid,'golden_parachute',c).state.credits,invalid.credits);
 const stale=resolveTurningPointChoice({...pending,businessEmpire:undefined},'golden_parachute',c).state;
 assert.equal(stale.credits,0);assert.equal(stale.pendingTurningPoint,null);
});

test('confidence scope uses actual appointment and canonical employer; additive office removal cannot clear a military command',()=>{
 let s=atOffice({...adult(),currentJobId:commandJob.id},false);
 const originalCommand={activePolicyIds:[],subordinates:[],lastAnnualYear:s.currentYear} as unknown as CharacterState['commandState'];
 s=opposed({...s,commandState:originalCommand},'public_confidence',95);
 const loss=resolveTurningPointChoice(s,'authority_step_down',c).state;
 assert.equal(loss.currentJobId,commandJob.id);assert.equal(loss.commandState,originalCommand);
 const political=opposed(atOffice({...adult(),currentJobId:leaderJob.id},true),'public_confidence',95);
 assert.equal(resolveTurningPointChoice(political,'authority_step_down',c).state.currentJobId,null);
 const sandbox={...s,sandboxRules:{...s.sandboxRules,challenge:'qa'}} as unknown as CharacterState;
 assert.equal(resolveTurningPointChoice(sandbox,'authority_step_down',c).state.currentJobId,sandbox.currentJobId);
 assert.deepEqual(tickAuthorityAccountability({...s,alive:false},c).powerAccountability,{});
});

test('changing company branding never resets confidence or invalidates an actual pending takeover',()=>{
 const job=c.jobs.find(j=>getBusinessTierFromJobId(j.id)===10)!;
 const founded=syncBusinessEmpireOnJobChange({...adult(),factionId:job.faction,currentJobId:job.id},c);
 const s=opposed({...founded,businessEmpire:{...founded.businessEmpire!,isPublic:true,staffCount:50}},'board_confidence',75);
 const key=companyAuthorityKey(s.businessEmpire!);
 const renamed=renameBusinessEmpire(s,c,'New Charter Brand','NEW');
 assert.ok(renamed.success,renamed.message);
 assert.equal(renamed.state.credits,s.credits);assert.equal(renamed.state.actionsRemaining,s.actionsRemaining);
 assert.equal(renamed.state.businessEmpire!.treasury,s.businessEmpire!.treasury);assert.equal(renamed.state.pendingTurningPoint,s.pendingTurningPoint);
 assert.equal(transferBusinessCapital(renamed.state,c,'contribute',100).state,renamed.state);
 assert.equal(launchBusinessIPO(renamed.state,c).state,renamed.state);
 assert.equal(companyAuthorityKey(renamed.state.businessEmpire!),key);
 assert.equal(authorityAccountabilityStatus(renamed.state,c).find(r=>r.kind==='board_confidence')?.pressure,75);
 assert.equal(pendingAuthorityReview(renamed.state,c),'board_confidence');
 assert.equal(resolveTurningPointChoice(renamed.state,'authority_step_down',c).state.businessEmpire,undefined);
 const takeover={...s,pendingTurningPoint:buildTurningPointRecord('hostile_takeover',s,c)};
 const branded=renameBusinessEmpire(takeover,c,'A different brand','ALT');
 assert.ok(branded.success,branded.message);
 assert.equal(branded.state.businessEmpire!.treasury,takeover.businessEmpire!.treasury);assert.equal(branded.state.pendingTurningPoint,takeover.pendingTurningPoint);
 assert.equal(branded.state.credits,takeover.credits);assert.equal(branded.state.actionsRemaining,takeover.actionsRemaining);
 for(const blocked of [{...takeover,businessEmpire:undefined},{...takeover,age:16},{...takeover,alive:false}])assert.equal(renameBusinessEmpire(blocked,c,'Blocked').state,blocked);
 const quarantined={...takeover,businessEmpire:{...takeover.businessEmpire!,treasury:{...takeover.businessEmpire!.treasury!,quarantined:true as const}}};
 assert.equal(renameBusinessEmpire(quarantined,c,'Blocked').state,quarantined);assert.equal(transferBusinessCapital(quarantined,c,'contribute',100).state,quarantined);
 assert.ok(resolveTurningPointChoice(branded.state,'golden_parachute',c).state.businessEmpire!.founderEquityPct < s.businessEmpire!.founderEquityPct);
});

test('removed senior commanders cannot instantly regain the same office, but later or elsewhere may reapply',async()=>{
 const {authorityReappointmentLock,sanitizeAuthorityDismissals}=await import('./reappointment');
 const s=opposed({...adult(),currentJobId:commandJob.id,highestRankTier:6,promotionMerit:0},'command_confidence',95);
 const lost=resolveTurningPointChoice(s,'authority_step_down',c).state;
 assert.match(authorityReappointmentLock(lost,c,commandJob),/three|3 years/);
 assert.equal(authorityReappointmentLock(lost,c,{...commandJob,rankTier:1}),'');
 assert.equal(authorityReappointmentLock({...lost,currentPlanetId:lost.currentPlanetId==='naboo'?'coruscant':'naboo'},c,commandJob),'');
 assert.equal(authorityReappointmentLock({...lost,currentYear:lost.currentYear+3},c,commandJob),'');
 assert.equal(sanitizeAuthorityDismissals(lost.authorityDismissals,'heir',lost.currentYear).length,0);
});
