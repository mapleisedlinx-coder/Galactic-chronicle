export type CharacterAgeStage = 'infant' | 'child' | 'teen' | 'adult' | 'elder';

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
  | 'nautolan_tresses';

export type CharacterAttireStyle =
  | 'mandalorian_armor'
  | 'jedi_robe'
  | 'sith_cowl'
  | 'imperial_uniform'
  | 'rebel_flight'
  | 'republic_uniform'
  | 'underworld_collar'
  | 'youth_tunic'
  | 'civilian_jacket';

export interface CharacterVisualInput {
  name: string;
  speciesId: string;
  factionId: string;
  age: number;
  forceSensitive?: boolean;
  forceAlignment?: number;
  currentJobId?: string | null;
  jobTitle?: string | null;
  alive?: boolean;
  incarcerated?: boolean;
  /** When true (e.g. Character Creator preview), keeps species face uncovered even for helmeted factions */
  showFaceInPreview?: boolean;
}

export interface CharacterVisualProfile {
  speciesId: string;
  headFeature: SpeciesHeadFeature;
  ageStage: CharacterAgeStage;
  attireStyle: CharacterAttireStyle;
  wearsMandoHelmet: boolean;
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
  variantIndex: number;
}

function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

export function deriveAgeStage(age: number): CharacterAgeStage {
  if (age < 4) return 'infant';
  if (age < 13) return 'child';
  if (age < 18) return 'teen';
  if (age < 58) return 'adult';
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

function deriveAttireStyle(
  factionId: string,
  jobTitle: string | null | undefined,
  ageStage: CharacterAgeStage,
  showFaceInPreview: boolean
): {
  attireStyle: CharacterAttireStyle;
  outfitPrimary: string;
  outfitTrim: string;
  frameRingColor: string;
  wearsMandoHelmet: boolean;
} {
  const titleLower = (jobTitle ?? '').toLowerCase();
  const isYouth = !showFaceInPreview && (ageStage === 'infant' || ageStage === 'child');

  if (factionId === 'jedi_order' || /jedi|padawan|je'daii|kyber/.test(titleLower)) {
    return {
      attireStyle: isYouth ? 'youth_tunic' : 'jedi_robe',
      outfitPrimary: '#8C6D4F',
      outfitTrim: '#D7C09E',
      frameRingColor: '#4EA8DE',
      wearsMandoHelmet: false,
    };
  }

  if (
    factionId === 'sith_empire' ||
    /sith|inquisitor|darth|acolyte/.test(titleLower)
  ) {
    return {
      attireStyle: isYouth ? 'youth_tunic' : 'sith_cowl',
      outfitPrimary: '#241B22',
      outfitTrim: '#C9474C',
      frameRingColor: '#C9474C',
      wearsMandoHelmet: false,
    };
  }

  if (factionId === 'mandalorians' || /mandalorian|beskar|alor|armorer/.test(titleLower)) {
    return {
      attireStyle: isYouth ? 'youth_tunic' : 'mandalorian_armor',
      outfitPrimary: '#3D5368',
      outfitTrim: '#E0A43E',
      frameRingColor: '#E0A43E',
      wearsMandoHelmet: !showFaceInPreview && (ageStage === 'adult' || ageStage === 'elder'),
    };
  }

  if (
    factionId === 'galactic_empire' ||
    factionId === 'first_order' ||
    /imperial|stormtrooper|moff|admiral|first order/.test(titleLower)
  ) {
    return {
      attireStyle: isYouth ? 'youth_tunic' : 'imperial_uniform',
      outfitPrimary: '#36414F',
      outfitTrim: '#94A3B8',
      frameRingColor: '#8B9BB0',
      wearsMandoHelmet: false,
    };
  }

  if (
    factionId === 'rebel_alliance' ||
    factionId === 'resistance' ||
    /rebel|resistance|x-wing|pilot/.test(titleLower)
  ) {
    return {
      attireStyle: isYouth ? 'youth_tunic' : 'rebel_flight',
      outfitPrimary: '#B85B34',
      outfitTrim: '#E5E7EB',
      frameRingColor: '#D97736',
      wearsMandoHelmet: false,
    };
  }

  if (
    factionId === 'galactic_republic' ||
    factionId === 'new_republic' ||
    factionId === 'separatist_alliance'
  ) {
    return {
      attireStyle: isYouth ? 'youth_tunic' : 'republic_uniform',
      outfitPrimary: factionId === 'separatist_alliance' ? '#2F435E' : '#4D323A',
      outfitTrim: '#E0A43E',
      frameRingColor: factionId === 'separatist_alliance' ? '#60A5FA' : '#E0A43E',
      wearsMandoHelmet: false,
    };
  }

  if (
    factionId === 'hutt_cartel' ||
    factionId === 'crimson_dawn' ||
    factionId === 'pyke_syndicate' ||
    factionId === 'bounty_hunters_guild'
  ) {
    return {
      attireStyle: isYouth ? 'youth_tunic' : 'underworld_collar',
      outfitPrimary: '#3A2E2B',
      outfitTrim: factionId === 'crimson_dawn' ? '#D65A5A' : '#C89B4F',
      frameRingColor: factionId === 'crimson_dawn' ? '#D65A5A' : '#C89B4F',
      wearsMandoHelmet: false,
    };
  }

  return {
    attireStyle: isYouth ? 'youth_tunic' : 'civilian_jacket',
    outfitPrimary: '#2F4156',
    outfitTrim: '#94A3B8',
    frameRingColor: '#64748B',
    wearsMandoHelmet: false,
  };
}

/**
 * Deterministically derives a stylized Star Wars portrait profile from a character's
 * species, name, age, faction, Force attunement, and life status.
 */
export function deriveCharacterVisual(input: CharacterVisualInput): CharacterVisualProfile {
  const seed = hashSeed(`${input.name.trim().toLowerCase()}|${input.speciesId}`);
  const ageStage = deriveAgeStage(input.age);
  const showFaceInPreview = Boolean(input.showFaceInPreview);
  const attire = deriveAttireStyle(
    input.factionId,
    input.jobTitle,
    ageStage,
    showFaceInPreview
  );

  let headFeature: SpeciesHeadFeature = 'human_hair';
  let skinPrimary = HUMAN_SKIN_PALETTES[seed % HUMAN_SKIN_PALETTES.length].primary;
  let skinShadow = HUMAN_SKIN_PALETTES[seed % HUMAN_SKIN_PALETTES.length].shadow;
  let accentFeatureColor = '#E0A43E';
  let eyeColor = '#1E293B';
  let hairColor =
    ageStage === 'elder'
      ? '#CBD5E1'
      : HUMAN_HAIR_COLORS[(seed >> 3) % HUMAN_HAIR_COLORS.length];

  switch (input.speciesId) {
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

  return {
    speciesId: input.speciesId,
    headFeature,
    ageStage,
    attireStyle: attire.attireStyle,
    wearsMandoHelmet: attire.wearsMandoHelmet,
    skinPrimary,
    skinShadow,
    accentFeatureColor,
    eyeColor,
    hairColor,
    outfitPrimary: isIncarcerated ? '#7C4324' : attire.outfitPrimary,
    outfitTrim: isIncarcerated ? '#D97736' : attire.outfitTrim,
    backdropStart: '#16202E',
    backdropEnd: '#0D131C',
    frameRingColor: isDeceased
      ? '#64748B'
      : isIncarcerated
        ? '#D97736'
        : forceAuraColor ?? attire.frameRingColor,
    forceAuraColor,
    isDeceased,
    isIncarcerated,
    variantIndex: seed % 4,
  };
}
