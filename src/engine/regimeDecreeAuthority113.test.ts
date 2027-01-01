import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,applyForJob,resignFromJob,getEventById,resolveEventChoice} from './engine';
import {buildReplayLaunchOptions} from './replay';
import {getTierAuthorityProfile} from './governance/authority';
import {actualCareerStation} from './careerNetwork';
import {getJobMinimumAge} from './ageAndRoleGates';
import {getRequiredPlanetsForJob} from './jobLocation';
import {checkJobEligibility} from './simulation/employment';
import {isPoliticalCatalogJob,buildJobDataForHeldOffice,makeElectedOfficeJobId} from './elections/office';
import {getElectionCatalog,resolveElectionRegimeMode} from './elections/rules';
import {heldOfficeJurisdictionLock} from './elections/jurisdiction';
import {withPreviouslyHeldJob,acknowledgeCareerCeremony} from '../testing/careerProofFixture';
import {getRegimeDecreeOverview,executeRegimeDecree} from './household/property';
import {getSovereignTreasuryView,executeSovereignTreasuryAction} from './sovereignScenario/treasury';
import type {CharacterState,JobData,RegimeDecreeId,HeldPoliticalOffice} from './types';

const c=buildCatalogForEra('reign_of_empire');
const quote=(s:CharacterState,id:RegimeDecreeId)=>getRegimeDecreeOverview(s,c).choices.find(q=>q.decree.id===id)!;
function qualified(job:JobData){
 const b=createCharacter(c,{name:'Executive QA',eraId:'reign_of_empire',speciesId:'human',factionId:job.faction,homeworld:getRequiredPlanetsForJob(job,c)[0]?.name??'Coruscant',startingAge:30},makeSeededRng(113));
 // Explicit previously qualified reapplication control; normal custom launch
 // is age-capped at 30. No claim of earning the historical appointment here.
 return withPreviouslyHeldJob({...b,age:Math.max(44,getJobMinimumAge(job)),credits:100000,stats:{health:95,morale:95,intellect:95,combat:95,charisma:95},factionRep:{...b.factionRep,[job.faction]:98},forceLevel:90},job);
}

test('a genuinely reappointed political office can perform actual fee-paid executive actions; former/current forged scopes cannot',()=>{
 const job=c.jobs.find(j=>j.faction==='galactic_empire'&&j.rankTier>=16&&isPoliticalCatalogJob(j)&&!j.civilianInstitution&&checkJobEligibility(qualified(j),j,c).eligible);
 assert.ok(job,'Expected a real catalog reappointment opportunity');
 const hired=applyForJob(qualified(job),job.id,c);assert.ok(hired.success,hired.message);
 let s=acknowledgeCareerCeremony(hired.state,c);
 // High-office reapplication can trigger its real appointment ceremony/event;
 // resolve the authored choice rather than removing a legitimate modal gate.
 if(s.pendingEventId){
   const event=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;
   assert.ok(event);
   let resolved=false;
   for(const o of event.choices){const result=resolveEventChoice(s,o.id,c,()=>.999);if(result.success||!result.state.pendingEventId){s=result.state;resolved=true;break;}}
   assert.ok(resolved,'Resolve an actual available appointment event choice');
 }
 assert.equal(s.pendingEventId,null);
 assert.ok(actualCareerStation(s,c),'actual job and station from the real reapplication');
 assert.ok(getTierAuthorityProfile(s,c).effectiveAuthorityTier>=16);
 const emergency=quote(s,'declare_emergency_powers');assert.ok(emergency.eligible,emergency.reason??'');
 const n=executeRegimeDecree(s,'declare_emergency_powers',c,()=>.999);assert.ok(n.ok,n.message);
 assert.equal(n.state.credits,s.credits-emergency.decree.costCredits);assert.equal(n.state.actionsRemaining,s.actionsRemaining);
 assert.equal(n.state.livingOverhaul?.lastDecreeYear,s.currentYear);
 assert.equal(executeRegimeDecree(n.state,'declare_emergency_powers',c,()=>.999).state,n.state);
 const former=resignFromJob(s,c);assert.equal(former.currentJobId,null);assert.ok((former.highestRankTier??0)>=12);
 const noRecord={...s,careerHistory:[]};
 const busy={...s,pendingEventId:'controlled-required-event'};
 const dead={...s,alive:false};
 for(const v of [former,noRecord,busy,dead])for(const id of ['declare_emergency_powers','siphon_sector_treasury'] as const){
  assert.equal(quote(v,id).eligible,false);assert.equal(executeRegimeDecree(v,id,c,()=>.999).state,v);
 }
 assert.equal(quote(s,'siphon_sector_treasury').eligible,false);
 assert.equal(executeRegimeDecree(s,'siphon_sector_treasury',c,()=>.999).state,s);
 assert.match(quote(s,'siphon_sector_treasury').reason??'',/No public treasury/);
 // Independent alternatives from the same actual appointment. Former
 // levy/tribute cash is not silently awarded by lawful nonfinancial choices.
 for(const id of ['suspend_elections','purge_political_rival','proclaim_sovereign_mandate'] as const){
  const terms=quote(s,id);assert.ok(terms.eligible,terms.reason??'');
  const changed=executeRegimeDecree(s,id,c,()=>.999);assert.ok(changed.ok,changed.message);
  assert.equal(changed.state.credits,s.credits-terms.decree.costCredits);
  assert.equal(changed.state.actionsRemaining,s.actionsRemaining);
 }
});

test('a lawful current supreme elected term remains eligible only at its actual defined tier and jurisdiction',()=>{
 const base=createCharacter(c,{name:'Elected term QA',eraId:'reign_of_empire',speciesId:'human',factionId:'galactic_empire',homeworld:'Coruscant',startingAge:30,sandboxRules:{instability:0}},makeSeededRng(114));
 const tier=getElectionCatalog(c).tiers.find(t=>t.id==='supreme')!;
 const regime=resolveElectionRegimeMode(base.factionId,c);
 const linkedJobId=makeElectedOfficeJobId(tier.id,base.factionId,base.eraId);
 // Controlled current term representation, not an organic campaign win.
 // Actual canonical jurisdiction and job registry must support it.
 const held:HeldPoliticalOffice={owner:base.id,route:base.timeline?.id??base.id,tierId:tier.id,tierNumber:tier.tierNumber,tierRoman:tier.roman,officeTitle:tier.factionTitleOverrides?.[base.factionId]??tier.defaultTitles[regime.id],factionId:base.factionId,eraId:base.eraId,regimeMode:regime.id,planetId:base.currentPlanetId,planetName:base.homeworld,electedYear:base.currentYear,termYears:tier.termYears,termYearsLeft:tier.termYears,annualStipend:tier.annualStipend,unlockedPoliticalRankTier:tier.unlockedPoliticalRankTier,approvalRating:80,inductedAsJob:true,linkedJobId,termsServed:1};
 const job=buildJobDataForHeldOffice(held,c);
 const s:CharacterState={...base,age:44,credits:100000,currentJobId:job.id,highestRankTier:job.rankTier,electionState:{...base.electionState!,heldOffice:held},careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:base.currentYear,endYear:null,yearsServed:0}]};
 assert.equal(heldOfficeJurisdictionLock(s,c,held),'');
 assert.equal(getRegimeDecreeOverview(s,c).office.rankTier,tier.unlockedPoliticalRankTier);
 assert.equal(quote(s,'declare_emergency_powers').eligible,true);
 const n=executeRegimeDecree(s,'declare_emergency_powers',c,()=>.999);assert.ok(n.ok,n.message);assert.equal(n.state.credits,s.credits-6000);
 assert.equal(quote(s,'suspend_elections').eligible,false,'tier XII office does not authorize a tier XIII decree');
 const expired={...s,electionState:{...s.electionState!,heldOffice:{...held,termYearsLeft:0}}};
 assert.equal(executeRegimeDecree(expired,'declare_emergency_powers',c,()=>.999).state,expired);
 const wrongRoute={...s,electionState:{...s.electionState!,heldOffice:{...held,route:'foreign-worldline'}}};
 assert.equal(executeRegimeDecree(wrongRoute,'declare_emergency_powers',c,()=>.999).state,wrongRoute);
});

test('actual direct sovereign must use its owner-bound public account; legacy action is inert and lawful/corrupt scenario transaction settles both sides',()=>{
 const options=buildReplayLaunchOptions('sovereign_emperor',24681,'standard','Authority audit',{situation:'established',childMortality:'off'});
 assert.ok(options);const s=createCharacter(c,options);
 assert.equal(getTierAuthorityProfile(s,c).effectiveAuthorityTier,0);
 assert.ok(s.sovereignTreasury);assert.ok(s.sovereignScenario);
 for(const {decree:id} of getRegimeDecreeOverview(s,c).choices){
  assert.equal(quote(s,id.id).eligible,false);assert.equal(executeRegimeDecree(s,id.id,c,()=>.999).state,s);
 }
 const treasuryView=getSovereignTreasuryView(s,c);assert.ok(treasuryView);const genuine=treasuryView.actions.find(a=>a.id==='divert');
 assert.ok(genuine?.eligible,genuine?.reason??'Missing actual scenario quote');
 const changed=executeSovereignTreasuryAction(s,c,genuine);assert.ok(changed.success,changed.message);
 const after=changed.state;const personalGain=after.credits-s.credits;
 assert.ok(personalGain>0);
 assert.equal(s.sovereignTreasury.balance.cash-after.sovereignTreasury!.balance.cash,personalGain);
 assert.equal(after.sovereignTreasury!.balance.restitutionDue-s.sovereignTreasury.balance.restitutionDue,personalGain);
 assert.equal(executeSovereignTreasuryAction(after,c,genuine).state,after);
});
