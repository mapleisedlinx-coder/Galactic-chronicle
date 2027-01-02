import {isScenarioCurrentJob,sovereignAppointment} from './sovereignScenario/model';
import { heldOfficeJurisdictionLock } from './elections/jurisdiction';
import { ADULT_AGE, isChildRelationship } from './enginePrimitives';
import type {
  CharacterState,
  DailyRoutineDef,
  DailyRoutineId,
  EndgameProject,
  EventData,
  JobData,
  ForcePathActionId,
  GameCatalog,
  HobbyTrackDef,
  LoreMasterHearingMode,
  PersonalArcTemplateDef,
  PetTemplate,
} from './types';

// ============================================================================
// CENTRAL LIFE-STAGE & JOB-DUTY GATEKEEPER
// Single source of truth used by both engine validators and UI components.
// ============================================================================

export type LifeStageId = 'infant' | 'child' | 'teen' | 'adult';

export interface LifeStageInfo {
  id: LifeStageId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface GateCheckResult {
  allowed: boolean;
  minAge?: number;
  reason: string | null;
}

export const AGE_GATES = {
  GENTLE_PET: 4,
  PLANETARY_STORYLINE: 18,
  ADULT_LOCAL_LEISURE: 18,
  JEDI_YOUNGLING: 4,
  MEET_NEIGHBOR: 6,
  SCHOOL_STUDY: 6,
  YOUTH_JOURNEY_MAX: 16,
  HOLODRAMA_HOBBY: 6,
  PARENT_STORY_ARC: 8,
  YOUTH_SIDE_HUSTLE: 10,
  JEDI_PADAWAN: 12,
  TINKERING_HOBBY: 12,
  CUSTOM_DROID_WORKSHOP: 14,
  SOLO_TRAVEL: 16,
  STARSHIP_COMMAND: 16,
  INDEPENDENT_HOUSING: 16,
  SWOOP_RACING: 16,
  SURFACE_DISTRICTS: 16,
  GALACTIC_EXCHANGE: 16,
  LICENSED_FREIGHT_CONTRACT: 16,
  ADULT_PERSONAL_ARC: 16,
  ADULT_ROUTINES: 16,
  CREW_LOUNGE: 16,
  FORCE_ORDER_TRIAL: 16,
  SITH_RULE_OF_TWO: 16,
  HIDDEN_PATH_OPS: 16,
  RACING_CIRCUIT: 16,
  BOUNTY_GUILD: 16,
  CELEBRITY_STARDOM: 16,
  ARCHAEOLOGY_EXPEDITION: 16,
  ROOMMATE_SHARING: 18,
  PLANETARY_DATING: 18,
  SABACC_GAMBLING: 18,
  CONTRABAND_SMUGGLING: 18,
  TRADE_CARGO: 18,
  FLEET_COMMAND: 18,
  SHADOW_AUCTION: 18,
  VENUE_EMPIRE: 18,
  COMPANY_MANAGEMENT: 16,
  COMPANY_ADVANCED_MANAGEMENT: 18,
  EXOTIC_CREATURE_TAMING: 18,
  ENDGAME_MEGAPROJECT: 18,
  CREDIT_LAUNDERING: 18,
  CHARITY_ENDOWMENT: 18,
  SENATE_FLOOR_POLITICS: 18,
  SOVEREIGN_DIVERGENCE: 22,
  DYNASTY_HEIR: 18,
  GEAR_FORGE: 14,
  CREW_RECRUIT: 16,
  BOUNTY_HUNT: 16,
  FORCE_DUEL: 16,
  CANTINA_RUMOR: 16,
  HYPERLANE_CONVOY: 16,
  FRONT_LINE_OP: 16,
  PROXY_ESPIONAGE: 18,
  LOCAL_LORE_MASTER: 16,
  ANCESTRAL_ECHOES: 12,
  LEGACY_ORDER: 18,
} as const;

export function getLifeStage(age: number): LifeStageInfo {
  if (age <= 4) {
    return {
      id: 'infant',
      label: 'Infant & Toddler',
      shortLabel: 'Early Childhood',
      description: 'Safe home life with family care, bedtime holo-fables, and household droids.',
    };
  }
  if (age <= 11) {
    return {
      id: 'child',
      label: 'Childhood',
      shortLabel: 'Childhood',
      description: 'Family outings, holo-books, droid play, youth clubs, and early errands at Age 10+.',
    };
  }
  if (age <= 15) {
    return {
      id: 'teen',
      label: 'Youth & Early Teen',
      shortLabel: 'Youth',
      description: 'Academy prep, youth side hustles, garage tinkering, and neighborhood friends.',
    };
  }
  return {
    id: 'adult',
    label: 'Adulthood',
    shortLabel: 'Adult',
    description: 'Independent galactic citizenship, full careers, hyperlane travel, and enterprises.',
  };
}

export function getDefaultRoutineIdForAge(age: number): DailyRoutineId {
  if (age <= 5) return 'family_homestead_care';
  if (age <= 11) return 'youngling_school_rhythm';
  if (age <= 15) return 'youth_club_schedule';
  return 'dawn_commuter';
}

export function isRoutineAllowedForAge(routine: DailyRoutineDef, age: number): boolean {
  const min = routine.minAge ?? 0;
  const max = routine.maxAge ?? 999;
  return age >= min && age <= max;
}

export function checkHobbyAccess(hobby: HobbyTrackDef, age: number): GateCheckResult {
  const fallbackMin =
    hobby.id === 'sabacc_nights'
      ? AGE_GATES.SABACC_GAMBLING
      : hobby.id === 'swoop_racing'
        ? AGE_GATES.SWOOP_RACING
        : hobby.id === 'tinkering'
          ? AGE_GATES.TINKERING_HOBBY
          : AGE_GATES.HOLODRAMA_HOBBY;
  const minAge = hobby.minAge ?? fallbackMin;
  if (age < minAge) {
    return {
      allowed: false,
      minAge,
      reason: `Unlocks at Age ${minAge}+.`,
    };
  }
  return { allowed: true, minAge, reason: null };
}

export function checkSoloTravelAccess(age: number): GateCheckResult {
  if (age < AGE_GATES.SOLO_TRAVEL) {
    return {
      allowed: false,
      minAge: AGE_GATES.SOLO_TRAVEL,
      reason: `Requires Age ${AGE_GATES.SOLO_TRAVEL}+ for solo off-world travel (staying with family on your homeworld).`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.SOLO_TRAVEL, reason: null };
}

export function checkStarshipHomeAccess(state: CharacterState): GateCheckResult {
  if (state.age < AGE_GATES.STARSHIP_COMMAND) {
    return {
      allowed: false,
      minAge: AGE_GATES.STARSHIP_COMMAND,
      reason: `Requires Age ${AGE_GATES.STARSHIP_COMMAND}+ to command starship quarters and hyperlane routes.`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.STARSHIP_COMMAND, reason: null };
}

export function checkIndependentHousingAccess(age: number): GateCheckResult {
  if (age < AGE_GATES.INDEPENDENT_HOUSING) {
    return {
      allowed: false,
      minAge: AGE_GATES.INDEPENDENT_HOUSING,
      reason: `Lives in family quarters until Age ${AGE_GATES.INDEPENDENT_HOUSING}+.`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.INDEPENDENT_HOUSING, reason: null };
}

export function checkMeetNeighborAccess(age: number): GateCheckResult {
  if (age < AGE_GATES.MEET_NEIGHBOR) {
    return {
      allowed: false,
      minAge: AGE_GATES.MEET_NEIGHBOR,
      reason: `Unlocks at Age ${AGE_GATES.MEET_NEIGHBOR}+ to make neighborhood friends.`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.MEET_NEIGHBOR, reason: null };
}

export function checkRoommateAccess(age: number): GateCheckResult {
  if (age < AGE_GATES.ROOMMATE_SHARING) {
    return {
      allowed: false,
      minAge: AGE_GATES.ROOMMATE_SHARING,
      reason: `Requires Age ${AGE_GATES.ROOMMATE_SHARING}+ to share an independent lease with a roommate.`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.ROOMMATE_SHARING, reason: null };
}

export function checkPlanetaryDateAccess(age: number): GateCheckResult {
  if (age < AGE_GATES.PLANETARY_DATING) {
    return {
      allowed: false,
      minAge: AGE_GATES.PLANETARY_DATING,
      reason: `Requires Age ${AGE_GATES.PLANETARY_DATING}+ for romantic planetary dates.`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.PLANETARY_DATING, reason: null };
}

export function checkSmugglingContractAccess(
  state: CharacterState,
  isContraband: boolean
): GateCheckResult {
  const minAge = isContraband
    ? AGE_GATES.CONTRABAND_SMUGGLING
    : AGE_GATES.LICENSED_FREIGHT_CONTRACT;
  if (state.age < minAge) {
    return {
      allowed: false,
      minAge,
      reason: isContraband
        ? `Requires Age ${minAge}+ to take contraband smuggling runs.`
        : `Requires Age ${minAge}+ to sign interstellar freight manifests.`,
    };
  }
  return { allowed: true, minAge, reason: null };
}

export function checkShadowAuctionAccess(age: number): GateCheckResult {
  if (age < AGE_GATES.SHADOW_AUCTION) {
    return {
      allowed: false,
      minAge: AGE_GATES.SHADOW_AUCTION,
      reason: `Requires Age ${AGE_GATES.SHADOW_AUCTION}+ to enter Shadow Relic Auctions.`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.SHADOW_AUCTION, reason: null };
}

export function checkPersonalArcAccess(
  arc: PersonalArcTemplateDef,
  age: number
): GateCheckResult {
  const defaultMin =
    arc.castSlot === 'parent'
      ? AGE_GATES.PARENT_STORY_ARC
      : arc.castSlot === 'roommate' || arc.castSlot === 'partner'
        ? AGE_GATES.ROOMMATE_SHARING
        : AGE_GATES.ADULT_PERSONAL_ARC;
  const minAge = arc.minAge ?? defaultMin;
  if (age < minAge) {
    return {
      allowed: false,
      minAge,
      reason: `Unlocks at Age ${minAge}+.`,
    };
  }
  return { allowed: true, minAge, reason: null };
}

export function checkVenueBusinessAccess(age: number): GateCheckResult {
  if (age < AGE_GATES.VENUE_EMPIRE) {
    return {
      allowed: false,
      minAge: AGE_GATES.VENUE_EMPIRE,
      reason: `Requires Age ${AGE_GATES.VENUE_EMPIRE}+ to purchase and operate commercial venues.`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.VENUE_EMPIRE, reason: null };
}

export function checkDroidWorkshopAccess(age: number): GateCheckResult {
  if (age < AGE_GATES.CUSTOM_DROID_WORKSHOP) {
    return {
      allowed: false,
      minAge: AGE_GATES.CUSTOM_DROID_WORKSHOP,
      reason: `Requires Age ${AGE_GATES.CUSTOM_DROID_WORKSHOP}+ to commission custom industrial droids.`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.CUSTOM_DROID_WORKSHOP, reason: null };
}

export function checkExoticCreatureAccess(age: number): GateCheckResult {
  if (age < AGE_GATES.EXOTIC_CREATURE_TAMING) {
    return {
      allowed: false,
      minAge: AGE_GATES.EXOTIC_CREATURE_TAMING,
      reason: `Requires Age ${AGE_GATES.EXOTIC_CREATURE_TAMING}+ to tame apex galactic beasts.`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.EXOTIC_CREATURE_TAMING, reason: null };
}

export function checkGalacticExchangeAccess(age: number): GateCheckResult {
  if (age < AGE_GATES.GALACTIC_EXCHANGE) {
    return {
      allowed: false,
      minAge: AGE_GATES.GALACTIC_EXCHANGE,
      reason: `Requires Age ${AGE_GATES.GALACTIC_EXCHANGE}+ to hold a Galactic Exchange brokerage account.`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.GALACTIC_EXCHANGE, reason: null };
}

export function checkSurfaceDistrictAccess(age: number): GateCheckResult {
  if (age < AGE_GATES.SURFACE_DISTRICTS) {
    return {
      allowed: false,
      minAge: AGE_GATES.SURFACE_DISTRICTS,
      reason: `Requires Age ${AGE_GATES.SURFACE_DISTRICTS}+ for unsupervised planetary district expeditions.`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.SURFACE_DISTRICTS, reason: null };
}

export function checkPetAdoptionAccess(pet: PetTemplate, age: number): GateCheckResult {
  const defaultMin =
    pet.combatBonus >= 6
      ? 18
      : pet.combatBonus >= 3
        ? 14
        : pet.species.toLowerCase().includes('droid')
          ? 10
          : AGE_GATES.GENTLE_PET;
  const minAge = pet.minAge ?? defaultMin;
  if (age < minAge) {
    return {
      allowed: false,
      minAge,
      reason: `Requires Age ${minAge}+ to care for ${pet.name}.`,
    };
  }
  return { allowed: true, minAge, reason: null };
}

export function checkEndgameProjectAccess(
  project: EndgameProject,
  age: number
): GateCheckResult {
  const minAge = project.minAge ?? AGE_GATES.ENDGAME_MEGAPROJECT;
  if (age < minAge) {
    return {
      allowed: false,
      minAge,
      reason: `Requires Age ${minAge}+ to charter galactic megaprojects.`,
    };
  }
  return { allowed: true, minAge, reason: null };
}

export function checkCreditLaunderingAccess(age: number): GateCheckResult {
  if (age < AGE_GATES.CREDIT_LAUNDERING) {
    return {
      allowed: false,
      minAge: AGE_GATES.CREDIT_LAUNDERING,
      reason: `Requires Age ${AGE_GATES.CREDIT_LAUNDERING}+ to access shadow laundering channels.`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.CREDIT_LAUNDERING, reason: null };
}

export function checkCharityEndowmentAccess(age: number): GateCheckResult {
  if (age < AGE_GATES.CHARITY_ENDOWMENT) {
    return {
      allowed: false,
      minAge: AGE_GATES.CHARITY_ENDOWMENT,
      reason: `Requires Age ${AGE_GATES.CHARITY_ENDOWMENT}+ to register public foundation endowments.`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.CHARITY_ENDOWMENT, reason: null };
}

/**
 * Job-duty gate for Galactic Senate Floor Votes & Lobbying:
 * Requires Age 18+ AND an active civic/political/diplomatic/leadership career,
 * Senior Rank (Tier IV+), High Council / Dark Lord mantle, or Faction Delegate standing (60+ Rep).
 * Side hustles remain open to all careers.
 */
export function checkSenateFloorDutyAccess(
  state: CharacterState,
  catalog?: GameCatalog
): GateCheckResult {
  if(isScenarioCurrentJob(state))return {allowed:false,reason:'Use the scenario public office decisions; private legislative and diplomatic rewards are not available.'};
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
    return {
      allowed: false,
      minAge: AGE_GATES.SENATE_FLOOR_POLITICS,
      reason: `Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+ to participate in Galactic Senate floor proceedings.`,
    };
  }
  const activeJob = catalog?.jobs.find((j) => j.id === state.currentJobId);
  const titleLower = (activeJob?.title ?? '').toLowerCase();
  const held=state.electionState?.heldOffice;
  const lawfulOffice=!!(catalog&&held&&!heldOfficeJurisdictionLock(state,catalog,held));
  const jobIdLower = (state.currentJobId?.startsWith('elected_')&&!lawfulOffice?'':state.currentJobId ?? '').toLowerCase();
  const factionStanding = state.factionRep?.[state.factionId] ?? 0;
  const fp = state.forcePathState;
  const hasHighOrderSeat =
    fp?.jediOrderTitle === 'Jedi Master' ||
    fp?.jediOrderTitle === 'Jedi Grand Master' ||
    fp?.sithRuleRole === 'Dark Lord of the Sith';

  const heldOfficeTier = lawfulOffice?held!.tierNumber:0;
  const rankLabelLower = (activeJob?.rankLabel ?? '').toLowerCase();
  const isCivicOrLeadershipRole = Boolean(
    hasHighOrderSeat ||
      heldOfficeTier >= 3 ||
      (state.highestRankTier ?? 1) >= 4 ||
      factionStanding >= 60 ||
      (activeJob &&
        (activeJob.rankTier >= 4 ||
          /senat|chancellor|governor|moff|consul|diplomat|minister|emperor|grand|admiral|general|councilor|magistrate|delegate|ambassador|director|commander|polit|civic|govern/.test(
            `${titleLower} ${rankLabelLower} ${jobIdLower}`
          ))) ||
      (!activeJob &&
        /senat|chancellor|governor|moff|consul|diplomat|minister|emperor|grand|admiral|general|councilor|magistrate|delegate|ambassador|director|commander|polit|civic|govern/.test(
          jobIdLower
        ))
  );

  if (!isCivicOrLeadershipRole) {
    return {
      allowed: false,
      reason:
        'Requires an active Political, Diplomatic, Government, Senior Command (Tier IV+), or Faction Delegate (60+ Rep) role to lobby or vote on the Senate floor.',
    };
  }
  return { allowed: true, reason: null };
}

/**
 * High-ranking Political & Senatorial career gate for Diplomatic Summits & Treaty Negotiations:
 * Requires Age 18+ AND either:
 *  - An active political / senatorial / diplomatic / governance career at Rank Tier 5+ (or Senior Political role), OR
 *  - Any high-ranking state/command leadership career at Rank Tier 7+, OR
 *  - 75+ Faction Standing with at least 1 passed Senate floor bill.
 */
export function checkDiplomaticSummitAccess(
  state: CharacterState,
  catalog?: GameCatalog
): GateCheckResult {
  if(isScenarioCurrentJob(state))return catalog&&sovereignAppointment(state,catalog)?{allowed:true,reason:null}:{allowed:false,reason:'A verified current local scenario appointment is required for public diplomatic hosting.'};
  if (!state.alive) {
    return { allowed: false, reason: 'Character is deceased.' };
  }
  if (state.prison) {
    return {
      allowed: false,
      reason: `Cannot convene diplomatic summits while imprisoned at ${state.prison.facilityName || 'a detention facility'}.`,
    };
  }
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
    return {
      allowed: false,
      minAge: AGE_GATES.SENATE_FLOOR_POLITICS,
      reason: `Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+ to convene galactic diplomatic summits.`,
    };
  }

  const activeJob = catalog?.jobs.find((j) => j.id === state.currentJobId);
  const rankTier = Math.max(state.highestRankTier ?? 1, activeJob?.rankTier ?? 0);
  const held=state.electionState?.heldOffice;
  const lawfulOffice=!!(catalog&&held&&!heldOfficeJurisdictionLock(state,catalog,held));
  const actualJobId=state.currentJobId?.startsWith('elected_')&&!lawfulOffice?'':state.currentJobId??'';
  const roleText = `${activeJob?.title ?? ''} ${activeJob?.rankLabel ?? ''} ${actualJobId}`.toLowerCase();
  const isPoliticalCareer =
    /senat|chancellor|governor|moff|consul|diplomat|minister|ambassador|councilor|magistrate|delegate|emperor|viceroy|premier|president|regent|speaker|polit|civic|govern|envoy|state/.test(
      roleText
    );
  const factionStanding = state.factionRep?.[state.factionId] ?? 0;
  const billsPassed = state.senateChamberState?.billsPassedCount ?? 0;
  const fp = state.forcePathState;
  const hasHighCouncilMandate =
    fp?.jediOrderTitle === 'Jedi Master' ||
    fp?.jediOrderTitle === 'Jedi Grand Master' ||
    fp?.sithRuleRole === 'Dark Lord of the Sith';

  const heldOfficeTier = lawfulOffice?held!.tierNumber:0;
  if (
    heldOfficeTier >= 4 ||
    (isPoliticalCareer && rankTier >= 5) ||
    rankTier >= 7 ||
    hasHighCouncilMandate ||
    (factionStanding >= 75 && billsPassed >= 1)
  ) {
    return { allowed: true, reason: null };
  }

  return {
    allowed: false,
    reason:
      `Requires a high-ranking Political or Senatorial career (Tier V+), Senior Leadership (Tier VII+), High Council mandate, or 75+ Faction Standing with a passed Senate bill. (Current: Tier ${rankTier})`,
  };
}

/**
 * Job/Order-duty gate for Jedi Trials, Sith Rule of Two, and Hidden Path Operations:
 * Prevents infants/children from attempting Knight Trials, assassinating a Sith Master,
 * or running covert Inquisitorius/Hidden Path evacuations.
 */
export function checkForcePathActionAccess(
  state: CharacterState,
  actionId: ForcePathActionId
): GateCheckResult {
  if (!state.forceSensitive) {
    return {
      allowed: false,
      reason: 'Requires Force Sensitivity.',
    };
  }
  if (actionId === 'toggle_conceal_force') {
    return { allowed: true, reason: null };
  }
  const isActiveJediPadawan =
    state.forceSensitive &&
    (state.factionId === 'jedi_order' ||
      state.forcePathState?.jediOrderTitle === 'Padawan' ||
      /padawan|journeyer/i.test(state.currentJobId ?? ''));
  const minAge =
    actionId === 'attempt_jedi_trial'
      ? isActiveJediPadawan
        ? AGE_GATES.JEDI_PADAWAN
        : AGE_GATES.FORCE_ORDER_TRIAL
      : actionId === 'pledge_rule_of_two' ||
          actionId === 'challenge_sith_master' ||
          actionId === 'recruit_secret_apprentice'
        ? AGE_GATES.SITH_RULE_OF_TWO
        : AGE_GATES.HIDDEN_PATH_OPS;

  if (state.age < minAge) {
    return {
      allowed: false,
      minAge,
      reason:
        actionId === 'attempt_jedi_trial' && isActiveJediPadawan
          ? `Requires Age ${minAge}+ (Padawan rank) to attempt Jedi Trials (train as a Temple Youngling from Age ${AGE_GATES.JEDI_YOUNGLING} first).`
          : `Requires Age ${minAge}+ for Order trials and covert Force operations (train as a Youngling from Age ${AGE_GATES.JEDI_YOUNGLING} first).`,
    };
  }
  return { allowed: true, minAge, reason: null };
}

export function checkTradeCargoAccess(age: number): GateCheckResult {
  if (age < AGE_GATES.TRADE_CARGO) {
    return {
      allowed: false,
      minAge: AGE_GATES.TRADE_CARGO,
      reason: `Interstellar commodity trading and cargo manifests require Age ${AGE_GATES.TRADE_CARGO}+.`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.TRADE_CARGO, reason: null };
}

export function checkFleetCommandAccess(age: number): GateCheckResult {
  if (age < AGE_GATES.FLEET_COMMAND) {
    return {
      allowed: false,
      minAge: AGE_GATES.FLEET_COMMAND,
      reason: `Fleet command and drydock refits require Age ${AGE_GATES.FLEET_COMMAND}+. Inherited vessels remain in orbital trust (0 upkeep) until Age ${AGE_GATES.FLEET_COMMAND}.`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.FLEET_COMMAND, reason: null };
}

export function checkRacingCircuitAccess(age: number): GateCheckResult {
  if (age < AGE_GATES.RACING_CIRCUIT) {
    return {
      allowed: false,
      minAge: AGE_GATES.RACING_CIRCUIT,
      reason: `Racer tuning and circuit licenses require Age ${AGE_GATES.RACING_CIRCUIT}+. Inherited racers remain in family storage until Age ${AGE_GATES.RACING_CIRCUIT}.`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.RACING_CIRCUIT, reason: null };
}

function checkActiveExpansionStatus(
  state: CharacterState,
  minAge: number,
  actionLabel: string
): GateCheckResult {
  if (!state.alive) {
    return {
      allowed: false,
      minAge,
      reason: `Cannot ${actionLabel} after your character has passed away.`,
    };
  }
  if (state.prison) {
    return {
      allowed: false,
      minAge,
      reason: `Cannot ${actionLabel} while imprisoned at ${state.prison.facilityName || 'a detention facility'}.`,
    };
  }
  if (state.age < minAge) {
    return {
      allowed: false,
      minAge,
      reason: `Requires Age ${minAge}+ to ${actionLabel} (currently Age ${state.age}).`,
    };
  }
  return { allowed: true, minAge, reason: null };
}

export function checkDynastyHeirAccess(state: CharacterState): GateCheckResult {
  if (state.age < AGE_GATES.DYNASTY_HEIR) {
    return {
      allowed: false,
      minAge: AGE_GATES.DYNASTY_HEIR,
      reason: `Cannot pass the torch to an heir at Age ${state.age}. You must reach Age ${AGE_GATES.DYNASTY_HEIR}+ first.`,
    };
  }
  if (state.alive && state.prison) {
    return {
      allowed: false,
      minAge: AGE_GATES.DYNASTY_HEIR,
      reason: `Cannot pass the torch to an heir while imprisoned at ${state.prison.facilityName || 'a detention facility'}.`,
    };
  }
  const hasLivingChild = (state.relationships ?? []).some(
    (r) => (isChildRelationship(r) || r.role === 'child' || r.role === 'foundling') && r.alive !== false
  );
  if (state.alive && !hasLivingChild && state.age < 25 && !state.retirement) {
    return {
      allowed: false,
      minAge: 25,
      reason: `Have or adopt a child first (Life → Family), or reach Age 25+ to name a House successor.`,
    };
  }
  return { allowed: true, minAge: AGE_GATES.DYNASTY_HEIR, reason: null };
}

export function checkGearForgeAccess(state: CharacterState): GateCheckResult {
  const isJediGatheringEligible =
    state.forceSensitive &&
    (state.factionId === 'jedi_order' ||
      /padawan|youngling|journeyer/i.test(state.currentJobId ?? ''));
  const minAge = isJediGatheringEligible ? AGE_GATES.JEDI_PADAWAN : AGE_GATES.GEAR_FORGE;
  return checkActiveExpansionStatus(
    state,
    minAge,
    isJediGatheringEligible
      ? 'assemble a Padawan lightsaber (The Gathering)'
      : 'forge custom weapons and armor'
  );
}

export function checkForceDuelAccess(state: CharacterState): GateCheckResult {
  const base = checkActiveExpansionStatus(state, AGE_GATES.FORCE_DUEL, 'fight lightsaber & Force duels');
  if (!base.allowed) return base;
  if (!state.forceSensitive) {
    return {
      allowed: false,
      minAge: AGE_GATES.FORCE_DUEL,
      reason: 'Requires Force sensitivity to fight a lightsaber duel.',
    };
  }
  return base;
}

export function checkBountyHuntAccess(state: CharacterState): GateCheckResult {
  return checkActiveExpansionStatus(state, AGE_GATES.BOUNTY_HUNT, 'accept Bounty Guild contracts');
}

export function checkCrewActionAccess(state: CharacterState): GateCheckResult {
  return checkActiveExpansionStatus(state, AGE_GATES.CREW_RECRUIT, 'manage a ship crew or safe-house');
}

export function checkSabaccAccess(state: CharacterState): GateCheckResult {
  return checkActiveExpansionStatus(state, AGE_GATES.SABACC_GAMBLING, 'gamble at Cantina Sabacc tables');
}

export function checkCantinaRumorAccess(state: CharacterState): GateCheckResult {
  return checkActiveExpansionStatus(state, AGE_GATES.CANTINA_RUMOR, 'buy underworld leads from rumor brokers');
}

export function checkHyperlaneConvoyAccess(state: CharacterState): GateCheckResult {
  return checkActiveExpansionStatus(state, AGE_GATES.HYPERLANE_CONVOY, 'launch interstellar trade convoys');
}

export function checkFrontLineOpAccess(state: CharacterState): GateCheckResult {
  return checkActiveExpansionStatus(state, AGE_GATES.FRONT_LINE_OP, 'run front-line blockade operations');
}

export function checkProxyEspionageAccess(state: CharacterState): GateCheckResult {
  return checkActiveExpansionStatus(state, AGE_GATES.PROXY_ESPIONAGE, 'direct covert espionage and proxy coups');
}

export function checkLocalLoreMasterAccess(state: CharacterState): GateCheckResult {
  return checkActiveExpansionStatus(
    state,
    AGE_GATES.LOCAL_LORE_MASTER,
    'consult the Local AI Lore Master'
  );
}

export function checkLoreMasterHearingAccess(
  state: CharacterState,
  mode: LoreMasterHearingMode,
  catalog?: GameCatalog
): GateCheckResult {
  if (!state.alive) {
    return {
      allowed: false,
      reason: 'Cannot convene a Holocron hearing after your character has passed away.',
    };
  }
  if (state.prison) {
    return {
      allowed: false,
      reason: `Cannot convene hearings while imprisoned at ${state.prison.facilityName || 'a detention facility'}.`,
    };
  }

  if (mode === 'cantina_rumor') {
    return checkActiveExpansionStatus(
      state,
      AGE_GATES.CANTINA_RUMOR,
      'gather Rim Cantina rumor telemetry'
    );
  }

  if (mode === 'senate_floor') {
    return checkSenateFloorDutyAccess(state, catalog);
  }

  if (mode === 'jedi_council') {
    const isOrderAligned =
      state.forceSensitive ||
      state.factionId === 'jedi_order' ||
      state.factionId === 'sith_empire' ||
      state.legacyInstitution?.kind === 'jedi_enclave' ||
      state.legacyInstitution?.kind === 'sith_academy';

    if (isOrderAligned) {
      return checkActiveExpansionStatus(
        state,
        AGE_GATES.JEDI_PADAWAN,
        'petition the Holocron Council'
      );
    }

    if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
      return {
        allowed: false,
        minAge: AGE_GATES.SENATE_FLOOR_POLITICS,
        reason: `Requires Force Sensitivity (Age ${AGE_GATES.JEDI_PADAWAN}+) or Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+ Senior Rank (Tier 4+) to address the Holocron Council.`,
      };
    }

    const activeJob = catalog?.jobs.find((j) => j.id === state.currentJobId);
    const tier = Math.max(state.highestRankTier ?? 1, activeJob?.rankTier ?? 0);
    const rep = state.factionRep?.[state.factionId] ?? 0;
    if (tier < 4 && rep < 50) {
      return {
        allowed: false,
        reason: 'Requires Force Sensitivity, Rank Tier 4+, or 50+ Faction Standing for Council access.',
      };
    }
    return { allowed: true, reason: null };
  }

  // divergence_oracle
  return checkActiveExpansionStatus(
    state,
    AGE_GATES.SENATE_FLOOR_POLITICS,
    'query the Chrono Divergence Oracle'
  );
}

export function checkAncestralEchoesAccess(state: CharacterState): GateCheckResult {
  return checkActiveExpansionStatus(
    state,
    AGE_GATES.ANCESTRAL_ECHOES,
    'commune with Ancestral Force Echoes'
  );
}

export function checkLegacyOrderAccess(state: CharacterState): GateCheckResult {
  return checkActiveExpansionStatus(
    state,
    AGE_GATES.LEGACY_ORDER,
    'found or command a Legacy Order, Clan, or Syndicate'
  );
}





/** The same authored bounds apply to discovery, direct actions and stale saves. */
export function isAgeInRange(age: number, minAge = 0, maxAge = Infinity): boolean {
  return Number.isFinite(age) && age >= minAge && age <= maxAge;
}

export function getJobMinimumAge(job: Pick<JobData, 'requirements'>): number {
  return job.requirements.minAge ?? job.requirements.min_age ?? ADULT_AGE;
}

export function isJobAgeEligible(age: number, job: Pick<JobData, 'requirements'>): boolean {
  return isAgeInRange(age, getJobMinimumAge(job));
}

export function checkEventAgeAccess(age: number, event: Pick<EventData, 'id' | 'min_age' | 'max_age' | 'minAge' | 'maxAge'>): GateCheckResult {
  // Older saves can contain a high-stakes Sabacc invitation with the old 16+ bound.
  const minAge = Math.max(event.min_age ?? event.minAge ?? 0,
    event.id.startsWith('lucky_break_sabacc_') ? AGE_GATES.SABACC_GAMBLING : 0);
  const maxAge = event.max_age ?? event.maxAge ?? 200;
  return isAgeInRange(age, minAge, maxAge)
    ? { allowed: true, minAge, reason: null }
    : { allowed: false, minAge, reason: `Event is only available at Ages ${minAge}–${maxAge}.` };
}

/** Legal ownership is distinct from authority to manage a company or a dynasty. */
export function checkCompanyManagementAccess(state: CharacterState, advanced = false): GateCheckResult {
  const minAge = advanced ? AGE_GATES.COMPANY_ADVANCED_MANAGEMENT : AGE_GATES.COMPANY_MANAGEMENT;
  if (!state.alive) return { allowed: false, minAge, reason: 'Character is deceased.' };
  if (state.prison) return { allowed: false, minAge, reason: 'Unavailable while detained.' };
  if (state.age < minAge) return { allowed: false, minAge, reason: `Company management requires Age ${minAge}+.` };
  return { allowed: true, minAge, reason: null };
}
