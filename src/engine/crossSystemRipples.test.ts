import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, migrateCharacterState } from './engine';
import { buildCatalogForEra } from './testCatalog';
import {
  deriveCrossSystemRipples,
  readUnifiedHorizon,
  redeemCrossSystemFavor,
} from './crossSystemRipples';

const catalog = buildCatalogForEra('clone_wars');

function makeLife() {
  return createCharacter(
    catalog,
    {
      name: 'Sera Tal',
      speciesId: 'human',
      homeworld: 'Naboo',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      startingAge: 22,
      startingYear: -22,
    },
    () => 0.5
  );
}

test('deriveCrossSystemRipples surfaces unlocked favors and active passive echoes', () => {
  const life = {
    ...makeLife(),
    commission: 'intelligence' as const,
    dock: {
      rescue: { route: 'both' as const, year: 1, ship: 'Corvette Echo' },
    },
    odyssey: [
      { route: 'radio', stop: 0, planet: 'naboo', title: 'First Signal', year: 1, note: 'On air' } as never,
    ],
  };

  const summary = deriveCrossSystemRipples(life);
  assert.ok(summary.availableCount >= 3);
  assert.ok(summary.echoCount >= 1);
  assert.ok(summary.ripples.some((r) => r.id === 'favor_lantern_testimony' && r.status === 'available'));
  assert.ok(summary.ripples.some((r) => r.id === 'favor_service_commendation' && r.status === 'available'));
  assert.ok(summary.ripples.some((r) => r.id === 'favor_horizons_corridor' && r.status === 'available'));
  assert.ok(summary.ripples.some((r) => r.id === 'echo_commission' && r.status === 'active_echo'));
});

test('redeemCrossSystemFavor applies reward once, logs chronicle entry, and persists across reload', () => {
  const life = {
    ...makeLife(),
    credits: 800,
    galactic_heat: 25,
    dock: {
      rescue: { route: 'crew' as const, year: 1 },
    },
  };

  const first = redeemCrossSystemFavor(life, 'favor_lantern_testimony');
  assert.equal(first.success, true);
  assert.equal(first.state.galactic_heat, 10);
  assert.ok(first.state.chronicle[0].title.includes('Survivor Testimony'));

  // Second redemption is blocked everywhere
  const second = redeemCrossSystemFavor(first.state, 'favor_lantern_testimony');
  assert.equal(second.success, false);
  assert.match(second.message, /already been redeemed/i);

  const summaryAfter = deriveCrossSystemRipples(first.state);
  const item = summaryAfter.ripples.find((r) => r.id === 'favor_lantern_testimony');
  assert.equal(item?.status, 'redeemed');

  // Persists across save/load migration and rejects unknown IDs
  const reloaded = migrateCharacterState(JSON.parse(JSON.stringify(first.state)));
  assert.ok(reloaded);
  assert.deepEqual(reloaded.unifiedHorizon?.redeemedFavorIds, ['favor_lantern_testimony']);
  assert.equal(readUnifiedHorizon({ redeemedFavorIds: ['bogus_id'] }), undefined);
});
