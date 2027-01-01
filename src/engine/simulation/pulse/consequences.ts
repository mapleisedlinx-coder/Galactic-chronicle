import { settleBusinessCareerExit } from '../../businessExit';
import { getBusinessTierFromJobId, syncBusinessEmpireOnJobChange } from '../../businessEmpire';
import { romanceReady } from '../../people/personality';
import { afterInteraction } from '../../sharedLife';
import { isLivingSpouseRelationship, isAdultCompanion } from '../../personal/relationships';
import { isJobAgeEligible } from '../../ageAndRoleGates';
import { ADULT_AGE } from '../../enginePrimitives';
import { prependChronicle } from '../../chronicle/entries';
import { canInvite, eligibleAdult } from '../../closeTies';
import { clampInteger as clamp } from '../../limits';
import { MIN_MARRIAGE_AGE, closeCurrentCareerEntry, extractDynastySurname, makeLogId } from '../../enginePrimitives';
import type { RngFn } from '../../enginePrimitives';
import { checkJobEligibility } from '../employment';
import { isOrganicPromotionTarget,organicOfferTarget } from './career';
import {recordCareerPromotion} from '../../careerNetwork';
import type { CharacterState, GameCatalog, RelationshipRecord } from '../../types';
import { makeUniqueNpcName } from './choices';

/**
 * 6. POST-CHOICE RESOLVER FOR LIVING PULSE EVENTS
 * Executes actual career promotions, workplace rivalries, romantic sparks, weddings, and newborn heirs!
 */
export function applyLivingPulsePostChoice(
  state: CharacterState,
  eventId: string,
  choiceId: string,
  checkPassed: boolean,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): CharacterState {
  if (!state.alive) return state;

  // A. Organic Career Entry or Promotion Acceptance
  if (
    (eventId.startsWith('living_career_promo__') &&
      (choiceId === 'lp_promo_accept' || choiceId === 'lp_promo_negotiate')) ||
    (eventId.startsWith('living_career_entry__') && choiceId === 'lp_entry_accept')
  ) {
    const targetJob = organicOfferTarget(state,eventId,catalog);
    if (state.age < ADULT_AGE || !targetJob || targetJob.rankTier >= 15 || !isJobAgeEligible(state.age,targetJob)) return state;
    const isEntry = eventId.startsWith('living_career_entry__');
    const companyTier=getBusinessTierFromJobId(targetJob.id);
    const activeCompanyTier=getBusinessTierFromJobId(state.currentJobId);
    // Founder promotions are earned through their own company, not an office
    // event. Recruiters must use the exact same real entry gates as the registry.
    if (companyTier || activeCompanyTier) return state;
    if (isEntry && (state.currentJobId || !checkJobEligibility(state,targetJob,catalog).eligible)) return state;
    if (!isEntry && !isOrganicPromotionTarget(state,targetJob.id,catalog)) return state;

    if (!checkPassed) {
      // Failed stat check on promotion review still awards +15 merit encouragement
      return {
        ...state,
        promotionMerit: clamp((state.promotionMerit ?? 0) + 15, 0, 100),
      };
    }

    const closedHistory = closeCurrentCareerEntry(state.careerHistory, state.currentYear);
    const nextHistory = [
      ...closedHistory,
      {
        jobId: targetJob.id,
        title: targetJob.title,
        factionId: targetJob.faction,
        rankTier: targetJob.rankTier,
        startYear: state.currentYear,
        endYear: null,
        yearsServed: 0,
        promoted: eventId.startsWith('living_career_promo__'),
      },
    ];

    const updatedRels = state.relationships.map((r) =>
      r.alive !== false && r.role === 'Boss'
        ? { ...r, affinity: clamp(r.affinity + 8, 0, 100) }
        : r
    );

    const next=syncBusinessEmpireOnJobChange(settleBusinessCareerExit(state,{
      ...state,
      currentJobId: targetJob.id,
      yearsInCurrentJob: 0,
      promotionMerit: 10,
      apexPromotionProof: undefined,
      highestRankTier: Math.max(state.highestRankTier ?? 1, targetJob.rankTier),
      careerHistory: nextHistory,
      relationships: updatedRels,
      chronicle: prependChronicle({
          id: makeLogId('lp_promoted', state.currentYear, state.age, state.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: 'career' as const,
          title: eventId.startsWith('living_career_promo__')
            ? `Promoted to ${targetJob.title} (Tier ${targetJob.rankTier})`
            : `Hired as ${targetJob.title}`,
          body: `Your career climbs to ${targetJob.title} at ${targetJob.salary.toLocaleString()} cr/yr.`,
        }, state.chronicle),
    },catalog),catalog);
    return isEntry?next:recordCareerPromotion(state,next,catalog,targetJob);
  }

  // B. Workplace Drama Resolution
  if (eventId.startsWith('living_career_drama__') && state.age >= ADULT_AGE) {
    const targetId = decodeURIComponent(eventId.split('__')[1] ?? '');
    if (choiceId === 'lp_drama_expose' && checkPassed) {
      return {
        ...state,
        promotionMerit: clamp((state.promotionMerit ?? 0) + 22, 0, 100),
        relationships: state.relationships.map((r) =>
          r.id === targetId ? { ...r, role: 'Rival', affinity: 18 } : r
        ),
      };
    }
    if (choiceId === 'lp_drama_confront' && checkPassed) {
      return {
        ...state,
        promotionMerit: clamp((state.promotionMerit ?? 0) + 12, 0, 100),
        relationships: state.relationships.map((r) =>
          r.id === targetId ? { ...r, affinity: clamp(r.affinity + 8, 0, 100) } : r
        ),
      };
    }
    return {
      ...state,
      promotionMerit: clamp((state.promotionMerit ?? 0) + 6, 0, 100),
    };
  }

  // Match the original full ID. Underscores survive encodeURIComponent,
  // so splitting on "__" can select the wrong person in imported saves.
  if (eventId.startsWith('living_romance_')) {
    const spark = eventId.startsWith('living_romance_spark__');
    const prefix = spark ? 'living_romance_spark__' : 'living_romance_marry__';
    const person = state.relationships.find(r =>
      eventId === prefix + encodeURIComponent(r.id) + '__' + state.currentYear);
    if (!person || !checkPassed || state.prison || state.age < MIN_MARRIAGE_AGE || !eligibleAdult(person)) return state;
    let changed: RelationshipRecord;
    if (spark) {
      if (!canInvite(state, person) || person.friendsOnlyWith === state.id) return state;
      if (choiceId === 'lp_spark_friends') changed = { ...person, friendsOnlyWith: state.id };
      else if (choiceId === 'lp_spark_yes') changed = { ...person, role: 'Partner', affinity: clamp(person.affinity + 18, 0, 100) };
      else return state;
    } else {
      if (person.role !== 'Partner' || !romanceReady(state,person) || !['lp_marry_yes', 'lp_marry_elopement'].includes(choiceId) ||
          state.relationships.some(isLivingSpouseRelationship)) return state;
      changed = { ...person, role: 'Spouse', married: true, affinity: clamp(person.affinity + 15, 0, 100) };
    }
    return { ...state, relationships: state.relationships.map(r => r === person ? afterInteraction(state,changed,choiceId==='lp_spark_friends'?'boundary':spark?'court':'wedding',choiceId==='lp_spark_friends'?'You chose friendship.':spark?'You mutually chose to begin a relationship.':'You exchanged vows.') : r) };
  }

  // E. Welcome Newborn Child
  if (eventId.startsWith('living_family_child__') && choiceId === 'lp_child_welcome' && state.age >= MIN_MARRIAGE_AGE) {
    if (!checkPassed||state.prison||state.age<22||state.age>44||!state.relationships.some(r=>isLivingSpouseRelationship(r)&&isAdultCompanion(r))||state.relationships.filter(r=>r.alive!==false&&r.isChild).length>=2)return state;
    const surname = state.dynastyName || extractDynastySurname(state.name);
    const childName = makeUniqueNpcName(state.relationships, rng, surname);
    const childRec: RelationshipRecord = {
      id: `rel_child_${state.currentYear}_${state.relationships.length}`,
      name: childName,
      role: 'Child',
      species: state.speciesName,
      speciesId: state.speciesId,
      affinity: 88,
      age: 0,
      birthYear: state.currentYear,
      isChild: true,
      coParentId: state.relationships.find(isLivingSpouseRelationship)?.id,
      alive: true,
      forceSensitive: Boolean(state.forceSensitive && rng() < 0.65),
      birthPlanetId: state.currentPlanetId,
      birthHomeworld: state.homeworld,
      currentPlanetId: state.currentPlanetId,
      currentHomeworld: state.homeworld,
      loreBio: `Born on ${state.homeworld} in Generation ${(state.generation ?? 1) + 1}.`,
    };
    return {
      ...state,
      relationships: [...state.relationships, childRec],
      chronicle: prependChronicle({
          id: makeLogId('lp_birth', state.currentYear, state.age, state.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: 'milestone' as const,
          title: `Heir Born: ${childName}`,
          body: `${childName} entered the galaxy on ${state.homeworld}—carrying House ${surname} forward!`,
        }, state.chronicle),
    };
  }

  return state;
}
