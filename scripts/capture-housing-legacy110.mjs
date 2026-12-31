// Exact published 10.10 generator; do not regenerate against new housing rules.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createCharacter} from '../src/engine/engine.ts';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {selectHousingTier} from '../src/engine/everydayLife.ts';
import {buyOrLeaseProperty} from '../src/engine/realEstateHousehold.ts';
let clock=1711115000000;Date.now=()=>clock++;Math.random=makeSeededRng(111501);
const c=buildCatalogForEra('clone_wars'),s=createCharacter(c,{name:'Historical housing QA',eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:25},makeSeededRng(111502));
const fixture={...s,credits:100000.25,actionsRemaining:6};
const tier=selectHousingTier(fixture,'sector_apartment',c);assert.ok(tier.success);
const deed=buyOrLeaseProperty(tier.state,'outer_rim_hab_unit','owned');assert.ok(deed.success);
assert.ok(deed.state.realEstate.properties.some(p=>p.id==='prop_migrated_sector_sky_apartment'&&p.ownership==='leased'));
fs.writeFileSync('scripts/fixtures/housing-legacy110.json',JSON.stringify({sourceTree:'f110660462c935a6c08c12796405c49383aeb187',state:deed.state})+'\n');
console.log(JSON.stringify({properties:deed.state.realEstate.properties.map(p=>[p.id,p.ownership,p.annualUpkeep]),credits:deed.state.credits}));
