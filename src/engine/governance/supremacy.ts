import { prependChronicle } from '../chronicle/entries';
import type { RngFn } from '../enginePrimitives';
import { clampInteger as clamp } from '../limits';
import { makeUniqueChronicleId } from '../chronicleIds';
import type {
  CareerAuthorityTrack,
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  SupremacyGalaxyReaction,
  SupremacyReactionKind,
  SupremacyRoleCard,
  SupremacyStage,
  SupremacyThronePerks,
  SupremacyTrackProfile,
} from '../types';
import {
  TIER_ROMAN_NUMERALS,
  classifyCareerAuthorityTrack,
  getTierAuthorityProfile,
} from './authority';
import { findJobInStateOrCatalog } from './registry';
import { ensureGalacticTimelineState } from './timeline';

/** Canonical Tier 14/15 Supremacy constants used across engine & UI. */
export const SUPREMACY_THRESHOLD_TIER = 14;
export const SUPREMACY_TIER = 15;
export const SUPREMACY_APEX_TIER = 20;
export const SUPREMACY_MILESTONES: readonly number[] = [15, 16, 18, 20] as const;



function resolveTrackCategory(state: CharacterState, catalog: GameCatalog): CareerAuthorityTrack {
  const job = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  if (job) {
    return classifyCareerAuthorityTrack(job).trackCategory;
  }
  const fac = state.factionId.toLowerCase();
  if (/(hutt|crimson|pyke|black_sun|bounty|syndicate|cartel)/.test(fac)) return 'underworld';
  if (/(jedi|sith|force)/.test(fac)) return 'force';
  if (/(republic|empire|first_order|resistance|rebel|cis|senate|new_republic)/.test(fac)) {
    return state.forceSensitive && state.forceLevel >= 55 ? 'force' : 'political';
  }
  if (/(mandalor|fleet|chiss)/.test(fac)) return 'military';
  return 'corporate_science';
}

export function getSupremacyMilestoneForTier(rankTier: number): number | null {
  if (rankTier < SUPREMACY_TIER) return null;
  let reached: number = SUPREMACY_MILESTONES[0];
  for (const m of SUPREMACY_MILESTONES) {
    if (rankTier >= m) reached = m;
  }
  return reached;
}

export function getSupremacyBonusApForTier(rankTier: number): number {
  if (rankTier >= 18) return 2;
  if (rankTier >= SUPREMACY_TIER) return 1;
  return 0;
}

export function getSupremacyTrackProfile(
  trackCategory: CareerAuthorityTrack,
  forceAlignment = 0
): SupremacyTrackProfile {
  const isDarkForce = forceAlignment <= -25;
  switch (trackCategory) {
    case 'political':
      return {
        trackCategory: 'political',
        trackLabel: 'Senate & Executive',
        seatName: 'Supreme Chancellery',
        sovereignTitle: isDarkForce ? 'Imperial Sovereign' : 'Supreme Chancellor of the Galaxy',
        apexTitle: isDarkForce ? 'Eternal Galactic Emperor' : 'Eternal Sovereign of the Concord',
        heirTitleBase: 'Heir to the Chancellery',
        heirTitleApex: 'First Scion of the Galactic Throne',
        stipendName: 'Chancellery Treasury Grant',
        baseStipendT15: 14000,
        stipendStepPerTier: 6200,
        accentHex: '#38BDF8',
        roleMeaning:
          'You hold executive command over galactic law, treaties, and sector budgets. Decrees reshape whole factions instead of single districts.',
      };
    case 'military':
      return {
        trackCategory: 'military',
        trackLabel: 'High Command & Fleet',
        seatName: 'Supreme War Seat',
        sovereignTitle: 'Grand Marshal of the Galaxy',
        apexTitle: 'Eternal Warlord-Sovereign',
        heirTitleBase: 'Scion of High Command',
        heirTitleApex: 'Crown Commander of the Armadas',
        stipendName: 'Admiralty War Levy',
        baseStipendT15: 16000,
        stipendStepPerTier: 6400,
        accentHex: '#E0A43E',
        roleMeaning:
          'Every loyal fleet and sector garrison answers to your bridge. Your orders decide border wars, break sieges, and exact war levies from rival systems.',
      };
    case 'force':
      return {
        trackCategory: 'force',
        trackLabel: isDarkForce ? 'Dark Sanctum & Sith' : 'Force Order & Council',
        seatName: isDarkForce ? 'Obsidian Citadel' : 'High Sanctum Seat',
        sovereignTitle: isDarkForce ? 'Dark Lord Sovereign' : 'Transcendent Grand Master',
        apexTitle: isDarkForce ? 'Immortal Sith Emperor' : 'Eternal Voice of the Force',
        heirTitleBase: isDarkForce ? 'Heir of the Obsidian Throne' : 'Lineage of the Sanctum',
        heirTitleApex: isDarkForce ? 'Crown Prince of the Dark Empire' : 'Prime Guardian of the Order',
        stipendName: isDarkForce ? 'Sanctum Dark Tribute' : 'Sanctum Endowment',
        baseStipendT15: 11000,
        stipendStepPerTier: 5400,
        accentHex: isDarkForce ? '#F87171' : '#7DD3FC',
        roleMeaning: isDarkForce
          ? 'Your will bends institutions through fear and mastery of the dark side. Rivals pay tribute or face open rebellion.'
          : 'Your counsel sets the moral compass of the galaxy. Orders, treaties, and Force conclaves look to your seat to steady unstable sectors.',
      };
    case 'underworld':
      return {
        trackCategory: 'underworld',
        trackLabel: 'Syndicate & Cartels',
        seatName: 'Grand Kajidic Throne',
        sovereignTitle: 'Grand Underlord Sovereign',
        apexTitle: 'Eternal Shadow Emperor',
        heirTitleBase: 'Kajidic Blood-Heir',
        heirTitleApex: 'Crown Boss of the Hyperlanes',
        stipendName: 'Kajidic Tribute Cut',
        baseStipendT15: 18000,
        stipendStepPerTier: 7400,
        accentHex: '#4EBA87',
        roleMeaning:
          'Every spice lane, shadow dock, and bounty ledger routes a cut through your seat. Official governments bargain with you because you move what keeps systems running.',
      };
    case 'corporate_science':
    default:
      return {
        trackCategory: 'corporate_science',
        trackLabel: 'Directorate & Foundries',
        seatName: 'Grand Directorate Chair',
        sovereignTitle: 'High Directorate Sovereign',
        apexTitle: 'Eternal Architect of the Galaxy',
        heirTitleBase: 'Directorate Scion',
        heirTitleApex: 'Prime Heir of the Foundries',
        stipendName: 'Directorate Dividend',
        baseStipendT15: 15000,
        stipendStepPerTier: 6200,
        accentHex: '#F4D18C',
        roleMeaning:
          'Your charters control shipyards, credit flows, and breakthrough technology. Entire star systems align to your trade contracts and industrial decrees.',
      };
  }
}

export function getSupremacyEffectiveTier(
  state: Pick<CharacterState, 'currentJobId' | 'highestRankTier'|'sovereignScenario'>,
  catalog: GameCatalog
): number {
  const job = findJobInStateOrCatalog(state as CharacterState, catalog, state.currentJobId);
  const jobTier = job && (state.sovereignScenario?.endedYear!==undefined||state.sovereignScenario?.jobId!==state.currentJobId) && typeof job.rankTier === 'number' ? job.rankTier : 0;
  return clamp(Math.max(jobTier, state.highestRankTier ?? 0), 0, 20);
}

export function getSupremacyThronePerks(
  state: CharacterState,
  catalog: GameCatalog
): SupremacyThronePerks {
  const profile = getTierAuthorityProfile(state, catalog);
  const tier = profile.rankTier;
  const track = getSupremacyTrackProfile(
    resolveTrackCategory(state, catalog),
    state.forceAlignment
  );
  const isThreshold = tier >= SUPREMACY_THRESHOLD_TIER && tier < SUPREMACY_TIER;
  const isActive = tier >= SUPREMACY_TIER;

  if (!isActive) {
    return {
      isActive: false,
      isThreshold,
      tier,
      annualStipendCredits: 0,
      stipendName: track.stipendName,
      bonusAp: 0,
      heirTitle: null,
      heirStartingTier: 1,
      perkSummary: isThreshold
        ? 'Threshold of Supremacy reached (25% Impact). One more promotion unlocks Throne income, bonus AP, and Galaxy Reactions.'
        : `Unlocks at Tier ${SUPREMACY_TIER} True Supremacy (${Math.max(0, SUPREMACY_TIER - tier)} tier${SUPREMACY_TIER - tier === 1 ? '' : 's'} away).`,
    };
  }

  const stepsAbove15 = clamp(tier - SUPREMACY_TIER, 0, 5);
  const annualStipendCredits = track.baseStipendT15 + stepsAbove15 * track.stipendStepPerTier;
  const bonusAp = getSupremacyBonusApForTier(tier);
  const heirStartingTier = tier >= 20 ? 12 : tier >= 18 ? 8 : 5;
  const heirTitle = tier >= 18 ? track.heirTitleApex : track.heirTitleBase;

  return {
    isActive: true,
    isThreshold: false,
    tier,
    annualStipendCredits,
    stipendName: track.stipendName,
    bonusAp,
    heirTitle,
    heirStartingTier,
    perkSummary: `+${annualStipendCredits.toLocaleString()} cr/yr ${track.stipendName} · +${bonusAp} AP/yr · Heir starts Tier ${heirStartingTier}`,
  };
}

export function buildSupremacyRoleCard(
  state: CharacterState,
  catalog: GameCatalog
): SupremacyRoleCard {
  const authority = getTierAuthorityProfile(state, catalog);
  const tier = authority.rankTier;
  const tierRoman = TIER_ROMAN_NUMERALS[tier] ?? String(tier);
  const track = getSupremacyTrackProfile(
    resolveTrackCategory(state, catalog),
    state.forceAlignment
  );
  const perksInfo = getSupremacyThronePerks(state, catalog);
  const job = findJobInStateOrCatalog(state, catalog, state.currentJobId);

  let stage: SupremacyStage = 'climbing';
  let stageLabel = 'Pre-Supremacy';
  let seatTitle = job?.title ?? 'Unassigned Citizen';
  let plainSummary = track.roleMeaning;
  let powers: string[] = [];
  let perks: string[] = [];
  let limits: string[] = [];
  let nextMilestoneTier: number | null = SUPREMACY_THRESHOLD_TIER;
  let nextMilestoneLabel = 'Tier 14 · Threshold of Supremacy';
  let nextUnlockSummary = 'First galactic-scale sector influence (25% Impact) and heir investiture access.';

  if (tier === 0) {
    stage = 'citizen';
    stageLabel = 'Civilian Life';
    seatTitle = 'Unassigned Citizen';
    plainSummary =
      'You hold no rank or faction office. Choices shape your survival, family, credits, and relationships without altering galactic politics.';
    powers = ['Personal finances, travel, friendships, and family choices'];
    perks = [
      state.inheritedSupremacyTitle
        ? `Dynasty title held: ${state.inheritedSupremacyTitle}`
        : 'Freedom to enlist in any eligible career track',
    ];
    limits = [
      '0% Galactic Impact — cannot issue sector charters or sway factions',
      'No Sovereign stipend, Throne AP bonus, or faction preservation orders',
    ];
    nextMilestoneTier = 1;
    nextMilestoneLabel = 'Tier 1 · Enlist in a Career';
    nextUnlockSummary = 'Unlock field operations, steady pay, and rank promotions.';
  } else if (tier <= 5) {
    stage = 'climbing';
    stageLabel = `Tiers 1–5 · Local Command`;
    plainSummary =
      'Your authority covers your squad, district, or single outpost. Decisions shape local life, crew safety, and promotion merit — not galactic borders.';
    powers = [
      'Local field operations and district taskforces',
      tier >= 3 ? 'Planetary charters and outpost garrisons' : 'Personal duty minigames and promotion merit',
      tier >= 4 ? 'Found permanent planetary academies or institutions' : 'Build reputation and stats for senior command',
    ];
    perks = [
      'Steady career salary and growing promotion merit',
      tier >= 3 ? 'Passive +1%/yr faction sway in your home sector' : 'Low political scrutiny and few rival reprisals',
    ];
    limits = [
      '0% Galactic Impact — galactic history moves above your station',
      'Cannot preserve a collapsing faction (unlocks Tier 6)',
      'No Sovereign Throne perks or Galaxy Reactions (unlocks Tier 15)',
    ];
    nextMilestoneTier = 6;
    nextMilestoneLabel = 'Tier 6 · Faction Preservation';
    nextUnlockSummary = 'Protect your faction from collapse during era transitions and run covert operations.';
  } else if (tier <= 13) {
    stage = 'climbing';
    stageLabel = tier >= 10 ? 'Tiers 10–13 · Senior High Command' : 'Tiers 6–9 · Sector Command';
    plainSummary =
      tier >= 10
        ? 'You direct major sector ministries, fleets, or councils under executive authority. You are close to Supremacy, but your decisions still answer to the top seat.'
        : 'You command regional operations and can hold your faction together during era crises, while climbing toward the Threshold of Supremacy.';
    powers = [
      'Faction Preservation — keep your faction alive through era collapses',
      'Sector mobilization, annexations, and covert operations',
      tier >= 7 ? 'High-command decrees, theater offensives, and superprojects' : 'Regional defense orders and policy charters',
    ];
    perks = [
      `+${tier >= 8 ? 3 : 2}%/yr passive faction sway when not imprisoned`,
      tier >= 7 ? 'Access to Supreme Doctrine Cabinet slots' : 'Stronger leverage for promotions and council backing',
    ];
    limits = [
      '0% Galactic Impact — still below the Tier 14 Threshold of Supremacy',
      'Cannot rewrite galactic canon or claim the Sovereign Throne (unlocks Tier 15)',
      'No Throne stipend, +AP bonus, or live Galaxy Reactions yet',
    ];
    nextMilestoneTier = SUPREMACY_THRESHOLD_TIER;
    nextMilestoneLabel = 'Tier 14 · Threshold of Supremacy';
    nextUnlockSummary = 'Reach 25% Galactic Impact and unlock Dynastic Heir Investiture right before full Supremacy.';
  } else if (tier === SUPREMACY_THRESHOLD_TIER) {
    stage = 'threshold';
    stageLabel = 'Tier 14 · Threshold of Supremacy';
    seatTitle = job?.title ?? 'Supreme Designate';
    plainSummary =
      'You stand on the threshold of True Supremacy. Your orders now bend sector warfronts across the galaxy (25% Impact), and one final promotion claims the full Sovereign Seat.';
    powers = [
      'First true galactic-scale reach (25% Galactic Impact)',
      'Dynastic Heir Investiture — secure a Tier 5 head-start for your child',
      'Full Sector Preservation, Multi-System Concords, and Cabinet decrees',
    ];
    perks = [
      '+3%/yr passive faction sway across aligned worlds',
      'Pre-sovereign recognition from regional fleets and councils',
    ];
    limits = [
      'One rank below True Supremacy (Tier 15) — Throne income and +AP bonus are still locked',
      'Cannot trigger full Canon Divergence or receive annual Galaxy Reactions yet',
    ];
    nextMilestoneTier = SUPREMACY_TIER;
    nextMilestoneLabel = 'Tier 15 · True Supremacy';
    nextUnlockSummary = `Unlock ${track.sovereignTitle} ascension, +${track.baseStipendT15.toLocaleString()} cr/yr ${track.stipendName}, +1 AP/yr, live Galaxy Reactions, and Heir Prestige.`;
  } else if (tier < SUPREMACY_APEX_TIER) {
    stage = 'supreme';
    stageLabel = `Tier ${tier} · True Supremacy`;
    seatTitle = tier >= 18 ? track.apexTitle : track.sovereignTitle;
    plainSummary = track.roleMeaning;
    powers = [
      `${authority.impactPct}% Galactic Impact — rewrite canon and steer galactic history`,
      'Live Galaxy Reactions from rival factions, vassals, and trade leagues',
      tier >= 18
        ? 'Dynastic Succession Laws, 5 Doctrine Slots, and 6 Council seats'
        : tier >= 16
          ? 'Oversector Vassal Tribute & Orbital Superweapon Deterrence'
          : 'Galactic Armada Mobilization & Sovereign Throne decrees',
    ];
    perks = [
      `+${perksInfo.annualStipendCredits.toLocaleString()} cr/yr ${perksInfo.stipendName}`,
      `+${perksInfo.bonusAp} bonus annual AP (${perksInfo.bonusAp === 2 ? '9' : '8'} AP capacity)`,
      `Heir inherits "${perksInfo.heirTitle}" & Tier ${perksInfo.heirStartingTier} starting eligibility`,
    ];
    limits = [
      'Rival factions push back annually if stability drops or hegemony weakens',
      'Imprisonment suspends Throne stipends and passive faction sway',
      tier < 18
        ? 'Tier 18 unlocks +2 bonus AP and binding Dynastic Succession Laws'
        : 'Tier 20 unlocks 100% Galactic Impact and Tier 12 heir standing',
    ];
    nextMilestoneTier = tier < 16 ? 16 : tier < 18 ? 18 : 20;
    nextMilestoneLabel =
      nextMilestoneTier === 16
        ? 'Tier 16 · Galactic Hegemon'
        : nextMilestoneTier === 18
          ? 'Tier 18 · Cosmic Sovereign-Regent'
          : 'Tier 20 · Eternal Apex';
    nextUnlockSummary =
      nextMilestoneTier === 16
        ? 'Oversector Vassal Tribute, 60% Galactic Impact, and higher annual stipend.'
        : nextMilestoneTier === 18
          ? '+2 bonus AP/yr (9 total), Dynastic Succession Laws, and Tier 8 heir standing.'
          : '100% Galactic Impact, Eternal Galactic Pax, and Tier 12 heir standing.';
  } else {
    stage = 'apex';
    stageLabel = 'Tier 20 · Eternal Apex';
    seatTitle = track.apexTitle;
    plainSummary = `You sit at the absolute peak of the galaxy. ${track.roleMeaning}`;
    powers = [
      '100% Galactic Impact — Eternal Galactic Pax and total canon authority',
      'Full Dynastic Succession Laws, Force Conclaves, and Vassal Suzerainty',
      'Command every era-spanning decree and multi-system armada',
    ];
    perks = [
      `+${perksInfo.annualStipendCredits.toLocaleString()} cr/yr ${perksInfo.stipendName}`,
      '+2 bonus annual AP (9 AP capacity every year)',
      `Heir inherits "${perksInfo.heirTitle}" & Tier ${perksInfo.heirStartingTier} starting eligibility`,
    ];
    limits = [
      'Rival coalitions can still test your stability if neglected',
      'Final legacy passes to your chosen heir when your reign ends',
    ];
    nextMilestoneTier = null;
    nextMilestoneLabel = 'Maximum Rank Reached';
    nextUnlockSummary = 'All Sovereign powers, perks, and Dynasty privileges are active.';
  }

  return {
    tier,
    tierRoman,
    stage,
    stageLabel,
    scopeLabel: authority.scopeLabel,
    seatTitle,
    trackLabel: track.trackLabel,
    accentHex: track.accentHex,
    impactPct: authority.impactPct,
    plainSummary,
    powers,
    perks,
    limits,
    nextMilestoneTier,
    nextMilestoneLabel,
    nextUnlockSummary,
  };
}

export function evaluateSupremacyGalaxyReaction(
  state: CharacterState,
  catalog: GameCatalog,
  trigger: 'ascension' | 'annual',
  yearOverride?: number,
  rng: RngFn = Math.random
): SupremacyGalaxyReaction | null {
  const tier = getTierAuthorityProfile(state, catalog).rankTier;
  if (tier < SUPREMACY_TIER || state.prison) return null;

  const year = yearOverride ?? state.currentYear;
  const gState = ensureGalacticTimelineState(state, catalog);
  const track = getSupremacyTrackProfile(
    resolveTrackCategory(state, catalog),
    state.forceAlignment
  );
  const playerFaction = catalog.factions.find((f) => f.id === state.factionId);
  const rivalCandidates = catalog.factions.filter((f) => f.id !== state.factionId);
  const namedRivalIds = new Set(playerFaction?.rivals ?? []);
  const sortedRivals = [...rivalCandidates].sort((a, b) => {
    const aNamed = namedRivalIds.has(a.id) ? 1 : 0;
    const bNamed = namedRivalIds.has(b.id) ? 1 : 0;
    if (aNamed !== bNamed) return bNamed - aNamed;
    return (gState.factionPowerBalance[b.id] ?? 30) - (gState.factionPowerBalance[a.id] ?? 30);
  });
  const rival = sortedRivals[0];
  const rivalFactionId = rival?.id ?? 'independent_civilian';
  const rivalFactionName = rival?.shortName ?? rival?.name ?? 'Outer Rim Coalitions';

  const hegemony = gState.factionPowerBalance[state.factionId] ?? 50;
  const stability = gState.galacticStability ?? 50;
  const roll = rng();

  let kind: SupremacyReactionKind = 'concord';
  if (hegemony >= 62 || (trigger === 'ascension' && roll > 0.45)) {
    kind = 'tribute';
  } else if (stability < 45 || (rival && (gState.factionPowerBalance[rival.id] ?? 30) >= hegemony - 5 && roll < 0.65)) {
    kind = 'pushback';
  } else {
    kind = roll < 0.35 ? 'pushback' : roll < 0.72 ? 'concord' : 'tribute';
  }

  const tierFactor = 1 + (clamp(tier, 15, 20) - 15) * 0.25;
  if (kind === 'tribute') {
    const tributeDelta = Math.round((trigger === 'ascension' ? 12000 : 4500) * tierFactor);
    const stabilityDelta = trigger === 'ascension' ? 4 : 2;
    return {
      year,
      headline:
        trigger === 'ascension'
          ? `Tribute Envoys from ${rivalFactionName}`
          : `Tribute from Vassals & ${rivalFactionName}`,
      summary:
        track.trackCategory === 'underworld'
          ? `Safe-passage fees brokered through ${rivalFactionName} for your ${track.seatName} (+${tributeDelta.toLocaleString()} cr).`
          : track.trackCategory === 'military'
            ? `Tariff concessions yielded by border garrisons and ${rivalFactionName} (+${tributeDelta.toLocaleString()} cr).`
            : `Tribute levies released by ${rivalFactionName} in recognition of your ${track.seatName} (+${tributeDelta.toLocaleString()} cr).`,
      rivalFactionId,
      rivalFactionName,
      tributeDelta,
      stabilityDelta,
      kind,
    };
  }

  if (kind === 'pushback') {
    const tributeDelta = -Math.round((trigger === 'ascension' ? 2500 : 1800) * tierFactor);
    const stabilityDelta = trigger === 'ascension' ? -5 : -3;
    return {
      year,
      headline:
        trigger === 'ascension'
          ? `Challenge from ${rivalFactionName}`
          : `Border Pressure from ${rivalFactionName}`,
      summary:
        track.trackCategory === 'force'
          ? `Dissent backed by ${rivalFactionName} against your ${track.seatName}. Enforcement costs ${Math.abs(tributeDelta).toLocaleString()} cr (Stability ${stabilityDelta}).`
          : `Border worlds rallied by ${rivalFactionName} resist your rule. Containment drains ${Math.abs(tributeDelta).toLocaleString()} cr (Stability ${stabilityDelta}).`,
      rivalFactionId,
      rivalFactionName,
      tributeDelta,
      stabilityDelta,
      kind,
    };
  }

  const tributeDelta = Math.round((trigger === 'ascension' ? 6000 : 2200) * tierFactor);
  const stabilityDelta = trigger === 'ascension' ? 6 : 3;
  return {
    year,
    headline:
      trigger === 'ascension'
        ? `Neutral Systems Hail the ${track.seatName}`
        : `Galactic Trade Holds Steady`,
    summary: `Unaligned sectors endorse a cautious accord with your reign, boosting stability (+${stabilityDelta}) and customs dues (+${tributeDelta.toLocaleString()} cr).`,
    rivalFactionId,
    rivalFactionName,
    tributeDelta,
    stabilityDelta,
    kind,
  };
}

export function getPendingSupremacyAscensionTier(
  state: CharacterState,
  catalog: GameCatalog
): number | null {
  if (!state.alive) return null;
  const tier = getTierAuthorityProfile(state, catalog).rankTier;
  const milestone = getSupremacyMilestoneForTier(tier);
  if (milestone === null) return null;
  const acked = state.acknowledgedSupremacyTier ?? 0;
  return acked < milestone ? milestone : null;
}

export function applySupremacyAscensionAck(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; milestoneTier: number | null; reaction: SupremacyGalaxyReaction | null } {
  const milestone = getPendingSupremacyAscensionTier(state, catalog);
  if (milestone === null) {
    return { state, milestoneTier: null, reaction: state.lastGalaxyReaction ?? null };
  }

  const track = getSupremacyTrackProfile(
    resolveTrackCategory(state, catalog),
    state.forceAlignment
  );
  const perks = getSupremacyThronePerks(state, catalog);
  const reaction = evaluateSupremacyGalaxyReaction(state, catalog, 'ascension', state.currentYear, rng);
  const gState = ensureGalacticTimelineState(state, catalog);

  const nextCredits = Math.max(0, state.credits + (reaction?.tributeDelta ?? 0));
  const nextStability = clamp(gState.galacticStability + (reaction?.stabilityDelta ?? 0), 0, 100);
  const nextPower = { ...gState.factionPowerBalance };
  nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 50) + (milestone >= 20 ? 10 : 6), 5, 100);

  const heirTitle = perks.heirTitle;
  const updatedRelationships = heirTitle
    ? state.relationships.map((r) =>
        r.isChild && r.alive !== false
          ? {
              ...r,
              loreBio: `${heirTitle}${r.loreBio && !r.loreBio.includes(heirTitle) ? ` · ${r.loreBio}` : ''}`.slice(
                0,
                160
              ),
            }
          : r
      )
    : state.relationships;

  const titleLabel = milestone >= 18 ? track.apexTitle : track.sovereignTitle;
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId(`supremacy_t${milestone}`, state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title:
      milestone === 15
        ? `Ascended to True Supremacy — ${titleLabel}`
        : `Sovereign Milestone — Tier ${milestone} (${titleLabel})`,
    body: `${track.roleMeaning} Active perks: +${perks.annualStipendCredits.toLocaleString()} cr/yr (${perks.stipendName}), +${perks.bonusAp} annual AP, and Dynasty Heir title "${perks.heirTitle}" (Tier ${perks.heirStartingTier} head-start).${
      reaction ? ` Galaxy Reaction: ${reaction.headline} — ${reaction.summary}` : ''
    }`,
  };

  return {
    milestoneTier: milestone,
    reaction,
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      acknowledgedSupremacyTier: milestone,
      heirAppointedTier: Math.max(state.heirAppointedTier ?? 1, perks.heirStartingTier),
      lastGalaxyReaction: reaction ?? state.lastGalaxyReaction ?? null,
      relationships: updatedRelationships,
      galacticState: {
        ...gState,
        galacticStability: nextStability,
        factionPowerBalance: nextPower,
      },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
