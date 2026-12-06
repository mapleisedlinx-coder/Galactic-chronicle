import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import {
  autoResolveBountyHunt,
  autoResolveForceDuel,
  autoResolveMilitaryBattle,
  classifyExpansionDuelSwipe,
  classifyQuickDuelSwipe,
  computeRadialShieldQuadrant,
  createInitialEnemySubsystems,
  getMilitaryCombatPhase,
  mapMilitaryIntentToLane,
  pickOrderForLaneOrSubsystem,
  pointToSectorGrid,
  snapCanvasXToLane,
} from './combatInteractive';
import {
  createCharacter,
  createMilitaryBattleSession,
  getAvailableMilitaryDeployments,
  hydrateCatalogForEra,
} from './engine';
import { createBountyHuntSession, createForceDuelSession } from './galacticExpansion';
import type { CharacterState, GameCatalog, PlanetData, StarshipData } from './types';

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const rel = url.replace(/^(?:\.\/|\/)+/, '');
    const fullPath = path.resolve(process.cwd(), 'public', rel);
    const raw = await fs.readFile(fullPath, 'utf-8');
    return JSON.parse(raw);
  };
}

async function loadCloneWarsCatalog(): Promise<GameCatalog> {
  const fetcher = createLocalFileFetcher();
  const hydrated = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  const planets = (await fetcher('/data/planets.json')) as PlanetData[];
  const starships = (await fetcher('/data/starships.json')) as StarshipData[];
  return { ...hydrated, planets, starships };
}

describe('Interactive Combat Gestures & Quick Play Engine', () => {
  it('classifies quick lightsaber duel swipes across all four tactical axes', () => {
    assert.equal(classifyQuickDuelSwipe(4, -5), null);
    assert.equal(classifyQuickDuelSwipe(2, -48), 'soresu');
    assert.equal(classifyQuickDuelSwipe(56, 4), 'makashi');
    assert.equal(classifyQuickDuelSwipe(36, 44), 'djemso');
    assert.equal(classifyQuickDuelSwipe(-54, 4), 'force_break');
  });

  it('classifies Force Duel swipes and counters enemy stances', () => {
    const tap = classifyExpansionDuelSwipe(3, 4, 'flurry', 40);
    assert.equal(tap.kind, 'form');

    const tutaminis = classifyExpansionDuelSwipe(0, -45, 'force_surge', 30);
    assert.deepEqual(tutaminis, { kind: 'power', id: 'tutaminis' });

    const soresu = classifyExpansionDuelSwipe(0, -45, 'aggressive', 10);
    assert.deepEqual(soresu, { kind: 'form', id: 'soresu' });

    const shien = classifyExpansionDuelSwipe(24, 38, 'flurry', 20);
    assert.deepEqual(shien, { kind: 'form', id: 'shien' });

    const forcePush = classifyExpansionDuelSwipe(-48, 0, 'defensive_wall', 30);
    assert.deepEqual(forcePush, { kind: 'power', id: 'force_push' });
  });

  it('maps radial shield drag vectors, trench lane snaps, and radar grid coordinates accurately', () => {
    assert.equal(computeRadialShieldQuadrant(0, -60), 'FORE');
    assert.equal(computeRadialShieldQuadrant(0, 60), 'AFT');
    assert.equal(computeRadialShieldQuadrant(-70, 10), 'PORT');
    assert.equal(computeRadialShieldQuadrant(70, -10), 'STARBOARD');

    assert.equal(snapCanvasXToLane(60, 52, 420, 3), 0);
    assert.equal(snapCanvasXToLane(210, 52, 420, 3), 1);
    assert.equal(snapCanvasXToLane(355, 52, 420, 3), 2);
    assert.equal(snapCanvasXToLane(10, 52, 420, 3), 0);
    assert.equal(snapCanvasXToLane(415, 52, 420, 3), 2);

    assert.equal(pointToSectorGrid(10, 10, 68, 18, 284, 200, 5, 5), null);
    assert.deepEqual(pointToSectorGrid(75, 25, 68, 18, 284, 200, 5, 5), { gx: 0, gy: 0 });
    assert.deepEqual(pointToSectorGrid(340, 210, 68, 18, 284, 200, 5, 5), { gx: 4, gy: 4 });
  });

  it('tracks military subsystems, phases, and lane-to-order counter mapping', async () => {
    const catalog = await loadCloneWarsCatalog();
    const job =
      catalog.jobs.find((j) => j.faction === 'galactic_republic' && j.id.includes('navy')) ??
      catalog.jobs.find((j) => j.faction === 'galactic_republic');
    assert.ok(job, 'Expected Republic Navy job');

    const base = createCharacter(
      catalog,
      {
        name: 'Admiral Test',
        speciesId: 'human',
        eraId: 'clone_wars',
        factionId: job.faction,
        startingAge: 32,
      },
      () => 0.35
    );
    const commander: CharacterState = {
      ...base,
      currentJobId: job.id,
      highestRankTier: job.rankTier,
      stats: { health: 95, morale: 90, intellect: 84, combat: 86, charisma: 82 },
    };

    const subsystems = createInitialEnemySubsystems('space', 120);
    assert.equal(subsystems.length, 3);
    assert.equal(subsystems[0].id, 'shields');

    assert.equal(getMilitaryCombatPhase(1, 5, 92, 10).phase, 1);
    assert.equal(getMilitaryCombatPhase(2, 5, 68, 20).phase, 2);
    assert.equal(getMilitaryCombatPhase(3, 5, 30, 60).phase, 3);

    const deployments = getAvailableMilitaryDeployments(commander, catalog, 'space');
    assert.ok(deployments.length > 0, 'Expected space deployments');

    const session = createMilitaryBattleSession(commander, deployments[0], catalog, () => 0.5);
    assert.ok(session, 'Expected active military battle session');

    const threatLane = mapMilitaryIntentToLane(session.enemyIntent);
    const counterOrder = pickOrderForLaneOrSubsystem(session, threatLane, false);
    assert.ok(counterOrder.id.length > 0);

    const resolved = autoResolveMilitaryBattle(session, () => 0.45);
    assert.notEqual(resolved.outcome, 'ongoing');
    assert.ok(resolved.log.length >= 1);
  });

  it('auto-resolves Force Duels and Bounty Hunts to valid terminal outcomes', async () => {
    const catalog = await loadCloneWarsCatalog();
    const base = createCharacter(
      catalog,
      {
        name: 'Master Vex',
        speciesId: 'human',
        eraId: 'clone_wars',
        factionId: 'galactic_republic',
        forceSensitive: true,
        startingAge: 29,
      },
      () => 0.4
    );
    const hero: CharacterState = {
      ...base,
      credits: 15000,
      stats: { health: 94, morale: 90, intellect: 80, combat: 88, charisma: 78 },
    };

    const duel = createForceDuelSession(hero, 'sith_marauder');
    const resolvedDuel = autoResolveForceDuel(duel);
    assert.notEqual(resolvedDuel.outcome, 'ongoing');
    assert.ok(resolvedDuel.log.length >= 1);

    const hunt = createBountyHuntSession(hero, catalog, 'mid_tier_rogue');
    const resolvedCarbonite = autoResolveBountyHunt(hunt, hero, true);
    assert.equal(resolvedCarbonite.stage, 'resolved');
    assert.ok(['captured_alive', 'eliminated', 'escaped'].includes(resolvedCarbonite.outcome ?? ''));

    const resolvedLethal = autoResolveBountyHunt(hunt, hero, false);
    assert.equal(resolvedLethal.stage, 'resolved');
    assert.ok(['captured_alive', 'eliminated', 'escaped'].includes(resolvedLethal.outcome ?? ''));
  });
});
