import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createCharacter } from './engine';
import { buildCatalogForEra } from './testCatalog';
import {
  buildOverviewWorkspaceLenses,
  resolveLifeConsoleTargetForAnchor,
  resolveOverviewLensForAnchor,
  resolveValidOverviewLens,
} from './lifeWorkspace';

const catalog = buildCatalogForEra('clone_wars');

describe('lifeWorkspace consolidation engine', () => {
  it('computes overview lenses cleanly for an adult character', () => {
    const state = createCharacter(catalog, {
      name: 'Kaelen Voss',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      speciesId: 'human',
      startingAge: 20,
      livingGalaxy: true,
    });

    const lenses = buildOverviewWorkspaceLenses(state, catalog);
    assert.deepEqual(
      lenses.map((l) => l.id),
      ['daily', 'world', 'story', 'archives'],
    );
    assert.equal(lenses.every((l) => l.visible), true);
    assert.equal(resolveValidOverviewLens('daily', lenses), 'daily');
    assert.equal(resolveValidOverviewLens('story', lenses), 'story');
  });

  it('hides Story & Path lens for infants under age 6 and hides World & Story in prison', () => {
    const infant = createCharacter(catalog, {
      name: 'Baby Mira',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      speciesId: 'human',
      startingAge: 2,
    });
    const infantLenses = buildOverviewWorkspaceLenses(infant, catalog);
    const storyLens = infantLenses.find((l) => l.id === 'story');
    assert.equal(storyLens?.visible, false);
    assert.equal(resolveValidOverviewLens('story', infantLenses), 'daily');

    const prisoner = {
      ...infant,
      age: 25,
      prison: {
        facilityName: 'Sunspot Prison',
        rulingFactionId: 'galactic_republic',
        crimeReason: 'Contraband',
        yearsRemaining: 3,
        totalSentence: 3,
        securityLevel: 2,
        escapeAttempts: 0,
      },
    };
    const prisonLenses = buildOverviewWorkspaceLenses(prisoner, catalog);
    assert.equal(prisonLenses.find((l) => l.id === 'world')?.visible, false);
    assert.equal(prisonLenses.find((l) => l.id === 'story')?.visible, false);
    assert.equal(prisonLenses.find((l) => l.id === 'archives')?.visible, true);
  });

  it('routes every Overview deep-link anchor to its canonical lens', () => {
    assert.equal(resolveOverviewLensForAnchor('galaxy-alive'), 'world');
    assert.equal(resolveOverviewLensForAnchor('galaxy-alive-people'), 'world');
    assert.equal(resolveOverviewLensForAnchor('circle-person-rel_42'), 'world');
    assert.equal(resolveOverviewLensForAnchor('local-world'), 'world');
    assert.equal(resolveOverviewLensForAnchor('story-saga'), 'story');
    assert.equal(resolveOverviewLensForAnchor('life-path'), 'story');
    assert.equal(resolveOverviewLensForAnchor('horizons'), 'archives');
    assert.equal(resolveOverviewLensForAnchor('butterfly'), 'archives');
    assert.equal(resolveOverviewLensForAnchor('living-galaxy-5-panel'), 'archives');
    assert.equal(resolveOverviewLensForAnchor('life-visits'), 'archives');
    assert.equal(resolveOverviewLensForAnchor('family-archive'), 'archives');
    assert.equal(resolveOverviewLensForAnchor('life-daily-hub'), 'daily');
    assert.equal(resolveOverviewLensForAnchor('unknown-anchor'), null);
  });

  it('routes LifePanel advanced anchors to their unified drawer and console tab', () => {
    assert.deepEqual(resolveLifeConsoleTargetForAnchor('trade-winds'), {
      drawerId: 'life-advanced-finance',
      consolePrefix: 'wealth-finance-consoles',
      tabId: 'trade_winds',
    });
    assert.deepEqual(resolveLifeConsoleTargetForAnchor('life-credit-sinks'), {
      drawerId: 'life-advanced-finance',
      consolePrefix: 'wealth-finance-consoles',
      tabId: 'banking',
    });
    assert.deepEqual(resolveLifeConsoleTargetForAnchor('life-galactic-exchange'), {
      drawerId: 'life-advanced-finance',
      consolePrefix: 'wealth-finance-consoles',
      tabId: 'commodities',
    });
    assert.deepEqual(resolveLifeConsoleTargetForAnchor('recovery-and-alias-panel'), {
      drawerId: 'life-advanced-finance',
      consolePrefix: 'wealth-finance-consoles',
      tabId: 'underworld',
    });
    assert.deepEqual(resolveLifeConsoleTargetForAnchor('everyday-life-hub'), {
      drawerId: 'life-more-living',
      consolePrefix: 'life-living-consoles',
      tabId: 'everyday',
    });
    assert.deepEqual(resolveLifeConsoleTargetForAnchor('life-minigames'), {
      drawerId: 'life-more-living',
      consolePrefix: 'life-living-consoles',
      tabId: 'holocade',
    });
    assert.deepEqual(resolveLifeConsoleTargetForAnchor('life-living-companions'), {
      drawerId: 'life-more-family',
      consolePrefix: 'life-family-consoles',
      tabId: 'companions',
    });
    assert.deepEqual(resolveLifeConsoleTargetForAnchor('life-stronghold-section'), {
      drawerId: 'life-more-gear',
      consolePrefix: 'gear-advanced-consoles',
      tabId: 'stronghold',
    });
    assert.equal(resolveLifeConsoleTargetForAnchor('nonexistent'), null);
  });
});
