import type {CharacterState,GameCatalog} from '../types';
import {regionalCausesAt} from '../regionalCauses';
import {difficultyPolicy} from '../difficulty';
import {getEraAdjustedTravelCost} from '../livingHistory';
import {assessWorldRegime} from '../worldStory/profile';
import {settlementEconomy} from '../settlements/model';

export function regionalPassengerRestriction(state:CharacterState,destinationId:string):{causeId:string;planetId:string;label:string;surchargePct:number}|undefined{
 if(destinationId===state.currentPlanetId||state.sandboxRules?.challenge!=null)return;
 const cause=regionalCausesAt(state,destinationId).find(v=>v.blockade)??regionalCausesAt(state,state.currentPlanetId).find(v=>v.blockade);
 if(!cause)return;
 // A local siege is already reflected in the destination's canonical regime fare.
 if((state.activeSieges??[]).some(v=>v.planetId===destinationId&&(!v.eraId||v.eraId===state.eraId)))return;
 const p=difficultyPolicy(state);
 return {causeId:cause.id,planetId:cause.planet,label:cause.label,surchargePct:p.mode==='casual'?10:p.severe?25:p.demanding?20:15};
}

/** Commercial passage for an actual household member. No player-owned ship,
 * personal loyalty, AP/discount, heat or local standing is borrowed by the NPC.
 * An explicit affiliation is a caller-verified actual fact, not residence. */
export type HouseholdPassageQuote={origin:string;destination:string;fare:number;lock?:string;restriction?:ReturnType<typeof regionalPassengerRestriction>;regimeLabel?:string};
export function quoteHouseholdPassage(s:CharacterState,c:GameCatalog,origin:string,destination:string,passenger?:{factionId?:string}):HouseholdPassageQuote {
 const a=c.planets.find(p=>p.id===origin),b=c.planets.find(p=>p.id===destination);
 const lock=(reason:string)=>({origin,destination,fare:0,lock:reason});
 if(!a||!b)return lock('Both actual passenger worlds must be known.');
 if(origin===destination)return {origin,destination,fare:0};
 if([a,b].some(p=>p.region.toLowerCase().includes('unknown')))return lock('Commercial passenger routes do not chart the Unknown Regions.');
 const faction=passenger?.factionId&&c.factions.some(f=>f.id===passenger.factionId&&f.eras.includes(s.eraId))?passenger.factionId:'independent_civilian';
 const traveler={...s,currentPlanetId:origin,factionId:faction,factionRep:{},galactic_heat:0,worldStory:undefined};
 const regime=assessWorldRegime(traveler,destination,c),restriction=regionalPassengerRestriction(traveler,destination);
 const portDiscount=Math.max(-6,settlementEconomy(s,origin).cargo+settlementEconomy(s,destination).cargo);
 const fare=Math.max(25,Math.round(getEraAdjustedTravelCost(650,s.eraId)*(1+regime.travelFareModifierPct/100)*(1+portDiscount/100)*(1+(restriction?.surchargePct??0)/100)));
 return {origin,destination,fare,restriction,regimeLabel:regime.curfewLabel};
}
