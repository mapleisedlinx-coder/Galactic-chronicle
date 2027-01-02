import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,applyForJob,resignFromJob,getEventById,resolveEventChoice,ageUpYear} from './engine';
import {buildReplayLaunchOptions} from './replay';
import {getTierAuthorityProfile} from './governance/authority';
import {governingAppointment,isGoverningRuler} from './governance/historicalAuthority';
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
 const b=createCharacter(c,{name:'Executive QA',eraId:'reign_of_empire',speciesId:'human',factionId:job.faction,homeworld:getRequiredPlanetsForJob(job,c)[0]?.name??'Coruscant',startingAge:30,sandboxRules:{instability:0}},makeSeededRng(113));
 // Explicit previously qualified reapplication control; normal custom launch
 // is age-capped at 30. No claim of earning the historical appointment here.
 return withPreviouslyHeldJob({...b,age:Math.max(44,getJobMinimumAge(job)),credits:100000,stats:{health:95,morale:95,intellect:95,combat:95,charisma:95},factionRep:{...b.factionRep,[job.faction]:98},forceLevel:90},job);
}

test('genuine reappointment earns a finite public budget; private cash and retired or forged rank cannot fund decrees',()=>{
 let incumbent:CharacterState|undefined;
 for(const job of c.jobs.filter(j=>j.faction==='galactic_empire'&&j.rankTier>=16&&isPoliticalCatalogJob(j)&&!j.civilianInstitution)){
   const initial=qualified(job);if(!checkJobEligibility(initial,job,c).eligible)continue;
   const hired=applyForJob(initial,job.id,c);if(!hired.success)continue;
   let s=acknowledgeCareerCeremony(hired.state,c);
   if(s.pendingEventId){
     const event=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;
     if(!event)continue;
     for(const o of event.choices){const result=resolveEventChoice(s,o.id,c,()=>.999);if(result.success||!result.state.pendingEventId){s=result.state;break;}}
   }
   if(!s.pendingEventId&&actualCareerStation(s,c)&&governingAppointment(s,c)&&isGoverningRuler(s,c)){incumbent=s;break;}
 }
 assert.ok(incumbent,'Expected a genuine political reappointment at its lawful seat');
 let s=incumbent;
 assert.equal(getSovereignTreasuryView(s,c)?.cash,0);
 assert.equal(quote(s,'declare_emergency_powers').eligible,false);
 assert.equal(executeRegimeDecree(s,'declare_emergency_powers',c,()=>.999).state,s);
 for(let i=0;i<3&&!quote(s,'declare_emergency_powers').eligible;i++){
   s=ageUpYear(s,c,makeSeededRng(113+i));
   if(s.pendingEventId){const e=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;if(e)for(const o of e.choices){const r=resolveEventChoice(s,o.id,c,()=>.999);if(r.success||!r.state.pendingEventId){s=r.state;break;}}}
 }
 const emergency=quote(s,'declare_emergency_powers');assert.ok(emergency.eligible,emergency.reason??'');const publicBefore=getSovereignTreasuryView(s,c)!;
 const n=executeRegimeDecree(s,'declare_emergency_powers',c,()=>.999,emergency.signature);assert.ok(n.ok,n.message);
 assert.equal(n.state.credits,s.credits);assert.equal(n.state.actionsRemaining,s.actionsRemaining-1);
 assert.equal(getSovereignTreasuryView(n.state,c)?.cash,publicBefore.cash-emergency.decree.costCredits);
 assert.equal(n.state.livingOverhaul?.lastDecreeYear,s.currentYear);
 assert.equal(executeRegimeDecree(n.state,'declare_emergency_powers',c,()=>.999).state,n.state);
 const former=resignFromJob(s,c);assert.equal(former.currentJobId,null);
 for(const v of [former,{...s,careerHistory:[]},{...s,pendingEventId:'controlled-required-event'},{...s,alive:false}])for(const q of getRegimeDecreeOverview(v,c).choices){
   assert.equal(q.eligible,false);assert.equal(executeRegimeDecree(v,q.decree.id,c,()=>.999).state,v);
 }
 assert.equal(quote(s,'siphon_sector_treasury').eligible,false);
});

test('a controlled elected title without a real appointment station and public election record cannot authorize public spending',()=>{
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
 assert.equal(quote(s,'declare_emergency_powers').eligible,false);
 assert.equal(executeRegimeDecree(s,'declare_emergency_powers',c,()=>.999).state,s);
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
