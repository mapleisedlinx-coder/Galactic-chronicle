import type {CharacterState,GameCatalog,ActiveElectionCampaign,HeldPoliticalOffice} from '../types';
import {lifeDecisionBusy} from '../lifeAvailability';
import {resolvePlanetFactionController} from '../planetController';
import {isolatedCivicWorld} from '../civicGeography';

const neutral=(id:string)=>['independent','independent_civilian','unaligned','neutral'].includes(id);
export function civicResidence(s:CharacterState,c:GameCatalog){
 const b=s.settlements;
 if(b?.owner===s.id&&b.year<=s.currentYear&&b.residence?.since<=s.currentYear&&c.planets.some(p=>p.id===b.residence.planet)&&(b.residence.planet===s.birthPlanetId||Number.isSafeInteger(b.residence.lastMoveYear)&&b.residence.lastMoveYear===b.residence.since&&b.residence.lastMoveYear!<=s.currentYear))return b.residence.planet;
 return c.planets.some(p=>p.id===s.birthPlanetId)?s.birthPlanetId:undefined;
}
export function civicController(s:CharacterState,c:GameCatalog,planetId:string){
 const p=c.planets.find(v=>v.id===planetId);
 return p&&resolvePlanetFactionController(p,s.eraId,s.sandboxRules?.history==='fixed'?undefined:s.galacticState?.planetControlOverrides,s.sandboxRules?.history==='fixed'?undefined:s.galacticState?.activeAlternateEra?.rulingFactionId);
}
type Seat=Pick<ActiveElectionCampaign,'factionId'|'eraId'|'planetId'|'owner'|'route'>;
const route=(s:CharacterState)=>s.timeline?.id??s.id;
export function civicSeatLock(s:CharacterState,c:GameCatalog,seat:Seat,local=false){
 if(seat.owner!==undefined&&seat.owner!==s.id||seat.route!==undefined&&seat.route!==route(s))return 'This political appointment belongs to another life or worldline.';
 const p=c.planets.find(v=>v.id===seat.planetId);
 if(!p||isolatedCivicWorld(p.id))return 'No lawful political seat at this location.';
 if(seat.eraId!==s.eraId||seat.factionId!==s.factionId||!c.factions.some(f=>f.id===seat.factionId&&f.eras.includes(s.eraId)))return 'This political seat no longer belongs to your current era or allegiance.';
 const controller=civicController(s,c,p.id);
 if(controller!==seat.factionId&&!(controller&&neutral(controller)&&neutral(seat.factionId)))return 'This seat is administered by another faction; you cannot claim its political authority.';
 if(civicResidence(s,c)!==p.id)return 'A registered residence in this jurisdiction is required for this office.';
 if(local&&s.currentPlanetId!==p.id)return 'Return to the registered campaign seat before conducting local campaign work.';
 return '';
}
export function filingJurisdictionLock(s:CharacterState,c:GameCatalog){
 return lifeDecisionBusy(s)||s.pendingProceduralEvent?'Resolve pending decisions before filing a campaign.':civicSeatLock(s,c,{factionId:s.factionId,eraId:s.eraId,planetId:s.currentPlanetId},true);
}
export function campaignJurisdictionLock(s:CharacterState,c:GameCatalog,campaign:ActiveElectionCampaign,phase:'action'|'resolution'){
 const scope=civicSeatLock(s,c,campaign,phase==='action');if(scope)return scope;
 if(lifeDecisionBusy(s)||s.pendingProceduralEvent)return 'Resolve pending decisions before campaign activity.';
 if(phase==='resolution'&&s.currentYear!==campaign.electionYear)return 'Election Day is not scheduled for this year.';
 if(phase==='action'&&(s.currentYear<campaign.startedYear||s.currentYear>=campaign.electionYear))return 'This campaign is no longer open for maneuvers.';
 return '';
}
export function heldOfficeJurisdictionLock(s:CharacterState,c:GameCatalog,office:HeldPoliticalOffice){
 if(!s.alive||s.prison)return 'Office cannot be exercised while deceased or incarcerated.';
 if(office.electedYear>s.currentYear||office.termYearsLeft<=0)return 'The documented term is no longer active.';
 return civicSeatLock(s,c,office);
}

/** Checkpoint forks preserve documented appointments by explicitly rebinding active scope. Historical records retain their source route. */
export function forkElectionJurisdiction(before:CharacterState,after:CharacterState){
 const es=before.electionState;if(!es)return es;
 const rebind=<T extends Seat>(x:T|null)=>x&&(!x.owner||x.owner===before.id)&&(!x.route||x.route===route(before))?{...x,owner:after.id,route:route(after)}:x;
 return {...es,activeCampaign:rebind(es.activeCampaign),heldOffice:rebind(es.heldOffice)};
}
