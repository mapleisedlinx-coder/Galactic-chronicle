import { isJobAgeEligible } from '../ageAndRoleGates';
import { clampInteger as clamp } from '../limits';
import type {
  CareerAuthorityTrack,
  CharacterState,
  GalacticDirectiveId,
  GameCatalog,
  JobData,
  TierAuthorityProfile,
} from '../types';
import { findJobInStateOrCatalog } from './registry';

/**
 * Strict High-Tier Galactic Impact Curve:
 * - Tiers 0–13 hold 0% galactic-scale alteration: choices deeply affect personal survival,
 *   family, crew, precinct, and sector operations without bending galactic canon.
 * - Tier 14 (Threshold of Supremacy) unlocks first galactic sector impact (25%).
 * - Tiers 15–20 (True Supremacy) unlock full Canon Divergence, Throne Perks, and Galaxy Reactions (45%–100%).
 */
const TIER_IMPACT_TABLE: Record<number, { pct: number; scope: string; desc: string }> = {
  0: {
    pct: 0,
    scope: 'Unassigned Citizen (0% Galactic Impact)',
    desc: 'You hold no commission or civic office. Your actions affect only your personal survival and household.',
  },
  1: {
    pct: 0,
    scope: 'Tier 1 · Personal / Street Scope (0% Galactic Impact)',
    desc: 'Entry-level rank. Your decisions shape your personal life, squad survival, and local debts—not galactic history.',
  },
  2: {
    pct: 0,
    scope: 'Tier 2 · District / Platoon Scope (0% Galactic Impact)',
    desc: 'Junior operative rank. Influence stays confined to your crew, family, and spaceport district.',
  },
  3: {
    pct: 0,
    scope: 'Tier 3 · Outpost Specialist Scope (0% Galactic Impact)',
    desc: 'Commissioned specialist. Unlocks local charters and outpost operations without altering galactic power.',
  },
  4: {
    pct: 0,
    scope: 'Tier 4 · Municipal Directorate Scope (0% Galactic Impact)',
    desc: 'Mid-level officer. Your calls affect municipal logistics and personal career trajectory.',
  },
  5: {
    pct: 0,
    scope: 'Tier 5 · Local System Command (0% Galactic Impact)',
    desc: 'Senior local commander. Operations remain tactical; Tier 6 unlocks Faction Preservation.',
  },
  6: {
    pct: 0,
    scope: 'Tier 6 · Regional Officer / Envoy (0% Galactic Impact)',
    desc: 'Unlocks Faction Preservation during era crises. True galactic impact begins at Tier 14+.',
  },
  7: {
    pct: 0,
    scope: 'Tier 7 · Senior Theater Commander (0% Galactic Impact)',
    desc: 'Senior command clearance with Doctrine Cabinet access; Threshold of Supremacy begins at Tier 14.',
  },
  8: {
    pct: 0,
    scope: 'Tier 8 · Inner-Circle Deputy (0% Galactic Impact)',
    desc: 'Influential deputy inside high institutions, still bound by Supreme Command policy.',
  },
  9: {
    pct: 0,
    scope: 'Tier 9 · High Council Elder / Admiral (0% Galactic Impact)',
    desc: 'Formidable institutional voice nearing the Threshold of Supremacy at Tier 14.',
  },
  10: {
    pct: 0,
    scope: 'Tier 10 · Senior Moff / Directorate Chief (0% Galactic Impact)',
    desc: 'Commands vast sector resources under executive authority; still beneath galactic-altering power.',
  },
  11: {
    pct: 0,
    scope: 'Tier 11 · High Sovereign Designate (0% Galactic Impact)',
    desc: 'Senior executive leader approaching the Tier 14 Threshold of Supremacy.',
  },
  12: {
    pct: 0,
    scope: 'Tier 12 · Grand Executive / Head of Command (0% Galactic Impact)',
    desc: 'Commands great faction institutions, though rival blocs still limit galactic reach until Tier 14+.',
  },
  13: {
    pct: 0,
    scope: 'Tier 13 · Mythic Conclave Leader (0% Galactic Impact)',
    desc: 'Unlocks Multi-System Sector Concords one step below the Tier 14 Threshold of Supremacy.',
  },
  14: {
    pct: 25,
    scope: 'Tier 14 · Threshold of Supremacy (25% Galactic Impact)',
    desc: 'First rank with true galactic-scale sector impact. Unlocks Heir Investiture; one more rank claims True Supremacy.',
  },
  15: {
    pct: 45,
    scope: 'Tier 15 · True Supremacy Sovereign (45% Galactic Impact)',
    desc: 'Full Sovereign Seat unlocked: Throne stipend, +1 bonus annual AP, live Galaxy Reactions, Canon Divergence, and Heir Prestige.',
  },
  16: {
    pct: 60,
    scope: 'Tier 16 · Oversector Vassal Suzerain & Hegemon (60% Galactic Impact)',
    desc: 'Echelon VI Galactic Hegemon compelling rival star systems into tributary vassalage with 5 Policy Charter slots.',
  },
  17: {
    pct: 72,
    scope: 'Tier 17 · Orbital Superweapon & Deterrence Architect (72% Galactic Impact)',
    desc: 'Commander of star-system deterrence arrays capable of shattering hostile coalitions across entire sectors.',
  },
  18: {
    pct: 84,
    scope: 'Tier 18 · Dynastic Sovereign-Regent & 5-Slot Cabinet (84% Galactic Impact)',
    desc: 'Echelon VII Founder of binding Dynastic Succession Laws with +2 bonus AP (9/yr), 5 Doctrine Slots, and 6 Council seats.',
  },
  19: {
    pct: 93,
    scope: 'Tier 19 · Transcendent Force & Galactic Conclave Sovereign (93% Galactic Impact)',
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
  return job.rankTier >= 15;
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
    job.promotionPath?.branchJobIds && job.promotionPath.branchJobIds.length > 0
      ? job.promotionPath.branchJobIds
      : job.promotion_paths && job.promotion_paths.length > 0
        ? job.promotion_paths
        : job.promotionPath?.nextJobId
          ? [job.promotionPath.nextJobId]
          : [];

  const validNext = branchIds
    .map((id) => catalog.jobs.find((j) => j.id === id))
    .filter((j): j is JobData => Boolean(j));

  if (validNext.length === 0) {
    return {
      isTrackApex: job.rankTier >= 15,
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
      curr.promotionPath?.branchJobIds && curr.promotionPath.branchJobIds.length > 0
        ? curr.promotionPath.branchJobIds
        : curr.promotion_paths && curr.promotion_paths.length > 0
          ? curr.promotion_paths
          : curr.promotionPath?.nextJobId
            ? [curr.promotionPath.nextJobId]
            : [];
    for (const nid of nextIds) {
      const nj = catalog.jobs.find((j) => j.id === nid);
      if (nj && !visited.has(nj.id)) queue.push(nj);
    }
  }

  return {
    isTrackApex: job.rankTier >= 15,
    maxTrackTier: maxTier,
  };
}

export function isSupremeJob(job: JobData | undefined, _catalog: GameCatalog): boolean {
  // True Supremacy is a Tier 15+ gate. No promotion graph traversal is needed.
  return !!job && job.rankTier >= 15;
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
    /\b(senate|senator|senatorial|aide|diplomat|diplomatic|attach[eé]|chancellor|arch-chancellor|moff|governor|minister|ministry|ambassador|representative|magistrate|justice|mayor|vizier|prefect|commissar|councilor|chief of state|head of state|parliament|legislat|legislation|legislative|lobbyist|envoy|delegate|compnor|isb|intelligence|spy|agent|watcher|fulcrum|speaker|chair|treaty|sovereign|protector|emperor|empress|suzerain|dynastic|luminary)\b/.test(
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
  if (!job || !isJobAgeEligible(state.age, job)) {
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
  const isTrackApex = rawTrack.isTrackApex;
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

export const TIER_ROMAN_NUMERALS: Record<number, string> = {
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

export const DIRECTIVE_CATEGORY_LABELS: Record<GalacticDirectiveId, string> = {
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
