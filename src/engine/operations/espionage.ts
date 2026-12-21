import { clampRange as clamp } from '../limits';
import { spendActionPoint } from '../actionPoints';
import type { CharacterState, EspionageIdentityState, EspionageOpId, SecretHandlerId } from '../types';
import { getLoadoutCheckBonuses } from '../sandbox/loadouts';
import { applyScaledStatMods } from '../statGrowth';
import { makeChronicle } from './results';
import type { SystemActionResult } from './results';

// ============================================================================
// #5 SECRET IDENTITY, DOUBLE-AGENT ESPIONAGE & FULCRUM NETWORK
// ============================================================================
export interface SecretHandlerDef {
  id: SecretHandlerId;
  name: string;
  tagline: string;
  defaultCodename: string;
}

export const SECRET_HANDLER_CATALOG: SecretHandlerDef[] = [
  {
    id: 'rebel_fulcrum',
    name: 'Rebel Fulcrum Network',
    tagline: 'Encrypted Rebel intelligence cells feeding fleet movements & liberation ops.',
    defaultCodename: 'Fulcrum-Nine',
  },
  {
    id: 'isb_sleeper_cell',
    name: 'Imperial Security Bureau Sleeper',
    tagline: 'Deep-cover counter-insurgency asset filing blind-drop sector dossiers.',
    defaultCodename: 'Black-Cipher',
  },
  {
    id: 'cis_shadow_intel',
    name: 'Separatist Shadow Directorate',
    tagline: 'Corporate-funded espionage network sabotaging rival shipyards & Republic lanes.',
    defaultCodename: 'Ghost-Relay',
  },
  {
    id: 'hutt_informant_ring',
    name: 'Hutt Kajidic Informant Ring',
    tagline: 'Underworld brokers paying steep credits for customs codes and blackmail.',
    defaultCodename: 'Nal-Whisper',
  },
  {
    id: 'jedi_shadow_watch',
    name: 'Jedi Shadow Watch',
    tagline: 'Covert Force-aligned sentinels dismantling dark-side artifacts and tyrannies.',
    defaultCodename: 'Ashla-Veil',
  },
];

export function getEraAccurateSecretHandlers(eraId?: string): SecretHandlerDef[] {
  const era = (eraId ?? '').toLowerCase();
  if (era === 'dawn_of_jedi' || era === 'dawn_of_the_jedi') {
    return [
      {
        id: 'rebel_fulcrum',
        name: 'Tythonian Freedom Watch',
        tagline: 'Covert resistance cells opposing the Despot Army across the Settled Worlds.',
        defaultCodename: 'Tho-Yor-Nine',
      },
      {
        id: 'isb_sleeper_cell',
        name: 'Rakatan Infinite Empire Hounds',
        tagline: 'Deep-cover Force-hound informants mapping Tythonian defenses from the shadows.',
        defaultCodename: 'Byss-Cipher',
      },
      {
        id: 'cis_shadow_intel',
        name: 'Shikaakwa Syndicate Directorate',
        tagline: 'Clan-funded espionage ring sabotaging rival strongholds and forge caravans.',
        defaultCodename: 'Kesh-Relay',
      },
      {
        id: 'hutt_informant_ring',
        name: 'Underworld Artifact Broker Ring',
        tagline: 'Smuggler brokers paying steep credits for temple relics and blackmail.',
        defaultCodename: 'Kaleth-Whisper',
      },
      {
        id: 'jedi_shadow_watch',
        name: 'Je’daii Shadow Sentinels',
        tagline: 'Covert Ashla-Bogan balance keepers hunting forbidden dark-side alchemists.',
        defaultCodename: 'Ashla-Veil',
      },
    ];
  }
  if (era === 'old_republic' || era === 'mandalorian_wars') {
    return [
      {
        id: 'rebel_fulcrum',
        name: 'Republic Strategic Info Service (SIS)',
        tagline: 'Encrypted Republic intelligence cells tracking Sith & Mandalorian fleet vectors.',
        defaultCodename: 'Aurek-Nine',
      },
      {
        id: 'isb_sleeper_cell',
        name: 'Sith Imperial Intelligence Sleeper',
        tagline: 'Deep-cover Dromund Kaas cipher agent filing blind-drop sector dossiers.',
        defaultCodename: 'Cipher-Nine',
      },
      {
        id: 'cis_shadow_intel',
        name: 'GenoHaradan & Exchange Directorate',
        tagline: 'Shadowy guild network manipulating planetary governors and Czerka shipyards.',
        defaultCodename: 'Star-Forge-Relay',
      },
      {
        id: 'hutt_informant_ring',
        name: 'Hutt Kajidic Informant Ring',
        tagline: 'Nar Shaddaa brokers paying steep credits for customs codes and blackmail.',
        defaultCodename: 'Nal-Whisper',
      },
      {
        id: 'jedi_shadow_watch',
        name: 'Jedi Covenant Shadow Watch',
        tagline: 'Covert consular sentinels hunting Sith holocrons and dark-side resurgence.',
        defaultCodename: 'Ashla-Veil',
      },
    ];
  }
  if (era === 'high_republic' || era === 'fall_of_jedi' || era === 'late_republic') {
    return [
      {
        id: 'rebel_fulcrum',
        name: 'Republic Judiciary Intelligence',
        tagline: 'Covert Republic marshals & sector envoys safeguarding Outer Rim beacons.',
        defaultCodename: 'Starlight-Nine',
      },
      {
        id: 'isb_sleeper_cell',
        name: 'Sith Grand Plan Cabal Sleeper',
        tagline: 'Deep-cover Banite operative subverting Senate committees from within.',
        defaultCodename: 'Damask-Cipher',
      },
      {
        id: 'cis_shadow_intel',
        name: 'Nihil & Trade Directorate Shadow Net',
        tagline: 'Raider & corporate espionage network sabotaging hyperspace lanes and tariffs.',
        defaultCodename: 'Gaze-Relay',
      },
      {
        id: 'hutt_informant_ring',
        name: 'Hutt Kajidic Informant Ring',
        tagline: 'Underworld brokers paying steep credits for customs codes and blackmail.',
        defaultCodename: 'Nal-Whisper',
      },
      {
        id: 'jedi_shadow_watch',
        name: 'Jedi Shadow Watch',
        tagline: 'Covert Force-aligned sentinels dismantling dark-side artifacts and cults.',
        defaultCodename: 'Ashla-Veil',
      },
    ];
  }
  if (era === 'clone_wars') {
    return [
      {
        id: 'rebel_fulcrum',
        name: 'Republic Clone Intelligence & Fulcrum',
        tagline: 'Encrypted GAR & resistance cells feeding Separatist fleet movements.',
        defaultCodename: 'Fulcrum-Prime',
      },
      {
        id: 'isb_sleeper_cell',
        name: 'Chancellor’s Red-Guard Sleeper Cell',
        tagline: 'Deep-cover Coruscant security asset filing classified Order directives.',
        defaultCodename: 'Black-Cipher',
      },
      {
        id: 'cis_shadow_intel',
        name: 'Separatist Shadow Directorate',
        tagline: 'Corporate-funded CIS espionage network sabotaging Republic shipyards.',
        defaultCodename: 'Ghost-Relay',
      },
      {
        id: 'hutt_informant_ring',
        name: 'Hutt Kajidic Informant Ring',
        tagline: 'Underworld brokers paying steep credits for warfront supply codes.',
        defaultCodename: 'Nal-Whisper',
      },
      {
        id: 'jedi_shadow_watch',
        name: 'Jedi Temple Shadow Watch',
        tagline: 'Covert Jedi sentinels investigating dark-side acolytes behind the war.',
        defaultCodename: 'Ashla-Veil',
      },
    ];
  }
  if (era === 'new_republic' || era === 'rise_of_first_order' || era === 'rise_of_the_first_order' || era === 'new_jedi_order') {
    return [
      {
        id: 'rebel_fulcrum',
        name: 'New Republic Intelligence & Resistance Net',
        tagline: 'Encrypted reconnaissance cells tracking Imperial Remnant & First Order buildups.',
        defaultCodename: 'Fulcrum-Alpha',
      },
      {
        id: 'isb_sleeper_cell',
        name: 'First Order / Remnant Security Sleeper',
        tagline: 'Deep-cover shadow council asset filing blind-drop sector dossiers.',
        defaultCodename: 'Eclipse-Cipher',
      },
      {
        id: 'cis_shadow_intel',
        name: 'Crimson & Red Key Shadow Directorate',
        tagline: 'Syndicate-funded espionage ring siphoning New Republic demilitarization depots.',
        defaultCodename: 'Ghost-Relay',
      },
      {
        id: 'hutt_informant_ring',
        name: 'Hutt Kajidic Informant Ring',
        tagline: 'Underworld brokers paying steep credits for customs codes and blackmail.',
        defaultCodename: 'Nal-Whisper',
      },
      {
        id: 'jedi_shadow_watch',
        name: 'Praxeum Jedi Shadow Watch',
        tagline: 'Covert New Jedi Order sentinels guarding against Sith and extra-galactic threats.',
        defaultCodename: 'Ashla-Veil',
      },
    ];
  }
  return SECRET_HANDLER_CATALOG;
}

export function establishSecretIdentity(
  state: CharacterState,
  handlerId: SecretHandlerId,
  customCodename?: string
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.age < 18) {
    return { state, success: false, message: 'Double-agent operations require Age 18+.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Cannot establish a covert identity while imprisoned.' };
  }
  const eraHandlers = getEraAccurateSecretHandlers(state.eraId);
  const def = eraHandlers.find((h) => h.id === handlerId) ?? SECRET_HANDLER_CATALOG.find((h) => h.id === handlerId);
  if (!def) {
    return { state, success: false, message: 'Unknown covert handler network.' };
  }
  const codename = (customCodename ?? '').trim() || def.defaultCodename;
  const nextEspionage: EspionageIdentityState = {
    active: true,
    codename,
    handlerId: def.id,
    handlerName: def.name,
    coverIntegrity: 85,
    opsCompleted: 0,
    creditsSiphoned: 0,
    compromised: false,
  };
  const nextState: CharacterState = {
    ...state,
    espionage: nextEspionage,
    chronicle: [
      makeChronicle(
        state,
        'esp_start',
        'milestone',
        `Double Life Activated: "${codename}"`,
        `Established an encrypted dead-drop with ${def.name} under codename "${codename}" (Cover Integrity 85%).`
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };
  return {
    state: nextState,
    success: true,
    message: `Covert identity "${codename}" active with ${def.name}.`,
  };
}

export function executeEspionageOp(
  state: CharacterState,
  opId: EspionageOpId,
  rng: () => number = Math.random
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot run covert ops while incarcerated.' };
  if (state.age < 18) return { state, success: false, message: 'Covert espionage operations require Age 18+.' };
  const apPrecheck = spendActionPoint(state, `espionage:${opId}`);
  if (!apPrecheck.allowed) return { state, success: false, message: apPrecheck.message };
  const esp = state.espionage;
  if (!esp || !esp.active) {
    return { state, success: false, message: 'Establish a Secret Identity first.' };
  }
  if (esp.lastOpYear === state.currentYear && opId !== 'reinforce_cover') {
    return { state, success: false, message: 'Already ran a covert mission this year (you may still Reinforce Cover).' };
  }

  const bonuses = getLoadoutCheckBonuses(state);
  const effIntellect = state.stats.intellect + bonuses.all + bonuses.intellect;
  const effCharisma = state.stats.charisma + bonuses.all + bonuses.charisma;
  const shadowRelayLv = state.stronghold?.wingLevels?.shadow_relay ?? 0;

  if (opId === 'reinforce_cover') {
    const cost = 1800;
    if (state.credits < cost) {
      return { state, success: false, message: `Cover scrub requires ${cost.toLocaleString()} credits.` };
    }
    const gain = 26 + Math.floor(effIntellect * 0.12) + shadowRelayLv * 3;
    const nextCover = clamp(esp.coverIntegrity + gain, 0, 100);
    const nextState: CharacterState = {
      ...apPrecheck.state,
      credits: state.credits - cost,
      espionage: {
        ...esp,
        coverIntegrity: nextCover,
      },
      chronicle: [
        makeChronicle(
          state,
          'esp_cover',
          'life',
          `Cover Reinforced (${esp.codename})`,
          `Scrubbed holo-logs and rotated encrypted transponders. Cover Integrity rose to ${nextCover}%.`
        ),
        ...state.chronicle,
      ].slice(0, 120),
    };
    return { state: nextState, success: true, message: `Cover Integrity restored to ${nextCover}%.` };
  }

  const opCfg: Record<
    Exclude<EspionageOpId, 'reinforce_cover'>,
    { label: string; coverCost: number; payout: number; intellectBonus: number }
  > = {
    leak_classified_intel: {
      label: 'Leak Sector Fleet Schedules',
      coverCost: 16,
      payout: 7200,
      intellectBonus: 2,
    },
    sabotage_supply_line: {
      label: 'Sabotage Military Supply Depot',
      coverCost: 24,
      payout: 12800,
      intellectBonus: 2,
    },
    siphon_black_budget: {
      label: 'Siphon Off-Ledger Black Budget',
      coverCost: 28,
      payout: 18500,
      intellectBonus: 1,
    },
  };

  const op = opCfg[opId];
  const mitigation = Math.floor(effIntellect * 0.08 + effCharisma * 0.06) + shadowRelayLv * 2;
  const actualCoverDrop = Math.max(6, op.coverCost - mitigation + Math.floor(rng() * 6));
  const nextCover = clamp(esp.coverIntegrity - actualCoverDrop, 0, 100);

  if (nextCover <= 0) {
    // Cover blown!
    const nextState: CharacterState = {
      ...apPrecheck.state,
      galactic_heat: clamp(state.galactic_heat + 35, 0, 100),
      criminalRecord: state.criminalRecord + 1,
      factionRep: {
        ...state.factionRep,
        [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) - 28, -100, 100),
      },
      stats: {
        ...apPrecheck.state.stats,
        morale: clamp(apPrecheck.state.stats.morale - 14, 0, 100),
      },
      espionage: {
        ...esp,
        active: false,
        coverIntegrity: 0,
        compromised: true,
        lastOpYear: state.currentYear,
      },
      chronicle: [
        makeChronicle(
          state,
          'esp_blown',
          'warning',
          `COVER BLOWN — "${esp.codename}" Exposed!`,
          `Counter-intelligence traced ${op.label} straight to your datapad! You burned your identity and fled scrutiny (+35 Galactic Heat, -28 Faction Rep).`
        ),
        ...state.chronicle,
      ].slice(0, 120),
    };
    return {
      state: nextState,
      success: false,
      message: `Cover blown! "${esp.codename}" was exposed (+35 Heat).`,
    };
  }

  const nextCredits = state.credits + op.payout;
  const scaled = applyScaledStatMods(apPrecheck.state, {
    intellect: op.intellectBonus,
    morale: 4,
  });
  const nextState: CharacterState = {
    ...apPrecheck.state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    stats: scaled.stats,
    statProgress: scaled.statProgress,
    espionage: {
      ...esp,
      coverIntegrity: nextCover,
      opsCompleted: esp.opsCompleted + 1,
      creditsSiphoned: esp.creditsSiphoned + op.payout,
      lastOpYear: state.currentYear,
    },
    chronicle: [
      makeChronicle(
        state,
        'esp_op',
        'milestone',
        `Covert Op Complete: ${op.label}`,
        `As "${esp.codename}" for ${esp.handlerName}, you executed ${op.label} (+${op.payout.toLocaleString()} cr; Cover Integrity now ${nextCover}%).`
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };

  return {
    state: nextState,
    success: true,
    message: `${op.label} succeeded (+${op.payout.toLocaleString()} cr · Cover ${nextCover}%).`,
  };
}

export function retireSecretIdentity(state: CharacterState): SystemActionResult {
  const esp = state.espionage;
  if (!esp || !esp.active) {
    return { state, success: false, message: 'No active covert identity.' };
  }
  const nextState: CharacterState = {
    ...state,
    espionage: {
      ...esp,
      active: false,
    },
    chronicle: [
      makeChronicle(
        state,
        'esp_retire',
        'life',
        `Burned Covert Alias "${esp.codename}"`,
        `Quietly shut down your ${esp.handlerName} dead-drop before counter-intelligence closed in.`
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };
  return { state: nextState, success: true, message: `Retired covert alias "${esp.codename}".` };
}
