import {historicalAppointment,historicalApexGate,historicalThroneCost} from './historicalAuthority';
import {hasActionPoints} from '../actionPoints';
import {historicalWorldIsInScope} from '../divergence/apex';
import type { CharacterState, EraTransition, GameCatalog, TransitionChoice } from '../types';
import { AGE_GATES, isAgeInRange } from '../ageAndRoleGates';
import { getTierAuthorityProfile } from './authority';
import { findJobInStateOrCatalog } from './registry';

/**
 * Generates High-Tier Era Transition choices:
 * - At Rank Tier 6+ (all factions & eras): "Faction Preservation / Survival" so officers
 *   (e.g., Imperial Commodores, Generals, Jedi Masters, Moffs) can help their faction survive
 *   instead of dissolving, keeping their current rank & tenure so they can promote up to Tier 15+.
 * - Strictly at Rank Tier 15+: "Claim Sovereign Throne / Timeline Divergence" so supreme leaders
 *   can rewrite galactic history and ascend into True Supremacy.
 */
export function getHighTierTransitionChoices(
  transition: EraTransition,
  state: CharacterState,
  catalog: GameCatalog
): TransitionChoice[] {
  const profile = getTierAuthorityProfile(state, catalog);
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS || state.sandboxRules?.history === 'fixed' || profile.rankTier < 6 || !historicalAppointment(state,catalog)) {
    return [];
  }

  const currentJob = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const facName = currentFaction?.name ?? state.factionId;
  const facShort = currentFaction?.shortName ?? state.factionId;
  const roleLabel = currentJob?.title ?? `Tier ${profile.rankTier} Commander`;

  let preservationChoice: TransitionChoice;
  if (transition.id === 'trans_22_bby_geonosis' && (state.factionId === 'galactic_republic' || state.factionId === 'jedi_order')) {
    preservationChoice = {
      id: `high_tier_preserve_${transition.id}_${state.factionId}`,
      label: `[HOLD THE LINE — TIER ${profile.rankTier}] Stabilize ${facShort} & Keep Your Post (${roleLabel})`,
      new_faction_id: state.factionId,
      new_job_id: state.currentJobId,
      stat_changes: { intellect: 5, charisma: 4, combat: 4, morale: 10 },
      reputation_changes: { [state.factionId]: 22 },
      death_chance: 3,
      outcome_text: `As ${roleLabel} (Tier ${profile.rankTier}), you shore up ${facName}'s emergency command grid—preventing systemic collapse and holding your current post so you can keep climbing toward Tier 15+ Sovereignty.`,
      isFactionPreservation: true,
      minRankTier: 6,
      divergenceScenarioId:
        state.factionId === 'jedi_order' ? 'div_cw_jedi_concordat' : 'div_lr_reformed_republic',
    };
  } else if (transition.id === 'trans_19_bby_order_66' && (state.factionId === 'galactic_republic' || state.factionId === 'jedi_order')) {
    preservationChoice = {
      id: `high_tier_preserve_${transition.id}_${state.factionId}`,
      label: `[FACTION SURVIVAL — TIER ${profile.rankTier}] Jam Order 66 Relays & Prevent ${facShort} Dissolution`,
      new_faction_id: state.factionId,
      new_job_id: state.currentJobId,
      stat_changes: { intellect: 5, combat: 5, charisma: 4, morale: 12 },
      reputation_changes: { galactic_republic: 25, jedi_order: 25, cis_separatists: -15 },
      force_alignment_delta: 12,
      death_chance: 5,
      outcome_text: `Executing emergency protocols as ${roleLabel} (Tier ${profile.rankTier}), you sever the inhibitor-chip broadcast across your sector and keep ${facName} intact rather than letting it dissolve. You retain your rank and can promote toward Tier 15+ to claim Supreme Sovereignty.`,
      isFactionPreservation: true,
      minRankTier: 6,
      divergenceScenarioId:
        state.factionId === 'jedi_order' ? 'div_cw_jedi_concordat' : 'div_cw_sovereign_republic',
    };
  } else if (transition.id === 'trans_19_bby_order_66' && state.factionId === 'cis_separatists') {
    preservationChoice = {
      id: `high_tier_preserve_${transition.id}_${state.factionId}`,
      label: `[FACTION SURVIVAL — TIER ${profile.rankTier}] Cut the Mustafar Shutdown Signal & Keep the Confederacy Intact`,
      new_faction_id: 'cis_separatists',
      new_job_id: state.currentJobId,
      stat_changes: { intellect: 5, combat: 5, morale: 10 },
      reputation_changes: { cis_separatists: 25, galactic_republic: -20 },
      death_chance: 5,
      outcome_text: `Acting swiftly as ${roleLabel} (Tier ${profile.rankTier}), you isolate the Mustafar deactivation override and keep Separatist droid armies operational—saving the Confederacy from dissolution while keeping your rank to advance toward Tier 15+ leadership.`,
      isFactionPreservation: true,
      minRankTier: 6,
      divergenceScenarioId: 'div_cw_confederate_commonwealth',
    };
  } else if (
    (transition.id === 'trans_0_bby_yavin' || transition.id === 'trans_4_aby_endor') &&
    state.factionId === 'galactic_empire'
  ) {
    preservationChoice = {
      id: `high_tier_preserve_${transition.id}_${state.factionId}`,
      label: `[IMPERIAL CONTINUITY — TIER ${profile.rankTier}] Rally Loyal Sector Fleets & Prevent the Empire from Dissolving`,
      new_faction_id: 'galactic_empire',
      new_job_id: state.currentJobId,
      stat_changes: { intellect: 5, combat: 5, charisma: 4, morale: 10 },
      reputation_changes: { galactic_empire: 25, rebel_alliance: -25 },
      death_chance: 4,
      outcome_text: `As ${roleLabel} (Tier ${profile.rankTier}), you secure Imperial hypercomm relays, stabilize sector moffs and fleet formations, and keep the Galactic Empire intact instead of fragmenting or dissolving. You remain at your current rank (${roleLabel}) with full career progression open up to Tier 15+ to later claim the Imperial Throne.`,
      isFactionPreservation: true,
      minRankTier: 6,
      divergenceScenarioId: 'div_imp_thrawn_ascendancy',
    };
  } else {
    preservationChoice = {
      id: `high_tier_preserve_${transition.id}_${state.factionId}`,
      label: `[FACTION SURVIVAL — TIER ${profile.rankTier}] Rally ${facShort} & Prevent Faction Collapse`,
      new_faction_id: state.factionId,
      new_job_id: state.currentJobId,
      stat_changes: { intellect: 4, combat: 4, charisma: 4, morale: 10 },
      reputation_changes: { [state.factionId]: 24 },
      death_chance: 4,
      outcome_text: `Wielding your Tier ${profile.rankTier} authority as ${roleLabel}, you rally ${facName}'s loyal fleets and governors to hold your sectors intact and survive ${transition.title} without dissolving. You keep your exact rank and tenure, and can climb through your faction ladder to Tier 15+ to later claim the Emperor / Supreme Sovereign throne.`,
      isFactionPreservation: true,
      minRankTier: 6,
    };
  }

  // The new sovereign appointment itself requires age 22; an eligible young officer
  // can preserve the current role, but cannot claim an ineligible generated office.
  const gate=historicalApexGate(state,catalog),cost=historicalThroneCost(currentJob);
  const scope=historicalWorldIsInScope(state,catalog,state.currentPlanetId)||state.galacticState?.activeCrises?.some(cr=>cr.worldsAtStake.some(w=>historicalWorldIsInScope(state,catalog,w.planetId)));
  if (profile.rankTier < 15 || !isAgeInRange(state.age, AGE_GATES.SOVEREIGN_DIVERGENCE)||gate.lock||!scope||!hasActionPoints(state)||!Number.isFinite(state.credits)||state.credits<cost) {
    return [preservationChoice];
  }

  // Tier 15+ True Supremacy Leaders ALSO unlock the Sovereign Throne / Timeline Divergence override
  let divergenceChoice: TransitionChoice;
  if (transition.id === 'trans_22_bby_geonosis' && (state.factionId === 'galactic_republic' || state.factionId === 'jedi_order')) {
    divergenceChoice = {
      id: 'high_tier_diverge_prevent_clone_wars',
      label: `[SOVEREIGN OVERRIDE — TIER ${profile.rankTier}] Unmask Dooku & Sidious Before Geonosis & Avert the Clone Wars`,
      new_faction_id: state.factionId,
      new_job_id: state.currentJobId,
      stat_changes: { charisma: 9, intellect: 9, combat: 6, morale: 18 },
      reputation_changes: { galactic_republic: 40, jedi_order: 35, cis_separatists: -25 },
      force_alignment_delta: 20,
      death_chance: 4,
      outcome_text: `Exercising your supreme Tier ${profile.rankTier} authority as ${roleLabel}, you seize the Kaminoan and Geonosian conspiracy dossiers, expose Count Dooku's Sith master before the Senate floor, and avert the Clone Wars—ascending as Sovereign Architect of the Reformed Constitutional Republic!`,
      isTimelineDivergence: true,
      minRankTier: 15,
      divergenceScenarioId:
        state.factionId === 'jedi_order' ? 'div_cw_jedi_concordat' : 'div_lr_reformed_republic',
    };
  } else if (transition.id === 'trans_19_bby_order_66' && (state.factionId === 'galactic_republic' || state.factionId === 'jedi_order')) {
    divergenceChoice = {
      id: 'high_tier_diverge_prevent_order_66',
      label: `[SOVEREIGN OVERRIDE — TIER ${profile.rankTier}] Countermand Order 66, Expose Sidious & Claim Supreme Sovereignty`,
      new_faction_id: state.factionId,
      new_job_id: state.currentJobId,
      stat_changes: { charisma: 8, intellect: 8, combat: 6, morale: 16 },
      reputation_changes: { galactic_republic: 35, jedi_order: 35, cis_separatists: -25 },
      force_alignment_delta: 20,
      death_chance: 5,
      outcome_text: `Exercising your supreme Tier ${profile.rankTier} authority as ${roleLabel}, you lock down Coruscant's bio-chip broadcast relays, expose Darth Sidious before the Senate Guard and Jedi High Council, and prevent the rise of the Galactic Empire—ascending to lead the Ruusan Sovereign Republic!`,
      isTimelineDivergence: true,
      minRankTier: 15,
      divergenceScenarioId:
        state.factionId === 'jedi_order' ? 'div_cw_jedi_concordat' : 'div_cw_sovereign_republic',
    };
  } else if (transition.id === 'trans_19_bby_order_66' && state.factionId === 'cis_separatists') {
    divergenceChoice = {
      id: 'high_tier_diverge_cis_victory',
      label: `[SOVEREIGN OVERRIDE — TIER ${profile.rankTier}] Block the Mustafar Shutdown Signal & Claim the Confederate Throne`,
      new_faction_id: 'cis_separatists',
      new_job_id: state.currentJobId,
      stat_changes: { intellect: 8, combat: 8, charisma: 6, morale: 15 },
      reputation_changes: { cis_separatists: 40, galactic_republic: -40 },
      death_chance: 6,
      outcome_text: `As ${roleLabel} (Tier ${profile.rankTier}), you sever Sidious's Mustafar override frequency and unleash reserve Bulwark battlecruisers against a divided Coruscant—winning the Clone Wars as Supreme Sovereign of the Confederate Rim Commonwealth!`,
      isTimelineDivergence: true,
      minRankTier: 15,
      divergenceScenarioId: 'div_cw_confederate_commonwealth',
    };
  } else if (
    (transition.id === 'trans_0_bby_yavin' || transition.id === 'trans_4_aby_endor') &&
    state.factionId === 'galactic_empire'
  ) {
    divergenceChoice = {
      id: 'high_tier_diverge_thrawn_ascendancy',
      label: `[IMPERIAL THRONE — TIER ${profile.rankTier}] Claim Supreme Sovereignty, Enact Armada Doctrine & Reform the Empire`,
      new_faction_id: 'galactic_empire',
      new_job_id: state.currentJobId,
      stat_changes: { intellect: 8, combat: 8, charisma: 6, morale: 14 },
      reputation_changes: { galactic_empire: 38, rebel_alliance: -35 },
      death_chance: 4,
      outcome_text: `Using your supreme Tier ${profile.rankTier} authority as ${roleLabel}, you claim the Imperial Throne, supersede Tarkin's flawed superweapon obsession, deploy TIE Defender wings and Interdictor task forces, and forge the undefeated Chiss-Imperial Strategic Ascendancy!`,
      isTimelineDivergence: true,
      minRankTier: 15,
      divergenceScenarioId: 'div_imp_thrawn_ascendancy',
    };
  } else if (
    (transition.id === 'trans_0_bby_yavin' || transition.id === 'trans_4_aby_endor') &&
    state.factionId === 'rebel_alliance'
  ) {
    divergenceChoice = {
      id: 'high_tier_diverge_gffa_early',
      label: `[SOVEREIGN OVERRIDE — TIER ${profile.rankTier}] Spark the Coruscant Fleet Mutiny & Found the Galactic Alliance (GFFA)`,
      new_faction_id: 'rebel_alliance',
      new_job_id: state.currentJobId,
      stat_changes: { charisma: 8, combat: 6, intellect: 6, morale: 16 },
      reputation_changes: { rebel_alliance: 38, galactic_empire: -40 },
      death_chance: 5,
      outcome_text: `Coordinating Alliance High Command and defecting Core sector fleets as ${roleLabel} (Tier ${profile.rankTier}), you liberate Coruscant years ahead of schedule and ascend as Supreme Chief of the Legends Galactic Federation of Free Alliances!`,
      isTimelineDivergence: true,
      minRankTier: 15,
      divergenceScenarioId: 'div_rebel_galactic_alliance',
    };
  } else {
    divergenceChoice = {
      id: `high_tier_diverge_${transition.id}_${state.factionId}`,
      label: `[SOVEREIGN THRONE — TIER ${profile.rankTier}] Claim Supreme Rule & Forge a ${facShort} Alternate Era`,
      new_faction_id: state.factionId,
      new_job_id: state.currentJobId,
      stat_changes: { charisma: 7, intellect: 7, combat: 6, morale: 14 },
      reputation_changes: { [state.factionId]: 35 },
      death_chance: 4,
      outcome_text: `Wielding your Tier ${profile.rankTier} apex standing as ${roleLabel} (${profile.impactPct}% Galactic Impact), you ascend to the Supreme Sovereign throne of ${facName} and rewrite predetermined history into a new alternate timeline!`,
      isTimelineDivergence: true,
      minRankTier: 15,
    };
  }

  return [{...divergenceChoice,label:divergenceChoice.label+' ('+cost.toLocaleString()+' cr implementation · 1 AP)'}, preservationChoice];
}
