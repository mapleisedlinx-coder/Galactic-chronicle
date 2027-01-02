import {doCareerOperation,withFixtureTenure} from '../testing/careerProofFixture';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLivingPulsePostChoice,
  evaluateChildhoodPulseEvent,
  evaluateOrganicCareerEvent,
  evaluateRomanticFamilyPulseEvent,
  evaluateWildcardLifeEvent,
  runQuickHustleOrPrank,
  runQuickMedBayCheckup,
  quickMedBayQuote,
  runQuickSocialSpark,
  runQuickWorkOrStudy,
  tickLivingCastYear,
} from './simulation/livingPulse';
import { applyMomentumFromOutcome } from './simulation/addictiveLoops';
import { computeLifeScorecard } from './simulation/legacyScorecard';
import { resolveEventChoice } from './simulation/eventChoices';
import { selectWeightedEvent as selectFromPool } from './simulation/eventSelection';
import { createCharacter } from './engine';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { actualCareerStation,syncCareerNetwork } from './careerNetwork';
import { getRequiredPlanetsForJob } from './jobLocation';
import type { CharacterState, EventData, JobData } from './types';

const ERA = BASE_CATALOG.eras[0];
const CAT = buildCatalogForEra(ERA.id);

function makeChar(overrides: Partial<CharacterState> = {}): CharacterState {
  const base = createCharacter(
    CAT,
    {
      name: 'Kaelen Solis',
      eraId: ERA.id,
      speciesId: ERA.speciesPool[0].id,
      factionId: ERA.defaultFactionId,
      startingAge: 18,
      sandboxRules: { difficulty: 'standard', startingAge: 18 },
    },
    () => 0.35
  );
  return { ...base, ...overrides };
}

/** Controlled lawful adult appointment; only actual subsequent work can earn proof. */
function withLocalAppointment(s:CharacterState,job:JobData):CharacterState {
  const required=getRequiredPlanetsForJob(job,CAT);
  const site=required.length&&!required.some(p=>p.id===s.currentPlanetId)?required[0].id:s.currentPlanetId;
  const next=syncCareerNetwork({...s,currentPlanetId:site,careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:s.currentYear-s.yearsInCurrentJob,endYear:null,yearsServed:s.yearsInCurrentJob}]},CAT);
  assert.equal(actualCareerStation(next,CAT)?.employer.planetId,site);
  return next;
}

describe('v7.6.0 Living Pulse — Surpass-BitLife Simulation Upgrades', () => {
  it('organically grows a Living Cast of Classmates, Boss, Coworkers, and Admirers/Rivals', () => {
    const kid = makeChar({ age: 9, relationships: [] });
    const withClassmate = tickLivingCastYear(kid, CAT, () => 0.1);
    assert.ok(withClassmate.relationships.some((r) => r.role === 'Classmate'));

    const job = CAT.jobs.find(j=>j.id==='doj_civ_sleeper_colonist')!;
    const worker = withLocalAppointment(makeChar({ age: 23, factionId:job.faction,currentJobId: job.id, relationships: [] }),job);
    const withBoss = tickLivingCastYear(worker, CAT, () => 0.1);
    assert.ok(withBoss.relationships.some((r) => r.role === 'Boss'));

    const withCoworker = tickLivingCastYear(withBoss, CAT, () => 0.1);
    assert.ok(withCoworker.relationships.some((r) => r.role === 'Coworker'));
  });

  it('produces zero-repeat childhood pulse events and wildcard adult beats', () => {
    const youth = makeChar({ age: 11, chronicle: [] });
    const ev1 = evaluateChildhoodPulseEvent(youth, CAT, () => 0.01);
    assert.ok(ev1 && ev1.choices.length >= 2);

    const youthSeen = {
      ...youth,
      chronicle: [
        { id: 'c1', year: youth.currentYear, age: 11, type: 'event' as const, title: ev1!.title, body: 'done' },
      ],
    };
    const ev2 = evaluateChildhoodPulseEvent(youthSeen, CAT, () => 0.01);
    assert.ok(ev2 && ev2.title !== ev1!.title);

    const adult = makeChar({ age: 29, credits: 25000, chronicle: [] });
    const wild = evaluateWildcardLifeEvent(adult, CAT, () => 0.05);
    assert.ok(wild && wild.id.startsWith('lp_wild_'));
  });

  it('delivers proactive Boss Promotion reviews that genuinely advance career tier and history', () => {
    // Use a lawful adult civilian posting, not the catalog's first entry (a school-age Youngling).
    const starterJob=CAT.jobs.find(j=>j.id==='doj_civ_sleeper_colonist')!;
    assert.ok(starterJob?.promotionPath?.nextJobId);
    const base=makeChar();
    const passive = withLocalAppointment(withFixtureTenure(makeChar({
      age: 26,
      currentJobId: starterJob.id,
      factionId:starterJob.faction,
      factionRep:{...base.factionRep,[starterJob.faction]:90},
      stats:{health:95,morale:95,intellect:90,combat:90,charisma:90},
      actionsRemaining:4,
      yearsInCurrentJob: 4,
      promotionMerit: 60,
      highestRankTier: starterJob.rankTier,
      careerHistory: [
        {
          jobId: starterJob.id,
          title: starterJob.title,
          factionId: starterJob.faction,
          rankTier: starterJob.rankTier,
          startYear: base.currentYear-4,
          endYear: null,
          yearsServed: 4,
        },
      ],
    })),starterJob);
    assert.ok(!evaluateOrganicCareerEvent(passive,CAT,()=>0.05)?.id.startsWith('living_career_promo__'),'Passive merit alone cannot create a promotion review');
    const worker=doCareerOperation(passive,CAT);
    const promoEv = evaluateOrganicCareerEvent(worker, CAT, () => 0.05);
    assert.ok(promoEv && promoEv.id.startsWith('living_career_promo__'));

    const promoted = applyLivingPulsePostChoice(worker, promoEv!.id, 'lp_promo_accept', true, CAT, () => 0.2);
    assert.notEqual(promoted.currentJobId, starterJob.id);
    assert.ok((promoted.highestRankTier ?? 1) > starterJob.rankTier);
    assert.equal(promoted.yearsInCurrentJob, 0);
    assert.equal(promoted.apexPromotionProof,undefined);
    assert.equal(promoted.careerHistory.at(-1)?.jobId,promoted.currentJobId);
    assert.equal(promoted.careerHistory.at(-1)?.promoted,true);
  });

  it('drives organic romance sparks, marriages, and newborn heirs', () => {
    const single = makeChar({
      age: 25,
      relationships: [
        { id: 'adm_1', name: 'Elara Solis', role: 'Admirer', species: 'Human', age: 25, affinity: 75, alive: true },
      ],
    });
    const sparkEv = evaluateRomanticFamilyPulseEvent(single, CAT, () => 0.05);
    assert.ok(sparkEv && sparkEv.id.startsWith('living_romance_spark__'));
    const partnered = applyLivingPulsePostChoice(single, sparkEv!.id, 'lp_spark_yes', true, CAT, () => 0.2);
    assert.equal(partnered.relationships[0].role, 'Partner');

    const marryEv = evaluateRomanticFamilyPulseEvent(partnered, CAT, () => 0.05);
    assert.ok(marryEv && marryEv.id.startsWith('living_romance_marry__'));
    const married = applyLivingPulsePostChoice(partnered, marryEv!.id, 'lp_marry_yes', true, CAT, () => 0.2);
    assert.equal(married.relationships[0].married, true);

    const childEv = evaluateRomanticFamilyPulseEvent(married, CAT, () => 0.05);
    assert.ok(childEv && childEv.id.startsWith('living_family_child__'));
    const parent = applyLivingPulsePostChoice(married, childEv!.id, 'lp_child_welcome', true, CAT, () => 0.2);
    assert.ok(parent.relationships.some((r) => r.isChild));
  });

  it('guards healthy under-55 citizens from abrupt low-lethality event deaths via Emergency Bacta Med-Evac', () => {
    const lethalEvent: EventData = {
      id: 'test_hazard_medevac',
      title: 'Sudden Hyperlane Leak',
      category: 'personal',
      min_age: 18,
      max_age: 100,
      force_sensitive_only: false,
      weight: 5,
      prompt: 'A volatile leak erupts nearby.',
      choices: [
        {
          id: 'c_risk',
          label: 'Seal Valve',
          success_outcome: {
            text: 'The valve blows back hard.',
            credits_delta: 0,
            stat_changes: { health: -60 },
            reputation_delta: {},
            death_chance: 35,
          },
        },
      ],
    };
    const healthyYoung = makeChar({
      age: 29,
      credits: 3000,
      stats: { health: 80, morale: 70, intellect: 50, combat: 40, charisma: 45 },
      pendingEventId: lethalEvent.id,
      pendingProceduralEvent: lethalEvent,
    });
    const res = resolveEventChoice(healthyYoung, 'c_risk', CAT, () => 0.05);
    assert.equal(res.state.alive, true);
    assert.equal(res.state.stats.health, 22);
    assert.ok(res.state.chronicle.some((c) => c.title.includes('Med-Evac')));

    // Verify full-life event deduplication prefers unseen titles
    const firstPick = selectFromPool(healthyYoung, CAT, () => 0.1);
    assert.ok(firstPick);
    const withSeenTitle = {
      ...healthyYoung,
      chronicle: [
        { id: 'seen1', year: healthyYoung.currentYear, age: 29, type: 'event' as const, title: firstPick!.title, body: 'done' },
      ],
    };
    const secondPick = selectFromPool(withSeenTitle, CAT, () => 0.1);
    assert.ok(secondPick && secondPick.title !== firstPick!.title);
  });

  it('tightens Hot Streak tension on routine zero-risk choices while rewarding checks and calibrates Scorecard grades', () => {
    let s = makeChar({ age: 28, credits: 5000 });
    // Routine zero-risk choices build up to x3 and hold there instead of inflating endlessly
    for (let i = 0; i < 6; i++) {
      const next = { ...s, credits: s.credits + 400 };
      s = applyMomentumFromOutcome(s, next, { passed: true, eventId: `safe_${i}`, hadStatCheck: false });
    }
    assert.equal(s.momentum?.streak, 3);

    // Passing a genuine stat check breaks past x3 into Blazing (x4)
    const checkedNext = { ...s, credits: s.credits + 1000 };
    const blazing = applyMomentumFromOutcome(s, checkedNext, { passed: true, eventId: 'check_1', hadStatCheck: true });
    assert.equal(blazing.momentum?.streak, 4);

    // Strong adult life cleanly achieves A / A+ / S+ range on calibrated Scorecard
    const accomplished = makeChar({
      age: 74,
      credits: 180000,
      peakCredits: 220000,
      highestRankTier: 8,
      relationships: [
        { id: 'sp', name: 'Nadia Solis', role: 'Spouse', species: 'Human', age: 71, affinity: 90, alive: true, married: true },
        { id: 'k1', name: 'Mira Solis', role: 'Child', isChild: true, species: 'Human', age: 42, affinity: 88, alive: true, married: true },
        { id: 'g1', name: 'Lyra Solis', role: 'Grandchild', species: 'Human', age: 15, affinity: 85, alive: true },
        { id: 'f1', name: 'Dax Korr', role: 'Friend', species: 'Human', age: 72, affinity: 80, alive: true },
        { id: 'f2', name: 'Tavin Voss', role: 'Coworker', species: 'Human', age: 68, affinity: 75, alive: true },
      ],
      momentum: { streak: 4, bestStreak: 7, shields: 1, totalJackpots: 1, yearsSinceWindfall: 1, lifetimeGambitNet: 4500 },
    });
    const sc = computeLifeScorecard(accomplished, CAT);
    assert.ok(['A', 'A+', 'S', 'S+'].includes(sc.grade), `Expected A..S+, got ${sc.grade} (${sc.totalScore})`);
  });

  it('executes all four one-tap Quick-Life Strip actions cleanly with disclosed AP spending and Chronicle logs', () => {
    const job = CAT.jobs.find(j=>j.id==='doj_civ_sleeper_colonist')!;
    const start = withLocalAppointment(makeChar({
      age: 24,
      credits: 4000,
      factionId:job.faction,
      currentJobId: job.id,
      actionsRemaining: 4,
      maxActionsPerYear: 4,
      stats: { health: 70, morale: 65, intellect: 40, combat: 40, charisma: 40 },
    }),job);

    const r1 = runQuickWorkOrStudy(start, CAT, () => 0.4);
    assert.equal(r1.success, true);
    assert.equal(r1.state.actionsRemaining, 3);
    assert.ok(r1.state.credits > start.credits);

    const r2 = runQuickSocialSpark(r1.state, CAT, () => 0.2);
    assert.equal(r2.success, true);
    assert.equal(r2.state.actionsRemaining, 2);

    const r3 = runQuickHustleOrPrank(r2.state, () => 0.2);
    assert.equal(r3.success, true);
    assert.equal(r3.state.actionsRemaining, 1);
    assert.ok((r3.state.momentum?.streak ?? 0) >= 1);

    const r4 = runQuickMedBayCheckup(r3.state);
    assert.equal(r4.success, true);
    assert.equal(r4.state.actionsRemaining, 1);
    assert.ok(r4.state.stats.health > r3.state.stats.health);
  });
  it('annual Med-Bay check works at zero AP, charges only the quoted credits, and cannot repeat', () => {
    for(const [age,credits] of [[2,500],[15,500],[24,0],[24,199],[24,1000],[24,20000]]){
      const s=makeChar({age,credits,actionsRemaining:0,stats:{health:50,morale:60,intellect:40,combat:40,charisma:40}});
      const quote=quickMedBayQuote(s);
      assert.equal(quote.ap,0);assert.equal(quote.lock,undefined);
      assert.equal(quote.cost,age<16||credits<200?0:Math.min(450,Math.round(credits*0.06)));
      const r=runQuickMedBayCheckup(s);
      assert.equal(r.success,true);assert.equal(r.state.actionsRemaining,0);
      assert.equal(r.state.credits,credits-quote.cost);assert.equal(r.state.stats.health,66);
      assert.equal(quickMedBayQuote(r.state).used,true);
      assert.equal(runQuickMedBayCheckup(r.state).state,r.state);
      const next={...r.state,currentYear:r.state.currentYear+1,annualApLedger:undefined};
      assert.equal(runQuickMedBayCheckup(next).success,true);
      const pending={...s,pendingEventId:'pending'};
      assert.equal(runQuickMedBayCheckup(pending).state,pending);
    }
  });

});
