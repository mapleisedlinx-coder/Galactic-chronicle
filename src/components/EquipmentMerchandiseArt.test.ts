import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getShipShieldModules, getShipWeaponModules } from '../engine/frontier/shipLoadout';
import { LOADOUT_CATALOG } from '../engine/sandbox/loadouts';
import { EquipmentMerchandiseArt, hasEquipmentArtwork } from './EquipmentMerchandiseArt';

const catalog=[...LOADOUT_CATALOG,...getShipWeaponModules(),...getShipShieldModules()];
test('every actual equipment and module catalog ID has a distinct accessible decorative illustration',()=>{
  assert.equal(catalog.length,30);
  const authored=new Set<string>();
  for(const item of catalog){
    assert.ok(hasEquipmentArtwork(item.id),item.id);
    const html=renderToStaticMarkup(createElement(EquipmentMerchandiseArt,{id:item.id,name:item.name,size:52}));
    assert.ok(html.includes('data-equipment-art-id="'+item.id+'"'),item.id);
    assert.ok(html.includes('role="img"'));
    // Test the visible mark, not merely the catalog label or identifier.
    const visual=html.replace(/aria-label="[^"]*"|data-equipment-art-id="[^"]*"| id="[^"]*"|url\(#[^)]+\)/g,'');
    assert.ok(!authored.has(visual),item.id+' repeats another image');
    authored.add(visual);
  }
  assert.equal(authored.size,30);
});
test('unknown or prototype IDs do not pretend to match a catalog illustration',()=>{
  for(const id of ['missing_catalog_art','toString','__proto__']){
    assert.equal(hasEquipmentArtwork(id),false);
    assert.equal(renderToStaticMarkup(createElement(EquipmentMerchandiseArt,{id,name:id,size:52})), '');
  }
});
test('the equipped slot and market copies use independent gradient definitions',()=>{
  const item=LOADOUT_CATALOG[0];
  const html=renderToStaticMarkup(createElement('div',null,
    createElement(EquipmentMerchandiseArt,{id:item.id,name:item.name,size:52}),
    createElement(EquipmentMerchandiseArt,{id:item.id,name:item.name,size:64})));
  const ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,2);
  assert.equal(new Set(ids).size,2);
  for(const [,target] of html.matchAll(/url\(#([^)]*)\)/g))assert.ok(ids.includes(target));
});
