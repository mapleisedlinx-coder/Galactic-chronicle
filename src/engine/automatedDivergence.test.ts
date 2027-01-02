import {withFixtureEarnedHistoricalAuthority} from '../testing/historicalProofFixture';
import {withFixtureAuthorityAppointment,withFixtureCurrentAppointment} from '../testing/careerProofFixture';
import {getJobMinimumAge} from './ageAndRoleGates';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { dismissPendingElectionResolution } from './elections';
import {
  ageUpYear,
  computeActiveDivergenceWorldEffects,
  createCharacter,
  declareCandidacy,
  evaluateAutomatedDivergenceTurningPointEvent,
  performPoliticalAction,
  recordGameplayDivergenceSignal,
  resolveElectionDay,
  runCampaignAction,
  resolveEventChoice,
} from './engine';
import {
  advanceReactiveDivergenceOnAgeUp,
  ensureReactiveDivergenceState,
  recordDivergenceInput,
} from './divergenceEngine';
import {
  SAGA_EXPANSION_CATALOG,
  challengeForDarksaber,
  completeConquestGroundStage,
  completeConquestOrbitalStage,
  rallyMandalorianClan,
  startPlanetaryConquest,
  swearMandalorianCreed,
} from './sagaExpansionEngine';
import { ensureForcePathState, executeForcePathAction } from './forceAndSenate';
import type { CharacterState, PlanetData, JobData } from './types';

const loadedPlanets: PlanetData[] = JSON.parse(
  readFileSync(resolve(process.cwd(), 'public/data/planets.json'), 'utf8')
);
const apexJobs=['clone_wars','high_republic'].flatMap(era=>JSON.parse(readFileSync(resolve(process.cwd(),'public/data/jobs_'+era+'.json'),'utf8')) as JobData[]).filter(j=>j.rankTier>=15);
const TEST_CATALOG = {
  ...BASE_CATALOG,
  jobs:apexJobs,
  planets: loadedPlanets,
};

function makeLeader(eraId: string, factionId: string, name: string, rankTier = 15): CharacterState {
  const base = createCharacter(
    BASE_CATALOG,
    {
      name,
      speciesId: 'human',
      gender: 'female',
      eraId,
      factionId,
      forceSensitive: true,
      startingAge: 34,
    },
    () => 0.45
  );
  const job=rankTier>=15?apexJobs.find(j=>j.rankTier===rankTier&&j.faction===factionId&&j.era.includes(eraId)):undefined;
  const state:CharacterState={
    ...base,
    age:Math.max(base.age,job?getJobMinimumAge(job):base.age),
    credits: 250000,
    actionsRemaining: 6,
    highestRankTier: rankTier,
    currentJobId:job?.id??base.currentJobId,
    stats: {
      ...base.stats,
      intellect: 92,
      charisma: 92,
      combat: 90,
      morale: 85,
      health: 95,
    },
    forceLevel: 85,
    forceAlignment: 65,
    factionRep: {
      ...base.factionRep,
      [factionId]: 85,
    },
  };
  return job?withFixtureAuthorityAppointment(state,TEST_CATALOG):state;
}

describe('Automated Hands-Free Divergence Engine', () => {
  it('wires elections, legislation, conquests, Mandalorian deeds, and Force rites automatically into causal threads', () => {
    // 1. Election Victory -> diplomatic_reform
    const electionCatalog=buildCatalogForEra('clone_wars');
    const home=createCharacter(electionCatalog,{name:'Padme Amidala',eraId:'clone_wars',factionId:'galactic_republic',speciesId:'human',homeworld:'Coruscant',startingAge:34},()=>.45);
    const senator={...makeLeader('clone_wars','galactic_republic','Padme Amidala',14),id:home.id,currentPlanetId:home.currentPlanetId,birthPlanetId:home.birthPlanetId,homeworld:home.homeworld,settlements:home.settlements,worldStory:home.worldStory};
    const run = declareCandidacy(
      senator,
      'municipal',
      ['hyperlane_prosperity', 'civic_relief'],
      electionCatalog,
      () => 0.2
    );
    assert.equal(run.success, true);
    const rally=runCampaignAction(run.state,'rally',electionCatalog,()=>0.2);
    assert.ok(rally.success,rally.message);
    let campaigned = rally.state;
    campaigned = {
      ...campaigned,
      currentYear:campaigned.electionState!.activeCampaign!.electionYear,
      age:campaigned.age+campaigned.electionState!.activeCampaign!.electionYear-campaigned.currentYear,
      electionState: {
        ...campaigned.electionState!,
        activeCampaign: {
          ...campaigned.electionState!.activeCampaign!,
          playerPollPct: 78,
          rivalPollPct: 16,
        },
      },
    };
    const elecRes = resolveElectionDay(campaigned, electionCatalog, () => 0.5);
    assert.equal(elecRes.won, true);
    const elecDiv = ensureReactiveDivergenceState(elecRes.state);
    const diploThread = elecDiv.threads.find((t) => t.id === 'diplomatic_reform');
    assert.ok((diploThread?.progress ?? 0) >= 10, 'Winning election pushes diplomatic_reform thread');
    assert.equal(
      elecDiv.inputLog.some((l) => l.source === 'election'),
      true,
      'Election victory logs an automated election deed'
    );

    // 2. Draft Legislation -> matching statute thread
    const drafted = performPoliticalAction(
      { ...dismissPendingElectionResolution(elecRes.state), actionsRemaining: 4 },
      'draft_legislation',
      electionCatalog,
      () => 0.5,
      'sector_defense_appropriation'
    );
    assert.equal(drafted.success, true);
    const legDiv = ensureReactiveDivergenceState(drafted.state);
    assert.equal(
      legDiv.inputLog.some((l) => l.source === 'legislation'),
      true,
      'Passing Draft Legislation logs an automated legislation deed'
    );

    // 3. Planetary Conquest + Darksaber + Clan Rally -> beskar_ascendancy
    let mando = makeLeader('age_of_rebellion', 'mandalorians', 'Bo-Katan Kryze', 14);
    const sworn = swearMandalorianCreed(mando, 'nite_owls');
    assert.equal(sworn.success, true);
    mando = sworn.state;
    for (const clan of SAGA_EXPANSION_CATALOG.mandalorianClans.slice(0, 3)) {
      const rallied = rallyMandalorianClan(mando, clan.id);
      assert.equal(rallied.success, true);
      mando = rallied.state;
    }
    const ds = challengeForDarksaber(mando, BASE_CATALOG, () => 0.9);
    assert.equal(ds.success, true);
    mando = ds.state;
    const targetPlanet = TEST_CATALOG.planets.find(
      (p) => p.controlling_faction_by_era[mando.eraId] !== mando.factionId
    )!;
    const conqStart = startPlanetaryConquest(mando, TEST_CATALOG, targetPlanet.id);
    assert.equal(conqStart.success, true, conqStart.message);
    const orb = completeConquestOrbitalStage(conqStart.state, TEST_CATALOG, true);
    const grd = completeConquestGroundStage(orb.state, TEST_CATALOG, true);
    assert.equal(grd.success, true);
    const mandoDiv = ensureReactiveDivergenceState(grd.state);
    const beskar = mandoDiv.threads.find((t) => t.id === 'beskar_ascendancy');
    assert.ok((beskar?.progress ?? 0) >= 40, 'Mandalorian conquests & Darksaber surge beskar_ascendancy');
    assert.equal(
      mandoDiv.inputLog.some((l) => l.source === 'conquest'),
      true,
      'Conquest logs an automated conquest deed'
    );

    // 4. Force Path Trial -> order_survival
    let jedi = makeLeader('clone_wars', 'jedi_order', 'Obi-Wan Kenobi', 14);
    jedi = {
      ...jedi,
      forcePathState: {
        ...ensureForcePathState(jedi),
        jediOrderTitle: 'Padawan',
      },
    };
    const trialRes = executeForcePathAction(jedi, 'attempt_jedi_trial', BASE_CATALOG, () => 0.9, {
      trialId: 'trial_of_skill',
    });
    assert.equal(trialRes.success, true, trialRes.message);
    const jediDiv = ensureReactiveDivergenceState(trialRes.state);
    assert.equal(
      jediDiv.inputLog.some((l) => l.source === 'force_trial'),
      true,
      'Completing Force trial logs an automated force_trial deed'
    );
  });

  it('auto-fires Turning-Point Story Events for eligible Era Flashpoints and Critical 65%+ Threads, and resolves them in resolveEventChoice', () => {
    // 1. Eligible Era Canon Flashpoint erupts naturally on ageUpYear
    const leader = withFixtureEarnedHistoricalAuthority({...makeLeader('clone_wars', 'galactic_republic', 'Bail Organa', 15),age:50,currentJobId:'cw_rep_supreme_chancellor_t15',currentPlanetId:'coruscant'},TEST_CATALOG);
    const aged = ageUpYear(leader, TEST_CATALOG, () => 0.99);
    assert.ok(
      aged.pendingEventId?.startsWith('proc_div_flashpoint_'),
      `Expected Canon Turning Point story event, got: ${aged.pendingEventId}`
    );
    const enactChoice = aged.pendingProceduralEvent?.choices.find((c) =>
      c.id.startsWith('div_fp_enact::')
    );
    assert.ok(enactChoice, 'Turning Point offers direct Rewrite Galactic Canon choice');

    const resolvedFp = resolveEventChoice(aged, enactChoice!.id, TEST_CATALOG, () => 0.5);
    assert.equal(resolvedFp.success, true);
    assert.ok(
      (resolvedFp.state.canonDivergences?.length ?? 0) >= 1,
      'Choosing Rewrite Galactic Canon inside the Story Event permanently enacts the flashpoint'
    );
    assert.equal(resolvedFp.state.galacticState?.timelineMode, 'divergent');
    assert.equal(computeActiveDivergenceWorldEffects(resolvedFp.state).annualRippleDividend,0);
    assert.ok(resolvedFp.state.canonDivergences?.every(r=>r.annualCreditDividend===0));
    assert.equal(resolvedFp.state.actionsRemaining,aged.actionsRemaining-1);

    // 2. Critical (65%+) Causal Thread erupts as a Turning-Point Story Event
    let commander = withFixtureEarnedHistoricalAuthority({...makeLeader('high_republic', 'jedi_order', 'Avar Kriss', 15),currentPlanetId:'tython'},TEST_CATALOG);
    commander = { ...commander, credits: 100 }; // Too poor for any apex settlement or flashpoint
    commander = recordDivergenceInput(
      commander,
      {
        source: 'force_trial',
        threadId: 'order_survival',
        pressureDelta: 72,
        divergenceDelta: 20,
        summary: 'Consolidated Jedi Frontier Beacons',
      },
      TEST_CATALOG
    );
    const poorTp=evaluateAutomatedDivergenceTurningPointEvent(commander,TEST_CATALOG);
    assert.ok(poorTp);
    assert.ok(!poorTp.event.choices.some(c=>c.id.startsWith('div_fork_fracture::')));
    assert.ok(poorTp.event.choices.some(c=>c.id.startsWith('div_fork_defer::')));
    commander={...commander,credits:8000}; // Enough for the Tier 15 fracture (5,600) but not costly flashpoints
    const tp = evaluateAutomatedDivergenceTurningPointEvent(commander, TEST_CATALOG);
    assert.ok(tp, 'Critical 65%+ thread produces an organic Turning-Point Story Event');
    assert.ok(tp!.event.id.startsWith('proc_div_fork_order_survival_'));

    const primed: CharacterState = {
      ...tp!.stateWithCooldown,
      pendingEventId: tp!.event.id,
      pendingProceduralEvent: tp!.event,
    };
    const fractureChoice = tp!.event.choices.find((c) =>
      c.id.startsWith('div_fork_fracture::')
    );
    assert.ok(fractureChoice);
    assert.match(fractureChoice.label,/5,600 cr/);
    const forked = resolveEventChoice(primed, fractureChoice!.id, TEST_CATALOG, () => 0.5);
    assert.equal(forked.success, true);
    const forkedDiv = ensureReactiveDivergenceState(forked.state);
    const orderThread = forkedDiv.threads.find((t) => t.id === 'order_survival');
    assert.equal(orderThread?.forkChoice, 'fracture_open');
    assert.ok(forkedDiv.ripples.length >= 1, 'Resolving Story Turning Point locks ripple');
    assert.equal(forked.state.credits,2400,'Story event pays quoted cost exactly once');

    // Cooldown prevents immediate re-trigger on same year
    const repeatTp = evaluateAutomatedDivergenceTurningPointEvent(tp!.stateWithCooldown, TEST_CATALOG);
    assert.equal(repeatTp, null, 'Turning Point cooldown prevents spamming the same thread');
  });

  it('autonomously resolves threads hitting 100% pressure and applies live world effects without opening any modal', () => {
    const aor=buildCatalogForEra('age_of_rebellion'),post=aor.jobs.find(j=>j.rankTier===14&&j.faction==='rebel_alliance'&&!j.civilianInstitution)!;
    assert.ok(post);
    const citizenBase=makeLeader('age_of_rebellion','rebel_alliance','Cassian Andor',14);
    let citizen:CharacterState=withFixtureCurrentAppointment({...citizenBase,currentJobId:post.id,age:Math.max(citizenBase.age,getJobMinimumAge(post)),currentPlanetId:'mon_cala'},aor);
    citizen = recordGameplayDivergenceSignal(
      citizen,
      {
        kind: 'heist_complete',
        heistTitle: 'Aldhani Imperial Garrison Vault',
        targetSyndicate: 'Imperial Treasury',
        payout: 45000,
      },
      aor
    );
    // Push syndicate_dominance to 100% pressure without ever calling enactReactiveDivergenceFork
    citizen = recordDivergenceInput(
      citizen,
      {
        source: 'heist',
        threadId: 'syndicate_dominance',
        pressureDelta: 80,
        divergenceDelta: 25,
        summary: 'Outer Rim smuggling network eclipsed Imperial customs',
      },
      aor
    );
    citizen = recordDivergenceInput(
      citizen,
      {
        source: 'heist',
        threadId: 'syndicate_dominance',
        pressureDelta: 30,
        divergenceDelta: 10,
        summary: 'Shadow cartels seized hyperspace chokepoints',
      },
      aor
    );

    const beforeCredits = citizen.credits;
    const stepped = advanceReactiveDivergenceOnAgeUp(citizen, aor);
    const div = ensureReactiveDivergenceState(stepped);
    const synThread = div.threads.find((t) => t.id === 'syndicate_dominance');

    assert.ok(synThread?.forkChoice !== null, 'Thread at 100% auto-resolves without manual clicks');
    assert.equal(div.autoResolvedCount, 1);
    assert.equal(
      div.ripples.some((r) => r.threadId === 'syndicate_dominance' && r.automated === true),
      true,
      'Autonomous tipping point records an automated ripple'
    );
    assert.equal(
      (stepped.holoNetNews ?? []).some((n) => n.headline.startsWith('GALACTIC TIPPING POINT:')),
      true,
      'Autonomous tipping point broadcasts breaking HoloNet News'
    );

    const worldFx = computeActiveDivergenceWorldEffects(stepped);
    assert.ok(worldFx.activeModifiers.length >= 1, 'Active ripples produce visible live world modifiers');
    assert.equal(worldFx.annualRippleDividend,0,'A world-driven ripple is not a private household contract');
    assert.equal(stepped.credits,beforeCredits,'Autonomous history must not mint personal money');
  });
});
