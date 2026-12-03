import portraitJediMystic from '../assets/images/portrait_jedi_mystic_1796248721251.jpg';
import portraitSithAcolyte from '../assets/images/portrait_sith_acolyte_1796248722223.jpg';
import portraitImperialOfficer from '../assets/images/portrait_imperial_officer_1796248722981.jpg';
import portraitSpacerCaptain from '../assets/images/portrait_spacer_captain_1796248722933.jpg';
import portraitTwilekEnvoy from '../assets/images/portrait_twilek_envoy_1796248723655.jpg';
import portraitZabrak from '../assets/images/portrait_zabrak.jpg';
import portraitSithPureblood from '../assets/images/portrait_sith_pureblood.jpg';
import portraitTogruta from '../assets/images/portrait_togruta.jpg';
import portraitNautolan from '../assets/images/portrait_nautolan.jpg';
import portraitChiss from '../assets/images/portrait_chiss.jpg';
import portraitMirialan from '../assets/images/portrait_mirialan.jpg';
import portraitMiraluka from '../assets/images/portrait_miraluka.jpg';
import portraitBothan from '../assets/images/portrait_bothan.jpg';
import portraitLasat from '../assets/images/portrait_lasat_1796250391281.jpg';
import portraitRodian from '../assets/images/portrait_rodian_1796250389870.jpg';
import portraitMonCalamari from '../assets/images/portrait_mon_calamari_1796250395047.jpg';
import portraitKelDor from '../assets/images/portrait_kel_dor_1796250394968.jpg';
import type { CharacterVisualInput, CharacterVisualProfile } from '../engine/characterVisual';

export interface ResolvedPainterlyPortrait {
  src: string;
  archetypeLabel: string;
  /** Subtle deterministic CSS filter for species pigmentation or age stage variation */
  filterStyle?: string;
}

const TWILEK_HUE_FILTERS = [
  'none',
  'hue-rotate(-42deg) saturate(0.96)',
  'hue-rotate(155deg) saturate(1.04)',
  'hue-rotate(65deg) saturate(0.95)',
];

const ZABRAK_HUE_FILTERS = [
  'none',
  'hue-rotate(-10deg) saturate(1.08)',
  'hue-rotate(14deg) saturate(0.92) brightness(1.04)',
  'none',
];

const MIRIALAN_HUE_FILTERS = [
  'none',
  'hue-rotate(14deg) saturate(0.96)',
  'hue-rotate(-12deg) saturate(1.05)',
  'none',
];

function combineFilters(...filters: Array<string | undefined>): string | undefined {
  const parts = filters.filter((f): f is string => Boolean(f && f !== 'none'));
  return parts.length > 0 ? parts.join(' ') : undefined;
}

/**
 * Resolves a bespoke painterly portrait asset when it authentically matches
 * the character's species, helmet state, faction, attire, and Force path.
 *
 * Returns `null` for:
 * - Adult helmeted Mandalorians (routed to the 128px brushed-beskar T-visor renderer)
 * - Infants and young children during live gameplay (routed to the sculpted youth renderer)
 * - Wookiee (routed to the textured 128px chiaroscuro Wookiee illustration engine)
 */
export function resolvePainterlyPortrait(
  profile: CharacterVisualProfile,
  input: CharacterVisualInput
): ResolvedPainterlyPortrait | null {
  // Adult Mandalorians always display their Beskar T-visor helmet
  if (profile.wearsMandoHelmet) {
    return null;
  }

  // Infants and young children use the sculpted youth portrait renderer
  if (!input.showFaceInPreview && (profile.ageStage === 'infant' || profile.ageStage === 'child')) {
    return null;
  }

  const elderFilter =
    profile.ageStage === 'elder' ? 'contrast(1.04) saturate(0.86)' : undefined;

  switch (profile.speciesId) {
    case 'twilek':
      return {
        src: portraitTwilekEnvoy,
        archetypeLabel: "Twi'lek Galactic Envoy",
        filterStyle: combineFilters(
          TWILEK_HUE_FILTERS[profile.variantIndex % TWILEK_HUE_FILTERS.length],
          elderFilter
        ),
      };
    case 'zabrak':
      return {
        src: portraitZabrak,
        archetypeLabel: 'Zabrak Warrior',
        filterStyle: combineFilters(
          ZABRAK_HUE_FILTERS[profile.variantIndex % ZABRAK_HUE_FILTERS.length],
          elderFilter
        ),
      };
    case 'sith_pureblood':
      return {
        src: portraitSithPureblood,
        archetypeLabel: 'Sith Pureblood Aristocrat',
        filterStyle: elderFilter,
      };
    case 'togruta':
      return {
        src: portraitTogruta,
        archetypeLabel: 'Togruta Sentinel',
        filterStyle: elderFilter,
      };
    case 'nautolan':
      return {
        src: portraitNautolan,
        archetypeLabel: 'Nautolan Pathfinder',
        filterStyle: elderFilter,
      };
    case 'chiss':
      return {
        src: portraitChiss,
        archetypeLabel: 'Chiss Tactician',
        filterStyle: elderFilter,
      };
    case 'mirialan':
      return {
        src: portraitMirialan,
        archetypeLabel: 'Mirialan Wayseeker',
        filterStyle: combineFilters(
          MIRIALAN_HUE_FILTERS[profile.variantIndex % MIRIALAN_HUE_FILTERS.length],
          elderFilter
        ),
      };
    case 'miraluka':
      return {
        src: portraitMiraluka,
        archetypeLabel: 'Miraluka Force Seer',
        filterStyle: elderFilter,
      };
    case 'bothan':
      return {
        src: portraitBothan,
        archetypeLabel: 'Bothan Spymaster',
        filterStyle: elderFilter,
      };
    case 'lasat':
      return {
        src: portraitLasat,
        archetypeLabel: 'Lasat Honor Guard',
        filterStyle: elderFilter,
      };
    case 'rodian':
      return {
        src: portraitRodian,
        archetypeLabel: 'Rodian Bounty Tracker',
        filterStyle: elderFilter,
      };
    case 'mon_calamari':
      return {
        src: portraitMonCalamari,
        archetypeLabel: 'Mon Calamari Fleet Admiral',
        filterStyle: elderFilter,
      };
    case 'kel_dor':
      return {
        src: portraitKelDor,
        archetypeLabel: 'Kel Dor Force Mystic',
        filterStyle: elderFilter,
      };
    case 'human':
      break;
    default:
      return null;
  }

  const alignment = input.forceAlignment ?? 0;

  // Dark Side / Sith Acolyte
  if (
    profile.attireStyle === 'sith_cowl' ||
    input.factionId === 'sith_empire' ||
    (input.forceSensitive && alignment <= -30)
  ) {
    return {
      src: portraitSithAcolyte,
      archetypeLabel: 'Sith Acolyte',
      filterStyle: elderFilter,
    };
  }

  // Light Side / Jedi Mystic
  if (
    profile.attireStyle === 'jedi_robe' ||
    input.factionId === 'jedi_order' ||
    (input.forceSensitive && alignment >= 20)
  ) {
    return {
      src: portraitJediMystic,
      archetypeLabel: 'Jedi Mystic',
      filterStyle: elderFilter,
    };
  }

  // Military / Naval / State Officer
  if (
    profile.attireStyle === 'imperial_uniform' ||
    profile.attireStyle === 'republic_uniform' ||
    input.factionId === 'galactic_empire' ||
    input.factionId === 'first_order' ||
    input.factionId === 'galactic_republic' ||
    input.factionId === 'new_republic' ||
    input.factionId === 'separatist_alliance'
  ) {
    return {
      src: portraitImperialOfficer,
      archetypeLabel: 'Galactic Fleet Officer',
      filterStyle: elderFilter,
    };
  }

  // Outer Rim Pilot, Rebel, Smuggler, Bounty Hunter, Civilian, Unhelmeted Mandalorian
  return {
    src: portraitSpacerCaptain,
    archetypeLabel: 'Outer Rim Spacer',
    filterStyle: elderFilter,
  };
}
