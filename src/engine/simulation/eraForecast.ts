import type { CharacterState, EraHorizonForecast, GameCatalog } from '../types';
import { getEffectiveEraData } from '../governance/timeline';
import { getTierAuthorityProfile } from '../governance/authority';
import { getEraById, getFactionById } from '../catalogIndex';

/**
 * Projects the next approaching galactic era transition or era end-year so Chronicle
 * and Career views can warn players within 5 years and surface Tier 6+ Survival vs Tier 12+ Throne readiness.
 */
export function getEraHorizonForecast(
  state: CharacterState,
  catalog: GameCatalog
): EraHorizonForecast | null {
  const era = getEffectiveEraData(state, catalog) ?? getEraById(catalog, state.eraId);
  if (!era) return null;

  const isDivergentTimeline = state.galacticState?.timelineMode === 'divergent';
  const profile = getTierAuthorityProfile(state, catalog);
  const rankTier = profile.rankTier;
  const currentFaction = getFactionById(catalog, state.factionId);
  const currentFactionName = currentFaction?.name ?? state.factionId;

  const candidateTransitions = isDivergentTimeline
    ? []
    : (catalog.transitions ?? [])
        .filter(
          (tr) =>
            !state.triggeredTransitions.includes(tr.id) &&
            tr.trigger_year >= state.currentYear &&
            (tr.from_era === state.eraId || tr.to_era !== state.eraId)
        )
        .sort((a, b) => a.trigger_year - b.trigger_year);

  const nextTransition = candidateTransitions[0] ?? null;
  const nextEraId = nextTransition?.to_era ?? era.nextEraId ?? null;
  const nextEra = nextEraId ? getEraById(catalog, nextEraId) : undefined;
  const nextEraName = nextEra?.name ?? (nextEraId ? nextEraId.replace(/_/g, ' ') : null);

  if (!nextTransition && !nextEraId && !isDivergentTimeline) {
    return null;
  }

  const triggerYear = nextTransition ? nextTransition.trigger_year : era.endYear;
  const yearsRemaining = Math.max(0, triggerYear - state.currentYear);
  const withinWarningWindow = !isDivergentTimeline && yearsRemaining <= 5;

  const transitionMap = era.factionTransitions ?? {};
  const mappedNextFactionId = transitionMap[state.factionId];
  let projectedFactionId = state.factionId;
  if (nextEra) {
    if (nextEra.activeFactions.includes(state.factionId)) {
      projectedFactionId = state.factionId;
    } else if (mappedNextFactionId && nextEra.activeFactions.includes(mappedNextFactionId)) {
      projectedFactionId = mappedNextFactionId;
    } else {
      projectedFactionId = nextEra.defaultFactionId;
    }
  } else if (mappedNextFactionId) {
    projectedFactionId = mappedNextFactionId;
  }

  const projectedFaction = getFactionById(catalog, projectedFactionId);
  const projectedFactionName = projectedFaction?.name ?? projectedFactionId;
  const factionTransitionSummary =
    projectedFactionId === state.factionId
      ? `${currentFactionName} persists into ${nextEraName ?? 'the coming era'}`
      : `${currentFactionName} → Transforms into ${projectedFactionName}`;

  const canPreserveFaction = rankTier >= 6;
  const canClaimSupremeThrone = rankTier >= 15;

  const survivalReadinessLabel = canPreserveFaction
    ? `Tier ${rankTier}/6+ Ready — Can keep ${currentFactionName} alive`
    : `Locked (Tier ${rankTier}/6) — Need Tier 6+ to prevent collapse`;
  const throneReadinessLabel = canClaimSupremeThrone
    ? `Tier ${rankTier}/15+ Ready — True Supremacy Throne unlocked`
    : rankTier >= 14
      ? `Threshold (Tier 14/15) — One more rank for True Supremacy`
      : `Locked (Tier ${rankTier}/15) — Reach Tier 15+ to claim Throne`;

  let recommendedStep = 'Advance your career to Tier 6+ before the era shift to keep your faction intact.';
  if (isDivergentTimeline) {
    recommendedStep = canClaimSupremeThrone
      ? 'True Supremacy active — enforce Sector Stability, Throne Perks, and Mythic Directives.'
      : rankTier >= 14
        ? 'Threshold of Supremacy reached — one final promotion unlocks True Supremacy.'
        : 'Faction preserved — promote through your career ladder to Tier 15+ for True Supremacy.';
  } else if (canClaimSupremeThrone) {
    recommendedStep = 'True Supremacy unlocked — seize Sovereign Command or reshape the coming transition.';
  } else if (canPreserveFaction) {
    recommendedStep = `Tier ${rankTier} grants Faction Preservation! Promote toward Tier 14 (Threshold) and Tier 15 (True Supremacy).`;
  }

  return {
    currentEraId: era.id,
    currentEraName: era.name,
    nextEraId,
    nextEraName,
    transitionId: nextTransition?.id ?? null,
    transitionTitle: nextTransition?.title ?? `${era.name} Transition`,
    triggerYear,
    yearsRemaining,
    withinWarningWindow,
    isDivergentTimeline,
    currentFactionId: state.factionId,
    currentFactionName,
    projectedFactionId,
    projectedFactionName,
    factionTransitionSummary,
    canPreserveFaction,
    canClaimSupremeThrone,
    rankTier,
    survivalReadinessLabel,
    throneReadinessLabel,
    recommendedStep,
  };
}
