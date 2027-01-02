import {withFixtureEarnedHistoricalAuthority} from '../testing/historicalProofFixture';
import {historicalApexGate,historicalThroneCost} from './governance/historicalAuthority';
import {getSovereignTreasuryView,quoteSovereignPublicExpense,quoteSovereignAnnual} from './sovereignScenario/treasury';
import {buildReplayLaunchOptions} from './replay/setup';
import {publicDirective} from './governance/directives';
import {getMaxCommandPoliciesForTier} from './commandHierarchy';
import {actualCareerStation} from './careerNetwork';
import {readApexProof} from './governance/apexProof';
import {deferPromotionReminder} from './simulation/promotionOffer';
import {jobsForEra} from './testCatalog';
import {checkEventChoiceAvailable} from './simulation/eventSelection';
import {withFixtureAuthorityAppointment,withFixtureCurrentAppointment,acknowledgeCareerCeremony} from '../testing/careerProofFixture';
import { getMinigamesForJob } from './catalogIndex';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFileFetcher } from '../testing/catalogFetcher';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  applyMinigameOutcome,
  createCharacter,
  evaluateDivergenceEngine,
  executeGalacticDirective,
  executeJobOperation,
  getAvailableJobOperations,
  getAnnualEconomyBreakdown,
  getAvailableDecreeDoctrines,
  getAvailableDivergenceScenarios,
  getCareerPathSummary,
  getDoctrineCabinetSummary,
  getDynasticSuccessionLaws,
  getEffectiveCommandTier,
  getEffectiveEraData,
  getEventById,
  getGalacticDirectivesForCharacter,
  getJobById,
  getJobsForEra,
  getPromotionOptions,
  getRelevantLoreEntries,
  getSovereigntySummaryForCharacter,
  getTierAuthorityProfile,
  getTransitionById,
  getTransitionOutcomeForCharacter,
  getTransitionOutcomeForFaction,
  hydrateCatalogForEra,
  migrateCharacterState,
  promoteCharacter,
  repealGalacticDecree,
  resolveEraTransition,
  resolveEventChoice,
} from './engine';
import { getMaxDoctrineSlotsForTier } from './doctrineChamber';
import { getJobMinimumAge } from './ageAndRoleGates';
import type { CharacterState,GameCatalog,GalacticCrisisRecord } from './types';

async function loadFullEraCatalog(eraId: string): Promise<GameCatalog> {
  return hydrateCatalogForEra(BASE_CATALOG, eraId, { fetcher: createLocalFileFetcher() });
}
function readyHistoricalFixture(s:CharacterState,c:GameCatalog):CharacterState {
 for(let i=0;i<8;i++){
  if(s.pendingCareerMilestoneId){s=acknowledgeCareerCeremony(s,c);continue;}
  if(s.pendingPromotionOffer){s=deferPromotionReminder(s);continue;}
  if(s.pendingEventId){const e=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;
   const choice=e?.choices.find(ch=>ch.id.startsWith('div_fp_canon::'))??e?.choices.find(ch=>checkEventChoiceAvailable(s,ch,c,e).eligible);
   assert.ok(choice,'actual pending decision '+s.pendingEventId);
   const outcome=resolveEventChoice(s,choice.id,c,()=>.99);assert.ok(outcome.success,outcome.message);s=outcome.state;continue;
  }
  assert.ok(!s.pendingTurningPoint&&!s.guardianRescue&&!s.pendingTransitionId&&s.alive);return s;
 }
 throw Error('Unresolved historical fixture decision');
}


/** Fund public administration only through actual annual settlements. */
function nextPublicYear(s:CharacterState,c:GameCatalog):CharacterState{
 const ready=readyHistoricalFixture(s,c),n=ageUpYear(ready,c,()=>.97);
 assert.equal(n.currentYear,ready.currentYear+1);assert.equal(n.currentJobId,ready.currentJobId);assert.ok(n.sovereignTreasury?.history.some(r=>r.kind==='annual'&&r.year===n.currentYear));
 return readyHistoricalFixture(n,c);
}
function fundPublic(s:CharacterState,c:GameCatalog,sourceId:string):CharacterState{
 let n=readyHistoricalFixture(s,c);for(let i=0;i<9&&!quoteSovereignPublicExpense(n,c,sourceId)?.eligible;i++)n=nextPublicYear(n,c);
 const q=quoteSovereignPublicExpense(n,c,sourceId);assert.ok(q?.eligible,q?.reason??'actual mandate unavailable: '+sourceId);return n;
}
function localContested(s:CharacterState,c:GameCatalog){
 const target=c.planets.find(p=>p.controlling_faction_by_era?.[s.eraId]==='cis_separatists'&&p.id!==s.currentPlanetId);assert.ok(target);
 const crisis:GalacticCrisisRecord={id:'qa-scoped-dispute',templateId:'controlled',title:'Local dispute',summary:'Controlled actual dated faction-connected dispute.',category:'annexation',eraId:s.eraId,startedYear:s.currentYear,yearsElapsed:0,totalYears:4,challengerFactionId:s.factionId,defenderFactionId:'cis_separatists',worldsAtStake:[{planetId:target.id,planetName:target.name}],escalation:20,playerStanceTakenThisYear:null,playerInterventionCount:0};
 return {target,state:{...s,galacticState:{...s.galacticState!,activeCrises:[crisis]}}};
}
function foundForPublic(s:CharacterState,c:GameCatalog):CharacterState{
 const f=executeGalacticDirective(s,'diverge_timeline',c,()=>.1);assert.ok(f.success,f.message);return f.state;
}
function directChancellor(c:GameCatalog):CharacterState{
 const options=buildReplayLaunchOptions('sovereign_chancellor',11603,'casual','Public policy ruler',{situation:'established'})!;
 const base=createCharacter(c,options);return {...base,stats:{...base.stats,intellect:95,charisma:95,combat:95},factionRep:{...base.factionRep,[base.factionId]:90}};
}

test('Tier Authority Profile scales galactic impact monotonically from Tier 1 (0%) to Tier 20 (100%) across 13 core directives', async () => {
  const catalog = await loadFullEraCatalog('clone_wars');

  // Unassigned citizen -> Tier 0 (0% impact)
  const unassigned = createCharacter(catalog, {
    name: 'Jace Sol',
    speciesId:'human',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',
    startingAge: 22,homeworld:'Coruscant',
  });
  const tier0 = getTierAuthorityProfile(unassigned, catalog);
  assert.equal(tier0.rankTier, 0);
  assert.equal(tier0.impactPct, 0);

  // Tier 1 Clone Trooper -> 0% galactic impact (personal/local scope), only field_operation unlocked
  const tier1State = withFixtureCurrentAppointment({
    ...unassigned,
    currentJobId: 'cw_rep_navy_cadet',
    highestRankTier: 1,
  },catalog);
  const tier1 = getTierAuthorityProfile(tier1State, catalog);
  assert.equal(tier1.rankTier, 1);
  assert.equal(tier1.impactPct, 0);

  const tier1Directives = getGalacticDirectivesForCharacter(tier1State, catalog);
  const unlockedTier1 = tier1Directives.filter((d) => d.unlocked);
  assert.equal(unlockedTier1.length, 1);
  assert.equal(unlockedTier1[0].id, 'field_operation');

  // Tier 5 Sector Governor-General -> 0% galactic impact (local/operational scope), unlocks 6 directives
  const tier5State = withFixtureCurrentAppointment({
    ...unassigned,
    currentJobId: 'cw_rep_sector_governor',
    highestRankTier: 5,
  },catalog);
  const tier5 = getTierAuthorityProfile(tier5State, catalog);
  assert.equal(tier5.rankTier, 5);
  assert.equal(tier5.impactPct, 0);

  const tier5Directives = getGalacticDirectivesForCharacter(tier5State, catalog);
  const unlockedTier5Ids = tier5Directives.filter((d) => d.unlocked).map((d) => d.id);
  assert.deepEqual(unlockedTier5Ids,['field_operation','special_assignment']);
  assert.ok(tier5Directives.filter(d=>publicDirective(d.id)).every(d=>!d.unlocked));

  // Tier 14 Threshold -> 25% galactic impact; Tier 15 True Supremacy -> 45% impact, all 13 core directives unlocked
  const thresholdState = withFixtureCurrentAppointment({
    ...unassigned,
    age: 50, // Simulated senior leader, beyond the creator's age-30 start cap.
    currentJobId: 'cw_rep_supreme_chancellor_t14',
    highestRankTier: 14,
  },catalog);
  const tier14 = getTierAuthorityProfile(thresholdState, catalog);
  assert.equal(tier14.rankTier, 14);
  assert.equal(tier14.impactPct, 25);

  const unearnedState = withFixtureCurrentAppointment({
    ...unassigned,
    age: 50,
    currentJobId: 'cw_rep_supreme_chancellor_t15',
    highestRankTier: 15,credits:2000000,actionsRemaining:5,
  },catalog);
  assert.ok(!getGalacticDirectivesForCharacter(unearnedState,catalog).find(d=>d.id==='diverge_timeline')?.unlocked);
  const chancellorState=withFixtureEarnedHistoricalAuthority(unearnedState,catalog);
  const tier15 = getTierAuthorityProfile(chancellorState, catalog);
  assert.equal(tier15.rankTier, 15);
  assert.equal(tier15.impactPct, 45);
  assert.equal(tier15.trackCategory, 'political');

  const tier15Directives = getGalacticDirectivesForCharacter(chancellorState, catalog);
  assert.equal(tier15Directives.length, 13);
  assert.ok(tier15Directives.find(d=>d.id==='diverge_timeline')?.unlocked);
  assert.ok(!tier15Directives.find(d=>d.id==='annex_planet')?.unlocked);
  for(const d of tier15Directives.filter(d=>publicDirective(d.id)&&d.id!=='supreme_decree'&&d.unlocked))assert.ok(quoteSovereignPublicExpense(chancellorState,catalog,'directive:'+d.id)?.eligible);

  // Tier 20 Cosmic Apex -> 100% impact
  const tier20Job = catalog.jobs.find((j) => j.id==='cw_rep_supreme_chancellor_t20')!;
  const tier20 = getTierAuthorityProfile(
    withFixtureCurrentAppointment({ ...unassigned, age: Math.max(50,getJobMinimumAge(tier20Job)), currentJobId: tier20Job.id, highestRankTier: 20 },catalog),
    catalog
  );
  assert.equal(tier20.rankTier, 20);
  assert.equal(tier20.impactPct, 100);
});

test('Low-tier directives have minimal impact (+1% hegemony) while high-tier directives annex worlds, enact permanent decrees, and diverge the timeline', async () => {
  const catalog = await loadFullEraCatalog('clone_wars');
  const baseChar = createCharacter(catalog, {
    name: 'Valen Tarkin',
    eraId: 'clone_wars',speciesId:'human',
    factionId: 'galactic_republic',
    startingAge:30,homeworld:'Coruscant',
  },()=>.45);

  // Tier 1 Field Operation: minimal +1% hegemony shift
  const tier1Char = withFixtureCurrentAppointment({
    ...baseChar,
    currentJobId: 'cw_rep_navy_cadet',
    highestRankTier: 1,
    credits: 50000,
  },catalog);
  const initialRepPower =
    tier1Char.galacticState?.factionPowerBalance.galactic_republic ?? 50;
  const fieldRes = executeGalacticDirective(tier1Char, 'field_operation', catalog, () => 0.1);
  assert.equal(fieldRes.success, true);
  const postFieldPower =
    fieldRes.state.galacticState?.factionPowerBalance.galactic_republic ?? 0;
  assert.equal(postFieldPower - initialRepPower, 1);

  // Tier 1 attempting Supreme Decree or Timeline Divergence is blocked
  const blockedDecree = executeGalacticDirective(tier1Char, 'supreme_decree', catalog, () => 0.1);
  assert.equal(blockedDecree.success, false);
  assert.equal(blockedDecree.outcome, 'blocked');

  // Tier 15 True Supremacy leader executing high-tier directives
  const supremeChar = withFixtureEarnedHistoricalAuthority({
    ...baseChar,
    age: 50,
    currentJobId: 'cw_rep_supreme_chancellor_t15',
    highestRankTier: 15,
    credits: 500000,actionsRemaining:6,
    stats: {
      health: 95,
      morale: 95,
      intellect: 95,
      combat: 95,
      charisma: 95,
    },
  },catalog);

  // Idle/unknown target never grants public territory. A fully earned, funded
  // alternate office can act on an exact newly documented faction dispute.
  const arbitrary=executeGalacticDirective(supremeChar,'annex_planet',catalog,()=>{throw Error('blocked target RNG')});assert.equal(arbitrary.state,supremeChar);
  const divergeRes=executeGalacticDirective(supremeChar,'diverge_timeline',catalog,()=>.1);
  assert.ok(divergeRes.success,divergeRes.message);assert.equal(divergeRes.state.credits,supremeChar.credits-historicalThroneCost(getJobById(catalog,supremeChar.currentJobId)!));
  assert.equal(divergeRes.state.yearsInCurrentJob,0);assert.equal(divergeRes.state.promotionMerit,0);assert.equal(readApexProof(divergeRes.state),undefined);assert.ok(actualCareerStation(divergeRes.state,catalog));
  const earned=withFixtureEarnedHistoricalAuthority({...divergeRes.state,factionRep:{...divergeRes.state.factionRep,galactic_republic:90}},catalog);
  let funded=earned;const office=getJobById(catalog,funded.currentJobId,funded)!;const annexCost=Math.max(2000,Math.round(office.salary*.35/100)*100);for(let i=0;i<6&&(getSovereignTreasuryView(funded,catalog)?.spendable??0)<annexCost;i++)funded=nextPublicYear(funded,catalog);const q=localContested(funded,catalog);
  const annexRes=executeGalacticDirective(q.state,'annex_planet',catalog,()=>.1,{targetPlanetId:q.target.id});assert.ok(annexRes.success,annexRes.message);assert.equal(annexRes.state.credits,q.state.credits);
  assert.deepEqual(annexRes.state.galacticState?.planetControlOverrides,{...q.state.galacticState?.planetControlOverrides,[q.target.id]:'galactic_republic'});
  assert.equal(divergeRes.state.galacticState?.timelineMode, 'divergent');
  assert.ok(divergeRes.state.galacticState?.activeAlternateEra);
  assert.equal(
    divergeRes.state.galacticState?.activeAlternateEra?.name,
    'The Ruusan Sovereign Republic'
  );

  // Effective era data now reflects the procedural Alternate Era
  const effectiveEra = getEffectiveEraData(divergeRes.state, catalog);
  assert.equal(effectiveEra?.name, 'The Ruusan Sovereign Republic');
  assert.ok((effectiveEra?.galacticMilestones.length ?? 0) >= 4);

  // Procedural Sovereign jobs and events are registered and queryable via explicit save-scoped getJobById & getEventById
  const sovereignJobId = divergeRes.state.currentJobId;
  assert.ok(sovereignJobId);
  const sovereignJob = getJobById(catalog, sovereignJobId, divergeRes.state);
  assert.ok(sovereignJob, 'Expected procedural sovereign job to resolve via getJobById');
  assert.equal(sovereignJob?.rankTier, 15);
  assert.ok(
    sovereignJob?.rankLabel.startsWith('Tier XV'),
    `Expected Tier XV label, got ${sovereignJob?.rankLabel}`
  );
  assert.equal(divergeRes.state.highestRankTier, 15);

  const altJobs = divergeRes.state.galacticState?.activeAlternateEra?.proceduralJobs ?? [];
  assert.equal(altJobs[1]?.rankTier, 14);
  assert.equal(altJobs[2]?.rankTier, 13);

  const eraJobs = getJobsForEra(catalog, divergeRes.state.eraId, undefined, divergeRes.state);
  assert.ok(
    eraJobs.some((j) => j.id.startsWith('alt_')),
    'Expected procedural alternate-timeline jobs in getJobsForEra'
  );

  const procEvent = divergeRes.state.galacticState?.activeAlternateEra?.proceduralEvents[0];
  assert.ok(procEvent);
  assert.ok(getEventById(catalog, procEvent.id, divergeRes.state), 'Expected procedural event to resolve via getEventById');

  // Procedural lore entry is prioritized at the top of getRelevantLoreEntries
  const relevantLore = getRelevantLoreEntries(divergeRes.state, catalog);
  assert.ok(relevantLore.length > 0);
  assert.ok(relevantLore[0].id.startsWith('lore_alt_era_'));
});

test('Divergent timeline suspends predetermined Order 66 era transition at 19 BBY while high-tier leaders in canonical timeline can diverge during Order 66', async () => {
  const authored=await loadFullEraCatalog('clone_wars');
  const catalog={...authored,jobs:[...authored.jobs,...jobsForEra('reign_of_empire')]};
  const order66 = getTransitionById(catalog, 'trans_19_bby_order_66');
  assert.ok(order66, 'Expected Order 66 transition in transitions.json');

  // Base getTransitionOutcomeForFaction remains 3 canonical choices
  const baseFactionOutcome = getTransitionOutcomeForFaction(order66, 'galactic_republic');
  assert.equal(baseFactionOutcome.choices.length, 3);

  // Matched ordinary civilian/posting at the genuinely pending annual boundary.
  const rookieBase=createCharacter(catalog,{name:'Naval cadet',eraId:'clone_wars',factionId:'galactic_republic',speciesId:'human',homeworld:'Coruscant',startingAge:21,startingYear:-20},()=>.45);
  const rookie=ageUpYear(withFixtureCurrentAppointment({...rookieBase,currentJobId:'cw_rep_navy_cadet',highestRankTier:1},catalog),catalog,()=>.99);
  assert.equal(rookie.pendingTransitionId,order66.id);
  assert.equal(getTransitionOutcomeForCharacter(order66,rookie,catalog).choices.length,3);

  const base=createCharacter(catalog,{name:'Chancellor Kaelen Vey',eraId:'clone_wars',factionId:'galactic_republic',speciesId:'human',homeworld:'Coruscant',startingAge:30,startingYear:-22},()=>.45);
  const earned=withFixtureEarnedHistoricalAuthority({...base,age:50,currentJobId:'cw_rep_supreme_chancellor_t15',highestRankTier:15,credits:1000000,actionsRemaining:6,stats:{health:95,morale:95,intellect:95,combat:95,charisma:95},factionRep:{...base.factionRep,galactic_republic:90}},catalog);
  assert.equal(earned.currentYear,-21);
  const beforeBoundary=readyHistoricalFixture(ageUpYear(readyHistoricalFixture(earned,catalog),catalog,()=>.99),catalog);
  assert.equal(beforeBoundary.currentYear,-20);
  const highGeneral=ageUpYear(beforeBoundary,catalog,()=>.99);
  assert.equal(highGeneral.pendingTransitionId,order66.id);
  const generalOutcome = getTransitionOutcomeForCharacter(order66, highGeneral, catalog);
  assert.equal(generalOutcome.choices.length, 5);
  const divChoice = generalOutcome.choices.find((c) => c.isTimelineDivergence);
  assert.ok(divChoice, 'Expected Sovereign Timeline Divergence choice for Tier 15 leader');
  const preserveChoice = generalOutcome.choices.find((c) => c.isFactionPreservation);
  assert.ok(preserveChoice, 'Expected Faction Preservation choice for Tier 6+ leader');

  // Resolving the divergence choice rewrites the timeline instead of forcing the canonical Galactic Empire transition
  const resolved = resolveEraTransition(highGeneral, divChoice.id, catalog, () => 0.1);
  assert.equal(resolved.success,true,resolved.message);
  assert.equal(resolved.state.credits,highGeneral.credits-historicalThroneCost(getJobById(catalog,highGeneral.currentJobId)!));
  assert.equal(resolved.state.promotionMerit,0);assert.equal(resolved.state.yearsInCurrentJob,0);
  assert.equal(resolved.state.pendingTransitionId, null);
  assert.equal(resolved.state.galacticState?.timelineMode, 'divergent');
  assert.ok(resolved.state.galacticState?.activeAlternateEra);
  assert.equal(resolved.state.highestRankTier, 15);
  assert.equal(resolved.state.galacticState?.activeAlternateEra?.proceduralJobs[0]?.rankTier, 15);

  // Independently found an earned charter one year earlier, then cross the real boundary.
  const earlier=executeGalacticDirective(beforeBoundary,'diverge_timeline',catalog,()=>.1);
  assert.ok(earlier.success,earlier.message);
  const agedTo19Bby=ageUpYear(earlier.state,catalog,()=>.99);
  assert.equal(agedTo19Bby.currentYear,-19);
  assert.equal(agedTo19Bby.pendingTransitionId,null,'Predetermined transition must not fire in a genuinely divergent timeline');
});

test('Promotions require longer tier-scaled tenure and faction standing, can be fast-tracked with Duty Merit, and grant impactful Promotion Investiture rewards', async () => {
  const catalog = await loadFullEraCatalog('clone_wars');
  const baseOfficer = createCharacter(
    catalog,
    {
      name: 'Captain Aris Thorne',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      startingAge: 26,
    },
    () => 0.85
  );

  // Tier 2 -> Tier 3 promotion (from cw_rep_junior_representative) requires 4 base years, 20+ Merit, and 65+ faction standing
  const tier2Rep = {
    ...baseOfficer,
    currentJobId: 'cw_rep_junior_representative',
    highestRankTier: 2,
    yearsInCurrentJob: 3,
    promotionMerit: 0,
    stats: {
      health: 75,
      morale: 75,
      intellect: 68,
      combat: 40,
      charisma: 72,
    },
    factionRep: {
      ...baseOfficer.factionRep,
      galactic_republic: 65,
    },
  };

  const branchesBeforeMerit = getPromotionOptions(tier2Rep, catalog);
  assert.ok(branchesBeforeMerit.length >= 1);
  const tier3Branch = branchesBeforeMerit[0];
  assert.equal(tier3Branch.targetJob.rankTier, 3);
  assert.equal(tier3Branch.baseYearsRequired, 4);
  assert.equal(tier3Branch.effectiveYearsRequired, 4);
  assert.equal(tier3Branch.requiredMerit, 20);
  assert.equal(tier3Branch.eligible, false, 'Should require 4 years and 20+ Merit without fast-track');
  assert.ok((tier3Branch.rewardPreview?.signingBonusCredits ?? 0) > 0);
  assert.ok(tier3Branch.rewardPreview?.investitureCommendationName);

  // Winning two distinct job duty minigames awards 44+ Duty Merit; repeats have diminishing returns.
  const [duty, secondDuty] = getMinigamesForJob(getJobById(catalog,tier2Rep.currentJobId)!,catalog);
  assert.ok(duty && secondDuty);
  const firstMinigameRes = applyMinigameOutcome(
    tier2Rep,
    {
      mode: 'job',
      id: duty.id,
      title: 'Senate Committee Debate',
      score: 85,
      won: true,
    },
    catalog
  );
  assert.equal(firstMinigameRes.success, true);
  const afterMinigameRes = applyMinigameOutcome(
    firstMinigameRes.state,
    {
      mode: 'job',
      id: secondDuty.id,
      title: secondDuty.title,
      score: 85,
      won: true,
    },
    catalog
  );
  assert.equal(afterMinigameRes.success, true);
  const afterMinigame = afterMinigameRes.state;
  assert.ok((afterMinigame.promotionMerit ?? 0) >= 40);

  const branchesAfterMerit = getPromotionOptions(afterMinigame, catalog);
  const fastTrackedBranch = branchesAfterMerit[0];
  assert.ok(fastTrackedBranch);
  assert.equal(fastTrackedBranch.effectiveYearsRequired, 3);
  assert.equal(fastTrackedBranch.fastTrackActive, true);
  assert.equal(fastTrackedBranch.eligible, true);

  // Executing promotion grants Signing Bonus credits, +3..+5 command stats, faction hegemony boost, and Tier 3 Investiture Regalia
  const creditsBefore = afterMinigame.credits;
  const charismaBefore = afterMinigame.stats.charisma;
  const hegemonyBefore =
    afterMinigame.galacticState?.factionPowerBalance.galactic_republic ?? 50;

  const promoRes = promoteCharacter(
    afterMinigame,
    catalog,
    fastTrackedBranch.targetJob.id
  );
  assert.equal(promoRes.success, true);
  assert.ok(
    promoRes.state.credits > creditsBefore,
    'Promotion must award Signing Bonus credits'
  );
  assert.ok(
    promoRes.state.stats.charisma > charismaBefore,
    'Promotion must permanently increase command stats'
  );
  const hegemonyAfter =
    promoRes.state.galacticState?.factionPowerBalance.galactic_republic ?? 0;
  assert.ok(hegemonyAfter > hegemonyBefore, 'Promotion must boost faction galactic hegemony');
  assert.ok(
    (promoRes.state.ownedUniqueGear ?? []).some((g) =>
      g.itemId.startsWith('investiture_tier_3_')
    ),
    'Tier 3 promotion must confer procedural Rank Investiture Regalia'
  );
});

test('Expanded Procedural Lore Engine supports selectable Decree Doctrines, Target Planet Annexation, Superprojects, Sabotage, and Alternate Timeline Blueprints', async () => {
  const catalog = await loadFullEraCatalog('clone_wars');
  const chancellor = withFixtureEarnedHistoricalAuthority({
    ...createCharacter(catalog, {
      name: 'Chancellor Sera Valorum',
      eraId: 'clone_wars', speciesId: 'human',
      factionId: 'galactic_republic',
      startingAge: 30,homeworld:'Coruscant',
    },()=>.45),
    age: 44,
    currentJobId: 'cw_rep_supreme_chancellor_t15',
    highestRankTier: 15,
    credits: 450000,
    actionsRemaining: 3,
    stats: {
      health: 95,
      morale: 95,
      intellect: 95,
      combat: 90,
      charisma: 95,
    },
  },catalog);

  // 1. Verify selectable Decree Doctrines and Divergence Scenarios
  const primedChancellor = {
    ...chancellor,
    factionRep: { ...chancellor.factionRep, galactic_republic: 55 },
  };
  const doctrines = getAvailableDecreeDoctrines(primedChancellor, catalog);
  assert.ok(doctrines.length >= 4 && doctrines.length <= 6);
  const scenarios = getAvailableDivergenceScenarios(primedChancellor, catalog);
  assert.ok(scenarios.length >= 4);

  // Exact public policy choices are exercised in separate actual funded direct
  // constitutional starts; each spends its real public account, not private cash.
  const ec=await loadFullEraCatalog('new_republic'),ruler=directChancellor(ec);
  const available=getAvailableDecreeDoctrines(ruler,ec),chosen=available.find(d=>d.unlocked);assert.ok(chosen,available.map(x=>x.lockReasons).join(';'));
  const decreeSpecific=executeGalacticDirective(ruler,'supreme_decree',ec,()=>.1,{doctrineId:chosen.id});assert.ok(decreeSpecific.success,decreeSpecific.message);
  const latest=decreeSpecific.state.galacticState!.activeGalacticDecrees[0];assert.ok(latest.title.includes(chosen.title));assert.ok(latest.publicMandate);
  assert.equal(decreeSpecific.state.credits,ruler.credits);
  const fiscal=quoteSovereignAnnual(decreeSpecific.state,ec)!;assert.equal(fiscal.cabinetRevenue??0,Math.max(0,chosen.annualCreditModifier));assert.equal(fiscal.cabinetUpkeep??0,Math.max(0,-chosen.annualCreditModifier));
  const econ=getAnnualEconomyBreakdown(decreeSpecific.state,ec);assert.ok(!econ.receipt.lines.some(l=>l.sourceId==='decree-revenue'||l.sourceId==='decree-upkeep'));
  const unproven={...ruler,galacticState:{...ruler.galacticState!,activeGalacticDecrees:[latest]}};assert.equal(quoteSovereignAnnual(unproven,ec)?.cabinetRevenue??0,0);assert.equal(quoteSovereignAnnual(unproven,ec)?.cabinetUpkeep??0,0);
  const sabotageRes=executeGalacticDirective(ruler,'black_ops_sabotage',ec,()=>.1);assert.ok(sabotageRes.success,sabotageRes.message);assert.equal(sabotageRes.state.credits,ruler.credits);
  for(const [fid,value] of Object.entries(ruler.galacticState!.factionPowerBalance))if(fid!==ruler.factionId)assert.equal(sabotageRes.state.galacticState!.factionPowerBalance[fid],value);
  const megaRes=executeGalacticDirective(ruler,'commission_superproject',ec,()=>.1);assert.ok(megaRes.success,megaRes.message);assert.deepEqual(megaRes.state.ownedUniqueGear,ruler.ownedUniqueGear);assert.equal(megaRes.state.credits,ruler.credits);assert.ok(megaRes.state.galacticState!.activeGalacticDecrees.some(d=>d.kind==='institution'&&d.annualCreditModifier===0&&d.publicMandate));
  // 6. Selectable procedural Divergence Scenario launches the chosen custom blueprint
  const customScenario = scenarios.find((s) => s.id.startsWith('proc_scen_imperium_'));
  assert.ok(customScenario);
  const divergeCustom = executeGalacticDirective(
    { ...primedChancellor, actionsRemaining: 3, credits: 500000 },
    'diverge_timeline',
    catalog,
    () => 0.1,
    { scenarioId: customScenario.id }
  );
  assert.equal(divergeCustom.success,true,divergeCustom.message);
  assert.equal(divergeCustom.state.credits,500000-historicalThroneCost(getJobById(catalog,primedChancellor.currentJobId)!));
  assert.equal(divergeCustom.state.promotionMerit,0);assert.equal(readApexProof(divergeCustom.state),undefined);
  assert.equal(
    divergeCustom.state.galacticState?.activeAlternateEra?.name,
    customScenario.name
  );
});

test('DivergenceEngine function checks high-tier stat thresholds and allows forcing predetermined historical branches', async () => {
  const catalog = await loadFullEraCatalog('clone_wars');
  const order66 = getTransitionById(catalog, 'trans_19_bby_order_66');
  assert.ok(order66);

  // Low-tier character fails DivergenceEngine evaluation
  const rookie = {
    ...createCharacter(catalog, {
      name: 'Rookie Clone',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      startingAge: 20,
    }),
    currentJobId: 'cw_rep_navy_cadet',
    highestRankTier: 1,
  };
  const rookieEval = evaluateDivergenceEngine(rookie, order66, catalog);
  assert.equal(rookieEval.isEligibleForDivergence, false);
  assert.ok(rookieEval.reasons.length > 0);

  // High-tier Supreme Chancellor (Tier 15) meeting stats successfully evaluates and permits forcing the divergent branch
  const unearned = withFixtureCurrentAppointment({
    ...createCharacter(catalog, {
      name: 'Supreme Chancellor Valorum',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      startingAge: 30,homeworld:'Coruscant',
    }),
    age: 50,
    currentJobId: 'cw_rep_supreme_chancellor_t15',
    highestRankTier: 15,credits:1000000,actionsRemaining:6,
    stats: { health: 95, morale: 95, intellect: 90, combat: 85, charisma: 95 },
    factionRep: { galactic_republic: 80 },
  },catalog);
  assert.ok(historicalApexGate(unearned,catalog).lock);assert.equal(evaluateDivergenceEngine(unearned,order66,catalog).isEligibleForDivergence,false);
  const chancellor=withFixtureEarnedHistoricalAuthority(unearned,catalog);
  const chancellorEval = evaluateDivergenceEngine(chancellor, order66, catalog);
  assert.equal(chancellorEval.isEligibleForDivergence, true);
  assert.equal(chancellorEval.effectiveAuthorityTier, 15);
  assert.equal(chancellorEval.forcedBranchAvailable, true);
  assert.ok(chancellorEval.divergenceChoices.length > 0);
  assert.ok(chancellorEval.divergenceChoices[0].isTimelineDivergence);
});

test('All Supreme and Track-Apex jobs across all 15 eras reach Tier 20; catalog rank alone cannot authorize historical directives', async () => {
  const allEras = BASE_CATALOG.eras.map((e) => e.id);
  let totalSupremeTested = 0;

  for (const eraId of allEras) {
    const catalog = await loadFullEraCatalog(eraId);
    const byId = new Map(catalog.jobs.map((j) => [j.id, j]));

    // Every ladder-apex job in this era must reach Tier 20 (excluding standalone proprietor jobs)
    const terminalJobs = catalog.jobs.filter((j) => {
      if (/_civ_business_owner$/i.test(j.id)) return false;
      const nextIds = [
        ...(j.promotionPath.branchJobIds ?? []),
        ...(j.promotion_paths ?? []),
        ...(j.promotionPath.nextJobId ? [j.promotionPath.nextJobId] : []),
      ].filter((id) => byId.has(id));
      return nextIds.length === 0;
    });

    assert.ok(terminalJobs.length > 0, `Expected terminal supreme jobs in era ${eraId}`);

    for (const supJob of terminalJobs) {
      if(supJob.civilianInstitution) {
        // A civilian department lead completes their own ladder, not a claim to galactic power.
        assert.equal(supJob.rankTier,5);
        const civilian={...createCharacter(catalog,{name:'Civilian Department Lead',eraId,factionId:'independent_civilian',speciesId:'human',startingAge:30}),age:38,currentJobId:supJob.id};
        const profile=getTierAuthorityProfile(civilian,catalog);
        assert.equal(profile.effectiveAuthorityTier,0);
        assert.equal(profile.isTrackApex,false);
        assert.equal(profile.impactPct,0);
        assert.ok(getGalacticDirectivesForCharacter(civilian,catalog).every(d=>!d.unlocked));
        continue;
      }
      if(supJob.serviceGroup && supJob.rankTier<15) {
        // Specialized service postings deliberately end before galactic supremacy.
        assert.equal(supJob.rankTier,4);
        continue;
      }
      assert.equal(
        supJob.rankTier,
        20,
        `Supreme job ${supJob.id} (${supJob.title}) in ${eraId} should reach Tier 20, got Tier ${supJob.rankTier}`
      );

      const charState = withFixtureAuthorityAppointment({
        ...createCharacter(catalog, {
          name: 'Sovereign Leader',
          eraId,
          factionId: supJob.faction,
          startingAge: 30,
          forceSensitive: Boolean(supJob.requirements.force.requiredSensitive),
        },()=>.44),
        age: Math.max(38,getJobMinimumAge(supJob)),
        currentJobId: supJob.id,
        highestRankTier: supJob.rankTier,
        credits: 250000,
      },catalog);

      const profile = getTierAuthorityProfile(charState, catalog);
      assert.equal(
        profile.isTrackApex,
        true,
        `Expected ${supJob.id} to be recognized as Track Apex / Supreme`
      );
      assert.ok(
        profile.effectiveAuthorityTier >= 12,
        `Expected ${supJob.id} effectiveAuthorityTier >= 12, got ${profile.effectiveAuthorityTier}`
      );
      assert.equal(
        profile.impactPct,
        100,
        `Expected ${supJob.id} to have 100% Galactic Impact, got ${profile.impactPct}%`
      );

      const rawTitle={...charState,careerHistory:[],careerNetwork:undefined,yearsInCurrentJob:0};
      const directives = getGalacticDirectivesForCharacter(rawTitle, catalog);
      assert.equal(directives.length, 13);
      assert.ok(directives.every(d=>!d.unlocked),`Raw terminal title ${supJob.id} must not grant actual command`);
      assert.equal(directives.find(d=>d.id==='diverge_timeline')?.unlocked,false);
      totalSupremeTested += 1;
    }
  }

  // Spot-check specific Chancellors & Governors mentioned by user
  const njoCatalog = await loadFullEraCatalog('new_jedi_order');
  const freeWorldsChancellor = njoCatalog.jobs.find((j) => j.id === 'njo_nr_coalition_chancellor');
  assert.equal(freeWorldsChancellor?.rankTier, 12);

  const mwCatalog = await loadFullEraCatalog('mandalorian_wars');
  const freeSectorGovernor = mwCatalog.jobs.find((j) => j.id === 'mw_civ_neutral_governor');
  assert.equal(freeSectorGovernor?.rankTier, 10);

  const dojCatalog = await loadFullEraCatalog('dawn_of_jedi');
  const firstChancellor = dojCatalog.jobs.find((j) => j.id === 'doj_rep_first_chancellor');
  assert.equal(firstChancellor?.rankTier, 12);

  assert.ok(totalSupremeTested >= 100, `Tested ${totalSupremeTested} supreme jobs across all 15 eras`);
  const c=await loadFullEraCatalog('clone_wars'),job=c.jobs.find(j=>j.id==='cw_rep_supreme_chancellor_t20')!;assert.ok(job);
  const citizen=createCharacter(c,{name:'Actual terminal witness',eraId:'clone_wars',factionId:'galactic_republic',speciesId:'human',homeworld:'Coruscant',startingAge:30},()=>.44);
  const actual=withFixtureEarnedHistoricalAuthority({...citizen,age:55,currentJobId:job.id,highestRankTier:20,credits:500000,actionsRemaining:8,stats:{health:95,morale:95,combat:95,intellect:95,charisma:95}},c);
  assert.equal(getGalacticDirectivesForCharacter(actual,c).find(d=>d.id==='diverge_timeline')?.unlocked,true);
  assert.equal(historicalApexGate(actual,c).lock,undefined);
});

test('getSovereigntySummaryForCharacter computes visual Sovereignty Echelon (0-VII) and unified 21-objective Tier I-XX matrix', async () => {
  const catalog = await loadFullEraCatalog('clone_wars');
  const baseChar = createCharacter(catalog, {
    name: 'Kaelen Ordo',
    speciesId:'human',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',
    startingAge: 28,homeworld:'Coruscant',sandboxRules:{history:'adaptive',instability:0},
  },()=>.44);

  // Unassigned -> Sovereignty Level 0, 0/21 strategic objectives
  const lvl0 = getSovereigntySummaryForCharacter(baseChar, catalog);
  assert.equal(lvl0.sovereigntyLevel, 0);
  assert.equal(lvl0.sovereigntyRoman, '0');
  assert.equal(lvl0.unlockedCount, 0);
  assert.equal(lvl0.totalDirectives, 21);
  assert.equal(lvl0.nextUnlockTier, 1);

  // Tier 1 Clone Trooper -> Sovereignty Level 1 (Echelon I), 0% galactic impact, 1/21 objectives
  const lvl1 = getSovereigntySummaryForCharacter(
    { ...baseChar, currentJobId: 'cw_rep_clone_trooper', highestRankTier: 1 },
    catalog
  );
  assert.equal(lvl1.sovereigntyLevel, 1);
  assert.equal(lvl1.sovereigntyRoman, 'I');
  assert.equal(lvl1.impactPct, 0);
  assert.equal(lvl1.unlockedCount, 1);
  assert.equal(lvl1.nextUnlockTier, 2);
  assert.equal(lvl1.echelons[0].status, 'active');
  assert.equal(lvl1.echelons[1].status, 'locked');

  // Tier 5 Sector Governor-General -> Sovereignty Level 3 (Echelon III), 0% galactic impact, 6/21 objectives
  const lvl3 = getSovereigntySummaryForCharacter(
    { ...baseChar, currentJobId: 'cw_rep_sector_governor', highestRankTier: 5 },
    catalog
  );
  assert.equal(lvl3.sovereigntyLevel, 3);
  assert.equal(lvl3.sovereigntyRoman, 'III');
  assert.equal(lvl3.impactPct, 0);
  assert.equal(lvl3.unlockedCount,2);
  assert.ok(lvl3.nextUnlockTier===null||lvl3.nextUnlockTier>=3);
  assert.equal(lvl3.echelons[0].status, 'unlocked');
  assert.equal(lvl3.echelons[1].status, 'unlocked');
  assert.equal(lvl3.echelons[2].status, 'active');
  assert.equal(lvl3.echelons[3].status, 'locked');

  const actual15=withFixtureEarnedHistoricalAuthority({...baseChar,currentPlanetId:'coruscant',age:50,currentJobId:'cw_rep_supreme_chancellor_t15',highestRankTier:15,credits:500000,actionsRemaining:8},catalog);
  // True Supremacy (Tier 15) -> Sovereignty Level 5 (Echelon V), 45% galactic impact, isSupreme: true, 16/21 objectives
  const lvl5 = getSovereigntySummaryForCharacter(
    actual15,
    catalog
  );
  assert.equal(lvl5.sovereigntyLevel, 5);
  assert.equal(lvl5.sovereigntyRoman, 'V');
  assert.equal(lvl5.impactPct, 45);
  assert.equal(lvl5.echelons.length, 7);
  assert.equal(lvl5.isSupreme, true);
  assert.equal(lvl5.unlockedCount,lvl5.tierActions.filter(a=>a.unlocked).length);
  assert.equal(lvl5.tierActions.find(a=>a.directiveId==='diverge_timeline')?.unlocked,true);
  const raw= getSovereigntySummaryForCharacter(withFixtureAuthorityAppointment({...baseChar,age:50,currentJobId:'cw_rep_supreme_chancellor_t15',highestRankTier:15},catalog),catalog);assert.equal(raw.tierActions.find(a=>a.directiveId==='diverge_timeline')?.unlocked,false);
  assert.equal(lvl5.totalDirectives, 21);
  assert.equal(lvl5.nextUnlockTier, 16);
  assert.equal(lvl5.nextUnlockTierRoman, 'Tier XVI');
  assert.equal(lvl5.echelons[4].status, 'active');
  assert.equal(lvl5.echelons[5].status, 'locked');

  // Tier 16 -> Echelon VI (60% Galactic Impact), next unlock Tier XVII
  const t16Job = catalog.jobs.find((j) => j.id==='cw_rep_supreme_chancellor_t16')!;
  const lvl6 = getSovereigntySummaryForCharacter(
    withFixtureCurrentAppointment({ ...baseChar, age: Math.max(50,getJobMinimumAge(t16Job)), currentJobId: t16Job.id, highestRankTier: 16 },catalog),
    catalog
  );
  assert.equal(lvl6.sovereigntyLevel, 6);
  assert.equal(lvl6.sovereigntyRoman, 'VI');
  assert.equal(lvl6.impactPct, 60);
  assert.equal(lvl6.nextUnlockTier, 17);
  assert.equal(lvl6.echelons[5].status, 'active');

  // Tier 20 -> Echelon VII (100% Impact), all 21/21 objectives unlocked (with heir), 5 Doctrine Slots, 6 Subordinate Seats
  const t20Job = catalog.jobs.find((j) => j.id==='cw_rep_supreme_chancellor_t20')!;
  const lvl7NoChild = getSovereigntySummaryForCharacter(
    withFixtureCurrentAppointment({ ...baseChar, age: Math.max(50,getJobMinimumAge(t20Job)), currentJobId: t20Job.id, highestRankTier: 20 },catalog),
    catalog
  );
  assert.equal(lvl7NoChild.nextUnlockTier, null, 'Childless Tier 20 sovereign should not show Tier 14 as next rank unlock');

  const lvl7Char = withFixtureCurrentAppointment({
    ...baseChar,currentPlanetId:'coruscant',
    age: Math.max(50,getJobMinimumAge(t20Job)),
    currentJobId: t20Job.id,
    highestRankTier: 20,credits:500000,actionsRemaining:8,
    relationships: [
      ...baseChar.relationships,
      {
        id: 'rel_heir_test',
        name: 'Galen',
        role: 'Child',
        species: 'Human',
        affinity: 85,
        isChild: true,
        age: 14,
      },
    ],
  },catalog);
  const lvl7 = getSovereigntySummaryForCharacter(lvl7Char, catalog);
  assert.equal(lvl7.sovereigntyLevel, 7);
  assert.equal(lvl7.sovereigntyRoman, 'VII');
  assert.equal(lvl7.impactPct, 100);
  assert.equal(lvl7.unlockedCount,lvl7.tierActions.filter(a=>a.unlocked).length);
  assert.equal(lvl7.tierActions.find(a=>a.directiveId==='diverge_timeline')?.unlocked,false,'Terminal rank and living heir are not earned historical authority');
  assert.equal(lvl7.totalDirectives, 21);
  assert.equal(lvl7.nextUnlockTier, null);
  assert.equal(lvl7.echelons[6].status, 'active');
  assert.equal(lvl7.tierActions.filter(a=>a.actionSource==='directive').length,13);
  for(const action of lvl7.tierActions.filter(a=>a.actionSource==='directive'))assert.equal(action.unlocked,getGalacticDirectivesForCharacter(lvl7Char,catalog).find(d=>d.id===action.directiveId)?.unlocked);
  assert.equal(getMaxDoctrineSlotsForTier(18), 5);
  assert.equal(getEffectiveCommandTier(lvl7Char, catalog).maxSubordinates, 0);
  assert.equal(getEffectiveCommandTier(lvl7Char, catalog).maxPolicies, 0,'Ruler uses scoped public government, not old private command controls');
  const laws=getDynasticSuccessionLaws(lvl7Char,catalog);assert.equal(laws.length,4);
  assert.ok(laws.every(l=>l.unlocked&&l.guaranteedHeirTier===1),'Actual ruler can record succession principles without automatically appointing an heir');
  assert.ok(getDynasticSuccessionLaws({...lvl7Char,currentPlanetId:'naboo'},catalog).every(l=>!l.unlocked),'Away from actual governing seat no private constitutional filing');
  assert.ok(getDynasticSuccessionLaws({...lvl7Char,credits:0},catalog).every(l=>!l.unlocked),'Actual private filing must be affordable');
});

test('Imperial Commodore (Tier 9) and Tier 10-11 officers cannot claim throne; verified Tier 6+ preservation and earned Tier 15 route remain distinct', async () => {
  // 1. Imperial Commodore (Tier 9) in Galactic Civil War (age_of_rebellion)
  const gcwCatalog = await loadFullEraCatalog('age_of_rebellion');
  const commodoreJob = gcwCatalog.jobs.find((j) => j.id === 'gcw_imp_navy_commodore');
  assert.ok(commodoreJob, 'Expected gcw_imp_navy_commodore in age_of_rebellion');
  assert.equal(commodoreJob.rankTier, 9);

  const endor = getTransitionById(gcwCatalog, 'trans_4_aby_endor');
  assert.ok(endor, 'Expected trans_4_aby_endor transition');

  const baseCommodore = createCharacter(gcwCatalog, {
    name: 'Commodore Gideon Vey',
    eraId: 'age_of_rebellion',
    speciesId: 'human',
    factionId: 'galactic_empire',
    startingAge: 30,homeworld:'Coruscant',sandboxRules:{history:'adaptive',instability:0},
  },()=>.44);
  const commodore = withFixtureCurrentAppointment({
    ...baseCommodore,
    age: 42,
    currentYear: 4,
    credits: 350000,
    actionsRemaining: 5,
    currentJobId: commodoreJob.id,
    highestRankTier: 9,
    yearsInCurrentJob: 3,
    pendingTransitionId: endor.id,
    stats: { health: 90, morale: 90, intellect: 90, combat: 88, charisma: 92 },
    statProfile: baseCommodore.statProfile
      ? {
          ...baseCommodore.statProfile,
          caps: { intellect: 100, combat: 100, charisma: 100, forceLevel: 100 },
        }
      : undefined,
    factionRep: { galactic_empire: 95 },
  },gcwCatalog);

  // Strict earned Tier 15+ gate: Tier 9 Commodore cannot execute diverge_timeline
  const commodoreDirectives = getGalacticDirectivesForCharacter(commodore, gcwCatalog);
  const preserveDir = commodoreDirectives.find((d) => d.id === 'preserve_faction_regime');
  const divergeDir = commodoreDirectives.find((d) => d.id === 'diverge_timeline');
  assert.equal(preserveDir?.unlocked, true, 'Tier 9 Commodore unlocks Tier 6+ preserve_faction_regime');
  assert.equal(divergeDir?.unlocked, false, 'Tier 9 Commodore MUST NOT unlock earned Tier 15+ diverge_timeline');

  const blockedThrone = executeGalacticDirective(commodore, 'diverge_timeline', gcwCatalog, () => 0.1);
  assert.equal(blockedThrone.success, false);
  assert.equal(blockedThrone.outcome, 'blocked');

  // DivergenceEngine & Endor transition: Tier 9 gets ONLY preservation choice, NOT throne divergence
  const commEval = evaluateDivergenceEngine(commodore, endor, gcwCatalog);
  assert.equal(commEval.isEligibleForDivergence, false);
  const endorOutcome = getTransitionOutcomeForCharacter(endor, commodore, gcwCatalog);
  assert.equal(
    endorOutcome.choices.some((c) => c.isTimelineDivergence),
    false,
    'Tier 9 Commodore must NOT receive Emperor/Sovereign timeline divergence choice at Endor'
  );
  const preserveEndorChoice = endorOutcome.choices.find((c) => c.isFactionPreservation);
  assert.ok(preserveEndorChoice, 'Tier 9 Commodore MUST receive Tier 6+ Faction Preservation choice at Endor');

  // Preserving the Empire keeps the player at Tier 9 Commodore and prevents Imperial dissolution
  await loadFullEraCatalog(endor.to_era);
  const preservedRes = resolveEraTransition(commodore, preserveEndorChoice.id, gcwCatalog, () => 0.1);
  assert.equal(preservedRes.success,true,preservedRes.message);
  assert.equal(preservedRes.state.eraId, 'age_of_rebellion');
  assert.equal(preservedRes.state.factionId, 'galactic_empire');
  assert.equal(preservedRes.state.currentJobId, 'gcw_imp_navy_commodore');
  assert.equal(getTierAuthorityProfile(preservedRes.state, gcwCatalog).rankTier, 9);
  assert.equal(preservedRes.state.galacticState?.timelineMode, 'divergent');
  assert.equal(preservedRes.state.galacticState?.activeAlternateEra?.preservedOnly, true);
  assert.equal(preservedRes.state.galacticState?.activeAlternateEra?.sovereignClaimed, false);

  // Actual linked promotions: real operations and annual service in the
  // preserved regime, not synthetic rank jumps or tenure counters.
  let risingImp:CharacterState={...preservedRes.state,actionsRemaining:10};
  for(let step=0;step<6;step++){
    risingImp=acknowledgeCareerCeremony(risingImp,gcwCatalog);
    const from=getJobById(gcwCatalog,risingImp.currentJobId!,risingImp)!,rank=from.rankTier;
    if(rank>=15)break;
    if(rank===10||rank===11){assert.equal(getGalacticDirectivesForCharacter(risingImp,gcwCatalog).find(d=>d.id==='diverge_timeline')?.unlocked,false);assert.equal(executeGalacticDirective(risingImp,'diverge_timeline',gcwCatalog,()=>{throw Error('Ineligible lower tier used RNG')}).state,risingImp);}
    for(let year=0;year<16;year++){
      risingImp=deferPromotionReminder(risingImp);
      for(const duty of getAvailableJobOperations(risingImp,gcwCatalog).slice(0,3)){
        const outcome=executeJobOperation(risingImp,duty.id,gcwCatalog,()=>0);assert.ok(outcome.success&&outcome.passed,duty.id+': '+outcome.message);risingImp=outcome.state;
      }
      const eligible=getPromotionOptions(risingImp,gcwCatalog).filter(o=>o.eligible).sort((a,b)=>Number(b.targetJob.id===from.promotionPath.nextJobId)-Number(a.targetJob.id===from.promotionPath.nextJobId)||a.targetJob.rankTier-b.targetJob.rankTier)[0];
      if(eligible){const p=promoteCharacter(risingImp,gcwCatalog,eligible.targetJob.id);assert.ok(p.success,p.message);risingImp=p.state;break;}
      const beforeYear=risingImp.currentYear,jobId=risingImp.currentJobId;
      risingImp=acknowledgeCareerCeremony(ageUpYear(risingImp,gcwCatalog,()=>.99),gcwCatalog);
      assert.equal(risingImp.currentYear,beforeYear+1);assert.equal(risingImp.currentJobId,jobId);assert.ok(risingImp.alive);
    }
    assert.ok((getJobById(gcwCatalog,risingImp.currentJobId!,risingImp)?.rankTier??0)>rank,`Could not earn next tier from ${rank} ${from.id} -> ${from.promotionPath.nextJobId}; now ${risingImp.currentJobId}: ${getPromotionOptions(risingImp,gcwCatalog).map(o=>o.targetJob.id+':'+o.eligible+':'+o.reasons.join('; ')).join('|')}`);
  }
  risingImp=acknowledgeCareerCeremony(risingImp,gcwCatalog);
  assert.equal(getGalacticDirectivesForCharacter(risingImp,gcwCatalog).find(d=>d.id==='diverge_timeline')?.unlocked,false,'Fresh apex rank alone is not a historical mandate');
  risingImp=withFixtureEarnedHistoricalAuthority(risingImp,gcwCatalog);
  const tier15Job = getJobById(gcwCatalog, risingImp.currentJobId!, risingImp);
  assert.ok(tier15Job && tier15Job.rankTier >= 15, 'Commodore promoted cleanly to Tier 15+');

  // Once at Tier 15+ inside the preserved Empire, Claim True Supremacy unlocks!
  const tier15Directives = getGalacticDirectivesForCharacter(risingImp, gcwCatalog);
  const claimThroneDir = tier15Directives.find((d) => d.id === 'diverge_timeline');
  assert.equal(claimThroneDir?.unlocked, true);
  assert.match(claimThroneDir?.title ?? '', /Claim True Supremacy/i);

  const crownedRes = executeGalacticDirective(
    {
      ...risingImp,
      actionsRemaining: 5,
      credits: 500000,
      pendingCareerMilestoneId: null,
      pendingEventId: null,
      pendingTransitionId: null,
    },
    'diverge_timeline',
    gcwCatalog,
    () => 0.1
  );
  assert.equal(crownedRes.success, true, crownedRes.message);
  assert.equal(crownedRes.state.galacticState?.activeAlternateEra?.sovereignClaimed, true);
  assert.equal(crownedRes.state.galacticState?.activeAlternateEra?.preservedOnly, false);
  assert.equal(getTierAuthorityProfile(crownedRes.state, gcwCatalog).rankTier, 15);

  // 2. Verify Tier 6+ preserve_faction_regime works across ALL catalog eras and ALL active factions
  for (const era of BASE_CATALOG.eras) {
    const eraCatalog = await loadFullEraCatalog(era.id);
    const activeFactions = Array.from(new Set(eraCatalog.jobs.map((j) => j.faction)));
    for (const factionId of activeFactions) {
      const tier6Job =
        eraCatalog.jobs.find((j) => j.faction === factionId && j.rankTier >= 6 && j.rankTier < 12) ??
        eraCatalog.jobs.find((j) => j.faction === factionId && j.rankTier >= 6);
      assert.ok(tier6Job, `Expected Tier 6+ job for faction ${factionId} in era ${era.id}`);
      const leader = withFixtureCurrentAppointment({
        ...createCharacter(eraCatalog, {
          name: 'Regime Defender',
          eraId: era.id,
          factionId,
          startingAge: 30,
          speciesId:tier6Job.requirements.species?.[0]??'human',originId:tier6Job.requirements.originId as CharacterState['originId'],
          forceSensitive: Boolean(tier6Job.requirements.force.requiredSensitive||tier6Job.requirements.force_sensitivity),
        },()=>.44),
        age:Math.max(45,getJobMinimumAge(tier6Job)),currentJobId: tier6Job.id,
        highestRankTier: tier6Job.rankTier,
        yearsInCurrentJob: 4,
        credits: 200000,
        actionsRemaining: 4,
        stats: { health: 90, morale: 90, intellect: 90, combat: 90, charisma: 90 },
        factionRep: { [factionId]: 90 },
      },eraCatalog);
      const pres = executeGalacticDirective(leader, 'preserve_faction_regime', eraCatalog, () => 0.1);
      if(factionId==='independent_civilian'||tier6Job.civilianInstitution){assert.equal(pres.success,false);assert.equal(pres.state,leader);continue;}
      assert.equal(
        pres.success,
        true,
        `Expected preserve_faction_regime to succeed for ${factionId} in ${era.id}: ${pres.message}`
      );
      assert.equal(pres.state.currentJobId, tier6Job.id);
      assert.equal(pres.state.yearsInCurrentJob, 4);
      assert.equal(pres.state.galacticState?.activeAlternateEra?.sovereignClaimed, false);
    }
  }
});

test('getCareerPathSummary projects stepped Tier 1-20 milestones, requirements, ladder previews, and action shortcuts accurately', async () => {
  const gcwCatalog = await loadFullEraCatalog('age_of_rebellion');
  const {withFixtureCurrentAppointment,doCareerOperation}=await import('../testing/careerProofFixture');
  const {deferPromotionReminder}=await import('./simulation/promotionOffer');
  const {historicalApexGate}=await import('./governance/historicalAuthority');

  // 1. Unassigned adult citizen -> Tier 0, Next Milestone = Tier 1, shortcut opens Job Board
  const unassigned = createCharacter(gcwCatalog, {
    name: 'Recruit Mara',
    eraId: 'age_of_rebellion',
    speciesId: 'human',
    factionId: 'galactic_empire',
    startingAge: 20,
  },()=>.5);
  const path0 = getCareerPathSummary({ ...unassigned, age: 20 }, gcwCatalog);
  assert.equal(path0.currentTier, 0);
  assert.equal(path0.maxTier, 20);
  assert.equal(path0.progressPct, 0);
  assert.equal(path0.nextMilestoneTier, 1);
  assert.deepEqual(path0.milestones.map((m) => m.tier), [1, 3, 6, 10, 13, 14, 15, 18, 20]);
  assert.equal(path0.milestones[0].status, 'current_goal');
  assert.equal(path0.milestones[0].shortcutType, 'open_jobs');

  // 2. Tier 9 Imperial Commodore -> T1/T3/T6 reached, T10 is current_goal, T6 offers preserve_faction
  const commodore = withFixtureCurrentAppointment({
    ...unassigned,
    age: 42,
    credits: 350000,
    actionsRemaining: 5,
    currentJobId: 'gcw_imp_navy_commodore',
    highestRankTier: 9,
    yearsInCurrentJob: 10,
    promotionMerit: 95,
    stats: { health: 90, morale: 90, intellect: 90, combat: 90, charisma: 92 },
    factionRep: { galactic_empire: 95 },
    currentPlanetId:'coruscant',
  },gcwCatalog);
  const passivePath=getCareerPathSummary(commodore,gcwCatalog);
  assert.notEqual(passivePath.milestones.find(m=>m.tier===10)?.shortcutType,'promote_next');
  const worked=doCareerOperation(doCareerOperation(commodore,gcwCatalog,'routine'),gcwCatalog,'tactical');
  const path9 = getCareerPathSummary(worked, gcwCatalog);
  assert.equal(path9.currentTier, 9);
  assert.equal(path9.progressPct, 45);
  assert.equal(path9.nextMilestoneTier, 10);
  assert.equal(path9.isFactionPreserved, false);
  assert.equal(path9.isSovereign, false);
  assert.equal(path9.milestones.find((m) => m.tier === 6)?.status, 'reached');
  assert.equal(path9.milestones.find((m) => m.tier === 6)?.shortcutType, 'preserve_faction');
  const m10Path9 = path9.milestones.find((m) => m.tier === 10)!;
  assert.equal(m10Path9.status, 'current_goal');
  assert.ok(m10Path9.ladderPreview.length >= 1, 'Expected remaining promotion ladder steps toward Tier 10');
  assert.ok(
    m10Path9.ladderPreview[m10Path9.ladderPreview.length - 1].rankTier >= 10,
    'Ladder preview reaches Tier 10+'
  );
  assert.equal(m10Path9.shortcutType, 'promote_next');

  // Preserve the Empire at Tier 9 -> isFactionPreserved becomes true while remaining Tier 9
  const preserved = executeGalacticDirective(commodore, 'preserve_faction_regime', gcwCatalog, () => 0.1);
  assert.equal(preserved.success, true);
  const path9Preserved = getCareerPathSummary(preserved.state, gcwCatalog);
  assert.equal(path9Preserved.isFactionPreserved, true);
  assert.equal(path9Preserved.isSovereign, false);
  assert.equal(path9Preserved.currentTier, 9);
  assert.equal(
    path9Preserved.milestones.find((m) => m.tier === 6)?.requirements.every((r) => r.met),
    true
  );

  // 3. Tier 15+ True Supremacy Officer -> T15 reached, T18 is next milestone (or claim_throne shortcut before divergence)
  const tier14Job = gcwCatalog.jobs.find(j=>j.id==='gcw_imp_grand_admiral')!;
  const tier15Job = gcwCatalog.jobs.find(j=>j.id==='age_of_rebellion_imp_mythic_supreme_lord_admiral')!;
  assert.ok(tier14Job && tier15Job);
  const apexChar = withFixtureCurrentAppointment({
    ...preserved.state,
    currentJobId: tier15Job.id,
    highestRankTier: tier15Job.rankTier,
    actionsRemaining: 6,
    yearsInCurrentJob:0,apexPromotionProof:undefined,
    credits: 500000,
    pendingCareerMilestoneId: null,
    pendingEventId: null,
    pendingTransitionId: null,
  },gcwCatalog);
  const path14 = getCareerPathSummary(withFixtureCurrentAppointment({ ...apexChar, currentJobId: tier14Job.id, highestRankTier: 14 },gcwCatalog), gcwCatalog);
  assert.equal(path14.currentTier, 14);
  assert.equal(path14.nextMilestoneTier, 15);
  const m15Path14 = path14.milestones.find((m) => m.tier === 15)!;
  assert.equal(m15Path14.status, 'current_goal');

  // 4. Tier 15 Sovereign -> T15 reached, T18 is next milestone (75%)
  let earned=doCareerOperation(doCareerOperation(apexChar,gcwCatalog,'routine'),gcwCatalog,'tactical');
  earned=deferPromotionReminder(acknowledgeCareerCeremony(ageUpYear(earned,gcwCatalog,()=>.97),gcwCatalog));
  earned=doCareerOperation(earned,gcwCatalog,'routine');
  assert.equal(historicalApexGate(earned,gcwCatalog).lock,undefined);
  const crowned = executeGalacticDirective(earned, 'diverge_timeline', gcwCatalog, () => 0.1);
  assert.equal(crowned.success, true, crowned.message);
  const path15 = getCareerPathSummary(crowned.state, gcwCatalog);
  assert.equal(path15.currentTier, 15);
  assert.equal(path15.progressPct, 75);
  assert.equal(path15.isSovereign, true);
  assert.equal(path15.nextMilestoneTier, 18);

  // 5. Tier 20 Cosmic Apex -> 100%, all 8 milestones reached, nextMilestoneTier === null
  const tier20Job = gcwCatalog.jobs.find(j=>j.id==='age_of_rebellion_imp_mythic_supreme_lord_admiral_t20')!;
  assert.ok(tier20Job);
  const path20 = getCareerPathSummary(
    withFixtureCurrentAppointment({ ...apexChar, currentJobId: tier20Job.id, highestRankTier: 20 },gcwCatalog),
    gcwCatalog
  );
  assert.equal(path20.currentTier, 20);
  assert.equal(path20.progressPct, 100);
  assert.equal(path20.nextMilestoneTier, null);
  assert.equal(
    path20.milestones.every((m) => m.status === 'reached'),
    true
  );
});

test('Doctrine Chamber: faction/era tailoring, gear-assisted gates, slot caps, institutional separation, negative upkeep & repeal/swap cooldown', async () => {
  const cwCatalog = await loadFullEraCatalog('clone_wars');
  const gcwCatalog = await loadFullEraCatalog('age_of_rebellion');

  // 1. Tailoring across factions & eras
  const jediMasterJob = cwCatalog.jobs.find((j) => j.faction === 'jedi_order' && j.rankTier >= 7)!;
  const jediChar = {
    ...createCharacter(cwCatalog, {
      name: 'Master Kael Vos',
      speciesId: 'human',
      eraId: 'clone_wars',
      factionId: 'jedi_order',
      startingAge: 38,
      forceSensitive: true,
    }),
    currentJobId: jediMasterJob.id,
    highestRankTier: jediMasterJob.rankTier,
    forceLevel: 78,
    factionRep: { jedi_order: 50 },
    credits: 300000,
    stats: { health: 90, morale: 90, intellect: 80, combat: 75, charisma: 75 },
  };
  const jediDocs = getAvailableDecreeDoctrines(jediChar, cwCatalog);
  assert.ok(
    jediDocs.some((d) => d.id === 'doc_jedi_wayseeker_mandate'),
    'Jedi Order should receive tailored Jedi doctrines'
  );

  const moffJob = gcwCatalog.jobs.find((j) => j.faction === 'galactic_empire' && j.rankTier >= 7)!;
  const impChar = {
    ...createCharacter(gcwCatalog, {
      name: 'Moff Cassian Bren',
      speciesId: 'human',
      eraId: 'age_of_rebellion',
      factionId: 'galactic_empire',
      startingAge: 42,
    }),
    currentJobId: moffJob.id,
    highestRankTier: moffJob.rankTier,
    factionRep: { galactic_empire: 50 },
    credits: 300000,
    stats: { health: 90, morale: 90, intellect: 82, combat: 52, charisma: 78 },
  };
  const impDocsBeforeGear = getAvailableDecreeDoctrines(impChar, gcwCatalog);
  const tarkinLocked = impDocsBeforeGear.find((d) => d.id === 'doc_imp_tarkin_fear');
  assert.ok(tarkinLocked, 'Galactic Empire should receive Tarkin Doctrine');
  assert.equal(tarkinLocked.unlocked, false, 'Base Combat 52 should fail Combat 64+ gate');

  // Equipping +14 Combat gear unlocks Combat 64+ gate without changing raw base stats
  const impGeared = {
    ...impChar,
    ownedUniqueGear: [
      {
        milestoneId: 'test_gear',
        path: 'military' as const,
        rewardType: 'unique_gear' as const,
        itemId: 'test_blaster_carbine',
        itemName: 'Imperial Command Carbine',
        itemDescription: 'Test gear',
        annualStipend: 0,
        passiveBonus: { type: 'combat_check' as const, value: 14, summary: '+14 Combat' },
        unlockedYear: impChar.currentYear,
        unlockedJobTitle: moffJob.title,
      },
    ],
  };
  const impDocsAfterGear = getAvailableDecreeDoctrines(impGeared, gcwCatalog);
  const tarkinUnlocked = impDocsAfterGear.find((d) => d.id === 'doc_imp_tarkin_fear')!;
  assert.equal(tarkinUnlocked.effectiveStatValue >= 66, true);
  assert.equal(tarkinUnlocked.unlocked,false,'Combat gear cannot substitute for current appointment and public funds');
  assert.ok(tarkinUnlocked.effectiveStatValue>tarkinLocked.effectiveStatValue,'Equipped Combat gear still counts toward the actual stat gate');

  // Real constitutional office uses finite public funds and actual policy slots.
  // The old low-tier capacity remains a catalog rule, not public account access.
  assert.equal(getMaxDoctrineSlotsForTier(7),1);
  const nc=await loadFullEraCatalog('new_republic'),ruler=directChancellor(nc);
  const acadRes=executeGalacticDirective(ruler,'establish_academy',nc,()=>.1);assert.ok(acadRes.success,acadRes.message);
  const cabAfterAcad=getDoctrineCabinetSummary(acadRes.state,nc);assert.equal(cabAfterAcad.maxSlots,3);assert.equal(cabAfterAcad.occupiedSlots,0);assert.equal(cabAfterAcad.activeInstitutions.length,1);assert.equal(acadRes.state.credits,ruler.credits);
  const martialDoc=getAvailableDecreeDoctrines(acadRes.state,nc).find(d=>d.unlocked&&d.annualCreditModifier<0);assert.ok(martialDoc);
  const enacted1=executeGalacticDirective(acadRes.state,'supreme_decree',nc,()=>.1,{doctrineId:martialDoc.id});assert.ok(enacted1.success&&enacted1.outcome==='success',enacted1.message);
  assert.equal(enacted1.state.credits,acadRes.state.credits);assert.equal(enacted1.state.sovereignTreasury!.balance.cash,acadRes.state.sovereignTreasury!.balance.cash-martialDoc.enactmentCostCredits);
  const cab1=getDoctrineCabinetSummary(enacted1.state,nc);assert.equal(cab1.occupiedSlots,1);assert.equal(cab1.cooldownRemainingYears,2);assert.ok(cab1.netAnnualUpkeep>=Math.abs(martialDoc.annualCreditModifier));
  assert.equal(quoteSovereignAnnual(enacted1.state,nc)?.cabinetUpkeep,Math.abs(martialDoc.annualCreditModifier));
  assert.ok(!getAnnualEconomyBreakdown(enacted1.state,nc).receipt.lines.some(l=>l.sourceId==='decree-upkeep'||l.sourceId==='decree-revenue'));
  const other=getAvailableDecreeDoctrines(enacted1.state,nc).find(d=>d.id!==martialDoc.id&&!d.alreadyEnacted);assert.ok(other);
  assert.strictEqual(executeGalacticDirective(enacted1.state,'supreme_decree',nc,()=>{throw Error('cooldown RNG')},{doctrineId:other.id}).state,enacted1.state);
  let later=nextPublicYear(nextPublicYear(enacted1.state,nc),nc);assert.equal(getDoctrineCabinetSummary(later,nc).cooldownRemainingYears,0);
  // Independent established office with a controlled migrated full cabinet:
  // old laws can occupy capacity, but no legacy record creates public cash.
  // Use actual opening funds rather than pretending the deficit office can pay.
  const record=later.galacticState!.activeGalacticDecrees.find(d=>d.doctrineId===martialDoc.id)!;
  later={...ruler,galacticState:{...ruler.galacticState!,activeGalacticDecrees:[{...record,publicMandate:undefined},...[1,2].map(i=>({...record,id:'legacy_slot_'+i,doctrineId:undefined,publicMandate:undefined,title:'Legacy archived cabinet record '+i,annualCreditModifier:0}))]}};
  const chosen=getAvailableDecreeDoctrines(later,nc).find(d=>d.id!==martialDoc.id&&d.unlocked);assert.ok(chosen,'actual affordable replacement in independent full legacy cabinet');
  assert.ok(getDoctrineCabinetSummary(later,nc).isFull);
  assert.strictEqual(executeGalacticDirective(later,'supreme_decree',nc,()=>{throw Error('full cabinet RNG')},{doctrineId:chosen.id}).state,later);
  const swapped=executeGalacticDirective(later,'supreme_decree',nc,()=>.1,{doctrineId:chosen.id,replaceDecreeId:record.id});assert.ok(swapped.success,swapped.message);assert.equal(getDoctrineCabinetSummary(swapped.state,nc).occupiedSlots,3);assert.equal(swapped.state.credits,later.credits);
  const ready=readyHistoricalFixture(swapped.state,nc);const active=ready.galacticState!.activeGalacticDecrees.find(d=>d.doctrineId===chosen.id)!;
  const repealed=repealGalacticDecree(ready,active.id,nc);assert.ok(repealed.success,repealed.message);assert.equal(getDoctrineCabinetSummary(repealed.state,nc).occupiedSlots,2);assert.equal(getDoctrineCabinetSummary(repealed.state,nc).cooldownRemainingYears,2);

});

test('Doctrine Chamber: ratification failure spawns interactive Crisis Dilemma with impeachment, world seizure, and legacy migration', async () => {
  const cwCatalog = await loadFullEraCatalog('clone_wars');
  const {withFixtureCurrentAppointment}=await import('../testing/careerProofFixture');
  const chancellorJob = cwCatalog.jobs.find((j) => j.id === 'cw_rep_supreme_chancellor_t15')!;
  const chancellor = withFixtureCurrentAppointment({
    ...createCharacter(cwCatalog, {
      name: 'Chancellor Vex',
      speciesId: 'human',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      startingAge: 30, startingYear:-20,homeworld:'Coruscant',
    },()=>.5),
    age: 46,
    currentJobId: chancellorJob.id,
    highestRankTier: chancellorJob.rankTier,
    yearsInCurrentJob:2,
    careerHistory: [
      {
        jobId: chancellorJob.id,
        title: chancellorJob.title,
        factionId: 'galactic_republic',
        rankTier: chancellorJob.rankTier,
        startYear: -22,
        endYear: null,
        yearsServed: 2,
      },
    ],
    factionRep: { galactic_republic: 55 },
    credits: 300000,
    actionsRemaining: 4,
    stats: { health: 90, morale: 90, intellect: 80, combat: 45, charisma: 72 },
  },cwCatalog);

  // Fund a legitimate current earned office in the alternate timeline, then
  // test its failed public ratification and actual opposition event.
  const founding=foundForPublic(withFixtureEarnedHistoricalAuthority({...chancellor,currentYear:-22,yearsInCurrentJob:0},cwCatalog),cwCatalog);
  const incumbent=fundPublic(founding,cwCatalog,'directive:supreme_decree:doc_rep_emergency_executive');
  const failedAttempt = executeGalacticDirective(
    incumbent,
    'supreme_decree',
    cwCatalog,
    () => 0.99,
    { doctrineId: 'doc_rep_emergency_executive' }
  );
  assert.equal(failedAttempt.outcome, 'fail',failedAttempt.message);
  assert.ok(failedAttempt.triggeredCrisisEventId?.startsWith('proc_decree_crisis__senate_coup__'));
  assert.equal(failedAttempt.state.pendingEventId, failedAttempt.triggeredCrisisEventId);

  // Event survives lookup & reload reconstruction via getEventById / findEventInStateOrCatalog
  const crisisEvent = getEventById(cwCatalog, failedAttempt.state.pendingEventId, failedAttempt.state);
  assert.ok(crisisEvent, 'Crisis Dilemma event must resolve from pendingEventId');

  // Choose martial tribunal defense with Combat 45 vs threshold 68 -> fails -> triggers impeach_or_demote & rival_seize_planets!
  const crisisResolved = resolveEventChoice(
    failedAttempt.state,
    'crisis_coup_martial',
    cwCatalog,
    () => 0.99
  );
  assert.equal(crisisResolved.success, true);
  assert.equal(crisisResolved.checkPassed, false);
  const demotedJob = getJobById(cwCatalog, crisisResolved.state.currentJobId, crisisResolved.state);
  assert.ok(
    !demotedJob || demotedJob.rankTier < chancellorJob.rankTier,
    'Impeachment failure must demote or remove character from Tier 12 office'
  );
  const overrides = crisisResolved.state.galacticState?.planetControlOverrides ?? {};
  assert.deepEqual(overrides, incumbent.galacticState?.planetControlOverrides ?? {}, 'A passive incumbent can face impeachment but cannot manufacture territorial loss.');
  assert.equal(failedAttempt.state.credits,incumbent.credits);
  // Independent, actually earned current-grade authority at the charted local
  // Republic seat: the same crisis can cause a documented local territorial loss.
  const earnedChancellor=fundPublic(withFixtureEarnedHistoricalAuthority({...founding,factionRep:{...founding.factionRep,galactic_republic:90}},cwCatalog),cwCatalog,'directive:supreme_decree:doc_rep_emergency_executive');
  const earnedFailure=executeGalacticDirective(earnedChancellor,'supreme_decree',cwCatalog,()=>.99,{doctrineId:'doc_rep_emergency_executive'});
  assert.equal(earnedFailure.outcome,'fail',earnedFailure.message);
  const earnedResolved=resolveEventChoice(earnedFailure.state,'crisis_coup_martial',cwCatalog,()=>.99);
  assert.equal(earnedResolved.success,true);assert.equal(earnedResolved.checkPassed,false);
  const earnedOverrides=earnedResolved.state.galacticState?.planetControlOverrides??{};
  const priorOverrides=earnedFailure.state.galacticState?.planetControlOverrides??{};const changed=Object.keys(earnedOverrides).filter(id=>earnedOverrides[id]!==priorOverrides[id]);
  assert.ok(changed.some(id=>earnedOverrides[id]!=='galactic_republic'),'An earned incumbent crisis can lose actual scoped territory.');
  assert.ok(changed.every(id=>cwCatalog.planets.find(p=>p.id===id)?.region===cwCatalog.planets.find(p=>p.id===earnedChancellor.currentPlanetId)?.region),'New territorial loss stays in the genuine local region.');

  // Verify legacy activeGalacticDecrees migrate cleanly with kind & pillar
  const legacySave = {
    ...chancellor,
    galacticState: {
      ...chancellor.galacticState!,
      activeGalacticDecrees: [
        {
          id: 'decree_-22_1',
          title: 'Supreme Galactic Law: Anaxes-Thrawn Total Armada Mobilization',
          loreReference: 'Legacy',
          enactedYear: -22,
          enactedByTitle: 'Supreme Chancellor',
          factionId: 'galactic_republic',
          rankTier: 12,
          impactPct: 100,
          summary: 'Legacy law',
          annualCreditModifier: 4000,
          statBonus: {},
        },
        {
          id: 'decree_super_-22_2',
          title: 'Grand Republic Dreadnought Foundry',
          loreReference: 'Legacy',
          enactedYear: -22,
          enactedByTitle: 'Supreme Chancellor',
          factionId: 'galactic_republic',
          rankTier: 12,
          impactPct: 100,
          summary: 'Legacy superproject',
          annualCreditModifier: 12000,
          statBonus: {},
        },
      ],
    },
  };
  const migrated = migrateCharacterState(legacySave);
  assert.ok(migrated);
  const migratedCab = getDoctrineCabinetSummary(migrated, cwCatalog);
  assert.equal(migratedCab.activeDoctrines.length, 1);
  assert.equal(migratedCab.activeDoctrines[0].pillar, 'martial');
  assert.equal(migratedCab.activeInstitutions.length, 1);
});

test('20-Tier Strategic Alignment: Alternate-Era ladders climb to Tier 20, Tier 16-20 divergence preserves rank, and Policy Charters scale 2-6 slots', async () => {
  const cwCatalog = await loadFullEraCatalog('clone_wars');
  const {withFixtureCurrentAppointment,doCareerOperation}=await import('../testing/careerProofFixture');
  const {deferPromotionReminder}=await import('./simulation/promotionOffer');
  const {historicalApexGate}=await import('./governance/historicalAuthority');
  const repTier12 = cwCatalog.jobs.find((j) => j.id === 'cw_rep_supreme_chancellor')!;
  const repTier18 = cwCatalog.jobs.find(j=>j.id==='v314_clone_wars_rep_arm_t8_army_t18')!;
  assert.ok(repTier12 && repTier18);

  const base = {
    ...createCharacter(cwCatalog, {
      name: 'Bail Antilles',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      startingAge: 30,startingYear:-22,homeworld:'Coruscant',
    },()=>.5),
    age: Math.max(50,getJobMinimumAge(repTier18),getJobMinimumAge(repTier12)),
    credits: 350000,
    actionsRemaining: 6,
    yearsInCurrentJob:0,
    stats: { health: 100, morale: 95, intellect: 100, combat: 100, charisma: 100 },
    factionRep: { galactic_republic: 95 },
  };

  // Diverging at Tier 15 creates Tier 15 Sovereign + procedural Tier 16..20 promotion ladder
  const repTier15 = cwCatalog.jobs.find(j=>j.id==='v314_clone_wars_rep_arm_t8_army_t15')!;
  const earn=(job:typeof repTier15)=>{
    let n:ReturnType<typeof createCharacter>=withFixtureCurrentAppointment({...base,currentJobId:job.id,highestRankTier:job.rankTier},cwCatalog);
    n=doCareerOperation(doCareerOperation(n,cwCatalog,'routine'),cwCatalog,'tactical');
    const duty=getMinigamesForJob(job,cwCatalog)[0];assert.ok(duty);
    const won=applyMinigameOutcome(n,{mode:'job',id:duty.id,title:duty.title,score:95,won:true},cwCatalog,()=>.1);
    assert.ok(won.success,won.message);n=won.state;
    n=deferPromotionReminder(acknowledgeCareerCeremony(ageUpYear(n,cwCatalog,()=>.97),cwCatalog));
    n=doCareerOperation(n,cwCatalog,'routine');
    assert.equal(historicalApexGate(n,cwCatalog).lock,undefined);return n;
  };
  const div15 = executeGalacticDirective(
    earn(repTier15),
    'diverge_timeline',
    cwCatalog,
    () => 0.1
  );
  assert.equal(div15.success, true,div15.message);
  const altJobs15 = div15.state.galacticState!.activeAlternateEra!.proceduralJobs;
  assert.equal(altJobs15[0].rankTier, 15);
  assert.ok(altJobs15[0].promotionPath.nextJobId?.startsWith('alt_hegemon_'));
  assert.equal(altJobs15[altJobs15.length - 1].rankTier, 20);

  // Diverging at Tier 18 preserves Tier 18 rank and chains to Tiers 19-20
  const div18 = executeGalacticDirective(
    earn(repTier18),
    'diverge_timeline',
    cwCatalog,
    () => 0.1
  );
  assert.equal(div18.success, true,div18.message);
  const altJobs18 = div18.state.galacticState!.activeAlternateEra!.proceduralJobs;
  assert.equal(altJobs18[0].rankTier, 18);
  assert.equal(div18.state.highestRankTier, 18);
  assert.equal(altJobs18[altJobs18.length - 1].rankTier, 20);

  // Policy Charter slots scale across Tiers 6 -> 20
  const t6Job = cwCatalog.jobs.find(j=>j.id==='cw_rep_navy_cmdr')!;
  const t16Job = cwCatalog.jobs.find(j=>j.id==='v314_clone_wars_rep_arm_t8_army_t16')!;
  assert.equal(getEffectiveCommandTier(withFixtureCurrentAppointment({ ...base, currentJobId: t6Job.id },cwCatalog), cwCatalog).maxPolicies, 2);
  assert.equal(getEffectiveCommandTier(withFixtureCurrentAppointment({ ...base, currentJobId: repTier12.id },cwCatalog), cwCatalog).maxPolicies, 4);
  assert.equal(getMaxCommandPoliciesForTier(16),5);assert.equal(getMaxCommandPoliciesForTier(18),6);
  assert.equal(getEffectiveCommandTier(withFixtureCurrentAppointment({ ...base, currentJobId: t16Job.id },cwCatalog), cwCatalog).maxPolicies, 0);
  assert.equal(getEffectiveCommandTier(withFixtureCurrentAppointment({ ...base, currentJobId: repTier18.id },cwCatalog), cwCatalog).maxPolicies, 0);
});

