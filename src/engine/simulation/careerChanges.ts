import { quoteServiceExit, settleServiceExit } from '../serviceObligations';
import { settleBusinessCareerExit } from '../businessExit';
import { prependChronicle } from '../chronicle/entries';
import { generateRandomCitizenName } from '../characterRandomizer';
import { ensureElectionState, isElectedOfficeJobId } from '../elections';
import type {
  CharacterState,
  ChronicleEntry,
  DivergenceThreadId,
  EligibilityResult,
  GameCatalog,
  StatModifiers,
  UnlockedMilestoneItem,
} from '../types';
import { recordDivergenceInput } from '../divergenceEngine';
import { applyDefectionRelationshipRipples } from '../reactiveConsequences';
import { recordNpcMemory } from '../npcMemory';
import { applyScaledStatMods } from '../statGrowth';
import { MIN_DEFECTION_AGE, clamp, closeCurrentCareerEntry, makeLogId } from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import { getCareerMilestoneById, getFactionById, getJobById, getStarshipById } from '../catalogIndex';

/**
 * Resolves an active high-tier career milestone ceremony event, permanently unlocking
 * the character's command ship, unique gear, relic, credits bonus, and passive effects.
 */
export function resolveCareerMilestone(
  state: CharacterState,
  choiceId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string; unlockedItem?: UnlockedMilestoneItem } {
  const milestone = getCareerMilestoneById(catalog, state.pendingCareerMilestoneId);
  if (!milestone) {
    return { state, success: false, message: 'No active career milestone ceremony.' };
  }
  const choice = milestone.choices.find((c) => c.id === choiceId) ?? milestone.choices[0];
  if (!choice) {
    return { state, success: false, message: 'Invalid milestone choice.' };
  }

  const combinedStats: StatModifiers = {
    health: (milestone.reward.stat_bonuses.health ?? 0) + (choice.extra_stats.health ?? 0),
    morale: (milestone.reward.stat_bonuses.morale ?? 0) + (choice.extra_stats.morale ?? 0),
    intellect: (milestone.reward.stat_bonuses.intellect ?? 0) + (choice.extra_stats.intellect ?? 0),
    combat: (milestone.reward.stat_bonuses.combat ?? 0) + (choice.extra_stats.combat ?? 0),
    charisma: (milestone.reward.stat_bonuses.charisma ?? 0) + (choice.extra_stats.charisma ?? 0),
    forceLevel:
      (milestone.reward.stat_bonuses.forceLevel ?? 0) + (choice.extra_stats.forceLevel ?? 0),
    forceAlignment:
      (milestone.reward.stat_bonuses.forceAlignment ?? 0) +
      (choice.extra_stats.forceAlignment ?? 0),
  };

  const updatedVitals = applyScaledStatMods(state, combinedStats);

  const nextRep = { ...state.factionRep };
  for (const [fid, delta] of Object.entries(milestone.reward.reputation_bonuses ?? {})) {
    nextRep[fid] = clamp((nextRep[fid] ?? 0) + delta, -100, 100);
  }
  for (const [fid, delta] of Object.entries(choice.extra_reputation ?? {})) {
    nextRep[fid] = clamp((nextRep[fid] ?? 0) + delta, -100, 100);
  }

  const totalCreditsDelta = milestone.reward.credits_bonus + (choice.extra_credits ?? 0);
  const nextCredits = state.credits + totalCreditsDelta;

  const ownedStarshipIds = [...(state.ownedStarshipIds ?? [])];
  let grantedShipNote = '';
  if (
    milestone.reward.grant_starship_id &&
    !ownedStarshipIds.includes(milestone.reward.grant_starship_id)
  ) {
    const ship = getStarshipById(catalog, milestone.reward.grant_starship_id);
    if (ship) {
      ownedStarshipIds.push(ship.id);
      grantedShipNote = ` Added ${ship.name} to your starship hangar.`;
    }
  }

  const currentJob = getJobById(catalog, state.currentJobId, state);
  const unlockedItem: UnlockedMilestoneItem = {
    milestoneId: milestone.id,
    path: milestone.path,
    rewardType: milestone.reward.reward_type,
    itemId: milestone.reward.item_id,
    itemName: milestone.reward.item_name,
    itemDescription: milestone.reward.item_description,
    annualStipend: milestone.reward.annual_stipend,
    passiveBonus: milestone.reward.passive_bonus,
    unlockedYear: state.currentYear,
    unlockedJobTitle: currentJob?.title ?? 'High Command',
  };

  const unlockedMilestoneIds = Array.from(
    new Set([...(state.unlockedMilestoneIds ?? []), milestone.id])
  );
  const ownedUniqueGear = [
    ...(state.ownedUniqueGear ?? []).filter((g) => g.itemId !== unlockedItem.itemId),
    unlockedItem,
  ];

  const entry: ChronicleEntry = {
    id: makeLogId('cms', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Career Honor: ${milestone.title}`,
    body: `${choice.outcome_text} Unlocked ${unlockedItem.itemName} (${milestone.reward.passive_bonus.summary}).${grantedShipNote}`,
  };

  return {
    success: true,
    unlockedItem,
    message: `Unlocked ${unlockedItem.itemName}!${grantedShipNote}`,
    state: {
      ...state,
      stats: updatedVitals.stats,
      statProgress: updatedVitals.statProgress,
      forceLevel: updatedVitals.forceLevel,
      forceAlignment: updatedVitals.forceAlignment,
      factionRep: nextRep,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      ownedStarshipIds,
      unlockedMilestoneIds,
      ownedUniqueGear,
      pendingCareerMilestoneId: null,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function canDefectToFaction(
  state: CharacterState,
  targetFactionId: string,
  catalog: GameCatalog
): EligibilityResult {
  const reasons: string[] = [];
  if (!state.alive) reasons.push('Character is no longer living');
  if (state.prison) reasons.push('Cannot defect while incarcerated');
  if (state.factionId === targetFactionId) reasons.push('Already aligned with this faction');

  if (state.age<18&&quoteServiceExit(state,catalog)) reasons.push('Assigned service can only be left at age 18+');
  if (state.age < MIN_DEFECTION_AGE) {
    reasons.push(`Requires Age ${MIN_DEFECTION_AGE}+ to pledge or defect independently`);
  }

  const currentFaction = getFactionById(catalog, state.factionId);
  const targetFaction = getFactionById(catalog, targetFactionId);
  if (!currentFaction || !targetFaction) {
    return { eligible: false, reasons: ['Unknown faction'] };
  }

  if (!targetFaction.eras.includes(state.eraId)) {
    reasons.push('Faction is not active in the current era');
  }
  if (!currentFaction.can_defect_to.includes(targetFactionId)) {
    reasons.push(
      `Direct defection from ${currentFaction.shortName} to ${targetFaction.shortName} is not permitted`
    );
  }

  const targetRep = state.factionRep[targetFactionId] ?? 0;
  if (targetFactionId !== 'independent_civilian' && targetRep < currentFaction.defectionRules.minRepRequired) {
    reasons.push(
      `Need at least ${currentFaction.defectionRules.minRepRequired} standing with ${targetFaction.shortName}`
    );
  }

  return { eligible: reasons.length === 0, reasons };
}

export function defectToFaction(
  state: CharacterState,
  targetFactionId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  const check = canDefectToFaction(state, targetFactionId, catalog);
  if (!check.eligible) {
    return { state, success: false, message: check.reasons[0] ?? 'Cannot defect.' };
  }

  const oldFaction = getFactionById(catalog, state.factionId)!;
  const newFaction = getFactionById(catalog, targetFactionId)!;

  const nextRep = { ...state.factionRep };
  nextRep[oldFaction.id] = clamp(
    (nextRep[oldFaction.id] ?? 0) - oldFaction.defectionRules.repPenaltyToOld,
    -100,
    100
  );
  nextRep[newFaction.id] = clamp(Math.max((nextRep[newFaction.id] ?? 0) + 18, 15), -100, 100);

  let health = state.stats.health;
  let incidentNote = '';
  if (rng() < oldFaction.defectionRules.desertionRisk) {
    const dmg = 10 + Math.floor(rng() * 14);
    health = clamp(health - dmg, 5, 100);
    incidentNote = ` Pursuers from ${oldFaction.shortName} intercepted your transit shuttle, costing you ${dmg} Health before you escaped into hyperspace.`;
  }

  let currentJobId = state.currentJobId;
  let yearsInCurrentJob = state.yearsInCurrentJob;
  let careerHistory = state.careerHistory;
  const activeJob = getJobById(catalog, state.currentJobId, state);
  if (activeJob && (activeJob.civilianInstitution ? newFaction.rivals.includes(activeJob.faction) : activeJob.faction === oldFaction.id)) {
    currentJobId = null;
    yearsInCurrentJob = 0;
    careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
  }

  const ripples = applyDefectionRelationshipRipples(state, oldFaction, newFaction);

  const entry: ChronicleEntry = {
    id: makeLogId('defect', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title: newFaction.id === 'independent_civilian' ? 'Became unaligned' : `Allegiance Shifted to ${newFaction.name}`,
    body: newFaction.id === 'independent_civilian' ? `Left ${oldFaction.name} and chose no political allegiance.${incidentNote}${ripples.rippleNote}` : `Severed ties with ${oldFaction.name} and pledged allegiance to ${newFaction.name}.${incidentNote}${ripples.rippleNote}`,
  };

  const defectThread: DivergenceThreadId =
    newFaction.id === 'jedi_order'
      ? 'order_survival'
      : newFaction.id === 'sith_empire'
        ? 'sith_ascendancy'
        : newFaction.id === 'eternal_alliance'
          ? 'force_mysticism'
          : newFaction.id === 'mandalorians'
            ? 'beskar_ascendancy'
            : newFaction.id === 'chiss_ascendancy'
              ? 'unknown_regions'
              : newFaction.id === 'corporate_sector_authority'
                ? 'corporate_hegemony'
                : newFaction.id === 'cis_separatists'
                  ? 'droid_liberation'
                  : newFaction.id === 'galactic_empire' || newFaction.id === 'first_order'
                    ? 'imperial_doctrine'
                    : newFaction.id === 'hutt_cartel' ||
                        newFaction.id === 'crimson_dawn' ||
                        newFaction.id === 'pyke_syndicate' ||
                        newFaction.id === 'black_sun'
                      ? 'syndicate_dominance'
                      : newFaction.id === 'rebel_alliance' ||
                          newFaction.id === 'resistance' ||
                          newFaction.id === 'separatist_alliance'
                        ? 'rim_independence'
                        : 'diplomatic_reform';

  const prevElection = ensureElectionState(state);
  const losingElectedOffice = Boolean(
    prevElection.heldOffice && prevElection.heldOffice.factionId === oldFaction.id
  );
  if (
    losingElectedOffice &&
    currentJobId &&
    (currentJobId === prevElection.heldOffice?.linkedJobId || isElectedOfficeJobId(currentJobId))
  ) {
    careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
    currentJobId = null;
    yearsInCurrentJob = 0;
  }
  const nextElectionState =
    (prevElection.activeCampaign && prevElection.activeCampaign.factionId === oldFaction.id) ||
    losingElectedOffice
      ? {
          ...prevElection,
          activeCampaign:
            prevElection.activeCampaign?.factionId === oldFaction.id
              ? null
              : prevElection.activeCampaign,
          heldOffice: losingElectedOffice ? null : prevElection.heldOffice,
        }
      : prevElection;

  let defectedState: CharacterState = {
    ...state,
    factionId: newFaction.id,
    factionRep: nextRep,
    stats: { ...state.stats, health },
    currentJobId,
    yearsInCurrentJob,
    careerHistory,
    electionState: nextElectionState,
    relationships: ripples.relationships,
    expansionState: ripples.expansionState,
    chronicle: prependChronicle(entry, state.chronicle),
  };

  defectedState = recordDivergenceInput(defectedState, {
    source: 'decree',
    threadId: defectThread,
    pressureDelta: 10,
    divergenceDelta: 5,
    summary: `${state.name} defected from ${oldFaction.name} to ${newFaction.name}.`,
  });

  const betrayedHandlerName = generateRandomCitizenName(undefined, rng, {
    factionId: oldFaction.id,
    eraId: state.eraId,
    style: 'species_era',
  });
  defectedState = recordNpcMemory(defectedState, {
    npcName: betrayedHandlerName,
    role: `${oldFaction.shortName} Sector Commander`,
    factionId: oldFaction.id,
    planetId: state.currentPlanetId,
    kind: 'betrayal',
    intensity: 82,
    originAge: state.age,
    originYear: state.currentYear,
    summary: `Walked away from ${oldFaction.name} in favor of ${newFaction.shortName}.`,
  });

  return {
    success: true,
    message: `${newFaction.id === 'independent_civilian' ? 'You are now unaligned.' : 'Defected to '+newFaction.shortName+'.'}${incidentNote}${ripples.rippleNote}`,
    state: settleServiceExit(state,settleBusinessCareerExit(state,defectedState,catalog),catalog),
  };
}
