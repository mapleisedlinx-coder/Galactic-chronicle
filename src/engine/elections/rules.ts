import electionsJson from '../../data/elections.json';
import type {
  CharacterState,
  ElectionCatalogData,
  ElectionRegimeMode,
  ElectionRegimeModeDef,
  ElectionState,
  ElectionTierDef,
  GameCatalog,
  LegislativeBillDef,
} from '../types';

export type { RngFn } from '../enginePrimitives';

export const ADULT_POLITICAL_FLOOR_AGE = 16;

export const NON_POLITICAL_CAREER_FACTIONS = new Set([
  'jedi_order',
  'bounty_hunters_guild',
  'hutt_cartel',
  'crimson_dawn',
  'pyke_syndicate',
  'black_sun',
  'mandalorians',
]);

export function getElectionCatalog(catalog?: GameCatalog): ElectionCatalogData {
  return catalog?.elections ?? (electionsJson as unknown as ElectionCatalogData);
}

export function resolveElectionRegimeMode(
  factionId: string,
  catalog?: GameCatalog
): ElectionRegimeModeDef {
  const ec = getElectionCatalog(catalog);
  const modes = Object.values(ec.regimeModes);
  for (const mode of modes) {
    if (mode.factions.includes(factionId)) {
      return mode;
    }
  }
  return ec.regimeModes.democratic_election;
}

export function getLegislativeBills(catalog?: GameCatalog): LegislativeBillDef[] {
  const ec = getElectionCatalog(catalog);
  return ec.legislativeBills ?? [];
}

export function getRallyApplausePhrases(
  factionId: string,
  catalog?: GameCatalog
): string[] {
  const regime = resolveElectionRegimeMode(factionId, catalog);
  if (regime.rallyApplausePhrases && regime.rallyApplausePhrases.length > 0) {
    return regime.rallyApplausePhrases;
  }
  return ['Standing Ovation!', 'Cheers Erupt!', 'Supporters Rallied!'];
}

export function resolveLocalizedOfficeTitle(
  tierDef: ElectionTierDef,
  regimeMode: ElectionRegimeMode,
  factionId: string,
  eraId: string
): string {
  const eraOverride = tierDef.eraTitleOverrides?.[eraId]?.[regimeMode];
  if (eraOverride) return eraOverride;
  const factionOverride = tierDef.factionTitleOverrides?.[factionId];
  if (factionOverride) return factionOverride;
  return tierDef.defaultTitles[regimeMode] ?? tierDef.name;
}

export function ensureElectionState(
  state: Pick<CharacterState, 'electionState'>
): ElectionState {
  const raw = state.electionState;
  if (!raw || typeof raw !== 'object') {
    return {
      activeCampaign: null,
      heldOffice: null,
      pendingResolution: null,
      history: [],
    };
  }
  return {
    activeCampaign: raw.activeCampaign ?? null,
    heldOffice: raw.heldOffice ?? null,
    pendingResolution: raw.pendingResolution ?? null,
    history: Array.isArray(raw.history) ? raw.history : [],
    authorityTransitions:Array.isArray(raw.authorityTransitions)?raw.authorityTransitions.slice(0,40).filter(r=>r&&[r.owner,r.route,r.eraId,r.planetId,r.factionId,r.controllerId,r.sourceId,r.reason].every(v=>typeof v==='string'&&v.length>0&&v.length<=400)&&Number.isSafeInteger(r.year)&&['office-ended','campaign-ended'].includes(r.kind)).map(r=>({owner:r.owner,route:r.route,eraId:r.eraId,year:r.year,planetId:r.planetId,factionId:r.factionId,controllerId:r.controllerId,sourceId:r.sourceId,kind:r.kind,reason:r.reason})):undefined,
  };
}
