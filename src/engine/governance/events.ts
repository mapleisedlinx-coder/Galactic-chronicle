import { reconstructProceduralDoctrineCrisisEvent } from '../doctrineChamber';
import type { CharacterState, EventData, GameCatalog } from '../types';
import { getTierAuthorityProfile } from './authority';
import {
  PROCEDURAL_EVENT_REGISTRY,
  findJobInStateOrCatalog,
  registerProceduralJobsAndEvents,
} from './registry';

export function findEventInStateOrCatalog(
  state: CharacterState | null | undefined,
  catalog: GameCatalog,
  eventId: string | null | undefined
): EventData | undefined {
  if (!eventId) return undefined;
  const fromCatalog = catalog.events.find((e) => e.id === eventId);
  if (fromCatalog) return fromCatalog;
  const procEvents = state?.galacticState?.activeAlternateEra?.proceduralEvents ?? [];
  const foundAlt = procEvents.find((e) => e.id === eventId);
  if (foundAlt) {
    PROCEDURAL_EVENT_REGISTRY.set(foundAlt.id, foundAlt);
    return foundAlt;
  }
  if (state) {
    const dynamicPool = generateHighTierGovernanceEvents(state, catalog);
    const foundDyn = dynamicPool.find((e) => e.id === eventId);
    if (foundDyn) {
      PROCEDURAL_EVENT_REGISTRY.set(foundDyn.id, foundDyn);
      return foundDyn;
    }
  }
  if (eventId.startsWith('proc_decree_crisis__')) {
    const reconstructed = reconstructProceduralDoctrineCrisisEvent(eventId, catalog, state);
    if (reconstructed) {
      PROCEDURAL_EVENT_REGISTRY.set(reconstructed.id, reconstructed);
      return reconstructed;
    }
  }
  return PROCEDURAL_EVENT_REGISTRY.get(eventId);
}

/**
 * Generates high-tier governance & military command events for characters at Rank Tier 6+
 * even while inside a canonical timeline, so high-ranking Chancellors, Generals, Admirals,
 * Jedi Masters, and Crime Overlords experience expansive strategic choices during annual turns.
 */
export function generateHighTierGovernanceEvents(
  state: CharacterState,
  catalog: GameCatalog
): EventData[] {
  const profile = getTierAuthorityProfile(state, catalog);
  if (profile.effectiveAuthorityTier < 6) return [];

  const job = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  const fac = catalog.factions.find((f) => f.id === state.factionId);
  const facName = fac?.shortName ?? state.factionId;
  const roleTitle = job?.title ?? 'High Commander';

  const events: EventData[] = [
    {
      id: `proc_high_tier_summit_${state.eraId}`,
      title: `Supreme Council War Room: The Kuat-Corellia Dreadnought Allocation`,
      category: 'career',
      eras: [state.eraId],
      weight: 8,
      prompt: `As ${roleTitle} (Tier ${profile.rankTier} · ${profile.impactPct}% Galactic Impact), admirals and sector senators petition your office over the allocation of newly commissioned capital ships from Kuat Drive Yards and Corellian Engineering.`,
      choices: [
        {
          id: 'ht_dread_frontline',
          label: 'Assign the Dreadnoughts to Frontline Hyperlane Offensives',
          stat_check: { stat: 'combat', threshold: 58 },
          success_outcome: {
            text: `Your aggressive fleet deployment intimidates rival task forces along the Perlemian Trade Route, expanding ${facName} strategic dominance!`,
            stat_changes: { combat: 5, charisma: 3, morale: 7 },
            credits_delta: 5000,
            reputation_delta: { [state.factionId]: 14 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `Supply lines strain under the rapid forward deployment, costing extra fuel subsidies.`,
            stat_changes: { combat: 2, morale: -3 },
            credits_delta: -1500,
            reputation_delta: { [state.factionId]: 3 },
            death_chance: 0,
          },
        },
        {
          id: 'ht_dread_core_shield',
          label: 'Fortify Capital Worlds & Negotiate Core Banking Subsidies',
          stat_check: { stat: 'charisma', threshold: 56 },
          success_outcome: {
            text: `Core Worlds financiers reward your defensive doctrine with massive war-bond subscriptions and political backing!`,
            stat_changes: { charisma: 5, intellect: 4, morale: 8 },
            credits_delta: 6800,
            reputation_delta: { [state.factionId]: 12 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `Outer Rim commanders grumble that Core worlds receive preferential shield coverage.`,
            stat_changes: { charisma: 2, morale: -2 },
            credits_delta: 1200,
            reputation_delta: { [state.factionId]: -3 },
            death_chance: 0,
          },
        },
      ],
    },
    {
      id: `proc_high_tier_intel_${state.eraId}`,
      title: `Eyes-Only Holocron Dossier: Shadow Conspiracy in the Sector Command`,
      category: 'faction',
      eras: [state.eraId],
      weight: 8,
      prompt: `Encrypted slicer intercepts delivered directly to your desk as ${roleTitle} reveal that a cabal of rival operatives and corporate financiers are plotting to sabotage ${facName} hyperlane relays.`,
      choices: [
        {
          id: 'ht_intel_strike',
          label: 'Authorize a Surgical Special-Forces & Intelligence Counter-Strike',
          stat_check: { stat: 'intellect', threshold: 58 },
          success_outcome: {
            text: `Your covert task force rolls up the entire network in a single night, seizing their off-world credit vaults and solidifying your authority!`,
            stat_changes: { intellect: 5, combat: 3, morale: 8 },
            credits_delta: 6200,
            reputation_delta: { [state.factionId]: 15 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `The conspirators scatter before the raid lands, though their relay sabotage is thwarted.`,
            stat_changes: { intellect: 2, morale: -3 },
            credits_delta: -900,
            reputation_delta: { [state.factionId]: 2 },
            death_chance: 0,
          },
        },
        {
          id: 'ht_intel_turn',
          label: 'Flip the Conspirators into Double Agents for Your Office',
          stat_check: { stat: 'charisma', threshold: 60 },
          success_outcome: {
            text: `Outmaneuvered by your statecraft, the cabal swears secret fealty to your office—feeding false coordinates to your rivals for years to come!`,
            stat_changes: { charisma: 6, intellect: 4, morale: 9 },
            credits_delta: 7500,
            reputation_delta: { [state.factionId]: 16 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `One double agent leaks the negotiation, causing brief political friction in committee.`,
            stat_changes: { charisma: 2, morale: -4 },
            credits_delta: 0,
            reputation_delta: { [state.factionId]: -5 },
            death_chance: 0,
          },
        },
      ],
    },
  ];
  registerProceduralJobsAndEvents([], events);
  return events;
}
