import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HOUSING_TIERS } from '../engine/everydayLife';
import { HOME_FURNISHINGS, REAL_ESTATE_LISTINGS } from '../engine/realEstateHousehold';
import { FurnishingIllustration, furnishingArtIds, HousingIllustration, housingArtKey, housingListingArt, housingTierArt } from './HousingIllustration';

test('every real property listing has a distinct authored architectural illustration', () => {
  assert.deepEqual(Object.keys(housingListingArt).sort(), REAL_ESTATE_LISTINGS.map(l => l.id).sort());
  const silhouettes = new Set<string>();
  for (const listing of REAL_ESTATE_LISTINGS) {
    const key = housingArtKey(listing.id);
    assert.notEqual(key, 'unknown');
    const html = renderToStaticMarkup(createElement(HousingIllustration, {listingId:listing.id, label:listing.name}));
    assert.ok(html.includes(`data-housing-art="${key}"`), listing.id);
    assert.ok(html.includes('role="img"'));
    assert.ok(html.includes('aria-label="Architectural illustration of '));
    assert.ok((html.match(/<path/g) ?? []).length >= 8, 'detailed composition');
    // Verify distinct geometry, not merely a different identifier or palette.
    const geometry = [...html.matchAll(/<path d="([^"]+)"/g)].map(m=>m[1]).join('|');
    assert.ok(!silhouettes.has(geometry), listing.id + ' duplicates another silhouette');
    silhouettes.add(geometry);
  }
  assert.equal(silhouettes.size, REAL_ESTATE_LISTINGS.length);
});

test('all four legacy housing options render; current deed wins over its rank tier', () => {
  assert.deepEqual(Object.keys(housingTierArt).sort(), HOUSING_TIERS.map(t => t.id).sort());
  for (const tier of HOUSING_TIERS) {
    const key = housingArtKey(undefined,tier.id);
    const html = renderToStaticMarkup(createElement(HousingIllustration, {tierId:tier.id,label:tier.name}));
    assert.ok(html.includes(`data-housing-art="${key}"`));
    assert.notEqual(key, 'unknown');
  }
  assert.equal(new Set(Object.values(housingTierArt)).size,4);
  assert.equal(housingArtKey('moisture_homestead','spacer_berth'),'homestead');
  assert.equal(housingArtKey('naboo_lake_retreat','planetary_estate'),'villa');
  assert.equal(housingArtKey(undefined,undefined),'berth');
  assert.equal(housingArtKey('__proto__','planetary_estate'),'unknown');
  const fallback = renderToStaticMarkup(createElement(HousingIllustration,{listingId:'historic_unknown',label:'Historic home'}));
  assert.ok(fallback.includes('Illustrative residence silhouette for Historic home'));
});

test('multiple housing cards share no colliding gradient definitions', () => {
  const html = renderToStaticMarkup(createElement('div', null,
    ...REAL_ESTATE_LISTINGS.flatMap(l => [0,1].map(i => createElement(HousingIllustration,{key:l.id+i,listingId:l.id,label:l.name})))));
  const ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,REAL_ESTATE_LISTINGS.length*2*4);
  assert.equal(new Set(ids).size,ids.length);
  for (const [,target] of html.matchAll(/url\(#([^)]*)\)/g)) assert.ok(ids.includes(target), target);
});

test('all household furnishings have a dedicated accessible interior plate', () => {
  assert.deepEqual([...furnishingArtIds].sort(), HOME_FURNISHINGS.map(f=>f.id).sort());
  const seen = new Set<string>();
  for(const f of HOME_FURNISHINGS) {
    const html=renderToStaticMarkup(createElement(FurnishingIllustration,{furnishingId:f.id,label:f.name}));
    assert.ok(html.includes(`data-furnishing-art="${f.id}"`));
    assert.ok(html.includes('role="img"'));
    assert.ok(html.includes('aria-label="Interior illustration of '));
    const geometry = [...html.matchAll(/<path d="([^"]+)"/g)].map(m=>m[1]).join('|');
    assert.ok(!seen.has(geometry));
    seen.add(geometry);
  }
  assert.equal(seen.size,HOME_FURNISHINGS.length);
});
