import { catalogForCharacter } from '../governance/registry';
import { hasActionPoints, isOutOfActions } from '../actionPoints';
import type {
  CareerPathMilestone,
  CareerPathMilestoneTier,
  CareerPathRequirement,
  CareerPathShortcutType,
  CareerPathSummary,
  CharacterState,
  GameCatalog,
  JobData,
} from '../types';
import { getGalacticDirectivesForCharacter } from '../governance/directives';
import { getTierAuthorityProfile } from '../governance/authority';
import { getJobById } from '../catalogIndex';
import { checkPromotionEligibility, getBranchTargetIds } from './promotions';

const CAREER_PATH_ROMAN: Record<number, string> = {
  0: '0',
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
  6: 'VI',
  7: 'VII',
  8: 'VIII',
  9: 'IX',
  10: 'X',
  11: 'XI',
  12: 'XII',
  13: 'XIII',
  14: 'XIV',
  15: 'XV',
  16: 'XVI',
  17: 'XVII',
  18: 'XVIII',
  19: 'XIX',
  20: 'XX',
};

function findShortestLadderToTier(
  startJob: JobData | null,
  targetTier: number,
  catalog: GameCatalog
): Array<{ jobId: string; title: string; rankTier: number }> {
  if (!startJob || startJob.rankTier >= targetTier) return [];
  const queue: Array<{ job: JobData; path: Array<{ jobId: string; title: string; rankTier: number }> }> = [
    { job: startJob, path: [] },
  ];
  const visited = new Set<string>([startJob.id]);
  let bestPartial: Array<{ jobId: string; title: string; rankTier: number }> = [];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const branchIds = getBranchTargetIds(current.job, catalog);
    for (const nextId of branchIds) {
      if (visited.has(nextId)) continue;
      visited.add(nextId);
      const nextJob = getJobById(catalog, nextId);
      if (!nextJob) continue;
      const nextPath = [
        ...current.path,
        { jobId: nextJob.id, title: nextJob.title, rankTier: nextJob.rankTier },
      ];
      if (nextJob.rankTier >= targetTier) {
        return nextPath;
      }
      if (nextPath.length > bestPartial.length) {
        bestPartial = nextPath;
      }
      if (nextPath.length < 22) {
        queue.push({ job: nextJob, path: nextPath });
      }
    }
  }
  return bestPartial;
}

/**
 * Computes a complete Tier 1–20 Career Path projection for the Active Duty tab,
 * showing current rank tier, milestones (T1, T3, T6, T10, T12, T15, T18, T20),
 * exact requirement checklists, and direct UI shortcuts.
 */
export function getCareerPathSummary(
  state: CharacterState,
  catalog: GameCatalog
): CareerPathSummary {
  catalog = catalogForCharacter(catalog,state);
  const currentJob = getJobById(catalog, state.currentJobId);
  const profile = getTierAuthorityProfile(state, catalog);
  const currentTier = profile.rankTier;
  const highestRankTier = Math.max(currentTier, state.highestRankTier ?? 0);
  const factionObj = catalog.factions.find((f) => f.id === state.factionId);
  const factionName = factionObj?.shortName ?? factionObj?.name ?? state.factionId;

  const altEra =
    state.galacticState?.timelineMode === 'divergent'
      ? state.galacticState.activeAlternateEra ?? null
      : null;
  const isFactionPreserved = Boolean(altEra);
  const isSovereign = Boolean(
    currentTier >= 15 || (altEra && altEra.sovereignClaimed !== false)
  );

  const promoCheck = checkPromotionEligibility(state, catalog);
  const primaryPromoOpt =
    promoCheck.options.find((o) => o.eligible) ?? promoCheck.options[0] ?? null;
  const directives = getGalacticDirectivesForCharacter(state, catalog);
  const preserveDir = directives.find((d) => d.id === 'preserve_faction_regime');
  const sovereignDir = directives.find((d) => d.id === 'diverge_timeline');

  const blockedAlertReason = state.prison
    ? 'Unavailable while incarcerated'
    : state.pendingTransitionId || state.pendingEventId || state.pendingCareerMilestoneId
      ? 'Resolve active alert modal first'
      : isOutOfActions(state)
        ? 'No actions left this year'
        : null;

  const buildPromotionRequirements = (targetTier: number): CareerPathRequirement[] => {
    const reqs: CareerPathRequirement[] = [
      {
        id: `tier_${targetTier}_rank`,
        label: `Reach Rank Tier ${targetTier}+`,
        met: currentTier >= targetTier,
        detail: `Current: Tier ${currentTier}`,
      },
    ];
    if (currentTier >= targetTier) {
      return reqs;
    }
    if (!currentJob) {
      reqs.push({
        id: `tier_${targetTier}_job`,
        label: 'Hold an active career posting',
        met: false,
        detail: 'Select an entry career in Job Board',
      });
      return reqs;
    }
    if (primaryPromoOpt) {
      const effYrs =
        primaryPromoOpt.effectiveYearsRequired ?? currentJob.promotionPath.yearsRequired;
      const yrsServed = primaryPromoOpt.yearsServed ?? state.yearsInCurrentJob;
      const reqMerit = primaryPromoOpt.requiredMerit ?? 0;
      const curMerit = state.promotionMerit ?? 0;
      const reqRep = primaryPromoOpt.reqRep ?? 0;
      const curRep = primaryPromoOpt.currentRep ?? 0;

      reqs.push({
        id: `tier_${targetTier}_tenure`,
        label: `Next Step (${primaryPromoOpt.targetJob.title}): Tenure ${yrsServed}/${effYrs} yrs`,
        met: yrsServed >= effYrs,
      });
      if (reqMerit > 0) {
        reqs.push({
          id: `tier_${targetTier}_merit`,
          label: `Duty Merit ${curMerit}/${reqMerit}`,
          met: curMerit >= reqMerit,
        });
      }
      if (reqRep > 0) {
        reqs.push({
          id: `tier_${targetTier}_rep`,
          label: `${factionName} Standing ${curRep}/${reqRep}`,
          met: curRep >= reqRep,
        });
      }
      const extraBlockers = primaryPromoOpt.reasons.filter(
        (r) =>
          !/Requires \d+ yr|Requires Duty Merit|faction standing/i.test(r)
      );
      if (extraBlockers.length > 0) {
        reqs.push({
          id: `tier_${targetTier}_extra`,
          label: extraBlockers[0],
          met: false,
        });
      }
    }
    return reqs;
  };

  const resolvePromoOrJobsShortcut = (): {
    type: CareerPathShortcutType;
    label: string | null;
    targetJobId?: string;
    disabledReason?: string | null;
  } => {
    if (!currentJob) {
      return {
        type: 'open_jobs',
        label: state.age >= 16 ? 'Browse Job Board' : 'Youth (Age 16+ Required)',
        disabledReason: state.age < 16 ? 'Must reach Age 16 to enlist' : null,
      };
    }
    if (promoCheck.eligible && promoCheck.nextJob) {
      return {
        type: 'promote_next',
        label: `Promote to ${promoCheck.nextJob.title}`,
        targetJobId: promoCheck.nextJob.id,
        disabledReason: state.prison ? 'Unavailable in prison' : null,
      };
    }
    return {
      type: 'open_jobs',
      label: 'Explore Career Board',
      disabledReason: null,
    };
  };

  // Milestone 1: Tier 1 First Commission
  const m1Reached = currentTier >= 1;
  const m1Shortcut = !m1Reached
    ? {
        type: 'open_jobs' as CareerPathShortcutType,
        label: state.age >= 16 ? 'Browse Job Board' : 'Unlock Jobs at Age 16',
        disabledReason: state.age < 16 ? 'Must be Age 16+ to hold a career' : null,
      }
    : {
        type: 'open_jobs' as CareerPathShortcutType,
        label: 'View Career Board',
        disabledReason: null,
      };

  // Milestone 3: Tier 3 Officer / Specialist Commission
  const m3Reached = currentTier >= 3;
  const m3Shortcut = m3Reached
    ? {
        type: 'open_sovereignty' as CareerPathShortcutType,
        label: 'Open Sovereignty Matrix',
        disabledReason: null,
      }
    : resolvePromoOrJobsShortcut();

  // Milestone 6: Tier 6 Faction Survival & Sector Command
  const m6Reached = currentTier >= 6;
  let m6Shortcut: {
    type: CareerPathShortcutType;
    label: string | null;
    targetJobId?: string;
    disabledReason?: string | null;
  };
  if (isFactionPreserved) {
    m6Shortcut = {
      type: 'open_sovereignty',
      label: 'View Preserved Regime',
      disabledReason: null,
    };
  } else if (m6Reached && preserveDir?.unlocked) {
    const costShortfall =
      state.credits < preserveDir.costCredits
        ? `Need ${preserveDir.costCredits.toLocaleString()} cr`
        : null;
    m6Shortcut = {
      type: 'preserve_faction',
      label: `Preserve ${factionName} Order`,
      disabledReason: blockedAlertReason ?? costShortfall,
    };
  } else {
    m6Shortcut = resolvePromoOrJobsShortcut();
  }

  // Milestone 10: Tier 10 High Command & Cabinet Authority
  const m10Reached = currentTier >= 10;
  const m10Shortcut = m10Reached
    ? {
        type: 'open_leadership' as CareerPathShortcutType,
        label: 'Open Leadership & Cabinet',
        disabledReason: null,
      }
    : resolvePromoOrJobsShortcut();

  // Milestone 13: Tier 13 High Seat & Senior Command
  const m13Reached = currentTier >= 13;
  const m13Shortcut = m13Reached
    ? {
        type: 'open_supremacy' as CareerPathShortcutType,
        label: 'Inspect Threshold Path (Tier 14)',
        disabledReason: null,
      }
    : resolvePromoOrJobsShortcut();

  // Milestone 14: Tier 14 Threshold of Supremacy
  const m14Reached = currentTier >= 14;
  const m14Shortcut = m14Reached
    ? {
        type: 'open_supremacy' as CareerPathShortcutType,
        label: 'View Threshold Status (25% Impact)',
        disabledReason: null,
      }
    : resolvePromoOrJobsShortcut();

  // Milestone 15: Tier 15 True Supremacy Sovereign
  const m15Reached = isSovereign;
  let m15Shortcut: {
    type: CareerPathShortcutType;
    label: string | null;
    targetJobId?: string;
    disabledReason?: string | null;
  };
  if (m15Reached) {
    m15Shortcut = {
      type: 'open_supremacy',
      label: 'Open Mythic Sovereign Powers',
      disabledReason: null,
    };
  } else if (m14Reached && sovereignDir?.unlocked) {
    const costShortfall =
      state.credits < sovereignDir.costCredits
        ? `Need ${sovereignDir.costCredits.toLocaleString()} cr`
        : null;
    m15Shortcut = {
      type: 'claim_throne',
      label: 'Claim Sovereign Throne',
      disabledReason: blockedAlertReason ?? costShortfall,
    };
  } else if (m6Reached) {
    m15Shortcut =
      promoCheck.eligible && promoCheck.nextJob
        ? {
            type: 'promote_next',
            label: `Promote to ${promoCheck.nextJob.title}`,
            targetJobId: promoCheck.nextJob.id,
            disabledReason: state.prison ? 'Unavailable in prison' : null,
          }
        : {
            type: 'open_supremacy',
            label: 'Inspect Throne Requirements',
            disabledReason: null,
          };
  } else {
    m15Shortcut = resolvePromoOrJobsShortcut();
  }

  // Milestone 18: Tier 18 Dynastic Sovereign-Regent & 5-Slot Cabinet
  const m18Reached = currentTier >= 18;
  const m18Shortcut = m18Reached
    ? {
        type: 'open_supremacy' as CareerPathShortcutType,
        label: 'Enact Dynastic Succession Laws',
        disabledReason: null,
      }
    : resolvePromoOrJobsShortcut();

  // Milestone 20: Tier 20 Eternal Cosmic Sovereign
  const m20Reached = currentTier >= 20;
  const m20Shortcut = m20Reached
    ? {
        type: 'open_supremacy' as CareerPathShortcutType,
        label: 'Proclaim Eternal Galactic Pax',
        disabledReason: null,
      }
    : resolvePromoOrJobsShortcut();

  const m6Requirements: CareerPathRequirement[] = [
    ...buildPromotionRequirements(6),
    {
      id: 'tier_6_preserve_directive',
      label: `Preserve ${factionName} Order & Defy Collapse`,
      met: isFactionPreserved,
      detail: isFactionPreserved
        ? `${altEra?.shortName ?? factionName} is protected from dissolution`
        : m6Reached && preserveDir
          ? `Ready (${preserveDir.costCredits.toLocaleString()} cr · 1 Action · ${preserveDir.successChance}% odds)`
          : 'Unlocks at Rank Tier 6+ or during Era Collapse Alerts',
    },
  ];

  const m10Ladder = findShortestLadderToTier(currentJob ?? null, 10, catalog);
  const m13Ladder = findShortestLadderToTier(currentJob ?? null, 13, catalog);
  const m14Ladder = findShortestLadderToTier(currentJob ?? null, 14, catalog);
  const m13Requirements: CareerPathRequirement[] = [
    ...buildPromotionRequirements(13),
    {
      id: 'tier_13_ladder',
      label: m13Reached
        ? `High Seat Reached (${currentJob?.title ?? 'Tier 13+'})`
        : m13Ladder.length > 0
          ? `${m13Ladder.length} rank${m13Ladder.length === 1 ? '' : 's'} remaining on ladder to Tier 13`
          : currentJob
            ? 'Switch to a high-command track on Job Board if branch caps below Tier 14'
            : 'Commission into a faction career first',
      met: m13Reached,
    },
  ];
  const m14Requirements: CareerPathRequirement[] = [
    ...buildPromotionRequirements(14),
    {
      id: 'tier_14_impact',
      label: 'Reach 25% Galactic Impact (Threshold of Supremacy)',
      met: m14Reached,
      detail: m14Reached
        ? `Active (${currentJob?.title ?? 'Tier 14+'})`
        : `Current: Tier ${currentTier} / 14 (0% Galactic Impact until Tier 14)`,
    },
  ];

  const throneCost = sovereignDir?.costCredits ?? 5000;
  const m15Requirements: CareerPathRequirement[] = [
    {
      id: 'tier_15_tier14_gate',
      label: 'Cross Tier 14 Threshold of Supremacy',
      met: currentTier >= 14,
      detail: currentTier >= 14 ? `Cleared (${currentJob?.title ?? 'Tier 14+'})` : `Current: Tier ${currentTier} / 14`,
    },
    {
      id: 'tier_15_resources',
      label: `Have 1 Annual Action & ${throneCost.toLocaleString()} cr Treasury`,
      met: isSovereign || (hasActionPoints(state) && state.credits >= throneCost),
      detail: `${state.actionsRemaining} action · ${state.credits.toLocaleString()} cr`,
    },
    {
      id: 'tier_15_directive',
      label: 'Reach Rank Tier 15+ to Claim True Supremacy',
      met: m15Reached,
      detail: isSovereign
        ? `Crowned in ${altEra?.name ?? currentJob?.title ?? 'True Supremacy'}`
        : sovereignDir?.unlocked
          ? `${sovereignDir.successChance}% Ascension Odds`
          : 'Unlocks Throne stipend, +1 AP, Galaxy Reactions & Heir Title at Tier 15',
    },
  ];

  const m18Ladder = findShortestLadderToTier(currentJob ?? null, 18, catalog);
  const m20Ladder = findShortestLadderToTier(currentJob ?? null, 20, catalog);

  const rawMilestones: Array<Omit<CareerPathMilestone, 'status'> & { reached: boolean }> = [
    {
      tier: 1,
      tierRoman: 'I',
      title: 'Enlistment & First Commission',
      shortLabel: 'T1 Enlist',
      subtitle: 'Enter an active faction or civilian career track to begin earning salary and Duty Merit.',
      reached: m1Reached,
      unlockSummary: 'Unlocks Local Field Operations (Tier I) & Duty Minigames',
      requirements: [
        {
          id: 'tier_1_age',
          label: 'Reach Age 16+',
          met: state.age >= 16,
          detail: `Current Age: ${state.age}`,
        },
        {
          id: 'tier_1_job',
          label: 'Hold an Active Career Posting',
          met: m1Reached,
          detail: currentJob ? `${currentJob.title} (Tier ${currentJob.rankTier})` : 'Unassigned',
        },
      ],
      ladderPreview: [],
      shortcutType: m1Shortcut.type,
      shortcutLabel: m1Shortcut.label,
      shortcutDisabledReason: m1Shortcut.disabledReason,
    },
    {
      tier: 3,
      tierRoman: 'III',
      title: 'Officer & Specialist Rank',
      shortLabel: 'T3 Officer',
      subtitle: 'Mid-tier command standing unlocking Planetary Charters, Rank Investiture Regalia, and Subordinate Officers.',
      reached: m3Reached,
      unlockSummary: 'Unlocks Planetary Charters, Subordinate Delegation & Regalia',
      requirements: buildPromotionRequirements(3),
      ladderPreview: findShortestLadderToTier(currentJob ?? null, 3, catalog),
      shortcutType: m3Shortcut.type,
      shortcutLabel: m3Shortcut.label,
      shortcutTargetJobId: m3Shortcut.targetJobId,
      shortcutDisabledReason: m3Shortcut.disabledReason,
    },
    {
      tier: 6,
      tierRoman: 'VI',
      title: 'Faction Survival & Sector Command',
      shortLabel: 'T6 Survival',
      subtitle: 'Critical survival threshold: keep your faction from dissolving at era collapse while keeping your exact rank & career ladder.',
      reached: m6Reached,
      unlockSummary: 'Unlocks Preserve Faction Order, Sabotage & Command Policies',
      requirements: m6Requirements,
      ladderPreview: findShortestLadderToTier(currentJob ?? null, 6, catalog),
      shortcutType: m6Shortcut.type,
      shortcutLabel: m6Shortcut.label,
      shortcutTargetJobId: m6Shortcut.targetJobId,
      shortcutDisabledReason: m6Shortcut.disabledReason,
    },
    {
      tier: 10,
      tierRoman: 'X',
      title: 'High Command & 4-Slot Council',
      shortLabel: 'T10 Command',
      subtitle: 'Oversector High Command standing unlocking 4 Subordinate Council seats, 2 Doctrine Slots, and Echelon V Statecraft.',
      reached: m10Reached,
      unlockSummary: 'Unlocks 4 Subordinate Council Slots & Echelon V Prerogatives',
      requirements: buildPromotionRequirements(10),
      ladderPreview: m10Ladder,
      shortcutType: m10Shortcut.type,
      shortcutLabel: m10Shortcut.label,
      shortcutTargetJobId: m10Shortcut.targetJobId,
      shortcutDisabledReason: m10Shortcut.disabledReason,
    },
    {
      tier: 13,
      tierRoman: 'XIII',
      title: 'High Command Seat',
      shortLabel: 'T13 High Seat',
      subtitle: 'Top pre-Supremacy command office (Presiding Chancellor, Arch-Chancellor, High General, First Admiral, or High Overlord).',
      reached: m13Reached,
      unlockSummary: 'Unlocks 3 Doctrine Slots & Senior High Command',
      requirements: m13Requirements,
      ladderPreview: m13Ladder,
      shortcutType: m13Shortcut.type,
      shortcutLabel: m13Shortcut.label,
      shortcutTargetJobId: m13Shortcut.targetJobId,
      shortcutDisabledReason: m13Shortcut.disabledReason,
    },
    {
      tier: 14,
      tierRoman: 'XIV',
      title: 'Threshold of Supremacy',
      shortLabel: 'T14 Threshold',
      subtitle: 'First galactic-scale rank (25% Galactic Impact). One final promotion crosses into True Supremacy with Throne perks.',
      reached: m14Reached,
      unlockSummary: 'Unlocks 25% Galactic Impact & Threshold Mandate Dilemma',
      requirements: m14Requirements,
      ladderPreview: m14Ladder,
      shortcutType: m14Shortcut.type,
      shortcutLabel: m14Shortcut.label,
      shortcutTargetJobId: m14Shortcut.targetJobId,
      shortcutDisabledReason: m14Shortcut.disabledReason,
    },
    {
      tier: 15,
      tierRoman: 'XV',
      title: 'Emperor / Supreme Sovereign',
      shortLabel: 'T15 Throne',
      subtitle: 'Ascend above canonical history to inaugurate your own Alternate Era, unlock 4 Doctrine Slots, and wield Mythic Powers.',
      reached: m15Reached,
      unlockSummary: 'Unlocks 4th Doctrine Slot, Tier XV Reign & Crisis Campaign',
      requirements: m15Requirements,
      ladderPreview: findShortestLadderToTier(currentJob ?? null, 15, catalog),
      shortcutType: m15Shortcut.type,
      shortcutLabel: m15Shortcut.label,
      shortcutTargetJobId: m15Shortcut.targetJobId,
      shortcutDisabledReason: m15Shortcut.disabledReason,
    },
    {
      tier: 18,
      tierRoman: 'XVIII',
      title: 'Dynastic Sovereign-Regent',
      shortLabel: 'T18 Dynasty',
      subtitle: 'Unlocks Echelon VII Supremacy, 5 Doctrine Chamber Slots, 6 Subordinate Council seats, and binding Dynastic Succession Laws.',
      reached: m18Reached,
      unlockSummary: 'Unlocks 5th Doctrine Slot, 6th Council Seat & Succession Laws',
      requirements: buildPromotionRequirements(18),
      ladderPreview: m18Ladder,
      shortcutType: m18Shortcut.type,
      shortcutLabel: m18Shortcut.label,
      shortcutTargetJobId: m18Shortcut.targetJobId,
      shortcutDisabledReason: m18Shortcut.disabledReason,
    },
    {
      tier: 20,
      tierRoman: 'XX',
      title: 'Eternal Cosmic Sovereign',
      shortLabel: 'T20 Eternal',
      subtitle: 'Ultimate Tier XX pinnacle of all 15 Star Wars eras: Proclaim Eternal Galactic Hegemony and automatic Tier XII heir investiture.',
      reached: m20Reached,
      unlockSummary: 'Unlocks Tier XX Eternal Galactic Pax & Eternal Cosmic Regalia',
      requirements: buildPromotionRequirements(20),
      ladderPreview: m20Ladder,
      shortcutType: m20Shortcut.type,
      shortcutLabel: m20Shortcut.label,
      shortcutTargetJobId: m20Shortcut.targetJobId,
      shortcutDisabledReason: m20Shortcut.disabledReason,
    },
  ];

  let nextGoalAssigned = false;
  let nextMilestoneTier: CareerPathMilestoneTier | null = null;
  const milestones: CareerPathMilestone[] = rawMilestones.map((m) => {
    let status: 'reached' | 'current_goal' | 'locked' = 'locked';
    if (m.reached) {
      status = 'reached';
    } else if (!nextGoalAssigned) {
      status = 'current_goal';
      nextGoalAssigned = true;
      nextMilestoneTier = m.tier;
    }
    const { reached: _r, ...rest } = m;
    return { ...rest, status };
  });

  const displayTier = Math.min(20, Math.max(isSovereign ? 15 : 0, currentTier));
  const progressPct = Math.round((displayTier / 20) * 100);

  return {
    currentTier: displayTier,
    currentTierRoman: CAREER_PATH_ROMAN[displayTier] ?? String(displayTier),
    currentJobTitle: currentJob
      ? currentJob.title
      : state.retirement
        ? `Retired ${state.retirement.formerJobTitle}`
        : 'Unassigned Citizen',
    factionName,
    highestRankTier,
    maxTier: 20,
    progressPct,
    isFactionPreserved,
    isSovereign,
    nextMilestoneTier,
    activeAlternateEraName: altEra?.name ?? null,
    milestones,
  };
}
