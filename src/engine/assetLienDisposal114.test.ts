import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,migrateCharacterState,purchaseAsset,purchaseStarship} from './engine';
import {assetSaleQuote,sellAsset} from './simulation/assets';
import {issueAssetBuybackNotice,redeemAssetBuyback,assetBuybackQuote,expireOverdueBuybacksOnAgeUp} from './recoveryArcs';
const c=buildCatalogForEra('clone_wars');
test('actual purchase and issued title lien prevent sale until lawful redemption; invalid or expired notice does not falsely encumber a title',()=>{
 const fresh={...createCharacter(c,{name:'Lien disposal audit',eraId:'clone_wars',startingAge:34,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant'},()=>.44),credits:1000000};
 const item=c.life.assets.find(a=>a.id==='landspeeder_x34')!,acquired=purchaseAsset(fresh,item.id,c);assert.ok(acquired.success,acquired.message);
 const issued=issueAssetBuybackNotice(acquired.state,c);assert.ok(issued.created);const lien=issued.created!,s=issued.state;
 const saved=migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
 for(const held of [s,saved]){const q=assetSaleQuote(held,item.id,c);assert.equal(q.eligible,false);assert.match(q.reason,/title lien/i);const rejected=sellAsset(held,item.id,c);assert.equal(rejected.state,held);assert.equal(rejected.salePrice,0);assert.equal(rejected.state.credits,held.credits);}
 const q=assetBuybackQuote(saved,lien.id),redeemed=redeemAssetBuyback(saved,lien.id,q.signature);assert.ok(redeemed.success,redeemed.message);assert.equal(redeemed.state.credits,saved.credits-lien.buybackPrice);
 const clear=assetSaleQuote(redeemed.state,item.id,c),result=sellAsset(redeemed.state,item.id,c);assert.ok(clear.eligible&&result.success);assert.equal(result.state.credits,saved.credits-lien.buybackPrice+clear.salePrice);assert.equal(sellAsset(result.state,item.id,c).success,false);
 const expired=expireOverdueBuybacksOnAgeUp(s,lien.deadlineYear+1);assert.equal(sellAsset(expired,item.id,c).success,false);assert.equal(expired.ownedAssetIds.includes(item.id),false);
 for(const invalid of [{...s,id:'foreign-owner'},{...s,pendingAssetBuybacks:[{...lien,assetId:'nonexistent'}]},{...s,currentYear:lien.deadlineYear+1}])assert.ok(assetSaleQuote(invalid,item.id,c).eligible);
 const duplicate={...s,ownedAssetIds:[...s.ownedAssetIds,item.id]};assert.equal(sellAsset(duplicate,item.id,c).success,false);
});

test('actual older starship impound warning proves only its exact existing title, lender and redemption price',()=>{
 const fresh={...createCharacter(c,{name:'Old ship lien',eraId:'clone_wars',startingAge:34,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant'},()=>.44),credits:1000000,ownedAssetIds:[]};
 const ship=c.starships.find(v=>v.eras.includes(fresh.eraId)&&!v.faction_restriction&&v.price<fresh.credits)!;assert.ok(ship);
 const acquired=purchaseStarship(fresh,ship.id,c);assert.ok(acquired.success,acquired.message);
 const issued=issueAssetBuybackNotice(acquired.state,c);assert.equal(issued.created?.assetType,'starship');const lien=issued.created!,s=issued.state;
 const legacy=migrateCharacterState(JSON.parse(JSON.stringify({...s,pendingAssetBuybacks:[{...lien,owner:undefined}]})))!;
 const q=assetBuybackQuote(legacy,lien.id);assert.ok(q.lien&&!q.lock,q.lock);assert.equal(q.cost,lien.buybackPrice);
 for(const bad of [{...legacy,pendingAssetBuybacks:[{...lien,owner:'foreign'}]},{...legacy,currentYear:lien.deadlineYear+1},{...legacy,chronicle:legacy.chronicle.map(e=>e.title.startsWith('Impound Lien')?{...e,title:e.title.replace('Impound Lien','Seizure Notice')}:e)},{...legacy,pendingAssetBuybacks:[{...lien,owner:undefined,buybackPrice:lien.buybackPrice+1}]}])assert.ok(assetBuybackQuote(bad,lien.id).lock);
 const settled=redeemAssetBuyback(legacy,lien.id,q.signature);assert.ok(settled.success,settled.message);assert.equal(settled.state.credits,legacy.credits-q.cost);assert.deepEqual(settled.state.ownedStarshipIds,legacy.ownedStarshipIds);
});
