import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { companionShopArt } from './companionShopArt';
import { DROID_WORKSHOP_CATALOG } from './companions/droids';
import { EXOTIC_CREATURES_CATALOG } from './companions/creatures';

test('all five droid models and six exotic species resolve original distinct named portraits',()=>{
  assert.equal(DROID_WORKSHOP_CATALOG.length,5);
  assert.equal(EXOTIC_CREATURES_CATALOG.length,6);
  const hashes=new Set<string>();
  for(const entry of [...DROID_WORKSHOP_CATALOG,...EXOTIC_CREATURES_CATALOG]){
    const src=companionShopArt(entry.id);
    assert.equal(src,'./art/companions/'+entry.id+'.svg');
    const svg=readFileSync('public/'+src!.slice(2),'utf8');
    assert.match(svg,/<svg\b/);
    assert.match(svg,/<title>[^<]+ artistic portrait<\/title>/);
    const hash=createHash('sha256').update(svg).digest('hex');
    assert.ok(!hashes.has(hash),entry.id);
    hashes.add(hash);

  }
  assert.equal(hashes.size,11);
  assert.equal(companionShopArt('unknown'),undefined);
  assert.equal(companionShopArt('__proto__'),undefined);
});
