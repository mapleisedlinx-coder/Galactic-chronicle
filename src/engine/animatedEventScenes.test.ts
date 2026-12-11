import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resolveCareerMilestoneScene,
  resolveEraTransitionScene,
  resolveEventSignalAnimatedScene,
  resolveGalacticOrCareerEventScene,
  resolveMilitaryBattleScene,
  resolvePromotionScene,
} from './animatedEventScenes';

test('resolveEraTransitionScene routes war outbreaks and regime transitions to distinct animated scenes', () => {
  const order66 = resolveEraTransitionScene(
    'Order 66 & Rise of the Galactic Empire',
    'reign_of_empire',
    'The Republic is reorganized into the first Galactic Empire.'
  );
  assert.equal(order66.animated, true);
  assert.equal(order66.sceneKey, 'era_transition_dawn');
  assert.equal(order66.vfxPreset, 'hyperspace');

  const gcw = resolveEraTransitionScene(
    'Outbreak of the Galactic Civil War',
    'galactic_civil_war',
    'Rebel starfighter fleets strike an Imperial orbital blockade.'
  );
  assert.equal(gcw.animated, true);
  assert.equal(gcw.sceneKey, 'war_fleet_clash');
  assert.equal(gcw.vfxPreset, 'warfire');

  const cloneWars = resolveEraTransitionScene(
    'Clone Wars Erupt Across the Rim',
    'clone_wars',
    'Droid and clone legions mobilize on Geonosis.'
  );
  assert.equal(cloneWars.animated, true);
  assert.equal(cloneWars.sceneKey, 'ground_war_assault');
  assert.equal(cloneWars.vfxPreset, 'warfire');
});

test('resolveGalacticOrCareerEventScene animates only Galactic and Career events with smart context matching', () => {
  const fleetEvent = resolveGalacticOrCareerEventScene({
    category: 'galactic',
    title: 'Imperial Dreadnought Blockade',
    prompt: 'Orbital starships seal off the trade lane.',
  });
  assert.ok(fleetEvent);
  assert.equal(fleetEvent.sceneKey, 'war_fleet_clash');
  assert.equal(fleetEvent.vfxPreset, 'warfire');

  const siegeEvent = resolveGalacticOrCareerEventScene({
    category: 'galactic',
    title: 'Planetary Siege of Christophsis',
    prompt: 'Armored troopers push into the trench perimeter.',
  });
  assert.ok(siegeEvent);
  assert.equal(siegeEvent.sceneKey, 'ground_war_assault');

  const careerMilitary = resolveGalacticOrCareerEventScene({
    category: 'career',
    title: 'Fleet Admiral Inspection',
    prompt: 'Senior naval officers review your squadron readiness.',
  });
  assert.ok(careerMilitary);
  assert.equal(careerMilitary.sceneKey, 'career_command_hall');
  assert.equal(careerMilitary.vfxPreset, 'ceremony');

  const careerForce = resolveGalacticOrCareerEventScene({
    category: 'career',
    title: 'Jedi Council Trial',
    prompt: 'Your Padawan discipline is tested inside the temple.',
  });
  assert.ok(careerForce);
  assert.equal(careerForce.sceneKey, 'career_force_sanctum');
  assert.equal(careerForce.vfxPreset, 'kyber');

  const shipyardCareer = resolveGalacticOrCareerEventScene({
    category: 'career',
    title: 'Orbital Shipyard Drydock Trials',
    prompt: 'Test a new prototype flight frame in the orbital hangar bay.',
  });
  assert.ok(shipyardCareer);
  assert.equal(shipyardCareer.sceneKey, 'orbital_shipyards');

  const cantinaEvent = resolveGalacticOrCareerEventScene({
    category: 'personal',
    title: 'Cantina Reunion',
    prompt: 'An old friend buys you a Corellian ale.',
  });
  assert.ok(cantinaEvent);
  assert.equal(cantinaEvent.sceneKey, 'cantina_bazaar');

  const underworldEvent = resolveGalacticOrCareerEventScene({
    category: 'underworld',
    title: 'Spice Smuggler Ambush',
    prompt: 'Hutt enforcers block the docking bay.',
  });
  assert.ok(underworldEvent);
  assert.equal(underworldEvent.sceneKey, 'cantina_bazaar');

  const quietPersonalEvent = resolveGalacticOrCareerEventScene({
    category: 'personal',
    title: 'Quiet Family Dinner',
    prompt: 'You spend an unhurried evening catching up at home.',
  });
  assert.equal(quietPersonalEvent, null);
});

test('resolveMilitaryBattleScene selects space vs ground theater artwork and victory ceremony tone', () => {
  const spaceBrief = resolveMilitaryBattleScene('space', 'briefing');
  assert.equal(spaceBrief.sceneKey, 'war_fleet_clash');
  assert.equal(spaceBrief.vfxPreset, 'warfire');
  assert.equal(spaceBrief.scrimTone, 'crimson');

  const groundVictory = resolveMilitaryBattleScene('ground', 'aar', 'victory');
  assert.equal(groundVictory.sceneKey, 'ground_war_assault');
  assert.equal(groundVictory.vfxPreset, 'ceremony');
  assert.equal(groundVictory.scrimTone, 'gold');
});

test('resolveCareerMilestoneScene and resolvePromotionScene match career paths and rank tiers', () => {
  assert.equal(resolveCareerMilestoneScene('military').sceneKey, 'career_command_hall');
  assert.equal(resolveCareerMilestoneScene('political').sceneKey, 'career_senate_chamber');
  assert.equal(resolveCareerMilestoneScene('civilian').sceneKey, 'career_charter_spire');
  assert.equal(resolveCareerMilestoneScene('force').sceneKey, 'career_force_sanctum');
  assert.equal(resolveCareerMilestoneScene('force').vfxPreset, 'kyber');

  const moffPromo = resolvePromotionScene({ title: 'Grand Moff', rankTier: 16 }, 'galactic_empire');
  assert.equal(moffPromo.sceneKey, 'career_senate_chamber');
  assert.equal(moffPromo.vfxPreset, 'ceremony');

  const admiralPromo = resolvePromotionScene({ title: 'Fleet Admiral', rankTier: 12 }, 'rebel_alliance');
  assert.equal(admiralPromo.sceneKey, 'career_command_hall');

  const jediPromo = resolvePromotionScene({ title: 'Jedi Knight', rankTier: 8, forceRequired: true }, 'jedi_order');
  assert.equal(jediPromo.sceneKey, 'career_force_sanctum');
  assert.equal(jediPromo.vfxPreset, 'kyber');

  const merchantPromo = resolvePromotionScene({ title: 'Guild Factor', rankTier: 5 }, 'independent');
  assert.equal(merchantPromo.sceneKey, 'career_charter_spire');
});

test('resolveEventSignalAnimatedScene activates only for galactic events, era shifts, and career milestones', () => {
  const eraSignal = resolveEventSignalAnimatedScene({
    kind: 'galactic',
    source: 'era_transition',
    title: 'Rise of the Empire',
  });
  assert.ok(eraSignal);
  assert.equal(eraSignal.sceneKey, 'era_transition_dawn');

  const milestoneSignal = resolveEventSignalAnimatedScene({
    kind: 'character',
    source: 'career_milestone',
    category: 'career_milestone',
    title: 'Flagship Commission Awarded',
  });
  assert.ok(milestoneSignal);

  const personalSignal = resolveEventSignalAnimatedScene({
    kind: 'character',
    source: 'random_event',
    category: 'personal',
    title: 'Family Festival',
  });
  assert.equal(personalSignal, null);
});
