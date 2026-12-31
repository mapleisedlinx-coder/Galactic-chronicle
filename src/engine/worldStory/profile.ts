import { clampRange as clamp } from '../limits';
import type {
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  PlanetData,
  WorldNarrativeProfileDef,
  WorldRegimeAssessment,
  WorldStandingTierDef,
  WorldStoryChapterDef,
} from '../types';
import archetypesJson from '../../data/world_stories_archetypes.json';
import iconicCoreJson from '../../data/world_stories_iconic_core.json';
import iconicRimJson from '../../data/world_stories_iconic_rim.json';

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

export function makeChronicleId(prefix: string, state: CharacterState): string {
  return `${prefix}_${state.currentYear}_${state.age}_${state.chronicle.length + 1}`;
}

export function appendChronicle(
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
  const override = state.sandboxRules?.history==='fixed'?undefined:state.galacticState?.planetControlOverrides?.[planetId];
  if (override) return override;
  const planet = resolvePlanetFromCatalog(planetId, catalog);
  if (planet?.controlling_faction_by_era?.[state.eraId]) {
    return planet.controlling_faction_by_era[state.eraId];
  }
  if (state.sandboxRules?.history!=='fixed'&&state.galacticState?.activeAlternateEra?.rulingFactionId) {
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
