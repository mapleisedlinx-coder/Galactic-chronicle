import type { CharacterGender, JobData } from './types';
import { portraitRoleFacts, portraitServiceFaction, serviceCostume, serviceRoleHelmet, isHelmetCompatibleSpecies, type JobCostume, type ServiceHelmet, type HelmetPortrait } from './jobPortrait';
import { portraitSpeciesId, portraitIdentitySeed } from './portraitArt';

export type CharacterAgeStage = 'infant' | 'child' | 'teen' | 'adult' | 'elder';

import { getWardrobeStyleById } from './deepLifeEngine';

export type SpeciesHeadFeature =
  | 'human_hair'
  | 'twilek_lekku'
  | 'togruta_montrals'
  | 'zabrak_horns'
  | 'chiss_hair'
  | 'sith_tendrils'
  | 'mirialan_tattoos'
  | 'miraluka_blindfold'
  | 'wookiee_fur'
  | 'rodian_antennae'
  | 'lasat_ears'
  | 'mon_calamari_dome'
  | 'bothan_ears'
  | 'kel_dor_mask'
  | 'nautolan_tresses'
  | 'droid_chassis'
  | 'clone_lineage';

export type CharacterAttireStyle =
  | 'mandalorian_armor'
  | 'jedi_robe'
  | 'sith_cowl'
  | 'imperial_uniform'
  | 'first_order_uniform'
  | 'clone_armor'
  | 'imperial_trooper'
  | 'first_order_trooper'
  | 'rebel_uniform'
  | 'chiss_uniform'
  | 'separatist_uniform'
  | 'sith_uniform'
  | 'rebel_flight'
  | 'republic_uniform'
  | 'underworld_collar'
  | 'youth_tunic'
  | 'civilian_jacket';

export type AvatarStatusBadgeKind =
  | 'force_star'
  | 'wanted_poster'
  | 'career_medal'
  | 'active_injury';

export interface AvatarStatusBadge {
  kind: AvatarStatusBadgeKind;
  label: string;
  accentColor: string;
  bgColor: string;
  borderColor: string;
  position: 'top-right' | 'bottom-right' | 'bottom-left' | 'top-left';
  variant?: 'light' | 'dark' | 'balance';
}

export interface CharacterVisualInput {
  id?: string;
  eraId?:string;
  currentYear?:number;
  name: string;
  gender?: CharacterGender;
  speciesId: string;
  /** Permanent manufactured chassis family; never inferred from present career. */
  droidChassis?:'battle';
  factionId: string;
  age: number;
  forceSensitive?: boolean;
  forceAlignment?: number;
  forceLevel?: number;
  currentJobId?: string | null;
  jobTitle?: string | null;
  /** Resolved current role, when the caller has a hydrated catalog. */
  job?: JobData;
  alive?: boolean;
  incarcerated?: boolean;
  /** Criminal convictions count (triggers Wanted Poster badge when >= 2) */
  criminalRecord?: number;
  /** Active bounty heat 0-100 (triggers Wanted Poster badge when >= 40) */
  galacticHeat?: number;
  /** Syndicate notoriety 0-100 (triggers Wanted Poster badge when >= 40) */
  crimeNotoriety?: number;
  /** Current career rank tier */
  rankTier?: number;
  /** Highest career rank tier unlocked (triggers Decorated Career Medal when >= 3) */
  highestRankTier?: number;
  /** Unlocked career milestones count (triggers Decorated Career Medal when >= 1) */
  unlockedMilestoneCount?: number;
  /** Unlocked life ribbons count (triggers Decorated Career Medal when >= 2) */
  unlockedRibbonCount?: number;
  /** Active organic injury awaiting med-bay treatment */
  hasActiveInjury?: boolean;
  /** Battle scars accumulated from wars/story engine */
  battleScarsCount?: number;
  /** Equipped cybernetic augmentations count */
  cyberneticCount?: number;
  /** Custom forged Beskar armor alloy & signet hex overrides */
  beskarPlateHex?: string | null;
  beskarAccentHex?: string | null;
  /** When true (e.g. Character Creator preview), keeps species face uncovered even for helmeted factions */
  showFaceInPreview?: boolean;
  /** Optional custom wardrobe style override from deepLife */
  wardrobeStyleId?: string | null;
  /** Whether to show scars on portrait (defaults true) */
  showScarsOnPortrait?: boolean;
}

export interface CharacterVisualProfile {
  speciesId: string;
  droidChassis?:'battle';
  gender: CharacterGender;
  headFeature: SpeciesHeadFeature;
  ageStage: CharacterAgeStage;
  attireStyle: CharacterAttireStyle;
  wearsMandoHelmet: boolean;
  jobCostume?: JobCostume;
  serviceHelmet?:ServiceHelmet;
  helmetPortrait?:HelmetPortrait;
  helmetPlateTint?:string;
  helmetAccentTint?:string;
  skinPrimary: string;
  skinShadow: string;
  accentFeatureColor: string;
  eyeColor: string;
  hairColor: string;
  outfitPrimary: string;
  outfitTrim: string;
  backdropStart: string;
  backdropEnd: string;
  frameRingColor: string;
  forceAuraColor: string | null;
  isDeceased: boolean;
  isIncarcerated: boolean;
  hasSithEyes: boolean;
  hasVigoMantle: boolean;
  hasBattleScar: boolean;
  hasCyberneticOptic: boolean;
  hasSilveredTemples: boolean;
  darkSideCorruptionLevel: 0 | 1 | 2 | 3;
  hasAgeLines: boolean;
  hasCyberneticJaw: boolean;
  rankInsigniaBars: number;
  portraitEvolutionSummary: string[];
  variantIndex: number;
  identitySeed: number;
  statusBadges: AvatarStatusBadge[];
}

export function deriveAgeStage(age: number, speciesId?: string): CharacterAgeStage {
  if (age < 4) return 'infant';
  if (age < 13) return 'child';
  if (age < 18) return 'teen';
  const species=portraitSpeciesId(speciesId??'human');
  const elder=species==='clone'?36:species==='wookiee'?72:species==='droid'?95:58;
  if (age < elder) return 'adult';
  return 'elder';
}

const HUMAN_SKIN_PALETTES = [
  { primary: '#DFB08C', shadow: '#B78462' },
  { primary: '#C68B64', shadow: '#9B6443' },
  { primary: '#EBC8AC', shadow: '#C39C7E' },
  { primary: '#8F5B3E', shadow: '#683E27' },
  { primary: '#D39E76', shadow: '#A8734E' },
];

const HUMAN_HAIR_COLORS = ['#2A201B', '#4B3122', '#1C1D24', '#6E482A', '#3B2C26'];

const TWILEK_PALETTES = [
  { primary: '#3A9DC4', shadow: '#266E8F', accent: '#62C1E5' },
  { primary: '#56AE7D', shadow: '#387A55', accent: '#7FD1A3' },
  { primary: '#D17A5A', shadow: '#9C5138', accent: '#EAA185' },
  { primary: '#9575C7', shadow: '#694D99', accent: '#B89CE0' },
];

const ZABRAK_PALETTES = [
  { primary: '#C46E47', shadow: '#8F482A', accent: '#231A17' },
  { primary: '#B33F3A', shadow: '#7D2522', accent: '#1B1414' },
  { primary: '#D49E72', shadow: '#A4714A', accent: '#36271F' },
];

/** Clones may reach service age while ordinary adolescents are still
 * excluded. Require the real clone-only service appointment and authored
 * minimum age, never a name/era or a forged wardrobe choice. */
function ageEligibleCloneService(input:CharacterVisualInput):boolean {
  return portraitSpeciesId(input.speciesId)==='clone'&&input.job?.serviceGroup==='clone'&&
    input.age>=Math.max(10,input.job.requirements.minAge??input.job.requirements.min_age??18);
}

function deriveAttireStyle(
  input: CharacterVisualInput
):{attireStyle:CharacterAttireStyle;outfitPrimary:string;outfitTrim:string;frameRingColor:string;wearsMandoHelmet:boolean;jobCostume?:JobCostume}{
  const {job,jobTitle,currentJobId,age,showFaceInPreview}=input;
  const factionId=portraitServiceFaction(job,input.factionId,input.eraId,jobTitle);
  const {roleText:title,service,pilot,costume,civilianWork,specialty,arch}=portraitRoleFacts(job,jobTitle,currentJobId);
  const role=Boolean(job||currentJobId||jobTitle);
  const make=(attireStyle:CharacterAttireStyle,outfitPrimary:string,outfitTrim:string,frameRingColor=outfitTrim,wearsMandoHelmet=false,jobCostume?:JobCostume)=>({attireStyle,outfitPrimary,outfitTrim,frameRingColor,wearsMandoHelmet,jobCostume});
  if((age<16&&!ageEligibleCloneService(input))||(job&&age<(job.requirements.minAge??job.requirements.min_age??18)))return make('youth_tunic','#554B46','#B5A48B');
  if((factionId==='jedi_order'&&!civilianWork&&!service)||specialty==='jedi'||(!job&&/\b(jedi|padawan|je'daii)\b/.test(title)&&!civilianWork))return make('jedi_robe','#8C6D4F','#D7C09E','#4EA8DE',false,'jedi_robe');
  if(factionId==='sith_empire'&&(specialty==='sith'||(!civilianWork&&!service&&/\b(sith|inquisitor|darth|acolyte)\b/.test(title))||!role))return make('sith_cowl','#241B22','#C9474C','#C9474C',false,'sith_robe');
  if(specialty==='force')return make('jedi_robe','#584D3F','#BAB7A1','#B5AA89',false,'force_robes');
  if(factionId==='mandalorians'&&(!role||!civilianWork||specialty==='mandalorian'))return make('mandalorian_armor','#3D5368','#BDB5A6','#E0A43E',age>=18&&!showFaceInPreview,'mando_armor');
  if(factionId==='galactic_republic'&&portraitSpeciesId(input.speciesId)==='clone'&&service&&!civilianWork&&(!job||specialty==='infantry'||specialty==='recon'))return make('clone_armor','#D9DDE1','#B94B42','#E0A43E',false,'clone_armor');
  const militaryOutfit=serviceCostume(factionId,pilot,specialty==='navy'||arch==='pilot_navy'&&!pilot);
  if(factionId==='first_order'&&service&&!civilianWork)return /\b(trooper|stormtrooper)\b/.test(title)?make('first_order_trooper','#EBEFF2','#17202A','#D65A58',false,'first_order_armor'):make('first_order_uniform','#18202A','#AAB6C2','#D65A58',false,militaryOutfit);
  if(factionId==='galactic_empire'&&service&&!civilianWork)return /\b(trooper|stormtrooper)\b/.test(title)?make('imperial_trooper','#E3E6E9','#141B20','#8B9BB0',false,'imperial_armor'):make('imperial_uniform','#4D5148','#CBD0C6','#8B9BB0',false,militaryOutfit);
  if((factionId==='rebel_alliance'||factionId==='resistance'||factionId==='new_republic')&&service&&!civilianWork)return pilot?make('rebel_flight','#B85B34','#E5E7EB','#D97736',false,militaryOutfit):make('rebel_uniform','#665E45','#B8A78B','#D97736',false,militaryOutfit);
  if(factionId==='chiss_ascendancy'&&service&&!civilianWork)return make('chiss_uniform','#E0E4E8','#31465A','#83B4DF',false,militaryOutfit);
  if(factionId==='cis_separatists'&&service&&!civilianWork)return make('separatist_uniform','#283D53','#A8BCCF','#60A5FA',false,militaryOutfit);
  if(factionId==='galactic_republic'&&service&&!civilianWork)return make('republic_uniform','#65575B','#D1B477','#E0A43E',false,militaryOutfit);
  if(factionId==='sith_empire'&&service&&!civilianWork)return make('sith_uniform','#34313A','#B25A53','#C9474C',false,(input.eraId??job?.era?.[0])==='jedi_civil_war'&&/trooper|infantry|marksman|vanguard/.test(title)?'sith_silver_armor':militaryOutfit);
  if(service&&!civilianWork)return make('republic_uniform','#454D4E','#96A7AC','#A7AEB5',false,militaryOutfit);
  if(costume&&role)return {...make(['shadow_freight','syndicate'].includes(costume)?'underworld_collar':'civilian_jacket','#2F4156','#94A3B8'),jobCostume:costume};
  if(['hutt_cartel','crimson_dawn','pyke_syndicate','bounty_hunters_guild','black_sun'].includes(factionId))return make('underworld_collar','#3A2E2B',factionId==='crimson_dawn'?'#D65A5A':'#C89B4F');
  // Allegiance alone does not entitle a civilian to a military uniform.
  return make('civilian_jacket','#2F4156','#94A3B8','#64748B');
}

/**
 * Deterministically derives a stylized Star Wars portrait profile from a character's
 * species, name, age, faction, Force attunement, and life status.
 */
export function deriveCharacterVisual(input: CharacterVisualInput): CharacterVisualProfile {
  const gender: CharacterGender =
    input.gender === 'male' || input.gender === 'female' || input.gender === 'non-binary'
      ? input.gender
      : 'non-binary';
  const speciesId = portraitSpeciesId(input.speciesId);
  const seed = portraitIdentitySeed(input.name,speciesId,gender);
  const ageStage = deriveAgeStage(input.age,speciesId);
  const attire = deriveAttireStyle(input);

  let headFeature: SpeciesHeadFeature = 'human_hair';
  let skinPrimary = HUMAN_SKIN_PALETTES[seed % HUMAN_SKIN_PALETTES.length].primary;
  let skinShadow = HUMAN_SKIN_PALETTES[seed % HUMAN_SKIN_PALETTES.length].shadow;
  let accentFeatureColor = '#E0A43E';
  let eyeColor = '#1E293B';
  let hairColor =
    ageStage === 'elder'
      ? '#CBD5E1'
      : HUMAN_HAIR_COLORS[(seed >>> 3) % HUMAN_HAIR_COLORS.length];

  switch (speciesId) {
    case 'twilek': {
      const p = TWILEK_PALETTES[seed % TWILEK_PALETTES.length];
      headFeature = 'twilek_lekku';
      skinPrimary = p.primary;
      skinShadow = p.shadow;
      accentFeatureColor = p.accent;
      eyeColor = '#17202B';
      hairColor = p.shadow;
      break;
    }
    case 'togruta': {
      headFeature = 'togruta_montrals';
      skinPrimary = '#D26B3E';
      skinShadow = '#9E4826';
      accentFeatureColor = '#E2EAF4';
      eyeColor = '#2563EB';
      hairColor = '#3A6EA5';
      break;
    }
    case 'zabrak': {
      const p = ZABRAK_PALETTES[seed % ZABRAK_PALETTES.length];
      headFeature = 'zabrak_horns';
      skinPrimary = p.primary;
      skinShadow = p.shadow;
      accentFeatureColor = p.accent;
      eyeColor = '#D97706';
      hairColor = '#E7DEC8';
      break;
    }
    case 'chiss': {
      headFeature = 'chiss_hair';
      skinPrimary = '#3B6CB8';
      skinShadow = '#254885';
      accentFeatureColor = '#6094E0';
      eyeColor = '#EF4444';
      hairColor = ageStage === 'elder' ? '#64748B' : '#111827';
      break;
    }
    case 'sith_pureblood': {
      headFeature = 'sith_tendrils';
      skinPrimary = '#A93232';
      skinShadow = '#731E1E';
      accentFeatureColor = '#5E1818';
      eyeColor = '#F59E0B';
      hairColor = '#1E1519';
      break;
    }
    case 'mirialan': {
      headFeature = 'mirialan_tattoos';
      skinPrimary = '#84A86B';
      skinShadow = '#5E7D49';
      accentFeatureColor = '#23321C';
      eyeColor = '#1E293B';
      hairColor = ageStage === 'elder' ? '#CBD5E1' : '#1D2229';
      break;
    }
    case 'miraluka': {
      headFeature = 'miraluka_blindfold';
      skinPrimary = '#DFC0A8';
      skinShadow = '#B5947C';
      accentFeatureColor = '#2C3A4E';
      eyeColor = '#4EA8DE';
      hairColor = ageStage === 'elder' ? '#CBD5E1' : '#2D2420';
      break;
    }
    case 'wookiee': {
      headFeature = 'wookiee_fur';
      skinPrimary = '#7C5035';
      skinShadow = '#52321E';
      accentFeatureColor = '#A5714E';
      eyeColor = '#1F2937';
      hairColor = ageStage === 'elder' ? '#9B897B' : '#5D3922';
      break;
    }
    case 'rodian': {
      headFeature = 'rodian_antennae';
      skinPrimary = '#5FA362';
      skinShadow = '#3E7342';
      accentFeatureColor = '#84C986';
      eyeColor = '#0F172A';
      hairColor = '#3E7342';
      break;
    }
    case 'lasat': {
      headFeature = 'lasat_ears';
      skinPrimary = '#8B799E';
      skinShadow = '#615075';
      accentFeatureColor = '#B9A7CC';
      eyeColor = '#4ADE80';
      hairColor = '#4B3C5C';
      break;
    }
    case 'mon_calamari': {
      headFeature = 'mon_calamari_dome';
      skinPrimary = '#C97B59';
      skinShadow = '#965338';
      accentFeatureColor = '#E6A786';
      eyeColor = '#F59E0B';
      hairColor = '#965338';
      break;
    }
    case 'bothan': {
      headFeature = 'bothan_ears';
      skinPrimary = '#B38B62';
      skinShadow = '#856241';
      accentFeatureColor = '#D9B68E';
      eyeColor = '#1F2937';
      hairColor = ageStage === 'elder' ? '#CBD5E1' : '#735032';
      break;
    }
    case 'kel_dor': {
      headFeature = 'kel_dor_mask';
      skinPrimary = '#C77A44';
      skinShadow = '#945329';
      accentFeatureColor = '#334155';
      eyeColor = '#38BDF8';
      hairColor = '#1E293B';
      break;
    }
    case 'nautolan': {
      headFeature = 'nautolan_tresses';
      skinPrimary = '#62A88B';
      skinShadow = '#3F7860';
      accentFeatureColor = '#8BD1B3';
      eyeColor = '#0B0F14';
      hairColor = '#46826A';
      break;
    }
    case 'droid': {
      headFeature = 'droid_chassis';
      skinPrimary = '#94A3B8';
      skinShadow = '#475569';
      accentFeatureColor = '#38BDF8';
      eyeColor = '#38BDF8';
      hairColor = '#334155';
      break;
    }
    case 'clone': {
      headFeature = 'clone_lineage';
      skinPrimary = '#C9956B';
      skinShadow = '#986B49';
      accentFeatureColor = '#38BDF8';
      eyeColor = '#271C15';
      hairColor = ageStage === 'elder' ? '#CBD5E1' : '#1E1A17';
      break;
    }
    default: {
      headFeature = 'human_hair';
      break;
    }
  }

  let forceAuraColor: string | null = null;
  if (input.forceSensitive) {
    const alignment = input.forceAlignment ?? 0;
    forceAuraColor =
      alignment >= 20 ? '#4EA8DE' : alignment <= -20 ? '#D65A5A' : '#E0A43E';
  }

  const isDeceased = input.alive === false;
  const isIncarcerated = Boolean(input.incarcerated);
  const statusBadges = deriveAvatarStatusBadges(input);
  const alignment = input.forceAlignment ?? 0;
  const titleLower = (input.job?.title ?? input.jobTitle ?? '').toLowerCase();
  const currentRole = portraitRoleFacts(input.job,input.jobTitle,input.currentJobId);
  const rankTier = Math.max(input.highestRankTier ?? 1, input.rankTier ?? 1);

  const darkSideCorruptionLevel: 0 | 1 | 2 | 3 =
    !input.forceSensitive || input.showFaceInPreview
      ? 0
      : alignment <= -70
        ? 3
        : alignment <= -45
          ? 2
          : alignment <= -20
            ? 1
            : 0;
  const hasSithEyes = Boolean(
    input.forceSensitive && alignment <= -45 && !input.showFaceInPreview
  );
  const hasVigoMantle =
    !isIncarcerated &&
    !input.showFaceInPreview &&
    (ageStage === 'adult' || ageStage === 'elder') &&
    (/\bvigo\b|shadow\s+sovereign|syndicate\s+lord/i.test(titleLower) ||
      ((input.job?.faction??input.factionId) === 'black_sun' && (!input.job || currentRole.specialty==='syndicate' || currentRole.specialty==='smuggling') && rankTier >= 7));
  const hasBattleScar =
    !input.showFaceInPreview &&
    ((input.battleScarsCount ?? 0) >= 1 ||
      Boolean(input.hasActiveInjury) ||
      (rankTier >= 12 && input.age >= 32));
  const hasCyberneticOptic =
    !input.showFaceInPreview &&
    ((input.cyberneticCount ?? 0) >= 1 || (Boolean(input.hasActiveInjury) && input.age >= 38));
  const hasCyberneticJaw =
    !input.showFaceInPreview &&
    ((input.cyberneticCount ?? 0) >= 2 || (Boolean(input.hasActiveInjury) && input.age >= 55));
  const hasSilveredTemples = input.age >= 46 && ageStage !== 'elder';
  const hasAgeLines = input.age >= 50 || ageStage === 'elder';
  const rankInsigniaBars = Math.max(0, Math.min(6, Math.floor(rankTier / 3)));

  const portraitEvolutionSummary: string[] = [];
  if (darkSideCorruptionLevel > 0) {
    const tierLabel = ['None', 'Tier I', 'Tier II', 'Tier III'][darkSideCorruptionLevel];
    portraitEvolutionSummary.push(`Dark Side Corruption (${tierLabel})`);
  }
  if (hasAgeLines || hasSilveredTemples) {
    portraitEvolutionSummary.push(
      hasAgeLines ? 'Weathered Age Lines' : 'Silvered Temples'
    );
  }
  if (hasCyberneticJaw) {
    portraitEvolutionSummary.push('Cybernetic Jaw & Ocular Implant');
  } else if (hasCyberneticOptic) {
    portraitEvolutionSummary.push('Cybernetic Ocular Visor');
  }
  if (hasBattleScar) {
    portraitEvolutionSummary.push('Combat Scarring');
  }
  if (rankInsigniaBars > 0) {
    portraitEvolutionSummary.push(`Game career tier (${rankInsigniaBars} bars)`);
  }

  const showScars = input.showScarsOnPortrait !== false;
  const resolvedHasBattleScar = showScars && hasBattleScar;
  const customWardrobe =
    input.age>=18 && !isIncarcerated && input.wardrobeStyleId && input.wardrobeStyleId !== 'faction_default'
      ? getWardrobeStyleById(input.wardrobeStyleId)
      : null;
  const effectiveAttireStyle: CharacterAttireStyle =
    input.age<16&&!ageEligibleCloneService(input)?'youth_tunic':isIncarcerated?'civilian_jacket':(customWardrobe?.attireOverride as CharacterAttireStyle | undefined) ?? attire.attireStyle;
  const effectiveWearsMandoHelmet =
    input.age>=18 && !input.showFaceInPreview && !isIncarcerated &&
    effectiveAttireStyle === 'mandalorian_armor' && isHelmetCompatibleSpecies(speciesId);
  const helmetEra=input.eraId??input.job?.era?.[0];
  const helmetFaction=portraitServiceFaction(input.job,input.factionId,helmetEra,input.jobTitle);
  const activeServiceHelmet:ServiceHelmet|undefined = (input.age>=16||ageEligibleCloneService(input))&&!input.showFaceInPreview&&!isIncarcerated&&!customWardrobe&&isHelmetCompatibleSpecies(speciesId) && attire.attireStyle!=='youth_tunic' && currentRole.service&&!currentRole.civilianWork
    ? serviceRoleHelmet(helmetFaction,currentRole.roleText,currentRole.pilot,helmetEra,input.currentYear,effectiveAttireStyle==='clone_armor') : undefined;
  const helmetPortrait:HelmetPortrait|undefined = effectiveWearsMandoHelmet
    ? customWardrobe ? 'mandalorian' : currentRole.pilot ? (input.job?.rankTier??input.rankTier??1)>=9?'mandalorian_dark_pilot':'mandalorian_pilot' : helmetEra==='mandalorian_wars' || /neo.crusader/.test(currentRole.roleText) ? 'neo_crusader' : 'mandalorian'
    : activeServiceHelmet;

  const resolvedEyeColor = hasSithEyes ? '#F59E0B' : eyeColor;
  const resolvedOutfitPrimary = isIncarcerated
    ? '#7C4324'
    : customWardrobe?.outfitPrimary
      ? customWardrobe.outfitPrimary
      : input.beskarPlateHex && (attire.wearsMandoHelmet || attire.attireStyle === 'mandalorian_armor')
        ? input.beskarPlateHex
        : hasVigoMantle
          ? '#2B171D'
          : attire.outfitPrimary;
  const resolvedOutfitTrim = isIncarcerated
    ? '#D97736'
    : customWardrobe?.outfitTrim
      ? customWardrobe.outfitTrim
      : input.beskarAccentHex && (attire.wearsMandoHelmet || attire.attireStyle === 'mandalorian_armor')
        ? input.beskarAccentHex
        : hasVigoMantle
          ? '#E0A43E'
          : attire.outfitTrim;

  return {
    speciesId,
    droidChassis: speciesId==='droid'?input.droidChassis:undefined,
    gender,
    headFeature,
    ageStage,
    attireStyle: effectiveAttireStyle,
    wearsMandoHelmet: effectiveWearsMandoHelmet,
    jobCostume: !isIncarcerated && (input.age>=16||ageEligibleCloneService(input)) && !helmetPortrait ? customWardrobe?effectiveAttireStyle==='mandalorian_armor'?'mando_armor':undefined:attire.jobCostume : undefined,
    serviceHelmet: activeServiceHelmet,
    helmetPortrait,
    helmetPlateTint: effectiveWearsMandoHelmet && /^#[0-9a-f]{6}$/i.test(input.beskarPlateHex??'') ? input.beskarPlateHex! : undefined,
    helmetAccentTint: effectiveWearsMandoHelmet ? (/^#[0-9a-f]{6}$/i.test(input.beskarAccentHex??'') ? input.beskarAccentHex! : customWardrobe?.attireOverride==='mandalorian_armor' ? customWardrobe.outfitTrim : undefined) : undefined,
    skinPrimary,
    skinShadow,
    accentFeatureColor,
    eyeColor: resolvedEyeColor,
    hairColor,
    outfitPrimary: resolvedOutfitPrimary,
    outfitTrim: resolvedOutfitTrim,
    backdropStart: '#16202E',
    backdropEnd: '#0D131C',
    frameRingColor: isDeceased
      ? '#64748B'
      : isIncarcerated
        ? '#D97736'
        : forceAuraColor ?? (hasVigoMantle ? '#E07A3E' : attire.frameRingColor),
    forceAuraColor,
    isDeceased,
    isIncarcerated,
    hasSithEyes,
    hasVigoMantle,
    hasBattleScar: resolvedHasBattleScar,
    hasCyberneticOptic,
    hasSilveredTemples,
    darkSideCorruptionLevel,
    hasAgeLines,
    hasCyberneticJaw,
    rankInsigniaBars,
    portraitEvolutionSummary,
    variantIndex: seed % 4,
    identitySeed: seed,
    statusBadges,
  };
}

/**
 * Derives small visual status badges for active character conditions:
 * - Force Star (`force_star`): High Force alignment (|alignment| >= 35) or high Force mastery (forceLevel >= 50)
 * - Wanted Poster (`wanted_poster`): High criminal record (>= 2 convictions), bounty heat (>= 40), or syndicate notoriety (>= 40)
 * - Decorated Career Medal (`career_medal`): High career rank tier (>= 3), unlocked career milestones (>= 1), or life ribbons (>= 2)
 * - Active Injury (`active_injury`): Active organic wound awaiting med-bay treatment
 */
export function deriveAvatarStatusBadges(input: CharacterVisualInput): AvatarStatusBadge[] {
  if (input.showFaceInPreview || input.alive === false) {
    return [];
  }

  const badges: AvatarStatusBadge[] = [];
  const alignment = input.forceAlignment ?? 0;
  const forceLevel = input.forceLevel ?? 0;

  // 1. Force Star for high-alignment or high-mastery Force users (top-right corner)
  if (input.forceSensitive && (Math.abs(alignment) >= 35 || forceLevel >= 50)) {
    if (alignment >= 35) {
      badges.push({
        kind: 'force_star',
        label: `Light Side Force Alignment (+${alignment})`,
        accentColor: '#38BDF8',
        bgColor: '#0A1929',
        borderColor: '#38BDF8',
        position: 'top-right',
        variant: 'light',
      });
    } else if (alignment <= -35) {
      badges.push({
        kind: 'force_star',
        label: `Dark Side Force Alignment (${alignment})`,
        accentColor: '#F87171',
        bgColor: '#250D12',
        borderColor: '#EF4444',
        position: 'top-right',
        variant: 'dark',
      });
    } else {
      badges.push({
        kind: 'force_star',
        label: `Balanced Force Mastery (Level ${forceLevel})`,
        accentColor: '#FBBF24',
        bgColor: '#231A0B',
        borderColor: '#E0A43E',
        position: 'top-right',
        variant: 'balance',
      });
    }
  }

  // 2. Decorated Career Medal for high rank tiers, career milestones, or life ribbons (bottom-right corner)
  const rankTier = input.highestRankTier ?? 1;
  const milestones = input.unlockedMilestoneCount ?? 0;
  const ribbons = input.unlockedRibbonCount ?? 0;
  if (rankTier >= 3 || milestones >= 1 || ribbons >= 2) {
    const honorDetails: string[] = [];
    if (rankTier >= 3) honorDetails.push(`Tier ${rankTier}`);
    if (milestones >= 1) honorDetails.push(`${milestones} Milestone${milestones === 1 ? '' : 's'}`);
    if (ribbons >= 2) honorDetails.push(`${ribbons} Ribbons`);
    badges.push({
      kind: 'career_medal',
      label: `Decorated Service (${honorDetails.join(' · ')})`,
      accentColor: '#F4D18C',
      bgColor: '#231B0E',
      borderColor: '#E0A43E',
      position: 'bottom-right',
    });
  }

  // 3. Wanted Poster for high criminal record, bounty heat, or underworld notoriety (bottom-left corner)
  const record = input.criminalRecord ?? 0;
  const heat = input.galacticHeat ?? 0;
  const notoriety = input.crimeNotoriety ?? 0;
  if (record >= 2 || heat >= 40 || notoriety >= 40) {
    const reasonParts: string[] = [];
    if (record >= 2) reasonParts.push(`Record ${record}`);
    if (heat >= 40) reasonParts.push(`Heat ${heat}`);
    if (notoriety >= 40) reasonParts.push(`Notoriety ${notoriety}`);
    badges.push({
      kind: 'wanted_poster',
      label: `Wanted Holo-Bounty (${reasonParts.join(' · ')})`,
      accentColor: '#FB923C',
      bgColor: '#26120B',
      borderColor: '#F97316',
      position: 'bottom-left',
    });
  }

  // 4. Active Injury med-alert (top-left corner)
  if (input.hasActiveInjury) {
    badges.push({
      kind: 'active_injury',
      label: 'Active Injury (Requires Med-Bay Treatment)',
      accentColor: '#FCA5A5',
      bgColor: '#281115',
      borderColor: '#EF4444',
      position: 'top-left',
    });
  }

  return badges;
}

