import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { namedWorldVisuals, namedPlanetVisual, eraContinuity, storyIllustration } from './loreVisuals';
import { shipLoreCatalog, shipLoreVisual } from './shipLoreArt';
import { factionLoreVisual } from './factionLoreArt';
test('planetary atlas has 37 distinct named world scenes and no false identification',()=>{
  const worlds=Object.values(namedWorldVisuals);
  assert.equal(worlds.length,37);
  assert.equal(new Set(worlds.map(w=>w.art)).size,37);
  for(const world of worlds) assert.ok(existsSync('public/'+world.art.replace(/^\.\//,'')));
  assert.match(namedPlanetVisual('kamino')!.label,/ocean/);
  assert.match(namedPlanetVisual('crait')!.label,/salt/);
  assert.match(namedPlanetVisual('kijimi')!.label,/Frigid/);
  assert.equal(namedPlanetVisual('unknown_world'),undefined);
});
test('model catalog resolves exact ship identifiers and names, not invented matches',()=>{
  assert.equal(shipLoreCatalog.length,46);
  assert.equal(new Set(shipLoreCatalog.map(a=>a.art)).size,46);
  assert.equal(new Set(shipLoreCatalog.map(a=>a.render)).size,45);
  for(const model of shipLoreCatalog){
    assert.equal(shipLoreVisual(model.name)?.name,model.name);
    assert.equal(shipLoreVisual(model.name)?.model,model.model);
    assert.equal(shipLoreVisual(null,model.id)?.id,model.id);
    assert.ok(existsSync('public/'+model.art.replace(/^\.\//,'')));
    assert.ok(existsSync('public/'+model.render.replace(/^\.\//,'')));
    assert.equal(model.renderStatus,'artistic-interpretation');
  }
  assert.equal(shipLoreVisual('imaginary spacecraft'),undefined);
});
test('continuity, insignia and story scene metadata remain explicit',()=>{
  assert.equal(eraContinuity('dawn_of_jedi'),'Legends');
  assert.equal(eraContinuity('clone_wars'),'Canon');
  assert.equal(factionLoreVisual('galactic_empire')?.status,'reference');
  assert.equal(factionLoreVisual('sith_empire')?.status,'legends');
  const art=['saga-thread-school-1','saga-career-training-1','saga-career-recovery-1','saga-career-retirement-1','saga-heir-1'].map(storyIllustration);
  assert.equal(new Set(art).size,5);
  for(const scene of art) assert.ok(scene&&existsSync('public/'+scene.replace(/^\.\//,'')));
});

import { arcadeArt, activityArtCatalog, activityArtFor } from './experienceArt';
import { gameIds } from './arcade';
test('every arcade mode has distinct art, plus named everyday activities and aliases',()=>{
  const paths=gameIds.map(arcadeArt);
  assert.equal(paths.length,29);
  assert.equal(new Set(paths).size,29);
  assert.equal(activityArtCatalog.length,34);
  for(const activity of activityArtCatalog){
    assert.equal(activityArtFor(activity.id),activity);
    for(const alias of activity.aliases) assert.equal(activityArtFor(alias),activity);
    paths.push(activity.art);
  }
  assert.equal(new Set(paths).size,63);
  for(const scene of paths) assert.ok(scene&&existsSync('public/'+scene.replace(/^\.\//,'')),scene);
  assert.equal(activityArtFor('unmapped_activity'),undefined);
});
