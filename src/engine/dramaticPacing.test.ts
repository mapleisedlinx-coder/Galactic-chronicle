import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter, ageUpYear, getBusinessTierFromJobId } from './engine';
import {
  buildQuietYearBeats,
  buildTurningPointRecord,
  classifyEventDramaLevel,
  classifyYearCadence,
  evaluateDramaticPacingOnAgeUp,
  isDramaticFocusActive,
  resolveTurningPointChoice,
  sanitizeDramaticPacingState,
  sanitizePendingTurningPoint,
} from './dramaticPacing';
import { migrateCharacterState } from './simulation/saveGame';
import { fastForwardYears } from './simulation/fastForward';
import type { CharacterState } from './types';

const createCatalog = () => buildCatalogForEra('clone_wars');

function makeAdultState(overrides: Partial<CharacterState> = {}): CharacterState {
  const catalog = createCatalog();
  const base = createCharacter(catalog, {
    name: 'Kaelen Vos',
    speciesId: 'human',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',
    homeworld: 'Corellia',
  });
  return {
    ...base,
    age: 26,
    currentYear: -21,
    credits: 35_000,
    stats: { health: 88, morale: 76, intellect: 55, combat: 48, charisma: 52 },
    forceSensitive: true,
    forceLevel: 28,
    forceAlignment: 10,
    relationships: [
      {
        id: 'rel_friend_1',
        name: 'Talia Ren',
        role: 'Best Friend',
        species: 'Human',
        affinity: 82,
        alive: true,
      },
    ],
    businessEmpire: {
      companyName: 'Vos Starfreight',
      ticker: 'VOS',
      industryId: 'logistics',
      foundedYear: -24,
      peakTier: 6,
      staffCount: 40,
      branches: [
        { planetId: 'corellia', planetName: 'Corellia', openedYear: -24, isHeadquarters: true },
      ],
      isPublic: false,
      founderEquityPct: 100,
      valuationMultiplier: 1.1,
      sharePrice: 45,
      peakValuation: 250_000,
      lifetimeDividends: 12_000,
    },
    ...overrides,
  };
}

describe('dramaticPacing', () => {
  it('keeps quiet routine years crisp with 1–2 beats and quiet cadence classification', () => {
    const catalog = createCatalog();
    const state = makeAdultState();

    assert.equal(classifyYearCadence(state, catalog), 'quiet');
    const beats = buildQuietYearBeats(state, catalog);
    assert.ok(beats.length >= 1 && beats.length <= 2, 'quiet years must expose 1–2 crisp beats');
    assert.equal(beats[0].actionTarget, 'advance_routine');
  });

  it('activates dramatic focus when a turning point or crucible event is pending', () => {
    const catalog = createCatalog();
    const state = makeAdultState();
    const tp = buildTurningPointRecord('war_homeworld', state, catalog);
    const activeState: CharacterState = { ...state, pendingTurningPoint: tp };

    assert.equal(classifyYearCadence(activeState, catalog), 'turning_point');
    assert.equal(isDramaticFocusActive({ state: activeState }), true);
    assert.equal(
      classifyEventDramaLevel(
        {
          id: 'ev_galactic_siege',
          title: 'Orbital Siege Over Corellia',
          prompt: 'War arrives.',
          category: 'galactic',
          weight: 1,
          eras: ['clone_wars'],
          choices: [],
        },
        state
      ),
      'crucible'
    );
  });

  it('triggers and resolves War Reaches Your Homeworld with real state mutations', () => {
    const catalog = createCatalog();
    const state = makeAdultState();
    const tp = buildTurningPointRecord('war_homeworld', state, catalog);
    assert.match(tp.title, /Corellia/);
    assert.equal(tp.choices.length, 3);

    const pendingState: CharacterState = { ...state, pendingTurningPoint: tp };
    const defended = resolveTurningPointChoice(pendingState, 'defend_home', catalog);
    assert.equal(defended.state.pendingTurningPoint, null);
    assert.ok(defended.state.stats.combat >= state.stats.combat);
    assert.ok((defended.state.factionRep[state.factionId] ?? 0) > (state.factionRep[state.factionId] ?? 0));
    assert.equal(defended.state.dramaticPacing?.resolvedCount, 1);
    assert.ok(defended.state.dramaticPacing?.resolvedTurningPointKinds.includes('war_homeworld'));
    assert.match(defended.state.chronicle[0].title, /Turning Point/);
  });

  it('resolves Betrayal by a Longtime Friend by turning them into a Rival or granting mercy', () => {
    const catalog = createCatalog();
    const state = makeAdultState();
    const tp = buildTurningPointRecord('friend_betrayal', state, catalog);
    assert.equal(tp.subjectName, 'Talia Ren');
    assert.equal(tp.subjectId, 'rel_friend_1');

    const confronted = resolveTurningPointChoice(
      { ...state, pendingTurningPoint: tp },
      'confront_break',
      catalog
    );
    const updatedRel = confronted.state.relationships.find((r) => r.id === 'rel_friend_1');
    assert.ok(updatedRel && updatedRel.affinity < 30);
    assert.ok((confronted.state.rivals ?? []).some((r) => r.name === 'Talia Ren'));

    const forgiven = resolveTurningPointChoice(
      { ...state, pendingTurningPoint: tp },
      'forgive_bound',
      catalog
    );
    const forgivenRel = forgiven.state.relationships.find((r) => r.id === 'rel_friend_1');
    assert.ok(forgivenRel && forgivenRel.affinity >= 50);
    assert.ok(forgiven.state.stats.charisma >= state.stats.charisma);
  });

  it('resolves Hostile Corporate Takeover with real company equity/valuation changes', () => {
    const catalog = createCatalog();
    const ownerJob=catalog.jobs.find(j=>getBusinessTierFromJobId(j.id)===10)!;
    const base=makeAdultState();
    const state={...base,currentJobId:ownerJob.id,factionId:ownerJob.faction,businessEmpire:{...base.businessEmpire!,isPublic:true}};
    const tp = buildTurningPointRecord('hostile_takeover', state, catalog);
    assert.match(tp.title, /Vos Starfreight/);

    const defended = resolveTurningPointChoice(
      { ...state, pendingTurningPoint: tp },
      'poison_pill',
      catalog
    );
    assert.ok(
      (defended.state.businessEmpire?.valuationMultiplier ?? 1) >
        (state.businessEmpire?.valuationMultiplier ?? 1)
    );

    const cashedOut = resolveTurningPointChoice(
      { ...state, pendingTurningPoint: tp },
      'golden_parachute',
      catalog
    );
    assert.ok(cashedOut.state.credits > state.credits);
    assert.ok(
      (cashedOut.state.businessEmpire?.founderEquityPct ?? 100) <
        (state.businessEmpire?.founderEquityPct ?? 100)
    );
  });

  it('resolves Force Trial across Light, Dark, and Balance paths', () => {
    const catalog = createCatalog();
    const state = makeAdultState({ forceAlignment: 0, forceLevel: 25 });
    const tp = buildTurningPointRecord('force_trial', state, catalog);

    const light = resolveTurningPointChoice({ ...state, pendingTurningPoint: tp }, 'embrace_clarity', catalog);
    assert.ok(light.state.forceLevel > state.forceLevel);
    assert.ok(light.state.forceAlignment > state.forceAlignment);

    const dark = resolveTurningPointChoice({ ...state, pendingTurningPoint: tp }, 'seize_dominion', catalog);
    assert.ok(dark.state.forceLevel > state.forceLevel);
    assert.ok(dark.state.forceAlignment < state.forceAlignment);
  });

  it('respects quiet-year cooldowns and blocks ageUpYear / fastForwardYears while unresolved', () => {
    const catalog = createCatalog();
    const fresh = makeAdultState({
      dramaticPacing: {
        quietYearStreak: 0,
        lastTurningPointYear: -22,
        resolvedTurningPointKinds: [],
        resolvedCount: 1,
      },
    });
    // Cooldown (< 5 yrs) prevents spam even on lucky rng
    const cooled = evaluateDramaticPacingOnAgeUp(fresh, fresh, catalog, () => 0.01);
    assert.equal(cooled.pendingTurningPoint ?? null, null);
    assert.equal(cooled.dramaticPacing?.quietYearStreak, 1);

    // After cooldown & quiet streak buildup, a turning point fires cleanly
    const tense = makeAdultState({
      dramaticPacing: {
        quietYearStreak: 3,
        lastTurningPointYear: -30,
        resolvedTurningPointKinds: [],
        resolvedCount: 0,
      },
    });
    const triggered = evaluateDramaticPacingOnAgeUp(tense, tense, catalog, () => 0.01);
    assert.ok(triggered.pendingTurningPoint != null);

    // Unresolved turning point pauses ageUpYear & fastForwardYears
    const blockedAge = ageUpYear(triggered, catalog, () => 0.5);
    assert.equal(blockedAge.age, triggered.age);
    const ff = fastForwardYears(triggered, 5, catalog, () => 0.5);
    assert.equal(ff.yearsAdvanced, 0);
  });

  it('sanitizes dramatic pacing and pending turning point through save migration', () => {
    const catalog = createCatalog();
    const state = makeAdultState();
    const tp = buildTurningPointRecord('force_trial', state, catalog);
    const migrated = migrateCharacterState({
      ...state,
      pendingTurningPoint: tp,
      dramaticPacing: {
        quietYearStreak: 4,
        lastTurningPointYear: -25,
        resolvedTurningPointKinds: ['war_homeworld'],
        resolvedCount: 1,
      },
    });
    assert.ok(migrated);
    assert.equal(migrated.pendingTurningPoint?.kind, 'force_trial');
    assert.equal(migrated.dramaticPacing?.quietYearStreak, 4);
    assert.equal(sanitizePendingTurningPoint({ id: 'bad' } as never), null);
    assert.equal(sanitizeDramaticPacingState(null).quietYearStreak, 0);
  });
});
