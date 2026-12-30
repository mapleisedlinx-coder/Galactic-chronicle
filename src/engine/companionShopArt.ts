import type { CustomDroidModelId, ExoticCreatureSpeciesId } from './types';

type ArtworkId=CustomDroidModelId|ExoticCreatureSpeciesId;
const artwork: Record<ArtworkId,string>={
  astromech_r_series:'astromech_r_series',
  protocol_3po:'protocol_3po',
  assassin_hk_ig:'assassin_hk_ig',
  explorer_bd_unit:'explorer_bd_unit',
  med_21b_surgical:'med_21b_surgical',
  loth_cat:'loth_cat',
  tooka:'tooka',
  voorpak:'voorpak',
  massiff_tracker:'massiff_tracker',
  blurrg_mount:'blurrg_mount',
  juvenile_rancor:'juvenile_rancor',
};

export function companionShopArt(id:string):string|undefined {
  return Object.prototype.hasOwnProperty.call(artwork,id) ? './art/companions/'+artwork[id as ArtworkId]+'.svg' : undefined;
}
