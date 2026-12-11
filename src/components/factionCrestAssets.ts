import type { FactionCrestKey } from '../engine/visualCatalog';

const crestUrl = (fileName: string): string =>
  new URL(`../assets/factions/${fileName}`, import.meta.url).href;

const galacticRepublicCrest = crestUrl('galactic_republic.svg');
const jediOrderCrest = crestUrl('jedi_order.svg');
const sithEmpireCrest = crestUrl('sith_empire.svg');
const cisSeparatistsCrest = crestUrl('cis_separatists.svg');
const galacticEmpireCrest = crestUrl('galactic_empire.svg');
const rebelAllianceCrest = crestUrl('rebel_alliance.svg');
const newRepublicCrest = crestUrl('new_republic.svg');
const firstOrderCrest = crestUrl('first_order.svg');
const resistanceCrest = crestUrl('resistance.svg');
const mandaloriansCrest = crestUrl('mandalorians.svg');
const huttCartelCrest = crestUrl('hutt_cartel.svg');
const crimsonDawnCrest = crestUrl('crimson_dawn.svg');
const pykeSyndicateCrest = crestUrl('pyke_syndicate.svg');
const bountyHuntersGuildCrest = crestUrl('bounty_hunters_guild.svg');
const independentCivilianCrest = crestUrl('independent_civilian.svg');
const chissAscendancyCrest = crestUrl('chiss_ascendancy.svg');
const blackSunCrest = crestUrl('black_sun.svg');
const corporateSectorCrest = crestUrl('corporate_sector_authority.svg');
const eternalAllianceCrest = crestUrl('eternal_alliance.svg');

export type CrestImageTreatment =
  | 'native'
  | 'invert_mono'
  | 'dark_color_boost'
  | 'photo_cover';

export interface LocalFactionCrestAsset {
  src: string;
  treatment: CrestImageTreatment;
}

export const LOCAL_FACTION_CREST_ASSETS: Record<FactionCrestKey, LocalFactionCrestAsset> = {
  galactic_republic: { src: galacticRepublicCrest, treatment: 'invert_mono' },
  jedi_order: { src: jediOrderCrest, treatment: 'dark_color_boost' },
  sith_empire: { src: sithEmpireCrest, treatment: 'invert_mono' },
  cis_separatists: { src: cisSeparatistsCrest, treatment: 'dark_color_boost' },
  galactic_empire: { src: galacticEmpireCrest, treatment: 'invert_mono' },
  rebel_alliance: { src: rebelAllianceCrest, treatment: 'native' },
  new_republic: { src: newRepublicCrest, treatment: 'native' },
  first_order: { src: firstOrderCrest, treatment: 'native' },
  resistance: { src: resistanceCrest, treatment: 'native' },
  mandalorians: { src: mandaloriansCrest, treatment: 'invert_mono' },
  hutt_cartel: { src: huttCartelCrest, treatment: 'dark_color_boost' },
  crimson_dawn: { src: crimsonDawnCrest, treatment: 'dark_color_boost' },
  pyke_syndicate: { src: pykeSyndicateCrest, treatment: 'native' },
  bounty_hunters_guild: { src: bountyHuntersGuildCrest, treatment: 'native' },
  independent_civilian: { src: independentCivilianCrest, treatment: 'invert_mono' },
  chiss_ascendancy: { src: chissAscendancyCrest, treatment: 'native' },
  black_sun: { src: blackSunCrest, treatment: 'invert_mono' },
  corporate_sector_authority: { src: corporateSectorCrest, treatment: 'native' },
  eternal_alliance: { src: eternalAllianceCrest, treatment: 'dark_color_boost' },
};
