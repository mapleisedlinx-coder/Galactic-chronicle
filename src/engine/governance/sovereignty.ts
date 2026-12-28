import { AGE_GATES } from '../ageAndRoleGates';
import type {
  CharacterState,
  GameCatalog,
  MythicSovereignActionId,
  SovereigntyEchelonNode,
  SovereigntyTierActionItem,
  SovereigntyVisualSummary,
} from '../types';
import { DIRECTIVE_CATEGORY_LABELS, TIER_ROMAN_NUMERALS, getTierAuthorityProfile } from './authority';
import { findJobInStateOrCatalog } from './registry';
import { ensureGalacticTimelineState } from './timeline';
import { getGalacticDirectivesForCharacter } from './directives';
import { getMythicSovereignActions } from './sovereignActions';
import { getDynasticSuccessionLaws } from './succession';

/**
 * Builds the comprehensive Sovereignty Level & Tier-Scaled Command Matrix summary
 * for Leadership & Supremacy tabs, showing the character's current Sovereignty Echelon (0-7),
 * 7-stage visual echelon progression (I-VII), and the 13 command actions unlocked by rank tier.
 */
export function getSovereigntySummaryForCharacter(
  state: CharacterState,
  catalog: GameCatalog
): SovereigntyVisualSummary {
  const profile = getTierAuthorityProfile(state, catalog);
  const job = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  const directives = getGalacticDirectivesForCharacter(state, catalog);
  const gState = ensureGalacticTimelineState(state, catalog);
  const factionHegemonyPct = gState.factionPowerBalance[state.factionId] ?? 50;

  const effTier = profile.effectiveAuthorityTier;
  const rawTier = profile.rankTier;
  const isSupreme = rawTier >= 15 || profile.isTrackApex;

  let sovereigntyLevel: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 = 0;
  let sovereigntyRoman: '0' | 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI' | 'VII' = '0';
  let sovereigntyTitle = 'Unassigned Galactic Citizen';
  let sovereigntySubtitle =
    'Commission into a career track to unlock Tier I–XX Command & Sovereignty Actions.';

  if (rawTier >= 18) {
    sovereigntyLevel = 7;
    sovereigntyRoman = 'VII';
    sovereigntyTitle = 'Transcendent Apex Sovereign';
    sovereigntySubtitle =
      'Echelon VII Cosmic Dominion — +2 bonus AP/yr (9 total), 5 Doctrine Slots, 6 Subordinate Council seats, Dynastic Succession Laws, and Tier XX Eternal Galactic Pax.';
  } else if (rawTier >= 16) {
    sovereigntyLevel = 6;
    sovereigntyRoman = 'VI';
    sovereigntyTitle = 'Galactic Hegemon & Suzerain';
    sovereigntySubtitle =
      'Echelon VI Hegemony — True Supremacy active with +1 bonus AP/yr, 5 Policy Charters, Sector Vassal Subjugation (Tier XVI), and Orbital Superweapons (Tier XVII).';
  } else if (isSupreme) {
    sovereigntyLevel = 5;
    sovereigntyRoman = 'V';
    sovereigntyTitle = 'True Supremacy Sovereign';
    sovereigntySubtitle =
      'Echelon V True Supremacy (Tier XV) — Throne stipend, +1 bonus AP/yr, live Galaxy Reactions, Canon Divergence, and Heir Prestige active.';
  } else if (effTier >= 7) {
    sovereigntyLevel = 4;
    sovereigntyRoman = 'IV';
    sovereigntyTitle =
      effTier >= 14 ? 'Threshold of Supremacy (Tier XIV)' : 'Oversector & Galactic High Command';
    sovereigntySubtitle =
      effTier >= 14
        ? 'You have reached the Threshold of Supremacy (25% Galactic Impact) and Heir Investiture. Advance one rank to Tier XV to claim True Supremacy.'
        : 'High Command clearance unlocking Supreme Decrees, Theater Offensives, and Mega-Projects. Reach Tier XIV for Threshold impact and Tier XV for True Supremacy.';
  } else if (effTier >= 5) {
    sovereigntyLevel = 3;
    sovereigntyRoman = 'III';
    sovereigntyTitle = 'Sector & Star System Command';
    sovereigntySubtitle =
      'Regional command jurisdiction unlocking Sector Mobilization, Planetary Annexation / Liberation, Covert Black-Ops Sabotage (Tier VI), and Faction Preservation against collapse (Tier VI+).';
  } else if (effTier >= 3) {
    sovereigntyLevel = 2;
    sovereigntyRoman = 'II';
    sovereigntyTitle = 'Planetary Directorate & Outpost Authority';
    sovereigntySubtitle =
      'Planetary commission unlocking Planetary Charters & Garrison Orders (Tier III) and Permanent Planetary Academies & Institutions (Tier IV).';
  } else if (effTier >= 1) {
    sovereigntyLevel = 1;
    sovereigntyRoman = 'I';
    sovereigntyTitle = 'Tactical & District Operative';
    sovereigntySubtitle =
      'Entry and junior operative clearance unlocking Local Field Operations (Tier I) and District Special Taskforce Assignments (Tier II).';
  }

  const coreTierActions: SovereigntyTierActionItem[] = directives.map((dir) => ({
    id: dir.id,
    directiveId: dir.id,
    actionSource: 'directive',
    title: dir.title,
    subtitle: dir.subtitle,
    minTier: dir.minTier,
    tierRoman: `Tier ${TIER_ROMAN_NUMERALS[dir.minTier] ?? dir.minTier}`,
    categoryLabel: DIRECTIVE_CATEGORY_LABELS[dir.id] ?? 'Galactic Command',
    impactScaleLabel: dir.impactScaleLabel,
    factionPowerShift: dir.factionPowerShift,
    costCredits: dir.costCredits,
    rewardCredits: dir.rewardCredits,
    successChance: dir.successChance,
    unlocked: dir.unlocked,
    unlockedBySupremeOverride: Boolean(dir.unlocked && rawTier < dir.minTier && isSupreme),
    lockReason: dir.lockReason,
  }));

  const MYTHIC_CATEGORY_LABELS: Record<MythicSovereignActionId, { cat: string; shift: number; reward: number }> = {
    multi_system_concord: { cat: 'System Concord', shift: 14, reward: 16000 },
    dynastic_heir_investiture: { cat: 'Heir Investiture', shift: 8, reward: 0 },
    galactic_armada_mobilization: { cat: 'Galactic Armada', shift: 18, reward: 30000 },
    oversector_vassal_tribute: { cat: 'Vassal Tribute', shift: 12, reward: 28000 },
    superweapon_orbital_deterrence: { cat: 'Superweapon Array', shift: 15, reward: 0 },
    galactic_force_conclave: { cat: 'Force Conclave', shift: 12, reward: 0 },
    transcendent_eternal_pax: { cat: 'Cosmic Apex', shift: 20, reward: 0 },
  };

  const mythicOpts = getMythicSovereignActions(state, catalog);
  const mythicTierActions: SovereigntyTierActionItem[] = mythicOpts.map((m) => {
    const meta = MYTHIC_CATEGORY_LABELS[m.id];
    return {
      id: m.id,
      actionSource: 'mythic',
      mythicActionId: m.id,
      usedThisYear: m.usedThisYear,
      title: m.title,
      subtitle: m.subtitle,
      minTier: m.minTier,
      tierRoman: `Tier ${m.tierRoman}`,
      categoryLabel: meta.cat,
      impactScaleLabel: m.rewardSummary,
      factionPowerShift: meta.shift,
      costCredits: m.costCredits,
      rewardCredits: meta.reward,
      successChance: 100,
      unlocked: m.unlocked,
      unlockedBySupremeOverride: false,
      lockReason: m.lockReason,
    };
  });

  const dynastyLaws = getDynasticSuccessionLaws(state, catalog);
  const enactedLaw = dynastyLaws.find((l) => l.enacted);
  const dynastyLawAction: SovereigntyTierActionItem = {
    id: 'dynastic_succession_covenant',
    actionSource: 'dynasty',
    dynastyLawId: enactedLaw?.id ?? 'hereditary_primogeniture',
    enacted: Boolean(enactedLaw),
    title: enactedLaw ? `Dynasty Law Active: ${enactedLaw.title}` : 'Codify Dynastic Succession Laws',
    subtitle:
      'Ratify binding multi-generational inheritance covenants granting heirs automatic Tier VIII–XII standing, 5 Doctrine Slots, and 6 Council seats.',
    minTier: 18,
    tierRoman: 'Tier XVIII',
    categoryLabel: 'Dynasty Law',
    impactScaleLabel: '5 Doctrines · 6 Council · Tier VIII–XII Heir Start',
    factionPowerShift: 10,
    costCredits: 18000,
    rewardCredits: 0,
    successChance: 100,
    unlocked: state.age >= AGE_GATES.SENATE_FLOOR_POLITICS && rawTier >= 18,
    unlockedBySupremeOverride: false,
    lockReason:
      state.age < AGE_GATES.SENATE_FLOOR_POLITICS ? `Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+` : rawTier >= 18
        ? null
        : `Unlocks at Rank Tier XVIII (Current: Tier ${rawTier})`,
  };

  const tierActions: SovereigntyTierActionItem[] = [
    ...coreTierActions,
    ...mythicTierActions,
    dynastyLawAction,
  ].sort((a, b) => a.minTier - b.minTier);

  const unlockedCount = tierActions.filter((a) => a.unlocked).length;
  const rankLockedActions = tierActions.filter((a) => !a.unlocked && a.minTier > rawTier);
  const nextUnlockTier =
    rankLockedActions.length > 0
      ? Math.min(...rankLockedActions.map((a) => a.minTier))
      : null;
  const nextUnlockActions =
    nextUnlockTier !== null
      ? rankLockedActions
          .filter((a) => a.minTier === nextUnlockTier)
          .map((a) => `${a.categoryLabel} (${a.title.split(':')[0]})`)
      : [];

  const echelonDefs: Array<{
    echelon: 1 | 2 | 3 | 4 | 5 | 6 | 7;
    roman: 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI' | 'VII';
    title: string;
    tierRangeLabel: string;
    impactRangeLabel: string;
    minTier: number;
    maxTier: number;
    unlockedActions: string[];
  }> = [
    {
      echelon: 1,
      roman: 'I',
      title: 'Local & District',
      tierRangeLabel: 'Tiers I–II',
      impactRangeLabel: '0% Galactic Impact',
      minTier: 1,
      maxTier: 2,
      unlockedActions: [
        DIRECTIVE_CATEGORY_LABELS.field_operation,
        DIRECTIVE_CATEGORY_LABELS.special_assignment,
      ],
    },
    {
      echelon: 2,
      roman: 'II',
      title: 'Planetary Rule',
      tierRangeLabel: 'Tiers III–IV',
      impactRangeLabel: '0% Galactic Impact',
      minTier: 3,
      maxTier: 4,
      unlockedActions: [
        DIRECTIVE_CATEGORY_LABELS.planetary_charter,
        DIRECTIVE_CATEGORY_LABELS.establish_academy,
      ],
    },
    {
      echelon: 3,
      roman: 'III',
      title: 'Sector Command',
      tierRangeLabel: 'Tiers V–VI',
      impactRangeLabel: '0% Impact · Faction Preservation (T6+)',
      minTier: 5,
      maxTier: 6,
      unlockedActions: [
        DIRECTIVE_CATEGORY_LABELS.sector_mobilization,
        DIRECTIVE_CATEGORY_LABELS.annex_planet,
        DIRECTIVE_CATEGORY_LABELS.black_ops_sabotage,
        DIRECTIVE_CATEGORY_LABELS.preserve_faction_regime,
      ],
    },
    {
      echelon: 4,
      roman: 'IV',
      title: 'High Command & Threshold',
      tierRangeLabel: 'Tiers VII–XIV',
      impactRangeLabel: '0% → 25% Impact (Threshold T14)',
      minTier: 7,
      maxTier: 14,
      unlockedActions: [
        DIRECTIVE_CATEGORY_LABELS.supreme_decree,
        DIRECTIVE_CATEGORY_LABELS.theater_offensive,
        'Multi-System Concord (Tier XIII)',
        'Threshold of Supremacy & Heir Investiture (Tier XIV)',
      ],
    },
    {
      echelon: 5,
      roman: 'V',
      title: 'True Supremacy',
      tierRangeLabel: 'Tier XV',
      impactRangeLabel: '45% Impact · Throne Perks · +1 AP',
      minTier: 15,
      maxTier: 15,
      unlockedActions: [
        DIRECTIVE_CATEGORY_LABELS.diverge_timeline,
        'Galactic Armada Mobilization (Tier XV)',
        'Throne Stipend, Galaxy Reactions & Heir Title',
      ],
    },
    {
      echelon: 6,
      roman: 'VI',
      title: 'Galactic Hegemon',
      tierRangeLabel: 'Tiers XVI–XVII',
      impactRangeLabel: '60%–72% Impact · +1 AP · Vassals',
      minTier: 16,
      maxTier: 17,
      unlockedActions: [
        'Oversector Vassal Tribute (Tier XVI)',
        'Orbital Superweapon Deterrent (Tier XVII)',
      ],
    },
    {
      echelon: 7,
      roman: 'VII',
      title: 'Cosmic Apex Sovereign',
      tierRangeLabel: 'Tiers XVIII–XX',
      impactRangeLabel: '84%–100% Impact · +2 AP · 6 Council',
      minTier: 18,
      maxTier: 20,
      unlockedActions: [
        'Dynastic Succession Laws (Tier XVIII)',
        'Galactic Force Conclave (Tier XIX)',
        'Eternal Galactic Pax (Tier XX)',
      ],
    },
  ];

  const echelons: SovereigntyEchelonNode[] = echelonDefs.map((ed) => {
    let status: 'locked' | 'unlocked' | 'active' = 'locked';
    if (sovereigntyLevel === ed.echelon) {
      status = 'active';
    } else if (sovereigntyLevel > ed.echelon) {
      status = 'unlocked';
    }
    return {
      echelon: ed.echelon,
      roman: ed.roman,
      title: ed.title,
      tierRangeLabel: ed.tierRangeLabel,
      impactRangeLabel: ed.impactRangeLabel,
      minTier: ed.minTier,
      maxTier: ed.maxTier,
      status,
      unlockedActions: ed.unlockedActions,
    };
  });

  return {
    sovereigntyLevel,
    sovereigntyRoman,
    sovereigntyTitle,
    sovereigntySubtitle,
    rankTier: rawTier,
    rankTierRoman: TIER_ROMAN_NUMERALS[rawTier] ?? String(rawTier),
    effectiveAuthorityTier: effTier,
    maxTrackTier: profile.maxTrackTier,
    isSupreme,
    impactPct: profile.impactPct,
    factionHegemonyPct,
    trackCategory: profile.trackCategory,
    trackTitle: profile.trackTitle,
    jobTitle: job ? job.title : state.retirement ? `Retired ${state.retirement.formerJobTitle}` : 'Unassigned Citizen',
    unlockedCount,
    totalDirectives: tierActions.length,
    nextUnlockTier,
    nextUnlockTierRoman:
      nextUnlockTier !== null
        ? `Tier ${TIER_ROMAN_NUMERALS[nextUnlockTier] ?? nextUnlockTier}`
        : null,
    nextUnlockActions,
    echelons,
    tierActions,
  };
}
