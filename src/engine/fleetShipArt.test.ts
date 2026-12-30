import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { shipLoreCatalog, fleetShipLoreCatalog, shipLoreVisual, shipArtCandidates } from './shipLoreArt';
import fleet from '../data/fleet_command.json';

test('each personal and fleet catalog variant resolves its own illustrated model',()=>{
  const personal=JSON.parse(readFileSync('public/data/starships.json','utf8')) as {id:string;name:string}[];
  const all=[...personal,...fleet.hulls];
  assert.equal(all.length,68);
  assert.equal(shipLoreCatalog.length,46);
  assert.equal(fleetShipLoreCatalog.length,22);
  const art=new Set<string>();
  const hashes=new Set<string>();
  for(const ship of all){
    const visual=shipLoreVisual(ship.name,ship.id);
    assert.equal(visual?.id,ship.id);
    assert.equal(visual?.name,ship.name);
    const path=visual!.art.replace(/^\.\//,'');
    assert.ok(existsSync('public/'+path),ship.id);
    const asset=readFileSync('public/'+path,'utf8');
    assert.match(asset,/<svg\b/);
    const hash=createHash('sha256').update(asset).digest('hex');
    assert.ok(!hashes.has(hash),ship.id);
    hashes.add(hash);
    assert.ok(!art.has(path),ship.id);
    art.add(path);
    assert.deepEqual(shipArtCandidates(visual,'technical'),[visual!.art]);
    assert.equal(shipArtCandidates(visual,'cinematic').at(-1),visual!.art);
  }
  assert.equal(art.size,68);
  assert.equal(shipLoreVisual('No imaginary model','unknown'),undefined);
  assert.deepEqual(shipArtCandidates(undefined,'technical'),[]);
});
test('cinematic art falls back to the exact technical plate before class fallback',()=>{
  for(const model of shipLoreCatalog){
    assert.deepEqual(shipArtCandidates(model,'cinematic'),[model.render,model.art]);
  }
  for(const model of fleetShipLoreCatalog){
    assert.deepEqual(shipArtCandidates(model,'cinematic'),[model.art]);
    assert.equal(model.status,'concept');
  }
});
