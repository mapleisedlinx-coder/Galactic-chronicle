/**
 * Centralized UI modal/drawer visibility state reducer.
 * Consolidates overlapping boolean overlay flags from App.tsx into a single
 * predictable state machine so mobile back-navigation and modal exclusivity stay clean.
 */
export type UiModalKey =
  | 'menu'
  | 'hallOfFame'
  | 'holocronGuide'
  | 'holoCrawl'
  | 'legacyPoster'
  | 'saveSlots'
  | 'bountyModal'
  | 'underworldModal'
  | 'forceDuelModal'
  | 'livingCompanions'
  | 'galacticExchange'
  | 'canonDivergence'
  | 'dynastyVault'
  | 'holoBio'
  | 'starshipDeck'
  | 'shadowRivals'
  | 'tacticalShowdown'
  | 'lightsaberForge'
  | 'sabaccModal'
  | 'storyEngine'
  | 'crewStronghold'
  | 'conquestSquad'
  | 'convoyEspionage'
  | 'forceMando'
  | 'quickJump'
  | 'releaseNotes'
  | 'galacticHub'
  | 'commandSheet'
  | 'frontier'
  | 'jukebox'
  | 'localLoreMaster'
  | 'legacyOrderEchoes'
  | 'skillEncounters'
  | 'diplomaticSummit'
  | 'successionPreview';

export type UiModalFlags = Record<UiModalKey, boolean>;

export const INITIAL_UI_MODAL_FLAGS: UiModalFlags = {
  menu: false,
  hallOfFame: false,
  holocronGuide: false,
  holoCrawl: false,
  legacyPoster: false,
  saveSlots: false,
  bountyModal: false,
  underworldModal: false,
  forceDuelModal: false,
  livingCompanions: false,
  galacticExchange: false,
  canonDivergence: false,
  dynastyVault: false,
  holoBio: false,
  starshipDeck: false,
  shadowRivals: false,
  tacticalShowdown: false,
  lightsaberForge: false,
  sabaccModal: false,
  storyEngine: false,
  crewStronghold: false,
  conquestSquad: false,
  convoyEspionage: false,
  forceMando: false,
  quickJump: false,
  releaseNotes: false,
  galacticHub: false,
  commandSheet: false,
  frontier: false,
  jukebox: false,
  localLoreMaster: false,
  legacyOrderEchoes: false,
  skillEncounters: false,
  diplomaticSummit: false,
  successionPreview: false,
};

// Closing a nested view must preserve unrelated overlays such as save slots.
const expansion: UiModalKey[] = [
  'underworldModal',
  'galacticHub',
  'crewStronghold',
  'sabaccModal',
  'lightsaberForge',
  'tacticalShowdown',
  'canonDivergence',
  'localLoreMaster',
  'legacyOrderEchoes',
  'skillEncounters',
  'diplomaticSummit',
  'livingCompanions',
  'galacticExchange',
  'holoCrawl',
  'forceDuelModal',
  'bountyModal',
];
const navigation: UiModalKey[] = [
  ...expansion,
  'quickJump',
  'legacyPoster',
  'hallOfFame',
  'storyEngine',
  'holocronGuide',
  'releaseNotes',
  'successionPreview',
];
const modalGroups = { expansion, navigation };

// Escape and Done must agree on which overlays belong to navigation.
export function hasNavigationModal(flags: UiModalFlags): boolean {
  return navigation.some(key => flags[key]);
}

export type UiModalAction =
  | { type: 'close_group'; group: keyof typeof modalGroups }
  | { type: 'open'; modal: UiModalKey; exclusive?: boolean }
  | { type: 'close'; modal: UiModalKey }
  | { type: 'toggle'; modal: UiModalKey }
  | { type: 'set'; modal: UiModalKey; value: boolean }
  | { type: 'close_all' };

export function uiModalReducer(state: UiModalFlags, action: UiModalAction): UiModalFlags {
  switch (action.type) {
    case 'open': {
      if (action.exclusive) {
        return {
          ...INITIAL_UI_MODAL_FLAGS,
          [action.modal]: true,
        };
      }
      if (state[action.modal]) return state;
      return { ...state, [action.modal]: true };
    }
    case 'close': {
      if (!state[action.modal]) return state;
      return { ...state, [action.modal]: false };
    }
    case 'toggle':
      return { ...state, [action.modal]: !state[action.modal] };
    case 'set': {
      if (state[action.modal] === action.value) return state;
      return { ...state, [action.modal]: action.value };
    }
    case 'close_group': {
      const keys = modalGroups[action.group];
      if (!keys.some(key => state[key])) return state;
      const next = { ...state };
      for (const key of keys) next[key] = false;
      return next;
    }
    case 'close_all':
      return INITIAL_UI_MODAL_FLAGS;
    default:
      return state;
  }
}

export function getOpenUiModals(flags: UiModalFlags): UiModalKey[] {
  return (Object.keys(flags) as UiModalKey[]).filter((k) => flags[k]);
}
