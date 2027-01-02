import {activeAssetBuybacks} from '../assetBuybackQuote';
import { lifeDecisionBusy } from '../lifeAvailability';
import { checkHobbyAccess } from '../ageAndRoleGates';
import { isOutOfActions, spendActionPoint, scaleRewardByMultiplier } from '../actionPoints';
import { makeChronicle, prependChronicle } from '../chronicle/entries';
import { clampInteger } from '../limits';
import { isParent, historyFor } from '../sharedLife';
import { localIdentityPolicy } from '../planetIdentity';
import { planetEconomy } from '../regions';
import type { CharacterState, GameCatalog, HobbyId, RelationshipRecord } from '../types';
import type { InterestMemento } from '../model/lore';
import { ensureDailyLifeState, getDailyLifeData } from './almanac';

type Result = {state:CharacterState;success:boolean;message:string};
const fail=(state:CharacterState,message:string):Result=>({state,success:false,message});
export const readAnnualInterest=(state:CharacterState)=>ensureDailyLifeState(state).annualInterest;
export function localLeisureBlock(state:CharacterState):string|undefined {
  if(lifeDecisionBusy(state)||state.pendingCourtMartial||activeAssetBuybacks(state).length>0) return 'Finish the current decision first.';
  if((state.activeSieges??[]).some(v=>v.planetId===state.currentPlanetId)) return 'Ordinary leisure is suspended during siege.';
  if(state.stats.health<=38||state.stats.morale<=10||state.activeInjury) return 'Critical health, morale or injury needs attention first.';
  return undefined;
}
const hobbyFor=(catalog:GameCatalog,hobbyId:HobbyId)=>getDailyLifeData(catalog)?.hobbies.find(h=>h.id===hobbyId);
function isLocalAdult(state:CharacterState,person:RelationshipRecord) {
  return person.alive!==false&&!person.detained&&person.currentPlanetId===state.currentPlanetId
    && (person.age??0)>=18&&!historyFor(state,person).estranged&&person.affinity>=25;
}
export const getInterestContacts=(state:CharacterState):RelationshipRecord[]=>state.relationships.filter(p=>isLocalAdult(state,p)
    && (state.age>=18||isParent(p)));
function supervisionBlock(state:CharacterState) {
  return state.age<18&&!getInterestContacts(state).length?'A known local adult caregiver is needed.':undefined;
}
export function interestAvailability(state:CharacterState,catalog:GameCatalog,hobbyId:HobbyId):string|undefined {
  const h=hobbyFor(catalog,hobbyId); if(!h) return 'Interest unavailable.';
  const gate=checkHobbyAccess(h,state.age);if(!gate.allowed)return gate.reason??'Too young for this interest.';
  if(!catalog.planets.some(p=>p.id===state.currentPlanetId)) return 'No recorded current location.';
  return localLeisureBlock(state)??supervisionBlock(state);
}
export function setAnnualInterest(state:CharacterState,hobbyId:HobbyId|null,catalog:GameCatalog):Result {
  const daily=ensureDailyLifeState(state), current=daily.annualInterest;
  if(hobbyId===null){
    if(!current||current.status!=='active')return fail(state,'No active interest to decline.');
    return {state:{...state,dailyLife:{...daily,annualInterest:{...current,status:'declined'}}},success:true,message:'Annual interest declined. Nothing spent.'};
  }
  if(current)return fail(state,'One optional interest per year; your choice is already recorded.');
  const blocked=interestAvailability(state,catalog,hobbyId);if(blocked)return fail(state,blocked);
  return {state:{...state,dailyLife:{...daily,annualInterest:{ownerId:state.id,year:state.currentYear,planetId:state.currentPlanetId,hobbyId,status:'active'}}},success:true,message:'Annual interest chosen. Complete a real practice here or share a session with a local contact.'};
}
export function readInterestMementos(state:CharacterState):InterestMemento[] {
  const records=ensureDailyLifeState(state).interestMementos??[];
  const evidence=[...state.chronicle,...(state.milestoneArchive?.owner===state.id?state.milestoneArchive.entries:[])];
  return records.filter(record=>evidence.some(e=>e.id===record.evidenceId&&e.year===record.year&&e.title===record.title&&
    e.type==='life'&&e.id.startsWith('interest_memento')&&e.body.includes(record.planetName)&&(!record.contactName||e.body.includes(record.contactName))));
}

/** Only called from actual committed practice paths. Memento is a documentary record, not a reward or item. */
export function recordInterestPractice(before:CharacterState,after:CharacterState,hobbyId:HobbyId,catalog?:GameCatalog,contact?:RelationshipRecord):CharacterState {
  const goal=readAnnualInterest(before);
  if(!goal||goal.status!=='active'||goal.hobbyId!==hobbyId||goal.planetId!==before.currentPlanetId||
     before.id!==after.id||before.currentYear!==after.currentYear||!catalog||interestAvailability(before,catalog,hobbyId))return after;
  const world=catalog.planets.find(p=>p.id===before.currentPlanetId), hobby=hobbyFor(catalog,hobbyId);
  if(!world||!hobby)return after;
  const title='Interest kept: '+hobby.name;
  const body=contact?`Shared a practice session with ${contact.name} on ${world.name}.`:`Completed a practice session on ${world.name}.`;
  const entry=makeChronicle(after,'interest_memento','life',title,body);
  const memento:InterestMemento={ownerId:before.id,year:before.currentYear,planetId:world.id,planetName:world.name,hobbyId,title,evidenceId:entry.id,
    ...(contact?{contactId:contact.id,contactName:contact.name}:{})};
  const daily=ensureDailyLifeState(after);
  return {...after,dailyLife:{...daily,annualInterest:{...goal,status:'completed'},interestMementos:[memento,...readInterestMementos(before)].slice(0,12)},chronicle:prependChronicle(entry,after.chronicle)};
}
export function getQuietInterestBlock(state:CharacterState,catalog:GameCatalog,contactId?:string):string|undefined {
  const g=readAnnualInterest(state);if(!g||g.status!=='active')return 'Choose an unfinished annual interest.';
  if(g.planetId!==state.currentPlanetId)return 'Paused away from the place where you began this year.';
  const blocked=interestAvailability(state,catalog,g.hobbyId);if(blocked)return blocked;
  if(isOutOfActions(state))return 'Needs 1 AP.';
  if(contactId&&!getInterestContacts(state).some(c=>c.id===contactId))return 'Contact is unavailable, not local, or not an eligible caregiver.';
  // In-home / private reflection has no public event or permit implication.
  return undefined;
}
export function practiceQuietInterest(state:CharacterState,catalog:GameCatalog,contactId?:string):Result {
  const blocked=getQuietInterestBlock(state,catalog,contactId);if(blocked)return fail(state,blocked);
  const goal=readAnnualInterest(state)!;
  const daily=ensureDailyLifeState(state), track=hobbyFor(catalog,goal.hobbyId)!;
  const contact=contactId?getInterestContacts(state).find(c=>c.id===contactId):undefined;
  const ap=spendActionPoint(state,'interest:'+goal.hobbyId);
  if(!ap.allowed)return fail(state,ap.message);
  const opening=clampInteger(daily.hobbyMastery[goal.hobbyId]??0,0,100);
  const mastery=clampInteger(opening+scaleRewardByMultiplier(Math.min(3,track.xpPerSession),ap.multiplier),0,100);
  const text=contact?(opening>=22&&state.age>=18?`Shared an established ${track.name} technique with ${contact.name}.`:`Shared private reflection on ${track.name} with ${contact.name}.`):`Spent time privately studying ${track.name}.`;
  const detail=`${text} +${mastery-opening} mastery · 1 AP · 0 cr. No prize or additional reward.`;
  const next={...ap.state,dailyLife:{...daily,lastHobbyYear:state.currentYear,hobbyMastery:{...daily.hobbyMastery,[goal.hobbyId]:mastery}},
    chronicle:prependChronicle(makeChronicle(state,'interest_practice','life','Quiet interest practice',detail),state.chronicle)};
  return {state:recordInterestPractice(state,next,goal.hobbyId,catalog,contact),success:true,message:detail};
}
export const shareAnnualInterest=(state:CharacterState,contactId:string,catalog:GameCatalog):Result=>
  typeof contactId==='string'&&contactId.length>0?practiceQuietInterest(state,catalog,contactId):fail(state,'Choose an actual local contact.');

export function publicClubBlock(state:CharacterState,catalog:GameCatalog) {
  const p=catalog.planets.find(p=>p.id===state.currentPlanetId);if(!p)return 'No local community recorded.';
  const policy=localIdentityPolicy(state,p,planetEconomy(state,catalog,p.id).controller);
  if(policy.profile.isolated)return 'No public club at this field site.';
  return policy.permitLock||supervisionBlock(state);
}
