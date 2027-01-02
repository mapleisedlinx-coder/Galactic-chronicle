import {withFixtureCareerProof,withPreviouslyHeldJob,acknowledgeCareerCeremony} from '../testing/careerProofFixture';
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {enforceAttributeHardCaps} from './statGrowth';
import {actualCareerStation} from './careerNetwork';
import {forkLife,present} from './butterfly';
import { createLocalFileFetcher } from '../testing/catalogFetcher';
import { BASE_CATALOG } from './catalog';
import {
  BAND_THRESHOLD_TIERS,
  ageUpYear,
  applyForJob,
  resignFromJob,
  buildBandThresholdDilemmaForTrack,
  buildSwornBandCharterRecord,
  computeBandCharterAnnualEffects,
  continueAsChild,
  createCharacter,
  migrateCharacterState,
  detectCrossedBandThreshold,
  getDirectJobBandDilemma,
  getPromotionOptions,
  getAvailableJobOperations,executeJobOperation,getEventById,resolveEventChoice,
  getSwornBandChartersList,
  hydrateCatalogForEra,
  promoteCharacter,
  readSwornBandCharters,
  recordSwornBandCharter,
} from './engine';
import { buildPromotionDilemma } from './simulation/promotionTracks';
import type { CharacterState, GameCatalog, JobData, PromotionTrackId } from './types';

function makeDummyJob(id: string, tier: number, faction = 'galactic_republic'): JobData {
  return {
    id,
    title: `Rank ${id} (Tier ${tier})`,
    era: ['clone_wars'],
    faction,
    rankTier: tier,
    rankLabel: `Tier ${tier}`,
    salary: tier * 10000,
    requirements: {
      minAge: 18,
      minFactionRep: 0,
      minStats: {},
      force: { requiredSensitive: false },
    },
    promotionPath: { nextJobId: null, yearsRequired: 1 },
    riskLevel: { level: 'low', annualInjuryChance: 0, annualFatalityChance: 0, notes: 'Test' },
    annualStatGrowth: {},
    description: 'Test role',
  };
}

test('all 15 band-threshold x track combinations produce unique bespoke dilemmas and lasting charters', () => {
  const tracks: PromotionTrackId[] = ['military', 'senate', 'force', 'syndicate', 'civilian'];
  const seenTitles = new Set<string>();
  const seenCharterTitles = new Set<string>();

  for (const tier of BAND_THRESHOLD_TIERS) {
    for (const trackId of tracks) {
      const job = makeDummyJob(`${trackId}_t${tier}`, tier);
      const dilemma = buildBandThresholdDilemmaForTrack(tier, trackId, job, {
        forceAlignment: 45,
        factionId: 'galactic_republic',
      });

      assert.equal(dilemma.bandThresholdTier, tier);
      assert.equal(dilemma.trackId, trackId);
      assert.ok(dilemma.bandLabel && dilemma.bandLabel.length > 0);
      assert.ok(
        Array.isArray(dilemma.bandUnlockHighlights) && dilemma.bandUnlockHighlights.length >= 2,
        `Tier ${tier} ${trackId} should provide band unlock highlights`
      );
      assert.equal(dilemma.choices.length, 3);
      assert.ok(
        !seenTitles.has(`${tier}:${dilemma.title}`),
        `Duplicate title for Tier ${tier} ${trackId}: ${dilemma.title}`
      );
      seenTitles.add(`${tier}:${dilemma.title}`);

      for (const choice of dilemma.choices) {
        assert.ok(choice.charterTitle && choice.charterTitle.length > 0);
        assert.ok(choice.charterPassiveSummary && choice.charterPassiveSummary.length > 0);
        assert.ok(choice.charterEffects && Object.keys(choice.charterEffects).length > 0);
        assert.equal(typeof choice.stabilityDelta, 'number');
        assert.equal(typeof choice.hegemonyDelta, 'number');
        assert.ok(
          !seenCharterTitles.has(choice.charterTitle),
          `Duplicate charter title: ${choice.charterTitle}`
        );
        seenCharterTitles.add(choice.charterTitle);
      }
    }
  }

  // Verify Light vs Dark Force alignment adaptation across all 3 bands
  for (const tier of BAND_THRESHOLD_TIERS) {
    const job = makeDummyJob(`force_align_t${tier}`, tier, 'jedi_order');
    const light = buildBandThresholdDilemmaForTrack(tier, 'force', job, {
      forceAlignment: 60,
      factionId: 'jedi_order',
    });
    const dark = buildBandThresholdDilemmaForTrack(tier, 'force', job, {
      forceAlignment: -60,
      factionId: 'sith_order',
    });
    assert.notEqual(light.title, dark.title);
    assert.notEqual(light.choices[0].charterTitle, dark.choices[0].charterTitle);
  }
});

test('detectCrossedBandThreshold handles exact crossings, skipped tiers, and already-sworn suppression', () => {
  // Exact hits
  assert.equal(detectCrossedBandThreshold(5, 6), 6);
  assert.equal(detectCrossedBandThreshold(13, 14), 14);
  assert.equal(detectCrossedBandThreshold(14, 15), 15);

  // Skipped-tier transitions select highest newly crossed band
  assert.equal(detectCrossedBandThreshold(4, 7), 6);
  assert.equal(detectCrossedBandThreshold(5, 14), 14);
  assert.equal(detectCrossedBandThreshold(12, 15), 15);
  assert.equal(detectCrossedBandThreshold(13, 16), 15);
  assert.equal(detectCrossedBandThreshold(0, 6), 6);

  // Non-crossing / lateral / downward
  assert.equal(detectCrossedBandThreshold(1, 5), null);
  assert.equal(detectCrossedBandThreshold(6, 7), null);
  assert.equal(detectCrossedBandThreshold(14, 14), null);
  assert.equal(detectCrossedBandThreshold(15, 18), null);
  assert.equal(detectCrossedBandThreshold(10, 6), null);

  // Sworn suppression
  const dummyChoice = buildBandThresholdDilemmaForTrack(6, 'military', makeDummyJob('m6', 6), {
    forceAlignment: 0,
    factionId: 'galactic_republic',
  }).choices[0];
  const sworn6 = recordSwornBandCharter(
    undefined,
    buildSwornBandCharterRecord(6, 'military', dummyChoice, 'Commander', 'galactic_republic', -21)
  );
  assert.equal(detectCrossedBandThreshold(5, 6, sworn6), null);
  assert.equal(detectCrossedBandThreshold(5, 7, sworn6), null);
  assert.equal(detectCrossedBandThreshold(13, 14, sworn6), 14);
  assert.equal(detectCrossedBandThreshold(13, 15, sworn6), 15);
  const highChoice=buildBandThresholdDilemmaForTrack(15,'military',makeDummyJob('m15',15),{forceAlignment:0,factionId:'galactic_republic'}).choices[0];
  const sworn15=recordSwornBandCharter(undefined,buildSwornBandCharterRecord(15,'military',highChoice,'Admiral','galactic_republic',-21));
  for(const target of [6,14,15,20])assert.equal(detectCrossedBandThreshold(0,target,sworn15),null);
  const midChoice=buildBandThresholdDilemmaForTrack(14,'military',makeDummyJob('m14',14),{forceAlignment:0,factionId:'galactic_republic'}).choices[0];
  const sworn14=recordSwornBandCharter(undefined,buildSwornBandCharterRecord(14,'military',midChoice,'Admiral','galactic_republic',-21));
  assert.equal(detectCrossedBandThreshold(0,14,sworn14),null);
  assert.equal(detectCrossedBandThreshold(14,15,sworn14),15);
});

test('promoteCharacter persists swornBandCharters, shifts stability and hegemony, and does not repeat sworn bands', async () => {
  const baseCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });

  const jobT5 = makeDummyJob('test_mil_t5', 5, 'galactic_republic');
  const jobT7 = makeDummyJob('test_mil_t6', 6, 'galactic_republic');
  const jobT14 = makeDummyJob('test_mil_t14', 14, 'galactic_republic');
  const jobT15 = makeDummyJob('test_mil_t15', 15, 'galactic_republic');
  const intermediate=Array.from({length:7},(_,i)=>makeDummyJob('test_mil_t'+(i+7),i+7,'galactic_republic'));
  const syntheticLadder=[jobT5,jobT7,...intermediate,jobT14,jobT15];
  syntheticLadder.slice(0,-1).forEach((j,i)=>{j.promotionPath={nextJobId:syntheticLadder[i+1].id,yearsRequired:1};});
  for(const j of intermediate)j.title='Fleet Command Tier '+j.rankTier;
  // Force military track via title keywords
  jobT5.title = 'Fleet Captain';
  jobT7.title = 'Sector Commodore';
  jobT14.title = 'Grand Admiral';
  jobT15.title = 'Supreme Armada Commander';

  const catalog: GameCatalog = {
    ...baseCatalog,
    jobs: [...baseCatalog.jobs, ...syntheticLadder],
  };

  let state: CharacterState = createCharacter(
    catalog,
    { name: 'Vex Tarkin', eraId: 'clone_wars', factionId: 'galactic_republic', startingAge: 42 },
    () => 0.5
  );
  state = {
    ...state,
    currentJobId: jobT5.id,
    yearsInCurrentJob: 8,
    promotionMerit: 100,
    factionRep: { ...state.factionRep, galactic_republic: 95 },
    stats: { ...state.stats, intellect: 95, combat: 95, charisma: 95, health: 95, morale: 95 },
    sovereignAgenda: {
      stabilityScore: 60,
      resolvedYear: null,
      resolvedAgendaId: null,
      resolvedChoiceId: null,
      resolvedOutcomeSummary: null,
      stableYearsStreak: 0,
      history: [],
    },
  };

  // Adjacent promotion T5 -> T6 triggers Tier 6 Military Band Dilemma; skipped-rank metadata is no longer legal.
  const opts6 = getPromotionOptions(state, catalog);
  assert.equal(opts6.length, 1);
  assert.equal(opts6[0].rewardPreview?.dilemma?.bandThresholdTier, 6);
  assert.equal(opts6[0].rewardPreview?.dilemma?.trackId, 'military');

  const prevHegemony = state.galacticState?.factionPowerBalance?.galactic_republic ?? 45;
  const res6 = promoteCharacter(withFixtureCareerProof(state,6,catalog), catalog, jobT7.id, 'b6_military_bastion');
  assert.equal(res6.success, true, res6.message);
  assert.equal(res6.state.swornBandCharters?.[6]?.title, 'Bastion Defense Doctrine');
  assert.equal(res6.state.sovereignAgenda?.stabilityScore, 68);
  assert.ok(
    (res6.state.galacticState?.factionPowerBalance?.galactic_republic ?? 0) > prevHegemony,
    'Faction hegemony should increase on promotion with hegemonyDelta'
  );
  assert.match(res6.state.chronicle[0].body, /Bastion Defense Doctrine/);

  // Building a Tier 6 dilemma again after already swearing Tier 6 falls back to standard dilemma
  const repeatDilemma = buildPromotionDilemma('military', makeDummyJob('repeat_t6', 6), res6.state, 5);
  assert.equal(repeatDilemma.bandThresholdTier, undefined);

  // Work through each contiguous rank in this synthetic charter test.
  // A real career ceremony must be acknowledged before the next appointment.
  let intermediateState=acknowledgeCareerCeremony(res6.state,catalog);
  for(const job of intermediate){
    const advanced=promoteCharacter(withFixtureCareerProof({...intermediateState,yearsInCurrentJob:10,promotionMerit:100},job.rankTier,catalog),catalog,job.id);
    assert.ok(advanced.success,advanced.message);
    intermediateState=acknowledgeCareerCeremony(advanced.state,catalog);
  }
  // Advance to Tier 14 (Threshold of Supremacy)
  const ready14: CharacterState = {
    ...intermediateState,
    yearsInCurrentJob: 10,
    promotionMerit: 100,
  };
  const res14 = promoteCharacter(withFixtureCareerProof(ready14,14,catalog), catalog, jobT14.id, 'b14_military_dreadnought_levy');
  assert.equal(res14.success, true, res14.message);
  assert.equal(res14.state.swornBandCharters?.[14]?.title, 'Admiralty Fleet Treasury');
  assert.equal(res14.state.sovereignAgenda?.stabilityScore, 71);

  // Advance to Tier 15 (True Supremacy)
  const ready15: CharacterState = {
    ...acknowledgeCareerCeremony(res14.state,catalog),
    yearsInCurrentJob: 10,
    promotionMerit: 100,
  };
  // The charter test exercises its independent reward logic with canonical
  // controlled work receipts (not an organic career progression claim).
  assert.equal(promoteCharacter(ready15, catalog, jobT15.id, 'b15_military_pax_armada').success, false);
  const res15 = promoteCharacter(withFixtureCareerProof(ready15,15,catalog), catalog, jobT15.id, 'b15_military_pax_armada');
  assert.equal(res15.success, true, res15.message);
  assert.equal(res15.state.swornBandCharters?.[15]?.title, 'Pax Armada Decree');
  assert.equal(res15.state.sovereignAgenda?.stabilityScore, 85);

  const list = getSwornBandChartersList(res15.state);
  assert.deepEqual(
    list.map((c) => c.bandTier),
    [15, 14, 6]
  );

  // Aggregated annual effects combine all 3 charters cleanly
  const agg = computeBandCharterAnnualEffects(res15.state);
  assert.equal(agg.activeCount, 3);
  assert.equal(agg.annualStabilityDelta, 6); // 2 + 1 + 3
  assert.equal(agg.annualStipendBonusPct, 10);
  assert.equal(agg.annualHeatDelta, -2);
  assert.equal(agg.annualRepDelta, 1);
});

test('direct reappointment to a previously held grade never creates a band or accession grant', async () => {
  const baseCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });
  const directSenateT14 = makeDummyJob('test_senate_t14_direct', 14, 'galactic_republic');
  directSenateT14.title = 'High Senator of the Core';

  const catalog: GameCatalog = {
    ...baseCatalog,
    jobs: [...baseCatalog.jobs, directSenateT14],
  };

  let state = createCharacter(
    catalog,
    { name: 'Padme Organa', eraId: 'clone_wars', factionId: 'galactic_republic', startingAge: 30 },
    () => 0.5
  );
  state = {
    ...state,
    highestRankTier: 14,
    currentJobId: null,
    factionRep: { ...state.factionRep, galactic_republic: 95 },
    stats: { ...state.stats, charisma: 95, intellect: 95, health: 90, morale: 90 },
    sovereignAgenda: {
      stabilityScore: 55,
      resolvedYear: null,
      resolvedAgendaId: null,
      resolvedChoiceId: null,
      resolvedOutcomeSummary: null,
      stableYearsStreak: 0,
      history: [],
    },
  };

  assert.equal(getDirectJobBandDilemma(state,directSenateT14.id,catalog),null,'A global rank number is not reappointment evidence');
  state=withPreviouslyHeldJob(state,directSenateT14);
  assert.equal(getDirectJobBandDilemma(state,directSenateT14.id,catalog),null);
  const forged={...state,careerHistory:state.careerHistory.map(r=>({...r,title:"Wrong title"}))};
  const denied=applyForJob(forged,directSenateT14.id,catalog);assert.strictEqual(denied.state,forged);assert.equal(denied.success,false);
  const openingCredits=state.credits,openingAgenda=state.sovereignAgenda,openingCharters=state.swornBandCharters;
  for(let i=0;i<4;i++){
    const applied=applyForJob(state,directSenateT14.id,catalog,'b14_senate_sector_coalition');
    assert.ok(applied.success,applied.message);
    assert.equal(applied.state.credits,openingCredits);
    assert.deepEqual(applied.state.swornBandCharters,openingCharters);
    assert.deepEqual(applied.state.sovereignAgenda,openingAgenda);
    assert.doesNotMatch(applied.state.chronicle[0].body,/Accession grant|Sworn Band Charter/);
    const exited=resignFromJob(acknowledgeCareerCeremony(applied.state,catalog),catalog);
    assert.equal(exited.currentJobId,null);
    state=exited;
  }
  assert.equal(state.careerHistory.filter(r=>r.jobId===directSenateT14.id&&r.endYear!==null).length,5);
});

test('real First Order T20 rehire cycles, migrated saves and same-life forks cannot claim old accession bands',()=>{
  const c=buildCatalogForEra('rise_of_first_order');
  const job=c.jobs.find(j=>j.id==='fo_fleet_admiral_t20')!;
  const created=createCharacter(c,{name:'Prior admiral',speciesId:'human',eraId:'rise_of_first_order',factionId:job.faction,homeworld:'Corellia',startingAge:30,startingYear:34,sandboxRules:{difficulty:'standard',instability:0}},makeSeededRng(6));
  let state=withPreviouslyHeldJob(enforceAttributeHardCaps({...created,credits:2e6,stats:{...created.stats,intellect:100,charisma:100,combat:100,health:100,morale:100},factionRep:{...created.factionRep,[job.faction]:100}}),job);
  const opening=state.credits, year=state.currentYear;
  for(let i=0;i<4;i++){
    assert.equal(getDirectJobBandDilemma(state,job.id,c),null);
    const hired=applyForJob(state,job.id,c);assert.ok(hired.success,hired.message);assert.ok(actualCareerStation(hired.state,c));
    assert.equal(hired.state.credits,opening);assert.equal(hired.state.highestRankTier,20);assert.equal(hired.state.swornBandCharters,undefined);
    assert.equal(hired.state.currentYear,year);assert.equal(hired.state.yearsInCurrentJob,0);
    assert.doesNotMatch(hired.state.chronicle[0].body,/Accession grant|Sworn Band Charter/);
    state=resignFromJob(acknowledgeCareerCeremony(hired.state,c),c);assert.equal(state.currentJobId,null);
    if(i===0){const loaded=migrateCharacterState(JSON.parse(JSON.stringify(state)));assert.ok(loaded);state=loaded;}
    if(i===1){const branch=forkLife(state,'slot_1',present(state),'Same life rehire',{history:'adaptive'},'old-band-fork');assert.ok(branch);state=branch;}
  }
  assert.equal(state.careerHistory.filter(r=>r.jobId===job.id&&r.endYear!==null).length,5);
});

test('real work after a lower reappointment can earn promotion but cannot re-swear a previously held band',()=>{
  const c=buildCatalogForEra('old_republic');
  const former=c.jobs.find(j=>j.id==='or_rep_supreme_admiral_t20')!;
  const lower=c.jobs.find(j=>j.id==='or_rep_cruiser_captain')!;
  const target=c.jobs.find(j=>j.id==='or_rep_navy_commodore')!;
  const created=createCharacter(c,{name:'Returning commodore',speciesId:'human',eraId:'old_republic',factionId:former.faction,homeworld:'Coruscant',startingAge:30,startingYear:-3675,sandboxRules:{difficulty:'standard',instability:0}},makeSeededRng(6));
  let s=withPreviouslyHeldJob(withPreviouslyHeldJob(enforceAttributeHardCaps({...created,credits:2e6,stats:{...created.stats,intellect:100,charisma:100,combat:100,health:100,morale:100},factionRep:{...created.factionRep,[former.faction]:100}}),former),lower);
  const hired=applyForJob(s,lower.id,c);assert.ok(hired.success,hired.message);s=acknowledgeCareerCeremony(hired.state,c);
  assert.equal(promoteCharacter(s,c,target.id).success,false);
  for(let y=0;y<2;y++){
    for(const op of getAvailableJobOperations(s,c)){
      const result=executeJobOperation(s,op.id,c,()=>.01);assert.ok(result.success&&result.passed,result.message);s=result.state;
    }
    const next=ageUpYear(s,c,()=>.97);assert.equal(next.currentYear,s.currentYear+1);assert.equal(next.currentJobId,lower.id);s=acknowledgeCareerCeremony(next,c);
    if(s.pendingEventId){const event=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;assert.ok(event);const choice=event.choices.find(x=>x.id.startsWith('div_fp_canon::'))??event.choices[0];const settled=resolveEventChoice(s,choice.id,c,()=>.97);assert.ok(settled.success);s=settled.state;}
  }
  const promotion=getPromotionOptions(s,c).find(o=>o.targetJob.id===target.id);assert.ok(promotion?.eligible,promotion?.reasons.join('; '));
  assert.equal(promotion.rewardPreview?.dilemma?.bandThresholdTier,undefined);
  const promoted=promoteCharacter(s,c,target.id);assert.ok(promoted.success,promoted.message);assert.equal(promoted.state.currentJobId,target.id);
  assert.ok(promoted.state.credits>s.credits,'ordinary earned promotion award remains');
  assert.equal(promoted.state.swornBandCharters,undefined);
  assert.doesNotMatch(promoted.state.chronicle[0].body,/Sworn Band Charter|Accession grant/);
});

test('readSwornBandCharters sanitizes save payloads, advanceYear applies annual charter stability, and heir succession resets charters', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });

  // Sanitization rejects invalid entries & clamps extreme passive deltas
  const sanitized = readSwornBandCharters({
    '6': {
      bandTier: 6,
      trackId: 'military',
      choiceId: 'b6_military_bastion',
      title: 'Bastion Defense Doctrine',
      passiveSummary: '+2 Stability/yr',
      effects: { annualStabilityDelta: 99, annualHeatDelta: -99 },
    },
    '99': { title: 'Bogus' },
  });
  assert.ok(sanitized?.[6]);
  assert.equal(sanitized?.[6]?.effects.annualStabilityDelta, 10);
  assert.equal(sanitized?.[6]?.effects.annualHeatDelta, -10);

  // Annual tick applies annualStabilityDelta
  const baseChar = createCharacter(
    catalog,
    { name: 'Charter Ticker', eraId: 'clone_wars', factionId: 'galactic_republic', startingAge: 35 },
    () => 0.5
  );
  const t15Job = makeDummyJob('tick_t15', 15, 'galactic_republic');
  const tickCatalog: GameCatalog = { ...catalog, jobs: [...catalog.jobs, t15Job] };
  const charter15 = buildSwornBandCharterRecord(
    15,
    'military',
    buildBandThresholdDilemmaForTrack(15, 'military', t15Job, {
      forceAlignment: 0,
      factionId: 'galactic_republic',
    }).choices[0],
    t15Job.title,
    'galactic_republic',
    baseChar.currentYear
  );
  const withCharter: CharacterState = {
    ...baseChar,
    currentJobId: t15Job.id,
    highestRankTier: 15,
    swornBandCharters: recordSwornBandCharter(undefined, charter15),
    sovereignAgenda: {
      stabilityScore: 60,
      resolvedYear: null,
      resolvedAgendaId: null,
      resolvedChoiceId: null,
      resolvedOutcomeSummary: null,
      stableYearsStreak: 0,
      history: [],
    },
    relationships: [
      ...baseChar.relationships,
      {
        id: 'heir_1',
        name: 'Aria Ticker',
        role: 'Child',
        species: baseChar.speciesName,
        speciesId: baseChar.speciesId,
        affinity: 90,
        isChild: true,
        age: 18,
        birthYear: baseChar.currentYear - 18,
        alive: true,
      },
    ],
  };

  const aged = ageUpYear(withCharter, tickCatalog, () => 0.99);
  assert.ok(
    (aged.sovereignAgenda?.stabilityScore ?? 0) >= 63,
    `Expected annual charter stability tick (+3), got ${aged.sovereignAgenda?.stabilityScore}`
  );

  // Heir succession resets swornBandCharters so the heir swears their own charters
  const heirRes = continueAsChild(withCharter, 'heir_1', tickCatalog, () => 0.5);
  assert.equal(heirRes.success, true);
  assert.equal(heirRes.state.swornBandCharters, undefined);
});
