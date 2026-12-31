// Independent exact housing delta, actual paid prior tier + deed/lease actions.
// Genuine raw 10.10 fixture captured before new rules; no user data.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createCharacter,ageUpYear,getAnnualEconomyBreakdown,migrateCharacterState} from '../src/engine/engine.ts';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {selectHousingTier,getHousingTierById} from '../src/engine/everydayLife.ts';
import {quotePropertyAction,executePropertyAction} from '../src/engine/realEstateHousehold.ts';
const c=buildCatalogForEra('clone_wars');let clock=1711116000000;Date.now=()=>clock++;Math.random=makeSeededRng(111601);
const initial=createCharacter(c,{name:'Housing delta QA',eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:25},makeSeededRng(111602));
const s={...initial,credits:100000.25,actionsRemaining:6};
const cents=x=>Math.round(x*100),line=(r,id)=>r.lines.filter(x=>x.sourceId===id).reduce((n,x)=>n+x.amount,0),forecast=v=>getAnnualEconomyBreakdown(v,c,true).receipt;
function transact(v,action,id){const q=quotePropertyAction(v,action,id);assert.ok(q.eligible,q.reason);const r=executePropertyAction(v,q);assert.ok(r.success,r.message);assert.equal(cents(r.state.credits-v.credits),cents(q.proceeds-q.cost));return r.state;}
const paid=selectHousingTier(s,'sector_apartment',c);assert.ok(paid.success,paid.message);const rental=paid.state, annual=line(forecast(rental),'housing-rent');assert.ok(annual<0);
const deed=transact(rental,'buy','outer_rim_hab_unit');assert.equal(deed.realEstate.properties.length,1,'one actual owned deed, no fabricated lease');
assert.equal(deed.realEstate.properties[0].ownership,'owned');assert.equal(deed.realEstate.properties[0].mode,'rental');assert.equal(deed.realEstate.primaryPropertyId,null);
assert.equal(line(forecast(deed),'housing-rent'),annual,'unchanged previously chosen explicit accommodation');
const signed={...deed,credits:-741.25};const actual=ageUpYear(signed,c,makeSeededRng(111603));const r=actual.lastBudget.receipt;
assert.equal(cents(r.openingCredits),cents(signed.credits));assert.equal(cents(r.closingCredits),cents(actual.credits));assert.equal(r.lines.reduce((n,l)=>n+cents(l.amount),0),cents(r.closingCredits)-cents(r.openingCredits));
assert.equal(line(r,'housing-rent'),annual,'actual annual rental paid exactly once');assert.equal(line(r,'property-net'),line(forecast(signed),'property-net'),'actual separate property net matches forecast');
const sold=transact(deed,'sell',deed.realEstate.properties[0].id);assert.equal(sold.realEstate.properties.length,0);assert.equal(line(forecast(sold),'housing-rent'),annual,'unrelated deed disposal preserves chosen accommodation');
const leased=transact(deed,'lease','sector_sky_apartment');const lp=leased.realEstate.properties.find(x=>x.ownership==='leased');assert.ok(lp);
assert.equal(leased.realEstate.properties.length,2);assert.equal(leased.realEstate.primaryPropertyId,lp.id);assert.equal(line(forecast(leased),'housing-rent'),0,'actual lease annual obligation not double charged');
assert.ok(line(forecast(leased),'property-net')!==0,'actual separate deed and lease books persist');
const ended=transact(leased,'sell',lp.id);assert.equal(ended.realEstate.properties.length,1);assert.equal(line(forecast(ended),'housing-rent'),0,'terminated lease cannot reactivate unchosen old rental tier');
assert.equal(ended.realEstate.properties[0].id,deed.realEstate.properties[0].id,'unrelated actual owned deed remains');
const raw=JSON.parse(fs.readFileSync('scripts/fixtures/housing-legacy110.json','utf8')),legacy=migrateCharacterState(structuredClone(raw.state),false);assert.ok(legacy);assert.equal(legacy.credits,raw.state.credits);
const valid=legacy.realEstate.properties.find(x=>x.id==='prop_migrated_sector_sky_apartment'),other=legacy.realEstate.properties.find(x=>x.ownership==='owned');assert.ok(valid&&other,'documented prior actual canonical terms retained');
assert.equal(valid.annualUpkeep,2100);assert.equal(legacy.realEstate.properties.length,2);
const legacyEnded=transact(legacy,'sell',valid.id);assert.equal(legacyEnded.realEstate.properties.length,1);assert.equal(legacyEnded.realEstate.properties[0].id,other.id);assert.equal(line(forecast(legacyEnded),'housing-rent'),0,'old linked accommodation does not revive after actual termination');
console.log(JSON.stringify({status:'PASS',priorHousing:annual,unrelatedDeedCount:deed.realEstate.properties.length,signedOpening:r.openingCredits,signedClosing:r.closingCredits,actualHousing:line(r,'housing-rent'),actualProperty:line(r,'property-net'),soldHousing:line(forecast(sold),'housing-rent'),leaseSeparateHousing:line(forecast(leased),'housing-rent'),terminatedHousing:line(forecast(ended),'housing-rent'),legacyProperties:legacy.realEstate.properties.map(x=>x.id),legacyTerminatedHousing:line(forecast(legacyEnded),'housing-rent')}));
