import {propertyResidencePlanet,usablePropertyRecords,knownPropertyPlanet} from './propertyIntegrity';
import {lifeDecisionBusy} from './lifeAvailability';
import { financeQuote } from './familyRealism';
import { isLivingSpouseRelationship, isAdultCompanion } from './personal/relationships';
import { planetEconomy } from './regions';
import { prependChronicle } from './chronicle/entries';
import type { RngFn } from './enginePrimitives';
import { clampInteger as clamp } from './limits';
import type {
  ActiveInjuryState,
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  HousingTierDefinition,
  HousingTierId,
  MedicalTreatmentOptionId,
  SpouseCareerInfo,
  YouthTrackDefinition,
  YouthTrackId,
} from './types';
import { AGE_GATES, checkIndependentHousingAccess, isAgeInRange } from './ageAndRoleGates';
import { makeUniqueChronicleId } from './chronicleIds';

export const HOUSING_TIERS: readonly HousingTierDefinition[] = [
  {
    id: 'spacer_berth',
    name: 'Starport Spacer Berth',
    annualCost: 0,
    annualMoraleDelta: -2,
    annualCharismaDelta: 0,
    minCreditsToLease: 0,
    description: 'Compact docking-bay bunk included in basic living costs. Functional and cheap, though cramped.',
  },
  {
    id: 'sector_apartment',
    name: 'Mid-Level Sector Apartment',
    annualCost: 1400,
    annualMoraleDelta: 3,
    annualCharismaDelta: 1,
    minCreditsToLease: 1500,
    description: 'Clean residential suite with holonet uplink, climate control, and private security door.',
  },
  {
    id: 'core_spire',
    name: 'Core Spire Penthouse',
    annualCost: 4800,
    annualMoraleDelta: 7,
    annualCharismaDelta: 3,
    minCreditsToLease: 8000,
    description: 'Skyline-view residence hosting diplomats, officers, and corporate brokers.',
  },
  {
    id: 'planetary_estate',
    name: 'Planetary Estate & Landing Pad',
    annualCost: 12000,
    annualMoraleDelta: 12,
    annualCharismaDelta: 5,
    minCreditsToLease: 25000,
    description: 'Private lakeside or spiretop estate with dedicated shuttle pad, gardens, and personal staff.',
  },
] as const;

export const YOUTH_TRACKS: readonly YouthTrackDefinition[] = [
  {
    id: 'force_initiate_study',
    name: 'Temple & Force Meditations',
    subtitle: 'Force Focus · Youngling to Padawan',
    annualStatBonus: { forceLevel: 5, intellect: 2, morale: 3 },
    annualCreditsDelta: 0,
    requiresForceSensitive: true,
    description: 'Study holocron fundamentals, Shii-Cho stances, and Living Force awareness from Youngling clan (Age 4) through Padawan apprenticeship (Age 12).',
  },
  {
    id: 'cadet_academy',
    name: 'Junior Naval & Tactical Cadets',
    subtitle: 'Combat & Command Prep',
    annualStatBonus: { combat: 4, health: 2, charisma: 1 },
    annualCreditsDelta: 150,
    description: 'Train in starfighter simulators, physical drills, and squad leadership.',
  },
  {
    id: 'core_university',
    name: 'Galactic Preparatory Academy',
    subtitle: 'Intellect & Civic Statecraft',
    annualStatBonus: { intellect: 4, charisma: 3 },
    annualCreditsDelta: 0,
    description: 'Excel in galactic history, astrogation math, and Senate rhetoric.',
  },
  {
    id: 'outer_rim_hustle',
    name: 'Spaceport Apprentice & Streetwise Hustle',
    subtitle: 'Credits & Street Smarts',
    annualStatBonus: { charisma: 3, combat: 2, intellect: 1 },
    annualCreditsDelta: 650,
    description: 'Repair speeders, run docking-bay errands, and build early savings before adulthood.',
  },
] as const;

const SPOUSE_OCCUPATION_POOL: Array<{ occupation: string; sector: string; baseIncome: number }> = [
  { occupation: 'Starport Astrogation Officer', sector: 'Transport', baseIncome: 4600 },
  { occupation: 'Med-Bay Bacta Specialist', sector: 'Medical', baseIncome: 5800 },
  { occupation: 'Holo-Net Investigative Correspondent', sector: 'Media', baseIncome: 5200 },
  { occupation: 'Corellian Freight Broker', sector: 'Commerce', baseIncome: 6400 },
  { occupation: 'Droid Systems Architect', sector: 'Engineering', baseIncome: 6900 },
  { occupation: 'Planetary Diplomatic Attaché', sector: 'Civic', baseIncome: 6100 },
  { occupation: 'Kyber & Antiquities Archivist', sector: 'Research', baseIncome: 5400 },
  { occupation: 'Sector Security Investigator', sector: 'Defense', baseIncome: 5900 },
];

const INJURY_TEMPLATES: Array<Omit<ActiveInjuryState, 'sustainedYear'>> = [
  {
    id: 'inj_blaster_shoulder',
    name: 'Scorched Blaster Shoulder Wound',
    severity: 'moderate',
    healthPenalty: 8,
    combatPenalty: 5,
    description: 'Lingering nerve damage from plasma burns reduces combat precision until treated.',
  },
  {
    id: 'inj_shrapnel_limb',
    name: 'Shattered Forearm & Shrapnel Trauma',
    severity: 'severe',
    healthPenalty: 12,
    combatPenalty: 8,
    description: 'Severe limb trauma suitable for either organic Bacta regeneration or a cybernetic prosthetic.',
  },
  {
    id: 'inj_optic_flash',
    name: 'Thermal Detonator Optic Trauma',
    severity: 'moderate',
    healthPenalty: 6,
    combatPenalty: 6,
    description: 'Impaired depth perception that can be healed organically or upgraded with an ocular implant.',
  },
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getHousingTierById(id: HousingTierId | null | undefined): HousingTierDefinition {
  return HOUSING_TIERS.find((h) => h.id === id) ?? HOUSING_TIERS[0];
}

export function getYouthTrackById(id: YouthTrackId | null | undefined): YouthTrackDefinition | null {
  if (!id) return null;
  return YOUTH_TRACKS.find((y) => y.id === id) ?? null;
}

export function selectHousingTier(
  state: CharacterState,
  tierId: HousingTierId,
  _catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Cannot lease new housing while incarcerated.' };
  }
  if (tierId !== 'spacer_berth') {
    const housingGate = checkIndependentHousingAccess(state.age);
    if (!housingGate.allowed) {
      return { state, success: false, message: housingGate.reason! };
    }
  }
  const tier = getHousingTierById(tierId);
  if(tier.id!==tierId)return {state,success:false,message:'Choose a valid housing tier.'};
  if(lifeDecisionBusy(state)||state.pendingProceduralEvent||state.sandboxRules?.challenge!=null)return {state,success:false,message:'Resolve the current decision before changing housing.'};
  const home=propertyResidencePlanet(state);
  if(state.currentPlanetId!==home||!knownPropertyPlanet(home))return {state,success:false,message:'Return to your actual household world before changing local accommodation.'};
  const designated=usablePropertyRecords(state).find(p=>p.id===state.realEstate?.primaryPropertyId&&p.planetId===home&&p.mode==='residence');
  if(!Number.isFinite(state.credits))return {state,success:false,message:'Household balance is unavailable.'};
  if ((state.realEstate?.accommodationTier??state.housingTierId??'spacer_berth') === tier.id&&!designated) {
    return { state, success: false, message: `You already reside in a ${tier.name}.` };
  }
  if (tier.minCreditsToLease > 0 && state.credits < tier.minCreditsToLease) {
    return {
      state,
      success: false,
      message: `Requires at least ${tier.minCreditsToLease.toLocaleString()} cr to lease ${tier.name}.`,
    };
  }
  const deposit = tier.annualCost > 0 ? Math.round(tier.annualCost * 0.25) : 0;
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_house', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Relocated: ${tier.name}`,
    body: `Selected ${tier.name} at the existing household address (${tier.annualCost.toLocaleString()} cr/yr tier rent, ${tier.annualMoraleDelta >= 0 ? '+' : ''}${tier.annualMoraleDelta} Morale/yr).${designated?' Vacated the occupied deed designation; existing deeds, leases and their upkeep remain.':''}`,
  };
  return {
    success: true,
    message: `Moved into ${tier.name}${deposit > 0 ? ` (-${deposit.toLocaleString()} cr move-in deposit)` : ''}.`,
    state: {
      ...state,
      housingTierId: tier.id,
      ...(state.realEstate?{realEstate:{...state.realEstate,accommodationTier:tier.id,...(designated?{primaryPropertyId:null}:{})}}:{}),
      credits: state.credits - deposit,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + Math.max(0, tier.annualMoraleDelta), 0, 100),
      },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function youthTrackMinimumAge(id: YouthTrackId): number {
  return id === 'force_initiate_study' ? AGE_GATES.JEDI_YOUNGLING : id === 'outer_rim_hustle' ? AGE_GATES.YOUTH_SIDE_HUSTLE : AGE_GATES.SCHOOL_STUDY;
}

export function getEligibleYouthTrack(state: Pick<CharacterState,'age'|'youthTrackId'|'forceSensitive'>) {
  const track = getYouthTrackById(state.youthTrackId);
  return track && isAgeInRange(state.age,youthTrackMinimumAge(track.id),17) && (!track.requiresForceSensitive || state.forceSensitive) ? track : null;
}

export function selectYouthTrack(
  state: CharacterState,
  trackId: YouthTrackId
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  if (!isAgeInRange(state.age, youthTrackMinimumAge(trackId), 17)) {
    return { state, success: false, message: `This youth study track applies during Ages ${youthTrackMinimumAge(trackId)}–17.` };
  }
  const track = getYouthTrackById(trackId);
  if (!track) {
    return { state, success: false, message: 'Unknown youth track.' };
  }
  if (track.requiresForceSensitive && !state.forceSensitive) {
    return { state, success: false, message: 'Requires Force sensitivity.' };
  }
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_youth', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Youth Focus: ${track.name}`,
    body: `Committed your formative years to ${track.name} — ${track.description}`,
  };
  return {
    success: true,
    message: `Youth focus set to ${track.name}! Annual stat growth will apply each year until age 18.`,
    state: {
      ...state,
      youthTrackId: track.id,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

/**
 * Resolves the character's living spouse career & household income contribution.
 * Deterministic per spouse name so existing saves with a spouse gain a realistic occupation immediately.
 */
export function getSpouseCareerInfo(state: CharacterState, catalog?: GameCatalog): SpouseCareerInfo | null {
  const spouse = state.relationships.find(r=>isAdultCompanion(r)&&isLivingSpouseRelationship(r));
  if (!spouse || (spouse.age ?? state.age) < 18) return null;
  const idx=hashString(`${spouse.id}:${spouse.name}`)%SPOUSE_OCCUPATION_POOL.length;
  const tpl=SPOUSE_OCCUPATION_POOL[idx];
  const legacy=state.spouseCareer?.spouseId===undefined&&state.spouseCareer?.spouseName===spouse.name&&state.relationships.filter(r=>r.name===spouse.name).length===1;
  const baseline=state.spouseCareer&&Number.isFinite(state.spouseCareer.annualIncome)&&state.spouseCareer.annualIncome>=0&&state.spouseCareer.annualIncome<=100000&&(state.spouseCareer.spouseId===spouse.id||legacy) ? state.spouseCareer : {
    spouseName:spouse.name,occupation:tpl.occupation,sector:tpl.sector,
    annualIncome:Math.round((tpl.baseIncome*(0.8+clamp(spouse.affinity,20,100)/100*.45))/100)*100,
  };
  // Store the baseline, not the crisis-adjusted quote, so a long blockade cannot compound.
  const profile=spouse.autonomousLife;
  const income=profile?.contactId===spouse.id&&Number.isFinite(profile.income)&&profile.income>=0&&profile.income<=100000 ? profile.income : baseline.annualIncome;
  const market=catalog && state.sandboxRules?.challenge==null ? planetEconomy(state,catalog,spouse.currentPlanetId??state.currentPlanetId).pay : 0;
  return {...baseline,spouseId:spouse.id,occupation:spouse.occupation??baseline.occupation,annualIncome:Math.max(0,Math.round(income*(1+market/100)))};
}

export interface SpouseIncomeSettlement { owner:string; contactId:string; year:number; gross:number; transferred:number; }
/** The same opening year's actual pay basis feeds household and contact books. */
export function quoteSpouseIncome(state:CharacterState,catalog?:GameCatalog,year=state.currentYear+1):SpouseIncomeSettlement|undefined {
  if(state.prison||!state.alive||state.age<18)return;
  const agreement=financeQuote(state), career=getSpouseCareerInfo(state,catalog);
  if(!agreement||!career||career.spouseId!==agreement.spouse.id||!Number.isFinite(career.annualIncome))return;
  const gross=career.annualIncome;
  return {owner:state.id,contactId:agreement.spouse.id,year,gross,transferred:Math.round(gross*agreement.fraction)};
}
export function getSpouseHouseholdIncome(state: CharacterState, catalog?: GameCatalog): number {
  return quoteSpouseIncome(state,catalog)?.transferred??0;
}

export function createInjuryForCharacter(
  state: CharacterState,
  rng: RngFn = Math.random
): ActiveInjuryState {
  const idx = Math.floor(rng() * INJURY_TEMPLATES.length) % INJURY_TEMPLATES.length;
  const tpl = INJURY_TEMPLATES[idx];
  return {
    ...tpl,
    sustainedYear: state.currentYear,
  };
}

export function getMedicalTreatmentOptions(state: CharacterState): Array<{
  id: MedicalTreatmentOptionId;
  title: string;
  costCredits: number;
  summary: string;
  available: boolean;
}> {
  const hasInjury = Boolean(state.activeInjury);
  const needsCare = hasInjury || state.stats.health < 75;
  return [
    {
      id: 'bacta_therapy',
      title: 'Full Bacta Tank Regeneration',
      costCredits: hasInjury ? 3200 : 1400,
      summary: 'Complete organic cellular healing: clears active injuries and restores +28 Health with zero Force side-effects.',
      available: needsCare,
    },
    {
      id: 'cybernetic_prosthetic',
      title: 'Cybernetic Prosthetic Replacement',
      costCredits: hasInjury ? 1600 : 2200,
      summary: state.forceSensitive
        ? 'Clears injury, restores +18 Health, permanently adds +5 Combat & +3 Intellect (-4 Force Level tradeoff).'
        : 'Clears injury, restores +18 Health, and permanently adds +5 Combat & +3 Intellect.',
      available: needsCare,
    },
  ];
}

export function applyMedicalTreatment(
  state: CharacterState,
  treatmentId: MedicalTreatmentOptionId
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Specialized med-bay surgery is unavailable in prison.' };
  }
  const opt = getMedicalTreatmentOptions(state).find((o) => o.id === treatmentId);
  if (!opt) {
    return { state, success: false, message: 'Unknown medical treatment.' };
  }
  if (!opt.available) {
    return { state, success: false, message: 'You are in peak health with no active injuries.' };
  }
  if (state.credits < opt.costCredits) {
    return { state, success: false, message: `Requires ${opt.costCredits.toLocaleString()} cr.` };
  }

  const clearedName = state.activeInjury?.name ?? 'chronic fatigue';

  if (treatmentId === 'bacta_therapy') {
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_med_bacta', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'life',
      title: 'Med-Bay: Bacta Tank Regeneration',
      body: `Completed full organic Bacta therapy for ${clearedName} (+28 Health, +6 Morale, -${opt.costCredits.toLocaleString()} cr).`,
    };
    return {
      success: true,
      message: `Bacta therapy complete! Recovered from ${clearedName} (+28 Health).`,
      state: {
        ...state,
        credits: state.credits - opt.costCredits,
        activeInjury: null,
        stats: {
          ...state.stats,
          health: clamp(state.stats.health + 28, 1, 100),
          morale: clamp(state.stats.morale + 6, 0, 100),
        },
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  // Cybernetic Prosthetic Replacement
  const nextForceLevel = state.forceSensitive
    ? clamp(state.forceLevel - 4, 0, 100)
    : state.forceLevel;
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_med_cyber', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: 'Med-Bay: Cybernetic Prosthetic Augmentation',
    body: `Installed military-grade cybernetic augmentation after ${clearedName} (+18 Health, +5 Combat, +3 Intellect${state.forceSensitive ? ', -4 Force sensitivity resonance' : ''}).`,
  };
  return {
    success: true,
    message: `Cybernetic prosthetic fitted! +5 Combat, +3 Intellect, +18 Health${state.forceSensitive ? ' (-4 Force)' : ''}.`,
    state: {
      ...state,
      credits: state.credits - opt.costCredits,
      activeInjury: null,
      forceLevel: nextForceLevel,
      stats: {
        ...state.stats,
        health: clamp(state.stats.health + 18, 1, 100),
        combat: clamp(state.stats.combat + 5, 0, 100),
        intellect: clamp(state.stats.intellect + 3, 0, 100),
        morale: clamp(state.stats.morale + 3, 0, 100),
      },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
