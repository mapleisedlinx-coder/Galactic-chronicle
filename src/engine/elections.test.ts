import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG as RAW_BASE } from './catalog';
import {readFileSync} from 'node:fs';
const BASE_CATALOG={...RAW_BASE,planets:JSON.parse(readFileSync('public/data/planets.json','utf8'))} as GameCatalog;
import {
  ageUpYear,
  applyForJob,
  computeActiveSenateLawEffects,
  continueAsChild,
  createCharacter,
  declareCandidacy,
  defectToFaction,
  dismissPendingElectionResolution,
  executeSenateLobbyAction,
  fastForwardYears,
  getAnnualEconomyBreakdown,
  getAnnualOfficeStipend,
  getCampaignActionCost,
  getElectionOverview,getEventById,checkEventChoiceAvailable,
  getJobById,
  getLegislativeBills,
  getRallyApplausePhrases,
  getTravelCost,
  getTurnAdvisorHint,
  isElectedOfficeJobId,
  migrateCharacterState,
  performPoliticalAction,
  resignFromJob,
  resolveElectionDay,
  resolveEventChoice,
  resolveElectionRegimeMode,
  resolveLocalizedOfficeTitle,
  retireFromCareer,
  runCampaignAction,
  tickElectionsOnAgeUp,
  withdrawFromCampaign,
} from './engine';
import { performMilitaryLifeAction } from './livingGalaxyOverhaul';
import {annualRates} from './simulation/annualEconomy';
import {actualCareerStation,syncCareerNetwork} from './careerNetwork';
import {catalogForCharacter} from './governance/registry';
import {
  checkDiplomaticSummitAccess,
  checkSenateFloorDutyAccess,
} from './ageAndRoleGates';
import type { GameCatalog, JobData } from './types';

async function loadCatalogWithEraJobs(eraId: string): Promise<GameCatalog> {
  const filePath = path.join(process.cwd(), 'public', 'data', `jobs_${eraId}.json`);
  const raw = await fs.readFile(filePath, 'utf8');
  const parsedJobs = JSON.parse(raw) as JobData[];
  return {
    ...BASE_CATALOG,
    jobs: [...BASE_CATALOG.jobs, ...parsedJobs],
  };
}

test('Election catalog resolves 4 regime modes and lore-accurate titles across factions & eras', () => {
  assert.equal(resolveElectionRegimeMode('galactic_republic', BASE_CATALOG).id, 'democratic_election');
  assert.equal(resolveElectionRegimeMode('galactic_empire', BASE_CATALOG).id, 'authoritarian_lobbying');
  assert.equal(resolveElectionRegimeMode('hutt_cartel', BASE_CATALOG).id, 'syndicate_patronage');
  assert.equal(resolveElectionRegimeMode('mandalorians', BASE_CATALOG).id, 'council_convocation');

  const tiers = BASE_CATALOG.elections!.tiers;
  assert.equal(tiers.length, 6);

  const tier4 = tiers.find((t) => t.id === 'senatorial')!;
  const tier6 = tiers.find((t) => t.id === 'supreme')!;

  assert.equal(
    resolveLocalizedOfficeTitle(tier6, 'democratic_election', 'galactic_republic', 'clone_wars'),
    'Supreme Chancellor of the Galactic Republic'
  );
  assert.equal(
    resolveLocalizedOfficeTitle(tier6, 'authoritarian_lobbying', 'galactic_empire', 'reign_of_empire'),
    'Grand Vizier of the Galactic Empire'
  );
  assert.equal(
    resolveLocalizedOfficeTitle(tier6, 'council_convocation', 'mandalorians', 'clone_wars'),
    "Mand'alor — Marshal of the Clans"
  );
  assert.equal(
    resolveLocalizedOfficeTitle(tier6, 'syndicate_patronage', 'hutt_cartel', 'age_of_rebellion'),
    'Grand Daimyo of the Hutt Ruling Council'
  );
  assert.equal(
    resolveLocalizedOfficeTitle(tier4, 'democratic_election', 'galactic_republic', 'reign_of_empire'),
    'Imperial Senate Delegate'
  );
  assert.equal(
    resolveLocalizedOfficeTitle(tier4, 'authoritarian_lobbying', 'galactic_empire', 'reign_of_empire'),
    'Imperial Sector Moff'
  );
});

test('Adult citizen can run for Tier I/II, while Tiers III-VI enforce dual-gate and syndicate heat tolerance', () => {
  const repChar = createCharacter(BASE_CATALOG, {
    name: 'Bail Test',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',homeworld:'Coruscant',
    startingAge: 22,
  }, () => 0.4);
  repChar.credits = 20000;
  repChar.factionRep.galactic_republic = 10;
  repChar.highestRankTier = 1;

  const repOverview = getElectionOverview(repChar, BASE_CATALOG);
  assert.equal(repOverview.tiers[0].eligible, true);
  assert.equal(repOverview.tiers[1].eligible, true);
  assert.equal(repOverview.tiers[2].eligible, false);
  assert.equal(repOverview.tiers[2].dualGateMode, 'locked_gate');

  // Prestige bypass unlocks Tier III
  repChar.age = 26;
  repChar.factionRep.galactic_republic = 30;
  const repBypass = getElectionOverview(repChar, BASE_CATALOG);
  assert.equal(repBypass.tiers[2].eligible, true);
  assert.equal(repBypass.tiers[2].dualGateMode, 'prestige_bypass');

  // Syndicate gets +30 Heat tolerance (max 90 for Tier I instead of 60)
  repChar.galactic_heat = 75;
  const repHot = getElectionOverview(repChar, BASE_CATALOG);
  assert.equal(repHot.tiers[0].eligible, false);

  const huttChar = createCharacter(BASE_CATALOG, {
    name: 'Ziro Test',
    eraId: 'clone_wars',
    factionId: 'hutt_cartel',homeworld:'Nal Hutta',
    startingAge: 24,
  }, () => 0.4);
  huttChar.credits = 20000;
  huttChar.galactic_heat = 75;
  const huttOverview = getElectionOverview(huttChar, BASE_CATALOG);
  assert.equal(huttOverview.tiers[0].effectiveMaxHeat, 90);
  assert.equal(huttOverview.tiers[0].eligible, true);
});

test('Campaign filing, 5 maneuvers, war chest spending, withdraw, and Election Day induction work end-to-end', async () => {
  const catalog = await loadCatalogWithEraJobs('clone_wars');
  let state = createCharacter(catalog, {
    name: 'Padme Test',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',homeworld:'Coruscant',
    startingAge: 28,
  }, () => 0.5);
  state.credits = 60000;
  state.stats.charisma = 78;
  state.stats.intellect = 74;
  state.factionRep.galactic_republic = 50;

  // Reject wrong plank count or invalid regime plank
  const badPlanks = declareCandidacy(state, 'municipal', ['hyperlane_prosperity'], catalog, () => 0.5);
  assert.equal(badPlanks.success, false);
  const badRegimePlank = declareCandidacy(
    state,
    'municipal',
    ['hyperlane_prosperity', 'imperial_centralization'],
    catalog,
    () => 0.5
  );
  assert.equal(badRegimePlank.success, false);

  // Valid candidacy for Tier IV Galactic Senator (via Rep 50 prestige bypass)
  // Tier IV filing deposit is now 36,000 cr with a 1-year high-stakes sprint
  state.credits = 80000;
  const filed = declareCandidacy(
    state,
    'senatorial',
    ['hyperlane_prosperity', 'civic_relief'],
    catalog,
    () => 0.3
  );
  assert.equal(filed.success, true);
  state = filed.state;
  assert.equal(state.credits, 80000 - 36000);
  assert.equal(state.electionState?.activeCampaign?.tierId, 'senatorial');
  assert.equal(
    state.electionState?.activeCampaign?.electionYear,
    state.currentYear + 1,
    'Campaign now lasts exactly 1 galactic year'
  );

  // Fundraise puts credits into warChest, then Rally spends from warChest first
  const fundRes = runCampaignAction(state, 'fundraise', catalog, () => 0.9);
  assert.equal(fundRes.success, true);
  state = fundRes.state;
  const chestAfterFund = state.electionState!.activeCampaign!.warChestCredits;
  assert.ok(chestAfterFund > 0);
  const personalBeforeRally = state.credits;

  const rallyRes = runCampaignAction(state, 'rally', catalog, () => 0.9);
  assert.equal(rallyRes.success, true);
  state = rallyRes.state;
  assert.ok(state.electionState!.activeCampaign!.warChestCredits < chestAfterFund);
  assert.ok(
    state.credits <= personalBeforeRally,
    'Steeper 1-year rally draws war chest first and personal credits for any remainder'
  );

  // Debate win boosts polls & debatesWon (and costs credits under high-stakes rebalance)
  const debateRes = runCampaignAction(state, 'debate', catalog, () => 0.95);
  assert.equal(debateRes.success, true);
  state = debateRes.state;
  assert.equal(state.electionState!.activeCampaign!.debatesWon, 1);

  // Give extra AP in the 1-year sprint to also exercise attack_rival and canvass
  state.actionsRemaining = 2;
  const attackRes = runCampaignAction(state, 'attack_rival', catalog, () => 0.95);
  assert.equal(attackRes.success, true);
  state = attackRes.state;

  const canvassRes = runCampaignAction(state, 'canvass', catalog, () => 0.5);
  assert.equal(canvassRes.success, true);
  state = canvassRes.state;

  // Advancing 1 year triggers Election Day automatically under 1-year sprint rules
  state = ageUpYear(state, catalog, () => 0.7);
  assert.ok(state.electionState?.pendingResolution, 'Election Day modal payload triggers automatically after 1 year');
  assert.equal(state.electionState?.pendingResolution?.won, true);
  assert.ok(state.electionState?.heldOffice, 'Winner assumes heldOffice mandate');
  assert.ok(state.currentJobId, 'Winner is inducted into matching Republic political JobData');

  // Senate Floor & Diplomatic Summit recognize elected Tier IV Senator
  assert.equal(checkSenateFloorDutyAccess(state, catalog).allowed, true);
  assert.equal(checkDiplomaticSummitAccess(state, catalog).allowed, true);

  // Elected office is the active full-time job with equivalent salary (no double-dipping stipend)
  const electedJob = getJobById(catalog, state.currentJobId, state);
  assert.ok(electedJob, 'Winner elected office is registered in job lookup');
  assert.equal(electedJob?.title, state.electionState?.heldOffice?.officeTitle);
  assert.ok((electedJob?.salary ?? 0) >= 24000, 'Tier IV elected office salary meets executive floor');
  const breakdown = getAnnualEconomyBreakdown(state, catalog);
  assert.equal(getAnnualOfficeStipend(state,catalog), 0, 'Inducted elected office does not double-dip an additive stipend');
  const scoped=catalogForCharacter(catalog,state);
  const exact=annualRates(state,scoped,electedJob!.salary,false,state.eraId,
    scoped.eras.find(era=>era.id===state.eraId)?.costOfLivingBase??1200,state.age,state.currentJobId);
  assert.ok(breakdown.salary>0,'A lawful full-time elected job pays real wages');
  assert.equal(breakdown.salary,exact.salary,'The elected salary is settled once through the canonical local/education/policy wage formula, not an unadjusted minimum');
  const salaryLines=breakdown.receipt.lines.filter(line=>line.sourceId==='salary');
  assert.equal(salaryLines.length,1);assert.equal(salaryLines[0].amount,exact.salary);assert.equal(salaryLines[0].owner,'household');
  assert.deepEqual(salaryLines[0].causes,exact.wageSites.length?exact.wageSites:undefined);
  assert.equal(breakdown.receipt.lines.filter(line=>line.sourceId==='office-stipend').reduce((sum,line)=>sum+line.amount,0),0);
  assert.equal(breakdown.receipt.openingCredits+breakdown.receipt.lines.reduce((sum,line)=>sum+line.amount,0),breakdown.receipt.closingCredits);

  // Do not advance through a pending election result, even outside the UI.
  assert.equal(ageUpYear(state,catalog,()=>0.7),state,'year advance must await acknowledgement');
  // Dismiss resolution
  state = dismissPendingElectionResolution(state);
  assert.equal(state.electionState?.pendingResolution, null);

  // Any other annual decision must be dealt with before fresh candidacy.
  if(state.pendingEventId){
    assert.equal(declareCandidacy(state,'municipal',['hyperlane_prosperity','civic_relief'],catalog).success,false);
    const event=getEventById(catalog,state.pendingEventId,state)!;
    const choice=event.choices.find(v=>checkEventChoiceAvailable(state,v,catalog,event).eligible)!;
    const resolved=resolveEventChoice(state,choice.id,catalog,()=>.1);assert.ok(resolved.success,resolved.message);state=resolved.state;
  }
  // Withdraw test on fresh campaign
  state.credits = 20000;
  const secondRun = declareCandidacy(
    state,
    'municipal',
    ['hyperlane_prosperity', 'civic_relief'],
    catalog,
    () => 0.2
  );
  assert.equal(secondRun.success, true,secondRun.message);
  const wd = withdrawFromCampaign(secondRun.state, catalog);
  assert.equal(wd.success, true);
  assert.equal(wd.state.electionState?.activeCampaign, null);
});

test('High-tier non-political admiral retains career rank and gains additive civic mandate; defection/succession reset cleanly', async () => {
  const catalog = await loadCatalogWithEraJobs('clone_wars');
  let admiral = createCharacter(catalog, {
    name: 'Wullf Yularen',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',homeworld:'Coruscant',
    startingAge: 34,
  }, () => 0.4);
  admiral.credits = 50000;
  admiral.stats.charisma = 75;
  admiral.factionRep.galactic_republic = 50;

  const navalJob = catalog.jobs.find(
    (j) =>
      (Array.isArray(j.era) ? j.era.includes('clone_wars') : j.era === 'clone_wars') &&
      j.faction === 'galactic_republic' &&
      j.rankTier >= 9
  );
  assert.ok(navalJob);
  admiral.currentJobId = navalJob.id;
  admiral.highestRankTier = navalJob.rankTier;

  const filed = declareCandidacy(
    admiral,
    'municipal',
    ['hyperlane_prosperity', 'sector_defense'],
    catalog,
    () => 0.5
  );
  assert.equal(filed.success, true);
  let campaigning = runCampaignAction(filed.state, 'rally', catalog, () => 0.8).state;
  campaigning = runCampaignAction(campaigning, 'debate', catalog, () => 0.95).state;

  // A stale or modified saved campaign cannot manufacture an apex appointment.
  const oldCampaign = campaigning.electionState!.activeCampaign!;
  const altered = {...campaigning,electionState:{...campaigning.electionState!,activeCampaign:{...oldCampaign,unlockedPoliticalRankTier:20}}};
  const stale = resolveElectionDay({...altered,currentYear:altered.electionState!.activeCampaign!.electionYear,age:altered.age+1},catalog,()=>0.9);
  assert.equal(stale.won,true);
  assert.equal(stale.state.electionState?.heldOffice?.unlockedPoliticalRankTier,2);
  assert.equal(stale.state.highestRankTier,campaigning.highestRankTier);
  const resolved = resolveElectionDay({...campaigning,currentYear:campaigning.electionState!.activeCampaign!.electionYear,age:campaigning.age+1}, catalog, () => 0.9);
  assert.equal(resolved.won, true);
  // Winning ANY election ALWAYS automatically resigns the prior job (even a high-tier Admiral)
  // and inducts the player into the exact elected office title with an equivalent career salary.
  assert.notEqual(resolved.state.currentJobId, navalJob.id);
  assert.equal(isElectedOfficeJobId(resolved.state.currentJobId), true);
  assert.equal(resolved.state.electionState?.heldOffice?.inductedAsJob, true);
  assert.equal(resolved.resolution?.resignedPriorJobTitle, navalJob.title);
  assert.equal(getAnnualOfficeStipend(resolved.state,catalog), 0);

  const electedJob = getJobById(catalog, resolved.state.currentJobId, resolved.state);
  assert.ok(electedJob, 'Elected office must resolve via getJobById');
  assert.equal(electedJob.title, resolved.state.electionState?.heldOffice?.officeTitle);
  assert.ok(electedJob.salary >= 5500, 'Elected office job must carry an equivalent full-time salary');

  // Defection clears old-faction office AND vacates the elected job
  resolved.state.factionRep.cis_separatists = 0;
  const defected = defectToFaction(dismissPendingElectionResolution(resolved.state), 'cis_separatists', catalog, () => 0.99);
  assert.equal(defected.success, true);
  assert.equal(defected.state.electionState?.heldOffice, null);
  assert.equal(defected.state.currentJobId, null);

  // Persistence round-trip via migrateCharacterState re-hydrates the dynamic elected office job
  const migrated = migrateCharacterState(JSON.parse(JSON.stringify(resolved.state)));
  assert.ok(migrated);
  assert.equal(migrated.electionState?.heldOffice?.tierId, 'municipal');
  assert.equal(
    getJobById(catalog, migrated.currentJobId, migrated)?.title,
    migrated.electionState?.heldOffice?.officeTitle
  );

  // Dynasty child continuation resets parent office/campaign
  resolved.state.relationships.push({
    id: 'child_1',
    name: 'Aris Yularen',
    role: 'Child',
    relationTitle: 'Daughter',
    species: 'Human',
    affinity: 90,
    age: 18,
    alive: true,
  });
  const heir = continueAsChild(resolved.state, 'child_1', catalog, () => 0.5);
  assert.equal(heir.success, true);
  assert.equal(heir.state.electionState?.heldOffice, null);
  assert.equal(heir.state.electionState?.activeCampaign, null);
});

test('Final-year re-election reminders fire across Chronicle/Advisor/FastForward, seamless re-election continues term, and term expiry leaves player unemployed', async () => {
  const catalog = await loadCatalogWithEraJobs('clone_wars');
  let state = createCharacter(
    catalog,
    {
      name: 'Bail Antilles-Test',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',homeworld:'Coruscant',
      startingAge: 30,
    },
    () => 0.5
  );
  state.credits = 60000;
  state.stats.charisma = 82;
  state.stats.intellect = 78;
  state.actionsRemaining = 5;

  // Win Municipal (3-year term)
  const filed = declareCandidacy(
    state,
    'municipal',
    ['hyperlane_prosperity', 'civic_relief'],
    catalog,
    () => 0.5
  );
  assert.equal(filed.success, true);
  let campaigning = runCampaignAction(filed.state, 'rally', catalog, () => 0.85).state;
  campaigning = runCampaignAction(campaigning, 'debate', catalog, () => 0.9).state;
  const wonRes = resolveElectionDay({...campaigning,currentYear:campaigning.electionState!.activeCampaign!.electionYear,age:campaigning.age+1}, catalog, () => 0.9);
  assert.equal(wonRes.won, true);
  state = dismissPendingElectionResolution(wonRes.state);
  const officeJobId = state.currentJobId;
  assert.ok(officeJobId && isElectedOfficeJobId(officeJobId));
  assert.equal(state.electionState?.heldOffice?.termYearsLeft, 3);

  // Advance 1 year -> 2 years left (not final year yet)
  state = tickElectionsOnAgeUp({ ...state, currentYear: state.currentYear + 1, age: state.age + 1 }, catalog, () => 0.5);
  assert.equal(state.electionState?.heldOffice?.termYearsLeft, 2);
  assert.equal(getElectionOverview(state, catalog).isFinalTermYear, false);

  // Advance 1 more year -> 1 year left (FINAL YEAR!)
  const preFinalState = state;
  state = tickElectionsOnAgeUp({ ...state, currentYear: state.currentYear + 1, age: state.age + 1 }, catalog, () => 0.5);
  assert.equal(state.electionState?.heldOffice?.termYearsLeft, 1);
  assert.equal(getElectionOverview(state, catalog).isFinalTermYear, true);
  assert.ok(
    state.chronicle.some((c) => c.title.includes('Final Year in Office')),
    'Entering final term year should log a Chronicle warning'
  );
  const advisor = getTurnAdvisorHint(state, catalog);
  assert.ok(advisor && advisor.targetAction === 'run_for_office', 'Turn Advisor should surface urgent re-election reminder');

  // Verify fastForwardYears pauses automatically upon reaching final term year
  const ff = fastForwardYears(
    {
      ...preFinalState,
      pendingEventId: null,
      pendingTransitionId: null,
      pendingCareerMilestoneId: null,
      stats: { ...preFinalState.stats, health: 95 },
    },
    5,
    catalog,
    () => 0.5
  );
  assert.equal(ff.stoppedEarly, true, 'Fast-forward should pause early at final term year or encounter');

  // Branch A: Do NOT run for re-election -> term expires -> becomes unemployed
  const expiredState = tickElectionsOnAgeUp(
    { ...state, currentYear: state.currentYear + 1, age: state.age + 1 },
    catalog,
    () => 0.5
  );
  assert.equal(expiredState.electionState?.heldOffice, null);
  assert.equal(expiredState.currentJobId, null, 'Term expiration without re-election must leave player unemployed');
  assert.ok(
    expiredState.chronicle.some((c) => c.title.includes('Term Concluded')),
    'Term conclusion should be logged in Chronicle'
  );

  // Branch B: File 1-year re-election campaign on final year & WIN -> seamless Term #2 without unemployment
  const rerunFiled = declareCandidacy(
    { ...state, actionsRemaining: 5, credits: 50000 },
    'municipal',
    ['hyperlane_prosperity', 'civic_relief'],
    catalog,
    () => 0.5
  );
  assert.equal(rerunFiled.success, true);
  let rerunCamp = runCampaignAction(rerunFiled.state, 'rally', catalog, () => 0.9).state;
  rerunCamp = runCampaignAction(rerunCamp, 'debate', catalog, () => 0.95).state;
  const reelected = tickElectionsOnAgeUp(
    { ...rerunCamp, currentYear: rerunCamp.currentYear + 1, age: rerunCamp.age + 1 },
    catalog,
    () => 0.9
  );
  assert.equal(reelected.electionState?.heldOffice?.termsServed, 2);
  assert.equal(reelected.electionState?.heldOffice?.termYearsLeft, 3);
  assert.equal(reelected.currentJobId, officeJobId, 'Re-elected incumbent keeps active elected job seamlessly');

  // Branch C: Voluntarily resigning from job vacates heldOffice
  const acknowledgedReelected=dismissPendingElectionResolution(reelected);
  const resigned = resignFromJob(acknowledgedReelected, catalog);
  assert.equal(resigned.currentJobId, null);
  assert.equal(resigned.electionState?.heldOffice, null);

  // Branch D: Accepting another regular job vacates heldOffice
  const regularJob = catalog.jobs.find(
    (j) =>
      j.faction === 'galactic_republic' &&
      j.rankTier === 1 &&
      Array.isArray(j.era) &&
      j.era.includes('clone_wars')
  );
  if (regularJob) {
    const switched = applyForJob(acknowledgedReelected, regularJob.id, catalog);
    if (switched.success) {
      assert.equal(switched.state.currentJobId, regularJob.id);
      assert.equal(switched.state.electionState?.heldOffice, null);
    }
  }
});

test('Rally action returns pollGain/actionLabel and regime-specific applause phrases across all 4 regimes', async () => {
  const repPhrases = getRallyApplausePhrases('galactic_republic', BASE_CATALOG);
  const impPhrases = getRallyApplausePhrases('galactic_empire', BASE_CATALOG);
  const synPhrases = getRallyApplausePhrases('hutt_cartel', BASE_CATALOG);
  const cnlPhrases = getRallyApplausePhrases('jedi_order', BASE_CATALOG);

  assert.ok(repPhrases.length >= 3 && repPhrases.includes('Standing Ovation!'));
  assert.ok(impPhrases.length >= 3 && impPhrases.includes('Court Applause!'));
  assert.ok(synPhrases.length >= 3 && synPhrases.includes('Table Roars!'));
  assert.ok(cnlPhrases.length >= 3 && cnlPhrases.includes('Council Nods!'));

  const catalog = await loadCatalogWithEraJobs('clone_wars');
  let state = createCharacter(
    catalog,
    {
      name: 'Bail Organa-Test',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',homeworld:'Coruscant',
      startingAge: 28,
    },
    () => 0.5
  );
  state.credits = 20000;
  state.stats.charisma = 75;
  state.actionsRemaining = 3;

  const filed = declareCandidacy(
    state,
    'municipal',
    ['hyperlane_prosperity', 'civic_relief'],
    catalog,
    () => 0.5
  );
  assert.equal(filed.success, true);

  const rallyRes = runCampaignAction(filed.state, 'rally', catalog, () => 0.5);
  assert.equal(rallyRes.success, true);
  assert.equal(rallyRes.actionLabel, 'Planetary Rally');
  assert.ok((rallyRes.pollGain ?? 0) >= 8, 'High charisma rally should yield >= 8% support');
});

test('Draft Legislation supports 4 selectable catalog bills with bigger rewards and campaign/mandate synergy', async () => {
  const catalog = await loadCatalogWithEraJobs('clone_wars');
  const bills = getLegislativeBills(catalog);
  assert.equal(bills.length, 4);

  const senatorJob = catalog.jobs.find(
    (j) =>
      j.faction === 'galactic_republic' &&
      /senat|governor|chancellor|minister|diplomat/i.test(j.title) &&
      j.rankTier >= 3
  );
  assert.ok(senatorJob, 'Expected a Republic political job in clone_wars');

  let state = createCharacter(
    catalog,
    {
      name: 'Padme Amidala-Test',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',homeworld:'Coruscant',
      startingAge: 28,
    },
    () => 0.5
  );
  state.currentJobId = senatorJob.id;
  state.credits = 15000;
  state.galactic_heat = 20;
  state.politicalCorruption = 30;
  state.factionRep.galactic_republic = 30;
  state.stats.intellect = 82;
  state.stats.charisma = 70;
  state.actionsRemaining = 5;

  // Declare an active campaign and set a held office to test dual synergy
  const filed = declareCandidacy(
    state,
    'municipal',
    ['hyperlane_prosperity', 'civic_relief'],
    catalog,
    () => 0.5
  );
  assert.equal(filed.success, true);
  state = {
    ...filed.state,
    actionsRemaining: 5,
    electionState: {
      ...filed.state.electionState!,
      activeCampaign: {
        ...filed.state.electionState!.activeCampaign!,
        scandalExposure: 20,
      },
      heldOffice: {
        tierId: 'municipal',
        tierNumber: 1,
        tierRoman: 'I',
        officeTitle: 'Municipal Council Representative',
        factionId: 'galactic_republic',
        eraId: 'clone_wars',
        regimeMode: 'democratic_election',
        planetId: 'naboo',
        planetName: 'Naboo',
        electedYear: state.currentYear - 1,
        termYears: 3,
        termYearsLeft: 2,
        annualStipend: 4500,
        approvalRating: 60,
        inductedAsJob: false,
        linkedJobId: null,
        termsServed: 1,
      },
    },
  };

  // 1) Ethics Reform Statute slashes corruption & campaign scandal, boosts poll & approval
  const prePoll = state.electionState!.activeCampaign!.playerPollPct;
  const ethicsRes = performPoliticalAction(
    state,
    'draft_legislation',
    catalog,
    () => 0.5,
    'anticorruption_ethics_statute'
  );
  assert.equal(ethicsRes.outcome, 'success');
  assert.equal(ethicsRes.billId, 'anticorruption_ethics_statute');
  assert.ok(ethicsRes.state.credits > state.credits, 'Passed bill awards treasury credits');
  assert.equal(ethicsRes.state.politicalCorruption, 15, 'Ethics statute slashes corruption by -15');
  assert.equal(ethicsRes.state.electionState!.activeCampaign!.scandalExposure, 10, 'Cuts campaign scandal by -10');
  assert.equal(ethicsRes.state.electionState!.activeCampaign!.playerPollPct, prePoll + 5);
  assert.equal(ethicsRes.state.electionState!.heldOffice!.approvalRating, 68);

  // 2) Emergency Executive Decree gives massive credit payout and +20% promo leverage (+6 scandal trade-off)
  const decreeRes = performPoliticalAction(
    ethicsRes.state,
    'draft_legislation',
    catalog,
    () => 0.5,
    'emergency_patronage_decree'
  );
  assert.equal(decreeRes.outcome, 'success');
  assert.equal(decreeRes.billId, 'emergency_patronage_decree');
  assert.ok(decreeRes.state.credits - ethicsRes.state.credits >= 5000);
  assert.equal(decreeRes.state.politicalCorruption, 21);

  // 3) Sector Defense Appropriation cools galactic heat
  const preHeat = decreeRes.state.galactic_heat ?? 0;
  const defenseRes = performPoliticalAction(
    decreeRes.state,
    'draft_legislation',
    catalog,
    () => 0.5,
    'sector_defense_appropriation'
  );
  assert.equal(defenseRes.outcome, 'success');
  assert.equal(defenseRes.state.galactic_heat, Math.max(0, preHeat - 6));

  // 4) Low Intellect fails bill cleanly with bill-specific title
  const lowIntState = {
    ...state,
    stats: { ...state.stats, intellect: 20 },
  };
  const failRes = performPoliticalAction(
    lowIntState,
    'draft_legislation',
    catalog,
    () => 0.5,
    'sector_defense_appropriation'
  );
  assert.equal(failRes.outcome, 'fail');
  assert.equal(failRes.billId, 'sector_defense_appropriation');
  assert.match(failRes.message, /Sector Defense/);
});

test('All 6 election tiers enforce 1-year sprint with ~2x deposits and pricier campaign maneuvers', () => {
  const tiers = BASE_CATALOG.elections!.tiers;
  const expectedDeposits = [2500, 7000, 17000, 36000, 80000, 170000];
  tiers.forEach((t, idx) => {
    assert.equal(t.campaignYears, 1, `Tier ${t.roman} should run for 1 year`);
    assert.equal(t.filingDeposit, expectedDeposits[idx], `Tier ${t.roman} deposit should be ~2x rebalanced`);
  });

  const actions = BASE_CATALOG.elections!.actions;
  const dummyCampaign = {
    id: 'c1',
    tierId: 'municipal' as const,
    tierNumber: 1,
    tierRoman: 'I',
    officeTitle: 'Municipal Council Representative',
    factionId: 'galactic_republic',
    eraId: 'clone_wars',
    regimeMode: 'democratic_election' as const,
    planetId: 'coruscant',
    planetName: 'Coruscant',
    startedYear: -22,
    electionYear: -21,
    termYears: 3,
    filingDeposit: 2500,
    annualStipend: 4500,
    unlockedPoliticalRankTier: 2,
    selectedPlankIds: ['hyperlane_prosperity', 'civic_relief'],
    playerPollPct: 45,
    rivalPollPct: 40,
    warChestCredits: 0,
    scandalExposure: 0,
    debatesWon: 0,
    actionsTakenThisYear: [],
    totalActionsTaken: 0,
    rival: {
      name: 'Borsk Vorr',
      species: 'Bothan',
      archetype: 'Veteran Whip',
      vulnerability: 'Slush accounts',
      baseStrength: 36,
    },
  };
  const rallyDef = actions.find((a) => a.id === 'rally')!;
  const debateDef = actions.find((a) => a.id === 'debate')!;
  const canvassDef = actions.find((a) => a.id === 'canvass')!;
  const attackDef = actions.find((a) => a.id === 'attack_rival')!;

  assert.equal(getCampaignActionCost(dummyCampaign, rallyDef), 700);
  assert.equal(getCampaignActionCost(dummyCampaign, debateDef), 300);
  assert.equal(getCampaignActionCost(dummyCampaign, canvassDef), 200);
  assert.equal(getCampaignActionCost(dummyCampaign, attackDef), 875);
});

test('Enacted Senate floor bills and Draft Legislation statutes live-modify player salary, taxes, travel fares, heat, and sunset cleanly', async () => {
  const catalog = await loadCatalogWithEraJobs('clone_wars');
  const senatorJob = catalog.jobs.find(
    (j) =>
      j.faction === 'galactic_republic' &&
      /senat|governor|chancellor|minister|diplomat/i.test(j.title) &&
      j.rankTier >= 6
  ) ?? catalog.jobs.find((j) => j.faction === 'galactic_republic' && j.rankTier >= 3);
  assert.ok(senatorJob);

  let state = createCharacter(
    catalog,
    {
      name: 'Mon Mothma-Test',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',homeworld:'Coruscant',
      startingAge: 30,
    },
    () => 0.5
  );
  state.currentJobId = senatorJob.id;
  state.highestRankTier = Math.max(6, senatorJob.rankTier);
  state.careerHistory=[{jobId:senatorJob.id,title:senatorJob.title,factionId:senatorJob.faction,rankTier:senatorJob.rankTier,startYear:state.currentYear-1,endYear:null,yearsServed:1}];
  state.yearsInCurrentJob=1;
  state=syncCareerNetwork(state,catalog);
  assert.ok(actualCareerStation(state,catalog),'controlled cabinet appointment must have a verified employer');
  state.credits = 50000;
  state.stats.intellect = 88;
  state.stats.charisma = 82;
  state.actionsRemaining = 5;

  const baseTravelFare = getTravelCost(state, 'naboo', catalog);
  const baseBreakdown = getAnnualEconomyBreakdown(state, catalog);
  assert.ok(baseBreakdown.salary>0,'verified appointment earns the base salary before law enactment');

  // 1) Draft Legislation: Hyperspace Trade & Tariff Charter enacts live law (-15% fares, +6% salary, -6% taxes/living)
  const tradeRes = performPoliticalAction(
    state,
    'draft_legislation',
    catalog,
    () => 0.5,
    'trade_defense_charter'
  );
  assert.equal(tradeRes.outcome, 'success');
  state = tradeRes.state;
  const fxAfterTrade = computeActiveSenateLawEffects(state, catalog);
  assert.equal(fxAfterTrade.activeLaws.length, 1);
  assert.equal(fxAfterTrade.travelFarePct, -0.15);
  assert.equal(fxAfterTrade.salaryPct, 0.06);
  assert.equal(fxAfterTrade.taxCostPct, -0.06);

  const discountedFare = getTravelCost(state, 'naboo', catalog);
  assert.ok(discountedFare < baseTravelFare, 'Active Trade Charter should discount hyperspace travel fares');

  const boostedBreakdown = getAnnualEconomyBreakdown(state, catalog);
  assert.ok(boostedBreakdown.salary > baseBreakdown.salary, 'Active Trade Charter should boost annual salary');
  assert.ok(boostedBreakdown.livingCost < baseBreakdown.livingCost, 'Active Trade Charter should lower annual living costs');

  // 2) Draft Anti-Corruption Ethics Statute & verify tax/morale apply immediately while scandal risk applies when campaigning
  const ethicsRes = performPoliticalAction(
    { ...state, actionsRemaining: 5 },
    'draft_legislation',
    catalog,
    () => 0.5,
    'anticorruption_ethics_statute'
  );
  assert.equal(ethicsRes.outcome, 'success');
  state = ethicsRes.state;
  const fxAfterEthics = computeActiveSenateLawEffects(state, catalog);
  assert.ok(
    fxAfterEthics.taxCostPct < fxAfterTrade.taxCostPct,
    'Anti-Corruption Ethics Statute should further reduce sector taxes immediately'
  );
  assert.ok(
    fxAfterEthics.moraleAnnualDelta > 0,
    'Anti-Corruption Ethics Statute should grant annual morale immediately'
  );
  assert.equal(
    fxAfterEthics.campaignScandalRiskDelta,
    0,
    'Campaign scandal risk modifier should stay inactive when not campaigning or holding elected office'
  );
  const fxWhileCampaigning = computeActiveSenateLawEffects(
    {
      ...state,
      electionState: {
        activeCampaign: {
          id: 'camp_test_ethics',
          tierId: 'municipal',
          tierNumber: 1,
          tierRoman: 'I',
          officeTitle: 'Municipal Council Representative',
          factionId: 'galactic_republic',
          eraId: 'clone_wars',
          regimeMode: 'democratic_election',
          planetId: 'coruscant',
          planetName: 'Coruscant',
          startedYear: state.currentYear,
          electionYear: state.currentYear + 1,
          termYears: 3,
          filingDeposit: 2500,
          annualStipend: 4500,
          unlockedPoliticalRankTier: 2,
          selectedPlankIds: ['hyperlane_prosperity', 'civic_relief'],
          playerPollPct: 50,
          rivalPollPct: 40,
          warChestCredits: 5000,
          scandalExposure: 10,
          debatesWon: 0,
          actionsTakenThisYear: [],
          totalActionsTaken: 0,
          rival: {
            name: 'Test Rival',
            species: 'Human',
            archetype: 'Technocrat',
            vulnerability: 'Audits',
            baseStrength: 40,
          },
        },
        heldOffice: null,
        pendingResolution: null,
        history: [],
      },
    },
    catalog
  );
  assert.ok(
    fxWhileCampaigning.campaignScandalRiskDelta < 0,
    'Anti-Corruption Ethics Statute should reduce campaign scandal risk while running for office'
  );

  // 3) Senate Floor Roll Call Vote enacts an additional live statute
  const voteRes = executeSenateLobbyAction(
    { ...state, actionsRemaining: 5 },
    'call_roll_vote',
    catalog,
    () => 0.5
  );
  state = voteRes.state;
  const fxAfterVote = computeActiveSenateLawEffects(state, catalog);
  assert.ok(fxAfterVote.activeLaws.length >= 3, 'Senate floor roll call should enact a live galactic statute');

  // 4) Military applicability check: Sector Defense Appropriation boosts military salary only when in military role
  const defenseRes = performPoliticalAction(
    { ...state, actionsRemaining: 5 },
    'draft_legislation',
    catalog,
    () => 0.5,
    'sector_defense_appropriation'
  );
  assert.equal(defenseRes.outcome, 'success');
  state = defenseRes.state;
  const fxAsSenator = computeActiveSenateLawEffects(state, catalog);
  const militaryJob = catalog.jobs.find(
    (j) => j.faction === 'galactic_republic' && /trooper|commander|admiral|general|officer|captain|navy/i.test(j.title)
  );
  if (militaryJob) {
    const fxAsMilitary = computeActiveSenateLawEffects(
      { ...state, currentJobId: militaryJob.id },
      catalog
    );
    assert.ok(
      fxAsMilitary.salaryPct > fxAsSenator.salaryPct,
      'Military salary appropriation should boost salary when serving in a military role'
    );
  }

  // 5) Advance past the 4-year Trade Charter duration to verify clean sunset & Chronicle notice
  const startYear = state.currentYear;
  for (let i = 0; i < 4; i += 1) {
    state = ageUpYear(
      {
        ...state,
        pendingEventId: null,
        pendingTransitionId: null,
        pendingCareerMilestoneId: null,
      },
      catalog,
      () => 0.5
    );
  }
  assert.ok(state.currentYear >= startYear + 4, 'Character should advance 4 full galactic years');
  const fxAfterSunset = computeActiveSenateLawEffects(state, catalog);
  assert.equal(
    fxAfterSunset.activeLaws.some((item) => item.law.lawKey === 'draft_trade_defense_charter'),
    false,
    'Expired Trade Charter statute should sunset automatically after 4 years'
  );
  assert.ok(
    state.chronicle.some((c) => c.title.includes('Statute Sunset')),
    'Sunsetting statute should emit a Chronicle notice'
  );
});

test('Retiring, event firing/impeachment, and AWOL vacate heldOffice cleanly', async () => {
  const catalog = await loadCatalogWithEraJobs('clone_wars');
  let base = createCharacter(
    catalog,
    {
      name: 'Bail Retire-Test',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',homeworld:'Coruscant',
      startingAge: 62,
    },
    () => 0.5
  );
  base.age = 62;
  base.credits = 60000;
  base.stats.charisma = 85;
  base.stats.intellect = 82;
  base.actionsRemaining = 5;

  const filed = declareCandidacy(
    base,
    'municipal',
    ['hyperlane_prosperity', 'civic_relief'],
    catalog,
    () => 0.5
  );
  assert.equal(filed.success, true);
  let campaigning = runCampaignAction(filed.state, 'rally', catalog, () => 0.9).state;
  campaigning = runCampaignAction(campaigning, 'debate', catalog, () => 0.95).state;
  const won = resolveElectionDay({...campaigning,currentYear:campaigning.electionState!.activeCampaign!.electionYear,age:campaigning.age+1}, catalog, () => 0.9);
  assert.equal(won.won, true);

  const officeHolder = dismissPendingElectionResolution({
    ...won.state,
    careerHistory: [
      ...won.state.careerHistory.slice(0, -1),
      { ...won.state.careerHistory[won.state.careerHistory.length - 1]!, yearsServed: 12 },
    ],
  });
  assert.ok(officeHolder.electionState?.heldOffice);

  // 1) Retiring from career vacates heldOffice
  const retired = retireFromCareer(officeHolder, catalog);
  assert.equal(retired.success, true, retired.message);
  assert.equal(retired.state.currentJobId, null);
  assert.equal(retired.state.electionState?.heldOffice, null);

  // 2) Event outcome fire_from_job vacates heldOffice
  const fireEvtId = 'test_fire_from_office_evt';
  const impeachEvtId = 'test_impeach_office_evt';
  const testCatalog: GameCatalog = {
    ...catalog,
    events: [
      ...catalog.events,
      {
        id: fireEvtId,
        title: 'Senate Ethics Removal',
        prompt: 'Ethics committee votes to strip your seat.',
        eras: ['clone_wars'],
        category: 'career',
        weight: 1,
        choices: [
          {
            id: 'step_down',
            label: 'Accept removal',
            success_outcome: {
              text: 'Stripped of your seat.',
              stat_changes: {},
              credits_delta: 0,
              reputation_delta: {},
              death_chance: 0,
              fire_from_job: true,
            },
          },
        ],
      },
      {
        id: impeachEvtId,
        title: 'Impeachment Trial',
        prompt: 'High tribunal forces removal or demotion.',
        eras: ['clone_wars'],
        category: 'career',
        weight: 1,
        choices: [
          {
            id: 'submit_ruling',
            label: 'Accept tribunal verdict',
            success_outcome: {
              text: 'Removed from elected office.',
              stat_changes: {},
              credits_delta: 0,
              reputation_delta: {},
              death_chance: 0,
              impeach_or_demote: true,
            },
          },
        ],
      },
    ],
  };

  const firedRes = resolveEventChoice(
    { ...officeHolder, pendingEventId: fireEvtId },
    'step_down',
    testCatalog,
    () => 0.5
  );
  assert.equal(firedRes.success, true);
  assert.equal(firedRes.state.currentJobId, null);
  assert.equal(firedRes.state.electionState?.heldOffice, null);

  // 3) Event outcome impeach_or_demote vacates heldOffice
  const impeachedRes = resolveEventChoice(
    { ...officeHolder, pendingEventId: impeachEvtId },
    'submit_ruling',
    testCatalog,
    () => 0.5
  );
  assert.equal(impeachedRes.success, true);
  assert.equal(impeachedRes.state.electionState?.heldOffice, null);

  // 4) Going AWOL clears heldOffice when currentJobId is dropped
  const awolRes = performMilitaryLifeAction(officeHolder, 'go_awol', () => 0.1);
  assert.equal(awolRes.ok, true);
  assert.equal(awolRes.state.currentJobId, null);
  assert.equal(awolRes.state.electionState?.heldOffice, null);
});
