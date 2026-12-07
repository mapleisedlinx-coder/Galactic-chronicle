import {
  DOCTRINE_PILLAR_LABELS,
  applyRepealShockAndCooldown,
  buildAvailableDecreeDoctrines,
  buildDoctrineCabinetSummary,
  buildDoctrineCrisisEvent,
  evaluateCabinetSynergiesAndFrictions,
  inferDecreeKind,
  inferDecreePillar,
  reconstructProceduralDoctrineCrisisEvent,
} from './doctrineChamber';
import { makeUniqueChronicleId } from './chronicleIds';
import { getWarAndDiplomacyEconomyModifiers } from './economyModifiers';
export {
  DOCTRINE_PILLAR_LABELS,
  getWarAndDiplomacyEconomyModifiers,
  inferDecreeKind,
  inferDecreePillar,
};
import type {
  AlternateEraCrisisCampaign,
  AlternateEraState,
  CareerAuthorityTrack,
  CharacterState,
  ChronicleEntry,
  CrisisApproach,
  DecreeDoctrineOption,
  DiplomaticPosture,
  DivergenceEngineEvaluation,
  DoctrineCabinetSummary,
  DoctrineCrisisTheme,
  DynasticSuccessionLawId,
  DynasticSuccessionLawOption,
  EraData,
  EraTransition,
  EventData,
  FactionDiplomacyActionId,
  FactionDiplomacyOption,
  GameCatalog,
  GalacticDecreeRecord,
  GalacticDirectiveExecutionOptions,
  GalacticDirectiveId,
  GalacticDirectiveOption,
  GalacticDirectiveResult,
  GalacticMilestone,
  GalacticTimelineState,
  JobData,
  LoreEntry,
  MythicSovereignActionId,
  MythicSovereignActionOption,
  ProceduralDivergenceScenario,
  SovereigntyEchelonNode,
  SovereigntyTierActionItem,
  SovereigntyVisualSummary,
  TierAuthorityProfile,
  TransitionChoice,
  UnlockedMilestoneItem,
} from './types';

type RngFn = () => number;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function formatYear(year: number): string {
  if (year < 0) return `${Math.abs(year)} BBY`;
  if (year === 0) return '0 BBY';
  return `${year} ABY`;
}

/**
 * Monotonic 20-Tier Galactic Impact Curve:
 * Entry tiers (1-2) hold local impact (5%-10%), planetary tiers (3-4) reach 15%-20%,
 * sector tiers (5-6) reach 25%-32%, High Command (7-11) scales 40%-70%,
 * Supreme Sovereign (12-15) scales 75%-88%, Galactic Hegemon (16-17) scales 91%-94%,
 * and Cosmic Apex (18-20) culminates at 96%-100%.
 */
const TIER_IMPACT_TABLE: Record<number, { pct: number; scope: string; desc: string }> = {
  0: {
    pct: 0,
    scope: 'Unassigned Citizen (0% Galactic Impact)',
    desc: 'You hold no commission or civic office. Your actions affect only your personal survival.',
  },
  1: {
    pct: 5,
    scope: 'Tier 1 · Local Squad / Street Scope (5% Galactic Impact)',
    desc: 'Entry-level rank. Your actions affect only immediate street blocks, patrol squads, or clerical desks with negligible galactic ripple.',
  },
  2: {
    pct: 10,
    scope: 'Tier 2 · District / Platoon Scope (10% Galactic Impact)',
    desc: 'Junior operative rank. Influence is confined to local spaceport districts and minor garrison precincts.',
  },
  3: {
    pct: 15,
    scope: 'Tier 3 · Planetary Outpost Scope (15% Galactic Impact)',
    desc: 'Commissioned specialist. Unlocks Planetary Charters & Garrison Orders affecting a single world.',
  },
  4: {
    pct: 20,
    scope: 'Tier 4 · Planetary Directorate Scope (20% Galactic Impact)',
    desc: 'Mid-level command. Your decrees shift planetary trade tariffs, local defenses, and municipal stability.',
  },
  5: {
    pct: 25,
    scope: 'Tier 5 · Star System / Battle Group Scope (25% Galactic Impact)',
    desc: 'Senior command rank. Unlocks Sector Mobilization and Planetary Annexation / Liberation campaigns.',
  },
  6: {
    pct: 32,
    scope: 'Tier 6 · Sector Council / Fleet Scope (32% Galactic Impact)',
    desc: 'Regional power broker (Senator, Fleet Commodore, Jedi Master, Kajidic Lord). Unlocks Command Policy Charters & Covert Black-Ops.',
  },
  7: {
    pct: 40,
    scope: 'Tier 7 · Oversector High Command Scope (40% Galactic Impact)',
    desc: 'Galactic High Command. Unlocks Supreme Galactic Decrees, Multi-System Theater Offensives, and Sovereign Mega-Projects.',
  },
  8: {
    pct: 48,
    scope: 'Tier 8 · Grand Theater Directorate (48% Galactic Impact)',
    desc: 'Inner-circle leadership. Unlocks Sovereign Mega-Projects and expands Policy Charter & Subordinate Council capacity.',
  },
  9: {
    pct: 56,
    scope: 'Tier 9 · Supreme High Council / Grand Command (56% Galactic Impact)',
    desc: 'Senior warlord, High Admiral, or Council elder shaping hyperlane alliances and core-world military balance.',
  },
  10: {
    pct: 64,
    scope: 'Tier 10 · Galactic Directorate Apex (64% Galactic Impact)',
    desc: 'Senior Sector Moff, Council Marshal, or Syndicate Baron directing multi-sector treasuries and battlefleets.',
  },
  11: {
    pct: 70,
    scope: 'Tier 11 · High Galactic Sovereign & Armada Command (70% Galactic Impact)',
    desc: 'Chief of State, High General, Fleet Admiral, or High Protector standing on the threshold of Sovereign Throne authority.',
  },
  12: {
    pct: 75,
    scope: 'Tier 12 · Supreme Galactic Head of State & Grand Command (75% Galactic Impact)',
    desc: 'Supreme Chancellor, Head of State, Grand Vizier, Mand’alor, or Grand Master unlocking Timeline Divergence and Echelon V rule.',
  },
  13: {
    pct: 80,
    scope: 'Tier 13 · Mythic Sovereign Conclave & Grand High Command (80% Galactic Impact)',
    desc: 'High Syndic Prime or Sovereign Conclave leader unlocking Multi-System Sector Concords across contested worlds.',
  },
  14: {
    pct: 84,
    scope: 'Tier 14 · Grand Imperial & Ascendancy Armada Sovereign (84% Galactic Impact)',
    desc: 'Grand Admiral or Eternal Alliance Sovereign unlocking 5 Subordinate Council seats and Dynastic Heir Investiture.',
  },
  15: {
    pct: 88,
    scope: 'Tier 15 · Mythic Transcendent Galactic Apex Sovereign (88% Galactic Impact)',
    desc: 'Eternal Emperor or Transcendent Grand Master unlocking Galactic Armada Mobilization and siege-shattering decrees.',
  },
  16: {
    pct: 91,
    scope: 'Tier 16 · Oversector Vassal Suzerain & Hegemon (91% Galactic Impact)',
    desc: 'Echelon VI Galactic Hegemon compelling rival star systems into tributary vassalage with 5 Policy Charter slots.',
  },
  17: {
    pct: 94,
    scope: 'Tier 17 · Orbital Superweapon & Deterrence Architect (94% Galactic Impact)',
    desc: 'Commander of star-system superweapon arrays capable of shattering hostile coalitions and clearing sector blockades.',
  },
  18: {
    pct: 96,
    scope: 'Tier 18 · Dynastic Sovereign-Regent & 5-Slot Cabinet (96% Galactic Impact)',
    desc: 'Echelon VII Founder of binding Dynastic Succession Laws commanding 5 Doctrine Slots, 6 Council seats, and 6 Policy Charters.',
  },
  19: {
    pct: 98,
    scope: 'Tier 19 · Transcendent Force & Galactic Conclave Sovereign (98% Galactic Impact)',
    desc: 'Convener of pan-galactic Force and High-Command conclaves unifying entire quadrants under a single banner.',
  },
  20: {
    pct: 100,
    scope: 'Tier 20 · Eternal Cosmic Sovereign of the Galaxy (100% Galactic Impact)',
    desc: 'Absolute Tier XX pinnacle across all 15 Star Wars eras—100% Galactic Impact, Eternal Galactic Pax, and Tier XII heir investiture.',
  },
};

export function isSupremeJobTitle(job: JobData | undefined): boolean {
  if (!job) return false;
  return job.rankTier >= 12;
}

export function getTierImpactPercentage(rankTier: number, _isTrackApex = false): number {
  const clamped = clamp(rankTier, 0, 20);
  if (clamped >= 20) {
    return 100;
  }
  return TIER_IMPACT_TABLE[clamped]?.pct ?? 0;
}

/**
 * Determines the highest rank tier reachable along a job's promotion graph,
 * and whether the job sits at the Sovereign apex (Tier 12+) of its career ladder.
 */
export function getJobTrackInfo(
  job: JobData | undefined,
  catalog: GameCatalog
): { isTrackApex: boolean; maxTrackTier: number } {
  if (!job) return { isTrackApex: false, maxTrackTier: 1 };
  const branchIds =
    job.promotionPath.branchJobIds && job.promotionPath.branchJobIds.length > 0
      ? job.promotionPath.branchJobIds
      : job.promotion_paths && job.promotion_paths.length > 0
        ? job.promotion_paths
        : job.promotionPath.nextJobId
          ? [job.promotionPath.nextJobId]
          : [];

  const validNext = branchIds
    .map((id) => catalog.jobs.find((j) => j.id === id))
    .filter((j): j is JobData => Boolean(j));

  if (validNext.length === 0) {
    return {
      isTrackApex: job.rankTier >= 12,
      maxTrackTier: job.rankTier,
    };
  }

  let maxTier = job.rankTier;
  const visited = new Set<string>([job.id]);
  const queue = [...validNext];
  while (queue.length > 0 && visited.size < 40) {
    const curr = queue.shift()!;
    if (visited.has(curr.id)) continue;
    visited.add(curr.id);
    if (curr.rankTier > maxTier) maxTier = curr.rankTier;
    const nextIds =
      curr.promotionPath.branchJobIds && curr.promotionPath.branchJobIds.length > 0
        ? curr.promotionPath.branchJobIds
        : curr.promotion_paths && curr.promotion_paths.length > 0
          ? curr.promotion_paths
          : curr.promotionPath.nextJobId
            ? [curr.promotionPath.nextJobId]
            : [];
    for (const nid of nextIds) {
      const nj = catalog.jobs.find((j) => j.id === nid);
      if (nj && !visited.has(nj.id)) queue.push(nj);
    }
  }

  return {
    isTrackApex: job.rankTier >= 12,
    maxTrackTier: maxTier,
  };
}

export function isSupremeJob(job: JobData | undefined, catalog: GameCatalog): boolean {
  if (!job) return false;
  if (job.rankTier >= 12) return true;
  return getJobTrackInfo(job, catalog).isTrackApex;
}

export function classifyCareerAuthorityTrack(job: JobData | undefined): {
  trackCategory: CareerAuthorityTrack;
  trackTitle: string;
} {
  if (!job) {
    return {
      trackCategory: 'corporate_science',
      trackTitle: 'Unassigned Galactic Citizenry',
    };
  }
  const combined = `${job.title} ${job.rankLabel}`.toLowerCase();

  if (
    job.faction === 'hutt_cartel' ||
    job.faction === 'crimson_dawn' ||
    job.faction === 'pyke_syndicate' ||
    job.faction === 'bounty_hunters_guild' ||
    job.faction === 'black_sun' ||
    /\b(smuggler|bounty|syndicate|cartel|fixer|spice|pirate|enforcer|crime|kajidic|daimyo|capo|vigo|underlord)\b/.test(
      combined
    )
  ) {
    return {
      trackCategory: 'underworld',
      trackTitle: 'Grand Syndicate Kajidic & Guild Directorate',
    };
  }

  if (
    job.requirements.force.requiredSensitive ||
    job.faction === 'jedi_order' ||
    /\b(jedi|sith|inquisitor|darth|padawan|kyber|je'daii|force|dark council|grand master|hand)\b/.test(
      combined
    )
  ) {
    return {
      trackCategory: 'force',
      trackTitle: 'High Force Council & Sanctum Conclave',
    };
  }

  if (
    /\b(senate|senator|senatorial|aide|diplomat|diplomatic|attach[eé]|chancellor|moff|governor|minister|ministry|ambassador|representative|magistrate|justice|mayor|vizier|prefect|commissar|councilor|chief of state|head of state|parliament|legislat|legislation|legislative|lobbyist|envoy|delegate|compnor|isb|intelligence|spy|agent|watcher|fulcrum|speaker|chair|treaty)\b/.test(
      combined
    )
  ) {
    return {
      trackCategory: 'political',
      trackTitle: 'Galactic Senate & Executive Chancellery',
    };
  }

  if (
    job.faction === 'mandalorians' ||
    /\b(navy|naval|fleet|starfighter|pilot|admiral|commodore|general|commander|marshal|trooper|corporal|sergeant|lieutenant|captain|major|colonel|brigadier|commando|soldier|ranger|guard|warrior|sniper|scout|specforce|militia|saboteur|vanguard|mand'alor|rally master)\b/.test(
      combined
    )
  ) {
    return {
      trackCategory: 'military',
      trackTitle: 'Supreme High Command & Fleet Admiralty',
    };
  }

  return {
    trackCategory: 'corporate_science',
    trackTitle: 'Galactic Commerce, Science & Foundry Directorate',
  };
}

export function getTierAuthorityProfile(
  state: CharacterState,
  catalog: GameCatalog
): TierAuthorityProfile {
  const job = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  if (!job) {
    return {
      rankTier: 0,
      maxTrackTier: 1,
      isTrackApex: false,
      effectiveAuthorityTier: 0,
      impactPct: 0,
      scopeLabel: TIER_IMPACT_TABLE[0].scope,
      tierDescription: TIER_IMPACT_TABLE[0].desc,
      trackCategory: 'corporate_science',
      trackTitle: 'Unassigned Galactic Citizenry',
    };
  }

  const rawTrack = getJobTrackInfo(job, catalog);
  const supreme = isSupremeJob(job, catalog);
  const isTrackApex = rawTrack.isTrackApex || supreme;
  const maxTrackTier = Math.max(rawTrack.maxTrackTier, job.rankTier);
  const { trackCategory, trackTitle } = classifyCareerAuthorityTrack(job);
  const rankTier = clamp(job.rankTier, 1, 20);
  const effectiveAuthorityTier = rankTier;
  const impactPct = getTierImpactPercentage(rankTier, isTrackApex);
  const entry = TIER_IMPACT_TABLE[clamp(rankTier, 1, 20)] ?? TIER_IMPACT_TABLE[10];

  return {
    rankTier,
    maxTrackTier,
    isTrackApex,
    effectiveAuthorityTier,
    impactPct,
    scopeLabel: isTrackApex
      ? `${entry.scope.split('(')[0].trim()} · Supreme Authority (${impactPct}% Galactic Impact)`
      : entry.scope,
    tierDescription: entry.desc,
    trackCategory,
    trackTitle,
  };
}

const TIER_ROMAN_NUMERALS: Record<number, string> = {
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

const DIRECTIVE_CATEGORY_LABELS: Record<GalacticDirectiveId, string> = {
  field_operation: 'Local Patrol & Duty',
  special_assignment: 'District Taskforce',
  planetary_charter: 'Planetary Governance',
  establish_academy: 'Planetary Institution',
  sector_mobilization: 'Sector Fleet & Policy',
  annex_planet: 'System Annexation',
  black_ops_sabotage: 'Covert Sector Warfare',
  supreme_decree: 'Supreme Galactic Law',
  theater_offensive: 'Multi-System Armada',
  purge_high_command: 'High Command Purge',
  commission_superproject: 'Sovereign Mega-Project',
  preserve_faction_regime: 'Faction Preservation',
  diverge_timeline: 'Sovereign Throne',
};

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
  const isSupreme = rawTier >= 12 || profile.isTrackApex;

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
      `Echelon VII Cosmic Dominion — 5 Doctrine Slots, 6 Subordinate Council seats, 6 Policy Charters, Dynastic Succession Laws, Force Conclaves, and Tier XX Eternal Galactic Pax.`;
  } else if (rawTier >= 16) {
    sovereigntyLevel = 6;
    sovereigntyRoman = 'VI';
    sovereigntyTitle = 'Galactic Hegemon & Suzerain';
    sovereigntySubtitle =
      `Echelon VI Hegemony — 5 Policy Charters, Sector Vassal Subjugation (Tier XVI), and Orbital Superweapon Deterrence (Tier XVII). Advance to Tiers XVIII–XX for Echelon VII.`;
  } else if (isSupreme) {
    sovereigntyLevel = 5;
    sovereigntyRoman = 'V';
    sovereigntyTitle = 'Supreme Galactic Sovereign';
    sovereigntySubtitle =
      `Echelon V Supreme Office — Full core directive access including Timeline Divergence, plus Tier XIII–XV Mythic Sovereign Prerogatives. Advance to Tiers XVI–XX for Echelons VI–VII.`;
  } else if (effTier >= 7) {
    sovereigntyLevel = 4;
    sovereigntyRoman = 'IV';
    sovereigntyTitle = 'Oversector & Galactic High Command';
    sovereigntySubtitle =
      'High Command clearance unlocking Supreme Galactic Decrees, Multi-System Theater Offensives, High Command Purges, and Sovereign Mega-Projects. Promote to Tier XII+ to claim the Emperor / Supreme Sovereign Throne.';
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
    unlocked: rawTier >= 18,
    unlockedBySupremeOverride: false,
    lockReason:
      rawTier >= 18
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
      impactRangeLabel: '5%–10% Impact',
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
      impactRangeLabel: '15%–20% Impact',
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
      impactRangeLabel: '25%–32% Impact · 2 Policies',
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
      title: 'High Command',
      tierRangeLabel: 'Tiers VII–XI',
      impactRangeLabel: '40%–70% Impact · 3 Policies',
      minTier: 7,
      maxTier: 11,
      unlockedActions: [
        DIRECTIVE_CATEGORY_LABELS.supreme_decree,
        DIRECTIVE_CATEGORY_LABELS.theater_offensive,
        DIRECTIVE_CATEGORY_LABELS.purge_high_command,
        DIRECTIVE_CATEGORY_LABELS.commission_superproject,
      ],
    },
    {
      echelon: 5,
      roman: 'V',
      title: 'Supreme Sovereign',
      tierRangeLabel: 'Tiers XII–XV',
      impactRangeLabel: '75%–88% Impact · 4 Doctrines · 4 Policies',
      minTier: 12,
      maxTier: 15,
      unlockedActions: [
        DIRECTIVE_CATEGORY_LABELS.diverge_timeline,
        'Multi-System Concord (Tier XIII)',
        'Dynastic Heir Investiture (Tier XIV)',
        'Galactic Armada Mobilization (Tier XV)',
      ],
    },
    {
      echelon: 6,
      roman: 'VI',
      title: 'Galactic Hegemon',
      tierRangeLabel: 'Tiers XVI–XVII',
      impactRangeLabel: '91%–94% Impact · 5 Policies · Vassals',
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
      impactRangeLabel: '96%–100% Impact · 5 Doctrines · 6 Council · 6 Policies',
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

const PROCEDURAL_JOB_REGISTRY = new Map<string, JobData>();
const PROCEDURAL_EVENT_REGISTRY = new Map<string, EventData>();

function normalizeProceduralAlternateJob(job: JobData): JobData {
  if (job.id.startsWith('alt_cosmic_')) {
    return { ...job, rankTier: Math.max(job.rankTier, 20), salary: Math.max(job.salary, 180000) };
  }
  if (job.id.startsWith('alt_conclave_')) {
    return { ...job, rankTier: Math.max(job.rankTier, 19), salary: Math.max(job.salary, 155000) };
  }
  if (job.id.startsWith('alt_regent_')) {
    return { ...job, rankTier: Math.max(job.rankTier, 18), salary: Math.max(job.salary, 135000) };
  }
  if (job.id.startsWith('alt_warden_')) {
    return { ...job, rankTier: Math.max(job.rankTier, 17), salary: Math.max(job.salary, 118000) };
  }
  if (job.id.startsWith('alt_hegemon_')) {
    return { ...job, rankTier: Math.max(job.rankTier, 16), salary: Math.max(job.salary, 102000) };
  }
  if (job.id.startsWith('alt_sovereign_')) {
    return {
      ...job,
      rankTier: Math.max(job.rankTier, 15),
      rankLabel: job.rankLabel.replace(/^Tier X\b/, 'Tier XV'),
      salary: Math.max(job.salary, 85000),
    };
  }
  if (job.id.startsWith('alt_warmaster_')) {
    return {
      ...job,
      rankTier: Math.max(job.rankTier, 14),
      rankLabel: job.rankLabel.replace(/^Tier IX\b/, 'Tier XIV'),
      salary: Math.max(job.salary, 64000),
    };
  }
  if (job.id.startsWith('alt_archon_')) {
    return {
      ...job,
      rankTier: Math.max(job.rankTier, 13),
      rankLabel: job.rankLabel.replace(/^Tier VIII\b/, 'Tier XIII'),
      salary: Math.max(job.salary, 50000),
    };
  }
  return job;
}

export function registerProceduralJobsAndEvents(
  jobs: JobData[] = [],
  events: EventData[] = []
): void {
  for (const rawJob of jobs) {
    const j = normalizeProceduralAlternateJob(rawJob);
    PROCEDURAL_JOB_REGISTRY.set(j.id, j);
  }
  for (const e of events) {
    PROCEDURAL_EVENT_REGISTRY.set(e.id, e);
  }
}

export function registerProceduralStateContent(state: CharacterState | null | undefined): void {
  if (state?.pendingProceduralEvent) {
    PROCEDURAL_EVENT_REGISTRY.set(state.pendingProceduralEvent.id, state.pendingProceduralEvent);
  }
  if (!state?.galacticState?.activeAlternateEra) return;
  const alt = state.galacticState.activeAlternateEra;
  registerProceduralJobsAndEvents(alt.proceduralJobs, alt.proceduralEvents);
}

export function getRegisteredProceduralJob(jobId: string | null | undefined): JobData | undefined {
  if (!jobId) return undefined;
  return PROCEDURAL_JOB_REGISTRY.get(jobId);
}

export function getRegisteredProceduralEvent(
  eventId: string | null | undefined
): EventData | undefined {
  if (!eventId) return undefined;
  return PROCEDURAL_EVENT_REGISTRY.get(eventId);
}

export function getRegisteredProceduralJobsForEra(
  eraId: string,
  factionId?: string
): JobData[] {
  const results: JobData[] = [];
  for (const job of PROCEDURAL_JOB_REGISTRY.values()) {
    if (job.era.includes(eraId) && (!factionId || job.faction === factionId)) {
      results.push(job);
    }
  }
  return results;
}

export function findJobInStateOrCatalog(
  state: CharacterState | null | undefined,
  catalog: GameCatalog,
  jobId: string | null | undefined
): JobData | undefined {
  if (!jobId) return undefined;
  const fromCatalog = catalog.jobs.find((j) => j.id === jobId);
  if (fromCatalog) return fromCatalog;
  const procJobs = state?.galacticState?.activeAlternateEra?.proceduralJobs ?? [];
  const foundInState = procJobs.find((j) => j.id === jobId);
  if (foundInState) {
    const normalized = normalizeProceduralAlternateJob(foundInState);
    PROCEDURAL_JOB_REGISTRY.set(normalized.id, normalized);
    return normalized;
  }
  return PROCEDURAL_JOB_REGISTRY.get(jobId);
}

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

export function createInitialGalacticTimelineState(
  eraId: string,
  catalog: GameCatalog
): GalacticTimelineState {
  const era = catalog.eras.find((e) => e.id === eraId) ?? catalog.eras[0];
  const activeFactions = era?.activeFactions ?? [];
  const factionPowerBalance: Record<string, number> = {};

  for (const fid of activeFactions) {
    let planetCount = 0;
    for (const p of catalog.planets) {
      if (p.controlling_faction_by_era[eraId] === fid) {
        planetCount += 1;
      }
    }
    factionPowerBalance[fid] = clamp(32 + planetCount * 8, 20, 82);
  }

  return {
    timelineMode: 'canonical',
    divergenceCount: 0,
    galacticStability: 70,
    activeAlternateEra: null,
    planetControlOverrides: {},
    factionPowerBalance,
    activeGalacticDecrees: [],
    proceduralLoreLog: [],
  };
}

export function ensureGalacticTimelineState(
  state: CharacterState,
  catalog: GameCatalog
): GalacticTimelineState {
  if (state.galacticState) {
    return state.galacticState;
  }
  return createInitialGalacticTimelineState(state.eraId, catalog);
}

/**
 * Returns the controlling faction ID of a planet, respecting high-tier player annexations
 * and alternate timeline overrides before falling back to canonical era ownership.
 */
export function getEffectivePlanetController(
  state: CharacterState,
  planetId: string,
  catalog: GameCatalog
): string {
  const override = state.galacticState?.planetControlOverrides?.[planetId];
  if (override) return override;
  const planet = catalog.planets.find((p) => p.id === planetId);
  if (!planet) return state.factionId;
  return (
    planet.controlling_faction_by_era[state.eraId] ??
    state.galacticState?.activeAlternateEra?.rulingFactionId ??
    'independent_civilian'
  );
}

/**
 * Returns the effective EraData for UI display and simulation, overlaying any active
 * Procedurally Generated Alternate Era when the player has diverged from predetermined eras.
 */
export function getEffectiveEraData(
  state: CharacterState,
  catalog: GameCatalog
): EraData | undefined {
  const baseEra = catalog.eras.find((e) => e.id === state.eraId) ?? catalog.eras[0];
  if (!baseEra) return undefined;
  const alt = state.galacticState?.activeAlternateEra;
  if (!alt || state.galacticState?.timelineMode !== 'divergent') {
    return baseEra;
  }
  return {
    ...baseEra,
    name: alt.name,
    shortName: alt.shortName,
    summary: alt.summary,
    endYear: Math.max(baseEra.endYear + 120, state.currentYear + 80),
    nextEraId: null, // Predetermined canon era transitions are suspended in divergent timelines
    costOfLivingBase: Math.max(
      200,
      Math.round(baseEra.costOfLivingBase * alt.livingCostModifier)
    ),
    galacticMilestones: [
      ...alt.proceduralMilestones,
      ...baseEra.galacticMilestones,
    ],
  };
}

interface TrackDirectiveTemplate {
  fieldTitle: string;
  fieldSub: string;
  fieldLore: string;
  specialTitle: string;
  specialSub: string;
  specialLore: string;
  planetTitle: string;
  planetSub: string;
  planetLore: string;
  academyTitle: string;
  academySub: string;
  academyLore: string;
  sectorTitle: string;
  sectorSub: string;
  sectorLore: string;
  annexTitle: string;
  annexSub: string;
  annexLore: string;
  sabotageTitle: string;
  sabotageSub: string;
  sabotageLore: string;
  decreeTitle: string;
  decreeSub: string;
  decreeLore: string;
  theaterTitle: string;
  theaterSub: string;
  theaterLore: string;
  purgeTitle: string;
  purgeSub: string;
  purgeLore: string;
  superprojectTitle: string;
  superprojectSub: string;
  superprojectLore: string;
  superprojectItemName: string;
  divergeTitle: string;
  divergeSub: string;
  divergeLore: string;
  primaryStat: 'intellect' | 'combat' | 'charisma' | 'forceLevel';
}

const TRACK_DIRECTIVE_TEMPLATES: Record<CareerAuthorityTrack, TrackDirectiveTemplate> = {
  political: {
    fieldTitle: 'Sub-Sector Constituent Dispatch',
    fieldSub: 'Draft routine committee briefs and local precinct petitions (Minimal Galactic Impact).',
    fieldLore: 'Canon/Legends: Coruscant Municipal & Sub-Sector Parliamentary Protocol',
    specialTitle: 'Dispatch Diplomatic Envoy & Backchannel Caucus',
    specialSub: 'Broker off-record committee accords to build Promotion Merit and regional goodwill.',
    specialLore: 'Canon/Legends: Chandrilan & Alderaanian Diplomatic Corps Protocol',
    planetTitle: 'Enact Planetary Trade & Tariff Charter',
    planetSub: 'Levy customs duties and fund orbital starport expansion on your current world.',
    planetLore: 'Canon/Legends: Galactic Senate Commerce & Free Trade Zone Acts',
    academyTitle: 'Charter Planetary Institute of Statecraft & Law',
    academySub: 'Endow a sovereign diplomatic academy granting permanent annual stipend & Charisma/Intellect growth.',
    academyLore: 'Legends: University of Coruscant & Judicial Academy Endowment',
    sectorTitle: 'Issue Sector Defense & Taxation Mandate',
    sectorSub: 'Mobilize sector judiciary task forces and realign regional senate delegations.',
    sectorLore: 'Legends: Sector Governance & Judicial Department Mobilization Edict',
    annexTitle: 'Diplomatic Plebiscite & System Annexation',
    annexSub: 'Flip planetary sovereignty to your faction via emergency senate charter and garrison backing.',
    annexLore: 'Canon/Legends: Ruusan Reformation Sector Realignment Clauses',
    sabotageTitle: 'Orchestrate Rival Coalition Whistleblower Scandal',
    sabotageSub: 'Leak classified financial ledgers to cripple rival faction hegemony and seize illicit campaign funds.',
    sabotageLore: 'Canon/Legends: Senate Bureau of Intelligence & Bothan Spynet Dossier Drop',
    decreeTitle: 'Proclaim Supreme Chancellery Galactic Decree',
    decreeSub: 'Enact galaxy-wide constitutional law reshaping faction hegemony, salaries, and military authority.',
    decreeLore: 'Canon/Legends: Reflex Amendment & Supreme Executive Emergency Powers',
    theaterTitle: 'Grand Coalition Hyperlane Accord',
    theaterSub: 'Bring up to 3 contested star systems along the Hydian Way & Perlemian Route under your banner.',
    theaterLore: 'Legends: Corellian Treaty & Perlemian Trade Route Concordat',
    purgeTitle: 'Convene Grand Tribunal & Cabinet Purge',
    purgeSub: 'Expel corrupt oligarchs, erase political scandal risk, and consolidate supreme chamber loyalty.',
    purgeLore: 'Canon/Legends: Senate Bureau of Intelligence Anti-Corruption Purge',
    superprojectTitle: 'Commission Sovereign Mega-Project: Starlight & Core Citadel',
    superprojectSub: 'Construct a galaxy-spanning orbital relay and senate bastion yielding massive hegemony and +12,000 cr/yr tribute.',
    superprojectLore: 'Canon/Legends: Starlight Beacon, 500 Republica & Centerpoint Station Engineering',
    superprojectItemName: 'Sovereign Charter of the Grand Galactic Relay Citadel',
    divergeTitle: 'Rewrite Galactic Constitution — Forge Alternate Era',
    divergeSub: 'Break from predetermined history and inaugurate a new Canon/Legends galactic order under your rule.',
    divergeLore: 'Canon/Legends Divergence: Ruusan Restoration / Galactic Federation Triumvirate',
    primaryStat: 'charisma',
  },
  military: {
    fieldTitle: 'Squad Perimeter Patrol & Recon',
    fieldSub: 'Lead a local garrison patrol sweep; sharpens combat readiness with minimal galactic ripple.',
    fieldLore: 'Canon/Legends: Standard Infantry & Starfighter Flight Manual',
    specialTitle: 'Lead Joint Taskforce Reconnaissance Strike',
    specialSub: 'Execute a high-value tactical raid to earn Promotion Merit and field commendations.',
    specialLore: 'Canon/Legends: Republic Commando & SpecForce Pathfinder Doctrine',
    planetTitle: 'Fortify Planetary Shield & Orbital Garrison',
    planetSub: 'Deploy orbital defense platforms and heavy walker battalions across the current world.',
    planetLore: 'Canon/Legends: Kuat Drive Yards Planetary Defense Grid Doctrine',
    academyTitle: 'Establish Planetary War College & Fleet Proving Ground',
    academySub: 'Found an officer academy granting permanent annual war-chest stipend and Combat/Intellect bonuses.',
    academyLore: 'Canon/Legends: Anaxes War College, Carida & Prefsbelt IV Fleet Academies',
    sectorTitle: 'Mobilize Sector Armada & Hyperlane Blockade',
    sectorSub: 'Lock down regional hyperspace beacons and interdict rival supply convoys.',
    sectorLore: 'Legends: Anaxes War College Sector Battle Group Doctrine',
    annexTitle: 'Spearhead Planetary Invasion & Liberation',
    annexSub: 'Launch a combined-arms orbital drop to seize control of a contested planet for your faction.',
    annexLore: 'Canon/Legends: Outer Rim Sieges & Orbital Drop Shock Doctrine',
    sabotageTitle: 'Authorize Deep-Core Shipyard Sabotage & SpecOps Raid',
    sabotageSub: 'Strike rival drydocks and command relays, slashing rival faction power by -15% and seizing war materiel.',
    sabotageLore: 'Canon/Legends: Operation Strike Fear & Katana Fleet Boarding Actions',
    decreeTitle: 'Enact Supreme High Command War Doctrine',
    decreeSub: 'Implement a galaxy-wide fleet & army reorganization under your supreme generalship.',
    decreeLore: 'Canon/Legends: Grand Admiral Thrawn & Tarkin Strategic Armada Directives',
    theaterTitle: 'Launch Grand Theater Hyperlane Offensive',
    theaterSub: 'Blitz up to 3 rival-held star systems in a coordinated dreadnought and ground campaign.',
    theaterLore: 'Legends: Operation Domino, Ciutric Offensive & Hydian Way Blitz',
    purgeTitle: 'Court-Martial Incompetent Brass & Reorganize Staff',
    purgeSub: 'Replace political appointees with battle-tested veterans, clearing heat and boosting command morale.',
    purgeLore: 'Canon/Legends: Anaxes High Command Staff Overhaul',
    superprojectTitle: 'Commission Sovereign Super-Dreadnought & Orbital Shipyard',
    superprojectSub: 'Construct an Executor/Eclipse-class flagship and automated fleet foundry (+22% Hegemony, +14,000 cr/yr).',
    superprojectLore: 'Canon/Legends: Executor Super Star Destroyer, Viscount Star Defender & Bilbringi Yards',
    superprojectItemName: 'Supreme Flagship Bridge Key of the Sovereign Dreadnought Armada',
    divergeTitle: 'Seize Galactic Destiny — Forge Alternate Military Era',
    divergeSub: 'Defy predetermined history via supreme military intervention and establish a new galactic regime.',
    divergeLore: 'Canon/Legends Divergence: Thrawn Ascendancy / Neo-Crusader Imperium / Sovereign Vanguard',
    primaryStat: 'combat',
  },
  force: {
    fieldTitle: 'Sanctum Meditation & Local Watch',
    fieldSub: 'Assist local seekers and calm minor disturbances in the Force (Minimal Galactic Impact).',
    fieldLore: 'Canon/Legends: Path of the Initiate & Tythonian Meditation',
    specialTitle: 'Undertake Vergence Seeker & Holocron Recovery Mission',
    specialSub: 'Retrieve ancient kyber relics from frontier ruins to earn Council Promotion Merit.',
    specialLore: 'Canon/Legends: Jedi Seeker & Sith Arcane Inquisitorius Expeditions',
    planetTitle: 'Consecrate Planetary Force Enclave & Praxeum',
    planetSub: 'Establish a training sanctum and kyber resonance ward on the current planet.',
    planetLore: 'Legends: Ossus, Dantooine & Dromund Kaas Enclave Charters',
    academyTitle: 'Found Great Force Praxeum & Holocron Vault',
    academySub: 'Build an enduring planetary temple granting permanent annual tribute and Force/Intellect mastery.',
    academyLore: 'Legends: Luke Skywalker’s Yavin 4 Praxeum, Tython Temple & Korriban Academy',
    sectorTitle: 'Dispatch Sector Watchmen & Holocron Crusade',
    sectorSub: 'Project Force authority across an entire sector to counter rival adepts and corruption.',
    sectorLore: 'Legends: Jedi Watchman System & Sith Sector Overseer Mandate',
    annexTitle: 'Claim Planetary Force Nexus & Flip Allegiance',
    annexSub: 'Channel the planet’s Force vergence to realign its ruling council with your Order.',
    annexLore: 'Canon/Legends: Vergence Consecration of Ilum, Korriban, Tython & Lothal',
    sabotageTitle: 'Shatter Rival Order Sanctum & Sever Battle Meditation',
    sabotageSub: 'Project a psychic shockwave into rival strongholds, crippling enemy faction power by -15%.',
    sabotageLore: 'Legends: Wall of Light & Sith Sorcery Mind-Siege of Ossus/Dromund Kaas',
    decreeTitle: 'Proclaim Grand Conclave Edict of the Force',
    decreeSub: 'Bind the galaxy’s Force traditions under a supreme doctrinal edict from the High Council.',
    decreeLore: 'Canon/Legends: Conclave of Katarr, Ruusan Concordat & Citadel of Dromund Kaas',
    theaterTitle: 'Ignite Great Galactic Crusade / Illumination Wave',
    theaterSub: 'Sweep up to 3 contested star systems into your Order’s sphere through battle meditation.',
    theaterLore: 'Legends: Bastila Shan & Nomi Sunrider Battle Meditation Campaigns',
    purgeTitle: 'Purify the High Council & Expel Heretics',
    purgeSub: 'Root out schismatics and shadow infiltrators, restoring absolute doctrinal unity.',
    purgeLore: 'Canon/Legends: First Schism, Covenant Audit & Dark Council Kaggath',
    superprojectTitle: 'Awaken Ancient Force Super-Nexus: Star Forge / Kyber Spire',
    superprojectSub: 'Harness a pre-Republic Rakatan/Celestial vergence engine (+22% Hegemony, +13,500 cr/yr tribute).',
    superprojectLore: 'Legends/Canon: Rakatan Star Forge of Lehon, Valley of the Jedi & Mortis Monolith',
    superprojectItemName: 'Celestial Holocron Crown of the Grand Force Vergence',
    divergeTitle: 'Reshape the Living Force — Forge Alternate Era',
    divergeSub: 'Shatter predetermined destiny at the galaxy’s nexus and birth an alternate Force-ruled timeline.',
    divergeLore: 'Canon/Legends Divergence: World Between Worlds / Je’daii Balance / Reborn Sith Imperium',
    primaryStat: 'forceLevel',
  },
  underworld: {
    fieldTitle: 'Street Corner Shakedown & Courier Drop',
    fieldSub: 'Run local protection rackets and dockside dead-drops (Minimal Galactic Impact).',
    fieldLore: 'Canon/Legends: Nar Shaddaa Promenade Street Code',
    specialTitle: 'Execute High-Stakes Smuggling Run & Syndicate Fix',
    specialSub: 'Move contraband past customs blockades to earn Kajidic Promotion Merit and credits.',
    specialLore: 'Canon/Legends: Kessel Run & Ord Mantell Bounty Contract Protocol',
    planetTitle: 'Establish Planetary Shadowport & Spice Monopoly',
    planetSub: 'Buy off planetary customs officials and corner the local black-market hyperlane.',
    planetLore: 'Legends: Booster Terrik’s Errant Venture & Smugglers’ Alliance',
    academyTitle: 'Open Orbital Casino-Fortress & Guild Training Ring',
    academySub: 'Establish a permanent syndicate shadowport generating annual skim tribute and combat/charisma edge.',
    academyLore: 'Canon/Legends: Canto Bight High-Table, Point Nadir & The Wheel',
    sectorTitle: 'Enforce Sector Syndicate Tariff & Bounty Lockdown',
    sectorSub: 'Levy protection tributes on every merchant convoy transiting the sector.',
    sectorLore: 'Canon/Legends: Hutt Kajidic & Black Sun Vigo Sector Partition',
    annexTitle: 'Hostile Syndicate Takeover of Planetary Government',
    annexSub: 'Install puppet magistrates and cartel enforcers to flip the planet to your syndicate.',
    annexLore: 'Canon/Legends: Shadow Collective Takeover of Mandalore & Tatooine',
    sabotageTitle: 'Raid Rival Treasury Vaults & Hijack Spice Convoys',
    sabotageSub: 'Plunder rival faction reserves, slashing enemy hegemony by -15% and seizing massive booty.',
    sabotageLore: 'Legends: Tyber Zann’s Eclipse Vault Heist & Black Sun Slicing Blitz',
    decreeTitle: 'Convene Grand Kajidic & Crimson Syndicate Pact',
    decreeSub: 'Unite the galaxy’s underworld cartels under your supreme criminal sovereignty.',
    decreeLore: 'Canon/Legends: Treaty of Vontor, Crimson Dawn Auction & Tyber Zann Consortium',
    theaterTitle: 'Kessel-to-Corellia Smuggling Corridor Blitz',
    theaterSub: 'Seize underworld and political control of up to 3 lucrative star systems along the Spice Triangle.',
    theaterLore: 'Legends: The Triellus Trade Route & Kessel Run Cartel Hegemony',
    purgeTitle: 'Eliminate Rival Vigos & Scrub Galactic Warrants',
    purgeSub: 'Purge turncoats, wipe sector bounty registries, and reset Galactic Heat & Scandal Risk.',
    purgeLore: 'Legends: Prince Xizor & Maul’s Shadow Collective Purge',
    superprojectTitle: 'Commission Sovereign Shadow-Dreadnought & Nar Shaddaa Citadel',
    superprojectSub: 'Acquire a capital-grade syndicate flagship and orbital pleasure-station (+22% Hegemony, +15,000 cr/yr).',
    superprojectLore: 'Legends: Prince Xizor’s Skyhook, Errant Venture & Zann’s Merciless Dreadnought',
    superprojectItemName: 'Sovereign Kajidic Signet of the Nar Shaddaa Orbital Skyhook',
    divergeTitle: 'Crown the Underworld Corporatocracy — Forge Alternate Era',
    divergeSub: 'Buy out galactic war debts and overthrow Core governments to inaugurate a Syndicate Era.',
    divergeLore: 'Canon/Legends Divergence: Nar Shaddaa Shadow Hegemony / Hutt-Crimson Imperium',
    primaryStat: 'charisma',
  },
  corporate_science: {
    fieldTitle: 'Local Workshop Calibration & Ledger Audit',
    fieldSub: 'Complete standard technical shifts and local guild contracts (Minimal Galactic Impact).',
    fieldLore: 'Canon/Legends: Corellian Engineering Guild Apprentice Standards',
    specialTitle: 'Lead Prototype Hyperdrive Trial & Patent Audit',
    specialSub: 'Deliver breakthrough telemetry for the directorate to earn fast-track Promotion Merit.',
    specialLore: 'Canon/Legends: San Tekka & Sienar Fleet Systems R&D Division',
    planetTitle: 'Charter Planetary Foundry & Bacta Research Hub',
    planetSub: 'Expand orbital drydocks and kolto/bacta refineries on your current world.',
    planetLore: 'Canon/Legends: Kuat Drive Yards, Czerka Corp & Thyferra Zaltin Cartel',
    academyTitle: 'Endow Planetary Technocratic Polytechnic & Shipyard Guild',
    academySub: 'Build an advanced research complex paying permanent annual patent royalties and Intellect growth.',
    academyLore: 'Legends: Lorrdian Polytechnic, Fondor Guild & Verpine Roche Hive Foundries',
    sectorTitle: 'Automate Sector Hyperlane Logistics & Patents',
    sectorSub: 'Deploy droid foundries and hyperspace relay arrays across the sector.',
    sectorLore: 'Canon/Legends: San Tekka Hyperspace Prospecting & Techno Union Charter',
    annexTitle: 'Corporate Buyout of Planetary Administration',
    annexSub: 'Acquire the planet’s sovereign debt and place its starports under your faction’s charter.',
    annexLore: 'Legends: Corporate Sector Authority (CSA) & InterGalactic Banking Clan Foreclosure',
    sabotageTitle: 'Execute Hostile Market Cornering & Cyber-Slicing Blackout',
    sabotageSub: 'Freeze rival faction banking reserves and sabotage supply chains (-15% Rival Hegemony).',
    sabotageLore: 'Legends: Muunilinst InterGalactic Banking Clan Sovereign Foreclosure',
    decreeTitle: 'Enact Galactic Technocratic & Commerce Concordat',
    decreeSub: 'Standardize hyperdrive beacons, banking reserves, and shipyard quotas across the galaxy.',
    decreeLore: 'Canon/Legends: Amaxine Station Relay Grid & Corellian Engineering Monopoly',
    theaterTitle: 'Acquire Multi-System Shipyard & Mining Belt',
    theaterSub: 'Bring up to 3 industrial star systems under your faction’s economic and political banner.',
    theaterLore: 'Legends: Fondor, Kuat & Mon Cala Industrial Triumvirate',
    purgeTitle: 'Restructure Board Directorate & Clear Audits',
    purgeSub: 'Dismiss corrupt auditors, scrub regulatory heat, and surge market dividends.',
    purgeLore: 'Legends: Muunilinst Banking Clan Sovereign Audit',
    superprojectTitle: 'Commission Automated Star-Foundry & Deep-Core Dyson Array',
    superprojectSub: 'Construct an orbital ring-shipyard and quantum banking vault (+22% Hegemony, +15,000 cr/yr).',
    superprojectLore: 'Canon/Legends: Kuat Orbital Ring, Centerpoint Station & Star Forge Automation',
    superprojectItemName: 'Grand Directorate Master Key of the Orbital Ring Foundry',
    divergeTitle: 'Inaugurate the Technocratic Golden Age — Forge Alternate Era',
    divergeSub: 'Supersede warring empires with a galaxy-spanning Corporate & Scientific Commonwealth.',
    divergeLore: 'Canon/Legends Divergence: StarForge Industrial Renaissance / Corporate Commonwealth',
    primaryStat: 'intellect',
  },
};

function selectTargetPlanetForAnnexation(
  state: CharacterState,
  catalog: GameCatalog,
  preferredPlanetId?: string
): { planetId: string; planetName: string } {
  if (preferredPlanetId) {
    const chosen = catalog.planets.find((p) => p.id === preferredPlanetId);
    if (chosen) {
      return { planetId: chosen.id, planetName: chosen.name };
    }
  }
  const currentPlanet =
    catalog.planets.find((p) => p.id === state.currentPlanetId) ?? catalog.planets[0];
  if (
    currentPlanet &&
    getEffectivePlanetController(state, currentPlanet.id, catalog) !== state.factionId
  ) {
    return { planetId: currentPlanet.id, planetName: currentPlanet.name };
  }
  const rivalPlanet = catalog.planets.find(
    (p) => getEffectivePlanetController(state, p.id, catalog) !== state.factionId
  );
  if (rivalPlanet) {
    return { planetId: rivalPlanet.id, planetName: rivalPlanet.name };
  }
  return {
    planetId: currentPlanet?.id ?? 'coruscant',
    planetName: currentPlanet?.name ?? 'Coruscant',
  };
}

/**
 * Returns 4-6 selectable era- and faction-tailored Supreme Decree Doctrines
 * with strict eligibility gates, asymmetric trade-offs, and ratification odds.
 */
export function getAvailableDecreeDoctrines(
  state: CharacterState,
  catalog: GameCatalog
): DecreeDoctrineOption[] {
  const job = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  const baseSal = job?.salary ?? 12000;
  const profile = getTierAuthorityProfile(state, catalog);
  const gState = ensureGalacticTimelineState(state, catalog);
  return buildAvailableDecreeDoctrines(
    state,
    catalog,
    gState,
    profile.effectiveAuthorityTier,
    baseSal
  );
}

/**
 * Computes the player's Sovereign Doctrine Cabinet summary:
 * active doctrine slots vs. cap, institutional charters, cooldown, Regime Scrutiny,
 * synergies/frictions, and signed annual fiscal & political impacts.
 */
export function getDoctrineCabinetSummary(
  state: CharacterState,
  catalog: GameCatalog
): DoctrineCabinetSummary {
  const profile = getTierAuthorityProfile(state, catalog);
  const gState = ensureGalacticTimelineState(state, catalog);
  return buildDoctrineCabinetSummary(state, gState, profile.effectiveAuthorityTier);
}

/**
 * Voluntarily repeals an active Doctrine from the Sovereign Cabinet, freeing its slot
 * at the cost of Repeal Shock (-5 Stability, -5 Standing, -6 Morale) and a 2-year Constitutional Cooldown.
 */
export function repealGalacticDecree(
  state: CharacterState,
  decreeId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Deceased characters cannot repeal decrees.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Cannot convene the Doctrine Cabinet while incarcerated.' };
  }
  if (state.pendingTransitionId || state.pendingEventId || state.pendingCareerMilestoneId) {
    return { state, success: false, message: 'Resolve the active galactic event first.' };
  }
  if (state.actionsRemaining <= 0) {
    return { state, success: false, message: 'No annual actions remaining this cycle.' };
  }

  const gState = ensureGalacticTimelineState(state, catalog);
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const facShort = currentFaction?.shortName ?? state.factionId;
  const repealRes = applyRepealShockAndCooldown(state, gState, decreeId, facShort);
  if (!repealRes) {
    return {
      state,
      success: false,
      message: 'Only active Sovereign Doctrines can be repealed from Cabinet slots.',
    };
  }

  return {
    success: true,
    message: `Repealed "${repealRes.removed.title}". Slot freed (-5 Stability, -5 Standing, 2-yr cooldown).`,
    state: {
      ...state,
      factionRep: repealRes.nextRep,
      actionsRemaining: state.actionsRemaining - 1,
      stats: {
        ...state.stats,
        morale: repealRes.nextMorale,
      },
      galacticState: {
        ...gState,
        galacticStability: repealRes.nextStability,
        activeGalacticDecrees: repealRes.nextDecrees,
        decreeCooldownUntilYear: repealRes.cooldownUntilYear,
      },
      chronicle: [repealRes.logEntry, ...state.chronicle].slice(0, 120),
    },
  };
}

/**
 * Returns 4 selectable Canon & Legends Alternate Timeline Divergence Scenarios so players at Tier 7+
 * can actively choose WHAT kind of alternate galactic history to forge when breaking predetermined eras.
 */
export function getAvailableDivergenceScenarios(
  state: CharacterState,
  catalog: GameCatalog
): ProceduralDivergenceScenario[] {
  const profile = getTierAuthorityProfile(state, catalog);
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const facShort = currentFaction?.shortName ?? state.factionId;

  // Curated matches for this faction/era plus universal Canon/Legends archetypes
  const matchedCurated = CANON_LEGENDS_DIVERGENCE_MATRICES.filter(
    (m) => m.factions.includes(state.factionId) || m.eraIds.includes(state.eraId)
  );

  const scenarios: ProceduralDivergenceScenario[] = [];
  for (const m of matchedCurated.slice(0, 3)) {
    scenarios.push({
      id: m.id,
      name: m.name,
      shortName: m.shortName,
      loreTradition: m.loreTradition,
      crisisVector: m.crisisVector,
      summary: m.summaryTemplate
        .replace('{name}', state.name)
        .replace('{title}', findJobInStateOrCatalog(state, catalog, state.currentJobId)?.title ?? 'Supreme Leader'),
      salaryMultiplier: m.salaryMultiplier,
      livingCostModifier: m.livingCostModifier,
      wartimeIntensity: m.wartimeIntensity,
      hegemonyBonus: 26,
    });
  }

  // Always offer bespoke procedural archetypes so the player has at least 4 distinct strategic futures
  const proceduralBlueprints: ProceduralDivergenceScenario[] = [
    {
      id: `proc_scen_golden_${state.factionId}`,
      name: `The Illuminated ${facShort} Golden Concordat`,
      shortName: `${facShort} Concordat`,
      loreTradition: `Canon & Legends Synthesis — Ruusan-Bastion Constitutional Golden Age (${profile.trackTitle})`,
      crisisVector: 'Grysk & Yuuzhan Vong Extragalactic Scout Vanguard',
      summary: `Under ${state.name}'s supreme charter, ${facShort} unites Core and Rim systems into a prosperous constitutional concordat, lowering living costs while fortifying the outer hyperlanes.`,
      salaryMultiplier: 1.42,
      livingCostModifier: 0.88,
      wartimeIntensity: 'peacetime_golden_age',
      hegemonyBonus: 25,
    },
    {
      id: `proc_scen_imperium_${state.factionId}`,
      name: `The Sovereign ${facShort} Strategic Imperium`,
      shortName: `${facShort} Imperium`,
      loreTradition: 'Canon & Legends Synthesis — Thrawn-Mandalorian Martial Armada Hegemony',
      crisisVector: 'Rakatan Star Forge & Deep Core Dreadnought Coalition',
      summary: `${state.name} reorganizes the galaxy into a fortified martial imperium led by ${facShort} dreadnought battle groups, crushing rival warlords and maximizing command salaries.`,
      salaryMultiplier: 1.52,
      livingCostModifier: 0.96,
      wartimeIntensity: 'total_galactic_war',
      hegemonyBonus: 30,
    },
    {
      id: `proc_scen_techno_${state.factionId}`,
      name: `The ${facShort} StarForge & Hyperlane Commonwealth`,
      shortName: `${facShort} Commonwealth`,
      loreTradition: 'Canon & Legends Synthesis — Corellian-Kuat-Muunilinst Technocratic Directorate',
      crisisVector: 'Centerpoint Station Singularity & Droid Gotra Uprising',
      summary: `${state.name} harnesses ancient hypergates and automated orbital ring-foundries to inaugurate a wealthy technocratic commonwealth across a thousand worlds.`,
      salaryMultiplier: 1.55,
      livingCostModifier: 0.92,
      wartimeIntensity: 'cold_war_standoff',
      hegemonyBonus: 28,
    },
  ];

  for (const pb of proceduralBlueprints) {
    if (scenarios.length >= 6) break;
    if (!scenarios.some((s) => s.id === pb.id)) {
      scenarios.push(pb);
    }
  }

  return scenarios;
}

/**
 * Generates the 12 tier-scaled Galactic Command & Sovereignty Directives for the character's
 * current role, demonstrating clearly how lower tiers have tiny local impact while higher tiers
 * unlock planetary academies, covert sabotage, planetary annexation, supreme decrees,
 * multi-system theater offensives, sovereign superprojects, and timeline divergence.
 */
export function getGalacticDirectivesForCharacter(
  state: CharacterState,
  catalog: GameCatalog
): GalacticDirectiveOption[] {
  const profile = getTierAuthorityProfile(state, catalog);
  const tpl = TRACK_DIRECTIVE_TEMPLATES[profile.trackCategory];
  const job = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const facShort = currentFaction?.shortName ?? state.factionId;
  const salaryBase = job?.salary ?? 1500;
  const effTier = profile.effectiveAuthorityTier;
  const rawTier = profile.rankTier;
  const targetPlanet = selectTargetPlanetForAnnexation(state, catalog);
  const isPreservedPendingThrone = Boolean(
    state.galacticState?.timelineMode === 'divergent' &&
    state.galacticState?.activeAlternateEra &&
    state.galacticState.activeAlternateEra.sovereignClaimed === false
  );
  const isActiveSovereign = Boolean(
    state.galacticState?.timelineMode === 'divergent' &&
    state.galacticState?.activeAlternateEra &&
    !isPreservedPendingThrone
  );

  const statVal =
    tpl.primaryStat === 'forceLevel'
      ? state.forceLevel
      : state.stats[tpl.primaryStat] ?? 50;
  const facRep = state.factionRep[state.factionId] ?? 0;

  const computeOdds = (minTierReq: number, baseDifficulty: number): number => {
    const tierAdvantage = (effTier - minTierReq) * 7;
    const statAdvantage = Math.round((statVal - baseDifficulty) * 0.65);
    const repAdvantage = Math.round(Math.max(-20, facRep) * 0.2);
    return clamp(48 + tierAdvantage + statAdvantage + repAdvantage, 15, 96);
  };

  // Scale factionPowerShift across the full 20-tier Galactic Impact Curve (5%–100%)
  const fieldShift = rawTier <= 2 ? 1 : rawTier >= 12 ? 3 : 2;
  const specialShift = rawTier <= 2 ? 2 : rawTier >= 12 ? 4 : 3;
  const planetShift = clamp(Math.round(3 + profile.impactPct / 15), 3, 9);
  const academyShift = clamp(Math.round(4 + profile.impactPct / 16), 4, 10);
  const sectorShift = clamp(Math.round(5 + profile.impactPct / 12), 5, 13);
  const annexShift = clamp(Math.round(6 + profile.impactPct / 10), 7, 16);
  const sabotageShift = clamp(Math.round(7 + profile.impactPct / 9), 9, 18);
  const decreeShift = clamp(Math.round(10 + profile.impactPct / 8), 12, 22);
  const theaterShift = clamp(Math.round(13 + profile.impactPct / 7.5), 15, 26);
  const superShift = clamp(Math.round(15 + profile.impactPct / 7), 17, 29);
  const divergeShift = clamp(Math.round(18 + profile.impactPct / 7), 21, 32);

  return [
    {
      id: 'field_operation',
      title: tpl.fieldTitle,
      subtitle: tpl.fieldSub,
      loreReference: tpl.fieldLore,
      minTier: 1,
      unlocked: rawTier >= 1,
      lockReason: rawTier >= 1 ? null : 'Requires an active career posting (Tier 1+)',
      costCredits: 0,
      rewardCredits: Math.max(250, Math.round(salaryBase * 0.14)),
      impactScaleLabel: `Local Scope · +${fieldShift}% Influence · +15 Merit`,
      factionPowerShift: fieldShift,
      successChance: computeOdds(1, 28),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'special_assignment',
      title: tpl.specialTitle,
      subtitle: tpl.specialSub,
      loreReference: tpl.specialLore,
      minTier: 2,
      unlocked: effTier >= 2,
      lockReason:
        effTier >= 2
          ? null
          : `Unlocks at Rank Tier 2+ (Current: Tier ${rawTier} — Entry recruits cannot lead special taskforces)`,
      costCredits: Math.max(200, Math.round((salaryBase * 0.08) / 25) * 25),
      rewardCredits: Math.max(550, Math.round(salaryBase * 0.25)),
      impactScaleLabel: `District Taskforce · +${specialShift}% Influence · +25 Merit`,
      factionPowerShift: specialShift,
      successChance: computeOdds(2, 36),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'planetary_charter',
      title: tpl.planetTitle,
      subtitle: tpl.planetSub,
      loreReference: tpl.planetLore,
      minTier: 3,
      unlocked: effTier >= 3,
      lockReason:
        effTier >= 3
          ? null
          : `Unlocks at Rank Tier 3+ (Current: Tier ${rawTier} — Local roles lack planetary jurisdiction)`,
      costCredits: Math.max(400, Math.round((salaryBase * 0.16) / 50) * 50),
      rewardCredits: Math.max(1000, Math.round(salaryBase * 0.38)),
      impactScaleLabel: `Planetary Scope · +${planetShift}% Faction Hegemony`,
      factionPowerShift: planetShift,
      successChance: computeOdds(3, 45),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'establish_academy',
      title: tpl.academyTitle,
      subtitle: tpl.academySub,
      loreReference: tpl.academyLore,
      minTier: 4,
      unlocked: effTier >= 4,
      lockReason:
        effTier >= 4
          ? null
          : `Unlocks at Rank Tier 4+ (Current: Tier ${rawTier} — Requires Directorate / Senior Officer Authority)`,
      costCredits: Math.max(850, Math.round((salaryBase * 0.22) / 50) * 50),
      rewardCredits: Math.max(1800, Math.round(salaryBase * 0.5)),
      impactScaleLabel: `Planetary Institution · Permanent Stipend +${academyShift}% Hegemony`,
      factionPowerShift: academyShift,
      successChance: computeOdds(4, 50),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'sector_mobilization',
      title: tpl.sectorTitle,
      subtitle: tpl.sectorSub,
      loreReference: tpl.sectorLore,
      minTier: 5,
      unlocked: effTier >= 5,
      lockReason:
        effTier >= 5
          ? null
          : `Unlocks at Rank Tier 5+ (Current: Tier ${rawTier} — Requires Senior / Sector Command)`,
      costCredits: Math.max(1200, Math.round((salaryBase * 0.25) / 50) * 50),
      rewardCredits: Math.max(2600, Math.round(salaryBase * 0.6)),
      impactScaleLabel: `Sector Scope · +${sectorShift}% Faction Hegemony`,
      factionPowerShift: sectorShift,
      successChance: computeOdds(5, 56),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'annex_planet',
      title: `${tpl.annexTitle}: ${targetPlanet.planetName}`,
      subtitle: tpl.annexSub,
      loreReference: tpl.annexLore,
      minTier: 5,
      unlocked: effTier >= 5,
      lockReason:
        effTier >= 5
          ? null
          : `Unlocks at Rank Tier 5+ (Current: Tier ${rawTier} — Lower tiers cannot flip planetary control)`,
      costCredits: Math.max(2000, Math.round((salaryBase * 0.35) / 100) * 100),
      rewardCredits: Math.max(4500, Math.round(salaryBase * 0.9)),
      impactScaleLabel: `System Conquest · Flips Target Planet +${annexShift}% Hegemony`,
      factionPowerShift: annexShift,
      successChance: computeOdds(5, 62),
      primaryStat: tpl.primaryStat,
      targetPlanetId: targetPlanet.planetId,
      targetPlanetName: targetPlanet.planetName,
    },
    {
      id: 'black_ops_sabotage',
      title: tpl.sabotageTitle,
      subtitle: tpl.sabotageSub,
      loreReference: tpl.sabotageLore,
      minTier: 6,
      unlocked: effTier >= 6,
      lockReason:
        effTier >= 6
          ? null
          : `Unlocks at Rank Tier 6+ (Current: Tier ${rawTier} — Requires Sector Council / Fleet Clearance)`,
      costCredits: Math.max(2400, Math.round((salaryBase * 0.38) / 100) * 100),
      rewardCredits: Math.max(6400, Math.round(salaryBase * 1.15)),
      impactScaleLabel: `Covert Warfare · Rival Hegemony -15% & +${sabotageShift}% Power`,
      factionPowerShift: sabotageShift,
      successChance: computeOdds(6, 64),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'supreme_decree',
      title: tpl.decreeTitle,
      subtitle: tpl.decreeSub,
      loreReference: tpl.decreeLore,
      minTier: 7,
      unlocked: effTier >= 7,
      lockReason:
        effTier >= 7
          ? null
          : `Unlocks at Rank Tier 7+ or Track Apex (Chancellor / General / Grand Master / Overlord)`,
      costCredits: (() => {
        const docs = getAvailableDecreeDoctrines(state, catalog);
        const preferred = docs.find((d) => d.unlocked) ?? docs[0];
        return preferred?.enactmentCostCredits ?? Math.max(15000, Math.round((salaryBase * 0.65) / 500) * 500);
      })(),
      rewardCredits: 0,
      impactScaleLabel: (() => {
        const cab = buildDoctrineCabinetSummary(
          state,
          ensureGalacticTimelineState(state, catalog),
          effTier
        );
        return cab.cooldownRemainingYears > 0
          ? `Cooldown ${cab.cooldownRemainingYears} yr · Cabinet ${cab.occupiedSlots}/${cab.maxSlots}`
          : `Cabinet ${cab.occupiedSlots}/${cab.maxSlots} · ${cab.scrutinyLabel} Scrutiny (${cab.scrutinyScore})`;
      })(),
      factionPowerShift: decreeShift,
      successChance: (() => {
        const docs = getAvailableDecreeDoctrines(state, catalog);
        const preferred = docs.find((d) => d.unlocked) ?? docs[0];
        return preferred?.ratificationOdds ?? computeOdds(7, 72);
      })(),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'theater_offensive',
      title: tpl.theaterTitle,
      subtitle: tpl.theaterSub,
      loreReference: tpl.theaterLore,
      minTier: 7,
      unlocked: effTier >= 7,
      lockReason:
        effTier >= 7
          ? null
          : `Unlocks at Rank Tier 7+ or Track Apex (Supreme General / Grand Admiral / Chancellor)`,
      costCredits: Math.max(4500, Math.round((salaryBase * 0.55) / 100) * 100),
      rewardCredits: Math.max(12000, Math.round(salaryBase * 1.7)),
      impactScaleLabel: `Multi-System Theater · Annexes Up to 3 Worlds +${theaterShift}% Hegemony`,
      factionPowerShift: theaterShift,
      successChance: computeOdds(7, 72),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'purge_high_command',
      title: tpl.purgeTitle,
      subtitle: tpl.purgeSub,
      loreReference: tpl.purgeLore,
      minTier: 7,
      unlocked: effTier >= 7,
      lockReason:
        effTier >= 7
          ? null
          : `Unlocks at Rank Tier 7+ or Track Apex (High Command / Supreme Executive Authority)`,
      costCredits: Math.max(2500, Math.round((salaryBase * 0.3) / 100) * 100),
      rewardCredits: Math.max(6500, Math.round(salaryBase * 1.0)),
      impactScaleLabel: `Supreme Overhaul · Purges Scandal/Heat & Consolidates Rule`,
      factionPowerShift: Math.max(9, Math.round(decreeShift * 0.75)),
      successChance: computeOdds(7, 64),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'commission_superproject',
      title: tpl.superprojectTitle,
      subtitle: tpl.superprojectSub,
      loreReference: tpl.superprojectLore,
      minTier: 8,
      unlocked: effTier >= 8,
      lockReason:
        effTier >= 8
          ? null
          : `Unlocks at Rank Tier 8+ or Track Apex — Only Grand Command can commission Sovereign Superprojects`,
      costCredits: Math.max(6000, Math.round((salaryBase * 0.65) / 100) * 100),
      rewardCredits: Math.max(16000, Math.round(salaryBase * 2.1)),
      impactScaleLabel: `Sovereign Mega-Project · +${superShift}% Hegemony & Permanent Asset`,
      factionPowerShift: superShift,
      successChance: computeOdds(8, 70),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'preserve_faction_regime',
      title: `Preserve ${facShort} Order & Defy Collapse`,
      subtitle: isPreservedPendingThrone || isActiveSovereign
        ? `Reinforce ${state.galacticState?.activeAlternateEra?.shortName ?? facShort} defenses and garrison supply lines while advancing your career toward Tier 12+ Sovereignty.`
        : `Mobilize loyal fleets and sector governors to prevent ${facShort} from dissolving on its canonical collapse date—preserving your current rank and tenure.`,
      loreReference: `Canon/Legends Contingency: ${facShort} Continuity & Emergency Holdout Protocol`,
      minTier: 6,
      unlocked: rawTier >= 6,
      lockReason:
        rawTier >= 6
          ? null
          : `Unlocks at Rank Tier 6+ (Current: Tier ${rawTier} — Requires Sector / Fleet Command to keep your faction intact)`,
      costCredits: Math.max(2200, Math.round((salaryBase * 0.32) / 100) * 100),
      rewardCredits: Math.max(5500, Math.round(salaryBase * 0.9)),
      impactScaleLabel: `FACTION SURVIVAL · Prevents Collapse (+12% Hegemony, Keeps Rank)`,
      factionPowerShift: Math.max(10, sabotageShift),
      successChance: computeOdds(6, 58),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'diverge_timeline',
      title: isActiveSovereign
        ? `Consolidate ${state.galacticState!.activeAlternateEra!.shortName}`
        : isPreservedPendingThrone
          ? `Claim the Sovereign Throne — Ascend as Supreme Sovereign`
          : tpl.divergeTitle,
      subtitle: isActiveSovereign
        ? `Expand your active alternate era (${state.galacticState!.activeAlternateEra!.name}) without overwriting your reign, or select a new custom blueprint to pivot.`
        : isPreservedPendingThrone
          ? `Your faction survived collapse—now wield Tier 12+ Supreme Authority to claim the Emperor / Supreme Sovereign throne!`
          : tpl.divergeSub,
      loreReference: tpl.divergeLore,
      minTier: 12,
      unlocked: rawTier >= 12,
      lockReason:
        rawTier >= 12
          ? null
          : `Unlocks at Rank Tier 12+ (Current: Tier ${rawTier} — Preserve your faction at Tier 6+ and promote to Tier 12+ to claim the Emperor / Supreme Sovereign throne)`,
      costCredits: Math.max(5000, Math.round((salaryBase * 0.6) / 100) * 100),
      rewardCredits: Math.max(16500, Math.round(salaryBase * 2.2)),
      impactScaleLabel: isActiveSovereign
        ? `CONSOLIDATE ERA · Fortify Hegemony (+${divergeShift}% Hegemony)`
        : `SOVEREIGN THRONE · Claim Emperor / Supreme Rule (+${divergeShift}% Hegemony)`,
      factionPowerShift: divergeShift,
      successChance: computeOdds(12, 68),
      primaryStat: tpl.primaryStat,
      isTimelineDivergence: true,
    },
  ];
}

interface DivergenceTemplate {
  id: string;
  eraIds: string[];
  factions: string[];
  tracks?: CareerAuthorityTrack[];
  name: string;
  shortName: string;
  loreTradition: string;
  crisisVector: string;
  wartimeIntensity: 'peacetime_golden_age' | 'cold_war_standoff' | 'total_galactic_war';
  salaryMultiplier: number;
  livingCostModifier: number;
  summaryTemplate: string;
  sovereignJobTitle: string;
  sovereignRankLabel: string;
  codexTitle: string;
  codexBodyTemplate: string;
  keyFigures: string[];
}

const CANON_LEGENDS_DIVERGENCE_MATRICES: DivergenceTemplate[] = [
  {
    id: 'div_lr_reformed_republic',
    eraIds: ['late_republic'],
    factions: ['galactic_republic'],
    name: 'The Reformed Constitutional Republic',
    shortName: 'Reformed Republic',
    loreTradition: 'Canon & Legends Synthesis — Pre-Geonosis Anti-Corruption & Anti-Sith Reformation',
    crisisVector: 'Shadow Trade Federation Armada & Count Dooku’s Rogue Dark Acolytes',
    wartimeIntensity: 'peacetime_golden_age',
    salaryMultiplier: 1.4,
    livingCostModifier: 0.9,
    summaryTemplate:
      'By dismantling Trade Federation monopolies, auditing Kaminoan black budgets, and unmasking Darth Sidious before the Geonosis crisis, {name} ({title}) averted the Clone Wars entirely and ushered in the Reformed Constitutional Republic.',
    sovereignJobTitle: 'Supreme Constitutional Chancellor of the Republic',
    sovereignRankLabel: 'Tier XV · Supreme Constitutional Chancellor',
    codexTitle: 'The Geonosis Prevention & Constitutional Revival',
    codexBodyTemplate:
      'Acting before the Separatist Crisis spiraled into galactic war, {name} broke the mega-corporation voting blocs in the Galactic Senate, exposed the secret droid foundries of Geonosis, and saved billions of lives from the Clone Wars.',
    keyFigures: ['Finis Valorum', 'Padmé Amidala', 'Bail Organa', 'Qui-Gon Jinn', 'Mon Mothma'],
  },
  {
    id: 'div_cw_sovereign_republic',
    eraIds: ['late_republic', 'clone_wars'],
    factions: ['galactic_republic'],
    name: 'The Ruusan Sovereign Republic',
    shortName: 'Sovereign Republic',
    loreTradition: 'Canon & Legends Synthesis — Ruusan Reformation & Prevention of Order 66',
    crisisVector: 'Remnant Sith Shadow Cabal & Separatist Holdouts in the Outer Rim',
    wartimeIntensity: 'peacetime_golden_age',
    salaryMultiplier: 1.35,
    livingCostModifier: 0.92,
    summaryTemplate:
      'By exposing Darth Sidious and deactivating the Kaminoan Order 66 bio-chips before the Siege of Coruscant, {name} ({title}) preserved the Galactic Republic, dismantled the Separatist Droid Directorate, and inaugurated the Second Ruusan Golden Age.',
    sovereignJobTitle: 'Supreme Arch-Chancellor of the Sovereign Republic',
    sovereignRankLabel: 'Tier XV · Arch-Chancellor & Protector of the Senate',
    codexTitle: 'The Unbroken Republic & Fall of Sidious',
    codexBodyTemplate:
      'In an alternate turning point of the Clone Wars, {name} marshaled loyal Republic fleets and Senate intelligence to expose the Sith conspiracy inside 500 Republica. With the inhibitor chip directive purged and the Techno Union nationalized, the Galactic Empire never rose.',
    keyFigures: ['Bail Organa', 'Mon Mothma', 'Admiral Yularen', 'Commander Rex', 'Padmé Amidala'],
  },
  {
    id: 'div_cw_jedi_concordat',
    eraIds: ['late_republic', 'clone_wars'],
    factions: ['jedi_order'],
    name: 'The Illuminated Jedi Concordat',
    shortName: 'Jedi Concordat',
    loreTradition: 'Canon & Legends Synthesis — High Council Regency & Tythonian Revival',
    crisisVector: 'Abeloth Maw Distortion & Korriban Dark Acolyte Schism',
    wartimeIntensity: 'peacetime_golden_age',
    salaryMultiplier: 1.3,
    livingCostModifier: 0.9,
    summaryTemplate:
      'Guided by {name} ({title}), the Jedi High Council uncovered the Dark Lord of the Sith on Coruscant, purged the clone bio-chip protocol alongside loyal Clone Commanders, and established a balanced Jedi-Senate Concordat bridging Coruscant, Tython, and Ossus.',
    sovereignJobTitle: 'Supreme Grand Master of the Galactic Concordat',
    sovereignRankLabel: 'Tier XV · Grand Master of the Living Force',
    codexTitle: 'The Jedi Regency & Purification of Coruscant',
    codexBodyTemplate:
      'Rather than falling to Order 66, the Jedi Order under {name} acted decisively when the Force darkened over the Senate District. The Temple stood unbroken, and a new generation of Jedi Watchmen restored peace from the Core to the Outer Rim.',
    keyFigures: ['Mace Windu', 'Yoda', 'Anakin Skywalker', 'Ahsoka Tano', 'Obi-Wan Kenobi'],
  },
  {
    id: 'div_cw_confederate_commonwealth',
    eraIds: ['clone_wars'],
    factions: ['cis_separatists'],
    name: 'The Confederate Rim Commonwealth',
    shortName: 'CIS Commonwealth',
    loreTradition: 'Canon & Legends Synthesis — Separatist Parliament Triumph over Coruscant',
    crisisVector: 'Core Worlds Loyalist Insurgency & Techno Union AI Singularity',
    wartimeIntensity: 'cold_war_standoff',
    salaryMultiplier: 1.4,
    livingCostModifier: 0.95,
    summaryTemplate:
      'Spearheaded by {name} ({title}), Confederate armadas shattered the Coruscant Home Fleet along the Shawken Spur and severed Darth Sidious’s strings over Raxus. The Core signed the Treaty of Raxus Secundus, birthing a decentralized Confederacy of Sovereign Star Systems.',
    sovereignJobTitle: 'Supreme Head of State of the Confederate Commonwealth',
    sovereignRankLabel: 'Tier XV · Confederate Sovereign & Supreme Strategist',
    codexTitle: 'Triumph of Raxus & The Decentralized Galaxy',
    codexBodyTemplate:
      'When {name} uncovered the secret Mustafar shutdown relays and fortified Raxus Parliament with cortosis-armored dreadnoughts, the Confederacy of Independent Systems broke Core World hegemony forever.',
    keyFigures: ['Mina Bonteri', 'Admiral Trench', 'General Kalani', 'Avi Singh', 'Wat Tambor'],
  },
  {
    id: 'div_mandalorian_imperium',
    eraIds: ['mandalorian_wars', 'old_republic', 'late_republic', 'clone_wars', 'reign_of_empire', 'new_republic'],
    factions: ['mandalorians'],
    name: 'The Mandalorian Neo-Crusader Imperium',
    shortName: 'Mandalorian Imperium',
    loreTradition: 'Canon & Legends Synthesis — Supercommando Codex & Neo-Crusader Hegemony',
    crisisVector: 'Mass Shadow Anomaly & Corellian Dreadnought Coalition',
    wartimeIntensity: 'total_galactic_war',
    salaryMultiplier: 1.42,
    livingCostModifier: 1.0,
    summaryTemplate:
      'Under the Darksaber and beskar standard of {name} ({title}), the united clans of Mandalore, Concord Dawn, and Krownest forged an unstoppable Neo-Crusader armada—forcing both Core politicians and Force orders to bow to the Resol’nare.',
    sovereignJobTitle: "Mand'alor the Supreme Conqueror",
    sovereignRankLabel: "Tier XV · Sole Ruler of the Mandalorian Imperium",
    codexTitle: "The Beskar Ascendancy & Triumph of Mand'alor",
    codexBodyTemplate:
      'Uniting traditional Supercommandos, Death Watch veterans, and foundling legions across the Hydian Way, {name} restored the glory of Mandalore the Ultimate and Jaster Mereel on a galactic scale.',
    keyFigures: ['Canderous Ordo', 'Bo-Katan Kryze', 'Jaster Mereel', 'Fenn Shysa', 'Tarre Vizsla'],
  },
  {
    id: 'div_imp_thrawn_ascendancy',
    eraIds: ['reign_of_empire', 'age_of_rebellion', 'new_republic'],
    factions: ['galactic_empire'],
    tracks: ['military', 'political', 'corporate_science'],
    name: 'The Chiss-Imperial Strategic Ascendancy',
    shortName: 'Imperial Ascendancy',
    loreTradition: 'Legends & Canon Synthesis — Grand Admiral Thrawn’s Armada & Empire of the Hand',
    crisisVector: 'Yuuzhan Vong Scout Praetorite & Grysk Hegemony Invasion',
    wartimeIntensity: 'cold_war_standoff',
    salaryMultiplier: 1.45,
    livingCostModifier: 0.96,
    summaryTemplate:
      'Rejecting wasteful planet-killer superweapons in favor of TIE Defender wings, Interdictor task forces, and Chiss Ascendancy alliances, {name} ({title}) reformed the Galactic Empire into an undefeated strategic bulwark guarding the galaxy against extragalactic invaders.',
    sovereignJobTitle: 'Supreme Commander & Grand Regent of the Imperial Ascendancy',
    sovereignRankLabel: 'Tier XV · Supreme Warlord of the Empire of the Hand',
    codexTitle: 'The Thrawn-Pellaeon Reformation & Empire of the Hand',
    codexBodyTemplate:
      'By redirecting Death Star resources into mobile Star Destroyer battle groups and reinstating pragmatic meritocracy across the Imperial Navy, {name} crushed the insurgency and allied with Nirauan and Csilla.',
    keyFigures: ['Grand Admiral Thrawn', 'Gilad Pellaeon', 'Ar’alani', 'Baron Soontir Fel', 'Voss Parck'],
  },
  {
    id: 'div_sith_eternal_dominate',
    eraIds: ['old_republic', 'reign_of_empire', 'age_of_rebellion', 'rise_of_first_order'],
    factions: ['sith_empire', 'galactic_empire', 'first_order'],
    tracks: ['force'],
    name: 'The Reconstituted Sith Imperium',
    shortName: 'Sith Imperium',
    loreTradition: 'Legends & Canon Synthesis — Dark Council of Dromund Kaas, Byss & Korriban',
    crisisVector: 'Star Forge Dark Vergence & Secret Jedi Underground Covenant',
    wartimeIntensity: 'total_galactic_war',
    salaryMultiplier: 1.48,
    livingCostModifier: 1.05,
    summaryTemplate:
      'Ascending above rival Sith Lords in a decisive Kaggath, {name} ({title}) abolished the Rule of Two in favor of a sovereign Dark Council spanning Coruscant, Dromund Kaas, and Byss—ushering in an open Sith Magocracy.',
    sovereignJobTitle: 'Immortal Sith Emperor & Dark Council Sovereign',
    sovereignRankLabel: 'Tier XV · Dark Lord of the Sith Imperium',
    codexTitle: 'The Open Sith Magocracy & Citadel of Byss',
    codexBodyTemplate:
      'Drawing upon ancient holocrons of Naga Sadow, Revan, and Darth Marr, {name} forged a disciplined Sith Empire where Force-sensitive legions and alchemy-forged dreadnoughts rule the Core.',
    keyFigures: ['Darth Marr', 'Lana Beniko', 'Darth Jadus', 'Exar Kun', 'Marka Ragnos'],
  },
  {
    id: 'div_rebel_galactic_alliance',
    eraIds: ['reign_of_empire', 'age_of_rebellion', 'new_republic', 'rise_of_first_order', 'new_jedi_order'],
    factions: ['rebel_alliance', 'new_republic', 'resistance'],
    name: 'The Galactic Federation of Free Alliances (GFFA)',
    shortName: 'Galactic Alliance',
    loreTradition: 'Legends & Canon Synthesis — Galactic Alliance Triumvirate & Bastion Accords',
    crisisVector: 'Yuuzhan Vong Worldship Fleet & Centerpoint Station Crisis',
    wartimeIntensity: 'peacetime_golden_age',
    salaryMultiplier: 1.38,
    livingCostModifier: 0.9,
    summaryTemplate:
      'Through the decisive leadership of {name} ({title}), the Alliance liberated Coruscant, averted demilitarization, and forged the Galactic Federation of Free Alliances—uniting the New Republic Defense Fleet, Reborn Jedi Order, and Imperial Remnant signatories under the Bastion Accords.',
    sovereignJobTitle: 'Supreme Chief of State & Triumvir of the Galactic Alliance',
    sovereignRankLabel: 'Tier XV · Chief of State of the GFFA',
    codexTitle: 'The Bastion Accords & Birth of the Galactic Alliance',
    codexBodyTemplate:
      'Avoiding the fatal complacency that led to the Hosnian Cataclysm in another timeline, {name} maintained a vigilant five-fleet Galactic Alliance Defense Force capable of repelling both First Order warlords and extragalactic armadas.',
    keyFigures: ['Leia Organa', 'Admiral Ackbar', 'Wedge Antilles', 'Luke Skywalker', 'Garm Bel Iblis'],
  },
  {
    id: 'div_underworld_shadow_consortium',
    eraIds: [
      'old_republic',
      'high_republic',
      'late_republic',
      'clone_wars',
      'reign_of_empire',
      'age_of_rebellion',
      'new_republic',
      'rise_of_first_order',
    ],
    factions: ['hutt_cartel', 'crimson_dawn', 'pyke_syndicate', 'bounty_hunters_guild'],
    name: 'The Nar Shaddaa Shadow Corporatocracy',
    shortName: 'Shadow Consortium',
    loreTradition: 'Canon & Legends Synthesis — Hutt Kajidics, Crimson Dawn & Zann Consortium',
    crisisVector: 'Banking Clan Hostile Takeover & Droid Gotra Uprising',
    wartimeIntensity: 'cold_war_standoff',
    salaryMultiplier: 1.5,
    livingCostModifier: 0.98,
    summaryTemplate:
      'By uniting the Hutt Grand Council, Crimson Dawn, the Pyke Syndicate, and the Bounty Hunters’ Guild into a single sovereign cartel, {name} ({title}) bought out the galaxy’s sovereign war debt and turned every major hyperlane from Kessel to Coruscant into a toll road.',
    sovereignJobTitle: 'Supreme Archon of the Shadow Consortium',
    sovereignRankLabel: 'Tier XV · Grand Sovereign of the Five Syndicates',
    codexTitle: 'The Golden Hutt-Crimson Concordat of Nar Shaddaa',
    codexBodyTemplate:
      'When warring galactic governments bankrupted their treasuries, {name} foreclosed on entire sector fleets, crowning Nar Shaddaa as the true financial capital of the galaxy.',
    keyFigures: ['Qi’ra', 'Jabba Desilijic Tiure', 'Tyber Zann', 'Prince Xizor', 'Greef Karga'],
  },
  {
    id: 'div_jedaii_balance_hegemony',
    eraIds: ['dawn_of_jedi', 'high_republic', 'late_republic', 'new_jedi_order'],
    factions: ['jedi_order', 'galactic_republic', 'independent_civilian'],
    name: "The Tythonian Je'daii Balance Hegemony",
    shortName: "Je'daii Hegemony",
    loreTradition: "Legends & Canon Synthesis — Ashla & Bogan Balance of Tython and Starlight",
    crisisVector: 'Rakatan Infinite Empire Star Forge & Nameless Planet X Awakening',
    wartimeIntensity: 'peacetime_golden_age',
    salaryMultiplier: 1.36,
    livingCostModifier: 0.9,
    summaryTemplate:
      'Under the stewardship of {name} ({title}), the twin moons Ashla and Bogan inspired a galaxy-wide order of balanced Force-wielders and hyperspace pathfinders—reverse-engineering Rakatan hyperdrives while banishing dogmatic schisms.',
    sovereignJobTitle: "Grand Temple Master of the Je'daii Hegemony",
    sovereignRankLabel: 'Tier XV · Sovereign Keeper of Ashla & Bogan',
    codexTitle: 'The Twin Moons Accord & Starlight Renaissance',
    codexBodyTemplate:
      'Bridging ancient Tythonian wisdom with High Republic hyperspace beacons, {name} prevented the Force Wars and forged an era of unmatched exploration into the Unknown Regions.',
    keyFigures: ['ketu', 'Avar Kriss', 'Stellan Gios', 'Daegen Lok', 'Rey Skywalker'],
  },
];

const PROCEDURAL_CRISIS_VECTORS = [
  'Yuuzhan Vong Praetorite Worldship Vanguard at Vector Prime',
  'Abeloth & The Maw Singularity Gravity Distortion',
  'Rakatan Star Forge Reawakening in the Lehon System',
  'Grysk Hegemony Stealth Armada in the Unknown Regions',
  'Centerpoint Station Repulsor Awakening in the Corellian Sector',
  'Ssi-ruuk Entechment Fleet Incursion near Bakura',
  'Bacta Cartel & Krytos Plague Crisis on Thyferra',
  'Pius Dea Cathedral Ship Crusade Awakening in the Deep Core',
  'Krath-Mandalorian Iron Crusade in the Empress Teta System',
  'World Between Worlds Vergence Conjunction on Lothal',
];

const PROCEDURAL_ERA_ADJECTIVES = [
  'Sovereign',
  'Ascendant',
  'Eternal',
  'Reconstituted',
  'Illuminated',
  'Unbroken',
  'Supreme',
  'Triumvirate',
  'Concordat',
  'Golden',
];

const PROCEDURAL_POLITICAL_FORMS: Record<CareerAuthorityTrack, string[]> = {
  political: ['Galactic Commonwealth', 'Sovereign Republic', 'Senate Federation', 'Core-Rim Concordat'],
  military: ['Strategic Ascendancy', 'High Command Imperium', 'Vanguard Hegemony', 'Armada Directorate'],
  force: ['Force Concordat', 'Kyber Sanctum Regency', 'Ashla-Bogan Dominion', 'Grand Conclave Imperium'],
  underworld: ['Shadow Corporatocracy', 'Kajidic Syndicate Pact', 'Smugglers’ Confederation', 'Hyperlane Cartel'],
  corporate_science: ['Technocratic League', 'Foundry Commonwealth', 'StarForge Consortium', 'Free Trade Directorate'],
};

/**
 * Procedurally generates a complete Canon & Legends Alternate Era (`AlternateEraState`),
 * including era-adapted high-tier jobs, branching Canon/Legends events, galactic milestones,
 * and a Codex Lore entry.
 */
export function generateProceduralAlternateEra(
  state: CharacterState,
  catalog: GameCatalog,
  scenarioOverrideId?: string,
  rng: RngFn = Math.random
): AlternateEraState {
  const profile = getTierAuthorityProfile(state, catalog);
  const currentJob = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const facShort = currentFaction?.shortName ?? state.factionId;
  const nextDivCount = (state.galacticState?.divergenceCount ?? 0) + 1;

  // Match curated Canon/Legends divergence template first, or custom procedural scenario ID
  let matched = scenarioOverrideId
    ? CANON_LEGENDS_DIVERGENCE_MATRICES.find((m) => m.id === scenarioOverrideId)
    : undefined;

  const customScenarios = getAvailableDivergenceScenarios(state, catalog);
  const customMatched = scenarioOverrideId
    ? customScenarios.find((s) => s.id === scenarioOverrideId)
    : undefined;

  if (!matched && !customMatched && nextDivCount === 1) {
    matched =
      CANON_LEGENDS_DIVERGENCE_MATRICES.find(
        (m) =>
          m.eraIds.includes(state.eraId) &&
          m.factions.includes(state.factionId) &&
          (!m.tracks || m.tracks.includes(profile.trackCategory))
      ) ??
      CANON_LEGENDS_DIVERGENCE_MATRICES.find(
        (m) => m.eraIds.includes(state.eraId) && m.factions.includes(state.factionId)
      ) ??
      CANON_LEGENDS_DIVERGENCE_MATRICES.find((m) => m.factions.includes(state.factionId));
  }

  const adj =
    PROCEDURAL_ERA_ADJECTIVES[
      (Math.abs(state.currentYear) + nextDivCount * 3) % PROCEDURAL_ERA_ADJECTIVES.length
    ];
  const forms = PROCEDURAL_POLITICAL_FORMS[profile.trackCategory];
  const form = forms[(state.age + nextDivCount) % forms.length];
  const crisis =
    customMatched?.crisisVector ??
    matched?.crisisVector ??
    PROCEDURAL_CRISIS_VECTORS[
      (Math.abs(state.currentYear) + nextDivCount * 5) % PROCEDURAL_CRISIS_VECTORS.length
    ];

  const eraName = customMatched
    ? customMatched.name
    : matched && nextDivCount === 1
      ? matched.name
      : `The ${adj} ${facShort} ${form}`;
  const shortName = customMatched
    ? customMatched.shortName
    : matched && nextDivCount === 1
      ? matched.shortName
      : `${facShort} ${form.split(' ')[1] ?? 'Order'}`;

  const founderTitle = currentJob?.title ?? 'Supreme Galactic Leader';
  const summary = customMatched
    ? customMatched.summary
    : matched && nextDivCount === 1
      ? matched.summaryTemplate
          .replace('{name}', state.name)
          .replace('{title}', founderTitle)
      : `In ${formatYear(state.currentYear)}, ${state.name} (${founderTitle}) broke the predetermined course of galactic history, establishing ${eraName} under ${currentFaction?.name ?? state.factionId} hegemony while confronting the ${crisis}.`;

  const sovereignJobId = `alt_sovereign_${state.eraId}_${state.factionId}_${nextDivCount}`;
  const targetSovereignTier = Math.max(15, profile.rankTier);
  const sovereignRoman = TIER_ROMAN_NUMERALS[targetSovereignTier] ?? 'XV';
  const baseSalary = Math.max(currentJob?.salary ?? 28000, 36000);
  const sovereignTitle =
    matched?.sovereignJobTitle ?? `Supreme Sovereign of ${eraName}`;
  const sovereignRankLabel =
    targetSovereignTier === 15
      ? matched?.sovereignRankLabel ?? `Tier XV · Supreme Founder of ${shortName}`
      : `Tier ${sovereignRoman} · Supreme Founder of ${shortName}`;

  const highLadderSpecs: Array<{
    tier: number;
    prefix: string;
    title: string;
    label: string;
    salaryFloor: number;
  }> = [
    {
      tier: 16,
      prefix: 'alt_hegemon',
      title: `Over-Sector Hegemon of ${shortName}`,
      label: `Tier XVI · Vassal Suzerain of ${shortName}`,
      salaryFloor: 102000,
    },
    {
      tier: 17,
      prefix: 'alt_warden',
      title: `Grand Deterrence Architect of ${shortName}`,
      label: `Tier XVII · Superweapon Warden of ${shortName}`,
      salaryFloor: 118000,
    },
    {
      tier: 18,
      prefix: 'alt_regent',
      title: `Dynastic Sovereign-Regent of ${shortName}`,
      label: `Tier XVIII · Dynastic Regent of ${shortName}`,
      salaryFloor: 135000,
    },
    {
      tier: 19,
      prefix: 'alt_conclave',
      title: `Transcendent Conclave Primarch of ${shortName}`,
      label: `Tier XIX · Conclave Primarch of ${shortName}`,
      salaryFloor: 155000,
    },
    {
      tier: 20,
      prefix: 'alt_cosmic',
      title: `Eternal Cosmic Sovereign of ${eraName}`,
      label: `Tier XX · Eternal Cosmic Apex of ${shortName}`,
      salaryFloor: 180000,
    },
  ];

  const ascensionSteps = highLadderSpecs
    .filter((s) => s.tier > targetSovereignTier)
    .map((spec, idx, arr) => {
      const nextStep = arr[idx + 1];
      const nextId = nextStep
        ? `${nextStep.prefix}_${state.eraId}_${state.factionId}_${nextDivCount}`
        : null;
      return {
        id: `${spec.prefix}_${state.eraId}_${state.factionId}_${nextDivCount}`,
        title: spec.title,
        era: [state.eraId],
        faction: state.factionId,
        rankTier: spec.tier,
        rankLabel: spec.label,
        salary: Math.max(Math.round(baseSalary * (1.45 + (spec.tier - 15) * 0.16)), spec.salaryFloor),
        requirements: {
          minAge: 24,
          minFactionRep: Math.min(90, 45 + (spec.tier - 15) * 6),
          minStats: {},
          force: {
            requiredSensitive: Boolean(currentJob?.requirements.force.requiredSensitive),
          },
        },
        promotionPath: {
          nextJobId: nextId,
          yearsRequired: nextId ? 2 : 99,
          minFactionRep: nextId ? Math.min(95, 55 + (spec.tier - 15) * 6) : undefined,
        },
        riskLevel: {
          level: 'moderate' as const,
          annualInjuryChance: 0.03,
          annualFatalityChance: 0.008,
          notes: 'Guarded by apex sovereign praetorians and automated orbital deterrence grids.',
        },
        annualStatGrowth: {
          intellect: 3,
          charisma: 3,
          combat: 2,
          forceLevel: state.forceSensitive ? 3 : 0,
          factionRep: 6,
        },
        description: `Tier ${spec.tier} apex sovereignty office of ${eraName}, projecting cosmic dominance across all charted hyperlanes.`,
      } satisfies JobData;
    });

  const firstAscensionId = ascensionSteps[0]?.id ?? null;

  const proceduralJobs: JobData[] = [
    {
      id: sovereignJobId,
      title: sovereignTitle,
      era: [state.eraId],
      faction: state.factionId,
      rankTier: targetSovereignTier,
      rankLabel: sovereignRankLabel,
      salary: Math.max(
        Math.round(baseSalary * (1.45 + Math.max(0, targetSovereignTier - 15) * 0.16)),
        85000 + Math.max(0, targetSovereignTier - 15) * 18000
      ),
      requirements: {
        minAge: 22,
        minFactionRep: 35,
        minStats: {},
        force: {
          requiredSensitive: Boolean(currentJob?.requirements.force.requiredSensitive),
        },
      },
      promotionPath: {
        nextJobId: firstAscensionId,
        yearsRequired: firstAscensionId ? 2 : 99,
        minFactionRep: firstAscensionId ? 50 : undefined,
      },
      riskLevel: {
        level: 'moderate',
        annualInjuryChance: 0.04,
        annualFatalityChance: 0.01,
        notes: 'Protected by elite sovereign guards amid high-level galactic statecraft.',
      },
      annualStatGrowth: {
        intellect: 3,
        charisma: 3,
        combat: 2,
        forceLevel: state.forceSensitive ? 3 : 0,
        factionRep: 6,
      },
      description: `Supreme executive office of ${eraName}, forged when ${state.name} diverged the galactic timeline in ${formatYear(state.currentYear)}. Commands galaxy-wide fleet, legislative, and doctrinal authority.`,
    },
    {
      id: `alt_warmaster_${state.eraId}_${nextDivCount}`,
      title: `Grand Warmaster of the ${shortName}`,
      era: [state.eraId],
      faction: state.factionId,
      rankTier: 14,
      rankLabel: 'Tier XIV · Supreme Theater Commander',
      salary: Math.max(Math.round(baseSalary * 1.2), 64000),
      requirements: {
        minAge: 22,
        minFactionRep: 25,
        minStats: { combat: 55 },
        force: { requiredSensitive: false },
      },
      promotionPath: {
        nextJobId: sovereignJobId,
        yearsRequired: 2,
        minFactionRep: 50,
      },
      riskLevel: {
        level: 'high',
        annualInjuryChance: 0.07,
        annualFatalityChance: 0.015,
        notes: 'Directs frontline dreadnought task forces across contested hyperlanes.',
      },
      annualStatGrowth: {
        combat: 4,
        intellect: 2,
        charisma: 2,
        factionRep: 5,
      },
      description: `Commands the combined dreadnought fleets and vanguard legions of ${eraName} against the ${crisis}.`,
    },
    {
      id: `alt_archon_${state.eraId}_${nextDivCount}`,
      title: `High Archon of the ${shortName} Council`,
      era: [state.eraId],
      faction: state.factionId,
      rankTier: 13,
      rankLabel: 'Tier XIII · High Council Archon',
      salary: Math.max(Math.round(baseSalary * 1.0), 50000),
      requirements: {
        minAge: 20,
        minFactionRep: 20,
        minStats: { intellect: 50, charisma: 50 },
        force: { requiredSensitive: false },
      },
      promotionPath: {
        nextJobId: sovereignJobId,
        yearsRequired: 2,
        minFactionRep: 45,
      },
      riskLevel: {
        level: 'low',
        annualInjuryChance: 0.03,
        annualFatalityChance: 0.005,
        notes: 'High diplomatic and intelligence clearance in the capital citadel.',
      },
      annualStatGrowth: {
        intellect: 3,
        charisma: 4,
        factionRep: 5,
      },
      description: `Presides over inter-sector treaties, hyperlane taxation, and intelligence networks across ${eraName}.`,
    },
    ...ascensionSteps,
  ];

  const proceduralEvents: EventData[] = [
    {
      id: `alt_ev_crisis_${nextDivCount}_1`,
      title: `Galactic Crisis: ${crisis}`,
      category: 'galactic',
      eras: [state.eraId],
      weight: 9,
      prompt: `Long-range hypercomm relays across ${eraName} flash crimson! Scouting elements tied to the ${crisis} have emerged near the outer hyperlanes, testing the resolve of ${state.name}’s new galactic order.`,
      choices: [
        {
          id: 'alt_crisis_armada',
          label: 'Deploy the Sovereign Dreadnought Armada & Lead from the Flagship',
          stat_check: { stat: 'combat', threshold: 62 },
          success_outcome: {
            text: `Your flagship task force shatters the vanguard incursion in a textbook Pellaeon-Thrawn pincer maneuver, cementing ${eraName}’s military supremacy!`,
            stat_changes: { combat: 5, morale: 10, charisma: 4 },
            credits_delta: 6500,
            reputation_delta: { [state.factionId]: 16 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `The enemy vanguard inflicts heavy shield damage before retreating into uncharted space, forcing costly drydock repairs.`,
            stat_changes: { health: -8, morale: -4, combat: 2 },
            credits_delta: -2500,
            reputation_delta: { [state.factionId]: -4 },
            death_chance: 2,
          },
        },
        {
          id: 'alt_crisis_diplomacy',
          label: 'Convene an Emergency Core-to-Rim Coalition Summit',
          stat_check: { stat: 'charisma', threshold: 60 },
          success_outcome: {
            text: `Rival sector governors and Chiss/Mandalorian envoys sign a mutual defense pact under your leadership, doubling planetary fortifications!`,
            stat_changes: { charisma: 6, intellect: 4, morale: 8 },
            credits_delta: 4500,
            reputation_delta: { [state.factionId]: 14 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `Hardline delegates stall the summit over tariff disputes, leaving frontier sectors anxious.`,
            stat_changes: { morale: -4, charisma: 2 },
            credits_delta: 0,
            reputation_delta: { [state.factionId]: -3 },
            death_chance: 0,
          },
        },
        {
          id: 'alt_crisis_science',
          label: 'Task Deep-Core Research Guilds with Reverse-Engineering the Anomaly',
          stat_check: { stat: 'intellect', threshold: 60 },
          success_outcome: {
            text: `Your scientists decode the anomaly’s hyperdrive harmonic signatures, yielding a breakthrough in planetary shield emitters and treasury royalties!`,
            stat_changes: { intellect: 6, morale: 7 },
            credits_delta: 7200,
            reputation_delta: { [state.factionId]: 12 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `The prototype telemetry array overloads during testing, consuming research funds without a conclusive countermeasure.`,
            stat_changes: { intellect: 2, morale: -3 },
            credits_delta: -1800,
            reputation_delta: {},
            death_chance: 0,
          },
        },
      ],
    },
    {
      id: `alt_ev_summit_${nextDivCount}_2`,
      title: `The ${shortName} Constitutional Conclave`,
      category: 'faction',
      eras: [state.eraId],
      weight: 8,
      prompt: `Delegates from Coruscant, Kuat, Mandalore, and Nar Shaddaa gather in the Grand Rotunda of ${eraName} to petition your administration over hyperlane autonomy and Force-user jurisdiction.`,
      choices: [
        {
          id: 'alt_sum_centralize',
          label: 'Enforce Supreme Central Authority & Standardize Sector Fleets',
          stat_check: { stat: 'intellect', threshold: 58 },
          success_outcome: {
            text: `Your streamlined command charter eliminates bureaucratic gridlock and funnels Core shipyard revenues directly into the sovereign treasury.`,
            stat_changes: { intellect: 4, charisma: 3, morale: 6 },
            credits_delta: 5500,
            reputation_delta: { [state.factionId]: 12 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `Mid Rim delegates protest the centralization decree, staging a brief commercial boycott.`,
            stat_changes: { morale: -4, intellect: 2 },
            credits_delta: -1200,
            reputation_delta: { [state.factionId]: -4 },
            death_chance: 0,
          },
        },
        {
          id: 'alt_sum_federal',
          label: 'Grant Regional Autonomy & Shared Hyperlane Dividends',
          stat_check: { stat: 'charisma', threshold: 55 },
          success_outcome: {
            text: `The Federal Charter sparks an economic boom across a hundred worlds, earning you universal acclaim as a statesman of the galaxy!`,
            stat_changes: { charisma: 5, morale: 10 },
            credits_delta: 4000,
            reputation_delta: { [state.factionId]: 15, independent_civilian: 15 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `Opportunistic governors pocket the tax concessions without meeting their fleet quotas.`,
            stat_changes: { morale: -3, charisma: 2 },
            credits_delta: -800,
            reputation_delta: {},
            death_chance: 0,
          },
        },
      ],
    },
    {
      id: `alt_ev_relic_${nextDivCount}_3`,
      title: 'Discovery of an Ancient Rakatan / Gree Hypergate Vault',
      category: 'force',
      eras: [state.eraId],
      weight: 7,
      prompt: `Pathfinder survey ships operating under ${eraName} charters uncover a pre-Republic Rakatan and Gree hypergate floating in the Deep Core, pulsing with dormant Force-tech energy.`,
      choices: [
        {
          id: 'alt_rel_harness',
          label: 'Harness the Hypergate to Link Your Capital Worlds',
          stat_check: { stat: 'intellect', threshold: 62 },
          success_outcome: {
            text: `Your engineers stabilize the ancient quantum aperture, cutting fleet transit times in half and generating massive trade surpluses!`,
            stat_changes: { intellect: 6, morale: 8, forceLevel: 4 },
            credits_delta: 8000,
            reputation_delta: { [state.factionId]: 14 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `A sub-space feedback surge forces your team to seal the blast doors before the aperture collapses.`,
            stat_changes: { health: -6, intellect: 2 },
            credits_delta: -1000,
            reputation_delta: {},
            death_chance: 0,
          },
        },
        {
          id: 'alt_rel_sanctum',
          label: 'Consecrate the Vault as a Protected Kyber & Holocron Archive',
          stat_check: { stat: 'charisma', threshold: 52 },
          success_outcome: {
            text: `Scholars and Force adepts from across the galaxy flock to the archive, elevating your era’s cultural and spiritual legacy.`,
            stat_changes: { morale: 10, charisma: 4, forceLevel: 5 },
            credits_delta: 3200,
            reputation_delta: { [state.factionId]: 12, jedi_order: 12 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `Containment wards require unexpected upkeep, though the archive remains secure.`,
            stat_changes: { morale: 3 },
            credits_delta: -600,
            reputation_delta: { [state.factionId]: 4 },
            death_chance: 0,
          },
        },
      ],
    },
  ];

  const proceduralMilestones: GalacticMilestone[] = [
    {
      year: state.currentYear + 1,
      title: `First Anniversary of ${eraName}`,
      description: `Across the Core and Rim, starports celebrate the new timeline forged by ${state.name} as ${shortName} trade convoys expand along the Hydian Way.`,
      moraleDelta: 6,
      factionRepShift: { [state.factionId]: 8 },
    },
    {
      year: state.currentYear + 3,
      title: `${shortName} Hyperlane Reconstruction Act`,
      description: `New deep-space relay beacons and shipyard foundries commissioned under ${state.name}’s charter enter full operation, fortifying against the ${crisis}.`,
      moraleDelta: 5,
      factionRepShift: { [state.factionId]: 6 },
    },
    {
      year: state.currentYear + 6,
      title: `Grand Conclave of ${eraName}`,
      description: `Historians record ${eraName} as a defining divergence in galactic history—proving that predetermined eras bow to sovereign will.`,
      moraleDelta: 8,
      factionRepShift: { [state.factionId]: 10 },
    },
  ];

  void rng;
  registerProceduralJobsAndEvents(proceduralJobs, proceduralEvents);

  return {
    id: `alt_era_${state.eraId}_${state.factionId}_${nextDivCount}`,
    baseEraId: state.eraId,
    name: eraName,
    shortName,
    divergedYear: state.currentYear,
    founderName: state.name,
    founderTitle,
    rulingFactionId: state.factionId,
    summary,
    loreTradition:
      customMatched?.loreTradition ??
      matched?.loreTradition ??
      `Canon & Legends Procedural Synthesis — ${facShort} Divergence #${nextDivCount}`,
    crisisVector: crisis,
    salaryMultiplier: customMatched?.salaryMultiplier ?? matched?.salaryMultiplier ?? 1.35,
    livingCostModifier: customMatched?.livingCostModifier ?? matched?.livingCostModifier ?? 0.94,
    wartimeIntensity: customMatched?.wartimeIntensity ?? matched?.wartimeIntensity ?? 'cold_war_standoff',
    proceduralJobs,
    proceduralEvents,
    proceduralMilestones,
    crisisCampaign: {
      stage: 0,
      maxStages: 3,
      status: 'active',
      stageLog: [],
    },
    preservedOnly: false,
    sovereignClaimed: true,
  };
}

/**
 * Creates a preserved-regime AlternateEraState when a Tier 6-11 officer prevents their
 * faction from dissolving during an era collapse without falsely ascending as Emperor / Sovereign.
 * Keeps `proceduralJobs: []` so the officer remains on their faction's normal career ladder
 * and can promote up to Tier 12+ before claiming the Sovereign Throne.
 */
export function generatePreservedRegimeAlternateEra(
  state: CharacterState,
  catalog: GameCatalog,
  scenarioOverrideId?: string
): AlternateEraState {
  const currentJob = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const facName = currentFaction?.name ?? state.factionId;
  const facShort = currentFaction?.shortName ?? state.factionId;
  const baseEra = catalog.eras.find((e) => e.id === state.eraId);
  const nextDivCount = (state.galacticState?.divergenceCount ?? 0) + 1;

  const matched = scenarioOverrideId
    ? CANON_LEGENDS_DIVERGENCE_MATRICES.find((m) => m.id === scenarioOverrideId)
    : CANON_LEGENDS_DIVERGENCE_MATRICES.find(
        (m) => m.eraIds.includes(state.eraId) && m.factions.includes(state.factionId)
      );

  const eraName = `The Preserved ${facName} (${baseEra?.shortName ?? 'Holdout'})`;
  const shortName = `Preserved ${facShort}`;
  const crisis =
    matched?.crisisVector ??
    PROCEDURAL_CRISIS_VECTORS[
      (Math.abs(state.currentYear) + nextDivCount * 5) % PROCEDURAL_CRISIS_VECTORS.length
    ];
  const officerTitle = currentJob?.title ?? `Tier ${currentJob?.rankTier ?? 6} Commander`;

  return {
    id: `alt_preserved_${state.eraId}_${state.factionId}_${nextDivCount}`,
    baseEraId: state.eraId,
    name: eraName,
    shortName,
    divergedYear: state.currentYear,
    founderName: state.name,
    founderTitle: officerTitle,
    rulingFactionId: state.factionId,
    summary: `Rallying loyal commands as ${officerTitle}, ${state.name} prevented ${facName} from collapsing in ${formatYear(state.currentYear)}. The regime endures on its unbroken career ladder while confronting the ${crisis}.`,
    loreTradition:
      matched?.loreTradition ??
      `Canon & Legends Continuity — ${facShort} Holdout & Regime Preservation`,
    crisisVector: crisis,
    salaryMultiplier: 1.0,
    livingCostModifier: 1.0,
    wartimeIntensity: 'total_galactic_war',
    proceduralJobs: [],
    proceduralEvents: [],
    proceduralMilestones: [
      {
        year: state.currentYear + 1,
        title: `${shortName} Continuity Secured`,
        description: `Under emergency command reforms backed by ${state.name} (${officerTitle}), ${facName} held its core sectors instead of dissolving.`,
        moraleDelta: 5,
        factionRepShift: { [state.factionId]: 6 },
      },
    ],
    crisisCampaign: {
      stage: 0,
      maxStages: 3,
      status: 'active',
      stageLog: [],
    },
    preservedOnly: true,
    sovereignClaimed: false,
  };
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

/**
 * Executes a tier-scaled Galactic Command & Sovereignty Directive.
 */
export function executeGalacticDirective(
  state: CharacterState,
  directiveId: GalacticDirectiveId,
  catalog: GameCatalog,
  rng: RngFn = Math.random,
  options?: GalacticDirectiveExecutionOptions
): GalacticDirectiveResult {
  if (!state.alive) {
    return { state, success: false, outcome: 'blocked', message: 'Character is deceased.' };
  }
  if (state.prison) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: 'Galactic directives are unavailable while incarcerated.',
    };
  }
  if (state.pendingTransitionId || state.pendingEventId || state.pendingCareerMilestoneId) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: 'Resolve active galactic alert first.',
    };
  }
  if (state.actionsRemaining <= 0) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: 'No annual actions remaining this cycle.',
    };
  }

  const directives = getGalacticDirectivesForCharacter(state, catalog);
  const directive = directives.find((d) => d.id === directiveId);
  if (!directive) {
    return { state, success: false, outcome: 'blocked', message: 'Unknown galactic directive.' };
  }
  if (!directive.unlocked) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: directive.lockReason ?? `Requires Rank Tier ${directive.minTier}+`,
    };
  }
  if (directiveId !== 'supreme_decree' && state.credits < directive.costCredits) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: `Need ${directive.costCredits.toLocaleString()} credits to authorize ${directive.title}.`,
    };
  }

  const profile = getTierAuthorityProfile(state, catalog);
  const tpl = TRACK_DIRECTIVE_TEMPLATES[profile.trackCategory];
  const currentJob = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const facName = currentFaction?.shortName ?? state.factionId;
  const gState = ensureGalacticTimelineState(state, catalog);

  const nextPower = { ...gState.factionPowerBalance };
  const nextOverrides = { ...gState.planetControlOverrides };
  const nextDecrees = [...gState.activeGalacticDecrees];
  const nextLoreLog = [...gState.proceduralLoreLog];
  const nextRep = { ...state.factionRep };

  const roll = rng() * 100;
  const succeeded = roll <= directive.successChance;

  // Tier 6+ Faction Preservation: keeps faction alive without claiming Emperor / Sovereign Throne
  if (directiveId === 'preserve_faction_regime') {
    if (profile.rankTier < 6) {
      return {
        state,
        success: false,
        outcome: 'blocked',
        message: `Requires Rank Tier 6+ to stabilize and preserve ${facName} (Current: Tier ${profile.rankTier}).`,
      };
    }

    const existingAlt = gState.activeAlternateEra;
    const preservedEra =
      gState.timelineMode === 'divergent' && existingAlt
        ? existingAlt
        : generatePreservedRegimeAlternateEra(state, catalog, options?.scenarioId);

    nextPower[state.factionId] = clamp(
      (nextPower[state.factionId] ?? 50) + Math.max(12, directive.factionPowerShift),
      10,
      100
    );
    nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + 18, -100, 100);
    const netCredits = state.credits - directive.costCredits + directive.rewardCredits;
    const nextLoreEntry: LoreEntry = {
      id: `lore_pres_${state.currentYear}_${nextLoreLog.length + 1}`,
      title: `${preservedEra.shortName} Defense Charter (${formatYear(state.currentYear)})`,
      category: 'eras',
      subtitle: `${preservedEra.loreTradition} · Stabilized by ${state.name}`,
      eraIds: [state.eraId],
      factionIds: [state.factionId],
      summary: preservedEra.summary,
      body: `${state.name} (${currentJob?.title ?? 'Tier 6+ Commander'}) reinforced ${facName} continuity against predetermined collapse—retaining their current posting (${currentJob?.title ?? 'Unassigned'}) while paving the road to Tier 12+ Sovereignty.`,
      keyFigures: [state.name, ...(currentFaction ? [currentFaction.name] : [])],
    };
    if (!existingAlt) {
      nextLoreLog.unshift(nextLoreEntry);
    }

    const presEntry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_pres', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `Faction Preserved: ${facName} Holds the Line`,
      body: `[Tier ${profile.rankTier} Command Continuity] You fortified ${facName} supply lines and chain of command (+${directive.factionPowerShift}% Hegemony), preventing canonical collapse while retaining your rank as ${currentJob?.title ?? 'Commander'}. Advance to Rank Tier 12+ to claim the Emperor / Supreme Sovereign throne.`,
    };

    return {
      success: true,
      outcome: 'success',
      divergedTimeline: false,
      message: `${facName} order preserved! You kept your posting (${currentJob?.title ?? 'Rank Tier ' + profile.rankTier}) and prevented faction collapse. Promote to Tier 12+ to claim the Sovereign Throne.`,
      state: {
        ...state,
        credits: netCredits,
        peakCredits: Math.max(state.peakCredits, netCredits),
        factionRep: nextRep,
        promotionMerit: clamp((state.promotionMerit ?? 0) + 25, 0, 100),
        stats: {
          ...state.stats,
          intellect: clamp(state.stats.intellect + 2, 0, 100),
          charisma: clamp(state.stats.charisma + 2, 0, 100),
          morale: clamp(state.stats.morale + 10, 0, 100),
        },
        actionsRemaining: state.actionsRemaining - 1,
        galacticState: {
          ...gState,
          timelineMode: 'divergent',
          divergenceCount: Math.max(1, gState.divergenceCount),
          galacticStability: clamp(gState.galacticStability + 10, 0, 100),
          activeAlternateEra: preservedEra,
          planetControlOverrides: nextOverrides,
          factionPowerBalance: nextPower,
          proceduralLoreLog: nextLoreLog.slice(0, 20),
        },
        chronicle: [presEntry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  // Special Case: Sovereign Timeline Divergence & Throne Claim strictly at Tier 12+
  if (directiveId === 'diverge_timeline') {
    if (profile.rankTier < 12) {
      return {
        state,
        success: false,
        outcome: 'blocked',
        message: `Requires Rank Tier 12+ to claim the Emperor / Supreme Sovereign throne (Current: Tier ${profile.rankTier}). Use Tier 6+ Faction Preservation to keep your faction alive while promoting to Tier 12+.`,
      };
    }

    // Prevent accidental self-reformation overwrite ONLY when already ruling as Sovereign (sovereignClaimed !== false)
    if (
      gState.timelineMode === 'divergent' &&
      gState.activeAlternateEra &&
      gState.activeAlternateEra.sovereignClaimed !== false &&
      !options?.scenarioId
    ) {
      const activeEra = gState.activeAlternateEra;
      nextPower[state.factionId] = clamp(
        (nextPower[state.factionId] ?? 65) + Math.max(10, directive.factionPowerShift),
        10,
        100
      );
      const consolidatedWorlds: string[] = [];
      for (const p of catalog.planets) {
        if (consolidatedWorlds.length >= 2) break;
        const ctrl = getEffectivePlanetController(state, p.id, catalog);
        if (ctrl !== state.factionId) {
          nextOverrides[p.id] = state.factionId;
          consolidatedWorlds.push(p.name);
        }
      }
      const dividend = Math.max(8500, directive.rewardCredits - directive.costCredits);
      const nextCredits = state.credits + dividend;
      nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + 15, -100, 100);
      const consEntry: ChronicleEntry = {
        id: makeUniqueChronicleId('chron_cons', state.currentYear, state.chronicle),
        year: state.currentYear,
        age: state.age,
        type: 'milestone',
        title: `Sovereign Consolidation: ${activeEra.name}`,
        body: `You fortified ${activeEra.name} without overwriting your timeline—bringing ${consolidatedWorlds.length > 0 ? consolidatedWorlds.join(' and ') : 'outer border relays'} into alignment (+${dividend.toLocaleString()} cr treasury dividend).`,
      };
      return {
        success: true,
        outcome: 'success',
        divergedTimeline: false,
        message: `Consolidated ${activeEra.name}! ${consolidatedWorlds.length > 0 ? `Aligned ${consolidatedWorlds.join(' & ')} and ` : ''}secured +${dividend.toLocaleString()} cr.`,
        state: {
          ...state,
          credits: nextCredits,
          peakCredits: Math.max(state.peakCredits, nextCredits),
          factionRep: nextRep,
          actionsRemaining: state.actionsRemaining - 1,
          galacticState: {
            ...gState,
            galacticStability: clamp(gState.galacticStability + 10, 0, 100),
            planetControlOverrides: nextOverrides,
            factionPowerBalance: nextPower,
          },
          chronicle: [consEntry, ...state.chronicle].slice(0, 120),
        },
      };
    }

    const altEra = generateProceduralAlternateEra(
      state,
      catalog,
      options?.scenarioId,
      rng
    );
    nextPower[state.factionId] = clamp(
      (nextPower[state.factionId] ?? 50) + directive.factionPowerShift,
      10,
      100
    );

    // Flip current planet + up to 2 contested planets to the player's newly ascendant order
    const flippedNames: string[] = [];
    for (const p of catalog.planets) {
      if (flippedNames.length >= 3) break;
      const ctrl = getEffectivePlanetController(state, p.id, catalog);
      if (ctrl !== state.factionId || p.id === state.currentPlanetId) {
        nextOverrides[p.id] = state.factionId;
        flippedNames.push(p.name);
      }
    }

    const sovereignJob = altEra.proceduralJobs[0];
    const newLoreEntry: LoreEntry = {
      id: `lore_${altEra.id}`,
      title: `${altEra.name} (${formatYear(state.currentYear)})`,
      category: 'eras',
      subtitle: `${altEra.loreTradition} · Forged by ${state.name}`,
      eraIds: [state.eraId],
      factionIds: [state.factionId],
      summary: altEra.summary,
      body: `${altEra.summary} Under this divergent timeline, ${flippedNames.join(', ')} realigned under ${facName} rule while galactic forces mobilized against the ${altEra.crisisVector}.`,
      keyFigures: [state.name, ...(currentFaction ? [currentFaction.name] : [])],
    };
    nextLoreLog.unshift(newLoreEntry);

    const sovereignTier = sovereignJob?.rankTier ?? Math.max(profile.rankTier, 15);
    const newDecree: GalacticDecreeRecord = {
      id: `decree_div_${state.currentYear}_${nextDecrees.length + 1}`,
      title: `Founding Charter of ${altEra.name}`,
      kind: 'institution',
      loreReference: altEra.loreTradition,
      enactedYear: state.currentYear,
      enactedByTitle: sovereignJob?.title ?? currentJob?.title ?? 'Supreme Sovereign',
      factionId: state.factionId,
      rankTier: Math.max(profile.rankTier, sovereignTier),
      impactPct: 100,
      summary: altEra.summary,
      annualCreditModifier: 5500,
      statBonus: { charisma: 4, intellect: 4, combat: 3, morale: 12 },
    };
    nextDecrees.unshift(newDecree);

    const netCredits = state.credits - directive.costCredits + directive.rewardCredits;
    nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + 25, -100, 100);

    // Promote player to the newly created Tier 15 Sovereign role of their alternate timeline
    const assignSovereignId = sovereignJob ? sovereignJob.id : state.currentJobId;
    const careerHistory = [...state.careerHistory];
    if (sovereignJob && assignSovereignId !== state.currentJobId) {
      if (careerHistory.length > 0 && careerHistory[careerHistory.length - 1].endYear === null) {
        careerHistory[careerHistory.length - 1] = {
          ...careerHistory[careerHistory.length - 1],
          endYear: state.currentYear,
        };
      }
      careerHistory.push({
        jobId: sovereignJob.id,
        title: sovereignJob.title,
        factionId: state.factionId,
        rankTier: sovereignJob.rankTier,
        startYear: state.currentYear,
        endYear: null,
        yearsServed: 0,
      });
    }

    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_div', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `TIMELINE DIVERGENCE: ${altEra.name}`,
      body: `[Tier ${sovereignTier} Sovereign Impact · ${altEra.loreTradition}] ${altEra.summary} Systems realigned: ${flippedNames.join(', ')}. Predetermined historical eras have been superseded by your new galactic order!`,
    };

    const nextGalacticState: GalacticTimelineState = {
      timelineMode: 'divergent',
      divergenceCount: gState.divergenceCount + 1,
      galacticStability: clamp(gState.galacticStability + 12, 0, 100),
      activeAlternateEra: altEra,
      planetControlOverrides: nextOverrides,
      factionPowerBalance: nextPower,
      activeGalacticDecrees: nextDecrees.slice(0, 12),
      proceduralLoreLog: nextLoreLog.slice(0, 20),
    };

    return {
      success: true,
      outcome: 'success',
      divergedTimeline: true,
      message: `Timeline Diverged! You founded ${altEra.name} as ${sovereignJob?.title ?? currentJob?.title}, flipping ${flippedNames.join(', ')} and breaking predetermined history!`,
      state: {
        ...state,
        currentJobId: assignSovereignId,
        highestRankTier: Math.max(state.highestRankTier ?? 0, sovereignTier),
        careerHistory,
        credits: netCredits,
        peakCredits: Math.max(state.peakCredits, netCredits),
        factionRep: nextRep,
        politicalCorruption: 0,
        galactic_heat: 0,
        promotionMerit: clamp((state.promotionMerit ?? 0) + 35, 0, 100),
        stats: {
          ...state.stats,
          charisma: clamp(state.stats.charisma + 5, 0, 100),
          intellect: clamp(state.stats.intellect + 4, 0, 100),
          combat: clamp(state.stats.combat + 3, 0, 100),
          morale: clamp(state.stats.morale + 15, 0, 100),
        },
        actionsRemaining: state.actionsRemaining - 1,
        galacticState: nextGalacticState,
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  // Special Case: Sovereign Doctrine Cabinet Ratification & Trade-Offs (Tier 7+)
  if (directiveId === 'supreme_decree') {
    const cabinet = buildDoctrineCabinetSummary(state, gState, profile.effectiveAuthorityTier);
    if (profile.effectiveAuthorityTier < 7 || cabinet.maxSlots <= 0) {
      return {
        state,
        success: false,
        outcome: 'blocked',
        message: 'Requires Rank Tier 7+ to convene the Sovereign Doctrine Cabinet.',
      };
    }
    if (cabinet.cooldownRemainingYears > 0) {
      return {
        state,
        success: false,
        outcome: 'blocked',
        message: `Constitutional Cooldown active: ${cabinet.cooldownRemainingYears} yr(s) remaining before proposing another Supreme Decree.`,
      };
    }

    const doctrines = getAvailableDecreeDoctrines(state, catalog);
    const chosenDoc = options?.doctrineId
      ? doctrines.find((d) => d.id === options.doctrineId)
      : doctrines.find((d) => d.unlocked) ?? doctrines[0];

    if (!chosenDoc) {
      return {
        state,
        success: false,
        outcome: 'blocked',
        message: 'Selected Supreme Decree doctrine is not recognized in this era.',
      };
    }
    if (!chosenDoc.unlocked) {
      return {
        state,
        success: false,
        outcome: 'blocked',
        message: chosenDoc.lockReasons[0] ?? `Doctrine "${chosenDoc.title}" requirements not met.`,
      };
    }
    if (state.credits < chosenDoc.enactmentCostCredits) {
      return {
        state,
        success: false,
        outcome: 'blocked',
        message: `Need ${chosenDoc.enactmentCostCredits.toLocaleString()} credits to fund ratification of "${chosenDoc.title}".`,
      };
    }

    let workingDecrees = [...nextDecrees];
    let workingStability = gState.galacticStability;
    let workingRep = { ...nextRep };
    let workingMorale = state.stats.morale;
    let workingChronicle = [...state.chronicle];
    let swappedTitle: string | null = null;

    if (cabinet.isFull) {
      if (!options?.replaceDecreeId) {
        return {
          state,
          success: false,
          outcome: 'blocked',
          message: `Doctrine Cabinet full (${cabinet.occupiedSlots}/${cabinet.maxSlots}). Repeal an active doctrine or choose a slot to swap.`,
        };
      }
      const repealRes = applyRepealShockAndCooldown(
        state,
        gState,
        options.replaceDecreeId,
        facName
      );
      if (!repealRes) {
        return {
          state,
          success: false,
          outcome: 'blocked',
          message: 'Selected doctrine slot to replace was not found in Cabinet.',
        };
      }
      workingDecrees = repealRes.nextDecrees;
      workingStability = repealRes.nextStability;
      workingRep = repealRes.nextRep;
      workingMorale = repealRes.nextMorale;
      workingChronicle = [repealRes.logEntry, ...workingChronicle];
      swappedTitle = repealRes.removed.title;
    }

    const postCostCredits = state.credits - chosenDoc.enactmentCostCredits;
    const docRoll = rng() * 100;
    const docPassed = docRoll <= chosenDoc.ratificationOdds;
    let nextHeat = state.galactic_heat ?? 0;
    let nextCorruption = state.politicalCorruption ?? 0;

    if (!docPassed) {
      const nextFailedYears = [
        state.currentYear,
        ...(gState.recentFailedDecreeYears ?? []),
      ].slice(0, 6);
      const failCooldownUntil = state.currentYear + (swappedTitle ? 2 : 1);
      workingStability = clamp(workingStability - 8, 0, 100);
      workingRep[state.factionId] = clamp((workingRep[state.factionId] ?? 0) - 10, -100, 100);
      workingMorale = clamp(workingMorale - 8, 0, 100);
      nextCorruption = clamp(nextCorruption + 10, 0, 100);
      nextHeat = clamp(nextHeat + 8, 0, 100);

      // Rival retaliation on failed decree
      let seizedWorldNote = '';
      const rivalId =
        currentFaction?.rivals.find((rid) => typeof nextPower[rid] === 'number') ??
        Object.keys(nextPower).find((fid) => fid !== state.factionId);
      if (rivalId && (rng() * 100 < chosenDoc.rivalRetaliationChance || workingStability <= 38)) {
        nextPower[rivalId] = clamp((nextPower[rivalId] ?? 40) + 6, 5, 100);
        const lostWorld = catalog.planets.find(
          (p) =>
            p.id !== state.currentPlanetId &&
            getEffectivePlanetController(state, p.id, catalog) === state.factionId
        );
        if (lostWorld) {
          nextOverrides[lostWorld.id] = rivalId;
          seizedWorldNote = ` Rival coalition seized ${lostWorld.name} amid the legislative crisis!`;
        }
      }

      const crisisEvent = buildDoctrineCrisisEvent({
        theme: chosenDoc.crisisTheme,
        mode: 'ratification_failed',
        doctrineTitle: chosenDoc.title,
        factionId: state.factionId,
        factionName: facName,
        eraId: state.eraId,
        year: state.currentYear,
      });
      PROCEDURAL_EVENT_REGISTRY.set(crisisEvent.id, crisisEvent);

      const failEntry: ChronicleEntry = {
        id: makeUniqueChronicleId('chron_dec_fail', state.currentYear, workingChronicle),
        year: state.currentYear,
        age: state.age,
        type: 'warning',
        title: `Ratification Collapsed: ${chosenDoc.title}`,
        body: `[${chosenDoc.ratificationOdds}% Odds] High Command & sector blocs blocked "${chosenDoc.title}" (-${chosenDoc.enactmentCostCredits.toLocaleString()} cr, -8 Stability, -10 Standing, +10 Corruption).${seizedWorldNote} Immediate crisis triggered: ${crisisEvent.title}.`,
      };

      return {
        success: true,
        outcome: 'fail',
        triggeredCrisisEventId: crisisEvent.id,
        message: `Ratification collapsed for "${chosenDoc.title}" (-${chosenDoc.enactmentCostCredits.toLocaleString()} cr). Crisis: ${crisisEvent.title}!`,
        state: {
          ...state,
          credits: postCostCredits,
          factionRep: workingRep,
          politicalCorruption: nextCorruption,
          galactic_heat: nextHeat,
          pendingEventId: state.pendingEventId ?? crisisEvent.id,
          stats: {
            ...state.stats,
            morale: workingMorale,
          },
          actionsRemaining: state.actionsRemaining - 1,
          galacticState: {
            ...gState,
            galacticStability: workingStability,
            planetControlOverrides: nextOverrides,
            factionPowerBalance: nextPower,
            activeGalacticDecrees: workingDecrees,
            decreeCooldownUntilYear: failCooldownUntil,
            recentFailedDecreeYears: nextFailedYears,
          },
          chronicle: [failEntry, ...workingChronicle].slice(0, 120),
        },
      };
    }

    // Passed Ratification
    const effectivePowerShift = Math.max(directive.factionPowerShift, chosenDoc.hegemonyBoost);
    nextPower[state.factionId] = clamp(
      (nextPower[state.factionId] ?? 45) + effectivePowerShift,
      5,
      100
    );
    if (currentFaction) {
      for (const rivId of currentFaction.rivals) {
        if (typeof nextPower[rivId] === 'number') {
          nextPower[rivId] = clamp(
            nextPower[rivId] - Math.max(2, Math.round(effectivePowerShift * 0.55)),
            5,
            100
          );
        }
      }
    }

    const decreeRecord: GalacticDecreeRecord = {
      id: `decree_${state.currentYear}_${workingDecrees.length + 1}`,
      title: `${directive.title}: ${chosenDoc.title}`,
      kind: 'doctrine',
      doctrineId: chosenDoc.id,
      pillar: chosenDoc.pillar,
      loreReference: chosenDoc.loreReference,
      enactedYear: state.currentYear,
      enactedByTitle: currentJob?.title ?? 'Supreme Commander',
      factionId: state.factionId,
      rankTier: profile.rankTier,
      impactPct: profile.impactPct,
      summary: `${chosenDoc.summary} (${chosenDoc.loreReference})`,
      annualCreditModifier: chosenDoc.annualCreditModifier,
      annualHeatDelta: chosenDoc.annualHeatDelta,
      annualCorruptionDelta: chosenDoc.annualCorruptionDelta,
      annualStabilityDelta: chosenDoc.annualStabilityDelta,
      statBonus: chosenDoc.statBonus,
    };
    workingDecrees.unshift(decreeRecord);

    workingStability = clamp(workingStability + chosenDoc.stabilityShift, 0, 100);
    nextHeat = clamp(nextHeat + chosenDoc.heatDelta, 0, 100);
    nextCorruption = clamp(nextCorruption + chosenDoc.corruptionDelta, 0, 100);
    workingMorale = clamp(workingMorale + chosenDoc.moraleDelta, 0, 100);
    const repGain = clamp(Math.round(4 + effectivePowerShift * 0.45), 3, 14);
    workingRep[state.factionId] = clamp((workingRep[state.factionId] ?? 0) + repGain, -100, 100);
    const cooldownUntilYear = state.currentYear + 2;

    const postGalacticState: GalacticTimelineState = {
      ...gState,
      galacticStability: workingStability,
      planetControlOverrides: nextOverrides,
      factionPowerBalance: nextPower,
      activeGalacticDecrees: workingDecrees.slice(0, 20),
      decreeCooldownUntilYear: cooldownUntilYear,
    };
    const postCabinet = buildDoctrineCabinetSummary(
      { ...state, galactic_heat: nextHeat, politicalCorruption: nextCorruption },
      postGalacticState,
      profile.effectiveAuthorityTier
    );

    let pyrrhicEventId: string | undefined;
    let pyrrhicNote = '';
    if (
      postCabinet.scrutinyScore >= 60 ||
      (postCabinet.scrutinyScore >= 42 && rng() * 100 < chosenDoc.rivalRetaliationChance)
    ) {
      const pyrrhicEvent = buildDoctrineCrisisEvent({
        theme: chosenDoc.crisisTheme,
        mode: 'pyrrhic_scrutiny',
        doctrineTitle: chosenDoc.title,
        factionId: state.factionId,
        factionName: facName,
        eraId: state.eraId,
        year: state.currentYear,
      });
      PROCEDURAL_EVENT_REGISTRY.set(pyrrhicEvent.id, pyrrhicEvent);
      pyrrhicEventId = pyrrhicEvent.id;
      pyrrhicNote = ` Extreme Regime Scrutiny (${postCabinet.scrutinyScore}/100) triggered immediate opposition: ${pyrrhicEvent.title}!`;
    }

    const fiscalText =
      chosenDoc.annualCreditModifier >= 0
        ? `+${chosenDoc.annualCreditModifier.toLocaleString()} cr/yr revenue`
        : `${chosenDoc.annualCreditModifier.toLocaleString()} cr/yr fleet/ministry upkeep`;
    const swapText = swappedTitle ? ` Replaced "${swappedTitle}".` : '';

    const okEntry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_dec_ok', state.currentYear, workingChronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `Decree Ratified: ${chosenDoc.title}`,
      body: `[${DOCTRINE_PILLAR_LABELS[chosenDoc.pillar]} · ${chosenDoc.ratificationOdds}% Odds] Ratified for ${chosenDoc.enactmentCostCredits.toLocaleString()} cr (${fiscalText}, +${effectivePowerShift}% Hegemony, Cabinet ${postCabinet.occupiedSlots}/${postCabinet.maxSlots}).${swapText}${pyrrhicNote}`,
    };

    const nextStats = { ...state.stats, morale: workingMorale };
    if (directive.primaryStat === 'forceLevel') {
      nextStats.intellect = clamp(nextStats.intellect + 2, 0, 100);
    } else {
      nextStats[directive.primaryStat] = clamp(nextStats[directive.primaryStat] + 2, 0, 100);
    }

    return {
      success: true,
      outcome: 'success',
      triggeredCrisisEventId: pyrrhicEventId,
      message: `Ratified "${chosenDoc.title}" (${fiscalText}).${swapText}${pyrrhicNote ? ' Regime Scrutiny sparked a Crisis!' : ''}`,
      state: {
        ...state,
        credits: postCostCredits,
        factionRep: workingRep,
        politicalCorruption: nextCorruption,
        galactic_heat: nextHeat,
        promotionMerit: clamp((state.promotionMerit ?? 0) + 18, 0, 100),
        pendingEventId: state.pendingEventId ?? pyrrhicEventId ?? null,
        stats: nextStats,
        actionsRemaining: state.actionsRemaining - 1,
        galacticState: postGalacticState,
        chronicle: [okEntry, ...workingChronicle].slice(0, 120),
      },
    };
  }

  // Standard & High-Tier Directives
  if (!succeeded) {
    const minorLoss = Math.round(directive.costCredits);
    const nextCredits = state.credits - minorLoss;
    nextRep[state.factionId] = clamp(
      (nextRep[state.factionId] ?? 0) - (directive.minTier >= 7 ? 6 : 2),
      -100,
      100
    );
    const failEntry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_dir_fail', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'career',
      title: `Directive Stalled: ${directive.title}`,
      body: `[Tier ${profile.rankTier} · ${profile.impactPct}% Impact] Fierce opposition from rival sector commanders stalled "${directive.title}" (${directive.loreReference}).`,
    };
    return {
      success: true,
      outcome: 'fail',
      message: `${directive.title} met heavy resistance and stalled (-${minorLoss.toLocaleString()} cr).`,
      state: {
        ...state,
        credits: nextCredits,
        factionRep: nextRep,
        promotionMerit: clamp((state.promotionMerit ?? 0) + 5, 0, 100),
        stats: {
          ...state.stats,
          morale: clamp(state.stats.morale - 4, 0, 100),
          [directive.primaryStat === 'forceLevel' ? 'intellect' : directive.primaryStat]: clamp(
            state.stats[
              directive.primaryStat === 'forceLevel' ? 'intellect' : directive.primaryStat
            ] + 1,
            0,
            100
          ),
        },
        actionsRemaining: state.actionsRemaining - 1,
        galacticState: gState,
        chronicle: [failEntry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  // Success path: apply tier-scaled galactic impact
  let effectivePowerShift = directive.factionPowerShift;
  nextPower[state.factionId] = clamp(
    (nextPower[state.factionId] ?? 45) + effectivePowerShift,
    5,
    100
  );
  // Reduce rival faction power proportionally at Tier 5+
  if (profile.effectiveAuthorityTier >= 5 && currentFaction) {
    for (const rivId of currentFaction.rivals) {
      if (typeof nextPower[rivId] === 'number') {
        const rivPenalty =
          directiveId === 'black_ops_sabotage'
            ? 15
            : Math.max(2, Math.round(effectivePowerShift * 0.65));
        nextPower[rivId] = clamp(nextPower[rivId] - rivPenalty, 5, 100);
      }
    }
  }

  let extraNarrative = '';
  let nextCorruption = state.politicalCorruption ?? 0;
  let nextHeat = state.galactic_heat ?? 0;
  let nextStability = gState.galacticStability;
  let nextOwnedUniqueGear = [...(state.ownedUniqueGear ?? [])];

  if (directiveId === 'annex_planet') {
    const chosenTarget = selectTargetPlanetForAnnexation(
      state,
      catalog,
      options?.targetPlanetId ?? directive.targetPlanetId ?? undefined
    );
    nextOverrides[chosenTarget.planetId] = state.factionId;
    extraNarrative = ` Planetary sovereignty of ${chosenTarget.planetName} has flipped to ${facName}!`;
    nextStability = clamp(nextStability + 4, 0, 100);
  } else if (directiveId === 'establish_academy') {
    const currentPlanet =
      catalog.planets.find((p) => p.id === state.currentPlanetId) ?? catalog.planets[0];
    const academyDecree: GalacticDecreeRecord = {
      id: `decree_acad_${state.currentYear}_${nextDecrees.length + 1}`,
      title: `${tpl.academyTitle} (${currentPlanet?.name ?? 'Capital World'})`,
      kind: 'institution',
      loreReference: directive.loreReference,
      enactedYear: state.currentYear,
      enactedByTitle: currentJob?.title ?? 'Director',
      factionId: state.factionId,
      rankTier: profile.rankTier,
      impactPct: profile.impactPct,
      summary: `Endowed on ${currentPlanet?.name ?? 'your world'} (${directive.loreReference}).`,
      annualCreditModifier: Math.max(1200, Math.round((currentJob?.salary ?? 8000) * 0.14)),
      statBonus: { intellect: 3, charisma: 2, morale: 4 },
    };
    nextDecrees.unshift(academyDecree);
    extraNarrative = ` Founded permanent institution on ${currentPlanet?.name ?? 'Capital'} (+${academyDecree.annualCreditModifier.toLocaleString()} cr/yr endowment)!`;
    nextStability = clamp(nextStability + 5, 0, 100);
  } else if (directiveId === 'black_ops_sabotage') {
    // Also reduce any other non-allied faction power in the active balance
    for (const fid of Object.keys(nextPower)) {
      if (fid !== state.factionId) {
        nextPower[fid] = clamp(nextPower[fid] - 10, 5, 100);
      }
    }
    extraNarrative = ` Covert operation crippled rival faction hegemony across the sector (-15% Rival Power)!`;
  } else if (directiveId === 'theater_offensive') {
    const captured: string[] = [];
    for (const p of catalog.planets) {
      if (captured.length >= 3) break;
      if (getEffectivePlanetController(state, p.id, catalog) !== state.factionId) {
        nextOverrides[p.id] = state.factionId;
        captured.push(p.name);
      }
    }
    if (captured.length > 0) {
      extraNarrative = ` Multi-system offensive brought ${captured.join(', ')} under ${facName} control!`;
    }
    nextStability = clamp(nextStability + 7, 0, 100);
  } else if (directiveId === 'purge_high_command') {
    nextCorruption = 0;
    nextHeat = 0;
    nextStability = clamp(nextStability + 10, 0, 100);
    extraNarrative = ` Purged rival saboteurs, resetting Scandal Risk and Galactic Heat to 0%!`;
  } else if (directiveId === 'commission_superproject') {
    const annualTribute = Math.max(12000, Math.round((currentJob?.salary ?? 25000) * 0.45));
    const superDecree: GalacticDecreeRecord = {
      id: `decree_super_${state.currentYear}_${nextDecrees.length + 1}`,
      title: tpl.superprojectTitle,
      kind: 'institution',
      loreReference: tpl.superprojectLore,
      enactedYear: state.currentYear,
      enactedByTitle: currentJob?.title ?? 'Supreme Sovereign',
      factionId: state.factionId,
      rankTier: profile.rankTier,
      impactPct: profile.impactPct,
      summary: `${tpl.superprojectSub} (${tpl.superprojectLore})`,
      annualCreditModifier: annualTribute,
      statBonus: { intellect: 5, combat: 5, charisma: 5, morale: 12 },
    };
    nextDecrees.unshift(superDecree);

    const superItemId = `superproject_${profile.trackCategory}_${state.eraId}`;
    if (!nextOwnedUniqueGear.some((g) => g.itemId === superItemId)) {
      const newGear: UnlockedMilestoneItem = {
        milestoneId: `ms_${superItemId}`,
        path:
          profile.trackCategory === 'political'
            ? 'political'
            : profile.trackCategory === 'force'
              ? 'force'
              : 'military',
        rewardType: 'estate_charter',
        itemId: superItemId,
        itemName: tpl.superprojectItemName,
        itemDescription: `${tpl.superprojectSub} (${tpl.superprojectLore})`,
        annualStipend: 4500,
        passiveBonus: {
          type: 'all_checks',
          value: 10,
          summary: '+10 to all Galactic Command & Stat Checks from Sovereign Superproject',
        },
        unlockedYear: state.currentYear,
        unlockedJobTitle: currentJob?.title ?? 'Supreme Sovereign',
      };
      nextOwnedUniqueGear = [newGear, ...nextOwnedUniqueGear];
    }

    const superLore: LoreEntry = {
      id: `lore_super_${state.currentYear}_${nextLoreLog.length + 1}`,
      title: `${tpl.superprojectTitle} (${formatYear(state.currentYear)})`,
      category: 'galactic_society',
      subtitle: `${tpl.superprojectLore} · Commissioned by ${state.name}`,
      eraIds: [state.eraId],
      factionIds: [state.factionId],
      summary: `${state.name} (${currentJob?.title ?? 'Supreme Leader'}) commissioned ${tpl.superprojectItemName}, reshaping galactic power balance (+${effectivePowerShift}% Hegemony).`,
      body: `Drawing upon the deep treasuries and shipyards of ${facName}, ${state.name} completed ${tpl.superprojectTitle}. The mega-project permanently shifted galactic hegemony and established an annual sovereign tribute of ${annualTribute.toLocaleString()} credits.`,
      keyFigures: [state.name],
    };
    nextLoreLog.unshift(superLore);
    extraNarrative = ` Commissioned "${tpl.superprojectItemName}" (+${annualTribute.toLocaleString()} cr/yr tribute & +10 All Checks)!`;
    nextStability = clamp(nextStability + 10, 0, 100);
  }

  const meritEarned =
    directiveId === 'special_assignment'
      ? 25
      : directive.minTier >= 5
        ? 25
        : 18;
  const repDelta = clamp(Math.round(4 + effectivePowerShift * 0.75), 4, 22);
  nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + repDelta, -100, 100);
  const netCredits = state.credits - directive.costCredits + directive.rewardCredits;
  const statGain = directive.minTier >= 7 ? 4 : directive.minTier >= 5 ? 3 : 2;

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_dir_ok', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: directive.minTier >= 7 ? 'milestone' : 'career',
    title: `${directive.title} (${profile.impactPct}% Galactic Impact)`,
    body: `[Tier ${profile.rankTier} · ${directive.loreReference}] ${directive.subtitle}${extraNarrative} ${facName} Hegemony +${effectivePowerShift}%, Standing +${repDelta}, Promotion Merit +${meritEarned}, Net +${(directive.rewardCredits - directive.costCredits).toLocaleString()} cr.`,
  };

  const nextStats = { ...state.stats };
  if (directive.primaryStat === 'forceLevel') {
    nextStats.intellect = clamp(nextStats.intellect + statGain, 0, 100);
  } else {
    nextStats[directive.primaryStat] = clamp(
      nextStats[directive.primaryStat] + statGain,
      0,
      100
    );
  }
  nextStats.morale = clamp(nextStats.morale + (directive.minTier >= 5 ? 6 : 3), 0, 100);

  return {
    success: true,
    outcome: 'success',
    message: `${directive.title} succeeded!${extraNarrative} (${facName} Hegemony +${effectivePowerShift}%, +${meritEarned} Merit, +${directive.rewardCredits.toLocaleString()} cr)`,
    state: {
      ...state,
      credits: netCredits,
      peakCredits: Math.max(state.peakCredits, netCredits),
      factionRep: nextRep,
      politicalCorruption: nextCorruption,
      galactic_heat: nextHeat,
      promotionMerit: clamp((state.promotionMerit ?? 0) + meritEarned, 0, 100),
      ownedUniqueGear: nextOwnedUniqueGear,
      forceLevel:
        directive.primaryStat === 'forceLevel' && state.forceSensitive
          ? clamp(state.forceLevel + statGain, 0, 100)
          : state.forceLevel,
      stats: nextStats,
      actionsRemaining: state.actionsRemaining - 1,
      galacticState: {
        ...gState,
        galacticStability: nextStability,
        planetControlOverrides: nextOverrides,
        factionPowerBalance: nextPower,
        activeGalacticDecrees: nextDecrees.slice(0, 20),
        proceduralLoreLog: nextLoreLog.slice(0, 20),
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

/**
 * Generates High-Tier Era Transition choices:
 * - At Rank Tier 6+ (all factions & eras): "Faction Preservation / Survival" so officers
 *   (e.g., Imperial Commodores, Generals, Jedi Masters, Moffs) can help their faction survive
 *   instead of dissolving, keeping their current rank & tenure so they can promote up to Tier 12+.
 * - Strictly at Rank Tier 12+: "Claim Sovereign Throne / Timeline Divergence" so supreme leaders
 *   can rewrite galactic history and ascend as Tier 15 Emperor / Supreme Sovereign.
 */
export function getHighTierTransitionChoices(
  transition: EraTransition,
  state: CharacterState,
  catalog: GameCatalog
): TransitionChoice[] {
  const profile = getTierAuthorityProfile(state, catalog);
  if (profile.rankTier < 6) {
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
      outcome_text: `As ${roleLabel} (Tier ${profile.rankTier}), you shore up ${facName}'s emergency command grid—preventing systemic collapse and holding your current post so you can keep climbing toward Tier 12+ Sovereignty.`,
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
      outcome_text: `Executing emergency protocols as ${roleLabel} (Tier ${profile.rankTier}), you sever the inhibitor-chip broadcast across your sector and keep ${facName} intact rather than letting it dissolve. You retain your rank and can promote toward Tier 12+ to claim Supreme Sovereignty.`,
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
      outcome_text: `Acting swiftly as ${roleLabel} (Tier ${profile.rankTier}), you isolate the Mustafar deactivation override and keep Separatist droid armies operational—saving the Confederacy from dissolution while keeping your rank to advance toward Tier 12+ leadership.`,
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
      outcome_text: `As ${roleLabel} (Tier ${profile.rankTier}), you secure Imperial hypercomm relays, stabilize sector moffs and fleet formations, and keep the Galactic Empire intact instead of fragmenting or dissolving. You remain at your current rank (${roleLabel}) with full career progression open up to Tier 12+ to later claim the Imperial Throne.`,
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
      outcome_text: `Wielding your Tier ${profile.rankTier} authority as ${roleLabel}, you rally ${facName}'s loyal fleets and governors to hold your sectors intact and survive ${transition.title} without dissolving. You keep your exact rank and tenure, and can climb through your faction ladder to Tier 12+ to later claim the Emperor / Supreme Sovereign throne.`,
      isFactionPreservation: true,
      minRankTier: 6,
    };
  }

  // Sub-Tier-12 officers (Tier 6-11) can ONLY preserve their faction—never claim Emperor / Supreme Sovereign!
  if (profile.rankTier < 12) {
    return [preservationChoice];
  }

  // Tier 12+ Supreme Leaders ALSO unlock the Sovereign Throne / Timeline Divergence override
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
      minRankTier: 12,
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
      minRankTier: 12,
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
      minRankTier: 12,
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
      minRankTier: 12,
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
      minRankTier: 12,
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
      minRankTier: 12,
    };
  }

  return [divergenceChoice, preservationChoice];
}

/**
 * Advances the procedural galactic timeline state by 1 year during `ageUpYear`:
 * - Pays annual stipends from enacted Supreme Galactic Decrees
 * - Applies tier-scaled passive faction hegemony drift (Tier 1-2 = 0, Tier 7-10 = +2..+4/yr)
 * - In divergent timelines (or when holding Tier 7+ office), generates dynamic Canon/Legends
 *   World-State Dispatches and planetary front updates.
 */
export function stepProceduralGalacticYear(
  state: CharacterState,
  catalog: GameCatalog,
  nextYear: number,
  nextAge: number,
  rng: RngFn = Math.random
): {
  galacticState: GalacticTimelineState;
  decreeStipendTotal: number;
  decreeRevenue: number;
  decreeUpkeep: number;
  annualHeatDelta: number;
  annualCorruptionDelta: number;
  annualStabilityDelta: number;
  triggeredAnnualCrisisEventId?: string;
  dispatchEntries: ChronicleEntry[];
} {
  const gState = ensureGalacticTimelineState(state, catalog);
  const profile = getTierAuthorityProfile(state, catalog);
  const nextPower = { ...gState.factionPowerBalance };
  const nextOverrides = { ...gState.planetControlOverrides };
  const nextLoreLog = [...gState.proceduralLoreLog];
  const dispatchEntries: ChronicleEntry[] = [];

  // 1. Signed Cabinet fiscal & political ripples from active Doctrines & Institutions
  const cabinet = buildDoctrineCabinetSummary(state, gState, profile.effectiveAuthorityTier);
  const synFric = evaluateCabinetSynergiesAndFrictions(cabinet.activeDoctrines);

  const decreeRevenue = state.prison ? 0 : cabinet.netAnnualRevenue;
  const decreeUpkeep = state.prison ? 0 : cabinet.netAnnualUpkeep;
  const decreeStipendTotal = decreeRevenue - decreeUpkeep;
  const annualHeatDelta = state.prison ? 0 : cabinet.netAnnualHeatDelta;
  const annualCorruptionDelta = state.prison ? 0 : cabinet.netAnnualCorruptionDelta;
  const annualStabilityDelta = state.prison ? 0 : cabinet.netAnnualStabilityDelta;

  if (!state.prison && synFric.rivalSuppressionPerYear > 0) {
    for (const fid of Object.keys(nextPower)) {
      if (fid !== state.factionId) {
        nextPower[fid] = clamp(nextPower[fid] - synFric.rivalSuppressionPerYear, 5, 100);
      }
    }
  }

  // 2. Tier-scaled annual faction hegemony influence across all 20 tiers:
  // Tiers 1-2: 0; Tiers 3-4: +1; Tiers 5-7: +2; Tiers 8-11: +3; Tiers 12-15: +4; Tiers 16-18: +5; Tiers 19-20: +6
  const annualTierDrift =
    profile.effectiveAuthorityTier >= 19
      ? 6
      : profile.effectiveAuthorityTier >= 16
        ? 5
        : profile.effectiveAuthorityTier >= 12
          ? 4
          : profile.effectiveAuthorityTier >= 8
            ? 3
            : profile.effectiveAuthorityTier >= 5
              ? 2
              : profile.effectiveAuthorityTier >= 3
                ? 1
                : 0;

  if (annualTierDrift > 0 && !state.prison) {
    nextPower[state.factionId] = clamp(
      (nextPower[state.factionId] ?? 45) + annualTierDrift,
      5,
      100
    );
  }

  const nextStability = clamp(gState.galacticStability + annualStabilityDelta, 0, 100);

  // 3. Annual Regime Scrutiny Governance Audit Crisis check
  let triggeredAnnualCrisisEventId: string | undefined;
  if (
    !state.prison &&
    cabinet.activeDoctrines.length > 0 &&
    cabinet.scrutinyScore >= 68 &&
    rng() < (cabinet.scrutinyScore >= 82 ? 0.45 : 0.25)
  ) {
    const newestDoc = cabinet.activeDoctrines[0];
    const pillar = inferDecreePillar(newestDoc);
    const themeByPillar: Record<typeof pillar, DoctrineCrisisTheme> = {
      martial: 'rival_offensive',
      commerce: 'tax_revolt',
      orthodoxy: 'senate_coup',
      shadow: 'ethics_leak',
      civic: 'ministry_deadlock',
    };
    const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
    const auditEvent = buildDoctrineCrisisEvent({
      theme: themeByPillar[pillar],
      mode: 'annual_audit',
      doctrineTitle: newestDoc.title,
      factionId: state.factionId,
      factionName: currentFaction?.shortName ?? state.factionId,
      eraId: state.eraId,
      year: nextYear,
    });
    PROCEDURAL_EVENT_REGISTRY.set(auditEvent.id, auditEvent);
    triggeredAnnualCrisisEventId = auditEvent.id;
  }

  // 4. Procedural World-State Dispatches in Divergent Timelines or at Tier 7+ Command
  const alt = gState.activeAlternateEra;
  if (
    (gState.timelineMode === 'divergent' && alt) ||
    profile.effectiveAuthorityTier >= 7
  ) {
    const yearOffset = Math.abs(nextYear - (alt?.divergedYear ?? 0));
    if (yearOffset > 0 && yearOffset % 2 === 0 && rng() < 0.75) {
      const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
      const facName = currentFaction?.shortName ?? state.factionId;
      const planet =
        catalog.planets[(Math.abs(nextYear) + nextAge) % Math.max(1, catalog.planets.length)];

      if (planet && profile.effectiveAuthorityTier >= 7 && rng() < 0.5) {
        nextOverrides[planet.id] = state.factionId;
        dispatchEntries.push({
          id: `proc_disp_${nextYear}_${nextAge}`,
          year: nextYear,
          age: nextAge,
          type: 'faction',
          title: `Galactic Front Dispatch: ${planet.name} Realigned`,
          body: `[${alt ? alt.name : 'High Command Dispatch'} · Tier ${profile.rankTier} Authority] Under your strategic doctrine, ${planet.name} (${planet.region}) formally aligned with ${facName} as defenses fortified against the ${alt?.crisisVector ?? 'sector crisis'}.`,
        });
      } else {
        const crisisName =
          alt?.crisisVector ??
          PROCEDURAL_CRISIS_VECTORS[Math.abs(nextYear) % PROCEDURAL_CRISIS_VECTORS.length];
        dispatchEntries.push({
          id: `proc_disp_${nextYear}_${nextAge}`,
          year: nextYear,
          age: nextAge,
          type: 'faction',
          title: `HoloNet Strategic Chronicle — ${alt ? alt.shortName : facName}`,
          body: `[Canon/Legends Procedural Lore] Fleet intelligence reports shifting hyperlane activity tied to the ${crisisName}. Your Tier ${profile.rankTier} authority (${profile.impactPct}% Galactic Impact) keeps ${facName} Hegemony at ${nextPower[state.factionId] ?? 50}%.`,
        });
      }
    }
  }

  return {
    galacticState: {
      ...gState,
      galacticStability: nextStability,
      planetControlOverrides: nextOverrides,
      factionPowerBalance: nextPower,
      proceduralLoreLog: nextLoreLog,
    },
    decreeStipendTotal,
    decreeRevenue,
    decreeUpkeep,
    annualHeatDelta,
    annualCorruptionDelta,
    annualStabilityDelta,
    triggeredAnnualCrisisEventId,
    dispatchEntries,
  };
}

/**
 * DivergenceEngine: Checks if high-tier characters (Chancellor, Supreme General, etc.)
 * meet specific stat thresholds for unconventional choices, allowing them to force historical
 * timeline branches that would otherwise be predetermined.
 */
export function evaluateDivergenceEngine(
  state: CharacterState,
  transition: EraTransition,
  catalog: GameCatalog
): DivergenceEngineEvaluation {
  const profile = getTierAuthorityProfile(state, catalog);
  const currentJob = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  const rankTitle = currentJob?.title ?? `Tier ${profile.rankTier} Commander`;
  const reasons: string[] = [];

  if (profile.rankTier < 12) {
    reasons.push(
      profile.rankTier >= 6
        ? `Claiming the Emperor / Supreme Sovereign throne requires Rank Tier 12+ (Current: Tier ${profile.rankTier}). Faction Preservation is available at Tier 6+ to prevent collapse while you promote to Tier 12+.`
        : `Requires Rank Tier 12+ to claim Sovereign Timeline Divergence (Current: Tier ${profile.rankTier}). Tier 6+ unlocks Faction Preservation.`
    );
    return {
      isEligibleForDivergence: false,
      effectiveAuthorityTier: profile.effectiveAuthorityTier,
      rankTitle,
      unconventionalChoicesCount: 0,
      statRequirementSummary:
        'Requires Tier 12+ Sovereign Rank & High Command Stats (Intellect/Combat/Charisma 65+)',
      forcedBranchAvailable: false,
      reasons,
      divergenceChoices: [],
    };
  }

  const intellect = state.stats.intellect;
  const combat = state.stats.combat;
  const charisma = state.stats.charisma;
  const forceLevel = state.forceSensitive ? state.forceLevel : 0;
  const factionRep = state.factionRep[state.factionId] ?? 0;

  const hasStatThreshold =
    intellect >= 65 || combat >= 65 || charisma >= 65 || forceLevel >= 65;
  const hasRepThreshold = factionRep >= 35;

  if (!hasStatThreshold) {
    reasons.push(
      `Requires at least one primary stat (Intellect, Combat, Charisma, or Force) at 65+. (Current: INT ${intellect}, CBM ${combat}, CHR ${charisma})`
    );
  }
  if (!hasRepThreshold) {
    reasons.push(`Requires faction standing 35+. (Current: ${factionRep})`);
  }

  const choices = getHighTierTransitionChoices(transition, state, catalog).filter(
    (c) => Boolean(c.isTimelineDivergence)
  );
  const isEligibleForDivergence = reasons.length === 0 && choices.length > 0;

  return {
    isEligibleForDivergence,
    effectiveAuthorityTier: profile.effectiveAuthorityTier,
    rankTitle,
    unconventionalChoicesCount: choices.length,
    statRequirementSummary: `Tier ${profile.rankTier} Command Standing (INT ${intellect}/65, CBM ${combat}/65, CHR ${charisma}/65, Rep ${factionRep}/35)`,
    forcedBranchAvailable: isEligibleForDivergence,
    reasons,
    divergenceChoices: isEligibleForDivergence ? choices : [],
  };
}

/**
 * Tier 13-20 Mythic & Transcendent Sovereign Powers:
 * Exclusive apex directives scaling from Tier XIII through Tier XX Eternal Cosmic Sovereign.
 */
export function getMythicSovereignActions(
  state: CharacterState,
  catalog: GameCatalog
): MythicSovereignActionOption[] {
  const profile = getTierAuthorityProfile(state, catalog);
  const rankTier = profile.rankTier;
  const used = new Set(state.mythicActionsUsedThisYear ?? []);
  const hasLivingChild = state.relationships.some((r) => Boolean(r.isChild));

  return [
    {
      id: 'multi_system_concord',
      title: 'Multi-System Sector Concord',
      subtitle: 'Realign two contested star systems simultaneously under your sovereign charter and stabilize hyperlane tariffs.',
      minTier: 13,
      tierRoman: 'XIII',
      costCredits: 9000,
      unlocked: rankTier >= 13,
      usedThisYear: used.has('multi_system_concord'),
      lockReason: rankTier >= 13 ? null : `Unlocks at Rank Tier XIII (Current: Tier ${rankTier})`,
      rewardSummary: 'Flips 2 systems · +14% Hegemony · +10 Stability · +16,000 cr tariff dividend',
    },
    {
      id: 'dynastic_heir_investiture',
      title: 'Dynastic Heir Investiture',
      subtitle: 'Appoint your child or foundling heir directly to High Office, securing a Tier V career head-start for the next generation.',
      minTier: 14,
      tierRoman: 'XIV',
      costCredits: 12000,
      unlocked: rankTier >= 14 && hasLivingChild,
      usedThisYear: used.has('dynastic_heir_investiture'),
      lockReason:
        rankTier < 14
          ? `Unlocks at Rank Tier XIV (Current: Tier ${rankTier})`
          : !hasLivingChild
            ? 'Requires a living child or adopted foundling heir'
            : null,
      rewardSummary: 'Grants Heir Tier V Head-Start · +20 Heir Bond · +6 Charisma · +5 Intellect',
    },
    {
      id: 'galactic_armada_mobilization',
      title: 'Galactic Armada Mobilization',
      subtitle: 'Issue a galaxy-wide transcendent mobilization order—breaking active sector sieges and cementing mythic sovereignty.',
      minTier: 15,
      tierRoman: 'XV',
      costCredits: 18000,
      unlocked: rankTier >= 15,
      usedThisYear: used.has('galactic_armada_mobilization'),
      lockReason: rankTier >= 15 ? null : `Unlocks at Rank Tier XV (Current: Tier ${rankTier})`,
      rewardSummary: 'Clears Active Sieges · +18% Hegemony · +15 Stability · Mythic Regalia & +30,000 cr war chest',
    },
    {
      id: 'oversector_vassal_tribute',
      title: 'Oversector Vassal Tribute Sweep',
      subtitle: 'Subjugate two frontier systems into binding vassalage and collect sovereign tribute across every loyal hyperlane.',
      minTier: 16,
      tierRoman: 'XVI',
      costCredits: 15000,
      unlocked: rankTier >= 16,
      usedThisYear: used.has('oversector_vassal_tribute'),
      lockReason: rankTier >= 16 ? null : `Unlocks at Rank Tier XVI (Current: Tier ${rankTier})`,
      rewardSummary: 'Flips 2 systems · +12% Hegemony · +28,000 cr tribute · +4 Int & Charisma',
    },
    {
      id: 'superweapon_orbital_deterrence',
      title: 'Orbital Superweapon Deterrence',
      subtitle: 'Deploy sector-scale superweapon battle-stations to liquidate active sieges and sap rival coalition strength.',
      minTier: 17,
      tierRoman: 'XVII',
      costCredits: 24000,
      unlocked: rankTier >= 17,
      usedThisYear: used.has('superweapon_orbital_deterrence'),
      lockReason: rankTier >= 17 ? null : `Unlocks at Rank Tier XVII (Current: Tier ${rankTier})`,
      rewardSummary: 'Clears Active Sieges · +15% Hegemony (-10% Top Rival) · +8 Stability · +4 Combat',
    },
    {
      id: 'galactic_force_conclave',
      title: 'Galactic Force & Command Conclave',
      subtitle: 'Convene every Force Master, Grand Moff, and Syndicate Boss to purge galactic heat, corruption, and instability.',
      minTier: 19,
      tierRoman: 'XIX',
      costCredits: 22000,
      unlocked: rankTier >= 19,
      usedThisYear: used.has('galactic_force_conclave'),
      lockReason: rankTier >= 19 ? null : `Unlocks at Rank Tier XIX (Current: Tier ${rankTier})`,
      rewardSummary: '+12 Stability · +12% Hegemony · -20 Heat · -16 Corrupt · +5 Cha/Int/Morale',
    },
    {
      id: 'transcendent_eternal_pax',
      title: 'Proclaim Eternal Cosmic Pax',
      subtitle: 'Crown the Tier XX pinnacle of all Star Wars eras—conferring Cosmic Regalia and Tier XII automatic heir investiture.',
      minTier: 20,
      tierRoman: 'XX',
      costCredits: 30000,
      unlocked: rankTier >= 20,
      usedThisYear: used.has('transcendent_eternal_pax'),
      lockReason: rankTier >= 20 ? null : `Unlocks at Rank Tier XX (Current: Tier ${rankTier})`,
      rewardSummary: 'Heir Tier XII Auto-Investiture · Cosmic Regalia (+15%) · +20% Hegemony · +18 Stability',
    },
  ];
}

export function executeMythicSovereignAction(
  state: CharacterState,
  actionId: MythicSovereignActionId,
  catalog: GameCatalog,
  _rng: RngFn = Math.random
): GalacticDirectiveResult {
  if (!state.alive) {
    return { state, success: false, outcome: 'blocked', message: 'Deceased characters cannot issue mythic decrees.' };
  }
  if (state.actionsRemaining <= 0) {
    return { state, success: false, outcome: 'blocked', message: 'No actions remaining this year. Age up to issue new mythic orders.' };
  }
  const option = getMythicSovereignActions(state, catalog).find((a) => a.id === actionId);
  if (!option) {
    return { state, success: false, outcome: 'blocked', message: 'Unknown Mythic Sovereign action.' };
  }
  if (!option.unlocked) {
    return { state, success: false, outcome: 'blocked', message: option.lockReason ?? 'Locked.' };
  }
  if (option.usedThisYear) {
    return { state, success: false, outcome: 'blocked', message: `${option.title} was already enacted this year.` };
  }
  if (state.credits < option.costCredits) {
    return { state, success: false, outcome: 'blocked', message: `Requires ${option.costCredits.toLocaleString()} cr.` };
  }

  const gState = ensureGalacticTimelineState(state, catalog);
  const nextOverrides = { ...gState.planetControlOverrides };
  const nextPower = { ...gState.factionPowerBalance };
  const nextUsed = Array.from(new Set([...(state.mythicActionsUsedThisYear ?? []), actionId]));
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const facName = currentFaction?.name ?? state.factionId;

  if (actionId === 'multi_system_concord') {
    const flipped: string[] = [];
    for (const p of catalog.planets) {
      if (flipped.length >= 2) break;
      if (getEffectivePlanetController(state, p.id, catalog) !== state.factionId) {
        nextOverrides[p.id] = state.factionId;
        flipped.push(p.name);
      }
    }
    nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 65) + 14, 10, 100);
    const nextCredits = state.credits - option.costCredits + 16000;
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_mythic_concord', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: 'Tier XIII Concord: Multi-System Sector Treaty',
      body: `Wielding Tier XIII authority, you brought ${flipped.length > 0 ? flipped.join(' and ') : 'border trade hubs'} into the ${facName} concord (+14% Hegemony, +10 Stability, +7,000 net cr).`,
    };
    return {
      success: true,
      outcome: 'success',
      message: `Sector Concord ratified! ${flipped.length > 0 ? `Aligned ${flipped.join(' & ')}.` : 'Border sectors stabilized.'}`,
      state: {
        ...state,
        credits: nextCredits,
        peakCredits: Math.max(state.peakCredits, nextCredits),
        actionsRemaining: state.actionsRemaining - 1,
        mythicActionsUsedThisYear: nextUsed,
        stats: {
          ...state.stats,
          charisma: clamp(state.stats.charisma + 4, 0, 100),
          morale: clamp(state.stats.morale + 8, 0, 100),
        },
        galacticState: {
          ...gState,
          galacticStability: clamp(gState.galacticStability + 10, 0, 100),
          planetControlOverrides: nextOverrides,
          factionPowerBalance: nextPower,
        },
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  if (actionId === 'dynastic_heir_investiture') {
    const nextRelationships = state.relationships.map((r) =>
      r.isChild ? { ...r, affinity: clamp(r.affinity + 20, 0, 100) } : r
    );
    const heir = nextRelationships.find((r) => Boolean(r.isChild));
    const nextCredits = state.credits - option.costCredits;
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_mythic_heir', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: 'Tier XIV Decree: Dynastic Heir Investiture',
      body: `You formally invested ${heir?.name ?? 'your heir'} into ${facName} High Command, guaranteeing Tier V career eligibility when passing the torch.`,
    };
    return {
      success: true,
      outcome: 'success',
      message: `${heir?.name ?? 'Your heir'} invested into High Office (Tier V Dynasty Head-Start unlocked)!`,
      state: {
        ...state,
        credits: nextCredits,
        actionsRemaining: state.actionsRemaining - 1,
        mythicActionsUsedThisYear: nextUsed,
        heirAppointedTier: Math.max(state.heirAppointedTier ?? 0, 5),
        relationships: nextRelationships,
        stats: {
          ...state.stats,
          charisma: clamp(state.stats.charisma + 6, 0, 100),
          intellect: clamp(state.stats.intellect + 5, 0, 100),
          morale: clamp(state.stats.morale + 15, 0, 100),
        },
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  if (actionId === 'galactic_armada_mobilization') {
    nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 70) + 18, 10, 100);
    const resolvedSieges: CharacterState['activeSieges'] = [];
    const mythicRelicId = `mythic_sovereign_signet_${state.factionId}`;
    const hasRelic = (state.ownedUniqueGear ?? []).some((g) => g.itemId === mythicRelicId);
    const nextGear: UnlockedMilestoneItem[] = hasRelic
      ? [...(state.ownedUniqueGear ?? [])]
      : [
          ...(state.ownedUniqueGear ?? []),
          {
            milestoneId: 'mythic_tier_15_mobilization',
            path: 'political',
            rewardType: 'relic',
            itemId: mythicRelicId,
            itemName: `Tier XV Sovereign Armada Signet (${facName})`,
            itemDescription: 'Transcendent command seal conferring supreme fleet authority across every charted hyperlane.',
            annualStipend: 10000,
            passiveBonus: {
              type: 'all_checks',
              value: 10,
              summary: '+10% All Command & Sovereignty Checks',
            },
            unlockedYear: state.currentYear,
            unlockedJobTitle: catalog.jobs.find((j) => j.id === state.currentJobId)?.title ?? 'Galactic Sovereign',
          },
        ];
    const nextCredits = state.credits - option.costCredits + 30000;
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_mythic_armada', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: 'Tier XV Mandate: Galactic Armada Mobilization',
      body: `Your transcendent Tier XV mobilization rallied every loyal sector armada of ${facName}, lifting active sieges across the galaxy (+18% Hegemony, +15 Stability, +12,000 net cr).`,
    };
    return {
      success: true,
      outcome: 'success',
      message: `Galactic Armada Mobilization complete! Active sieges cleared and ${facName} hegemony surged +18%.`,
      state: {
        ...state,
        credits: nextCredits,
        peakCredits: Math.max(state.peakCredits, nextCredits),
        actionsRemaining: state.actionsRemaining - 1,
        mythicActionsUsedThisYear: nextUsed,
        activeSieges: resolvedSieges,
        ownedUniqueGear: nextGear,
        stats: {
          ...state.stats,
          combat: clamp(state.stats.combat + 5, 0, 100),
          charisma: clamp(state.stats.charisma + 5, 0, 100),
          morale: clamp(state.stats.morale + 15, 0, 100),
        },
        galacticState: {
          ...gState,
          galacticStability: clamp(gState.galacticStability + 15, 0, 100),
          factionPowerBalance: nextPower,
        },
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  if (actionId === 'oversector_vassal_tribute') {
    const flipped: string[] = [];
    for (const p of catalog.planets) {
      if (flipped.length >= 2) break;
      if (getEffectivePlanetController(state, p.id, catalog) !== state.factionId) {
        nextOverrides[p.id] = state.factionId;
        flipped.push(p.name);
      }
    }
    nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 70) + 12, 10, 100);
    const nextCredits = state.credits - option.costCredits + 28000;
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_mythic_vassal', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: 'Tier XVI Edict: Oversector Vassal Tribute Sweep',
      body: `Binding vassalage charters brought ${flipped.length > 0 ? flipped.join(' and ') : 'frontier sectors'} under ${facName} suzerainty (+12% Hegemony, +13,000 net cr).`,
    };
    return {
      success: true,
      outcome: 'success',
      message: `Oversector Vassal Tribute collected! ${flipped.length > 0 ? `Subjugated ${flipped.join(' & ')}.` : 'Tribute vaults filled.'}`,
      state: {
        ...state,
        credits: nextCredits,
        peakCredits: Math.max(state.peakCredits, nextCredits),
        actionsRemaining: state.actionsRemaining - 1,
        mythicActionsUsedThisYear: nextUsed,
        stats: {
          ...state.stats,
          intellect: clamp(state.stats.intellect + 4, 0, 100),
          charisma: clamp(state.stats.charisma + 4, 0, 100),
          morale: clamp(state.stats.morale + 8, 0, 100),
        },
        galacticState: {
          ...gState,
          galacticStability: clamp(gState.galacticStability + 6, 0, 100),
          planetControlOverrides: nextOverrides,
          factionPowerBalance: nextPower,
        },
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  if (actionId === 'superweapon_orbital_deterrence') {
    nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 75) + 15, 10, 100);
    const topRival = Object.entries(nextPower)
      .filter(([fid]) => fid !== state.factionId && fid !== 'independent_civilian')
      .sort((a, b) => b[1] - a[1])[0];
    if (topRival) {
      nextPower[topRival[0]] = clamp(topRival[1] - 10, 5, 100);
    }
    const nextCredits = state.credits - option.costCredits;
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_mythic_superweapon', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: 'Tier XVII Deterrence: Orbital Super-Array Active',
      body: `Superweapon orbital deterrence liquidated active sieges against ${facName} and drained rival coalition influence (+15% Hegemony, +8 Stability).`,
    };
    return {
      success: true,
      outcome: 'success',
      message: `Orbital Superweapon Deterrence online! Active sieges cleared and rival hegemony reduced.`,
      state: {
        ...state,
        credits: nextCredits,
        actionsRemaining: state.actionsRemaining - 1,
        mythicActionsUsedThisYear: nextUsed,
        activeSieges: [],
        stats: {
          ...state.stats,
          combat: clamp(state.stats.combat + 4, 0, 100),
          morale: clamp(state.stats.morale + 10, 0, 100),
        },
        galacticState: {
          ...gState,
          galacticStability: clamp(gState.galacticStability + 8, 0, 100),
          factionPowerBalance: nextPower,
        },
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  if (actionId === 'galactic_force_conclave') {
    nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 75) + 12, 10, 100);
    const nextCredits = state.credits - option.costCredits;
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_mythic_conclave', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: 'Tier XIX Summit: Galactic Force & Command Conclave',
      body: `Sages, Grand Admirals, and delegates pledged concord across ${facName} (+12 Stability, +12% Hegemony, -20 Heat, -16 Corruption).`,
    };
    return {
      success: true,
      outcome: 'success',
      message: `Galactic Force Conclave adjourned in unity (+12 Stability, -20 Heat, -16 Corruption)!`,
      state: {
        ...state,
        credits: nextCredits,
        actionsRemaining: state.actionsRemaining - 1,
        mythicActionsUsedThisYear: nextUsed,
        galactic_heat: clamp((state.galactic_heat ?? 0) - 20, 0, 100),
        politicalCorruption: clamp((state.politicalCorruption ?? 0) - 16, 0, 100),
        stats: {
          ...state.stats,
          charisma: clamp(state.stats.charisma + 5, 0, 100),
          intellect: clamp(state.stats.intellect + 5, 0, 100),
          morale: clamp(state.stats.morale + 12, 0, 100),
        },
        galacticState: {
          ...gState,
          galacticStability: clamp(gState.galacticStability + 12, 0, 100),
          factionPowerBalance: nextPower,
        },
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  // transcendent_eternal_pax (Tier 20)
  nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 80) + 20, 10, 100);
  const cosmicRelicId = `cosmic_eternal_regalia_${state.factionId}`;
  const hasCosmicRelic = (state.ownedUniqueGear ?? []).some((g) => g.itemId === cosmicRelicId);
  const nextGear: UnlockedMilestoneItem[] = hasCosmicRelic
    ? [...(state.ownedUniqueGear ?? [])]
    : [
        ...(state.ownedUniqueGear ?? []),
        {
          milestoneId: 'mythic_tier_20_eternal_pax',
          path: 'political',
          rewardType: 'relic',
          itemId: cosmicRelicId,
          itemName: `Tier XX Eternal Cosmic Regalia (${facName})`,
          itemDescription: 'Immortal crown-seal of Tier XX sovereignty conferring universal command authority across all 15 eras.',
          annualStipend: 18000,
          passiveBonus: {
            type: 'all_checks',
            value: 15,
            summary: '+15% All Command & Cosmic Sovereignty Checks',
          },
          unlockedYear: state.currentYear,
          unlockedJobTitle: catalog.jobs.find((j) => j.id === state.currentJobId)?.title ?? 'Eternal Cosmic Sovereign',
        },
      ];
  const nextCredits = state.credits - option.costCredits;
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_mythic_pax', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: 'Tier XX Proclamation: Eternal Cosmic Pax',
    body: `Ascending to the Tier XX pinnacle, you inaugurated an Eternal Galactic Pax for ${facName}—securing Tier XII heir investiture and Eternal Cosmic Regalia.`,
  };
  return {
    success: true,
    outcome: 'success',
    message: `Eternal Cosmic Pax proclaimed! Active sieges cleared, Tier XII heir investiture locked in, and ${facName} hegemony surged +20%.`,
    state: {
      ...state,
      credits: nextCredits,
      actionsRemaining: state.actionsRemaining - 1,
      mythicActionsUsedThisYear: nextUsed,
      heirAppointedTier: Math.max(state.heirAppointedTier ?? 0, 12),
      activeSieges: [],
      ownedUniqueGear: nextGear,
      stats: {
        ...state.stats,
        combat: clamp(state.stats.combat + 6, 0, 100),
        charisma: clamp(state.stats.charisma + 6, 0, 100),
        intellect: clamp(state.stats.intellect + 6, 0, 100),
        morale: clamp(state.stats.morale + 20, 0, 100),
      },
      galacticState: {
        ...gState,
        galacticStability: clamp(gState.galacticStability + 18, 0, 100),
        factionPowerBalance: nextPower,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

/**
 * Tier 18–20 Dynastic Succession Laws & Automatic Heir Investiture:
 * Allows apex sovereigns to codify binding inheritance rules for future generations.
 */
export function getDynasticSuccessionLaws(
  state: CharacterState,
  catalog: GameCatalog
): DynasticSuccessionLawOption[] {
  const rankTier = getTierAuthorityProfile(state, catalog).rankTier;
  const activeLaw = state.dynasticSuccessionLaw ?? null;

  const defs: Array<{
    id: DynasticSuccessionLawId;
    title: string;
    subtitle: string;
    minTier: 18 | 19 | 20;
    tierRoman: 'XVIII' | 'XIX' | 'XX';
    guaranteedHeirTier: number;
    inheritanceVaultBonusPct: number;
    statAffinityLabel: string;
    costCredits: number;
  }> = [
    {
      id: 'hereditary_primogeniture',
      title: 'Hereditary Imperial Primogeniture',
      subtitle: 'Codifies unbroken bloodline succession directly to your eldest heir with an automatic Tier VIII high-command commission.',
      minTier: 18,
      tierRoman: 'XVIII',
      guaranteedHeirTier: 8,
      inheritanceVaultBonusPct: 20,
      statAffinityLabel: '+5 Charisma · Automatic Tier VIII Heir Start',
      costCredits: 18000,
    },
    {
      id: 'meritocratic_council',
      title: 'Meritocratic Grand Council Election',
      subtitle: 'Binds the 5-Slot Doctrine Chamber and Sector Governors to ratify your chosen heir at Tier IX Fleet/Senate standing.',
      minTier: 18,
      tierRoman: 'XVIII',
      guaranteedHeirTier: 9,
      inheritanceVaultBonusPct: 15,
      statAffinityLabel: '+6 Intellect · Automatic Tier IX Heir Start',
      costCredits: 22000,
    },
    {
      id: 'force_crucible_trial',
      title: 'Force Crucible & Conclave Succession',
      subtitle: 'Sanctifies succession through the Living Force and Temple/Citadel elders, elevating heirs directly to Tier X apex standing.',
      minTier: 19,
      tierRoman: 'XIX',
      guaranteedHeirTier: 10,
      inheritanceVaultBonusPct: 25,
      statAffinityLabel: '+6 Combat · +8 Morale · Automatic Tier X Heir Start',
      costCredits: 26000,
    },
    {
      id: 'syndicate_bloodline_pact',
      title: 'Eternal Cosmic & Bloodline Accord',
      subtitle: 'The ultimate Tier XX dynastic covenant—automatically investing your heir at Tier XII Supreme Head-of-State eligibility.',
      minTier: 20,
      tierRoman: 'XX',
      guaranteedHeirTier: 12,
      inheritanceVaultBonusPct: 35,
      statAffinityLabel: '+8 All Diplomacy & Vault · Automatic Tier XII Heir Start',
      costCredits: 32000,
    },
  ];

  return defs.map((d) => ({
    ...d,
    unlocked: rankTier >= d.minTier,
    enacted: activeLaw === d.id,
    lockReason:
      rankTier >= d.minTier
        ? null
        : `Unlocks at Rank Tier ${d.tierRoman} (Current: Tier ${rankTier})`,
  }));
}

export function enactDynasticSuccessionLaw(
  state: CharacterState,
  lawId: DynasticSuccessionLawId,
  catalog: GameCatalog
): GalacticDirectiveResult {
  if (!state.alive) {
    return { state, success: false, outcome: 'blocked', message: 'Deceased rulers cannot alter succession laws.' };
  }
  const opt = getDynasticSuccessionLaws(state, catalog).find((l) => l.id === lawId);
  if (!opt) {
    return { state, success: false, outcome: 'blocked', message: 'Unknown Dynastic Succession Law.' };
  }
  if (!opt.unlocked) {
    return { state, success: false, outcome: 'blocked', message: opt.lockReason ?? 'Tier XVIII+ required.' };
  }
  if (opt.enacted) {
    return { state, success: false, outcome: 'blocked', message: `${opt.title} is already your binding Dynasty Law.` };
  }
  if (state.credits < opt.costCredits) {
    return { state, success: false, outcome: 'blocked', message: `Requires ${opt.costCredits.toLocaleString()} cr to ratify ${opt.title}.` };
  }

  const gState = ensureGalacticTimelineState(state, catalog);
  const nextCredits = state.credits - opt.costCredits;
  const nextHeirTier = Math.max(state.heirAppointedTier ?? 0, opt.guaranteedHeirTier);

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_dynasty_law', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Succession Law Ratified: ${opt.title}`,
    body: `Tier ${opt.tierRoman} constitutional covenant sealed. Future heirs automatically inherit Tier ${nextHeirTier} office eligibility and +${opt.inheritanceVaultBonusPct}% vault protection.`,
  };

  return {
    success: true,
    outcome: 'success',
    message: `${opt.title} ratified! Heirs automatically inherit Tier ${nextHeirTier} starting eligibility.`,
    state: {
      ...state,
      credits: nextCredits,
      dynasticSuccessionLaw: opt.id,
      heirAppointedTier: nextHeirTier,
      stats: {
        ...state.stats,
        charisma: clamp(state.stats.charisma + (lawId === 'hereditary_primogeniture' || lawId === 'syndicate_bloodline_pact' ? 5 : 2), 0, 100),
        intellect: clamp(state.stats.intellect + (lawId === 'meritocratic_council' || lawId === 'syndicate_bloodline_pact' ? 5 : 2), 0, 100),
        combat: clamp(state.stats.combat + (lawId === 'force_crucible_trial' ? 6 : 0), 0, 100),
        morale: clamp(state.stats.morale + 10, 0, 100),
      },
      galacticState: {
        ...gState,
        galacticStability: clamp(gState.galacticStability + 6, 0, 100),
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

/**
 * 3-Stage Playable Alternate-Era Crisis Campaign:
 * Lets rulers of a divergent timeline actively confront and defeat their Crisis Vector.
 */
export function advanceAlternateEraCrisis(
  state: CharacterState,
  approach: CrisisApproach,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): GalacticDirectiveResult {
  if (!state.alive) {
    return { state, success: false, outcome: 'blocked', message: 'Deceased characters cannot direct crisis campaigns.' };
  }
  const gState = ensureGalacticTimelineState(state, catalog);
  const altEra = gState.activeAlternateEra;
  if (gState.timelineMode !== 'divergent' || !altEra) {
    return { state, success: false, outcome: 'blocked', message: 'Requires an active Divergent Alternate Era.' };
  }
  const campaign: AlternateEraCrisisCampaign = altEra.crisisCampaign ?? {
    stage: 0,
    maxStages: 3,
    status: 'active',
    stageLog: [],
  };
  if (campaign.status === 'resolved' || campaign.stage >= 3) {
    return { state, success: false, outcome: 'blocked', message: `${altEra.crisisVector} has already been decisively resolved!` };
  }
  if (state.actionsRemaining <= 0) {
    return { state, success: false, outcome: 'blocked', message: 'No actions remaining this year.' };
  }

  const nextStage = (campaign.stage + 1) as 1 | 2 | 3;
  const stageCost = nextStage === 1 ? 4500 : nextStage === 2 ? 7500 : 12000;
  if (state.credits < stageCost) {
    return { state, success: false, outcome: 'blocked', message: `Stage ${nextStage} operation requires ${stageCost.toLocaleString()} cr.` };
  }

  const statScore =
    approach === 'military'
      ? state.stats.combat
      : approach === 'diplomatic'
        ? state.stats.charisma
        : state.stats.intellect;
  const odds = clamp(56 + Math.round(statScore * 0.42), 55, 96);
  const roll = Math.round(rng() * 100);
  const won = roll <= odds;

  if (!won) {
    const failCredits = state.credits - stageCost;
    const failEntry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_crisis_fail', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'warning',
      title: `Crisis Setback (Stage ${nextStage}/3): ${altEra.crisisVector}`,
      body: `Your ${approach} strike against the ${altEra.crisisVector} met fierce resistance. Regroup and strike again next turn.`,
    };
    return {
      success: false,
      outcome: 'fail',
      message: `Stage ${nextStage} setback against ${altEra.crisisVector}. Regroup and try again!`,
      state: {
        ...state,
        credits: failCredits,
        actionsRemaining: state.actionsRemaining - 1,
        stats: {
          ...state.stats,
          morale: clamp(state.stats.morale - 5, 0, 100),
          health: clamp(state.stats.health - (approach === 'military' ? 6 : 2), 1, 100),
        },
        chronicle: [failEntry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  const stageNames: Record<1 | 2 | 3, string> = {
    1: 'Stage I · Vanguard Interception & Intelligence Sweep',
    2: 'Stage II · Sector Theater Counter-Offensive',
    3: 'Stage III · Final Galactic Reckoning',
  };
  const stageSummary = `${stageNames[nextStage]} (${approach.toUpperCase()}): Overcame ${altEra.crisisVector} forces in ${formatYear(state.currentYear)}.`;
  const isFinal = nextStage === 3;
  const rewardAssetName = isFinal ? `Sovereign Flagship of ${altEra.shortName}` : undefined;
  const rewardTitle = isFinal ? `Conqueror of ${altEra.shortName}` : undefined;

  const updatedCampaign: AlternateEraCrisisCampaign = {
    stage: nextStage,
    maxStages: 3,
    status: isFinal ? 'resolved' : 'active',
    stageLog: [...campaign.stageLog, stageSummary],
    rewardTitle,
    rewardAssetName,
  };

  const payout = isFinal ? 35000 : nextStage === 2 ? 12000 : 7500;
  const nextCredits = state.credits - stageCost + payout;
  const nextGear: UnlockedMilestoneItem[] = isFinal
    ? [
        ...(state.ownedUniqueGear ?? []),
        {
          milestoneId: `crisis_resolved_${altEra.id}`,
          path: 'military',
          rewardType: 'command_ship',
          itemId: `crisis_flagship_${altEra.id}`,
          itemName: rewardAssetName!,
          itemDescription: `Legendary dreadnought flagship awarded for decisively ending the ${altEra.crisisVector}.`,
          annualStipend: 12000,
          passiveBonus: {
            type: 'combat_check',
            value: 12,
            summary: '+12% Fleet & Combat Checks',
          },
          unlockedYear: state.currentYear,
          unlockedJobTitle: catalog.jobs.find((j) => j.id === state.currentJobId)?.title ?? 'Galactic Sovereign',
        },
      ]
    : [...(state.ownedUniqueGear ?? [])];

  const nextPower = { ...gState.factionPowerBalance };
  nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 65) + (isFinal ? 16 : 6), 10, 100);

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId(`chron_crisis_${nextStage}`, state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: isFinal
      ? `CRISIS RESOLVED: ${altEra.crisisVector}`
      : `${stageNames[nextStage]} Complete`,
    body: isFinal
      ? `Through a decisive ${approach} triumph, you ended the ${altEra.crisisVector} forever! Awarded ${rewardAssetName} and +${payout.toLocaleString()} cr.`
      : `${stageSummary} Treasury requisitioned +${payout.toLocaleString()} cr.`,
  };

  return {
    success: true,
    outcome: 'success',
    message: isFinal
      ? `Galactic Crisis Resolved! Earned ${rewardAssetName} and +${(payout - stageCost).toLocaleString()} net cr.`
      : `${stageNames[nextStage]} victorious! (${nextStage}/3 stages complete)`,
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      actionsRemaining: state.actionsRemaining - 1,
      ownedUniqueGear: nextGear,
      stats: {
        ...state.stats,
        combat: clamp(state.stats.combat + (approach === 'military' ? 4 : 1), 0, 100),
        charisma: clamp(state.stats.charisma + (approach === 'diplomatic' ? 4 : 1), 0, 100),
        intellect: clamp(state.stats.intellect + (approach === 'covert' ? 4 : 1), 0, 100),
        morale: clamp(state.stats.morale + (isFinal ? 18 : 7), 0, 100),
      },
      galacticState: {
        ...gState,
        galacticStability: clamp(gState.galacticStability + (isFinal ? 20 : 6), 0, 100),
        factionPowerBalance: nextPower,
        activeAlternateEra: {
          ...altEra,
          wartimeIntensity: isFinal ? 'peacetime_golden_age' : altEra.wartimeIntensity,
          crisisCampaign: updatedCampaign,
        },
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

/**
 * Active Faction Diplomacy & Coalitions:
 * Enables Tier 3-7+ leaders to broker Trade Pacts, Ceasefires, Coalitions, or Wars.
 */
export function getFactionDiplomacyOptions(
  state: CharacterState,
  targetFactionId: string,
  catalog: GameCatalog
): FactionDiplomacyOption[] {
  const target = catalog.factions.find((f) => f.id === targetFactionId);
  if (!target || targetFactionId === state.factionId) return [];
  const gState = ensureGalacticTimelineState(state, catalog);
  const profile = getTierAuthorityProfile(state, catalog);
  const effTier = profile.effectiveAuthorityTier;
  const posture: DiplomaticPosture = gState.diplomaticPacts?.[targetFactionId] ?? 'neutral';

  return [
    {
      id: 'trade_pact',
      targetFactionId,
      targetFactionName: target.name,
      currentPosture: posture,
      title: 'Broker Hyperlane Trade Pact',
      description: `Open tariff-free trade corridors with ${target.shortName} (+2,800 cr/yr dividend, +12 Standing).`,
      costCredits: 1800,
      minTier: 3,
      unlocked: effTier >= 3 && posture !== 'war' && posture !== 'trade_pact' && posture !== 'allied',
      lockReason:
        effTier < 3
          ? 'Requires Rank Tier 3+'
          : posture === 'war'
            ? 'Negotiate a Ceasefire before opening trade'
            : posture === 'trade_pact' || posture === 'allied'
              ? 'Trade corridor already active'
              : null,
      annualTradeIncomeDelta: 2800,
      hegemonyDelta: 3,
    },
    {
      id: 'ceasefire',
      targetFactionId,
      targetFactionName: target.name,
      currentPosture: posture,
      title: 'Negotiate Sector Ceasefire',
      description: `Halt hostilities with ${target.shortName}, restoring +10 Galactic Stability and +15 Standing.`,
      costCredits: 2500,
      minTier: 5,
      unlocked: effTier >= 5 && posture !== 'ceasefire' && posture !== 'allied',
      lockReason:
        effTier < 5
          ? 'Requires Rank Tier 5+'
          : posture === 'ceasefire' || posture === 'allied'
            ? 'Hostilities already suspended'
            : null,
      annualTradeIncomeDelta: 0,
      hegemonyDelta: 2,
    },
    {
      id: 'coalition',
      targetFactionId,
      targetFactionName: target.name,
      currentPosture: posture,
      title: 'Forge Grand Coalition Alliance',
      description: `Unite ${target.shortName} into a strategic coalition (+4,500 cr/yr tariffs, +10% Hegemony, aligns 1 border world).`,
      costCredits: 5500,
      minTier: 7,
      unlocked: effTier >= 7 && posture !== 'war' && posture !== 'allied',
      lockReason:
        effTier < 7
          ? 'Requires Rank Tier 7+ or Track Apex'
          : posture === 'war'
            ? 'End active war via Ceasefire first'
            : posture === 'allied'
              ? 'Already allied in Grand Coalition'
              : null,
      annualTradeIncomeDelta: 4500,
      hegemonyDelta: 10,
    },
    {
      id: 'declare_war',
      targetFactionId,
      targetFactionName: target.name,
      currentPosture: posture,
      title: 'Declare Open Galactic War',
      description: `Mobilize against ${target.shortName} — spikes defense stocks & smuggling margins, contests a rival world (+8% Hegemony).`,
      costCredits: 3500,
      minTier: 6,
      unlocked: effTier >= 6 && posture !== 'war',
      lockReason:
        effTier < 6
          ? 'Requires Rank Tier 6+'
          : posture === 'war'
            ? 'Already at open war'
            : null,
      annualTradeIncomeDelta: -1500,
      hegemonyDelta: 8,
    },
  ];
}

export function executeFactionDiplomacy(
  state: CharacterState,
  targetFactionId: string,
  actionId: FactionDiplomacyActionId,
  catalog: GameCatalog,
  _rng: RngFn = Math.random
): GalacticDirectiveResult {
  if (!state.alive) {
    return { state, success: false, outcome: 'blocked', message: 'Deceased characters cannot conduct diplomacy.' };
  }
  if (state.actionsRemaining <= 0) {
    return { state, success: false, outcome: 'blocked', message: 'No actions remaining this year.' };
  }
  const option = getFactionDiplomacyOptions(state, targetFactionId, catalog).find((o) => o.id === actionId);
  if (!option) {
    return { state, success: false, outcome: 'blocked', message: 'Invalid diplomatic target.' };
  }
  if (!option.unlocked) {
    return { state, success: false, outcome: 'blocked', message: option.lockReason ?? 'Action locked.' };
  }
  if (state.credits < option.costCredits) {
    return { state, success: false, outcome: 'blocked', message: `Requires ${option.costCredits.toLocaleString()} cr.` };
  }

  const gState = ensureGalacticTimelineState(state, catalog);
  const nextPacts: Record<string, DiplomaticPosture> = { ...(gState.diplomaticPacts ?? {}) };
  const nextPower = { ...gState.factionPowerBalance };
  const nextOverrides = { ...gState.planetControlOverrides };
  const nextRep = { ...state.factionRep };

  const nextPosture: DiplomaticPosture =
    actionId === 'trade_pact'
      ? 'trade_pact'
      : actionId === 'ceasefire'
        ? 'ceasefire'
        : actionId === 'coalition'
          ? 'allied'
          : 'war';

  nextPacts[targetFactionId] = nextPosture;
  delete nextPacts[state.factionId];
  nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 50) + option.hegemonyDelta, 10, 100);
  if (actionId === 'declare_war') {
    nextPower[targetFactionId] = clamp((nextPower[targetFactionId] ?? 50) - 8, 5, 100);
    nextRep[targetFactionId] = clamp((nextRep[targetFactionId] ?? 0) - 35, -100, 100);
  } else {
    nextRep[targetFactionId] = clamp(
      (nextRep[targetFactionId] ?? 0) + (actionId === 'coalition' ? 25 : 14),
      -100,
      100
    );
  }

  let flippedPlanetName: string | null = null;
  if (actionId === 'coalition' || actionId === 'declare_war') {
    const candidate = catalog.planets.find(
      (p) => getEffectivePlanetController(state, p.id, catalog) === targetFactionId
    );
    if (candidate) {
      nextOverrides[candidate.id] = state.factionId;
      flippedPlanetName = candidate.name;
    }
  }

  // Recompute annual diplomatic trade income across all active pacts
  let totalTradeIncome = 0;
  for (const posture of Object.values(nextPacts)) {
    if (posture === 'trade_pact') totalTradeIncome += 2800;
    else if (posture === 'allied') totalTradeIncome += 4500;
  }

  const stabilityShift =
    actionId === 'declare_war' ? -10 : actionId === 'ceasefire' ? 10 : actionId === 'coalition' ? 8 : 4;

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId(`chron_dip_${actionId}`, state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title: `Diplomacy: ${option.title} (${option.targetFactionName})`,
    body: `${option.description}${flippedPlanetName ? ` ${flippedPlanetName} shifted into your faction's sphere.` : ''}`,
  };

  return {
    success: true,
    outcome: 'success',
    message: `${option.title} enacted with ${option.targetFactionName}${flippedPlanetName ? ` (${flippedPlanetName} aligned)` : ''}!`,
    state: {
      ...state,
      credits: state.credits - option.costCredits,
      factionRep: nextRep,
      actionsRemaining: state.actionsRemaining - 1,
      stats: {
        ...state.stats,
        charisma: clamp(state.stats.charisma + (actionId === 'declare_war' ? 1 : 3), 0, 100),
        morale: clamp(state.stats.morale + (actionId === 'declare_war' ? 2 : 5), 0, 100),
      },
      galacticState: {
        ...gState,
        galacticStability: clamp(gState.galacticStability + stabilityShift, 0, 100),
        factionPowerBalance: nextPower,
        planetControlOverrides: nextOverrides,
        diplomaticPacts: nextPacts,
        diplomaticTradeIncome: totalTradeIncome,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

// Re-exported from ./economyModifiers at top of file to keep module graph acyclic.
