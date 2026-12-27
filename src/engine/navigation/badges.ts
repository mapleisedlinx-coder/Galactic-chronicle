import { frontPriority } from '../frontlines';
import type { CharacterState, GameCatalog } from '../types';
import { checkPromotionEligibility } from '../simulation/promotions';
import { ADULT_AGE, getPlayableChildren } from '../enginePrimitives';
import { ensureSagaExpansionState } from '../saga/state';
import { ensureLivingCompanionState } from '../livingCompanions';
import { getCanonFlashpointsForCharacter } from '../canonDivergence';
import { ensureYouthJourneyState } from '../youthEngine';
import { getYearlySovereignAgenda } from '../sovereignAgenda';
import type { PrimaryTabId } from './tabs';
import type { TabBadgeItem, TabBadgeInfo } from './preferences';

export function computeTabBadges(
  state: CharacterState,
  catalog: GameCatalog,
  unreadEventNotice: 'galactic' | 'character' | null = null
): Record<PrimaryTabId, TabBadgeInfo> {
  const buildBadge = (
    id: PrimaryTabId,
    count: number,
    alert: boolean,
    label: string | null,
    items: TabBadgeItem[]
  ): TabBadgeInfo => {
    const reasons = items.map((item) => item.text);
    return {
      id,
      count,
      alert,
      label,
      reasons,
      summary: reasons.length > 0 ? reasons.join(' · ') : null,
      items,
    };
  };

  if (!state.alive) {
    const hasLivingHeir = getPlayableChildren(state).some((c) => c.alive !== false);
    const selfItems: TabBadgeItem[] = hasLivingHeir
      ? [
          {
            text: 'Living heir ready to continue dynasty',
            targetTab: 'self',
            targetSubTab: 'family',
            scrollTargetId: 'life-social',
          },
        ]
      : [];
    return {
      chronicle: buildBadge('chronicle', 0, false, null, []),
      self: buildBadge('self', hasLivingHeir ? 1 : 0, false, hasLivingHeir ? 'Heir' : null, selfItems),
      path: buildBadge('path', 0, false, null, []),
      galaxy: buildBadge('galaxy', 0, false, null, []),
      assets: buildBadge('assets', 0, false, null, []),
    };
  }

  let youthReady = 0;
  const youthItems: TabBadgeItem[] = [];
  if (state.age <= 16) {
    const journey = ensureYouthJourneyState(state);
    if (!journey.firstKeepsakeId) {
      youthReady += 1;
      youthItems.push({
        text: 'Choose first keepsake',
        targetTab: 'path',
        targetSubTab: 'planet',
        scrollTargetId: 'youth-first-keepsake',
      });
    }
    if (journey.drillPlayedAge !== state.age) {
      youthReady += 1;
      youthItems.push({
        text: 'Yearly youth drill',
        targetTab: 'path',
        targetSubTab: 'planet',
        scrollTargetId: 'youth-reflex-drill',
      });
    }
    if (journey.caperPlayedAge !== state.age) {
      youthReady += 1;
      youthItems.push({
        text: 'Yearly youth caper',
        targetTab: 'path',
        targetSubTab: 'planet',
        scrollTargetId: 'youth-capers-section',
      });
    }
    if (state.age >= 15 && !journey.riteCompletedId) {
      youthReady += 1;
      youthItems.push({
        text: 'Rite of passage ready',
        targetTab: 'path',
        targetSubTab: 'planet',
        scrollTargetId: 'youth-rite-section',
      });
    }
  }

  const chronicleCount = unreadEventNotice ? 1 : 0;
  const chronicleAlert = unreadEventNotice === 'galactic';
  const chronicleItems: TabBadgeItem[] =
    unreadEventNotice === 'galactic'
      ? [
          {
            text: 'Unread galactic event',
            targetTab: 'chronicle',
            targetSubTab: 'feed',
            scrollTargetId: 'chronicle-log',
            urgent: true,
          },
        ]
      : unreadEventNotice === 'character'
        ? [
            {
              text: 'Unread personal event',
              targetTab: 'chronicle',
              targetSubTab: 'feed',
              scrollTargetId: 'chronicle-log',
            },
          ]
        : [];

  const promoEligible = state.currentJobId
    ? checkPromotionEligibility(state, catalog).eligible
    : false;
  const espionageCritical = Boolean(state.espionage?.active && state.espionage.coverIntegrity <= 30);
  const saga = ensureSagaExpansionState(state, catalog);
  const activeBounty = state.bountyGuild?.activeContract ? 1 : 0;
  const activeHeist = saga.underworldEmpire?.activeHeist ? 1 : 0;
  const activeRescue = !state.prison && !state.pendingCourtMartial && state.beacon && state.beacon.stage < 3 ? 1 : 0;
  const buybackCount = state.pendingAssetBuybacks?.length ?? 0;
  const assetAlerts = state.prison ? 0 :
    Number(Boolean(state.pendingCourtMartial)) + buybackCount;
  const hasFreightManifest = !state.prison && Boolean(state.winds?.manifest);
  const assetCount = assetAlerts + Number(hasFreightManifest);
  const assetItems: TabBadgeItem[] = [];
  if (!state.prison) {
    if (state.pendingCourtMartial) {
      assetItems.push({
        text: 'Court-martial pending',
        targetTab: 'assets',
        targetSubTab: 'wealth',
        scrollTargetId: 'recovery-and-alias-panel',
        urgent: true,
      });
    }
    if (buybackCount > 0) {
      assetItems.push({
        text: buybackCount === 1 ? '1 asset buyback offer' : `${buybackCount} asset buyback offers`,
        targetTab: 'assets',
        targetSubTab: 'wealth',
        scrollTargetId: 'recovery-and-alias-panel',
        urgent: true,
      });
    }
    if (hasFreightManifest) {
      assetItems.push({
        text: 'Active freight manifest',
        targetTab: 'assets',
        targetSubTab: 'wealth',
        scrollTargetId: 'trade-winds',
      });
    }
  }

  const urgentFrontline = Boolean(frontPriority(state)?.urgent);
  const sovereignAgendaSnap = getYearlySovereignAgenda(state, catalog);
  const sovereignAgendaPending = Boolean(
    sovereignAgendaSnap.unlocked && !sovereignAgendaSnap.resolvedThisYear
  );
  const sovereignAgendaAlert = Boolean(
    sovereignAgendaPending &&
      (sovereignAgendaSnap.stabilityScore < 55 || sovereignAgendaSnap.effectiveTier >= 15)
  );
  const pathCount =
    (promoEligible ? 1 : 0) +
    (state.pendingPromotionOffer ? 1 : 0) +
    (state.pendingCareerMilestoneId ? 1 : 0) +
    (espionageCritical ? 1 : 0) +
    activeBounty +
    activeHeist +
    activeRescue +
    (urgentFrontline ? 1 : 0) +
    (sovereignAgendaPending ? 1 : 0) +
    (state.prison ? 0 : youthReady);
  const pathItems: TabBadgeItem[] = [];
  if (sovereignAgendaPending) {
    pathItems.push({
      text: sovereignAgendaSnap.agenda?.isEmergency
        ? 'Stability crisis awaiting decree'
        : 'Yearly Sovereign Agenda awaiting decree',
      targetTab: 'path',
      targetSubTab: 'supremacy',
      scrollTargetId: 'yearly-sovereign-agenda-card',
      urgent: sovereignAgendaAlert,
    });
  }
  if (promoEligible) {
    pathItems.push({
      text: 'Promotion eligible',
      targetTab: 'path',
      targetSubTab: 'duty',
      scrollTargetId: 'career-assignment-section',
      urgent: true,
    });
  }
  if (state.pendingPromotionOffer) {
    pathItems.push({
      text: 'Promotion offer waiting',
      targetTab: 'path',
      targetSubTab: 'duty',
      scrollTargetId: 'career-assignment-section',
    });
  }
  if (state.pendingCareerMilestoneId) {
    pathItems.push({
      text: 'Career milestone ready',
      targetTab: 'path',
      targetSubTab: 'duty',
      scrollTargetId: 'career-assignment-section',
    });
  }
  if (espionageCritical) {
    pathItems.push({
      text: 'Espionage cover critical',
      targetTab: 'path',
      targetSubTab: 'fleet_covert',
      scrollTargetId: 'career-espionage-section',
      urgent: true,
    });
  }
  if (activeBounty > 0) {
    pathItems.push({
      text: 'Active bounty contract',
      targetTab: 'path',
      targetSubTab: 'missions',
      scrollTargetId: 'activities-bounty-guild-section',
      urgent: true,
    });
  }
  if (activeHeist > 0) {
    pathItems.push({
      text: 'Active heist operation',
      targetTab: 'path',
      targetSubTab: 'syndicate',
      urgent: true,
    });
  }
  if (activeRescue > 0) {
    pathItems.push({
      text: 'Rescue beacon active',
      targetTab: 'path',
      targetSubTab: 'duty',
      scrollTargetId: 'beacon-command',
    });
  }
  if (urgentFrontline) {
    pathItems.push({
      text: 'Urgent frontline alert',
      targetTab: 'path',
      targetSubTab: 'duty',
      scrollTargetId: 'frontlines',
      urgent: true,
    });
  }
  if (!state.prison && youthItems.length > 0) pathItems.push(...youthItems);

  const canSeeWarAlerts = state.age >= ADULT_AGE;
  const activeSiegesCount = canSeeWarAlerts ? (state.activeSieges ?? []).length : 0;
  const activeConquestCount = canSeeWarAlerts && saga.activeConquest ? 1 : 0;
  const openFlashpointsCount =
    state.age >= 13
      ? getCanonFlashpointsForCharacter(state, catalog).filter((fp) => fp.eligible && !fp.enacted)
          .length
      : 0;
  const galaxyCount = activeSiegesCount + activeConquestCount + openFlashpointsCount;
  const galaxyItems: TabBadgeItem[] = [];
  if (activeSiegesCount > 0) {
    galaxyItems.push({
      text: activeSiegesCount === 1 ? '1 active siege' : `${activeSiegesCount} active sieges`,
      targetTab: 'galaxy',
      targetSubTab: 'factions',
      scrollTargetId: 'factions-sieges',
      urgent: true,
    });
  }
  if (activeConquestCount > 0) {
    galaxyItems.push({
      text: 'Active planetary conquest',
      targetTab: 'galaxy',
      targetSubTab: 'factions',
      scrollTargetId: 'factions-sieges',
      urgent: true,
    });
  }
  if (openFlashpointsCount > 0) {
    galaxyItems.push({
      text:
        openFlashpointsCount === 1
          ? '1 canon flashpoint available'
          : `${openFlashpointsCount} canon flashpoints available`,
      targetTab: 'galaxy',
      targetSubTab: 'timeline',
      scrollTargetId: 'galaxy-canon-divergence',
    });
  }

  const companions = ensureLivingCompanionState(state);
  const questReadyCount = companions.roster.filter(
    (c) =>
      (!c.stageOneCompleted && c.loyalty >= 30) ||
      (c.stageOneCompleted && !c.stageTwoCompleted && c.loyalty >= 65)
  ).length;
  const prisonAlert = Boolean(state.prison);
  const hasIllness = Boolean(state.deepLife?.activeIllnesses.length);
  const medicalAlert = Boolean(state.activeInjury || state.stats.health < 75 || hasIllness);
  const selfCount = prisonAlert ? 1 : Number(medicalAlert) + questReadyCount;
  const selfItems: TabBadgeItem[] = [];
  if (prisonAlert) {
    const yrs = state.prison?.yearsRemaining;
    selfItems.push({
      text: typeof yrs === 'number' ? `Incarcerated (${yrs} yr left)` : 'Detained in prison',
      targetTab: 'self',
      targetSubTab: 'cell',
      scrollTargetId: 'life-prison',
      urgent: true,
    });
  } else {
    if (medicalAlert) {
      const illnessOnly = hasIllness && !state.activeInjury && state.stats.health >= 75;
      const medText =
        state.activeInjury && hasIllness
          ? 'Injury & illness need treatment'
          : state.activeInjury
            ? 'Active injury needs treatment'
            : hasIllness
              ? 'Active illness needs treatment'
              : 'Low health (below 75)';
      selfItems.push({
        text: medText,
        targetTab: 'self',
        targetSubTab: 'living',
        scrollTargetId: illnessOnly ? 'deep-life-wellness' : 'medbay-recovery-panel',
        urgent: true,
      });
    }
    if (questReadyCount > 0) {
      selfItems.push({
        text: questReadyCount === 1 ? '1 companion quest ready' : `${questReadyCount} companion quests ready`,
        targetTab: 'self',
        targetSubTab: 'family',
        scrollTargetId: 'life-living-companions',
      });
    }
  }

  return {
    chronicle: buildBadge(
      'chronicle',
      chronicleCount,
      chronicleAlert,
      unreadEventNotice ? 'New' : chronicleCount > 0 ? String(chronicleCount) : null,
      chronicleItems
    ),
    self: buildBadge(
      'self',
      selfCount,
      prisonAlert || medicalAlert,
      prisonAlert ? 'Cell' : selfCount > 0 ? String(selfCount) : null,
      selfItems
    ),
    path: buildBadge(
      'path',
      pathCount,
      espionageCritical ||
        promoEligible ||
        activeBounty > 0 ||
        activeHeist > 0 ||
        sovereignAgendaAlert,
      promoEligible ? 'Rank' : pathCount > 0 ? String(pathCount) : null,
      pathItems
    ),
    galaxy: buildBadge(
      'galaxy',
      galaxyCount,
      activeSiegesCount > 0 || activeConquestCount > 0,
      galaxyCount > 0 ? String(galaxyCount) : null,
      galaxyItems
    ),
    assets: buildBadge(
      'assets',
      assetCount,
      assetAlerts > 0,
      assetCount ? String(assetCount) : null,
      assetItems
    ),
  };
}
