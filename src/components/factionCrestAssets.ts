import type { FactionCrestKey } from '../engine/visualCatalog';

import galacticRepublicCrest from '../assets/factions/galactic_republic.svg';
import jediOrderCrest from '../assets/factions/jedi_order.svg';
import sithEmpireCrest from '../assets/factions/sith_empire.svg';
import cisSeparatistsCrest from '../assets/factions/cis_separatists.svg';
import galacticEmpireCrest from '../assets/factions/galactic_empire.svg';
import rebelAllianceCrest from '../assets/factions/rebel_alliance.svg';
import newRepublicCrest from '../assets/factions/new_republic.svg';
import firstOrderCrest from '../assets/factions/first_order.svg';
import resistanceCrest from '../assets/factions/resistance.svg';
import mandaloriansCrest from '../assets/factions/mandalorians.svg';
import huttCartelCrest from '../assets/factions/hutt_cartel.svg';
import crimsonDawnCrest from '../assets/factions/crimson_dawn.svg';
import pykeSyndicateCrest from '../assets/factions/pyke_syndicate.jpg';
import bountyHuntersGuildCrest from '../assets/factions/bounty_hunters_guild.png';
import independentCivilianCrest from '../assets/factions/independent_civilian.svg';
import chissAscendancyCrest from '../assets/factions/chiss_ascendancy.svg';
import blackSunCrest from '../assets/factions/black_sun.svg';
import corporateSectorCrest from '../assets/factions/corporate_sector_authority.svg';
import eternalAllianceCrest from '../assets/factions/eternal_alliance.svg';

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
  pyke_syndicate: { src: pykeSyndicateCrest, treatment: 'photo_cover' },
  bounty_hunters_guild: { src: bountyHuntersGuildCrest, treatment: 'photo_cover' },
  independent_civilian: { src: independentCivilianCrest, treatment: 'invert_mono' },
  chiss_ascendancy: { src: chissAscendancyCrest, treatment: 'native' },
  black_sun: { src: blackSunCrest, treatment: 'invert_mono' },
  corporate_sector_authority: { src: corporateSectorCrest, treatment: 'native' },
  eternal_alliance: { src: eternalAllianceCrest, treatment: 'dark_color_boost' },
};
