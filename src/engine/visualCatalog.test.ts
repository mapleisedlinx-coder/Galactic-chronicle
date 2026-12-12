import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PLANET_BIOME_META,
  resolveActivitySceneKey,
  resolveCommodityGlyphSpec,
  resolveCompanionPortraitSpec,
  resolveFactionCrestSpec,
  resolveGearIconSpec,
  resolveMedalRibbonSpec,
  resolveOperationSceneKey,
  resolvePetPortraitSpec,
  resolvePlanetBiomeKey,
  resolveRankPlaqueSpec,
  resolveShipBlueprintProfile,
} from './visualCatalog.ts';

function readJson<T>(relativePath: string): T {
  const fullPath = path.resolve(process.cwd(), relativePath);
  return JSON.parse(fs.readFileSync(fullPath, 'utf8')) as T;
}

test('resolves unique faction crests for every faction in factions.json', () => {
  const factions = readJson<Array<{ id: string; name: string }>>('src/data/factions.json');
  assert.ok(factions.length >= 19, 'expected at least 19 canonical factions');

  const seenCrests = new Set<string>();
  for (const faction of factions) {
    const spec = resolveFactionCrestSpec(faction.id, faction.name);
    assert.equal(spec.crestKey, faction.id, `faction ${faction.id} should resolve to its exact crest`);
    assert.match(spec.accentHex, /^#[0-9A-Fa-f]{6}$/);
    seenCrests.add(spec.crestKey);
  }
  assert.equal(seenCrests.size, factions.length, 'all canonical factions should have distinct crests');
});

test('resolves all 20 starship classes in public/data/starships.json to valid blueprint profiles', () => {
  const ships = readJson<Array<{ id: string; name: string; class: string }>>('public/data/starships.json');
  assert.ok(ships.length > 0, 'expected starships catalog');

  const hullKeys = new Set<string>();
  for (const ship of ships) {
    const profile = resolveShipBlueprintProfile(ship.class, ship.name);
    assert.ok(profile.hardpoints.length >= 1, `ship ${ship.name} should have at least 1 weapon hardpoint`);
    assert.ok(profile.engineNodes.length >= 2, `ship ${ship.name} should have engine exhaust nodes`);
    hullKeys.add(profile.hullKey);
  }
  assert.ok(hullKeys.size >= 7, `expected broad hull variety across catalog, got ${hullKeys.size}`);
});

test('resolves planet biomes across core, desert, ice, forest, volcanic, and unknown worlds', () => {
  assert.equal(resolvePlanetBiomeKey('coruscant', 'Core Worlds'), 'core');
  assert.equal(resolvePlanetBiomeKey('tatooine', 'Outer Rim'), 'desert');
  assert.equal(resolvePlanetBiomeKey('hoth', 'Outer Rim'), 'ice');
  assert.equal(resolvePlanetBiomeKey('kamino', 'Wild Space'), 'ice');
  assert.equal(resolvePlanetBiomeKey('kashyyyk', 'Mid Rim'), 'forest');
  assert.equal(resolvePlanetBiomeKey('mustafar', 'Outer Rim'), 'volcanic');
  assert.equal(resolvePlanetBiomeKey('uncharted_station', 'Unknown Regions'), 'unknown');

  for (const biome of ['core', 'desert', 'ice', 'forest', 'volcanic', 'unknown'] as const) {
    assert.ok(PLANET_BIOME_META[biome].label.length > 0);
    assert.ok(PLANET_BIOME_META[biome].fallbackGradient.includes('linear-gradient'));
  }
});

test('resolves all 8 Galactic Exchange commodities to distinct glyph keys', () => {
  const raw = readJson<{ commodities: Array<{ id: string; name: string }> }>(
    'src/data/galactic_commodities.json'
  );
  const commodities = raw.commodities;
  assert.equal(commodities.length, 8);

  const keys = new Set<string>();
  for (const item of commodities) {
    const spec = resolveCommodityGlyphSpec(item.id);
    assert.equal(spec.key, item.id);
    assert.equal(spec.shortCode.length, 3);
    keys.add(spec.key);
  }
  assert.equal(keys.size, 8);
});

test('resolves all 6 living companions and all life.json pets to valid portrait archetypes', () => {
  const rawCompanions = readJson<{
    companions: Array<{ id: string; name: string; archetype?: string; species: string }>;
  }>('src/data/companions_living.json');
  const companions = rawCompanions.companions;
  assert.equal(companions.length, 6);
  const compKeys = new Set(
    companions.map((c) =>
      resolveCompanionPortraitSpec({ id: c.id, name: c.name, role: c.archetype, species: c.species }).key
    )
  );
  assert.equal(compKeys.size, 6, 'all 6 living companions should map to distinct portrait archetypes');

  const life = readJson<{ pets: Array<{ id: string; name: string; species: string }> }>('src/data/life.json');
  assert.ok(life.pets.length >= 12);
  const petKeys = new Set(life.pets.map((p) => resolvePetPortraitSpec(p).key));
  assert.ok(petKeys.size >= 5, `expected rich pet portrait variety, got ${petKeys.size}`);
});

test('resolves rank plaques across tiers 1 through 20 with progressive rows and code cylinders', () => {
  const junior = resolveRankPlaqueSpec({ rankTier: 1, factionId: 'galactic_empire' });
  assert.equal(junior.style, 'imperial');
  assert.equal(junior.rows.length, 1);
  assert.equal(junior.codeCylinders, 0);

  const mid = resolveRankPlaqueSpec({ rankTier: 8, factionId: 'galactic_republic' });
  assert.equal(mid.style, 'republic');
  assert.equal(mid.codeCylinders, 1);

  const grand = resolveRankPlaqueSpec({ rankTier: 20, factionId: 'galactic_empire' });
  assert.equal(grand.rows.length, 2);
  assert.equal(grand.codeCylinders, 2);
  assert.equal(grand.rows[0].length, 6);
});

test('resolves deterministic medal ribbons and gear icon categories', () => {
  const medalA = resolveMedalRibbonSpec('battle_of_coruscant_star', 'military');
  const medalB = resolveMedalRibbonSpec('battle_of_coruscant_star', 'military');
  assert.deepEqual(medalA, medalB);
  assert.equal(medalA.shape, 'star');

  assert.equal(resolveGearIconSpec({ name: 'Dual Turbolaser Battery', slot: 'weapon_bay' }).key, 'weapon_bay');
  assert.equal(resolveGearIconSpec({ name: 'Mon Calamari Deflector', slot: 'shield_bay' }).key, 'shield_bay');
  assert.equal(resolveGearIconSpec({ name: 'Custom Kyber Lightsaber' }).key, 'lightsaber');
  assert.equal(resolveGearIconSpec({ name: 'Beskar Pauldron Armor' }).key, 'armor');
  assert.equal(resolveGearIconSpec({ name: 'Coruscant Penthouse Suite', category: 'housing' }).key, 'estate');
});

test('verifies all 19 canonical factions have locally installed crest files in src/assets/factions', () => {
  const factions = readJson<Array<{ id: string }>>('src/data/factions.json');
  const crestDir = path.resolve(process.cwd(), 'src/assets/factions');
  const files = fs.readdirSync(crestDir);

  for (const faction of factions) {
    const matched = files.find((f) => f.startsWith(`${faction.id}.`));
    assert.ok(matched, `expected local downloaded crest file for faction ${faction.id}`);
    const stat = fs.statSync(path.join(crestDir, matched));
    assert.ok(stat.size > 200, `crest file ${matched} should be a non-empty valid asset`);
  }
});

test('resolves daily activities and career operations to thematic scene keys including Opera and Ops', () => {
  const galacticActs = readJson<Array<{ id: string; name: string; category: string; description: string }>>(
    'public/data/activities.json'
  );
  const life = readJson<{
    activities: Array<{ id: string; name: string; category: string; description: string }>;
  }>('src/data/life.json');

  assert.equal(
    resolveActivitySceneKey({ id: 'act_coruscant_opera', name: 'Attend Coruscant Opera / Gala' }),
    'opera_gala'
  );
  assert.equal(
    resolveActivitySceneKey({ id: 'adult_holodrama_gala', name: 'Attend Coruscant Opera & Gala' }),
    'opera_gala'
  );
  assert.equal(
    resolveActivitySceneKey({ id: 'act_podrace_swoop_bet', name: 'Bet on Podraces / Swoop Races' }),
    'podrace_arena'
  );
  assert.equal(
    resolveActivitySceneKey({ id: 'act_holonet_study', name: 'HoloNet Archives Study' }),
    'holonet_archives'
  );
  assert.equal(
    resolveOperationSceneKey({ title: 'Sector Fleet Blockade Sweep', loreTag: 'Naval Command', riskTier: 'tactical' }),
    'military_ops'
  );
  assert.equal(
    resolveOperationSceneKey({ title: 'Senatorial Opera Diplomatic Lobby', loreTag: 'Core Politics' }),
    'opera_gala'
  );

  const uniqueKeys = new Set([
    ...galacticActs.map((a) => resolveActivitySceneKey(a)),
    ...life.activities.map((a) => resolveActivitySceneKey(a)),
  ]);
  assert.ok(uniqueKeys.size >= 8, `expected rich scene variety across all activities, got ${uniqueKeys.size}`);

  // Verify newly added dark_sanctum, homestead_life, and deep_space_frontier scene keys
  assert.equal(
    resolveActivitySceneKey({ id: 'act_sith_ritual', name: 'Sith Holocron Alchemy Ritual' }),
    'dark_sanctum'
  );
  assert.equal(
    resolveActivitySceneKey({ id: 'act_family_dinner', name: 'Host Family Homestead Dinner' }),
    'homestead_life'
  );
  assert.equal(
    resolveActivitySceneKey({ id: 'act_unknown_scout', name: 'Chart Unknown Regions Hyperspace Anomaly' }),
    'deep_space_frontier'
  );
});

test('verifies all 15 eras in eras.json have unique local bannerImage assets on disk', () => {
  const eras = readJson<Array<{ id: string; name: string; bannerImage: string }>>('src/data/eras.json');
  assert.equal(eras.length, 15, 'expected all 15 galactic eras');

  const seenBanners = new Set<string>();
  for (const era of eras) {
    assert.ok(
      era.bannerImage.startsWith('./src/assets/images/'),
      `era ${era.id} bannerImage must be a relative ./src/assets/images/ path`
    );
    const fullPath = path.resolve(process.cwd(), era.bannerImage.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(fullPath), `era ${era.id} banner file must exist at ${era.bannerImage}`);
    const stat = fs.statSync(fullPath);
    assert.ok(stat.size > 1000, `era ${era.id} banner file must be non-empty`);
    assert.ok(!seenBanners.has(era.bannerImage), `era ${era.id} should not recycle bannerImage ${era.bannerImage}`);
    seenBanners.add(era.bannerImage);
  }
  assert.equal(seenBanners.size, eras.length, 'every era should have its own unique banner image');
});


