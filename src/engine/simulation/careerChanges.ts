import {readGuardianRescue} from '../childMortality';
import {isScenarioCurrentJob} from '../sovereignScenario/model';
import { quoteServiceExit, settleServiceExit } from '../serviceObligations';
import { settleBusinessCareerExit } from '../businessExit';
import { prependChronicle } from '../chronicle/entries';
import { ensureElectionState, isElectedOfficeJobId } from '../elections';
import type {
  CharacterState,
  ChronicleEntry,
  DivergenceThreadId,
  EligibilityResult,
  GameCatalog,
  StatModifiers,
  UnlockedMilestoneItem,
} from '../types';
import { recordDivergenceInput } from '../divergenceEngine';
import { applyDefectionRelationshipRipples,applyDefectionSocialMemory } from '../reactiveConsequences';
import {lifeDecisionBusy} from '../lifeAvailability';
import {actualCareerStation,clearCareerAppointment} from '../careerNetwork';
import {catalogForCharacter} from '../governance/registry';
import {readAllegianceReview,type AllegianceReviewChoice} from '../allegianceReview';
import {replayActionRng} from '../replay/model';
import { applyScaledStatMods } from '../statGrowth';
import { MIN_DEFECTION_AGE, clamp, closeCurrentCareerEntry, makeLogId } from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import { getCareerMilestoneById, getFactionById, getJobById, getStarshipById } from '../catalogIndex';

/**
 * Resolves an active high-tier career milestone ceremony event, permanently unlocking
 * the character's command ship, unique gear, relic, credits bonus, and passive effects.
 */
export function resolveCareerMilestone(
  state: CharacterState,
  choiceId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string; unlockedItem?: UnlockedMilestoneItem } {
  if(readGuardianRescue(state.guardianRescue,state))return {state,success:false,message:'Resolve the childhood emergency before the ceremony.'};
  if(isScenarioCurrentJob(state))return {state,success:false,message:'Opening scenario appointment has no earned career ceremony.'};
  const milestone = getCareerMilestoneById(catalog, state.pendingCareerMilestoneId);
  if (!milestone) {
    return { state, success: false, message: 'No active career milestone ceremony.' };
  }
  const choice = milestone.choices.find((c) => c.id === choiceId) ?? milestone.choices[0];
  if (!choice) {
    return { state, success: false, message: 'Invalid milestone choice.' };
  }

  const combinedStats: StatModifiers = {
    health: (milestone.reward.stat_bonuses.health ?? 0) + (choice.extra_stats.health ?? 0),
    morale: (milestone.reward.stat_bonuses.morale ?? 0) + (choice.extra_stats.morale ?? 0),
    intellect: (milestone.reward.stat_bonuses.intellect ?? 0) + (choice.extra_stats.intellect ?? 0),
    combat: (milestone.reward.stat_bonuses.combat ?? 0) + (choice.extra_stats.combat ?? 0),
    charisma: (milestone.reward.stat_bonuses.charisma ?? 0) + (choice.extra_stats.charisma ?? 0),
    forceLevel:
      (milestone.reward.stat_bonuses.forceLevel ?? 0) + (choice.extra_stats.forceLevel ?? 0),
    forceAlignment:
      (milestone.reward.stat_bonuses.forceAlignment ?? 0) +
      (choice.extra_stats.forceAlignment ?? 0),
  };

  const updatedVitals = applyScaledStatMods(state, combinedStats);

  const nextRep = { ...state.factionRep };
  for (const [fid, delta] of Object.entries(milestone.reward.reputation_bonuses ?? {})) {
    nextRep[fid] = clamp((nextRep[fid] ?? 0) + delta, -100, 100);
  }
  for (const [fid, delta] of Object.entries(choice.extra_reputation ?? {})) {
    nextRep[fid] = clamp((nextRep[fid] ?? 0) + delta, -100, 100);
  }

  const totalCreditsDelta = milestone.reward.credits_bonus + (choice.extra_credits ?? 0);
  const nextCredits = state.credits + totalCreditsDelta;

  const ownedStarshipIds = [...(state.ownedStarshipIds ?? [])];
  let grantedShipNote = '';
  if (
    milestone.reward.grant_starship_id &&
    !ownedStarshipIds.includes(milestone.reward.grant_starship_id)
  ) {
    const ship = getStarshipById(catalog, milestone.reward.grant_starship_id);
    if (ship) {
      ownedStarshipIds.push(ship.id);
      grantedShipNote = ` Added ${ship.name} to your starship hangar.`;
    }
  }

  const currentJob = getJobById(catalog, state.currentJobId, state);
  const unlockedItem: UnlockedMilestoneItem = {
    milestoneId: milestone.id,
    path: milestone.path,
    rewardType: milestone.reward.reward_type,
    itemId: milestone.reward.item_id,
    itemName: milestone.reward.item_name,
    itemDescription: milestone.reward.item_description,
    annualStipend: milestone.reward.annual_stipend,
    passiveBonus: milestone.reward.passive_bonus,
    unlockedYear: state.currentYear,
    unlockedJobTitle: currentJob?.title ?? 'High Command',
  };

  const unlockedMilestoneIds = Array.from(
    new Set([...(state.unlockedMilestoneIds ?? []), milestone.id])
  );
  const ownedUniqueGear = [
    ...(state.ownedUniqueGear ?? []).filter((g) => g.itemId !== unlockedItem.itemId),
    unlockedItem,
  ];

  const entry: ChronicleEntry = {
    id: makeLogId('cms', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Career Honor: ${milestone.title}`,
    body: `${choice.outcome_text} Unlocked ${unlockedItem.itemName} (${milestone.reward.passive_bonus.summary}).${grantedShipNote}`,
  };

  return {
    success: true,
    unlockedItem,
    message: `Unlocked ${unlockedItem.itemName}!${grantedShipNote}`,
    state: {
      ...state,
      stats: updatedVitals.stats,
      statProgress: updatedVitals.statProgress,
      forceLevel: updatedVitals.forceLevel,
      forceAlignment: updatedVitals.forceAlignment,
      factionRep: nextRep,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      ownedStarshipIds,
      unlockedMilestoneIds,
      ownedUniqueGear,
      pendingCareerMilestoneId: null,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function canDefectToFaction(
  state: CharacterState,
  targetFactionId: string,
  catalog: GameCatalog
): EligibilityResult {
  catalog=catalogForCharacter(catalog,state);
  const reasons: string[] = [];
  if(isScenarioCurrentJob(state))reasons.push('Leave the scenario office before changing allegiance.');
  if (state.alive&&!state.prison&&(lifeDecisionBusy(state)||state.pendingProceduralEvent)) reasons.push('Resolve the current decision first');
  if(readAllegianceReview(state.allegianceReview,state)?.year===state.currentYear) reasons.push('You already reviewed your allegiance this year');
  if (!state.alive) reasons.push('Character is no longer living');
  if (state.prison) reasons.push('Cannot defect while incarcerated');
  if (state.factionId === targetFactionId) reasons.push('Already aligned with this faction');

  if (state.age<18&&quoteServiceExit(state,catalog)) reasons.push('Assigned service can only be left at age 18+');
  if (state.age < MIN_DEFECTION_AGE) {
    reasons.push(`Requires Age ${MIN_DEFECTION_AGE}+ to pledge or defect independently`);
  }

  const currentFaction = getFactionById(catalog, state.factionId);
  const targetFaction = getFactionById(catalog, targetFactionId);
  if (!currentFaction || !targetFaction) {
    return { eligible: false, reasons: ['Unknown faction'] };
  }

  if(state.world?.collapsed.includes(targetFactionId)&&targetFactionId!=='independent_civilian')reasons.push('This political institution has dissolved');
  if (!targetFaction.eras.includes(state.eraId)) {
    reasons.push('Faction is not active in the current era');
  }
  if (!currentFaction.can_defect_to.includes(targetFactionId)) {
    reasons.push(
      `Direct defection from ${currentFaction.shortName} to ${targetFaction.shortName} is not permitted`
    );
  }

  const targetRep = state.factionRep[targetFactionId] ?? 0;
  if (targetFactionId !== 'independent_civilian' && targetRep < currentFaction.defectionRules.minRepRequired) {
    reasons.push(
      `Need at least ${currentFaction.defectionRules.minRepRequired} standing with ${targetFaction.shortName}`
    );
  }

  return { eligible: reasons.length === 0, reasons };
}

export type AllegianceTicket={owner:string;route:string;year:number;fromFactionId:string;targetFactionId:string;signature:string};
export function quoteAllegianceChange(state:CharacterState,targetFactionId:string,raw:GameCatalog){
 const catalog=catalogForCharacter(raw,state),check=canDefectToFaction(state,targetFactionId,catalog), old=getFactionById(catalog,state.factionId), next=getFactionById(catalog,targetFactionId);
 const job=getJobById(catalog,state.currentJobId,state),office=state.electionState?.heldOffice;
 const officeExit=!!office&&office.factionId===state.factionId&&targetFactionId!==state.factionId;
 const linkedOfficeJob=officeExit&&!!state.currentJobId&&(state.currentJobId===office?.linkedJobId||isElectedOfficeJobId(state.currentJobId));
 const closesJob=linkedOfficeJob||!!job&&!!next&&targetFactionId!==state.factionId&&(job.civilianInstitution?next.rivals.includes(job.faction):job.faction===state.factionId);
 const serviceExit=targetFactionId===state.factionId?null:quoteServiceExit(state,catalog);
 const previous=readAllegianceReview(state.allegianceReview,state);
 const canReconcile=check.eligible&&!!previous&&(previous.choice==='change'||previous.choice==='reconcile'||previous.choice==='commission')&&previous.fromFactionId===targetFactionId&&targetFactionId!=='independent_civilian';
 const reviewEligible=state.alive&&!state.prison&&state.age>=MIN_DEFECTION_AGE&&!lifeDecisionBusy(state)&&!state.pendingProceduralEvent&&!!old&&!!next&&next.eras.includes(state.eraId)&&readAllegianceReview(state.allegianceReview,state)?.year!==state.currentYear;
 const ticket:AllegianceTicket={owner:state.id,route:state.timeline?.id??state.id,year:state.currentYear,fromFactionId:state.factionId,targetFactionId,signature:JSON.stringify([state.age,state.eraId,state.currentPlanetId,state.currentJobId,state.careerNetwork?.active?.id,state.careerHistory.at(-1),state.credits,state.factionRep[state.factionId],state.factionRep[targetFactionId],state.galactic_heat,state.stats.health,state.serviceObligation,office?.linkedJobId,office?.factionId,state.electionState?.activeCampaign?.id,serviceExit,closesJob,officeExit,reviewEligible,canReconcile,old?.defectionRules.repPenaltyToOld,old?.defectionRules.desertionRisk,check.reasons])};
 return {...check,ticket,reviewEligible,canReconcile,serviceExit,closesJob,officeExit,oldFactionPenalty:old&&old.id!=='independent_civilian'&&targetFactionId!==state.factionId?old.defectionRules.repPenaltyToOld:0,jobTitle:job?.title??(linkedOfficeJob?office?.officeTitle:undefined),officeTitle:office?.officeTitle};
}
export function resolveAllegianceReview(state:CharacterState,catalog:GameCatalog,ticket:AllegianceTicket,choice:AllegianceReviewChoice,rng:RngFn=replayActionRng(state,'allegiance:'+ticket?.targetFactionId)):{state:CharacterState;success:boolean;message:string}{
 const q=quoteAllegianceChange(state,ticket?.targetFactionId,catalog);
 if(!ticket||JSON.stringify(q.ticket)!==JSON.stringify(ticket)||!q.reviewEligible||!['remain','reconsider','change','reconcile'].includes(choice))return {state,success:false,message:'Allegiance review has changed or is unavailable. Review the current options.'};
 if(choice==='change')return defectToFaction(state,ticket.targetFactionId,catalog,rng);
 if(choice==='reconcile'){
  if(!q.canReconcile)return {state,success:false,message:'No documented former affiliation is available for this reconciliation.'};
  const r=defectToFaction(state,ticket.targetFactionId,catalog,rng);
  return r.success&&r.state.allegianceReview?{...r,state:{...r.state,allegianceReview:{...r.state.allegianceReview,choice:'reconcile'}}}:r;
 }
 const message=choice==='remain'?'You chose to keep your present affiliation. No rank or standing changed.':'You took time to reconsider your affiliation. No membership or standing changed.';
 return {success:true,message,state:{...state,allegianceReview:{version:1,owner:state.id,route:ticket.route,year:state.currentYear,eraId:state.eraId,fromFactionId:state.factionId,targetFactionId:ticket.targetFactionId,choice,jobId:state.currentJobId,closedJob:false,closedOffice:false,releaseCredits:0},chronicle:prependChronicle({id:makeLogId('allegiance_review',state.currentYear,state.age,state.chronicle.length+1),year:state.currentYear,age:state.age,type:'faction',title:'Personal allegiance review',body:message},state.chronicle)}};
}

export function defectToFaction(
  state: CharacterState,
  targetFactionId: string,
  catalog: GameCatalog,
  rng: RngFn = replayActionRng(state,'allegiance:'+targetFactionId)
): { state: CharacterState; success: boolean; message: string } {
  catalog=catalogForCharacter(catalog,state);
  const quote=quoteAllegianceChange(state,targetFactionId,catalog);
  const check = canDefectToFaction(state, targetFactionId, catalog);
  if (!check.eligible) {
    return { state, success: false, message: check.reasons[0] ?? 'Cannot defect.' };
  }

  const oldFaction = getFactionById(catalog, state.factionId)!;
  const newFaction = getFactionById(catalog, targetFactionId)!;

  const nextRep = { ...state.factionRep };
  if(oldFaction.id!=='independent_civilian') nextRep[oldFaction.id] = clamp((nextRep[oldFaction.id] ?? 0) - quote.oldFactionPenalty,-100,100);
  // Membership is not reputation. Earn standing through the existing actions; no automatic +18 or minimum floor.

  let health = state.stats.health;
  let incidentNote = '';
  if (quote.serviceExit&&oldFaction.id!=='independent_civilian'&&rng() < oldFaction.defectionRules.desertionRisk) {
    const dmg = 10 + Math.floor(rng() * 14);
    health = Math.min(health,clamp(health - dmg, 5, 100));
    const actualDamage=state.stats.health-health;
    incidentNote = actualDamage>0?` The stress of leaving assigned service cost ${actualDamage} Health. No journey was recorded.`:` Leaving assigned service caused stress but no further Health loss. No journey was recorded.`;
  }

  let currentJobId = state.currentJobId;
  let yearsInCurrentJob = state.yearsInCurrentJob;
  let careerHistory = state.careerHistory;
  const activeJob = getJobById(catalog, state.currentJobId, state);
  if (activeJob && (activeJob.civilianInstitution ? newFaction.rivals.includes(activeJob.faction) : activeJob.faction === oldFaction.id)) {
    currentJobId = null;
    yearsInCurrentJob = 0;
    careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
  }

  const ripples = applyDefectionRelationshipRipples(state, oldFaction, newFaction);

  const entry: ChronicleEntry = {
    id: makeLogId('defect', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title: newFaction.id === 'independent_civilian' ? 'Became unaligned' : `Allegiance Shifted to ${newFaction.name}`,
    body: newFaction.id === 'independent_civilian' ? `Left ${oldFaction.name} and chose no political allegiance.${incidentNote}${ripples.rippleNote}` : `Severed ties with ${oldFaction.name} and pledged allegiance to ${newFaction.name}.${incidentNote}${ripples.rippleNote}`,
  };

  const defectThread: DivergenceThreadId =
    newFaction.id === 'jedi_order'
      ? 'order_survival'
      : newFaction.id === 'sith_empire'
        ? 'sith_ascendancy'
        : newFaction.id === 'eternal_alliance'
          ? 'force_mysticism'
          : newFaction.id === 'mandalorians'
            ? 'beskar_ascendancy'
            : newFaction.id === 'chiss_ascendancy'
              ? 'unknown_regions'
              : newFaction.id === 'corporate_sector_authority'
                ? 'corporate_hegemony'
                : newFaction.id === 'cis_separatists'
                  ? 'droid_liberation'
                  : newFaction.id === 'galactic_empire' || newFaction.id === 'first_order'
                    ? 'imperial_doctrine'
                    : newFaction.id === 'hutt_cartel' ||
                        newFaction.id === 'crimson_dawn' ||
                        newFaction.id === 'pyke_syndicate' ||
                        newFaction.id === 'black_sun'
                      ? 'syndicate_dominance'
                      : newFaction.id === 'rebel_alliance' ||
                          newFaction.id === 'resistance' ||
                          newFaction.id === 'separatist_alliance'
                        ? 'rim_independence'
                        : 'diplomatic_reform';

  const prevElection = ensureElectionState(state);
  const losingElectedOffice = Boolean(
    prevElection.heldOffice && prevElection.heldOffice.factionId === oldFaction.id
  );
  if (
    losingElectedOffice &&
    currentJobId &&
    (currentJobId === prevElection.heldOffice?.linkedJobId || isElectedOfficeJobId(currentJobId))
  ) {
    careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
    currentJobId = null;
    yearsInCurrentJob = 0;
  }
  const nextElectionState =
    (prevElection.activeCampaign && prevElection.activeCampaign.factionId === oldFaction.id) ||
    losingElectedOffice
      ? {
          ...prevElection,
          activeCampaign:
            prevElection.activeCampaign?.factionId === oldFaction.id
              ? null
              : prevElection.activeCampaign,
          heldOffice: losingElectedOffice ? null : prevElection.heldOffice,
        }
      : prevElection;

  const closedJob=state.currentJobId!==currentJobId;
  let defectedState: CharacterState = {
    ...state,
    factionId: newFaction.id,
    factionRep: nextRep,
    stats: { ...state.stats, health },
    currentJobId,
    yearsInCurrentJob,
    careerHistory,
    ...(closedJob?{promotionMerit:0,apexPromotionProof:undefined,politicalPromotionBoost:0,pendingPromotionOffer:null}:{}),
    electionState: nextElectionState,
    relationships: ripples.relationships,
    expansionState: ripples.expansionState,
    chronicle: prependChronicle(entry, state.chronicle),
  };

  // Ordinary personal affiliation is not a sovereign decree. The relevant
  // institutional pressure is recorded only for an actual active appointment.
  if(closedJob&&activeJob&&!activeJob.civilianInstitution&&oldFaction.id!=='independent_civilian'&&actualCareerStation(state,catalog))defectedState=recordDivergenceInput(defectedState,{
    source:'event',threadId:defectThread,pressureDelta:3,divergenceDelta:0,
    summary:`${state.name} left an active ${oldFaction.name} appointment.`,planetId:state.currentPlanetId,factionId:oldFaction.id,
  },catalog);
  defectedState=applyDefectionSocialMemory(defectedState,ripples);
  if(closedJob)defectedState=clearCareerAppointment(defectedState);
  const businessSettled=settleBusinessCareerExit(state,defectedState,catalog);
  defectedState=settleServiceExit(state,businessSettled,catalog);
  defectedState={...defectedState,allegianceReview:{version:1,owner:state.id,route:state.timeline?.id??state.id,year:state.currentYear,eraId:state.eraId,fromFactionId:oldFaction.id,targetFactionId:newFaction.id,choice:'change',jobId:state.currentJobId,closedJob,closedOffice:losingElectedOffice,releaseCredits:businessSettled.credits-defectedState.credits}};

  return {
    success: true,
    message: `${newFaction.id === 'independent_civilian' ? 'You are now unaligned.' : 'Defected to '+newFaction.shortName+'.'}${incidentNote}${ripples.rippleNote}`,
    state: defectedState,
  };
}
