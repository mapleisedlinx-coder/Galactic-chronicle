import test from 'node:test';
import assert from 'node:assert/strict';
import storyEngineJson from '../data/story_engine.json';
import {
  autoResolveSpaceRts,
  createSpaceRtsState,
  cycleSpaceRtsSpeed,
  getSpaceRtsLiveObjective,
  issueRtsAttackOrder,
  issueRtsMoveOrder,
  setRtsPowerMode,
  setSpaceRtsAutoPause,
  setSpaceRtsPaused,
  stepSpaceRtsTick,
} from './spaceRtsEngine';
import {
  ACE_PERKS_CATALOG,
  MAX_EQUIPPED_ACE_PERKS,
  SALVAGE_REFITS_CATALOG,
  applySalvageShipRefit,
  awardCombatProgression,
  computeAceRankTitle,
  ensureCombatProgression,
  getActiveAcePerkModifiers,
  toggleEquipAcePerk,
  unlockAcePerk,
} from './acePerksEngine';
import {
  CANTINA_NIGHT_OUT_ENCOUNTERS,
  UNDERWORLD_HUSTLES,
  consumeCantinaHotLead,
  ensureUnderworldCantinaState,
  executeUnderworldHustle,
  getCantinaNightOutEncounter,
  getUnusedHotLeads,
  resolveCantinaNightOutChoice,
} from './underworldRackets';
import { getEraCombatLore } from './eraLoreProfile';
import type { CharacterState } from './types';

function makeTestCharacter(overrides: Partial<CharacterState> = {}): CharacterState {
  return {
    id: 'char_test_overhaul',
    name: 'Kaelen Voss',
    speciesId: 'human',
    eraId: 'galactic_civil_war',
    factionId: 'rebel_alliance',
    currentPlanetId: 'tatooine',
    currentYear: 0,
    age: 24,
    alive: true,
    credits: 12000,
    actionsRemaining: 4,
    maxActionsPerYear: 4,
    forceSensitive: false,
    alignment: 12,
    galactic_heat: 18,
    stats: {
      health: 90,
      morale: 75,
      intellect: 68,
      charisma: 64,
      combat: 66,
      piloting: 72,
      force: 10,
      reputation: 45,
    },
    relationships: [],
    chronicle: [],
    flags: [],
    ...overrides,
  } as CharacterState;
}

test('Space RTS opens paused at 0.5x when configured, supports queued orders while paused, and scales pacing cleanly', () => {
  const lore = getEraCombatLore('galactic_civil_war', 'rebel_alliance');
  const state = createSpaceRtsState(lore, {
    difficulty: 'standard',
    startPaused: true,
    initialSpeed: 0.5,
    autoPauseOnAlerts: true,
  });

  assert.equal(state.paused, true);
  assert.equal(state.speedMultiplier, 0.5);
  assert.equal(state.autoPauseOnAlerts, true);
  assert.ok(state.pauseReason && state.pauseReason.includes('TACTICAL PAUSE'));

  // Stepping while paused does not advance combat clock
  const stillPaused = stepSpaceRtsTick(state, 0.08, lore);
  assert.equal(stillPaused.elapsed, 0);

  // Orders can be queued while paused
  const enemyFlagship = stillPaused.units.find((u) => u.side === 'enemy' && u.unitClass === 'capital');
  assert.ok(enemyFlagship);
  const moved = issueRtsMoveOrder(stillPaused, 320, 210);
  const attacked = issueRtsAttackOrder(moved, enemyFlagship.id, 'shields');
  const powered = setRtsPowerMode(attacked, 'weapons');
  assert.equal(powered.powerMode, 'weapons');
  assert.equal(powered.focusedHardpointId, 'shields');

  // Speed cycling moves 0.5 -> 1 -> 2 -> 0.5
  const s1 = cycleSpaceRtsSpeed(powered.speedMultiplier);
  assert.equal(s1, 1);
  const s2 = cycleSpaceRtsSpeed(s1);
  assert.equal(s2, 2);
  const sHalf = cycleSpaceRtsSpeed(s2);
  assert.equal(sHalf, 0.5);

  // Unpause and confirm 0.5x advances elapsed time half as fast as 1x
  const resumedHalf = setSpaceRtsPaused({ ...powered, speedMultiplier: 0.5 }, false);
  const steppedHalf = stepSpaceRtsTick(resumedHalf, 0.08, lore);
  const resumedFull = setSpaceRtsPaused({ ...powered, speedMultiplier: 1 }, false);
  const steppedFull = stepSpaceRtsTick(resumedFull, 0.08, lore);
  assert.ok(Math.abs(steppedHalf.elapsed - 0.04) < 0.001);
  assert.ok(Math.abs(steppedFull.elapsed - 0.08) < 0.001);

  // Live objective helper returns clear non-empty guidance
  const obj = getSpaceRtsLiveObjective(steppedHalf);
  assert.ok(obj.step.length > 4);
  assert.ok(obj.detail.length > 8);
});

test('Space RTS generates 3-second incoming threat alerts, auto-pauses on key events, and Quick Play resolves cleanly', () => {
  const lore = getEraCombatLore('clone_wars', 'galactic_republic');
  let state = createSpaceRtsState(lore, {
    difficulty: 'standard',
    startPaused: false,
    initialSpeed: 1,
    autoPauseOnAlerts: true,
  });

  // Step through early engagement into 3s telegraph window before broadside or reinforcement
  let sawIncomingAlert = false;
  let sawAutoPause = false;
  for (let i = 0; i < 400 && !state.finished; i += 1) {
    state = stepSpaceRtsTick(state, 0.08, lore);
    if (state.incomingAlerts.length > 0) sawIncomingAlert = true;
    if (state.paused && state.pauseReason) {
      sawAutoPause = true;
      state = setSpaceRtsPaused(state, false);
    }
  }
  assert.equal(sawIncomingAlert, true, 'Expected 3-second incoming threat telegraph alerts');
  assert.equal(sawAutoPause, true, 'Expected auto-pause on reinforcement/hardpoint/low-shield event');

  // Auto-pause toggle works
  const disabledAuto = setSpaceRtsAutoPause(state, false);
  assert.equal(disabledAuto.autoPauseOnAlerts, false);

  // Quick Play autoResolveSpaceRts finishes without stalling on auto-pause
  const fresh = createSpaceRtsState(lore, {
    difficulty: 'standard',
    startPaused: true,
    initialSpeed: 0.5,
    autoPauseOnAlerts: true,
  });
  const resolved = autoResolveSpaceRts(fresh, lore);
  assert.equal(resolved.finished, true);
  assert.equal(typeof resolved.won, 'boolean');
});

test('Ace Perks & Salvage Refits hydrate cleanly, enforce max 3 equipped perks, and apply modifiers to Space RTS', () => {
  const legacyChar = makeTestCharacter();
  assert.equal(legacyChar.combatProgression, undefined);

  const hydrated = ensureCombatProgression(legacyChar);
  assert.equal(hydrated.aceXp, 0);
  assert.equal(hydrated.salvageParts, 0);
  assert.equal(computeAceRankTitle(0).title, 'Flight Cadet');
  assert.ok(ACE_PERKS_CATALOG.length >= 6);
  assert.ok(SALVAGE_REFITS_CATALOG.length >= 3);

  // Award progression across multiple wins so we have XP + Salvage Parts
  let char = legacyChar;
  for (let i = 0; i < 6; i += 1) {
    const res = awardCombatProgression(char, {
      won: true,
      theater: 'space',
      hardpointsDestroyed: 3,
      difficulty: 'elite',
    });
    char = res.state;
    assert.ok(res.xpGained > 0);
    assert.ok(res.salvageGained >= 2);
  }

  const prog = ensureCombatProgression(char);
  assert.equal(prog.battlesWon, 6);
  assert.equal(prog.hardpointsDestroyedTotal, 18);
  assert.ok(prog.aceXp >= 350);
  assert.ok(prog.salvageParts >= 15);

  // Unlock 4 perks: first 3 auto-equip, 4th stays unequipped until a slot is freed
  const perkIds = ACE_PERKS_CATALOG.slice(0, 4).map((p) => p.id);
  for (const id of perkIds) {
    const u = unlockAcePerk(char, id);
    assert.equal(u.success, true, u.message);
    char = u.state;
  }
  assert.equal(ensureCombatProgression(char).equippedPerkIds.length, MAX_EQUIPPED_ACE_PERKS);
  const blockedEquip = toggleEquipAcePerk(char, perkIds[3]);
  assert.equal(blockedEquip.success, false);

  // Unequip one and equip the 4th
  const unequipped = toggleEquipAcePerk(char, perkIds[0]);
  assert.equal(unequipped.success, true);
  const swapped = toggleEquipAcePerk(unequipped.state, perkIds[3]);
  assert.equal(swapped.success, true);
  char = swapped.state;

  // Apply salvage ship refit
  const refitRes = applySalvageShipRefit(char, 'targeting_computer');
  assert.equal(refitRes.success, true, refitRes.message);
  char = refitRes.state;
  assert.equal(ensureCombatProgression(char).salvageRefits.targetingComputerLevel, 1);

  // Feed modifiers into Space RTS and confirm bonuses apply
  const mods = getActiveAcePerkModifiers(char);
  assert.ok(mods.damagePct > 0 || mods.hardpointDamagePct > 0);
  assert.equal(mods.activePerkNames.length, 3);

  const lore = getEraCombatLore('galactic_civil_war', 'rebel_alliance');
  const boosted = createSpaceRtsState(lore, {
    difficulty: 'standard',
    acePerkModifiers: mods,
  });
  assert.equal(boosted.activeAcePerkNames.length, 3);
  assert.ok(boosted.aceDamageMult > 1 || boosted.aceHardpointMult > 1);
});

test('Cantina Night Out grants Hot Leads and Underworld Side-Hustles consume synergies & award Salvage Parts', () => {
  let char = makeTestCharacter({ credits: 3500, galactic_heat: 30 });
  const uc = ensureUnderworldCantinaState(char);
  assert.deepEqual(uc.hotLeads, []);
  assert.ok(CANTINA_NIGHT_OUT_ENCOUNTERS.length >= 5);
  assert.ok(UNDERWORLD_HUSTLES.length >= 4);

  const nightly = getCantinaNightOutEncounter(char);
  assert.ok(nightly !== null);

  // Resolve guaranteed Smuggle Corridor Night Out choice
  const nightRes = resolveCantinaNightOutChoice(
    char,
    'night_smuggler_chart',
    'buy_corridor_chart',
    () => 0.8
  );
  assert.equal(nightRes.success, true, nightRes.message);
  assert.equal(nightRes.grantedLead?.kind, 'smuggle_corridor');
  char = nightRes.state;
  assert.equal(getUnusedHotLeads(char, 'smuggle_corridor').length, 1);

  // Same year repeat is blocked
  const repeatNight = resolveCantinaNightOutChoice(
    char,
    'night_smuggler_chart',
    'trade_flight_stories'
  );
  assert.equal(repeatNight.success, false);

  // Run Flash Contraband Drop hustle — consumes smuggle_corridor Hot Lead for boosted payout
  const creditsBefore = char.credits;
  const hustleRes = executeUnderworldHustle(char, 'hustle_flash_drop', () => 0.5);
  assert.equal(hustleRes.success, true, hustleRes.message);
  assert.ok(hustleRes.message.includes('Moon-Shadow Drift Corridor'));
  assert.ok(hustleRes.state.credits > creditsBefore + 1600);
  assert.equal(getUnusedHotLeads(hustleRes.state, 'smuggle_corridor').length, 0);

  // Next year: run Salvage Flip hustle and confirm +1 Salvage Part lands in combatProgression
  const nextYearChar = { ...hustleRes.state, currentYear: char.currentYear + 1 };
  const salvageRes = executeUnderworldHustle(nextYearChar, 'hustle_salvage_flip', () => 0.5);
  assert.equal(salvageRes.success, true, salvageRes.message);
  assert.equal(ensureCombatProgression(salvageRes.state).salvageParts, 1);

  // Next year: run Shadow Fence hustle -> grants Bounty Intel Hot Lead, then consume it
  const year3Char = { ...salvageRes.state, currentYear: char.currentYear + 2 };
  const fenceRes = executeUnderworldHustle(year3Char, 'hustle_shadow_fence', () => 0.5);
  assert.equal(fenceRes.success, true);
  assert.equal(getUnusedHotLeads(fenceRes.state, 'bounty_intel').length, 1);
  const consumed = consumeCantinaHotLead(fenceRes.state, 'bounty_intel');
  assert.ok(consumed.consumedLead !== null);
  assert.equal(getUnusedHotLeads(consumed.state, 'bounty_intel').length, 0);
});

test('Expanded Star Wars story_engine.json drama storylets and scars are well-formed', () => {
  const catalog = storyEngineJson as {
    scarsAndMarks: Array<{ id: string; name: string }>;
    qbnStorylets: Array<{ id: string; title: string; choices: Array<{ id: string; label: string }> }>;
  };
  const scarIds = new Set(catalog.scarsAndMarks.map((s) => s.id));
  assert.ok(scarIds.has('scar_zero_g_burn'));
  assert.ok(scarIds.has('mark_rim_kingmaker'));

  const newStoryletIds = [
    'qbn_shadow_broker_blackmail',
    'qbn_squadron_mutiny_rim',
    'qbn_rival_heir_sabacc_ultimatum',
    'qbn_forbidden_holocron_vault',
    'qbn_household_secret_debt',
    'qbn_defecting_officer_asylum',
  ];
  for (const id of newStoryletIds) {
    const found = catalog.qbnStorylets.find((s) => s.id === id);
    assert.ok(found, `Missing storylet ${id}`);
    assert.ok(found.choices.length >= 2, `Expected >= 2 choices on ${id}`);
  }
});
