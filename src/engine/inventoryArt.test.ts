import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BASE_CATALOG } from './catalog';
import { VENUE_EMPIRE_CATALOG } from './venuePortfolio';
import { inventoryIllustration, inventoryVisualCatalog } from './inventoryArt';
import { InventoryItemArt, VenueArt } from '../components/InventoryItemArt';

const location=(art:string)=>'public/'+art.replace(/^\.\//,'');

test('every actual inventory item and deed type resolves its own local illustration and an exact SVG fallback',()=>{
  const items=BASE_CATALOG.life.assets.map(a=>({id:a.id,name:a.name,category:a.type}));
  const venues=VENUE_EMPIRE_CATALOG.map(v=>({id:v.id,name:v.name,category:'venue'}));
  assert.equal(items.length,130);
  assert.equal(venues.length,4);
  const expected=[...items,...venues];
  assert.equal(Object.keys(inventoryVisualCatalog).length,expected.length);
  const primary=new Set<string>(), fallback=new Set<string>(), contents=new Set<string>();
  for(const item of expected){
    const record=inventoryIllustration(item.id);
    assert.ok(record,item.id+' must have exact art');
    assert.equal(record.category,item.category,item.id+' must match item type');
    assert.ok(['existing-art','original-vector'].includes(record.source));
    assert.ok(record.family,item.id+' needs a specific visual family');
    assert.match(record.art,/^\.\/art\/[\w/.-]+\.(?:webp|svg)$/);
    assert.equal(record.fallback,'./art/inventory/'+item.id+'.svg');
    assert.ok(existsSync(location(record.art)),item.id+' primary art missing');
    const xml=readFileSync(location(record.fallback),'utf8');
    assert.match(xml,/<svg[^>]+viewBox="0 0 256 180"/);
    assert.match(xml,/<title>[^<]+— original game illustration<\/title>/);
    assert.ok((xml.match(/<(?:path|rect|ellipse|circle|line)\b/g)??[]).length>=15,item.id+' is not a rendered item plate');
    assert.doesNotMatch(xml,/<(?:script|foreignObject)|(?:href|src)="https?:/i);
    primary.add(record.art);fallback.add(record.fallback);
    contents.add(createHash('sha256').update(xml.replace(/<title>.*?<\/title>/,'').replace(/aria-label="[^"]*"/,'')).digest('hex'));
  }
  assert.equal(primary.size,expected.length,'No two distinct catalog items share a primary image');
  assert.equal(fallback.size,expected.length,'No two distinct catalog items share a fallback file');
  assert.equal(contents.size,expected.length,'Illustrations are not identical apart from their label');
  assert.equal(inventoryIllustration('unregistered-id'),undefined);
});

test('image elements actually render with item IDs and readable names on every catalog entry',()=>{
  for(const asset of BASE_CATALOG.life.assets){
    const markup=renderToStaticMarkup(createElement(InventoryItemArt,{item:asset}));
    const record=inventoryIllustration(asset.id)!;
    assert.ok(markup.includes('<img '),asset.id);
    assert.ok(markup.includes('data-testid="inventory-art-'+asset.id+'"'),asset.id);
    assert.ok(markup.includes('src="'+record.art+'"'),asset.id);
    assert.match(markup,/alt="[^"]+"/,asset.id);
    assert.doesNotMatch(markup,/data-art-source="category-concept"/,asset.id);
  }
  for(const venue of VENUE_EMPIRE_CATALOG){
    const markup=renderToStaticMarkup(createElement(VenueArt,{typeId:venue.id,name:venue.name}));
    assert.ok(markup.includes('data-testid="venue-art-'+venue.id+'"'),venue.id);
    assert.ok(markup.includes('src="'+inventoryIllustration(venue.id)!.art+'"'),venue.id);
    assert.match(markup,/alt="[^"]+"/,venue.id);
  }
});
