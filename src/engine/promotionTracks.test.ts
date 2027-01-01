import {withFixtureCareerProof} from '../testing/careerProofFixture';
import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import {
  createCharacter,
  getCareerStandingLabel,
  getPromotionGapAnalysis,
  getPromotionOptions,
  getPromotionTrackProfile,
  getMilestoneAnnualStipendTotal,
  promoteCharacter,
  resolvePromotionTrack,
} from './engine';
import {
  buildPromotionDilemma,
  computeMomentumMeritSeed,
  getTrackBaseStatGains,
  getTrackCommendation,
  getTrackSigningBonus,
  getTrackTenureAndMeritTargets,
  resolveDilemmaChoice,
} from './simulation/promotionTracks';
import type { CharacterState, GameCatalog, JobData } from './types';

function makeJob(overrides: Partial<JobData> & Pick<JobData, 'id' | 'title' | 'faction' | 'rankTier'>): JobData {
  return {
    id: overrides.id,
    title: overrides.title,
    era: overrides.era ?? ['clone_wars'],
    faction: overrides.faction,
    rankTier: overrides.rankTier,
    rankLabel: overrides.rankLabel ?? `Tier ${overrides.rankTier}`,
    salary: overrides.salary ?? 6000,
    requirements: overrides.requirements ?? {
      minAge: 18,
      minStats: { intellect: 10, combat: 10, charisma: 10 },
      force: { requiredSensitive: false },
    },
    promotionPath: overrides.promotionPath ?? {
      nextJobId: null,
      yearsRequired: 2,
      minFactionRep: 10,
    },
    riskLevel: overrides.riskLevel ?? {
      level: 'moderate',
      annualInjuryChance: 0.05,
      annualFatalityChance: 0.01,
      notes: 'Standard risk',
    },
    annualStatGrowth: overrides.annualStatGrowth ?? { intellect: 1, combat: 1, charisma: 1 },
    description: overrides.description ?? 'Test role',
  };
}

function makeCatalogWithJobs(jobs: JobData[]): GameCatalog {
  return {
    ...BASE_CATALOG,
    jobs,
  };
}

function makeBaseState(overrides: Partial<CharacterState> = {}): CharacterState {
  const base = createCharacter(
    makeCatalogWithJobs([]),
    {
      name: 'Test Officer',
      speciesId: 'human',
      homeworld: 'coruscant',
      eraId: 'clone_wars',
      factionId: 'republic',
    }
  );
  return {
    ...base,
    age: 26,
    alive: true,
    prison: null,
    credits: 5000,
    galactic_heat: 10,
    politicalCorruption: 10,
    stats: { health: 90, morale: 60, intellect: 65, combat: 65, charisma: 65 },
    forceSensitive: false,
    forceLevel: 0,
    forceAlignment: 0,
    factionRep: {
      ...base.factionRep,
      republic: 60,
      empire: 60,
      jedi_order: 60,
      black_sun: 60,
      civilian: 60,
      corporate: 60,
    },
    yearsInCurrentJob: 5,
    promotionMerit: 70,
    ...overrides,
  };
}

const MILITARY_PAIR = [
  makeJob({
    id: 'mil_t2',
    title: 'Clone Trooper Corporal',
    faction: 'republic',
    rankTier: 2,
    salary: 4000,
    promotionPath: { nextJobId: 'mil_t3', yearsRequired: 2, minFactionRep: 15 },
  }),
  makeJob({
    id: 'mil_t3',
    title: 'Clone Sergeant',
    faction: 'republic',
    rankTier: 3,
    salary: 6200,
  }),
];

const SENATE_PAIR = [
  makeJob({
    id: 'sen_t4',
    title: 'Republic Senator Aide',
    faction: 'republic',
    rankTier: 4,
    salary: 5500,
    promotionPath: { nextJobId: 'sen_t5', yearsRequired: 3, minFactionRep: 20 },
  }),
  makeJob({
    id: 'sen_t5',
    title: 'Junior Senator',
    faction: 'republic',
    rankTier: 5,
    salary: 9000,
  }),
];

const FORCE_PAIR = [
  makeJob({
    id: 'frc_t2',
    title: 'Jedi Padawan',
    faction: 'jedi_order',
    rankTier: 2,
    salary: 2500,
    requirements: {
      minAge: 14,
      minStats: { intellect: 20, combat: 20, charisma: 10 },
      force: { requiredSensitive: true, minForceLevel: 20 },
    },
    promotionPath: { nextJobId: 'frc_t3', yearsRequired: 3, minFactionRep: 15 },
  }),
  makeJob({
    id: 'frc_t3',
    title: 'Jedi Knight',
    faction: 'jedi_order',
    rankTier: 3,
    salary: 4800,
    requirements: {
      minAge: 18,
      minStats: { intellect: 30, combat: 30, charisma: 15 },
      force: { requiredSensitive: true, minForceLevel: 35 },
    },
  }),
];

const SYNDICATE_PAIR = [
  makeJob({
    id: 'syn_t2',
    title: 'Smuggler Runner',
    faction: 'black_sun',
    rankTier: 2,
    salary: 4500,
    promotionPath: { nextJobId: 'syn_t3', yearsRequired: 2, minFactionRep: 10 },
  }),
  makeJob({
    id: 'syn_t3',
    title: 'Syndicate Enforcer',
    faction: 'black_sun',
    rankTier: 3,
    salary: 7000,
  }),
];

const CIVILIAN_PAIR = [
  makeJob({
    id: 'civ_t2',
    title: 'Hyperdrive Technician',
    faction: 'civilian',
    rankTier: 2,
    salary: 3800,
    promotionPath: { nextJobId: 'civ_t3', yearsRequired: 3, minFactionRep: 10 },
  }),
  makeJob({
    id: 'civ_t3',
    title: 'Senior Technician',
    faction: 'civilian',
    rankTier: 3,
    salary: 5800,
  }),
];

test('resolvePromotionTrack classifies all 5 career branches accurately', () => {
  assert.equal(resolvePromotionTrack(MILITARY_PAIR[0]), 'military');
  assert.equal(resolvePromotionTrack(SENATE_PAIR[1]), 'senate');
  assert.equal(resolvePromotionTrack(FORCE_PAIR[1]), 'force');
  assert.equal(resolvePromotionTrack(SYNDICATE_PAIR[0]), 'syndicate');
  assert.equal(resolvePromotionTrack(CIVILIAN_PAIR[0]), 'civilian');
});

test('getCareerStandingLabel returns tailored branch labels and preserves legacy civilian labels', () => {
  // Legacy civilian labels when omitted or explicitly civilian
  assert.equal(getCareerStandingLabel(50, 2).label, 'Commended');
  assert.equal(getCareerStandingLabel(100, 3).label, 'Corps Exemplar');
  assert.equal(getCareerStandingLabel(50, 2, 'civilian').label, 'Commended');

  // Branch-specific labels
  assert.equal(getCareerStandingLabel(50, 2, 'military').label, 'Decorated');
  assert.equal(getCareerStandingLabel(50, 2, 'senate').label, 'Floor Broker');
  assert.equal(getCareerStandingLabel(50, 2, 'force').label, 'Disciplined');
  assert.equal(getCareerStandingLabel(50, 2, 'syndicate').label, 'Made Operator');
});

test('track rules produce distinct tenure discounts, signing bonuses, stat emphasis, and commendations', () => {
  const highCharismaState = makeBaseState({
    stats: { health: 90, morale: 60, intellect: 50, combat: 50, charisma: 80 },
  });
  const senateTargets = getTrackTenureAndMeritTargets('senate', 5, SENATE_PAIR[0], SENATE_PAIR[1], highCharismaState);
  assert.equal(senateTargets.extraTenureDiscount, 1);
  assert.equal(senateTargets.primaryStat, 'charisma');

  const trialForceState = makeBaseState({
    forceSensitive: true,
    forceLevel: 70,
    forcePathState: {
      inquisitorScrutiny: 0,
      concealedSignature: false,
      completedJediTrialIds: ['trial_of_skill'],
      jediOrderTitle: 'Padawan',
      sithRuleRole: null,
      sithMasterName: null,
      secretApprenticeName: null,
      inquisitorsDefeated: 0,
      hiddenPathSavedCount: 0,
    },
  });
  const forceTargets = getTrackTenureAndMeritTargets('force', 3, FORCE_PAIR[0], FORCE_PAIR[1], trialForceState);
  assert.equal(forceTargets.extraTenureDiscount, 1);
  assert.ok(forceTargets.tierTenureFloor <= 2);

  // Signing bonus reflects branch multiplier (Syndicate 1.3x > Senate 1.15x > Military 1.0x > Force 0.95x)
  const sameSalaryJob = makeJob({ id: 'same', title: 'Same', faction: 'republic', rankTier: 5, salary: 10000 });
  assert.ok(getTrackSigningBonus('syndicate', sameSalaryJob) > getTrackSigningBonus('senate', sameSalaryJob));
  assert.ok(getTrackSigningBonus('senate', sameSalaryJob) > getTrackSigningBonus('military', sameSalaryJob));
  assert.ok(getTrackSigningBonus('military', sameSalaryJob) > getTrackSigningBonus('force', sameSalaryJob));

  // Asymmetric stat gains
  const milGains = getTrackBaseStatGains('military', 5, false);
  const senGains = getTrackBaseStatGains('senate', 5, false);
  const frcGains = getTrackBaseStatGains('force', 5, true);
  assert.ok(milGains.combat > milGains.charisma);
  assert.ok(senGains.charisma > senGains.combat);
  assert.ok(frcGains.forceLevel > 0);

  // Distinct commendation bonus types at Tier 3
  assert.equal(getTrackCommendation('military', 3)?.bonusType, 'combat_check');
  assert.equal(getTrackCommendation('senate', 3)?.bonusType, 'diplomacy_check');
  assert.equal(getTrackCommendation('force', 3)?.bonusType, 'all_checks');
  assert.equal(getTrackCommendation('civilian', 3)?.bonusType, 'intellect_check');
  assert.equal(getTrackCommendation('syndicate', 3)?.bonusType, 'combat_check');
});

test('getPromotionOptions emits structured checklist, perks, and 3-choice dilemma per track', () => {
  const cases: Array<{ pair: JobData[]; track: ReturnType<typeof resolvePromotionTrack>; state: CharacterState }> = [
    {
      pair: MILITARY_PAIR,
      track: 'military',
      state: makeBaseState({ currentJobId: 'mil_t2', factionId: 'republic' }),
    },
    {
      pair: SENATE_PAIR,
      track: 'senate',
      state: makeBaseState({ currentJobId: 'sen_t4', factionId: 'republic' }),
    },
    {
      pair: FORCE_PAIR,
      track: 'force',
      state: makeBaseState({
        currentJobId: 'frc_t2',
        factionId: 'jedi_order',
        forceSensitive: true,
        forceLevel: 50,
      }),
    },
    {
      pair: SYNDICATE_PAIR,
      track: 'syndicate',
      state: makeBaseState({ currentJobId: 'syn_t2', factionId: 'black_sun' }),
    },
    {
      pair: CIVILIAN_PAIR,
      track: 'civilian',
      state: makeBaseState({ currentJobId: 'civ_t2', factionId: 'civilian' }),
    },
  ];

  for (const c of cases) {
    const catalog = makeCatalogWithJobs(c.pair);
    const options = getPromotionOptions(c.state, catalog);
    assert.equal(options.length, 1);
    const opt = options[0];
    assert.equal(opt.trackId, c.track);
    assert.equal(opt.trackLabel, getPromotionTrackProfile(c.track).label);
    assert.ok(Array.isArray(opt.checklist) && opt.checklist.length >= 2, `${c.track} should include checklist items`);
    assert.ok(opt.rewardPreview?.dilemma, `${c.track} should include a promotion dilemma`);
    assert.equal(opt.rewardPreview?.dilemma?.choices.length, 3);
    assert.ok((opt.rewardPreview?.perks?.length ?? 0) >= 2);
    assert.equal(opt.rewardPreview?.dilemma?.trackId, c.track);

    const gap = getPromotionGapAnalysis(c.state, catalog, c.pair[1].id);
    assert.ok(gap, `${c.track} should return gap analysis`);
    assert.equal(gap.trackId, c.track);
    assert.ok((gap.checklist?.length ?? 0) >= 2);
  }
});

test('promoteCharacter applies chosen dilemma deltas, signing bonus multiplier, commendation, momentum merit, and chronicle note', () => {
  const catalog = makeCatalogWithJobs(SYNDICATE_PAIR);
  const startState = makeBaseState({
    currentJobId: 'syn_t2',
    factionId: 'black_sun',
    credits: 2000,
    galactic_heat: 15,
    yearsInCurrentJob: 5,
    promotionMerit: 80,
  });

  const baseBonus = getTrackSigningBonus('syndicate', SYNDICATE_PAIR[1]);
  const res = promoteCharacter(withFixtureCareerProof(startState,3,catalog), catalog, 'syn_t3', 'syn_demand_tribute');
  assert.equal(res.success, true);
  assert.equal(res.state.currentJobId, 'syn_t3');

  // Demand Tribute applies 1.4x signing bonus & +12 heat
  const expectedBonus = Math.round((baseBonus * 1.4) / 50) * 50;
  assert.equal(res.state.credits, 2000 + expectedBonus);
  assert.equal(res.state.galactic_heat, 27);

  // Momentum merit seed is > 0 and capped
  assert.ok((res.state.promotionMerit ?? 0) > 0 && (res.state.promotionMerit ?? 0) <= 25);

  // Syndicate Tier 3 commendation regalia conferred
  assert.ok(res.state.ownedUniqueGear?.some((i) => i.itemName === 'Crew Boss Signet Ring'));
  assert.equal(getMilestoneAnnualStipendTotal(res.state,catalog),getTrackCommendation('syndicate',3)?.stipend);

  // Chronicle is newest-first and records chosen stance
  const latestLog = res.state.chronicle[0];
  assert.ok(latestLog.body.includes('Demand Tribute'), `Expected stance label in chronicle: ${latestLog.body}`);
});

test('promoteCharacter defaults cleanly to isDefault dilemma stance when dilemmaChoiceId is omitted', () => {
  const catalog = makeCatalogWithJobs(SENATE_PAIR);
  const startState = makeBaseState({
    currentJobId: 'sen_t4',
    factionId: 'republic',
    politicalCorruption: 25,
    yearsInCurrentJob: 6,
    promotionMerit: 80,
  });

  const dilemma = buildPromotionDilemma('senate', SENATE_PAIR[1], startState);
  const defaultChoice = resolveDilemmaChoice(dilemma, undefined);
  assert.equal(defaultChoice.id, 'sen_bipartisan_pact');

  const res = promoteCharacter(withFixtureCareerProof(startState,5,catalog), catalog, 'sen_t5');
  assert.equal(res.success, true);
  assert.equal(res.state.currentJobId, 'sen_t5');
  // Bipartisan pact reduces political corruption by 5
  assert.equal(res.state.politicalCorruption, 20);
  const latestLog = res.state.chronicle[0];
  assert.ok(latestLog.body.includes('Forge a Bipartisan Pact'));
});

test('force promotion dark-side choice shifts alignment and applies forbidden doctrine bonuses', () => {
  const catalog = makeCatalogWithJobs(FORCE_PAIR);
  const startState = makeBaseState({
    currentJobId: 'frc_t2',
    factionId: 'jedi_order',
    forceSensitive: true,
    forceLevel: 50,
    forceAlignment: 10,
    galactic_heat: 0,
    yearsInCurrentJob: 5,
    promotionMerit: 75,
  });

  const res = promoteCharacter(withFixtureCareerProof(startState,3,catalog), catalog, 'frc_t3', 'frc_forbidden_doctrine');
  assert.equal(res.success, true);
  assert.equal(res.state.forceAlignment, -2); // 10 - 12
  assert.equal(res.state.galactic_heat, 8);
  assert.ok(res.state.forceLevel > 50);
  assert.ok(res.state.ownedUniqueGear?.some((i) => i.itemName === 'Kyber Discipline Token'));
});

test('computeMomentumMeritSeed caps carried merit strictly within track limits', () => {
  const dilemma = buildPromotionDilemma('military', MILITARY_PAIR[1], makeBaseState());
  const vanguard = resolveDilemmaChoice(dilemma, 'mil_vanguard_billet');
  const seed = computeMomentumMeritSeed(100, 20, 'military', 5, vanguard);
  assert.ok(seed > 0 && seed <= 25);
});

test('ineligible promotion, max-tier job, and deceased/imprisoned states fail cleanly', () => {
  const catalog = makeCatalogWithJobs(MILITARY_PAIR);

  // Ineligible (0 tenure, 0 merit)
  const freshState = makeBaseState({
    currentJobId: 'mil_t2',
    factionId: 'republic',
    yearsInCurrentJob: 0,
    promotionMerit: 0,
  });
  const failRes = promoteCharacter(freshState, catalog, 'mil_t3');
  assert.equal(failRes.success, false);

  // Max-tier job has no promotion options
  const maxState = makeBaseState({ currentJobId: 'mil_t3', factionId: 'republic' });
  assert.equal(getPromotionOptions(maxState, catalog).length, 0);

  // Deceased / imprisoned blocked
  const deadState = makeBaseState({ currentJobId: 'mil_t2', factionId: 'republic', alive: false });
  assert.equal(promoteCharacter(deadState, catalog, 'mil_t3').success, false);
  const jailedState = makeBaseState({
    currentJobId: 'mil_t2',
    factionId: 'republic',
    prison: {
      facilityName: 'Republic Stockade',
      rulingFactionId: 'republic',
      yearsRemaining: 2,
      totalSentence: 2,
      securityLevel: 2,
      crimeReason: 'Test',
      escapeAttempts: 0,
    },
  });
  assert.equal(promoteCharacter(jailedState, catalog, 'mil_t3').success, false);
});
