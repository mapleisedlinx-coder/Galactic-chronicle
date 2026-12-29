import type { QuickTravelReachStatus } from './types';

export function getReachabilityColors(status: QuickTravelReachStatus): {
  dotFill: string;
  dotStroke: string;
  arcStroke: string;
  statusText: string;
} {
  switch (status) {
    case 'home_base':
      return {
        dotFill: '#E0A43E',
        dotStroke: '#FFF3D6',
        arcStroke: '#E0A43E',
        statusText: 'Current location',
      };
    case 'ship_direct':
      return {
        dotFill: '#4EA8DE',
        dotStroke: '#B8E4FF',
        arcStroke: '#4EA8DE',
        statusText: 'Ship Jump',
      };
    case 'commercial':
      return {
        dotFill: '#4EBA87',
        dotStroke: '#B7F0D3',
        arcStroke: '#4EBA87',
        statusText: 'Commercial',
      };
    case 'insufficient_credits':
      return {
        dotFill: '#7B8BA0',
        dotStroke: '#CBD5E1',
        arcStroke: '#64748B',
        statusText: 'Low Credits',
      };
    case 'locked_ship':
    default:
      return {
        dotFill: '#A84252',
        dotStroke: '#F09AA7',
        arcStroke: '#6E2A35',
        statusText: 'Ship-Locked',
      };
  }
}

export const SMUGGLING_CORRIDORS = [
  { id: 'route_kessel_run', from: 'kessel', to: 'tatooine', label: 'Kessel Run' },
  { id: 'route_triellus_spice', from: 'nar_shaddaa', to: 'tatooine', label: 'Triellus Spice' },
  { id: 'route_corellian_shadow', from: 'corellia', to: 'coruscant', label: 'Corellian Shadow' },
  { id: 'route_canto_bight_vault', from: 'canto_bight', to: 'ord_mantell', label: 'Canto Vault' },
  { id: 'route_mandalore_beskar', from: 'mandalore', to: 'dathomir', label: 'Beskar Conduit' },
  { id: 'route_hutt_bootana', from: 'nar_shaddaa', to: 'ryloth', label: 'Bootana Ring' },
  { id: 'route_unknown_kyber', from: 'ilum', to: 'csilla', label: 'Kyber Drift' },
  { id: 'route_lothal_black_rail', from: 'lothal', to: 'mon_cala', label: 'Lothal Rail' },
] as const;
