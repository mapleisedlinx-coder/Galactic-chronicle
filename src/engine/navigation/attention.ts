import type {CharacterState,GameCatalog} from '../types';
import {annualAdvancementBlock,lifeDecisionBusy} from '../lifeAvailability';
import {readGuardianRescue} from '../childMortality';
import {evaluateAgeUpPromotionCheck,isPromotionReminderDeferred} from '../simulation/promotionOffer';
import {medbayPatchQuote} from '../simulation/medicalCare';
import {youthNavigation} from './youth';
import {ensureLivingCompanionState,quoteLivingCompanionQuest} from '../livingCompanions';
import {getYearlySovereignAgenda} from '../sovereignAgenda';
import {getCanonFlashpointsForCharacter} from '../canonDivergence';
import {ensureSagaExpansionState} from '../saga/state';
import {ADULT_AGE} from '../enginePrimitives';
import {frontPriority} from '../frontlines';
import {activeFreightManifest} from '../freightManifest';
import {activeAssetBuybacks} from '../recoveryArcs';
import {getVisiblePrimaryTabs} from './tabs';

export type AttentionStatus='mandatory'|'deferrable'|'actionable'|'review'|'blocked';
export type AttentionDecision={id:string;title:string;detail:string;status:AttentionStatus;blocksYear:boolean};
const DECISIONS={
 transition:['pending_transition','Historical decision waiting','Resolve your current historical transition.'],
 milestone:['pending_milestone','Career milestone waiting','Resolve the career decision before advancing.'],
 turning_point:['pending_turning_point','Life decision waiting','Resolve the current turning point before advancing.'],
 event:['pending_event','Event decision waiting','Resolve the current event before advancing.'],
 election:['pending_election','Election result waiting','Acknowledge the actual election outcome before advancing.'],
 passage:['pending_passage','Passage decision waiting','Resolve the current journey before advancing.'],
 arrival:['pending_arrival','Arrival decision waiting','Resolve your landfall before advancing.'],
} as const;

/** Single read-only attention facts for the current immutable life. A pending
 * promotion is a deferrable reminder, not an extra annual lock. A guardian
 * rescue may also be presented without inventing a new engine gate. */
export function readNavigationAttention(s:CharacterState,c:GameCatalog){
 const yearBlock=annualAdvancementBlock(s),guardian=s.alive&&readGuardianRescue(s.guardianRescue,s);
 const hard=yearBlock&&yearBlock!=='deceased'?DECISIONS[yearBlock]:undefined;
 const decision:AttentionDecision|undefined=guardian?{id:'guardian_rescue',title:'Childhood emergency',detail:'Review the current guardian rescue choices.',status:'mandatory',blocksYear:!!hard}:
 hard?{id:hard[0],title:hard[1],detail:hard[2],status:'mandatory',blocksYear:true}:undefined;
 const available=s.alive&&!s.prison&&!decision;
 const promotion=available?evaluateAgeUpPromotionCheck(s,c):undefined;
 const pending=s.pendingPromotionOffer;
 const validOffer=!!(pending&&promotion?.offer&&pending.fromJobId===promotion.offer.fromJobId&&pending.year===s.currentYear&&Array.isArray(pending.eligibleJobIds)&&pending.eligibleJobIds.some(id=>promotion.offer!.eligibleJobIds.includes(id)));
 const promotionReady=!!(promotion?.qualified&&!isPromotionReminderDeferred(s,promotion.offer));
 const promotionReminder=available&&!!pending;
 // Don't surface another optional action as ready behind a modal, detention or
 // an active tactical decision, even if the action's own lock is permissive.
 const optional=available&&!lifeDecisionBusy(s)&&!s.pendingProceduralEvent;
 const companions=optional?ensureLivingCompanionState(s).roster.filter(m=>quoteLivingCompanionQuest(s,m.companionId,m.stageOneCompleted?2:1).ready):[];
 const saga=optional?ensureSagaExpansionState(s,c):undefined;
 const front=optional?frontPriority(s):undefined;
 return {owner:s.id,route:s.timeline?.id??s.id,year:s.currentYear,era:s.eraId,yearBlock,decision,
   optional,promotionReady,promotionReminder,validOffer,
   medbay:medbayPatchQuote(s),medicalAlert:!!(s.activeInjury||s.stats.health<75||s.deepLife?.activeIllnesses.length),
   youth:optional&&s.age<=16?youthNavigation(s):{badges:[],next:undefined},companions,
   agenda:optional?getYearlySovereignAgenda(s,c):undefined,
   flashpoints:optional&&s.age>=13?getCanonFlashpointsForCharacter(s,c).filter(fp=>fp.eligible&&!fp.enacted):[],
   sieges:optional&&s.age>=ADULT_AGE?s.activeSieges??[]:[],conquest:optional&&s.age>=ADULT_AGE?saga?.activeConquest:undefined,
   freight:optional?activeFreightManifest(s,c):undefined,buybacks:optional?activeAssetBuybacks(s):[],front,
   bounty:optional&&!!s.bountyGuild?.activeContract,heist:optional&&!!saga?.underworldEmpire?.activeHeist,
   espionage:optional&&!!(s.espionage?.active&&s.espionage.coverIntegrity<=30),
   visibleTabs:getVisiblePrimaryTabs(s,false)};
}
export type NavigationAttention=ReturnType<typeof readNavigationAttention>;
