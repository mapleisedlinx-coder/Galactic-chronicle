import type {
  AlternateEraState,
  CareerAuthorityTrack,
  CharacterState,
  ChronicleEntry,
  EraData,
  EraTransition,
  EventData,
  GameCatalog,
  GalacticDecreeRecord,
  GalacticDirectiveId,
  GalacticDirectiveOption,
  GalacticDirectiveResult,
  GalacticMilestone,
  GalacticTimelineState,
  JobData,
  LoreEntry,
  StatModifiers,
  TierAuthorityProfile,
  TransitionChoice,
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
 * Non-linear Tier Impact Curve:
 * Lower tiers (1-2) have minimal galactic impact (5%-12%), mid tiers (3-4) have planetary impact (22%-35%),
 * senior tiers (5-6) have sector impact (50%-68%), and high command / supreme tiers (7-10) have
 * galaxy-shaping impact (84%-100%).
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
    pct: 12,
    scope: 'Tier 2 · District / Platoon Scope (12% Galactic Impact)',
    desc: 'Junior operative rank. Influence is confined to local spaceport districts and minor garrison precincts.',
  },
  3: {
    pct: 22,
    scope: 'Tier 3 · Planetary Outpost Scope (22% Galactic Impact)',
    desc: 'Commissioned specialist. Unlocks Planetary Charters & Garrison Orders affecting a single world.',
  },
  4: {
    pct: 35,
    scope: 'Tier 4 · Planetary Directorate Scope (35% Galactic Impact)',
    desc: 'Mid-level command. Your decrees shift planetary trade tariffs, local defenses, and municipal stability.',
  },
  5: {
    pct: 50,
    scope: 'Tier 5 · Star System / Battle Group Scope (50% Galactic Impact)',
    desc: 'Senior command rank. Unlocks Sector Mobilization and Planetary Annexation / Liberation campaigns.',
  },
  6: {
    pct: 68,
    scope: 'Tier 6 · Sector Council / Fleet Scope (68% Galactic Impact)',
    desc: 'Regional power broker (Senator, Fleet Commodore, Jedi Master, Kajidic Lord). Can contest star systems and challenge apex leadership.',
  },
  7: {
    pct: 84,
    scope: 'Tier 7 · Oversector High Command Scope (84% Galactic Impact)',
    desc: 'Galactic High Command. Unlocks Supreme Galactic Decrees, Multi-System Theater Offensives, and Timeline Divergence Operations.',
  },
  8: {
    pct: 92,
    scope: 'Tier 8 · Grand Theater Directorate (92% Galactic Impact)',
    desc: 'Inner-circle leadership. Your strategic doctrines reshape hyperlane alliances and core-world military balance.',
  },
  9: {
    pct: 96,
    scope: 'Tier 9 · Supreme High Council / Grand Command (96% Galactic Impact)',
    desc: 'Supreme warlord, Grand Admiral, or High Council leader capable of rewriting galactic borders and defying predetermined eras.',
  },
  10: {
    pct: 100,
    scope: 'Tier 10 · Apex Galactic Sovereign (100% Galactic Impact)',
    desc: 'Supreme Chancellor, Supreme Commander, Grand Master, or Dark Sovereign. Every decree echoes across a thousand star systems.',
  },
};

export function getTierImpactPercentage(rankTier: number, isTrackApex = false): number {
  const clamped = clamp(rankTier, 0, 10);
  const base = TIER_IMPACT_TABLE[clamped]?.pct ?? 0;
  if (isTrackApex && clamped >= 5 && base < 88) {
    return 88;
  }
  return base;
}

/**
 * Determines the highest rank tier reachable along a job's promotion graph,
 * and whether the job sits at the apex of its career ladder.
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
    return { isTrackApex: job.rankTier >= 5, maxTrackTier: job.rankTier };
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

  return { isTrackApex: false, maxTrackTier: maxTier };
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
    /\b(smuggler|bounty|syndicate|cartel|fixer|spice|pirate|enforcer|crime|kajidic|daimyo|capo)\b/.test(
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
    /\b(senat|chancellor|moff|governor|minister|ambassador|representative|magistrate|mayor|vizier|prefect|commissar|councilor|chief of state|head of state|parliament|legislat|diplomat|lobbyist|envoy|delegate|compnor|isb|intelligence|spy|agent|watcher|fulcrum)\b/.test(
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

  const { isTrackApex, maxTrackTier } = getJobTrackInfo(job, catalog);
  const { trackCategory, trackTitle } = classifyCareerAuthorityTrack(job);
  const rankTier = clamp(job.rankTier, 1, 10);
  const effectiveAuthorityTier =
    isTrackApex && rankTier >= 5 ? Math.max(rankTier, 8) : rankTier;
  const impactPct = getTierImpactPercentage(rankTier, isTrackApex);
  const entry = TIER_IMPACT_TABLE[rankTier] ?? TIER_IMPACT_TABLE[1];

  return {
    rankTier,
    maxTrackTier,
    isTrackApex,
    effectiveAuthorityTier,
    impactPct,
    scopeLabel: isTrackApex
      ? `${entry.scope.split('(')[0].trim()} · Track Apex (${impactPct}% Galactic Impact)`
      : entry.scope,
    tierDescription: entry.desc,
    trackCategory,
    trackTitle,
  };
}

const PROCEDURAL_JOB_REGISTRY = new Map<string, JobData>();
const PROCEDURAL_EVENT_REGISTRY = new Map<string, EventData>();

export function registerProceduralJobsAndEvents(
  jobs: JobData[] = [],
  events: EventData[] = []
): void {
  for (const j of jobs) {
    PROCEDURAL_JOB_REGISTRY.set(j.id, j);
  }
  for (const e of events) {
    PROCEDURAL_EVENT_REGISTRY.set(e.id, e);
  }
}

export function registerProceduralStateContent(state: CharacterState | null | undefined): void {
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
    PROCEDURAL_JOB_REGISTRY.set(foundInState.id, foundInState);
    return foundInState;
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
  planetTitle: string;
  planetSub: string;
  planetLore: string;
  sectorTitle: string;
  sectorSub: string;
  sectorLore: string;
  annexTitle: string;
  annexSub: string;
  annexLore: string;
  decreeTitle: string;
  decreeSub: string;
  decreeLore: string;
  theaterTitle: string;
  theaterSub: string;
  theaterLore: string;
  purgeTitle: string;
  purgeSub: string;
  purgeLore: string;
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
    planetTitle: 'Enact Planetary Trade & Tariff Charter',
    planetSub: 'Levy customs duties and fund orbital starport expansion on your current world.',
    planetLore: 'Canon/Legends: Galactic Senate Commerce & Free Trade Zone Acts',
    sectorTitle: 'Issue Sector Defense & Taxation Mandate',
    sectorSub: 'Mobilize sector judiciary task forces and realign regional senate delegations.',
    sectorLore: 'Legends: Sector Governance & Judicial Department Mobilization Edict',
    annexTitle: 'Diplomatic Plebiscite & System Annexation',
    annexSub: 'Flip planetary sovereignty to your faction via emergency senate charter and garrison backing.',
    annexLore: 'Canon/Legends: Ruusan Reformation Sector Realignment Clauses',
    decreeTitle: 'Proclaim Supreme Chancellery Galactic Decree',
    decreeSub: 'Enact galaxy-wide constitutional law reshaping faction hegemony, salaries, and military authority.',
    decreeLore: 'Canon/Legends: Reflex Amendment & Supreme Executive Emergency Powers',
    theaterTitle: 'Grand Coalition Hyperlane Accord',
    theaterSub: 'Bring up to 2 contested star systems along the Hydian Way & Perlemian Route under your banner.',
    theaterLore: 'Legends: Corellian Treaty & Perlemian Trade Route Concordat',
    purgeTitle: 'Convene Grand Tribunal & Cabinet Purge',
    purgeSub: 'Expel corrupt oligarchs, erase political scandal risk, and consolidate supreme chamber loyalty.',
    purgeLore: 'Canon/Legends: Senate Bureau of Intelligence Anti-Corruption Purge',
    divergeTitle: 'Rewrite Galactic Constitution — Forge Alternate Era',
    divergeSub: 'Break from predetermined history and inaugurate a new Canon/Legends galactic order under your rule.',
    divergeLore: 'Canon/Legends Divergence: Ruusan Restoration / Galactic Federation Triumvirate',
    primaryStat: 'charisma',
  },
  military: {
    fieldTitle: 'Squad Perimeter Patrol & Recon',
    fieldSub: 'Lead a local garrison patrol sweep; sharpens combat readiness with minimal galactic ripple.',
    fieldLore: 'Canon/Legends: Standard Infantry & Starfighter Flight Manual',
    planetTitle: 'Fortify Planetary Shield & Orbital Garrison',
    planetSub: 'Deploy orbital defense platforms and heavy walker battalions across the current world.',
    planetLore: 'Canon/Legends: Kuat Drive Yards Planetary Defense Grid Doctrine',
    sectorTitle: 'Mobilize Sector Armada & Hyperlane Blockade',
    sectorSub: 'Lock down regional hyperspace beacons and interdict rival supply convoys.',
    sectorLore: 'Legends: Anaxes War College Sector Battle Group Doctrine',
    annexTitle: 'Spearhead Planetary Invasion & Liberation',
    annexSub: 'Launch a combined-arms orbital drop to seize control of a contested planet for your faction.',
    annexLore: 'Canon/Legends: Outer Rim Sieges & Orbital Drop Shock Doctrine',
    decreeTitle: 'Enact Supreme High Command War Doctrine',
    decreeSub: 'Implement a galaxy-wide fleet & army reorganization under your supreme generalship.',
    decreeLore: 'Canon/Legends: Grand Admiral Thrawn & Tarkin Strategic Armada Directives',
    theaterTitle: 'Launch Grand Theater Hyperlane Offensive',
    theaterSub: 'Blitz 2 rival-held star systems in a coordinated dreadnought and ground campaign.',
    theaterLore: 'Legends: Operation Domino, Ciutric Offensive & Hydian Way Blitz',
    purgeTitle: 'Court-Martial Incompetent Brass & Reorganize Staff',
    purgeSub: 'Replace political appointees with battle-tested veterans, clearing heat and boosting command morale.',
    purgeLore: 'Canon/Legends: Anaxes High Command Staff Overhaul',
    divergeTitle: 'Seize Galactic Destiny — Forge Alternate Military Era',
    divergeSub: 'Defy predetermined history via supreme military intervention and establish a new galactic regime.',
    divergeLore: 'Canon/Legends Divergence: Thrawn Ascendancy / Neo-Crusader Imperium / Sovereign Vanguard',
    primaryStat: 'combat',
  },
  force: {
    fieldTitle: 'Sanctum Meditation & Local Watch',
    fieldSub: 'Assist local seekers and calm minor disturbances in the Force (Minimal Galactic Impact).',
    fieldLore: 'Canon/Legends: Path of the Initiate & Tythonian Meditation',
    planetTitle: 'Consecrate Planetary Force Enclave & Praxeum',
    planetSub: 'Establish a training sanctum and kyber resonance ward on the current planet.',
    planetLore: 'Legends: Ossus, Dantooine & Dromund Kaas Enclave Charters',
    sectorTitle: 'Dispatch Sector Watchmen & Holocron Crusade',
    sectorSub: 'Project Force authority across an entire sector to counter rival adepts and corruption.',
    sectorLore: 'Legends: Jedi Watchman System & Sith Sector Overseer Mandate',
    annexTitle: 'Claim Planetary Force Nexus & Flip Allegiance',
    annexSub: 'Channel the planet’s Force vergence to realign its ruling council with your Order.',
    annexLore: 'Canon/Legends: Vergence Consecration of Ilum, Korriban, Tython & Lothal',
    decreeTitle: 'Proclaim Grand Conclave Edict of the Force',
    decreeSub: 'Bind the galaxy’s Force traditions under a supreme doctrinal edict from the High Council.',
    decreeLore: 'Canon/Legends: Conclave of Katarr, Ruusan Concordat & Citadel of Dromund Kaas',
    theaterTitle: 'Ignite Great Galactic Crusade / Illumination Wave',
    theaterSub: 'Sweep 2 contested star systems into your Order’s sphere through battle meditation and fleet coordination.',
    theaterLore: 'Legends: Bastila Shan & Nomi Sunrider Battle Meditation Campaigns',
    purgeTitle: 'Purify the High Council & Expel Heretics',
    purgeSub: 'Root out schismatics and shadow infiltrators, restoring absolute doctrinal unity.',
    purgeLore: 'Canon/Legends: First Schism, Covenant Audit & Dark Council Kaggath',
    divergeTitle: 'Reshape the Living Force — Forge Alternate Era',
    divergeSub: 'Shatter predetermined destiny at the galaxy’s nexus and birth an alternate Force-ruled timeline.',
    divergeLore: 'Canon/Legends Divergence: World Between Worlds / Je’daii Balance / Reborn Sith Imperium',
    primaryStat: 'forceLevel',
  },
  underworld: {
    fieldTitle: 'Street Corner Shakedown & Courier Drop',
    fieldSub: 'Run local protection rackets and dockside dead-drops (Minimal Galactic Impact).',
    fieldLore: 'Canon/Legends: Nar Shaddaa Promenade Street Code',
    planetTitle: 'Establish Planetary Shadowport & Spice Monopoly',
    planetSub: 'Buy off planetary customs officials and corner the local black-market hyperlane.',
    planetLore: 'Legends: Booster Terrik’s Errant Venture & Smugglers’ Alliance',
    sectorTitle: 'Enforce Sector Syndicate Tariff & Bounty Lockdown',
    sectorSub: 'Levy protection tributes on every merchant convoy transiting the sector.',
    sectorLore: 'Canon/Legends: Hutt Kajidic & Black Sun Vigo Sector Partition',
    annexTitle: 'Hostile Syndicate Takeover of Planetary Government',
    annexSub: 'Install puppet magistrates and cartel enforcers to flip the planet to your syndicate.',
    annexLore: 'Canon/Legends: Shadow Collective Takeover of Mandalore & Tatooine',
    decreeTitle: 'Convene Grand Kajidic & Crimson Syndicate Pact',
    decreeSub: 'Unite the galaxy’s underworld cartels under your supreme criminal sovereignty.',
    decreeLore: 'Canon/Legends: Treaty of Vontor, Crimson Dawn Auction & Tyber Zann Consortium',
    theaterTitle: 'Kessel-to-Corellia Smuggling Corridor Blitz',
    theaterSub: 'Seize underworld and political control of 2 lucrative star systems along the Spice Triangle.',
    theaterLore: 'Legends: The Triellus Trade Route & Kessel Run Cartel Hegemony',
    purgeTitle: 'Eliminate Rival Vigos & Scrub Galactic Warrants',
    purgeSub: 'Purge turncoats, wipe sector bounty registries, and reset Galactic Heat & Scandal Risk.',
    purgeLore: 'Legends: Prince Xizor & Maul’s Shadow Collective Purge',
    divergeTitle: 'Crown the Underworld Corporatocracy — Forge Alternate Era',
    divergeSub: 'Buy out galactic war debts and overthrow Core governments to inaugurate a Syndicate Era.',
    divergeLore: 'Canon/Legends Divergence: Nar Shaddaa Shadow Hegemony / Hutt-Crimson Imperium',
    primaryStat: 'charisma',
  },
  corporate_science: {
    fieldTitle: 'Local Workshop Calibration & Ledger Audit',
    fieldSub: 'Complete standard technical shifts and local guild contracts (Minimal Galactic Impact).',
    fieldLore: 'Canon/Legends: Corellian Engineering Guild Apprentice Standards',
    planetTitle: 'Charter Planetary Foundry & Bacta Research Hub',
    planetSub: 'Expand orbital drydocks and kolto/bacta refineries on your current world.',
    planetLore: 'Canon/Legends: Kuat Drive Yards, Czerka Corp & Thyferra Zaltin Cartel',
    sectorTitle: 'Automate Sector Hyperlane Logistics & Patents',
    sectorSub: 'Deploy droid foundries and hyperspace relay arrays across the sector.',
    sectorLore: 'Canon/Legends: San Tekka Hyperspace Prospecting & Techno Union Charter',
    annexTitle: 'Corporate Buyout of Planetary Administration',
    annexSub: 'Acquire the planet’s sovereign debt and place its starports under your faction’s charter.',
    annexLore: 'Legends: Corporate Sector Authority (CSA) & InterGalactic Banking Clan Foreclosure',
    decreeTitle: 'Enact Galactic Technocratic & Commerce Concordat',
    decreeSub: 'Standardize hyperdrive beacons, banking reserves, and shipyard quotas across the galaxy.',
    decreeLore: 'Canon/Legends: Amaxine Station Relay Grid & Corellian Engineering Monopoly',
    theaterTitle: 'Acquire Multi-System Shipyard & Mining Belt',
    theaterSub: 'Bring 2 industrial star systems under your faction’s economic and political banner.',
    theaterLore: 'Legends: Fondor, Kuat & Mon Cala Industrial Triumvirate',
    purgeTitle: 'Restructure Board Directorate & Clear Audits',
    purgeSub: 'Dismiss corrupt auditors, scrub regulatory heat, and surge market dividends.',
    purgeLore: 'Legends: Muunilinst Banking Clan Sovereign Audit',
    divergeTitle: 'Inaugurate the Technocratic Golden Age — Forge Alternate Era',
    divergeSub: 'Supersede warring empires with a galaxy-spanning Corporate & Scientific Commonwealth.',
    divergeLore: 'Canon/Legends Divergence: StarForge Industrial Renaissance / Corporate Commonwealth',
    primaryStat: 'intellect',
  },
};

function selectTargetPlanetForAnnexation(
  state: CharacterState,
  catalog: GameCatalog
): { planetId: string; planetName: string } {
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
 * Generates the 8 tier-scaled Galactic Command & Sovereignty Directives for the character's
 * current role, demonstrating clearly how lower tiers have tiny local impact while higher tiers
 * unlock planetary annexation, supreme decrees, theater offensives, and timeline divergence.
 */
export function getGalacticDirectivesForCharacter(
  state: CharacterState,
  catalog: GameCatalog
): GalacticDirectiveOption[] {
  const profile = getTierAuthorityProfile(state, catalog);
  const tpl = TRACK_DIRECTIVE_TEMPLATES[profile.trackCategory];
  const job = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  const salaryBase = job?.salary ?? 1500;
  const effTier = profile.effectiveAuthorityTier;
  const rawTier = profile.rankTier;
  const targetPlanet = selectTargetPlanetForAnnexation(state, catalog);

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

  // Notice how factionPowerShift and rewardCredits scale steeply with rankTier / impactPct
  const fieldShift = rawTier <= 2 ? 1 : 2;
  const planetShift = clamp(Math.round(3 * (profile.impactPct / 30)), 2, 6);
  const sectorShift = clamp(Math.round(6 * (profile.impactPct / 55)), 4, 10);
  const annexShift = clamp(Math.round(8 * (profile.impactPct / 60)), 5, 14);
  const decreeShift = clamp(Math.round(15 * (profile.impactPct / 88)), 10, 20);
  const theaterShift = clamp(Math.round(18 * (profile.impactPct / 90)), 12, 24);
  const divergeShift = clamp(Math.round(25 * (profile.impactPct / 92)), 18, 30);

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
      rewardCredits: Math.max(200, Math.round(salaryBase * 0.12)),
      impactScaleLabel: `Local Scope · +${fieldShift}% Faction Influence`,
      factionPowerShift: fieldShift,
      successChance: computeOdds(1, 30),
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
      rewardCredits: Math.max(900, Math.round(salaryBase * 0.35)),
      impactScaleLabel: `Planetary Scope · +${planetShift}% Faction Hegemony`,
      factionPowerShift: planetShift,
      successChance: computeOdds(3, 45),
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
      rewardCredits: Math.max(2400, Math.round(salaryBase * 0.55)),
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
      rewardCredits: Math.max(4200, Math.round(salaryBase * 0.85)),
      impactScaleLabel: `System Conquest · Flips ${targetPlanet.planetName} +${annexShift}% Hegemony`,
      factionPowerShift: annexShift,
      successChance: computeOdds(5, 62),
      primaryStat: tpl.primaryStat,
      targetPlanetId: targetPlanet.planetId,
      targetPlanetName: targetPlanet.planetName,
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
      costCredits: Math.max(3500, Math.round((salaryBase * 0.45) / 100) * 100),
      rewardCredits: Math.max(8500, Math.round(salaryBase * 1.35)),
      impactScaleLabel: `Galactic Sovereign · Permanent Decree +${decreeShift}% Hegemony`,
      factionPowerShift: decreeShift,
      successChance: computeOdds(7, 68),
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
      rewardCredits: Math.max(11000, Math.round(salaryBase * 1.6)),
      impactScaleLabel: `Multi-System Theater · Annexes 2 Worlds +${theaterShift}% Hegemony`,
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
      rewardCredits: Math.max(6000, Math.round(salaryBase * 0.95)),
      impactScaleLabel: `Supreme Overhaul · Purges Scandal/Heat & Consolidates Rule`,
      factionPowerShift: Math.max(8, Math.round(decreeShift * 0.7)),
      successChance: computeOdds(7, 64),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'diverge_timeline',
      title: tpl.divergeTitle,
      subtitle: tpl.divergeSub,
      loreReference: tpl.divergeLore,
      minTier: 7,
      unlocked: effTier >= 7,
      lockReason:
        effTier >= 7
          ? null
          : `Unlocks at Rank Tier 7+ or Track Apex — Only galactic leaders can break predetermined eras`,
      costCredits: Math.max(5000, Math.round((salaryBase * 0.6) / 100) * 100),
      rewardCredits: Math.max(15000, Math.round(salaryBase * 2.0)),
      impactScaleLabel: `TIMELINE DIVERGENCE · Breaks Predetermined Era (+${divergeShift}% Hegemony)`,
      factionPowerShift: divergeShift,
      successChance: computeOdds(7, 70),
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
    id: 'div_cw_sovereign_republic',
    eraIds: ['clone_wars'],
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
    sovereignRankLabel: 'Tier X · Arch-Chancellor & Protector of the Senate',
    codexTitle: 'The Unbroken Republic & Fall of Sidious',
    codexBodyTemplate:
      'In an alternate turning point of the Clone Wars, {name} marshaled loyal Republic fleets and Senate intelligence to expose the Sith conspiracy inside 500 Republica. With the inhibitor chip directive purged and the Techno Union nationalized, the Galactic Empire never rose.',
    keyFigures: ['Bail Organa', 'Mon Mothma', 'Admiral Yularen', 'Commander Rex', 'Padmé Amidala'],
  },
  {
    id: 'div_cw_jedi_concordat',
    eraIds: ['clone_wars'],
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
    sovereignRankLabel: 'Tier X · Grand Master of the Living Force',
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
    sovereignRankLabel: 'Tier X · Confederate Sovereign & Supreme Strategist',
    codexTitle: 'Triumph of Raxus & The Decentralized Galaxy',
    codexBodyTemplate:
      'When {name} uncovered the secret Mustafar shutdown relays and fortified Raxus Parliament with cortosis-armored dreadnoughts, the Confederacy of Independent Systems broke Core World hegemony forever.',
    keyFigures: ['Mina Bonteri', 'Admiral Trench', 'General Kalani', 'Avi Singh', 'Wat Tambor'],
  },
  {
    id: 'div_mandalorian_imperium',
    eraIds: ['mandalorian_wars', 'old_republic', 'clone_wars', 'reign_of_empire', 'new_republic'],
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
    sovereignRankLabel: "Tier X · Sole Ruler of the Mandalorian Imperium",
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
    sovereignRankLabel: 'Tier X · Supreme Warlord of the Empire of the Hand',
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
    sovereignRankLabel: 'Tier X · Dark Lord of the Sith Imperium',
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
    sovereignRankLabel: 'Tier X · Chief of State of the GFFA',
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
    sovereignRankLabel: 'Tier X · Grand Sovereign of the Five Syndicates',
    codexTitle: 'The Golden Hutt-Crimson Concordat of Nar Shaddaa',
    codexBodyTemplate:
      'When warring galactic governments bankrupted their treasuries, {name} foreclosed on entire sector fleets, crowning Nar Shaddaa as the true financial capital of the galaxy.',
    keyFigures: ['Qi’ra', 'Jabba Desilijic Tiure', 'Tyber Zann', 'Prince Xizor', 'Greef Karga'],
  },
  {
    id: 'div_jedaii_balance_hegemony',
    eraIds: ['dawn_of_jedi', 'high_republic', 'new_jedi_order'],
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
    sovereignRankLabel: 'Tier X · Sovereign Keeper of Ashla & Bogan',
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

  // Match curated Canon/Legends divergence template first, or synthesize procedurally on multi-divergences
  let matched = scenarioOverrideId
    ? CANON_LEGENDS_DIVERGENCE_MATRICES.find((m) => m.id === scenarioOverrideId)
    : undefined;

  if (!matched && nextDivCount === 1) {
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
    matched?.crisisVector ??
    PROCEDURAL_CRISIS_VECTORS[
      (Math.abs(state.currentYear) + nextDivCount * 5) % PROCEDURAL_CRISIS_VECTORS.length
    ];

  const eraName =
    matched && nextDivCount === 1
      ? matched.name
      : `The ${adj} ${facShort} ${form}`;
  const shortName =
    matched && nextDivCount === 1
      ? matched.shortName
      : `${facShort} ${form.split(' ')[1] ?? 'Order'}`;

  const founderTitle = currentJob?.title ?? 'Supreme Galactic Leader';
  const summary =
    matched && nextDivCount === 1
      ? matched.summaryTemplate
          .replace('{name}', state.name)
          .replace('{title}', founderTitle)
      : `In ${formatYear(state.currentYear)}, ${state.name} (${founderTitle}) broke the predetermined course of galactic history, establishing ${eraName} under ${currentFaction?.name ?? state.factionId} hegemony while confronting the ${crisis}.`;

  const sovereignJobId = `alt_sovereign_${state.eraId}_${state.factionId}_${nextDivCount}`;
  const baseSalary = Math.max(currentJob?.salary ?? 28000, 36000);
  const sovereignTitle =
    matched?.sovereignJobTitle ?? `Supreme Sovereign of ${eraName}`;
  const sovereignRankLabel =
    matched?.sovereignRankLabel ?? `Tier X · Supreme Founder of ${shortName}`;

  const proceduralJobs: JobData[] = [
    {
      id: sovereignJobId,
      title: sovereignTitle,
      era: [state.eraId],
      faction: state.factionId,
      rankTier: 10,
      rankLabel: sovereignRankLabel,
      salary: Math.round(baseSalary * 1.35),
      requirements: {
        minAge: 22,
        minFactionRep: 35,
        minStats: {},
        force: {
          requiredSensitive: Boolean(currentJob?.requirements.force.requiredSensitive),
        },
      },
      promotionPath: {
        nextJobId: null,
        yearsRequired: 99,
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
      rankTier: 9,
      rankLabel: 'Tier IX · Supreme Theater Commander',
      salary: Math.round(baseSalary * 1.15),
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
      rankTier: 8,
      rankLabel: 'Tier VIII · High Council Archon',
      salary: Math.round(baseSalary * 0.95),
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
      matched?.loreTradition ??
      `Canon & Legends Procedural Synthesis — ${facShort} Divergence #${nextDivCount}`,
    crisisVector: crisis,
    salaryMultiplier: matched?.salaryMultiplier ?? 1.35,
    livingCostModifier: matched?.livingCostModifier ?? 0.94,
    wartimeIntensity: matched?.wartimeIntensity ?? 'cold_war_standoff',
    proceduralJobs,
    proceduralEvents,
    proceduralMilestones,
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
  rng: RngFn = Math.random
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
  if (state.credits < directive.costCredits) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: `Need ${directive.costCredits.toLocaleString()} credits to authorize ${directive.title}.`,
    };
  }

  const profile = getTierAuthorityProfile(state, catalog);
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

  // Special Case: Timeline Divergence at Tier 7+ / Track Apex
  if (directiveId === 'diverge_timeline') {
    const altEra = generateProceduralAlternateEra(state, catalog, undefined, rng);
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

    const newDecree: GalacticDecreeRecord = {
      id: `decree_div_${state.currentYear}_${nextDecrees.length + 1}`,
      title: `Founding Charter of ${altEra.name}`,
      loreReference: altEra.loreTradition,
      enactedYear: state.currentYear,
      enactedByTitle: sovereignJob?.title ?? currentJob?.title ?? 'Supreme Sovereign',
      factionId: state.factionId,
      rankTier: Math.max(profile.rankTier, 10),
      impactPct: 100,
      summary: altEra.summary,
      annualCreditModifier: 4500,
      statBonus: { charisma: 4, intellect: 4, combat: 3, morale: 12 },
    };
    nextDecrees.unshift(newDecree);

    const netCredits = state.credits - directive.costCredits + directive.rewardCredits;
    nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + 22, -100, 100);

    // Promote player to the newly created Tier 10 Sovereign role of their alternate timeline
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
        rankTier: 10,
        startYear: state.currentYear,
        endYear: null,
        yearsServed: 0,
      });
    }

    const entry: ChronicleEntry = {
      id: `chron_div_${state.currentYear}_${state.chronicle.length + 1}`,
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `TIMELINE DIVERGENCE: ${altEra.name}`,
      body: `[Tier ${profile.rankTier} Sovereign Impact · ${altEra.loreTradition}] ${altEra.summary} Systems realigned: ${flippedNames.join(', ')}. Predetermined historical eras have been superseded by your new galactic order!`,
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
        highestRankTier: 10,
        careerHistory,
        credits: netCredits,
        peakCredits: Math.max(state.peakCredits, netCredits),
        factionRep: nextRep,
        politicalCorruption: 0,
        galactic_heat: 0,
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

  // Standard & High-Tier Directives (Field, Planetary, Sector, Annex, Supreme Decree, Theater Offensive, Purge)
  if (!succeeded) {
    const minorLoss = Math.round(directive.costCredits);
    const nextCredits = state.credits - minorLoss;
    nextRep[state.factionId] = clamp(
      (nextRep[state.factionId] ?? 0) - (directive.minTier >= 7 ? 6 : 2),
      -100,
      100
    );
    const failEntry: ChronicleEntry = {
      id: `chron_dir_fail_${state.currentYear}_${state.chronicle.length + 1}`,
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
  nextPower[state.factionId] = clamp(
    (nextPower[state.factionId] ?? 45) + directive.factionPowerShift,
    5,
    100
  );
  // Reduce rival faction power proportionally at Tier 5+
  if (profile.effectiveAuthorityTier >= 5 && currentFaction) {
    for (const rivId of currentFaction.rivals) {
      if (typeof nextPower[rivId] === 'number') {
        nextPower[rivId] = clamp(
          nextPower[rivId] - Math.max(2, Math.round(directive.factionPowerShift * 0.6)),
          5,
          100
        );
      }
    }
  }

  let extraNarrative = '';
  let nextCorruption = state.politicalCorruption ?? 0;
  let nextHeat = state.galactic_heat ?? 0;
  let nextStability = gState.galacticStability;

  if (directiveId === 'annex_planet' && directive.targetPlanetId) {
    nextOverrides[directive.targetPlanetId] = state.factionId;
    extraNarrative = ` Planetary sovereignty of ${directive.targetPlanetName} has flipped to ${facName}!`;
    nextStability = clamp(nextStability + 4, 0, 100);
  } else if (directiveId === 'theater_offensive') {
    const captured: string[] = [];
    for (const p of catalog.planets) {
      if (captured.length >= 2) break;
      if (getEffectivePlanetController(state, p.id, catalog) !== state.factionId) {
        nextOverrides[p.id] = state.factionId;
        captured.push(p.name);
      }
    }
    if (captured.length > 0) {
      extraNarrative = ` Multi-system offensive brought ${captured.join(' & ')} under ${facName} control!`;
    }
    nextStability = clamp(nextStability + 6, 0, 100);
  } else if (directiveId === 'supreme_decree') {
    const decreeRecord: GalacticDecreeRecord = {
      id: `decree_${state.currentYear}_${nextDecrees.length + 1}`,
      title: directive.title,
      loreReference: directive.loreReference,
      enactedYear: state.currentYear,
      enactedByTitle: currentJob?.title ?? 'Supreme Commander',
      factionId: state.factionId,
      rankTier: profile.rankTier,
      impactPct: profile.impactPct,
      summary: `${directive.subtitle} (${directive.loreReference})`,
      annualCreditModifier: Math.max(1500, Math.round((currentJob?.salary ?? 10000) * 0.15)),
      statBonus: { charisma: 3, intellect: 3, morale: 6 },
    };
    nextDecrees.unshift(decreeRecord);
    extraNarrative = ` Enacted as permanent Galactic Law (+${decreeRecord.annualCreditModifier.toLocaleString()} cr/yr sovereign stipend)!`;
    nextStability = clamp(nextStability + 8, 0, 100);
  } else if (directiveId === 'purge_high_command') {
    nextCorruption = 0;
    nextHeat = 0;
    nextStability = clamp(nextStability + 10, 0, 100);
    extraNarrative = ` Purged rival saboteurs, resetting Scandal Risk and Galactic Heat to 0%!`;
  }

  const repDelta = clamp(Math.round(3 + directive.factionPowerShift * 0.75), 3, 20);
  nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + repDelta, -100, 100);
  const netCredits = state.credits - directive.costCredits + directive.rewardCredits;
  const statGain = directive.minTier >= 7 ? 4 : directive.minTier >= 5 ? 3 : 2;

  const entry: ChronicleEntry = {
    id: `chron_dir_ok_${state.currentYear}_${state.chronicle.length + 1}`,
    year: state.currentYear,
    age: state.age,
    type: directive.minTier >= 7 ? 'milestone' : 'career',
    title: `${directive.title} (${profile.impactPct}% Galactic Impact)`,
    body: `[Tier ${profile.rankTier} · ${directive.loreReference}] ${directive.subtitle}${extraNarrative} ${facName} Hegemony +${directive.factionPowerShift}%, Standing +${repDelta}, Net +${(directive.rewardCredits - directive.costCredits).toLocaleString()} cr.`,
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
    message: `${directive.title} succeeded!${extraNarrative} (${facName} Hegemony +${directive.factionPowerShift}%, +${directive.rewardCredits.toLocaleString()} cr)`,
    state: {
      ...state,
      credits: netCredits,
      peakCredits: Math.max(state.peakCredits, netCredits),
      factionRep: nextRep,
      politicalCorruption: nextCorruption,
      galactic_heat: nextHeat,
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
        activeGalacticDecrees: nextDecrees.slice(0, 12),
        proceduralLoreLog: nextLoreLog.slice(0, 20),
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

/**
 * Generates High-Tier Sovereign Timeline-Divergence choices for Galactic Era Transitions
 * whenever the player holds Rank Tier 6+ or a Track Apex office (e.g. Supreme Chancellor,
 * Supreme General, Fleet Admiral, Jedi Master / Grand Master, Mand'alor, Crime Sovereign).
 */
export function getHighTierTransitionChoices(
  transition: EraTransition,
  state: CharacterState,
  catalog: GameCatalog
): TransitionChoice[] {
  const profile = getTierAuthorityProfile(state, catalog);
  if (profile.effectiveAuthorityTier < 6) {
    return [];
  }

  const currentJob = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const facShort = currentFaction?.shortName ?? state.factionId;
  const roleLabel = currentJob?.title ?? `Tier ${profile.rankTier} Commander`;

  if (transition.id === 'trans_19_bby_order_66') {
    if (state.factionId === 'galactic_republic' || state.factionId === 'jedi_order') {
      return [
        {
          id: 'high_tier_diverge_prevent_order_66',
          label: `[SOVEREIGN OVERRIDE — TIER ${profile.rankTier}] Countermand Order 66, Expose Sidious & Preserve the Republic`,
          new_faction_id: state.factionId,
          new_job_id: state.currentJobId,
          stat_changes: { charisma: 8, intellect: 8, combat: 6, morale: 16 },
          reputation_changes: { galactic_republic: 35, jedi_order: 35, cis_separatists: -25 },
          force_alignment_delta: 20,
          death_chance: 5,
          outcome_text: `Exercising your supreme authority as ${roleLabel}, you lock down Coruscant's bio-chip broadcast relays, expose Darth Sidious before the Senate Guard and Jedi High Council, and prevent the rise of the Galactic Empire—launching the Ruusan Sovereign Republic!`,
          isTimelineDivergence: true,
          minRankTier: 6,
          divergenceScenarioId:
            state.factionId === 'jedi_order'
              ? 'div_cw_jedi_concordat'
              : 'div_cw_sovereign_republic',
        },
      ];
    }
    if (state.factionId === 'cis_separatists') {
      return [
        {
          id: 'high_tier_diverge_cis_victory',
          label: `[SOVEREIGN OVERRIDE — TIER ${profile.rankTier}] Block the Mustafar Shutdown Signal & Crush Coruscant`,
          new_faction_id: 'cis_separatists',
          new_job_id: state.currentJobId,
          stat_changes: { intellect: 8, combat: 8, charisma: 6, morale: 15 },
          reputation_changes: { cis_separatists: 40, galactic_republic: -40 },
          death_chance: 6,
          outcome_text: `As ${roleLabel}, you sever Sidious's Mustafar override frequency and unleash reserve Bulwark battlecruisers against a divided Coruscant—winning the Clone Wars for the Confederate Rim Commonwealth!`,
          isTimelineDivergence: true,
          minRankTier: 6,
          divergenceScenarioId: 'div_cw_confederate_commonwealth',
        },
      ];
    }
  }

  if (transition.id === 'trans_0_bby_yavin' || transition.id === 'trans_4_aby_endor') {
    if (state.factionId === 'galactic_empire') {
      return [
        {
          id: 'high_tier_diverge_thrawn_ascendancy',
          label: `[SOVEREIGN OVERRIDE — TIER ${profile.rankTier}] Enact Grand Admiral Thrawn's Armada Doctrine & Reform the Empire`,
          new_faction_id: 'galactic_empire',
          new_job_id: state.currentJobId,
          stat_changes: { intellect: 8, combat: 8, charisma: 6, morale: 14 },
          reputation_changes: { galactic_empire: 38, rebel_alliance: -35 },
          death_chance: 4,
          outcome_text: `Using your high command authority as ${roleLabel}, you supersede Tarkin's flawed superweapon obsession, deploy TIE Defender wings and Interdictor task forces, and forge the undefeated Chiss-Imperial Strategic Ascendancy!`,
          isTimelineDivergence: true,
          minRankTier: 6,
          divergenceScenarioId: 'div_imp_thrawn_ascendancy',
        },
      ];
    }
    if (state.factionId === 'rebel_alliance') {
      return [
        {
          id: 'high_tier_diverge_gffa_early',
          label: `[SOVEREIGN OVERRIDE — TIER ${profile.rankTier}] Spark the Coruscant Fleet Mutiny & Found the Galactic Alliance (GFFA)`,
          new_faction_id: 'rebel_alliance',
          new_job_id: state.currentJobId,
          stat_changes: { charisma: 8, combat: 6, intellect: 6, morale: 16 },
          reputation_changes: { rebel_alliance: 38, galactic_empire: -40 },
          death_chance: 5,
          outcome_text: `Coordinating Alliance High Command and defecting Core sector fleets as ${roleLabel}, you liberate Coruscant years ahead of schedule and inaugurate the Legends Galactic Federation of Free Alliances!`,
          isTimelineDivergence: true,
          minRankTier: 6,
          divergenceScenarioId: 'div_rebel_galactic_alliance',
        },
      ];
    }
  }

  // Generic High-Tier Sovereign Divergence choice for any transition (Geonosis, Hosnian, Exegol, or any faction)
  return [
    {
      id: `high_tier_diverge_${transition.id}_${state.factionId}`,
      label: `[SOVEREIGN OVERRIDE — TIER ${profile.rankTier}] Defy Predetermined History & Forge a ${facShort} Alternate Era`,
      new_faction_id: state.factionId,
      new_job_id: state.currentJobId,
      stat_changes: { charisma: 7, intellect: 7, combat: 6, morale: 14 },
      reputation_changes: { [state.factionId]: 35 },
      death_chance: 4,
      outcome_text: `Wielding the full executive and military weight of ${roleLabel} (${profile.impactPct}% Galactic Impact), you refuse to let predetermined history dictate the galaxy's fate—mobilizing ${facShort} forces to inaugurate a new alternate timeline under your command!`,
      isTimelineDivergence: true,
      minRankTier: 6,
    },
  ];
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
  dispatchEntries: ChronicleEntry[];
} {
  const gState = ensureGalacticTimelineState(state, catalog);
  const profile = getTierAuthorityProfile(state, catalog);
  const nextPower = { ...gState.factionPowerBalance };
  const nextOverrides = { ...gState.planetControlOverrides };
  const nextLoreLog = [...gState.proceduralLoreLog];
  const dispatchEntries: ChronicleEntry[] = [];

  // 1. Annual stipend from enacted Supreme Galactic Decrees
  let decreeStipendTotal = 0;
  for (const dec of gState.activeGalacticDecrees) {
    decreeStipendTotal += dec.annualCreditModifier ?? 0;
  }

  // 2. Tier-scaled annual faction hegemony influence:
  // Tier 1-2 have 0 passive galactic drift; Tier 3-4 have +1; Tier 5-6 have +2; Tier 7-10 have +3 to +4.
  const annualTierDrift =
    profile.effectiveAuthorityTier >= 8
      ? 4
      : profile.effectiveAuthorityTier >= 7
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

  // 3. Procedural World-State Dispatches in Divergent Timelines or at Tier 7+ Command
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
      planetControlOverrides: nextOverrides,
      factionPowerBalance: nextPower,
      proceduralLoreLog: nextLoreLog,
    },
    decreeStipendTotal,
    dispatchEntries,
  };
}
