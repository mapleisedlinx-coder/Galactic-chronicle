import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter,applyForJob,getAnnualEconomyBreakdown,ageUpYear } from './engine';
import { acquireVenueBusiness,manageVenueBusiness,getVenuePurchaseOffer,getVenueTransferOffer,getAnnualVenueAndDroidEconomy,getBusinessOwnerPortfolioSummary } from './companions/venues';
import { computeBusinessEmpireSnapshot,openBusinessBranch,syncBusinessEmpireOnJobChange,getBusinessEmpireAnnualDividend,getBusinessTierFromJobId,transferBusinessCapital } from './businessEmpire';
import { computeVenueAnnualNetProfit,venueDeedKey,VENUE_EMPIRE_CATALOG } from './venuePortfolio';
import { getJobMinimumAge } from './ageAndRoleGates';
import type { CharacterState,OwnedVenueRecord } from './types';
const catalog=buildCatalogForEra('clone_wars');
const jobFor=(tier:number)=>catalog.jobs.find(j=>getBusinessTierFromJobId(j.id)===tier)!;
function base(age=30):CharacterState{
 const s=createCharacter(catalog,{name:'Venue Auditor',eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',startingAge:Math.min(age,30),homeworld:'Coruscant'},()=>.5);
 return {...s,age,credits:500000,actionsRemaining:5,currentPlanetId:'coruscant',pendingEventId:null,pendingTransitionId:null};
}
function founder(tier=1,capital=200000):CharacterState{
 const s=base(50),hired=applyForJob(s,jobFor(1).id,catalog);assert.ok(hired.success,hired.message);
 const funded=capital?transferBusinessCapital(hired.state,catalog,'contribute',capital):hired;assert.ok(funded.success,funded.message);
 if(tier===1)return funded.state;
 const target=jobFor(tier);assert.ok(target);
 // Synthetic mature-career progression fixture; venue purchases never alter tier.
 return syncBusinessEmpireOnJobChange({...funded.state,currentJobId:target.id,age:Math.max(s.age,getJobMinimumAge(target))},catalog);
}
test('Company and age gates reject acquisition without changing resources; Tier 1 founder can register one cantina',()=>{
 for(const s of [base(2),base(17),base(30),{...founder(),age:17},founder(1,0),{...founder(),alive:false}]){
   const res=acquireVenueBusiness(s,'spaceport_cantina',catalog);assert.equal(res.state,s,res.summary);
   assert.equal(getVenuePurchaseOffer(s,'spaceport_cantina',catalog).allowed,false);
 }
 const s=founder(),offer=getVenuePurchaseOffer(s,'spaceport_cantina',catalog);
 assert.ok(offer.allowed,offer.reason??'');assert.equal(offer.cost,Math.round(3500*.85));assert.equal(offer.capacity,1);
 const r=acquireVenueBusiness(s,'spaceport_cantina',catalog),n=r.state;
 assert.notEqual(n,s);assert.equal(n.credits,s.credits);assert.equal(computeBusinessEmpireSnapshot(n,catalog).treasury.cash,computeBusinessEmpireSnapshot(s,catalog).treasury.cash-offer.cost);assert.equal(n.actionsRemaining,s.actionsRemaining);
 assert.equal(n.currentJobId,s.currentJobId);assert.equal(n.businessEmpire?.peakTier,s.businessEmpire?.peakTier);
 assert.equal(n.ownedVenues?.[0].companyOwned,true);assert.equal(n.ownedVenues?.[0].planetId,'coruscant');
 assert.equal(getVenuePurchaseOffer(n,'spaceport_cantina',catalog).allowed,false);
 assert.equal(acquireVenueBusiness(n,'spaceport_cantina',catalog).state,n);
 assert.equal(acquireVenueBusiness(n,'nar_shaddaa_casino',catalog).state,n);
});
test('Canonical ID blocks alias, case and old display-name duplicates; distinct planetary branch allows its own deed',()=>{
 const s=founder(4),r=acquireVenueBusiness(s,'spaceport_cantina',catalog).state;
 for(const currentPlanetId of ['coruscant','Coruscant','Imperial Center']){
  const renamed={...r,currentPlanetId};
  assert.equal(getVenuePurchaseOffer(renamed,'spaceport_cantina',catalog).allowed,false);
  assert.equal(acquireVenueBusiness(renamed,'spaceport_cantina',catalog).state,renamed);
 }
 const oldRecord={...r.ownedVenues![0],planetId:undefined,planet:'Imperial Center'};
 const aliasExisting={...r,ownedVenues:[oldRecord]};
 assert.equal(venueDeedKey(oldRecord,catalog),venueDeedKey(r.ownedVenues![0],catalog));
 assert.equal(acquireVenueBusiness(aliasExisting,'spaceport_cantina',catalog).state,aliasExisting);
 const remote={...r,currentPlanetId:'naboo'};
 assert.equal(getVenuePurchaseOffer(remote,'spaceport_cantina',catalog).branchRequired,true);
 assert.equal(acquireVenueBusiness(remote,'spaceport_cantina',catalog).state,remote);
 const opened=openBusinessBranch(remote,catalog,'naboo');assert.ok(opened.success,opened.message);
 assert.equal(openBusinessBranch(opened.state,catalog,'naboo').state,opened.state);
 const second=acquireVenueBusiness(opened.state,'spaceport_cantina',catalog).state;
 assert.equal(second.ownedVenues?.length,2);assert.notEqual(second.ownedVenues![0].id,second.ownedVenues![1].id);
 assert.equal(second.ownedVenues![1].planetId,'naboo');assert.equal(second.businessEmpire?.peakTier,4);
});
test('Deed classes and capacity follow the career tier without arbitrary promotions',()=>{
 for(const tier of [1,2,4,6,20]){
  const s=founder(tier),snap=computeBusinessEmpireSnapshot(s,catalog);
  assert.equal(snap.maxVenues,tier);
  for(const def of VENUE_EMPIRE_CATALOG){
   const quote=getVenuePurchaseOffer(s,def.id,catalog);
   assert.equal(quote.allowed,tier>=def.minCompanyTier,String(tier)+': '+def.id);
  }
 }
 let s=founder(2);
 for(const id of ['spaceport_cantina','nar_shaddaa_casino'] as const)s=acquireVenueBusiness(s,id,catalog).state;
 assert.equal(computeBusinessEmpireSnapshot(s,catalog).venueCount,2);
 assert.equal(acquireVenueBusiness(s,'corellian_drydock',catalog).state,s);
});
test('Corporate profit appears once in annual budget and founder dividend; Gala adds current-year HQ proceeds and eligible merit',()=>{
 const s=founder(),b=acquireVenueBusiness(s,'spaceport_cantina',catalog).state;
 const venue=b.ownedVenues![0];
 const before=computeBusinessEmpireSnapshot(s,catalog),after=computeBusinessEmpireSnapshot(b,catalog);
 const net=computeVenueAnnualNetProfit(venue,b,catalog);
 assert.equal(after.annualVenueNetProfit,net);
 assert.equal(after.venueSynergyPct,3);
 assert.ok(after.annualNetProfit>before.annualNetProfit&&after.valuation>before.valuation);
 assert.equal(getAnnualVenueAndDroidEconomy(b,catalog).venueIncome,0);
 const previewDiff=getAnnualEconomyBreakdown(b,catalog).assetIncome-getAnnualEconomyBreakdown(s,catalog).assetIncome;
 assert.equal(previewDiff,after.annualDividend-before.annualDividend);
 const gala=manageVenueBusiness(b,venue.id,'host_special_event',catalog).state;
 assert.equal(gala.credits,b.credits);assert.equal(gala.actionsRemaining,b.actionsRemaining-1);
 assert.ok(gala.promotionMerit!>b.promotionMerit!);
 assert.equal(manageVenueBusiness(gala,venue.id,'host_special_event',catalog).state,gala);
 const post=computeBusinessEmpireSnapshot(gala,catalog);
 assert.equal(post.annualVenueEventReceipts,gala.ownedVenues![0].lastEventNetProfit);
 assert.ok(post.annualDividend>after.annualDividend);
 const annualDelta=getAnnualEconomyBreakdown(gala,catalog).assetIncome-getAnnualEconomyBreakdown(b,catalog).assetIncome;
 assert.equal(annualDelta,post.annualDividend-after.annualDividend);
 assert.equal(getBusinessEmpireAnnualDividend(gala,catalog),post.annualDividend);
 const settled=ageUpYear(gala,catalog,()=>.99);
 assert.equal(settled.age,gala.age+1);
 assert.equal((settled.businessEmpire?.lifetimeDividends??0)-(gala.businessEmpire?.lifetimeDividends??0),post.annualDividend);
 assert.equal(settled.lastBudget?.expected,settled.lastBudget?.recurring);
 assert.equal(computeBusinessEmpireSnapshot(settled,catalog).annualVenueEventReceipts,0);
});
test('Existing personal holdings remain separate; transfer is explicit, free, one-way, and subject to company capacity',()=>{
 const personal:OwnedVenueRecord={id:'old-personal',typeId:'spaceport_cantina',planet:'Coruscant',name:'Inherited Cantina',securityTier:1,operatingPolicy:'legitimate',baseAnnualProfit:1150};
 const adult={...base(),ownedVenues:[personal]};
 assert.equal(getAnnualVenueAndDroidEconomy(adult,catalog).venueIncome,computeVenueAnnualNetProfit(personal,adult,catalog));
 assert.equal(manageVenueBusiness(adult,personal.id,'transfer_to_company',catalog).state,adult);
 const s={...founder(),ownedVenues:[personal]};
 const original=computeBusinessEmpireSnapshot(s,catalog);
 assert.equal(original.annualVenueNetProfit,0);assert.equal(getBusinessOwnerPortfolioSummary(s,catalog).personalVenueCount,1);
 assert.equal(acquireVenueBusiness(s,'spaceport_cantina',catalog).state,s);
 assert.ok(getVenueTransferOffer(s,personal,catalog).allowed);
 const n=manageVenueBusiness(s,personal.id,'transfer_to_company',catalog).state;
 assert.equal(n.credits,s.credits);assert.equal(n.actionsRemaining,s.actionsRemaining);assert.equal(n.currentJobId,s.currentJobId);
 assert.equal(n.ownedVenues?.[0].companyOwned,true);
 assert.equal(getAnnualVenueAndDroidEconomy(n,catalog).venueIncome,0);
 assert.equal(computeBusinessEmpireSnapshot(n,catalog).annualVenueNetProfit,computeVenueAnnualNetProfit(n.ownedVenues![0],n,catalog));
 assert.equal(manageVenueBusiness(n,personal.id,'transfer_to_company',catalog).state,n);
});
