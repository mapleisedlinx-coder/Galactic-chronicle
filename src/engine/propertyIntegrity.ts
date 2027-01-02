import {namedWorldIdentity} from './planetIdentityLore';
import realEstateJson from '../data/real_estate.json';
import type {CharacterState,OwnedPropertyRecord,RealEstateState,HousingTierId,RealEstateListingDef} from './types';

// Reuse the existing authored world identity registry as the portable world
// identity index (no second maintained list). Catalog expansions must add the
// corresponding identity record before a new location can hold financial rights.
// housingMobility111 tests the current charted catalog coverage.
const listings=realEstateJson.listings as RealEstateListingDef[];
const furnishings=new Map(realEstateJson.furnishings.map(f=>[f.id,f]));
const text=(x:unknown,n=200):x is string=>typeof x==='string'&&x.length>0&&x.length<=n&&!['__proto__','prototype','constructor'].includes(x);
const count=(x:unknown):x is number=>Number.isSafeInteger(x)&&Number(x)>=0;
const tier=(x:unknown):x is HousingTierId=>['spacer_berth','sector_apartment','core_spire','planetary_estate'].includes(String(x));
export const deedHousingTier=(n:number):HousingTierId=>n===4?'planetary_estate':n===3?'core_spire':n===2?'sector_apartment':'spacer_berth';

/** Only authored deed terms can pay rent or sale proceeds. Current catalogue
 * terms are immutable on legitimate acquired and migrated legacy records. */
export function propertyIntegrityReason(raw:unknown,year?:number):string|undefined{
 if(!raw||typeof raw!=='object')return 'Missing property record.';
 const p=raw as OwnedPropertyRecord,l=listings.find(x=>x.id===p.listingId);
 if(!l)return 'Unknown listing; ownership record requires review.';
 if(!text(p.id)||!text(p.name)||!text(p.planetId)||!Object.hasOwn(namedWorldIdentity,p.planetId)||!text(p.planetName)||p.tier!==l.tier||!['owned','leased'].includes(p.ownership)||!['residence','rental'].includes(p.mode)||p.ownership==='leased'&&p.mode==='rental')return 'Invalid deed identity, tenure or occupancy.';
 if(!Array.isArray(p.installedFurnishings)||new Set(p.installedFurnishings).size!==p.installedFurnishings.length||p.installedFurnishings.some(x=>!furnishings.has(x)))return 'Unknown or duplicate furnishings.';
 const value=l.purchasePrice+p.installedFurnishings.reduce((n,id)=>n+Math.round(furnishings.get(id)!.cost*.65),0);
 if(p.purchaseValue!==value||p.annualUpkeep!==(p.ownership==='owned'?l.annualUpkeep:l.leaseCostAnnual)||p.baseAnnualRent!==l.baseAnnualRent)return 'Deed price or annual terms do not match the authored listing.';
 if(!Number.isSafeInteger(p.acquiredYear)||(year!==undefined&&p.acquiredYear>year)||!Number.isFinite(p.condition)||p.condition<0||p.condition>100||!Number.isFinite(p.tenantHappiness)||p.tenantHappiness<0||p.tenantHappiness>100)return 'Invalid acquisition chronology or property condition.';

}
export const habitableProperty=(p:OwnedPropertyRecord)=>p.condition>=45&&!propertyIntegrityReason(p);

export function usablePropertyRecords(s:Pick<CharacterState,'realEstate'|'currentYear'>):OwnedPropertyRecord[]{
 const list=Array.isArray(s.realEstate?.properties)?s.realEstate!.properties:[];
 const seen=new Map<string,number>();for(const p of list)if(p&&typeof p.id==='string')seen.set(p.id,(seen.get(p.id)??0)+1);
 return list.filter(p=>p&&seen.get(p.id)===1&&!propertyIntegrityReason(p,s.currentYear));
}
/** Preserve the original malformed evidence separately. It can be inspected or
 * exported, but is never sold, taxed, rented or used to create authority. */
export function restoreRealEstateState(raw:unknown,year:number,legacyHousing?:HousingTierId):RealEstateState|undefined {
 if(raw===undefined)return;
 if(!raw||typeof raw!=='object')return {properties:[],primaryPropertyId:null,stewardAutoCollect:false,lastHouseholdActivityYear:null,sharedDinnersHosted:0,totalRentCollected:0,quarantinedProperties:[{record:raw,reason:'Invalid property book.'}]};
 const b=raw as RealEstateState;
 const list=Array.isArray(b.properties)?b.properties:[];
 const seen=new Map<string,number>();for(const p of list)if(p&&typeof p.id==='string')seen.set(p.id,(seen.get(p.id)??0)+1);
 const quarantine:Array<{record:unknown;reason:string}>=Array.isArray(b.quarantinedProperties)?b.quarantinedProperties.filter(x=>x&&typeof x.reason==='string'&&'record' in x).map(x=>({record:x.record,reason:x.reason.slice(0,250)})):[];
 if(!Array.isArray(b.properties))quarantine.push({record:b.properties??null,reason:'Malformed property collection.'});
 const properties:OwnedPropertyRecord[]=[];
 for(const p of list){
   const reason=p&&seen.get(p.id)!>1?'Duplicate deed identity; all conflicting records require review.':propertyIntegrityReason(p,year);
   if(reason)quarantine.push({record:p,reason});else properties.push({...p,installedFurnishings:[...p.installedFurnishings]});
 }
 const primary=properties.find(p=>p.id===b.primaryPropertyId&&p.mode==='residence');
 // Prior releases used the deed tier as a display surrogate. Only a different
 // existing tier can be an independent lease. Never create an unseen remote rent.
 const wear=b.lastSiegeWear;
 const wearIds=new Set<string>();
 const lastSiegeWear=wear&&Number.isSafeInteger(wear.year)&&wear.year<=year&&Array.isArray(wear.entries)&&wear.entries.length<=96?{year:wear.year,entries:wear.entries.filter(e=>e&&text(e.propertyId)&&text(e.planetId)&&knownPropertyPlanet(e.planetId)&&text(e.causeId,300)&&e.causeId.startsWith('siege/')&&text(e.label)&&Number.isSafeInteger(e.loss)&&e.loss>0&&e.loss<=12&&!wearIds.has(e.propertyId)&&(wearIds.add(e.propertyId),true))}:undefined;
 const oldPrimary=primary??list.find(p=>p&&p.id===b.primaryPropertyId);
 const accommodation=tier(b.accommodationTier)?b.accommodationTier:tier(legacyHousing)&&(!oldPrimary||legacyHousing!==deedHousingTier(oldPrimary.tier))?legacyHousing:'spacer_berth';
 return {properties,primaryPropertyId:primary?.id??null,
 stewardAutoCollect:b.stewardAutoCollect===true,lastHouseholdActivityYear:Number.isSafeInteger(b.lastHouseholdActivityYear)&&b.lastHouseholdActivityYear!<=year?b.lastHouseholdActivityYear:null,
 sharedDinnersHosted:count(b.sharedDinnersHosted)?b.sharedDinnersHosted:0,totalRentCollected:typeof b.totalRentCollected==='number'&&Number.isFinite(b.totalRentCollected)&&b.totalRentCollected>=0?b.totalRentCollected:0,
 accommodationTier:accommodation,...(lastSiegeWear?.entries.length?{lastSiegeWear}:{}),...(quarantine.length?{quarantinedProperties:quarantine}:{})};
}

export function deedSaleProceeds(p:OwnedPropertyRecord):number{
 if(propertyIntegrityReason(p)||p.ownership!=='owned')return 0;
 return Math.round(p.purchaseValue*(.72+p.condition/100*.28)*(p.condition<45?.7:p.condition<65?.88:1));
}

/** Physical family transfers need an actual residence source, not an inferred visitor station. */
export function documentedHouseholdHome(s:CharacterState):string|undefined{
 const b=s.settlements;
 if(b?.owner===s.id&&b.year<=s.currentYear&&b.residence&&Object.hasOwn(namedWorldIdentity,b.residence.planet))return b.residence.planet;
 return s.birthPlanetId&&Object.hasOwn(namedWorldIdentity,s.birthPlanetId)?s.birthPlanetId:undefined;
}
export function propertyResidencePlanet(s:CharacterState):string{
 const b=s.settlements;
 return b?.owner===s.id&&b.year<=s.currentYear&&b.residence&&Object.hasOwn(namedWorldIdentity,b.residence.planet)?b.residence.planet:s.currentPlanetId;
}
export function knownPropertyPlanet(id:string):boolean{return Object.hasOwn(namedWorldIdentity,id);}
