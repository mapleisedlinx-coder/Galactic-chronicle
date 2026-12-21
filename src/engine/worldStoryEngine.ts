import { arrivalContacts } from './commandAndKin';
import type {
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  HomeworldRootTraitDef,
  PendingWorldArrival,
  PendingWorldArrivalChoice,
  PlanetData,
  PlanetWorldRecord,
  WorldNarrativeProfileDef,
  WorldRegimeAssessment,
  WorldStandingTierDef,
  WorldStoryChapterDef,
  WorldStoryChoiceDef,
  WorldStoryState,
} from './types';

import archetypesJson from '../data/world_stories_archetypes.json';
import iconicCoreJson from '../data/world_stories_iconic_core.json';
import iconicRimJson from '../data/world_stories_iconic_rim.json';

interface ArchetypeCatalogFile {
  standingTiers: WorldStandingTierDef[];
  biomeArchetypes: Record<string, WorldNarrativeProfileDef>;
}

interface IconicWorldsFile {
  worlds: Record<string, WorldNarrativeProfileDef>;
}

const ARCHETYPE_CATALOG = archetypesJson as unknown as ArchetypeCatalogFile;
const ICONIC_WORLDS: Record<string, WorldNarrativeProfileDef> = {
  ...((iconicCoreJson as unknown as IconicWorldsFile).worlds ?? {}),
  ...((iconicRimJson as unknown as IconicWorldsFile).worlds ?? {}),
};

export const WORLD_STANDING_TIERS: WorldStandingTierDef[] = ARCHETYPE_CATALOG.standingTiers;

const FALLBACK_ARCHETYPE_ID = 'outer_rim_outpost';

const HOSTILE_FACTION_PAIRS: Array<[string, string]> = [
  ['galactic_republic', 'cis'],
  ['jedi_order', 'sith_empire'],
  ['jedi_order', 'sith_order'],
  ['galactic_empire', 'rebel_alliance'],
  ['imperial_remnant', 'new_republic'],
  ['first_order', 'resistance'],
  ['old_republic', 'sith_empire'],
  ['old_republic', 'mandalorians'],
  ['republic', 'sith_empire'],
];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function makeChronicleId(prefix: string, state: CharacterState): string {
  return `${prefix}_${state.currentYear}_${state.age}_${state.chronicle.length + 1}`;
}

function appendChronicle(
  chronicle: ChronicleEntry[],
  entry: Omit<ChronicleEntry, 'id'>,
  id: string
): ChronicleEntry[] {
  return [{ id, ...entry }, ...chronicle];
}

function interpolateTemplate(
  text: string,
  planetName: string,
  controllerName: string,
  landmark: string
): string {
  return text
    .replace(/\{planet\}/g, planetName)
    .replace(/\{controller\}/g, controllerName)
    .replace(/\{landmark\}/g, landmark);
}

export function getStandingTierForScore(score: number): WorldStandingTierDef {
  const clamped = clamp(Math.round(score), -100, 100);
  for (const tier of WORLD_STANDING_TIERS) {
    if (clamped >= tier.minScore && clamped <= tier.maxScore) {
      return tier;
    }
  }
  return WORLD_STANDING_TIERS[2] ?? WORLD_STANDING_TIERS[0];
}

export function getNextStandingTier(tier: WorldStandingTierDef): WorldStandingTierDef | null {
  const idx = WORLD_STANDING_TIERS.findIndex((t) => t.id === tier.id);
  if (idx < 0 || idx >= WORLD_STANDING_TIERS.length - 1) return null;
  return WORLD_STANDING_TIERS[idx + 1];
}

export function pickBiomeArchetypeId(planet: PlanetData): string {
  const desc = `${planet.description ?? ''} ${planet.name ?? ''}`.toLowerCase();
  const region = (planet.region ?? '').toLowerCase();

  if (
    planet.force_nexus &&
    /(temple|ancient|tomb|force|sacred|monolith|shrine|dark side|mystic|nexus|ruin)/.test(desc)
  ) {
    return 'ancient_nexus';
  }
  if (/(volcan|lava|magma|ash|obsidian|smelt|foundry|forge|furnace|molten)/.test(desc)) {
    return 'volcanic_foundry';
  }
  if (/(ice|glacier|frozen|snow|tundra|frigid|sub-zero|frost|arctic|polar)/.test(desc)) {
    return 'ice_tundra';
  }
  if (/(ocean|water|aquatic|sea|coral|island|archipelago|storm|rain|underwater|wave)/.test(desc)) {
    return 'ocean_archipelago';
  }
  if (/(desert|dune|sand|arid|dust|barren|mesa|canyon|dry|wasteland|alkali)/.test(desc)) {
    return 'desert_frontier';
  }
  if (/(forest|jungle|swamp|marsh|wood|tree|canopy|meadow|plain|grass|bog|lush|garden)/.test(desc)) {
    return 'forest_wilds';
  }
  if (
    (planet.crime_rate ?? 0) >= 65 ||
    /(smuggl|crime|underworld|casino|neon|syndicate|hutt|shadowport|pirate|gambl)/.test(desc)
  ) {
    return 'urban_underworld';
  }
  if (
    /(ecumenopolis|city-planet|megacity|spire|industrial|shipyard|urban|metropolis)/.test(desc) ||
    region.includes('core')
  ) {
    return 'core_ecumenopolis';
  }
  if (region.includes('mid rim') || region.includes('inner rim') || region.includes('colonies')) {
    return 'mid_rim_haven';
  }
  return FALLBACK_ARCHETYPE_ID;
}

export function resolvePlanetFromCatalog(
  planetIdOrName: string | undefined,
  catalog?: GameCatalog
): PlanetData | undefined {
  if (!planetIdOrName || !catalog?.planets?.length) return undefined;
  const direct = catalog.planets.find((p) => p.id === planetIdOrName);
  if (direct) return direct;
  const normalized = planetIdOrName.trim().toLowerCase();
  return catalog.planets.find((p) => p.name.trim().toLowerCase() === normalized);
}

export function resolvePlanetControllerId(
  state: CharacterState,
  planetId: string,
  catalog?: GameCatalog
): string {
  const override = state.galacticState?.planetControlOverrides?.[planetId];
  if (override) return override;
  const planet = resolvePlanetFromCatalog(planetId, catalog);
  if (planet?.controlling_faction_by_era?.[state.eraId]) {
    return planet.controlling_faction_by_era[state.eraId];
  }
  if (state.galacticState?.activeAlternateEra?.rulingFactionId) {
    return state.galacticState.activeAlternateEra.rulingFactionId;
  }
  return 'independent';
}

export function resolveFactionDisplayName(factionId: string, catalog?: GameCatalog): string {
  if (!factionId || factionId === 'independent' || factionId === 'unaligned' || factionId === 'neutral') {
    return 'Independent Local Council';
  }
  const found = catalog?.factions?.find((f) => f.id === factionId);
  if (found) return found.name;
  return factionId
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function resolveWorldProfile(
  planet: PlanetData | undefined,
  controllerName = 'Local Authority'
): WorldNarrativeProfileDef {
  const planetId = planet?.id ?? 'coruscant';
  const planetName = planet?.name ?? 'Unknown World';

  const iconic = ICONIC_WORLDS[planetId];
  if (iconic) {
    return iconic;
  }

  const archetypeId = planet ? pickBiomeArchetypeId(planet) : FALLBACK_ARCHETYPE_ID;
  const template =
    ARCHETYPE_CATALOG.biomeArchetypes[archetypeId] ??
    ARCHETYPE_CATALOG.biomeArchetypes[FALLBACK_ARCHETYPE_ID];

  const primaryLandmark = interpolateTemplate(
    template.landmarks[0] ?? `${planetName} Spaceport`,
    planetName,
    controllerName,
    `${planetName} Spaceport`
  );
  const resolvedLandmarks = template.landmarks.map((l) =>
    interpolateTemplate(l, planetName, controllerName, primaryLandmark)
  );

  const chapters: WorldStoryChapterDef[] = template.chapters.map((ch) => {
    const chLandmark = interpolateTemplate(ch.landmark, planetName, controllerName, primaryLandmark);
    return {
      ...ch,
      title: interpolateTemplate(ch.title, planetName, controllerName, chLandmark),
      landmark: chLandmark,
      memoryTag: interpolateTemplate(ch.memoryTag, planetName, controllerName, chLandmark),
      prompt: interpolateTemplate(ch.prompt, planetName, controllerName, chLandmark),
      choices: ch.choices.map((c) => ({
        ...c,
        id: `${planetId}_ch${ch.chapter}_${c.id}`,
        label: interpolateTemplate(c.label, planetName, controllerName, chLandmark),
        outcomeSuccess: interpolateTemplate(c.outcomeSuccess, planetName, controllerName, chLandmark),
        outcomeFail: interpolateTemplate(c.outcomeFail, planetName, controllerName, chLandmark),
      })),
    };
  });

  return {
    id: planetId,
    landmarks: resolvedLandmarks,
    sensoryFlavor: interpolateTemplate(template.sensoryFlavor, planetName, controllerName, primaryLandmark),
    homeworldTrait: {
      ...template.homeworldTrait,
      id: `${template.homeworldTrait.id}_${planetId}`,
      tagline: interpolateTemplate(template.homeworldTrait.tagline, planetName, controllerName, primaryLandmark),
    },
    arrivalIntro: interpolateTemplate(template.arrivalIntro, planetName, controllerName, primaryLandmark),
    storylineTitle: interpolateTemplate(template.storylineTitle, planetName, controllerName, primaryLandmark),
    chapters,
  };
}

export function areFactionsDirectlyHostile(factionA: string, factionB: string): boolean {
  if (!factionA || !factionB || factionA === factionB) return false;
  const a = factionA.toLowerCase();
  const b = factionB.toLowerCase();
  for (const [x, y] of HOSTILE_FACTION_PAIRS) {
    if ((a.includes(x) && b.includes(y)) || (a.includes(y) && b.includes(x))) {
      return true;
    }
  }
  return false;
}

export function assessWorldRegime(
  state: CharacterState,
  planetId: string,
  catalog?: GameCatalog
): WorldRegimeAssessment {
  const controllerId = resolvePlanetControllerId(state, planetId, catalog);
  const controllerName = resolveFactionDisplayName(controllerId, catalog);
  const playerFaction = state.factionId;
  const controllerRep = state.factionRep?.[controllerId] ?? 0;
  const heat = state.galactic_heat ?? 0;
  const localRecord = state.worldStory?.worldRecords?.[planetId];
  const localTier = getStandingTierForScore(localRecord?.standing ?? 0);
  const activeSiege = (state.activeSieges ?? []).find((s) => s.planetId === planetId);
  const planet = resolvePlanetFromCatalog(planetId, catalog);
  const crimeRate = planet?.crime_rate ?? 35;

  const directlyHostile = areFactionsDirectlyHostile(playerFaction, controllerId);
  const sameFaction = playerFaction === controllerId && controllerId !== 'independent';

  let frictionLevel: WorldRegimeAssessment['frictionLevel'] = 'neutral';
  if (activeSiege) {
    frictionLevel = sameFaction && !directlyHostile ? 'tense' : 'hostile';
  } else if (directlyHostile || controllerRep <= -30) {
    frictionLevel = 'hostile';
  } else if (sameFaction && heat < 60 && controllerRep >= -10) {
    frictionLevel = 'allied';
  } else if (controllerRep >= 35 && heat < 50) {
    frictionLevel = 'allied';
  } else if (controllerRep <= -10 || heat >= 55) {
    frictionLevel = 'tense';
  }

  let curfewLevel: WorldRegimeAssessment['curfewLevel'] = 'open';
  if (activeSiege) {
    curfewLevel = 'martial';
  } else if (frictionLevel === 'hostile' || heat >= 75) {
    curfewLevel = 'martial';
  } else if (frictionLevel === 'tense' || crimeRate >= 65) {
    curfewLevel = 'curfew';
  } else if (controllerId !== 'independent' && crimeRate >= 45) {
    curfewLevel = 'cautious';
  }

  const frictionLabels: Record<WorldRegimeAssessment['frictionLevel'], string> = {
    allied: 'Allied Space',
    neutral: 'Open Territory',
    tense: 'Tense Scrutiny',
    hostile: 'Hostile Regime',
  };

  const curfewLabels: Record<WorldRegimeAssessment['curfewLevel'], string> = {
    open: 'Open Skylanes',
    cautious: 'Standard Patrols',
    curfew: 'Night Curfew',
    martial: activeSiege ? 'Orbital Siege Martial Law' : 'Martial Checkpoints',
  };

  const travelFareModifierPct =
    frictionLevel === 'allied'
      ? -15
      : frictionLevel === 'neutral'
      ? 0
      : frictionLevel === 'tense'
      ? 15
      : 30;

  let checkpointRiskPct =
    frictionLevel === 'allied'
      ? 5
      : frictionLevel === 'neutral'
      ? 14
      : frictionLevel === 'tense'
      ? 34
      : 58;

  if (heat >= 40) {
    checkpointRiskPct += Math.round((heat - 40) * 0.45);
  }
  if (localTier.checkpointProtection) {
    checkpointRiskPct = Math.round(checkpointRiskPct * 0.6);
  }
  checkpointRiskPct = clamp(checkpointRiskPct, 4, 85);

  const heatGainModifier =
    frictionLevel === 'allied'
      ? 0.8
      : frictionLevel === 'neutral'
      ? 1.0
      : frictionLevel === 'tense'
      ? 1.2
      : 1.4;

  const summary =
    frictionLevel === 'allied'
      ? `${controllerName} patrols wave your credentials through; docking tariffs drop 15%.`
      : frictionLevel === 'neutral'
      ? `${controllerName} keeps standard customs lanes open with routine transponder checks.`
      : frictionLevel === 'tense'
      ? `${controllerName} inspectors scrutinize arrivals closely (+15% fare, ${checkpointRiskPct}% checkpoint risk).`
      : `${controllerName} forces enforce strict patrols (+30% fare, ${checkpointRiskPct}% checkpoint risk${
          localTier.checkpointProtection ? ', softened by local contacts' : ''
        }).`;

  return {
    controllerId,
    controllerName,
    frictionLevel,
    frictionLabel: frictionLabels[frictionLevel],
    curfewLevel,
    curfewLabel: curfewLabels[curfewLevel],
    travelFareModifierPct,
    checkpointRiskPct,
    heatGainModifier,
    summary,
  };
}

export function resolveHomeworldPlanetId(state: CharacterState, catalog?: GameCatalog): string {
  if (state.worldStory?.homeworldPlanetId) return state.worldStory.homeworldPlanetId;
  if (state.birthPlanetId) return state.birthPlanetId;
  const byName = resolvePlanetFromCatalog(state.homeworld, catalog);
  if (byName) return byName.id;
  return state.currentPlanetId || 'coruscant';
}

function createInitialPlanetRecord(
  planetId: string,
  planetName: string,
  controllerId: string,
  year: number,
  options?: { standing?: number; yearsLived?: number; visits?: number; storyChapter?: 0 | 1 | 2 | 3 }
): PlanetWorldRecord {
  return {
    planetId,
    planetName,
    standing: clamp(options?.standing ?? 0, -100, 100),
    yearsLived: Math.max(0, options?.yearsLived ?? 0),
    visits: Math.max(0, options?.visits ?? 1),
    lastSeenControllerId: controllerId,
    storyChapter: options?.storyChapter ?? 1,
    storyCompleted: false,
    notableMemories: [],
    firstVisitYear: year,
    lastVisitYear: year,
  };
}

export function ensureWorldStoryState(
  state: CharacterState,
  catalog?: GameCatalog
): WorldStoryState {
  const homeworldPlanetId = resolveHomeworldPlanetId(state, catalog);
  const homePlanet = resolvePlanetFromCatalog(homeworldPlanetId, catalog);
  const homeControllerId = resolvePlanetControllerId(state, homeworldPlanetId, catalog);
  const homeControllerName = resolveFactionDisplayName(homeControllerId, catalog);
  const homeProfile = resolveWorldProfile(homePlanet, homeControllerName);
  const homeworldName = homePlanet?.name ?? state.homeworld ?? 'Coruscant';

  const currentPlanetId = state.currentPlanetId || homeworldPlanetId;
  const currentPlanet = resolvePlanetFromCatalog(currentPlanetId, catalog);
  const currentControllerId = resolvePlanetControllerId(state, currentPlanetId, catalog);
  const currentPlanetName = currentPlanet?.name ?? (currentPlanetId === homeworldPlanetId ? homeworldName : currentPlanetId);

  if (state.worldStory) {
    const existingRecords = { ...state.worldStory.worldRecords };
    if (!existingRecords[homeworldPlanetId]) {
      existingRecords[homeworldPlanetId] = createInitialPlanetRecord(
        homeworldPlanetId,
        homeworldName,
        homeControllerId,
        state.currentYear - Math.max(0, state.age),
        { standing: 20, yearsLived: Math.max(0, state.age), visits: 1, storyChapter: 1 }
      );
    }
    if (!existingRecords[currentPlanetId]) {
      existingRecords[currentPlanetId] = createInitialPlanetRecord(
        currentPlanetId,
        currentPlanetName,
        currentControllerId,
        state.currentYear,
        { standing: currentPlanetId === homeworldPlanetId ? 20 : 0, yearsLived: 0, visits: 1, storyChapter: 1 }
      );
    }
    return {
      ...state.worldStory,
      homeworldPlanetId: state.worldStory.homeworldPlanetId || homeworldPlanetId,
      homeworldName: state.worldStory.homeworldName || homeworldName,
      homeworldTraitId: state.worldStory.homeworldTraitId || homeProfile.homeworldTrait.id,
      homeworldTraitName: state.worldStory.homeworldTraitName || homeProfile.homeworldTrait.name,
      worldRecords: existingRecords,
    };
  }

  const birthYear = state.currentYear - Math.max(0, state.age);
  const worldRecords: Record<string, PlanetWorldRecord> = {
    [homeworldPlanetId]: createInitialPlanetRecord(
      homeworldPlanetId,
      homeworldName,
      homeControllerId,
      birthYear,
      {
        standing: 20,
        yearsLived: currentPlanetId === homeworldPlanetId ? Math.max(0, state.age) : Math.max(1, Math.min(state.age, 16)),
        visits: 1,
        storyChapter: 1,
      }
    ),
  };

  if (currentPlanetId !== homeworldPlanetId) {
    worldRecords[currentPlanetId] = createInitialPlanetRecord(
      currentPlanetId,
      currentPlanetName,
      currentControllerId,
      state.currentYear,
      { standing: 0, yearsLived: 1, visits: 1, storyChapter: 1 }
    );
  }

  return {
    homeworldPlanetId,
    homeworldName,
    homeworldTraitId: homeProfile.homeworldTrait.id,
    homeworldTraitName: homeProfile.homeworldTrait.name,
    worldRecords,
    pendingArrival: null,
    lastStoryStepYear: null,
    lastRegimeAlertYear: null,
  };
}

export function getHomeworldRootTrait(
  state: CharacterState,
  catalog?: GameCatalog
): {
  homeworldPlanetId: string;
  homeworldName: string;
  trait: HomeworldRootTraitDef;
  isCurrentlyHome: boolean;
} {
  const ws = ensureWorldStoryState(state, catalog);
  const homePlanet = resolvePlanetFromCatalog(ws.homeworldPlanetId, catalog);
  const homeControllerId = resolvePlanetControllerId(state, ws.homeworldPlanetId, catalog);
  const profile = resolveWorldProfile(homePlanet, resolveFactionDisplayName(homeControllerId, catalog));
  return {
    homeworldPlanetId: ws.homeworldPlanetId,
    homeworldName: ws.homeworldName,
    trait: profile.homeworldTrait,
    isCurrentlyHome: state.currentPlanetId === ws.homeworldPlanetId,
  };
}

export function getCombinedWorldCostDiscounts(
  state: CharacterState,
  planetId: string,
  catalog?: GameCatalog
): {
  rentDiscountPct: number;
  mealDiscountPct: number;
  travelDiscountPct: number;
  standingGainBonusPct: number;
} {
  const ws = ensureWorldStoryState(state, catalog);
  const record = ws.worldRecords[planetId];
  const tier = getStandingTierForScore(record?.standing ?? 0);
  const { trait } = getHomeworldRootTrait(state, catalog);
  const localGrant = state.horizons?.pages[planetId]?.choice === 'public' ? 15 : 0;

  return {
    rentDiscountPct: clamp(localGrant + (tier.rentDiscountPct ?? 0) + (trait.bonuses.rentDiscountPct ?? 0), 0, 40),
    mealDiscountPct: clamp(tier.mealDiscountPct ?? 0, 0, 45),
    travelDiscountPct: clamp(trait.bonuses.travelDiscountPct ?? 0, 0, 30),
    standingGainBonusPct: clamp(trait.bonuses.standingGainBonus ?? 0, 0, 35),
  };
}

export interface ActiveWorldStandingInfo {
  planetId: string;
  planetName: string;
  region: string;
  record: PlanetWorldRecord;
  standing: number;
  tier: WorldStandingTierDef;
  nextTier: WorldStandingTierDef | null;
  progressPct: number;
  isHomeworld: boolean;
  profile: WorldNarrativeProfileDef;
  regime: WorldRegimeAssessment;
  discounts: {
    rentDiscountPct: number;
    mealDiscountPct: number;
    travelDiscountPct: number;
    standingGainBonusPct: number;
  };
}

export function getActiveWorldStandingInfo(
  state: CharacterState,
  planetId: string,
  catalog?: GameCatalog
): ActiveWorldStandingInfo {
  const ws = ensureWorldStoryState(state, catalog);
  const planet = resolvePlanetFromCatalog(planetId, catalog);
  const regime = assessWorldRegime(state, planetId, catalog);
  const profile = resolveWorldProfile(planet, regime.controllerName);
  const record =
    ws.worldRecords[planetId] ??
    createInitialPlanetRecord(
      planetId,
      planet?.name ?? planetId,
      regime.controllerId,
      state.currentYear,
      { standing: 0, yearsLived: 0, visits: 0, storyChapter: 0 }
    );
  const tier = getStandingTierForScore(record.standing);
  const nextTier = getNextStandingTier(tier);
  const progressPct = nextTier
    ? clamp(
        Math.round(((record.standing - tier.minScore) / Math.max(1, nextTier.minScore - tier.minScore)) * 100),
        0,
        100
      )
    : 100;

  return {
    planetId,
    planetName: planet?.name ?? record.planetName,
    region: planet?.region ?? 'Outer Rim',
    record,
    standing: record.standing,
    tier,
    nextTier,
    progressPct,
    isHomeworld: ws.homeworldPlanetId === planetId,
    profile,
    regime,
    discounts: getCombinedWorldCostDiscounts(state, planetId, catalog),
  };
}

export function computeWorldChoiceChance(
  state: CharacterState,
  statCheck?: { stat: 'intellect' | 'combat' | 'charisma' | 'forceLevel'; difficulty: number }
): number {
  if (!statCheck) return 100;
  const statValue =
    statCheck.stat === 'forceLevel'
      ? state.forceSensitive
        ? state.forceLevel
        : Math.round((state.stats.intellect + state.stats.morale) * 0.25)
      : state.stats[statCheck.stat] ?? 30;
  return clamp(Math.round(58 + (statValue - statCheck.difficulty) * 1.1), 15, 95);
}

export function buildPendingWorldArrival(
  state: CharacterState,
  targetPlanetId: string,
  reason: 'first_visit' | 'regime_change',
  previousControllerId: string | undefined,
  catalog?: GameCatalog
): PendingWorldArrival {
  const planet = resolvePlanetFromCatalog(targetPlanetId, catalog);
  const regime = assessWorldRegime(state, targetPlanetId, catalog);
  const profile = resolveWorldProfile(planet, regime.controllerName);
  const primaryLandmark = profile.landmarks[0] ?? `${planet?.name ?? targetPlanetId} Spaceport`;
  const secondaryLandmark = profile.landmarks[1] ?? primaryLandmark;
  const previousControllerName = previousControllerId
    ? resolveFactionDisplayName(previousControllerId, catalog)
    : undefined;

  const isHostileOrTense = regime.frictionLevel === 'hostile' || regime.frictionLevel === 'tense';

  const introProse =
    reason === 'regime_change' && previousControllerName
      ? `When you last departed ${planet?.name ?? targetPlanetId}, ${previousControllerName} held the landing bays. Today ${regime.controllerName} banners snap over ${primaryLandmark} amid ${profile.sensoryFlavor}.`
      : profile.arrivalIntro;

  const checkpointNote =
    regime.frictionLevel === 'allied'
      ? `Allied Clearance · ${regime.controllerName} dock officers stamp your transit chit with a nod.`
      : regime.frictionLevel === 'neutral'
      ? `Open Port · ${regime.controllerName} customs run standard transponder scans (${regime.curfewLabel}).`
      : regime.frictionLevel === 'tense'
      ? `Scrutiny Active · ${regime.controllerName} patrols inspect incoming decks closely (${regime.checkpointRiskPct}% checkpoint risk).`
      : `Hostile Regime · ${regime.controllerName} enforces ${regime.curfewLabel.toLowerCase()} (${regime.checkpointRiskPct}% checkpoint risk).`;

  const choices: PendingWorldArrivalChoice[] = isHostileOrTense
    ? [
        {
          id: 'arrival_forged_transit',
          label: `Pass ${regime.controllerName} customs with slick credentials`,
          hint: 'Charisma check · Blend in quietly, build local standing, reduce heat',
          statCheck: { stat: 'charisma', difficulty: regime.frictionLevel === 'hostile' ? 52 : 42 },
          standingDelta: 10,
          creditsDelta: 0,
          moraleDelta: 4,
          repDelta: 3,
          heatDelta: -4,
          outcomeText: `You pass the ${primaryLandmark} checkpoint without raising an eyebrow, picking up whispered street news as you clear the gate.`,
        },
        {
          id: 'arrival_back_channel',
          label: `Slip past patrol sweeps through ${secondaryLandmark}`,
          hint: 'Intellect check · Avoid regime eyes, meet local contacts, earn salvage',
          statCheck: { stat: 'intellect', difficulty: regime.frictionLevel === 'hostile' ? 50 : 40 },
          standingDelta: 12,
          creditsDelta: 220,
          moraleDelta: 5,
          repDelta: 2,
          heatDelta: -2,
          outcomeText: `Shadowing local couriers past ${secondaryLandmark}, you bypass the patrol net and trade news with grateful district regulars.`,
        },
        {
          id: 'arrival_grease_palms',
          label: 'Grease the harbor inspector and book a quiet safe-room',
          hint: '180 cr · Safe guaranteed entry, +8 Standing, lowers heat',
          costCredits: 180,
          standingDelta: 8,
          creditsDelta: 0,
          moraleDelta: 3,
          repDelta: 2,
          heatDelta: -6,
          outcomeText: `A discreet credit chit melts the customs ledger clean; you settle near ${primaryLandmark} without a single patrol log attached to your name.`,
        },
      ]
    : [
        {
          id: 'arrival_civic_register',
          label: `Register openly at ${primaryLandmark} and meet local elders`,
          hint: 'Charisma check · Strong first impression, +12 Standing & Faction Rep',
          statCheck: { stat: 'charisma', difficulty: 36 },
          standingDelta: 12,
          creditsDelta: 120,
          moraleDelta: 5,
          repDelta: 5,
          heatDelta: -3,
          outcomeText: `District merchants welcome your courtesy beside ${primaryLandmark}, trading introductions and local market tips.`,
        },
        {
          id: 'arrival_explore_district',
          label: `Walk ${secondaryLandmark} and learn the planet's rhythms`,
          hint: 'Intellect check · Uncover local leads, +10 Standing & Morale',
          statCheck: { stat: 'intellect', difficulty: 36 },
          standingDelta: 10,
          creditsDelta: 180,
          moraleDelta: 6,
          repDelta: 3,
          heatDelta: -2,
          outcomeText: `Wandering amid ${profile.sensoryFlavor}, you learn which vendors deal straight and where the world's real stories begin.`,
        },
        {
          id: 'arrival_cantina_round',
          label: 'Buy a round at the spaceport cantina for local regulars',
          hint: '120 cr · Guaranteed warm welcome, +11 Standing & +7 Morale',
          costCredits: 120,
          standingDelta: 11,
          creditsDelta: 0,
          moraleDelta: 7,
          repDelta: 3,
          heatDelta: -2,
          outcomeText: `Glasses clink beneath the neon awning near ${primaryLandmark}; before midnight, half the regulars know your name.`,
        },
      ];

  return {
    planetId: targetPlanetId,
    planetName: planet?.name ?? targetPlanetId,
    region: planet?.region ?? 'Outer Rim',
    controllerId: regime.controllerId,
    controllerName: regime.controllerName,
    landmark: primaryLandmark,
    reason,
    previousControllerName,
    frictionLevel: regime.frictionLevel,
    curfewLabel: regime.curfewLabel,
    introProse,
    checkpointNote,
    choices,
  };
}

export function recordWorldArrivalOnTravel(
  state: CharacterState,
  targetPlanetId: string,
  catalog?: GameCatalog
): {
  worldStory: WorldStoryState;
  triggeredVignette: boolean;
  returnProse: string;
  landmark: string;
  sensoryFlavor: string;
} {
  const ws = ensureWorldStoryState(state, catalog);
  const planet = resolvePlanetFromCatalog(targetPlanetId, catalog);
  const regime = assessWorldRegime(state, targetPlanetId, catalog);
  const profile = resolveWorldProfile(planet, regime.controllerName);
  const primaryLandmark = profile.landmarks[0] ?? `${planet?.name ?? targetPlanetId} Spaceport`;
  const existing = ws.worldRecords[targetPlanetId];

  const isFirstVisit = !existing || existing.visits === 0;
  const isRegimeChange =
    !isFirstVisit &&
    Boolean(existing.lastSeenControllerId) &&
    existing.lastSeenControllerId !== regime.controllerId;

  const prevControllerId = existing?.lastSeenControllerId;

  const updatedRecord: PlanetWorldRecord = existing
    ? {
        ...existing,
        planetName: planet?.name ?? existing.planetName,
        visits: existing.visits + 1,
        lastVisitYear: state.currentYear,
        lastSeenControllerId: regime.controllerId,
        storyChapter: existing.storyCompleted ? 3 : existing.storyChapter === 0 ? 1 : existing.storyChapter,
      }
    : createInitialPlanetRecord(
        targetPlanetId,
        planet?.name ?? targetPlanetId,
        regime.controllerId,
        state.currentYear,
        {
          standing: targetPlanetId === ws.homeworldPlanetId ? 20 : 0,
          yearsLived: 0,
          visits: 1,
          storyChapter: 1,
        }
      );

  const pendingArrival =
    isFirstVisit || isRegimeChange
      ? buildPendingWorldArrival(
          { ...state, worldStory: ws },
          targetPlanetId,
          isFirstVisit ? 'first_visit' : 'regime_change',
          prevControllerId,
          catalog
        )
      : null;

  const isReturningHome = targetPlanetId === ws.homeworldPlanetId;
  const tier = getStandingTierForScore(updatedRecord.standing);
  const returnProse = isReturningHome
    ? `Coming home to ${updatedRecord.planetName}, ${profile.sensoryFlavor} greets you like an old friend around ${primaryLandmark}.`
    : `Your ramp lowers once more onto ${updatedRecord.planetName} beside ${primaryLandmark}, where locals know you as a ${tier.label} amid ${profile.sensoryFlavor}.`;

  return {
    worldStory: {
      ...ws,
      worldRecords: {
        ...ws.worldRecords,
        [targetPlanetId]: updatedRecord,
      },
      pendingArrival,
    },
    triggeredVignette: Boolean(pendingArrival),
    returnProse,
    landmark: primaryLandmark,
    sensoryFlavor: profile.sensoryFlavor,
  };
}

export function resolveWorldArrivalChoice(
  state: CharacterState,
  choiceId: string,
  catalog?: GameCatalog,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; message: string } {
  const ws = ensureWorldStoryState(state, catalog);
  const pending = ws.pendingArrival;
  if (!pending) {
    return { state, success: false, message: 'No planetary arrival is currently awaiting your decision.' };
  }

  const choice = pending.choices.find((c) => c.id === choiceId) ?? pending.choices[0];
  if (!choice) {
    return { state, success: false, message: 'Invalid arrival option.' };
  }

  const cost = choice.costCredits ?? 0;
  if (cost > 0 && state.credits < cost) {
    return {
      state,
      success: false,
      message: `Need ${cost.toLocaleString()} credits to take that arrival option.`,
    };
  }

  const chance = computeWorldChoiceChance(state, choice.statCheck);
  const roll = rng() * 100;
  const passed = !choice.statCheck || roll < chance;

  const discounts = getCombinedWorldCostDiscounts(state, pending.planetId, catalog);
  const regime = assessWorldRegime(state, pending.planetId, catalog);
  const rawStandingDelta = passed ? choice.standingDelta : Math.max(2, Math.round(choice.standingDelta * 0.45));
  const boostedStandingDelta =
    rawStandingDelta > 0
      ? arrivalContacts(state,Math.round(rawStandingDelta * (1 + discounts.standingGainBonusPct / 100)))
      : rawStandingDelta;
  const creditsNet = (passed ? choice.creditsDelta : Math.round(choice.creditsDelta * 0.3)) - cost;
  const moraleDelta = passed ? choice.moraleDelta : Math.max(1, Math.round(choice.moraleDelta * 0.4));
  const repDelta = passed ? choice.repDelta : Math.max(0, Math.round(choice.repDelta * 0.4));
  const heatDelta = passed
    ? choice.heatDelta
    : choice.heatDelta < 0
    ? Math.round(choice.heatDelta * 0.25)
    : Math.round((choice.heatDelta + 4) * regime.heatGainModifier);

  const existingRecord = ws.worldRecords[pending.planetId];
  const nextStanding = clamp((existingRecord?.standing ?? 0) + boostedStandingDelta, -100, 100);
  const nextRecord: PlanetWorldRecord = {
    ...(existingRecord ??
      createInitialPlanetRecord(pending.planetId, pending.planetName, pending.controllerId, state.currentYear)),
    standing: nextStanding,
    lastSeenControllerId: pending.controllerId,
    storyChapter: existingRecord?.storyCompleted ? 3 : Math.max(1, existingRecord?.storyChapter ?? 1) as 0 | 1 | 2 | 3,
    lastVisitYear: state.currentYear,
  };

  const nextCredits = Math.max(0, state.credits + creditsNet);
  const nextMorale = clamp((state.stats.morale ?? 50) + moraleDelta, 0, 100);
  const nextHeat = clamp((state.galactic_heat ?? 0) + heatDelta, 0, 100);
  const repTarget = pending.controllerId !== 'independent' ? pending.controllerId : state.factionId;
  const nextFactionRep = {
    ...state.factionRep,
    [repTarget]: clamp((state.factionRep[repTarget] ?? 0) + repDelta, -100, 100),
  };

  const tier = getStandingTierForScore(nextStanding);
  const outcomeBody = passed
    ? `${choice.outcomeText} Locals on ${pending.planetName} now regard you as a ${tier.label} (${nextStanding >= 0 ? `+${nextStanding}` : nextStanding} Standing).`
    : `Your approach at ${pending.landmark} hits minor friction, yet you still find your footing on ${pending.planetName} (${tier.label}, ${nextStanding >= 0 ? `+${nextStanding}` : nextStanding} Standing).`;

  const nextChronicle = appendChronicle(
    state.chronicle,
    {
      year: state.currentYear,
      age: state.age,
      type: 'life',
      title:
        pending.reason === 'regime_change'
          ? `New Regime on ${pending.planetName}`
          : `Touchdown on ${pending.planetName}`,
      body: outcomeBody,
    },
    makeChronicleId('world_arrival', state)
  );

  const nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    galactic_heat: nextHeat,
    factionRep: nextFactionRep,
    stats: {
      ...state.stats,
      morale: nextMorale,
    },
    worldStory: {
      ...ws,
      worldRecords: {
        ...ws.worldRecords,
        [pending.planetId]: nextRecord,
      },
      pendingArrival: null,
    },
    chronicle: nextChronicle,
  };

  return {
    state: nextState,
    success: true,
    message: outcomeBody,
  };
}

export interface ActiveWorldStoryStatus {
  planetId: string;
  planetName: string;
  storylineTitle: string;
  chapterNumber: 1 | 2 | 3;
  totalChapters: 3;
  completed: boolean;
  canAdvanceThisYear: boolean;
  chapter: WorldStoryChapterDef | null;
  notableMemories: string[];
}

export function getActiveWorldStoryChapter(
  state: CharacterState,
  catalog?: GameCatalog
): ActiveWorldStoryStatus {
  const ws = ensureWorldStoryState(state, catalog);
  const planetId = state.currentPlanetId;
  const planet = resolvePlanetFromCatalog(planetId, catalog);
  const controllerId = resolvePlanetControllerId(state, planetId, catalog);
  const profile = resolveWorldProfile(planet, resolveFactionDisplayName(controllerId, catalog));
  const record = ws.worldRecords[planetId];
  const completed = Boolean(record?.storyCompleted);
  const chapterNumber = clamp(record?.storyChapter || 1, 1, 3) as 1 | 2 | 3;
  const chapter = completed
    ? null
    : profile.chapters.find((c) => c.chapter === chapterNumber) ?? profile.chapters[0] ?? null;
  const canAdvanceThisYear = !completed && ws.lastStoryStepYear !== state.currentYear && !ws.pendingArrival;

  return {
    planetId,
    planetName: planet?.name ?? record?.planetName ?? planetId,
    storylineTitle: profile.storylineTitle,
    chapterNumber,
    totalChapters: 3,
    completed,
    canAdvanceThisYear,
    chapter,
    notableMemories: record?.notableMemories ?? [],
  };
}

export function advanceWorldStoryChapter(
  state: CharacterState,
  choiceId: string,
  catalog?: GameCatalog,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; completedStoryline: boolean; message: string } {
  const ws = ensureWorldStoryState(state, catalog);
  const status = getActiveWorldStoryChapter(state, catalog);

  if (status.completed || !status.chapter) {
    return {
      state,
      success: false,
      completedStoryline: true,
      message: `You have already completed ${status.storylineTitle} on ${status.planetName}.`,
    };
  }
  if (ws.pendingArrival) {
    return {
      state,
      success: false,
      completedStoryline: false,
      message: 'Resolve your planetary arrival first.',
    };
  }
  if (!status.canAdvanceThisYear) {
    return {
      state,
      success: false,
      completedStoryline: false,
      message: `You have already advanced a planetary storyline this year—age up to continue on ${status.planetName}.`,
    };
  }

  const choice: WorldStoryChoiceDef | undefined =
    status.chapter.choices.find((c) => c.id === choiceId) ?? status.chapter.choices[0];
  if (!choice) {
    return { state, success: false, completedStoryline: false, message: 'Invalid storyline choice.' };
  }

  const cost = choice.costCredits ?? 0;
  if (cost > 0 && state.credits < cost) {
    return {
      state,
      success: false,
      completedStoryline: false,
      message: `Need ${cost.toLocaleString()} credits for this storyline choice.`,
    };
  }

  const chance = computeWorldChoiceChance(state, choice.statCheck);
  const passed = !choice.statCheck || rng() * 100 < chance;
  const discounts = getCombinedWorldCostDiscounts(state, status.planetId, catalog);
  const regime = assessWorldRegime(state, status.planetId, catalog);

  const isFinale = status.chapter.chapter === 3;
  const rawStandingDelta = (passed ? choice.standingDelta : Math.max(4, Math.round(choice.standingDelta * 0.45))) + (isFinale ? 8 : 0);
  const standingDelta =
    rawStandingDelta > 0
      ? Math.round(rawStandingDelta * (1 + discounts.standingGainBonusPct / 100))
      : rawStandingDelta;
  const creditsNet = (passed ? choice.creditsDelta : Math.round(choice.creditsDelta * 0.35)) - cost;
  const moraleDelta = passed ? choice.moraleDelta : Math.max(1, Math.round(choice.moraleDelta * 0.4));
  const repDelta = passed ? choice.repDelta : Math.max(1, Math.round(choice.repDelta * 0.4));
  const heatDelta =
    choice.heatDelta > 0
      ? Math.round(choice.heatDelta * regime.heatGainModifier)
      : choice.heatDelta;

  const existingRecord = ws.worldRecords[status.planetId];
  const nextStanding = clamp((existingRecord?.standing ?? 0) + standingDelta, -100, 100);
  const nextMemories = Array.from(
    new Set([...(existingRecord?.notableMemories ?? []), status.chapter.memoryTag])
  );
  const nextChapterNum: 0 | 1 | 2 | 3 = isFinale ? 3 : ((status.chapter.chapter + 1) as 1 | 2 | 3);

  const nextRecord: PlanetWorldRecord = {
    ...(existingRecord ??
      createInitialPlanetRecord(status.planetId, status.planetName, regime.controllerId, state.currentYear)),
    standing: nextStanding,
    storyChapter: nextChapterNum,
    storyCompleted: isFinale,
    notableMemories: nextMemories,
    lastVisitYear: state.currentYear,
  };

  const nextCredits = Math.max(0, state.credits + creditsNet);
  const nextMorale = clamp((state.stats.morale ?? 50) + moraleDelta, 0, 100);
  const nextHeat = clamp((state.galactic_heat ?? 0) + heatDelta, 0, 100);
  const repTarget = regime.controllerId !== 'independent' ? regime.controllerId : state.factionId;
  const nextFactionRep = {
    ...state.factionRep,
    [repTarget]: clamp((state.factionRep[repTarget] ?? 0) + repDelta, -100, 100),
  };

  const outcomeNarrative = passed ? choice.outcomeSuccess : choice.outcomeFail;
  const tier = getStandingTierForScore(nextStanding);
  const finaleNote = isFinale
    ? ` Storyline Complete! Your deeds across ${status.planetName} earn enduring renown (${tier.label}).`
    : '';
  const body = `At ${status.chapter.landmark} on ${status.planetName}: ${outcomeNarrative}${finaleNote}`;

  const nextChronicle = appendChronicle(
    state.chronicle,
    {
      year: state.currentYear,
      age: state.age,
      type: isFinale ? 'milestone' : 'event',
      title: `${status.storylineTitle} — Ch. ${status.chapter.chapter}: ${status.chapter.title}`,
      body,
    },
    makeChronicleId(`world_story_c${status.chapter.chapter}`, state)
  );

  const nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    galactic_heat: nextHeat,
    factionRep: nextFactionRep,
    stats: {
      ...state.stats,
      morale: nextMorale,
    },
    worldStory: {
      ...ws,
      worldRecords: {
        ...ws.worldRecords,
        [status.planetId]: nextRecord,
      },
      lastStoryStepYear: state.currentYear,
    },
    chronicle: nextChronicle,
  };

  return {
    state: nextState,
    success: true,
    completedStoryline: isFinale,
    message: body,
  };
}

export function tickAnnualWorldStory(
  state: CharacterState,
  catalog?: GameCatalog
): {
  state: CharacterState;
  regimeShifted: boolean;
  regimeShiftSummary: string | null;
} {
  const ws = ensureWorldStoryState(state, catalog);
  const planetId = state.currentPlanetId;
  const planet = resolvePlanetFromCatalog(planetId, catalog);
  const regime = assessWorldRegime(state, planetId, catalog);
  const profile = resolveWorldProfile(planet, regime.controllerName);
  const existing =
    ws.worldRecords[planetId] ??
    createInitialPlanetRecord(planetId, planet?.name ?? planetId, regime.controllerId, state.currentYear);

  const prevControllerId = existing.lastSeenControllerId;
  const regimeShifted = Boolean(prevControllerId) && prevControllerId !== regime.controllerId;
  const tierBefore = getStandingTierForScore(existing.standing);

  let standingDrift = 0;
  let extraHeat = 0;
  if (regime.frictionLevel === 'hostile' && !tierBefore.checkpointProtection) {
    standingDrift = -2;
    extraHeat = 2;
  } else if ((regime.frictionLevel === 'allied' || regime.frictionLevel === 'neutral') && (state.galactic_heat ?? 0) < 50) {
    standingDrift = 2;
  }

  const nextStanding = clamp(existing.standing + standingDrift, -100, 100);
  const tierAfter = getStandingTierForScore(nextStanding);
  const moraleDelta = tierAfter.annualMoraleDelta;

  const updatedRecord: PlanetWorldRecord = {
    ...existing,
    planetName: planet?.name ?? existing.planetName,
    yearsLived: existing.yearsLived + 1,
    standing: nextStanding,
    lastSeenControllerId: regime.controllerId,
    lastVisitYear: state.currentYear,
  };

  let nextChronicle = state.chronicle;
  let regimeShiftSummary: string | null = null;
  if (regimeShifted) {
    const prevName = resolveFactionDisplayName(prevControllerId, catalog);
    const landmark = profile.landmarks[0] ?? `${updatedRecord.planetName} Plaza`;
    regimeShiftSummary = `${regime.controllerName} has displaced ${prevName} on ${updatedRecord.planetName}, raising new banners over ${landmark} (${regime.curfewLabel}).`;
    nextChronicle = appendChronicle(
      nextChronicle,
      {
        year: state.currentYear,
        age: state.age,
        type: 'faction',
        title: `Regime Shift on ${updatedRecord.planetName}`,
        body: regimeShiftSummary,
      },
      makeChronicleId('world_regime_shift', state)
    );
  }

  return {
    state: {
      ...state,
      galactic_heat: clamp((state.galactic_heat ?? 0) + extraHeat, 0, 100),
      stats: {
        ...state.stats,
        morale: clamp((state.stats.morale ?? 50) + moraleDelta, 0, 100),
      },
      worldStory: {
        ...ws,
        worldRecords: {
          ...ws.worldRecords,
          [planetId]: updatedRecord,
        },
        lastRegimeAlertYear: regimeShifted ? state.currentYear : ws.lastRegimeAlertYear,
      },
      chronicle: nextChronicle,
    },
    regimeShifted,
    regimeShiftSummary,
  };
}

export function inheritWorldStoryForHeir(
  parentState: CharacterState,
  childState: CharacterState,
  catalog?: GameCatalog
): WorldStoryState {
  const parentWs = ensureWorldStoryState(parentState, catalog);
  const childWs = ensureWorldStoryState(childState, catalog);
  const nextRecords: Record<string, PlanetWorldRecord> = { ...childWs.worldRecords };

  for (const [planetId, pRec] of Object.entries(parentWs.worldRecords)) {
    const qualifies = pRec.yearsLived >= 3 || pRec.standing >= 40;
    if (!qualifies) continue;
    const inheritedStanding = clamp(Math.round(pRec.standing * 0.45), -25, 55);
    if (planetId === childWs.homeworldPlanetId) {
      const existing = nextRecords[planetId];
      nextRecords[planetId] = {
        ...existing,
        standing: clamp(Math.max(existing.standing, inheritedStanding + 10), -100, 100),
        notableMemories: [
          ...existing.notableMemories,
          `Family name remembered from ${parentState.name}'s years on ${pRec.planetName}`,
        ],
      };
    } else if (inheritedStanding >= 10) {
      nextRecords[planetId] = {
        planetId,
        planetName: pRec.planetName,
        standing: inheritedStanding,
        yearsLived: 0,
        visits: 0,
        lastSeenControllerId: pRec.lastSeenControllerId,
        storyChapter: 1,
        storyCompleted: false,
        notableMemories: [`Inherited family goodwill from ${parentState.name}`],
        firstVisitYear: childState.currentYear,
        lastVisitYear: childState.currentYear,
      };
    }
  }

  return {
    ...childWs,
    worldRecords: nextRecords,
    pendingArrival: null,
    lastStoryStepYear: null,
    lastRegimeAlertYear: null,
  };
}

export interface WorldFootprintEntry {
  planetId: string;
  planetName: string;
  region: string;
  isHomeworld: boolean;
  isCurrent: boolean;
  standing: number;
  tierLabel: string;
  yearsLived: number;
  visits: number;
  storyCompleted: boolean;
  storyStepsDone: number;
  controllerName: string;
  frictionLevel: WorldRegimeAssessment['frictionLevel'];
  frictionLabel: string;
  notableMemories: string[];
}

export function getWorldFootprintsSummary(
  state: CharacterState,
  catalog?: GameCatalog
): WorldFootprintEntry[] {
  const ws = ensureWorldStoryState(state, catalog);
  return Object.values(ws.worldRecords)
    .filter((rec) => rec.visits > 0 || rec.yearsLived > 0 || rec.standing !== 0 || rec.planetId === ws.homeworldPlanetId)
    .map((rec) => {
      const planet = resolvePlanetFromCatalog(rec.planetId, catalog);
      const regime = assessWorldRegime(state, rec.planetId, catalog);
      const tier = getStandingTierForScore(rec.standing);
      const storyStepsDone = rec.storyCompleted ? 3 : Math.max(0, (rec.storyChapter || 1) - 1);
      return {
        planetId: rec.planetId,
        planetName: planet?.name ?? rec.planetName,
        region: planet?.region ?? 'Outer Rim',
        isHomeworld: rec.planetId === ws.homeworldPlanetId,
        isCurrent: rec.planetId === state.currentPlanetId,
        standing: rec.standing,
        tierLabel: tier.label,
        yearsLived: rec.yearsLived,
        visits: rec.visits,
        storyCompleted: rec.storyCompleted,
        storyStepsDone,
        controllerName: regime.controllerName,
        frictionLevel: regime.frictionLevel,
        frictionLabel: regime.frictionLabel,
        notableMemories: rec.notableMemories,
      };
    })
    .sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      if (a.isHomeworld !== b.isHomeworld) return a.isHomeworld ? -1 : 1;
      if (b.yearsLived !== a.yearsLived) return b.yearsLived - a.yearsLived;
      return b.standing - a.standing;
    });
}

export interface PlanetTravelPreview {
  planetId: string;
  controllerName: string;
  frictionLevel: WorldRegimeAssessment['frictionLevel'];
  frictionLabel: string;
  curfewLabel: string;
  fareModifierPct: number;
  standing: number;
  tierLabel: string;
  visited: boolean;
  storyCompleted: boolean;
  storyBadgeLabel: string;
  isHomeworld: boolean;
  willTriggerArrival: boolean;
}

export function getPlanetTravelPreview(
  state: CharacterState,
  planetId: string,
  catalog?: GameCatalog
): PlanetTravelPreview {
  const ws = ensureWorldStoryState(state, catalog);
  const regime = assessWorldRegime(state, planetId, catalog);
  const rec = ws.worldRecords[planetId];
  const visited = Boolean(rec && rec.visits > 0);
  const standing = rec?.standing ?? 0;
  const tier = getStandingTierForScore(standing);
  const storyCompleted = Boolean(rec?.storyCompleted);
  const regimeChangedSinceVisit =
    visited && Boolean(rec?.lastSeenControllerId) && rec.lastSeenControllerId !== regime.controllerId;

  const storyBadgeLabel = storyCompleted
    ? 'Storyline Complete'
    : visited
    ? `Story Ch. ${rec.storyChapter || 1}/3`
    : 'Unexplored Storyline';

  return {
    planetId,
    controllerName: regime.controllerName,
    frictionLevel: regime.frictionLevel,
    frictionLabel: regime.frictionLabel,
    curfewLabel: regime.curfewLabel,
    fareModifierPct: regime.travelFareModifierPct,
    standing,
    tierLabel: tier.label,
    visited,
    storyCompleted,
    storyBadgeLabel,
    isHomeworld: ws.homeworldPlanetId === planetId,
    willTriggerArrival: !visited || regimeChangedSinceVisit,
  };
}

export function formatWorldLandmarkProse(
  state: CharacterState,
  catalog?: GameCatalog,
  beatKind: 'birth' | 'living' | 'travel' | 'novel' = 'living'
): string {
  const ws = ensureWorldStoryState(state, catalog);
  const planet = resolvePlanetFromCatalog(state.currentPlanetId, catalog);
  const regime = assessWorldRegime(state, state.currentPlanetId, catalog);
  const profile = resolveWorldProfile(planet, regime.controllerName);
  const landmark = profile.landmarks[0] ?? `${planet?.name ?? state.homeworld} Plaza`;
  const home = getHomeworldRootTrait(state, catalog);

  if (beatKind === 'birth') {
    return `Born beside ${landmark} amid ${profile.sensoryFlavor}, carrying the lifelong mark of ${home.trait.name}.`;
  }
  if (beatKind === 'travel') {
    return `Beneath ${regime.controllerName} skies over ${landmark}, ${profile.sensoryFlavor} wraps around the landing ramp.`;
  }
  if (beatKind === 'novel') {
    const offWorldEcho =
      !home.isCurrentlyHome
        ? ` Far from ${home.homeworldName}, the quiet instinct of ${home.trait.name} still steadied every stride.`
        : '';
    return `Around ${landmark}, ${profile.sensoryFlavor} framed the season under ${regime.controllerName} rule.${offWorldEcho}`;
  }
  return `Around ${landmark}, ${profile.sensoryFlavor} shaped daily life under ${regime.curfewLabel.toLowerCase()}.`;
}
