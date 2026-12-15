import chronicleSystemsData from '../data/chronicle_systems.json';
import { AGE_GATES, checkFleetCommandAccess } from './ageAndRoleGates';
import type {
  CharacterScarRecord,
  CharacterState,
  ChronicleEntry,
  ChronicleSystemsState,
  EventData,
  GameCatalog,
} from './types';
import { makeMonotonicChronicleId } from './chronicleIds';
import { computeFleetAggregateModifiers } from './fleetExpansion';

export type BlueEventContext =
  | 'combat_blockade'
  | 'political_diplomacy'
  | 'tech_engineering'
  | 'underworld_commerce'
  | 'force_mystic'
  | 'personal_civic';

export interface BlueOptionMatch {
  id: string;
  badge: string;
  label: string;
  description: string;
  sourceName: string;
  creditsBonus: number;
  repBonus: number;
  moraleBonus: number;
  context?: BlueEventContext;
  contextLabel?: string;
  outcomeSummary?: string;
}

export interface HolocronConceptDef {
  id: string;
  title: string;
  badge: string;
  summary: string;
  details: string;
  relatedTerms: string[];
}

export interface FleetLogisticsReport {
  combatReadiness: number;
  mothballed: boolean;
  activeWarships: number;
  activeSquadrons: number;
  baseAnnualUpkeep: number;
  effectiveAnnualUpkeep: number;
  mobilizationCost: number;
  refitToFullCost: number;
  readinessLabel: 'Combat Ready' | 'Degraded' | 'Low Readiness' | 'Mothballed';
}

export interface StarNpcProfile {
  id: string;
  name: string;
  role: string;
  kind: 'ally' | 'nemesis';
  bondOrThreat: number;
  synergyLabel: string;
  tags: string[];
}

const DATA = chronicleSystemsData as {
  blueOptionTemplates: Array<{
    id: string;
    badge: string;
    requirementType:
      | 'droid_or_ship'
      | 'force_power'
      | 'beskar_armor'
      | 'starship_or_module'
      | 'living_companion'
      | 'underworld_rank';
    relevantContexts?: BlueEventContext[];
    label: string;
    description: string;
    creditsBonus: number;
    repBonus: number;
    variants?: Partial<
      Record<
        BlueEventContext,
        {
          badge?: string;
          label: string;
          description: string;
          outcomeSummary?: string;
          creditsMult?: number;
          repMult?: number;
          relevanceBoost?: number;
        }
      >
    >;
  }>;
  nemesisTags: Array<{ id: string; label: string; adaptation: string }>;
  transformationArcs: Array<{
    id: string;
    title: string;
    scarOrigin: string;
    bonusSummary: string;
  }>;
  concepts: Record<string, HolocronConceptDef>;
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function makeChronicleEntry(
  character: CharacterState,
  prefix: string,
  type: ChronicleEntry['type'],
  title: string,
  body: string
): ChronicleEntry {
  return {
    id: makeMonotonicChronicleId(
      prefix,
      character.currentYear,
      character.age,
      character.chronicle.length + 1
    ),
    year: character.currentYear,
    age: character.age,
    type,
    title,
    body,
  };
}

export function getHolocronConcept(termId: string): HolocronConceptDef | null {
  return DATA.concepts[termId] ?? null;
}

export function getAllHolocronConcepts(): HolocronConceptDef[] {
  return Object.values(DATA.concepts);
}

/**
 * Safely initializes or migrates ChronicleSystemsState on any new or legacy CharacterState.
 */
export function ensureChronicleSystems(
  character: CharacterState,
  _catalog?: GameCatalog,
  _rng?: () => number
): ChronicleSystemsState {
  const existing = character.chronicleSystems as Partial<ChronicleSystemsState> | undefined;
  if (existing) {
    return {
      nemesisLedger: Array.isArray(existing.nemesisLedger) ? existing.nemesisLedger : [],
      scarsAndTransformations: Array.isArray(existing.scarsAndTransformations)
        ? existing.scarsAndTransformations
        : [],
      fleetLogistics: existing.fleetLogistics ?? {
        combatReadiness: 100,
        mothballed: false,
        lastUpkeepPaid: 0,
        lastMobilizedYear: null,
      },
      blueOptionsUsedCount: existing.blueOptionsUsedCount ?? 0,
      failForwardCount: existing.failForwardCount ?? 0,
    };
  }

  return {
    nemesisLedger: [],
    scarsAndTransformations: [],
    fleetLogistics: {
      combatReadiness: 100,
      mothballed: false,
      lastUpkeepPaid: 0,
      lastMobilizedYear: null,
    },
    blueOptionsUsedCount: 0,
    failForwardCount: 0,
  };
}

const BLUE_CONTEXT_LABELS: Record<BlueEventContext, string> = {
  combat_blockade: 'Combat & Blockade Counter',
  political_diplomacy: 'Diplomatic Leverage',
  tech_engineering: 'Systems & Slicing Edge',
  underworld_commerce: 'Underworld & Trade Play',
  force_mystic: 'Force & Relic Mastery',
  personal_civic: 'Civic & Ally Resolution',
};

const UPPERCASE_CATALOG_TOKENS = new Set([
  'vcx',
  'yt',
  'tx',
  'btl',
  't65',
  'at',
  'ig',
  'r2',
  'r5',
  'bb',
  'c1',
  'kx',
  'isd',
  'tie',
  'arc',
  'eta',
  'laa',
  'aat',
]);

function humanizeCatalogId(rawId: string): string {
  return rawId
    .replace(/^(fp|ship|comp|asset|evt|proc)_/i, '')
    .split('_')
    .filter(Boolean)
    .map((part) => {
      const lower = part.toLowerCase();
      if (UPPERCASE_CATALOG_TOKENS.has(lower) || /^[a-z]\d+$/.test(lower)) {
        return lower.toUpperCase();
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

function hashSeedValue(seedStr: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function interpolateBlueTemplate(
  text: string,
  tokens: {
    source: string;
    eventTitle: string;
    planet: string;
    faction: string;
    allyRole: string;
  }
): string {
  return text
    .replace(/\{source\}/g, tokens.source)
    .replace(/\{eventTitle\}/g, tokens.eventTitle)
    .replace(/\{planet\}/g, tokens.planet)
    .replace(/\{faction\}/g, tokens.faction)
    .replace(/\{allyRole\}/g, tokens.allyRole);
}

export function classifyBlueEventContext(
  event: Pick<EventData, 'id' | 'title' | 'prompt' | 'category'>
): BlueEventContext {
  const text = `${event.title} ${event.prompt} ${event.id}`.toLowerCase();

  const scores: Record<BlueEventContext, number> = {
    combat_blockade: 0,
    political_diplomacy: 0,
    tech_engineering: 0,
    underworld_commerce: 0,
    force_mystic: 0,
    personal_civic: 0,
  };

  if (event.category === 'galactic') {
    scores.combat_blockade += 3;
    scores.political_diplomacy += 2;
  } else if (event.category === 'faction') {
    scores.political_diplomacy += 4;
  } else if (event.category === 'career') {
    scores.tech_engineering += 2;
    scores.political_diplomacy += 2;
  } else if (event.category === 'force') {
    scores.force_mystic += 6;
  } else if (event.category === 'underworld') {
    scores.underworld_commerce += 6;
  } else if (event.category === 'personal') {
    scores.personal_civic += 5;
  }

  const patterns: Array<[BlueEventContext, RegExp, number]> = [
    [
      'combat_blockade',
      /\b(blockade|ambush|checkpoint|frigate|tractor|pirate|raid|siege|assault|battle|duel|bounty|armada|dreadnought|interceptor|skirmish|patrol|fleet|turbolaser|trooper|offensive|warlord|purge)\b/g,
      4,
    ],
    [
      'political_diplomacy',
      /\b(senate|summit|conclave|treaty|vote|council|delegat|diplomac|charter|governor|coalition|edict|legislation|tribunal|chancellor|hearing|rostrum|embassy|propaganda|parley|boycott|protocol)\b/g,
      4,
    ],
    [
      'tech_engineering',
      /\b(slic|droid|terminal|hyperdrive|relay|telemetry|cipher|sabotage|reactor|shipyard|research|prototype|hypergate|anomaly|shield|navcomputer|sensor|decrypt|malware|circuit|comms|array|overclock)\b/g,
      4,
    ],
    [
      'underworld_commerce',
      /\b(smuggl|spice|coaxium|black market|tariff|convoy|casino|sabacc|bribe|vault|heist|syndicate|cartel|debt|cargo|contraband|bounty board|broker|fence|customs|auction|ledger|tax)\b/g,
      4,
    ],
    [
      'force_mystic',
      /\b(force|jedi|sith|kyber|holocron|temple|nexus|vision|dark side|light side|padawan|knight|inquisitor|ashla|bogan|meditat|trial|mystic|prophecy|relic|rakatan|gree)\b/g,
      4,
    ],
    [
      'personal_civic',
      /\b(family|neighbor|festival|wedding|marriage|clinic|academy|friend|spouse|child|sibling|parent|refuge|homeworld|civic|celebrat|feast|cantina|tutor|mentor|illness|grief|household)\b/g,
      4,
    ],
  ];

  for (const [ctx, regex, weight] of patterns) {
    const hits = text.match(regex);
    if (hits) {
      scores[ctx] += hits.length * weight;
    }
  }

  let bestContext: BlueEventContext = 'personal_civic';
  let bestScore = -1;
  (Object.keys(scores) as BlueEventContext[]).forEach((ctx) => {
    if (scores[ctx] > bestScore) {
      bestScore = scores[ctx];
      bestContext = ctx;
    }
  });
  return bestContext;
}

function resolveBlueCapabilitySource(
  requirementType:
    | 'droid_or_ship'
    | 'force_power'
    | 'beskar_armor'
    | 'starship_or_module'
    | 'living_companion'
    | 'underworld_rank',
  character: CharacterState,
  catalog: GameCatalog,
  context: BlueEventContext
): {
  sourceName: string;
  allyRole: string;
  buildPower: number;
  contextFitBonus: number;
} | null {
  if (requirementType === 'droid_or_ship') {
    const hasDroid =
      character.age >= AGE_GATES.CUSTOM_DROID_WORKSHOP &&
      ((character.customDroids?.length ?? 0) > 0 ||
        character.ownedAssetIds.some((id) =>
          /droid|astromech|gonk|protocol|r2|bb|ig/i.test(id)
        ));
    if (!hasDroid) return null;

    const customDroids = character.customDroids ?? [];
    let sourceName = '';
    if (customDroids.length > 0) {
      const preferred =
        customDroids.find((d) =>
          context === 'political_diplomacy'
            ? /protocol|diplom|intel/i.test(`${d.chassisClass} ${d.modelName}`)
            : context === 'combat_blockade'
              ? /tactical|combat|assassin|security/i.test(`${d.chassisClass} ${d.modelName}`)
              : /astro|slic|tech|recon/i.test(`${d.chassisClass} ${d.modelName}`)
        ) ?? customDroids[0];
      sourceName = preferred.designation;
    } else {
      const matchedId = character.ownedAssetIds.find((id) =>
        /droid|astromech|gonk|protocol|r2|bb|ig/i.test(id)
      )!;
      const asset = catalog.life?.assets?.find((a) => a.id === matchedId);
      sourceName = asset?.name ?? humanizeCatalogId(matchedId);
    }

    const buildPower =
      customDroids.length * 1.6 +
      (character.stats.intellect >= 70 ? 1.2 : 0.4) +
      (customDroids.some((d) => d.memoryYearsIntact > 0 || d.markLevel >= 2) ? 0.8 : 0);
    return {
      sourceName,
      allyRole: 'Linked Droid',
      buildPower,
      contextFitBonus:
        context === 'tech_engineering' ? 10 : context === 'underworld_commerce' ? 6 : 2,
    };
  }

  if (requirementType === 'force_power') {
    const hasForcePower =
      character.age >= AGE_GATES.JEDI_PADAWAN &&
      character.forceSensitive &&
      (character.learnedForcePowerIds?.length ?? 0) > 0;
    if (!hasForcePower) return null;

    const contextPatterns: Record<BlueEventContext, RegExp> = {
      combat_blockade: /push|lightning|choke|deflect|valor|tutaminis|kinetic|strike|barrier/i,
      political_diplomacy: /mind|trick|persuasion|sense|empathy|insight|telepath|calm/i,
      tech_engineering: /sense|mechu|sight|focus|precog/i,
      underworld_commerce: /mind|trick|conceal|cloak|illusion|sense/i,
      force_mystic: /holocron|nexus|meditat|vision|lightning|heal|spirit|drain|essence/i,
      personal_civic: /heal|calm|empathy|meditat|bond|sense/i,
    };

    const resolvedPowers = character.learnedForcePowerIds.map((pid) => {
      const found = catalog.forcePowers.find((p) => p.id === pid);
      const name = found?.name ?? humanizeCatalogId(pid);
      return { id: pid, name };
    });
    const bestPower =
      resolvedPowers.find((p) => contextPatterns[context].test(`${p.id} ${p.name}`)) ??
      resolvedPowers[0];

    const buildPower =
      Math.min(4, character.learnedForcePowerIds.length * 0.9) +
      (character.forceLevel >= 70 ? 1.8 : character.forceLevel >= 40 ? 0.9 : 0.2);

    return {
      sourceName: bestPower.name,
      allyRole: 'Force Discipline',
      buildPower,
      contextFitBonus:
        context === 'force_mystic' ? 14 : context === 'political_diplomacy' ? 7 : 3,
    };
  }

  if (requirementType === 'beskar_armor') {
    const hasBeskar =
      character.age >= AGE_GATES.GEAR_FORGE &&
      (Boolean(character.beskarArmorForge) ||
        character.ownedAssetIds.some((id) => /beskar|mandalorian|armor/i.test(id)));
    if (!hasBeskar) return null;

    const matchedArmorId = character.ownedAssetIds.find((id) =>
      /beskar|mandalorian|armor/i.test(id)
    );
    const armorAsset = matchedArmorId
      ? catalog.life?.assets?.find((a) => a.id === matchedArmorId)
      : undefined;

    const forgeBonus = character.beskarArmorForge
      ? Math.min(2.2, ((character.beskarArmorForge.combatBonus ?? 0) + (character.beskarArmorForge.defenseBonus ?? 0)) / 10)
      : 0;
    const sourceName =
      character.beskarArmorForge?.customName ||
      (character.beskarArmorForge?.alloyName
        ? `${character.beskarArmorForge.alloyName} Beskar Plate`
        : armorAsset?.name ??
          (matchedArmorId ? humanizeCatalogId(matchedArmorId) : 'Mandalorian Battleplate'));

    const buildPower =
      (character.beskarArmorForge ? 1.8 : 0.9) +
      forgeBonus +
      (character.stats.combat >= 70 ? 1.2 : 0.3);

    return {
      sourceName,
      allyRole: 'Mandalorian Armor',
      buildPower,
      contextFitBonus:
        context === 'combat_blockade' ? 12 : context === 'underworld_commerce' ? 7 : 2,
    };
  }

  if (requirementType === 'starship_or_module') {
    const hasStarship =
      character.age >= AGE_GATES.STARSHIP_COMMAND &&
      (character.ownedStarshipIds.length > 0 ||
        (character.starshipDeckModules?.length ?? 0) > 0 ||
        Boolean(character.fleetCommand?.hullId));
    if (!hasStarship) return null;

    const firstShipId = character.ownedStarshipIds[0];
    const catalogShip = firstShipId
      ? catalog.starships.find((s) => s.id === firstShipId)
      : undefined;
    const shipAsset = firstShipId
      ? catalog.life?.assets?.find((a) => a.id === firstShipId)
      : undefined;
    const sourceName =
      (context === 'combat_blockade' && character.fleetCommand?.hullName) ||
      catalogShip?.name ||
      shipAsset?.name ||
      (firstShipId ? humanizeCatalogId(firstShipId) : character.fleetCommand?.hullName) ||
      'Custom Refit Starship';

    const modulesCount = character.starshipDeckModules?.length ?? 0;
    const shipUpgradesCount = firstShipId
      ? character.shipUpgradesByShipId?.[firstShipId]?.length ?? 0
      : 0;
    const buildPower =
      Math.min(3, character.ownedStarshipIds.length * 0.8) +
      modulesCount * 0.6 +
      shipUpgradesCount * 0.5 +
      (character.fleetCommand ? 1.2 : 0);

    return {
      sourceName,
      allyRole: 'Custom Vessel',
      buildPower,
      contextFitBonus:
        context === 'combat_blockade'
          ? 12
          : context === 'underworld_commerce'
            ? 9
            : context === 'tech_engineering'
              ? 6
              : 2,
    };
  }

  if (requirementType === 'living_companion') {
    const roster = character.livingCompanions?.roster ?? [];
    const livingRels = character.relationships.filter((r) => r.alive !== false && r.affinity >= 60);
    if (character.age < 14 || (roster.length === 0 && livingRels.length === 0)) {
      return null;
    }

    const isCrewOrCombatRole = (role: string) =>
      /spouse|partner|friend|companion|crew|padawan|apprentice|mentor|master|sibling/i.test(role);

    let chosenName = 'Trusted Star Ally';
    let chosenRole = 'Star Ally';
    let bondStrength = 65;
    let onlyParentFallback = false;

    if (
      roster.length > 0 &&
      (context === 'combat_blockade' ||
        context === 'underworld_commerce' ||
        context === 'tech_engineering' ||
        livingRels.length === 0)
    ) {
      const bestComp = [...roster].sort((a, b) => b.loyalty - a.loyalty)[0];
      chosenName = humanizeCatalogId(bestComp.companionId);
      chosenRole = bestComp.bloodOathActive ? 'Blood-Oath Ally' : 'Crew Companion';
      bondStrength = bestComp.loyalty;
    } else if (livingRels.length > 0) {
      const prioritized = [...livingRels].sort((a, b) => {
        const aPreferred =
          context === 'personal_civic' || context === 'political_diplomacy'
            ? 1
            : isCrewOrCombatRole(a.role)
              ? 2
              : 0;
        const bPreferred =
          context === 'personal_civic' || context === 'political_diplomacy'
            ? 1
            : isCrewOrCombatRole(b.role)
              ? 2
              : 0;
        if (bPreferred !== aPreferred) return bPreferred - aPreferred;
        return b.affinity - a.affinity;
      });
      const ally = prioritized[0];
      chosenName = ally.name;
      chosenRole = ally.relationTitle ?? ally.role;
      bondStrength = ally.affinity;
      onlyParentFallback = /parent|mother|father|guardian/i.test(ally.role) && roster.length === 0;
    }

    const buildPower =
      (bondStrength >= 85 ? 1.8 : bondStrength >= 70 ? 1.0 : 0.4) +
      (roster.some((r) => r.bloodOathActive) ? 1.2 : 0);

    const contextFitBonus =
      context === 'personal_civic'
        ? 14
        : context === 'political_diplomacy'
          ? 8
          : onlyParentFallback
            ? -8
            : 2;

    return {
      sourceName: chosenName,
      allyRole: chosenRole,
      buildPower,
      contextFitBonus,
    };
  }

  if (requirementType === 'underworld_rank') {
    const isSyndicateFaction = [
      'hutt_cartel',
      'black_sun',
      'pyke_syndicate',
      'crimson_dawn',
      'bounty_hunters_guild',
    ].includes(character.factionId);
    const routesControlled = character.underworldNetwork?.routesControlledCount ?? 0;
    const hasSyndicateRank =
      character.age >= AGE_GATES.ADULT_ROUTINES && (isSyndicateFaction || routesControlled > 0);
    if (!hasSyndicateRank) return null;

    const fac = catalog.factions.find((f) => f.id === character.factionId);
    const sourceName = isSyndicateFaction
      ? `${fac?.shortName ?? fac?.name ?? humanizeCatalogId(character.factionId)} Cipher`
      : `Shadow Route Syndicate (${routesControlled} Routes)`;

    const buildPower =
      (isSyndicateFaction ? 1.3 : 0.7) +
      Math.min(3, routesControlled * 0.7) +
      ((character.crimeNotoriety ?? 0) >= 40 ? 0.8 : 0);

    return {
      sourceName,
      allyRole: 'Syndicate Contact',
      buildPower,
      contextFitBonus:
        context === 'underworld_commerce' ? 14 : context === 'political_diplomacy' ? 5 : 2,
    };
  }

  return null;
}

/**
 * FTL-style Build-Reactive Blue Options: dynamically inspects both the event's
 * situational context (category + title + prompt) AND the character's specific
 * ships, droids, Force powers, Beskar armor, allies, rank, and syndicate ties.
 */
export function getBlueOptionsForEvent(
  character: CharacterState,
  event: Pick<EventData, 'id' | 'title' | 'prompt' | 'category'>,
  catalog: GameCatalog
): BlueOptionMatch[] {
  const context = classifyBlueEventContext(event);
  const planetName =
    catalog.planets?.find((p) => p.id === character.currentPlanetId)?.name ??
    humanizeCatalogId(character.currentPlanetId || character.homeworld || 'the sector');
  const fac = catalog.factions.find((f) => f.id === character.factionId);
  const factionName = fac?.shortName ?? fac?.name ?? humanizeCatalogId(character.factionId);

  const rankTier = Math.max(1, Math.min(20, character.highestRankTier ?? 1));
  const categoryStakesMult =
    event.category === 'galactic'
      ? 1.24
      : event.category === 'underworld'
        ? 1.2
        : event.category === 'career' || event.category === 'faction'
          ? 1.08
          : event.category === 'force'
            ? 0.96
            : 0.84;

  const relevantStatByContext: Record<BlueEventContext, number> = {
    combat_blockade: character.stats.combat ?? 50,
    political_diplomacy: character.stats.charisma ?? 50,
    tech_engineering: character.stats.intellect ?? 50,
    underworld_commerce: Math.round(((character.stats.charisma ?? 50) + (character.stats.intellect ?? 50)) / 2),
    force_mystic: Math.max(character.forceLevel ?? 0, character.stats.intellect ?? 50),
    personal_civic: Math.round(((character.stats.morale ?? 50) + (character.stats.charisma ?? 50)) / 2),
  };
  const contextStatBonus = Math.max(0, relevantStatByContext[context] - 40) / 160;
  const rankBonusMult = Math.min(0.45, (rankTier - 1) * 0.035);

  const scoredMatches: Array<{ match: BlueOptionMatch; score: number }> = [];

  for (const tpl of DATA.blueOptionTemplates) {
    const resolved = resolveBlueCapabilitySource(tpl.requirementType, character, catalog, context);
    if (!resolved) continue;

    const variant = tpl.variants?.[context];
    const seed = hashSeedValue(`${event.id}|${event.title}|${tpl.id}|${context}`);
    const eventCreditsVariance = 0.9 + ((seed % 21) / 100);
    const eventRepVariance = seed % 3 === 0 ? 1 : 0;

    const buildScaleMult = 1 + contextStatBonus + rankBonusMult + Math.min(0.45, resolved.buildPower * 0.08);
    const rawCredits =
      tpl.creditsBonus *
      (variant?.creditsMult ?? 1.0) *
      categoryStakesMult *
      buildScaleMult *
      eventCreditsVariance;
    const creditsBonus = Math.max(250, Math.round(rawCredits / 25) * 25);

    const repScale = 1 + Math.min(0.45, resolved.buildPower * 0.08 + rankBonusMult * 0.6);
    const repBonus = Math.max(
      2,
      Math.round(tpl.repBonus * (variant?.repMult ?? 1.0) * repScale) + eventRepVariance
    );
    const moraleBonus = clamp(Math.round(4 + resolved.buildPower * 0.6), 3, 8);

    const tokens = {
      source: resolved.sourceName,
      eventTitle: event.title,
      planet: planetName,
      faction: factionName,
      allyRole: resolved.allyRole,
    };

    const badge = variant?.badge ?? tpl.badge;
    const label = interpolateBlueTemplate(variant?.label ?? tpl.label, tokens);
    const description = interpolateBlueTemplate(variant?.description ?? tpl.description, tokens);
    const outcomeSummary = variant?.outcomeSummary
      ? interpolateBlueTemplate(variant.outcomeSummary, tokens)
      : description;

    const relevanceScore =
      (variant?.relevanceBoost ?? 15) +
      resolved.contextFitBonus +
      resolved.buildPower * 2.5 +
      ((seed % 7) * 0.15);

    scoredMatches.push({
      score: relevanceScore,
      match: {
        id: `${tpl.id}_${context}`,
        badge,
        label,
        description,
        sourceName: resolved.sourceName,
        creditsBonus,
        repBonus,
        moraleBonus,
        context,
        contextLabel: BLUE_CONTEXT_LABELS[context],
        outcomeSummary,
      },
    });
  }

  scoredMatches.sort((a, b) => b.score - a.score);
  return scoredMatches.slice(0, 2).map((entry) => entry.match);
}

export function resolveBlueOption(
  character: CharacterState,
  event: EventData,
  blueOption: BlueOptionMatch
): { state: CharacterState; outcomeMessage: string } {
  const sys = ensureChronicleSystems(character);
  const nextCredits = character.credits + blueOption.creditsBonus;
  const moraleGain = blueOption.moraleBonus ?? 4;
  let nextState: CharacterState = {
    ...character,
    credits: nextCredits,
    peakCredits: Math.max(character.peakCredits, nextCredits),
    stats: {
      ...character.stats,
      morale: clamp(character.stats.morale + moraleGain, 0, 100),
    },
    factionRep: {
      ...character.factionRep,
      [character.factionId]: clamp(
        (character.factionRep[character.factionId] ?? 0) + blueOption.repBonus,
        -100,
        100
      ),
    },
    pendingEventId: null,
    pendingProceduralEvent: null,
    chronicleSystems: {
      ...sys,
      blueOptionsUsedCount: sys.blueOptionsUsedCount + 1,
    },
  };

  const narrative = blueOption.outcomeSummary ?? blueOption.description;
  const outcomeMessage = `[${blueOption.badge} · ${blueOption.sourceName}] ${narrative} (+${blueOption.creditsBonus.toLocaleString()} cr, +${blueOption.repBonus} Rep, +${moraleGain} Morale).`;
  nextState = {
    ...nextState,
    chronicle: [
      makeChronicleEntry(
        nextState,
        'blue',
        'event',
        `${event.title} (${blueOption.badge})`,
        outcomeMessage
      ),
      ...nextState.chronicle,
    ].slice(0, 220),
  };

  return { state: nextState, outcomeMessage };
}

/**
 * Fail-Forward complication handler:
 * When a standard event stat check fails, convert a flat dead-end into a meaningful
 * Star Wars complication (+1 Intellect tactical insight, +4 Sector Heat) without destroying core gear.
 */
export function applyFailForwardComplication(
  character: CharacterState,
  eventTitle: string,
  failedStat: string
): { state: CharacterState; note: string } {
  const sys = ensureChronicleSystems(character);
  const nextHeat = clamp((character.galactic_heat ?? 0) + 4, 0, 100);
  const nextState: CharacterState = {
    ...character,
    galactic_heat: nextHeat,
    stats: {
      ...character.stats,
      intellect: clamp(character.stats.intellect + 1, 0, 100),
    },
    chronicleSystems: {
      ...sys,
      failForwardCount: sys.failForwardCount + 1,
    },
  };

  const note = `Fail-Forward Complication (${failedStat} on "${eventTitle}"): You salvage crucial intel (+1 Intellect), though Galactic Heat rises +4.`;
  return { state: nextState, note };
}

/**
 * Starsector-inspired Operational Logistics, Combat Readiness, and Peacetime Mothballing.
 */
export function getFleetLogisticsReport(character: CharacterState): FleetLogisticsReport {
  const sys = ensureChronicleSystems(character);
  const fleet = character.fleetCommand;
  const activeWarships =
    (fleet?.hullId ? 1 : 0) + (fleet?.escortShips?.length ?? 0);
  const activeSquadrons = fleet?.wingmenCount ?? 0;

  const inFamilyTrust = character.age < AGE_GATES.FLEET_COMMAND;
  const fleetAgg = fleet ? computeFleetAggregateModifiers(character) : null;
  const baseAnnualUpkeep = inFamilyTrust
    ? 0
    : fleetAgg
      ? fleetAgg.netAnnualFleetUpkeep
      : activeWarships * 2800 + activeSquadrons * 650;

  const mothballed = sys.fleetLogistics.mothballed && activeWarships + activeSquadrons > 0;
  const effectiveAnnualUpkeep = inFamilyTrust
    ? 0
    : mothballed
      ? Math.round(baseAnnualUpkeep * 0.15)
      : baseAnnualUpkeep;

  const combatReadiness = clamp(
    fleet ? Math.min(sys.fleetLogistics.combatReadiness, fleet.readiness ?? 100) : sys.fleetLogistics.combatReadiness,
    0,
    100
  );
  const mobilizationCost = Math.max(1200, Math.round(baseAnnualUpkeep * 0.45));
  const missingCr = Math.max(0, 100 - combatReadiness);
  const refitToFullCost = Math.round(missingCr * (45 + activeWarships * 30));

  const readinessLabel: FleetLogisticsReport['readinessLabel'] = mothballed
    ? 'Mothballed'
    : combatReadiness >= 75
      ? 'Combat Ready'
      : combatReadiness >= 40
        ? 'Degraded'
        : 'Low Readiness';

  return {
    combatReadiness,
    mothballed,
    activeWarships,
    activeSquadrons,
    baseAnnualUpkeep,
    effectiveAnnualUpkeep,
    mobilizationCost,
    refitToFullCost,
    readinessLabel,
  };
}

export function toggleFleetMothball(character: CharacterState): {
  state: CharacterState;
  success: boolean;
  message: string;
} {
  const fleetGate = checkFleetCommandAccess(character.age);
  if (!fleetGate.allowed) {
    return {
      state: character,
      success: false,
      message: fleetGate.reason ?? `Requires Age ${AGE_GATES.FLEET_COMMAND}+ to manage fleet drydock.`,
    };
  }
  const sys = ensureChronicleSystems(character);
  const report = getFleetLogisticsReport(character);
  if (report.activeWarships + report.activeSquadrons === 0) {
    return {
      state: character,
      success: false,
      message: 'Commission a flagship or squadron first before using Orbital Drydock.',
    };
  }

  if (!report.mothballed) {
    const saved = report.baseAnnualUpkeep - Math.round(report.baseAnnualUpkeep * 0.15);
    return {
      state: {
        ...character,
        chronicleSystems: {
          ...sys,
          fleetLogistics: {
            ...sys.fleetLogistics,
            mothballed: true,
          },
        },
        chronicle: [
          makeChronicleEntry(
            character,
            'mothball',
            'career',
            'Fleet Mothballed in Orbital Drydock',
            `Slashed fleet upkeep by 85% (saving ${saved.toLocaleString()} cr/yr) while flying your nimble personal vessel.`
          ),
          ...character.chronicle,
        ].slice(0, 220),
      },
      success: true,
      message: `Capital fleet mothballed in orbital drydock (-85% annual upkeep, saving ${saved.toLocaleString()} cr/yr).`,
    };
  }

  if (character.credits < report.mobilizationCost) {
    return {
      state: character,
      success: false,
      message: `Mobilization requires ${report.mobilizationCost.toLocaleString()} cr to re-crew and fuel capital hulls.`,
    };
  }

  return {
    state: {
      ...character,
      credits: character.credits - report.mobilizationCost,
      fleetCommand: character.fleetCommand
        ? { ...character.fleetCommand, readiness: 100 }
        : character.fleetCommand,
      chronicleSystems: {
        ...sys,
        fleetLogistics: {
          ...sys.fleetLogistics,
          mothballed: false,
          combatReadiness: 100,
          lastMobilizedYear: character.currentYear,
        },
      },
      chronicle: [
        makeChronicleEntry(
          character,
          'mobilize',
          'career',
          'Fleet Mobilized From Drydock',
          `Paid ${report.mobilizationCost.toLocaleString()} cr mobilization refit — Combat Readiness restored to 100%.`
        ),
        ...character.chronicle,
      ].slice(0, 220),
    },
    success: true,
    message: `Fleet mobilized for ${report.mobilizationCost.toLocaleString()} cr. Combat Readiness restored to 100%.`,
  };
}

export function restoreFleetCombatReadiness(character: CharacterState): {
  state: CharacterState;
  success: boolean;
  message: string;
} {
  const fleetGate = checkFleetCommandAccess(character.age);
  if (!fleetGate.allowed) {
    return {
      state: character,
      success: false,
      message: fleetGate.reason ?? `Requires Age ${AGE_GATES.FLEET_COMMAND}+ for fleet drydock refits.`,
    };
  }
  const sys = ensureChronicleSystems(character);
  const report = getFleetLogisticsReport(character);
  if (report.combatReadiness >= 100) {
    return { state: character, success: false, message: 'Fleet Combat Readiness is already at 100%.' };
  }
  if (character.credits < report.refitToFullCost) {
    return {
      state: character,
      success: false,
      message: `Full refit requires ${report.refitToFullCost.toLocaleString()} cr.`,
    };
  }

  return {
    state: {
      ...character,
      credits: character.credits - report.refitToFullCost,
      fleetCommand: character.fleetCommand
        ? { ...character.fleetCommand, readiness: 100 }
        : character.fleetCommand,
      chronicleSystems: {
        ...sys,
        fleetLogistics: {
          ...sys.fleetLogistics,
          combatReadiness: 100,
        },
      },
    },
    success: true,
    message: `Fleet refitted for ${report.refitToFullCost.toLocaleString()} cr. Combat Readiness is 100%.`,
  };
}

/**
 * Nemesis & Companion Memory Ledger (up to 6 prominent Star NPCs).
 */
export function recordNemesisEncounter(
  character: CharacterState,
  rivalName: string,
  factionId: string,
  tagId: string
): CharacterState {
  const sys = ensureChronicleSystems(character);
  const tagDef = DATA.nemesisTags.find((t) => t.id === tagId) ?? DATA.nemesisTags[0];
  const existingIdx = sys.nemesisLedger.findIndex(
    (n) => n.name.toLowerCase() === rivalName.toLowerCase()
  );

  const ledger = [...sys.nemesisLedger];
  if (existingIdx !== -1) {
    const prev = ledger[existingIdx];
    const tags = prev.tags.includes(tagDef.label) ? prev.tags : [...prev.tags, tagDef.label];
    ledger[existingIdx] = {
      ...prev,
      tags: tags.slice(-4),
      encounters: prev.encounters + 1,
      lastSeenYear: character.currentYear,
      adaptationNote: tagDef.adaptation,
    };
  } else {
    ledger.unshift({
      id: `nem_${rivalName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      name: rivalName,
      factionId,
      tags: [tagDef.label],
      encounters: 1,
      lastSeenYear: character.currentYear,
      adaptationNote: tagDef.adaptation,
    });
  }

  return {
    ...character,
    chronicleSystems: {
      ...sys,
      nemesisLedger: ledger.slice(0, 6),
    },
  };
}

export function adoptTransformationArc(
  character: CharacterState,
  arcId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!character.alive) {
    return { state: character, success: false, message: 'Character is deceased.' };
  }
  if (character.age < AGE_GATES.ADULT_ROUTINES) {
    return {
      state: character,
      success: false,
      message: `Transformation Arcs unlock at Age ${AGE_GATES.ADULT_ROUTINES}+ (currently Age ${character.age}).`,
    };
  }
  const sys = ensureChronicleSystems(character);
  const arc = DATA.transformationArcs.find((a) => a.id === arcId);
  if (!arc) {
    return { state: character, success: false, message: 'Unknown transformation arc.' };
  }
  if (arc.id === 'force_echo_mark' && !character.forceSensitive) {
    return {
      state: character,
      success: false,
      message: `${arc.title} requires Force sensitivity.`,
    };
  }
  if (sys.scarsAndTransformations.some((s) => s.arcId === arcId)) {
    return { state: character, success: false, message: `${arc.title} is already etched into your legend.` };
  }

  const nextStats = { ...character.stats };
  if (arc.id === 'cybernetic_optic') {
    nextStats.intellect = clamp(nextStats.intellect + 5, 0, 100);
    nextStats.combat = clamp(nextStats.combat + 4, 0, 100);
  } else if (arc.id === 'beskar_graft') {
    nextStats.combat = clamp(nextStats.combat + 6, 0, 100);
  } else if (arc.id === 'command_scar') {
    nextStats.charisma = clamp(nextStats.charisma + 5, 0, 100);
  }

  const record: CharacterScarRecord = {
    id: `scar_${arc.id}_${character.currentYear}`,
    arcId: arc.id,
    title: arc.title,
    acquiredYear: character.currentYear,
    origin: arc.scarOrigin,
    bonusSummary: arc.bonusSummary,
  };

  return {
    state: {
      ...character,
      stats: nextStats,
      forceLevel:
        arc.id === 'force_echo_mark' && character.forceSensitive
          ? clamp(character.forceLevel + 6, 0, 100)
          : character.forceLevel,
      chronicleSystems: {
        ...sys,
        scarsAndTransformations: [record, ...sys.scarsAndTransformations].slice(0, 6),
      },
      chronicle: [
        makeChronicleEntry(
          character,
          'scar',
          'milestone',
          `Transformation Arc — ${arc.title}`,
          arc.bonusSummary
        ),
        ...character.chronicle,
      ].slice(0, 220),
    },
    success: true,
    message: `Claimed ${arc.title}: ${arc.bonusSummary}.`,
  };
}

export function getTransformationArcTemplates() {
  return DATA.transformationArcs;
}

export function getStarNpcsSummary(character: CharacterState): StarNpcProfile[] {
  const sys = ensureChronicleSystems(character);
  const stars: StarNpcProfile[] = [];

  const living = character.livingCompanions?.roster ?? [];
  for (const c of living.slice(0, 3)) {
    const label = c.companionId
      .replace(/^comp_/, '')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
    stars.push({
      id: c.companionId,
      name: label,
      role: c.bloodOathActive ? 'Blood-Oath Companion' : 'Crew Companion',
      kind: 'ally',
      bondOrThreat: clamp(c.loyalty, 0, 100),
      synergyLabel: 'Unlocks Star Ally Blue Options & Flanking',
      tags: [c.bloodOathActive ? 'Blood Oath' : 'Trusted Crew', `Loyalty ${c.loyalty}%`],
    });
  }

  if (stars.length < 3) {
    const closeRels = [...character.relationships]
      .filter((r) => r.alive !== false)
      .sort((a, b) => b.affinity - a.affinity)
      .slice(0, 3 - stars.length);
    for (const r of closeRels) {
      stars.push({
        id: r.id,
        name: r.name,
        role: r.role,
        kind: 'ally',
        bondOrThreat: r.affinity,
        synergyLabel: r.affinity >= 60 ? 'Unlocks Star Ally Blue Options' : 'Growing Bond',
        tags: [r.role, `Affinity ${r.affinity}%`],
      });
    }
  }

  for (const nem of sys.nemesisLedger.slice(0, 3)) {
    stars.push({
      id: nem.id,
      name: nem.name,
      role: 'Recurring Nemesis',
      kind: 'nemesis',
      bondOrThreat: clamp(45 + nem.encounters * 15, 45, 100),
      synergyLabel: nem.adaptationNote,
      tags: nem.tags,
    });
  }

  if (stars.filter((s) => s.kind === 'nemesis').length === 0) {
    const rivals = character.shadowRivals?.rivals ?? [];
    for (const rv of rivals.slice(0, 2)) {
      stars.push({
        id: rv.id,
        name: rv.name,
        role: rv.title ?? 'Galactic Rival',
        kind: 'nemesis',
        bondOrThreat: 65,
        synergyLabel: 'Tracks your sector influence & bids against your faction',
        tags: [rv.factionId.replace(/_/g, ' '), `Tier ${rv.rankTier ?? 5}`],
      });
    }
  }

  return stars.slice(0, 6);
}

/**
 * Annual turn hook executed inside ageUpYear:
 * Processes Fleet Logistics upkeep & Combat Readiness drift.
 */
export function tickChronicleSystemsOnAgeUp(
  character: CharacterState,
  catalog: GameCatalog,
  rng: () => number = Math.random
): CharacterState {
  const sys = ensureChronicleSystems(character, catalog, rng);
  const fleetReport = getFleetLogisticsReport(character);

  const inFamilyTrust = character.age < AGE_GATES.FLEET_COMMAND;
  const upkeepPaid = inFamilyTrust ? 0 : fleetReport.effectiveAnnualUpkeep;
  const extraUpkeepToDeduct =
    inFamilyTrust || character.fleetCommand ? 0 : Math.min(character.credits, upkeepPaid);
  const nextCredits = Math.max(0, character.credits - extraUpkeepToDeduct);
  const crDelta =
    inFamilyTrust || fleetReport.mothballed
      ? 0
      : fleetReport.activeWarships > 0
        ? -3
        : 0;
  const nextCr = clamp(sys.fleetLogistics.combatReadiness + crDelta, 20, 100);

  return {
    ...character,
    credits: nextCredits,
    chronicleSystems: {
      ...sys,
      fleetLogistics: {
        ...sys.fleetLogistics,
        combatReadiness: nextCr,
        lastUpkeepPaid: upkeepPaid,
      },
    },
  };
}

/**
 * Dynasty Succession helper called by continueAsChild:
 * Gives the heir a fresh personal chronicle systems state (no inherited scars/nemeses,
 * and fresh un-mothballed fleet drydock readiness).
 */
export function buildInheritedChronicleSystemsForChild(
  parentState: CharacterState,
  childDraft: Pick<
    CharacterState,
    'eraId' | 'factionId' | 'currentYear' | 'age' | 'stats' | 'forceSensitive' | 'forceAlignment'
  >,
  catalog?: GameCatalog,
  rng: () => number = Math.random
): ChronicleSystemsState {
  const fresh = ensureChronicleSystems(
    {
      ...parentState,
      ...childDraft,
      chronicleSystems: undefined,
    },
    catalog,
    rng
  );
  return {
    ...fresh,
    scarsAndTransformations: [],
    nemesisLedger: [],
    blueOptionsUsedCount: 0,
    failForwardCount: 0,
    fleetLogistics: {
      combatReadiness: 100,
      mothballed: false,
      lastUpkeepPaid: 0,
      lastMobilizedYear: null,
    },
  };
}
