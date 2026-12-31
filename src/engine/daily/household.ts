import {lifeDecisionBusy} from '../lifeAvailability';
import {historyFor} from '../sharedLife';
import {planetIdentity} from '../planetIdentity';
import { physicalMeetingLock } from '../personal/relationships';
import { romanceReady } from '../people/personality';
import type { RngFn } from '../enginePrimitives';
import { afterInteraction } from '../sharedLife';
import { clampInteger as clamp } from '../limits';
import { generateInLawsForSpouse } from '../livingGalaxyOverhaul';
import { enforceAttributeHardCaps } from '../statGrowth';
import {
  getActiveLivingSpouse,
  isAdultCompanion,
  isKinIneligibleForRomance,
  isLivingSpouseRelationship,
  syncDeepLifeMilestones,
} from '../deepLifeEngine';
import type { CharacterState, GameCatalog, RelationshipRecord, WeddingStyleId } from '../types';
import { getHousingTierById } from '../everydayLife';
import {
  AGE_GATES,
  checkMeetNeighborAccess,
  checkPlanetaryDateAccess,
  checkRoommateAccess,
} from '../ageAndRoleGates';
import { makeChronicle } from '../chronicle/entries';
import {
  ROOMMATE_RENT_DISCOUNT_RATIO,
  MEET_NEIGHBOR_COST,
  ROOMMATE_ELIGIBLE_HOUSING,
  WEDDING_STYLE_OPTIONS,
  isParentRel,
  applyFactionRepDelta,
  ensureDailyLifeState,
  resolveCurrentPlanet,
  localActivityLocationLock,
  getPlanetLivingProfile,
  getPlanetaryLivingAlmanac,
} from './almanac';

export function meetLocalNeighbor(
  state: CharacterState,
  catalog?: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot meet local neighbors right now.' };
  }
  const neighborGate = checkMeetNeighborAccess(state.age);
  if (!neighborGate.allowed) {
    return { state, success: false, message: neighborGate.reason! };
  }
  const daily = ensureDailyLifeState(state);
  if (daily.lastNeighborYear === state.currentYear) {
    return { state, success: false, message: 'You already made a new neighborhood acquaintance this year.' };
  }
  const locationLock=localActivityLocationLock(state,catalog);
  if(locationLock)return {state,success:false,message:locationLock};
  const planet = resolveCurrentPlanet(state, catalog);
  if(planet&&planetIdentity(planet).isolated)return {state,success:false,message:'No open neighborhood programme at this isolated station.'};
  const almanac = getPlanetaryLivingAlmanac(state, catalog);
  const profile = getPlanetLivingProfile(planet, catalog);

  const existingNames = new Set(state.relationships.map((r) => r.name.toLowerCase()));
  const candidates = profile.neighborNames.filter(
    (n) => !existingNames.has(n.name.toLowerCase())
  );
  const picked =
    candidates.length > 0
      ? candidates[Math.floor(rng() * candidates.length) % candidates.length]
      : {
          name: `${profile.neighborNames[0]?.name.split(' ')[0] ?? 'Renn'} ${['Korr', 'Vane', 'Solis', 'Tane'][Math.floor(rng() * 4) % 4]}`,
          occupation: profile.neighborNames[0]?.occupation ?? 'Local Resident',
          species: profile.neighborNames[0]?.species ?? 'Human',
        };

  const isChildFriend = state.age < AGE_GATES.ADULT_ROUTINES;
  const cost = MEET_NEIGHBOR_COST;
  if (state.credits < cost) {
    return {
      state,
      success: false,
      message: `Need ${cost} cr to grab caf and meet locals at ${almanac.cantinaName}.`,
    };
  }

  const newRel: RelationshipRecord = {
    id: `neighbor_${almanac.planetId}_${state.currentYear}_${state.relationships.length + 1}`,
    name: picked.name,
    role: isChildFriend ? 'Neighborhood Friend' : `Neighbor · ${picked.occupation}`,
    species: picked.species,
    age:isChildFriend?state.age:Math.max(18,Math.min(50,state.age)),
    affinity: 52,
    currentPlanetId: almanac.planetId,
    currentHomeworld: almanac.planetName,
  };

  const body = isChildFriend
    ? `Shared snacks and made friends with ${picked.name} (${picked.species} neighborhood peer) at the local courtyard plaza on ${almanac.planetName} (-${cost} cr).`
    : `Met ${picked.name} (${picked.species} ${picked.occupation}) over caf at ${almanac.cantinaName} on ${almanac.planetName} (-${cost} cr). You swapped comm-codes and neighborhood tips.`;

  return {
    state: enforceAttributeHardCaps({
      ...state,
      credits: state.credits - cost,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + 3, 0, 100),
      },
      relationships: [...state.relationships, newRel],
      dailyLife: {
        ...daily,
        lastNeighborYear: state.currentYear,
      },
      chronicle: [
        makeChronicle(state, 'neighbor', 'life', `New Neighbor on ${almanac.planetName}`, body),
        ...state.chronicle,
      ],
    }),
    success: true,
    message: body,
  };
}

export function toggleRoommate(
  state: CharacterState,
  relationshipId: string,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison||lifeDecisionBusy(state)) {
    return { state, success: false, message: 'Cannot change living arrangements right now.' };
  }
  const roommateGate = checkRoommateAccess(state.age);
  if (!roommateGate.allowed) {
    return { state, success: false, message: roommateGate.reason! };
  }
  const daily = ensureDailyLifeState(state);
  const rel = state.relationships.find((r) => r.id === relationshipId);
  if (!rel || rel.isChild || isParentRel(rel) || !isAdultCompanion(rel)) {
    return { state, success: false, message: 'Select an eligible friend or neighbor to share quarters.' };
  }

  const locationLock=localActivityLocationLock(state,catalog);
  if(locationLock)return {state,success:false,message:locationLock};
  const isSpouse = isLivingSpouseRelationship(rel);
  const samePlanet = !!rel.currentPlanetId&&rel.currentPlanetId === state.currentPlanetId;

  if (daily.roommateRelationshipId === relationshipId) {
    const msg = isSpouse
      ? `${rel.name} arranged separate quarters for now. You are back to paying full housing upkeep.`
      : `${rel.name} packed up their speeder trunk and moved into their own place. You are back to paying full housing upkeep.`;
    return {
      state: {
        ...state,
        dailyLife: {
          ...daily,
          roommateRelationshipId: null,
        },
        chronicle: [
          makeChronicle(state, 'roommate_end', 'life', 'Roommate Moved Out', msg),
          ...state.chronicle,
        ],
      },
      success: true,
      message: msg,
    };
  }

  if(historyFor(state,rel).estranged)return {state,success:false,message:'This relationship needs reconciliation before sharing quarters.'};
  if (!isSpouse && rel.affinity < 50) {
    return {
      state,
      success: false,
      message: `Build at least 50% bond with ${rel.name} before inviting them to move in.`,
    };
  }
  if (!samePlanet) {
    return {
      state,
      success: false,
      message: `${rel.name} currently lives on ${rel.currentHomeworld ?? rel.currentPlanetId ?? 'an unconfirmed world'}. Arrange lawful travel before sharing quarters.`,
    };
  }

  const tier = getHousingTierById(state.realEstate?.accommodationTier??state.housingTierId);
  const almanac = getPlanetaryLivingAlmanac(state, catalog);
  const savings = ROOMMATE_ELIGIBLE_HOUSING.has(tier.id)
    ? Math.round(tier.annualCost * ROOMMATE_RENT_DISCOUNT_RATIO)
    : 0;

  const msg = isSpouse
    ? savings > 0
      ? `Your spouse ${rel.name} moved into your ${tier.name} on ${almanac.planetName}! Sharing quarters saves ${savings.toLocaleString()} cr/yr.`
      : `Your spouse ${rel.name} moved into your ${tier.name} on ${almanac.planetName} to share a home together.`
    : savings > 0
      ? `${rel.name} moved into your ${tier.name} on ${almanac.planetName}! Splitting utilities and rent saves ${savings.toLocaleString()} cr/yr.`
      : `${rel.name} moved into your ${tier.name} on ${almanac.planetName} as a housemate, bringing lively company home.`;

  return {
    state: {
      ...state,
      relationships: state.relationships.map((r) =>
        r.id === relationshipId
          ? {
              ...r,
              affinity: clamp(r.affinity + 6, 0, 100),

            }
          : r
      ),
      dailyLife: {
        ...daily,
        roommateRelationshipId: relationshipId,
      },
      chronicle: [
        makeChronicle(
          state,
          'roommate_join',
          'life',
          isSpouse ? `Shared Quarters: ${rel.name}` : `New Roommate: ${rel.name}`,
          msg
        ),
        ...state.chronicle,
      ],
    },
    success: true,
    message: msg,
  };
}

export function goOnPlanetaryDate(
  state: CharacterState,
  relationshipId: string,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot go on a date right now.' };
  }
  const locationLock=localActivityLocationLock(state,catalog);
  if(locationLock)return {state,success:false,message:locationLock};
  const dateGate = checkPlanetaryDateAccess(state.age);
  if (!dateGate.allowed) {
    return { state, success: false, message: dateGate.reason! };
  }
  const rel = state.relationships.find((r) => r.id === relationshipId);
  if (!rel || !isAdultCompanion(rel) || isKinIneligibleForRomance(rel)) {
    return { state, success: false, message: 'Select a friend, partner, or spouse for an outing.' };
  }
  const meetingLock = physicalMeetingLock(state,rel);
  if (meetingLock) return {state,success:false,message:meetingLock};
  if(!isLivingSpouseRelationship(rel)&&rel.role!=='Partner'&&(!romanceReady(state,rel)||state.relationships.some(r=>r.id!==rel.id&&r.alive!==false&&(r.role==='Partner'||isLivingSpouseRelationship(r)))))return {state,success:false,message:rel.name+' is not available for a romantic date. You can still spend time together as friends.'};
  const daily = ensureDailyLifeState(state);
  if (daily.lastDateYear === state.currentYear) {
    return { state, success: false, message: 'You already planned a signature planetary date this year.' };
  }

  const almanac = getPlanetaryLivingAlmanac(state, catalog);
  const spot = almanac.dateSpot;
  if (state.credits < spot.cost) {
    return { state, success: false, message: `Need ${spot.cost} cr for ${spot.title}.` };
  }

  const nextAffinity = clamp(rel.affinity + 12, 0, 100);
  const promotedToPartner =
    !rel.married &&
    nextAffinity >= 72 &&
    !/partner|spouse/i.test(rel.role);

  const nextRole = promotedToPartner ? 'Partner' : rel.role;
  const body = `Took ${rel.name} to ${spot.title} on ${almanac.planetName}—${spot.description} (-${spot.cost} cr, +12 Bond, +8 Morale${
    promotedToPartner ? `, ${rel.name} is now your Partner` : ''
  }).`;

  return {
    state: {
      ...state,
      credits: state.credits - spot.cost,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + 8, 0, 100),
      },
      relationships: state.relationships.map((r) =>
        r.id === relationshipId
          ? afterInteraction(state, { ...r, affinity: nextAffinity, role: nextRole }, 'date', body)
          : r
      ),
      dailyLife: {
        ...daily,
        lastDateYear: state.currentYear,
      },
      chronicle: [
        makeChronicle(state, 'planet_date', 'life', `Evening Out: ${spot.title}`, body),
        ...state.chronicle,
      ],
    },
    success: true,
    message: body,
  };
}

export function hostCulturalWedding(
  state: CharacterState,
  relationshipId: string,
  styleId: WeddingStyleId,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot host a wedding ceremony while detained.' };
  }
  if (state.age < 18) {
    return { state, success: false, message: 'Must be at least Age 18 to host a wedding ceremony.' };
  }
  const locationLock=localActivityLocationLock(state,catalog);
  if(locationLock)return {state,success:false,message:locationLock};
  const rel = state.relationships.find((r) => r.id === relationshipId);
  if (!rel || !isAdultCompanion(rel) || isKinIneligibleForRomance(rel)) {
    return { state, success: false, message: 'Select an eligible partner or spouse.' };
  }
  const meetingLock = physicalMeetingLock(state,rel);
  if (meetingLock) return {state,success:false,message:meetingLock};
  if(!rel.married&&(!romanceReady(state,rel)||state.relationships.some(r=>r.id!==rel.id&&r.alive!==false&&r.role==='Partner')))return {state,success:false,message:rel.name+' is not available for this wedding.'};
  const activeSpouse = getActiveLivingSpouse(state);
  if (!rel.married && activeSpouse && activeSpouse.id !== relationshipId) {
    return {
      state,
      success: false,
      message: `You are already married to ${activeSpouse.name}. Divorce first before celebrating a wedding with another partner.`,
    };
  }
  if (!rel.married && rel.affinity < 75) {
    return {
      state,
      success: false,
      message: `Reach at least 75% bond with ${rel.name} before celebrating your wedding.`,
    };
  }
  const style = WEDDING_STYLE_OPTIONS.find((s) => s.id === styleId);
  if (!style) {
    return { state, success: false, message: 'Wedding style not found.' };
  }
  if (state.credits < style.cost) {
    return { state, success: false, message: `Need ${style.cost.toLocaleString()} cr for ${style.name}.` };
  }

  const daily = ensureDailyLifeState(state);
  const almanac = getPlanetaryLivingAlmanac(state, catalog);
  const tradition = almanac.weddingTradition;
  const isRenewal = Boolean(rel.married);

  const guests=state.relationships.filter(r=>r.id!==relationshipId&&r.alive!==false&&!r.detained&&!!r.currentPlanetId&&r.currentPlanetId===state.currentPlanetId).slice(0,4);
  const guestIds=new Set(guests.map(r=>r.id));
  const guestNames=guests.map(r=>r.name);
  const guestLine =
    guestNames.length > 0
      ? ` Guests including ${guestNames.join(', ')} raised their glasses in celebration.`
      : '';

  const headline = isRenewal
    ? `Vow Renewal: ${tradition.name} on ${almanac.planetName}`
    : `Wedding Ceremony: ${tradition.name} on ${almanac.planetName}`;
  const body = `You and ${rel.name} celebrated a ${style.name} following ${almanac.planetName}'s ${tradition.name}: "${tradition.vowSnippet}"${guestLine} (-${style.cost.toLocaleString()} cr, +${style.moraleDelta} Morale, +${style.repDelta} Rep).`;

  const nextRelationships = state.relationships.map((r) => {
    if (r.id === relationshipId) {
      return afterInteraction(state, {
        ...r,
        married: true,
        role: 'Spouse',
        alive: true,
        affinity: clamp(r.affinity + style.affinityDelta, 0, 100),
      }, 'wedding', body);
    }
    if (guestIds.has(r.id)) {
      return { ...r, affinity: clamp(r.affinity + 4, 0, 100) };
    }
    return r;
  });
  if (!isRenewal) {
    const marriedRel = nextRelationships.find((r) => r.id === relationshipId);
    if (marriedRel) {
      const inLaws = generateInLawsForSpouse({ ...state, relationships: nextRelationships }, marriedRel);
      if (inLaws.length > 0) nextRelationships.push(...inLaws);
    }
  }

  const updated = syncDeepLifeMilestones({
    ...state,
    credits: state.credits - style.cost,
    factionRep: applyFactionRepDelta(state.factionRep, state.factionId, style.repDelta),
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + style.moraleDelta, 0, 100),
    },
    relationships: nextRelationships,
    dailyLife: {
      ...daily,
      weddingHistory: [
        ...daily.weddingHistory,
        {
          year: state.currentYear,
          partnerName: rel.name,
          planetName: almanac.planetName,
          traditionName: tradition.name,
          styleId,
        },
      ],
    },
    chronicle: [
      makeChronicle(state, 'cultural_wedding', 'milestone', headline, body),
      ...state.chronicle,
    ],
  });

  return {
    state: updated,
    success: true,
    message: body,
  };
}
