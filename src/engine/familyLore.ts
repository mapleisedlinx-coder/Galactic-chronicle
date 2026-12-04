import type {
  CharacterOriginId,
  EraData,
  FamilyBackgroundSeed,
  FamilyStructureType,
  GameCatalog,
  ParentCareerTier,
  PreGameParentDraft,
} from './types';
import { generateRandomCitizenName } from './characterRandomizer';

interface ParentOccupationTemplate {
  title: string;
  tier: ParentCareerTier;
  bioClause: string;
}

const STRUCTURE_LABELS: Record<FamilyStructureType, string> = {
  two_parents: 'Two-Parent Household',
  single_parent: 'Single-Parent Upbringing',
  adoptive_guardians: 'Adoptive Clan & Wardens',
  orphan: 'Orphaned Survivor',
};

const ORIGIN_STRUCTURE_WEIGHTS: Record<
  CharacterOriginId,
  Array<{ structure: FamilyStructureType; weight: number }>
> = {
  core_aristocrat: [
    { structure: 'two_parents', weight: 76 },
    { structure: 'single_parent', weight: 18 },
    { structure: 'orphan', weight: 6 },
  ],
  academy_prodigy: [
    { structure: 'two_parents', weight: 68 },
    { structure: 'single_parent', weight: 22 },
    { structure: 'adoptive_guardians', weight: 10 },
  ],
  outer_rim_scrapper: [
    { structure: 'two_parents', weight: 42 },
    { structure: 'single_parent', weight: 32 },
    { structure: 'orphan', weight: 16 },
    { structure: 'adoptive_guardians', weight: 10 },
  ],
  syndicate_urchin: [
    { structure: 'two_parents', weight: 20 },
    { structure: 'single_parent', weight: 32 },
    { structure: 'orphan', weight: 33 },
    { structure: 'adoptive_guardians', weight: 15 },
  ],
  mandalorian_foundling: [
    { structure: 'adoptive_guardians', weight: 58 },
    { structure: 'single_parent', weight: 22 },
    { structure: 'two_parents', weight: 12 },
    { structure: 'orphan', weight: 8 },
  ],
  temple_pilgrim: [
    { structure: 'adoptive_guardians', weight: 44 },
    { structure: 'two_parents', weight: 36 },
    { structure: 'single_parent', weight: 14 },
    { structure: 'orphan', weight: 6 },
  ],
};

const OCCUPATIONS_BY_ORIGIN: Record<CharacterOriginId, readonly ParentOccupationTemplate[]> = {
  core_aristocrat: [
    {
      title: 'Sector Diplomatic Attaché',
      tier: 'elite',
      bioClause: 'negotiated trade charters inside Coruscant’s Senate rotunda',
    },
    {
      title: 'Corellian Banking Consortium Factor',
      tier: 'elite',
      bioClause: 'managed hyperspace shipping bonds for noble houses',
    },
    {
      title: 'Planetary Magistrate & Jurist',
      tier: 'elite',
      bioClause: 'upheld high-court decrees in the upper spire districts',
    },
    {
      title: 'Galactic Holonet Archivist',
      tier: 'established',
      bioClause: 'curated ancestral lineage registries and state treaties',
    },
  ],
  academy_prodigy: [
    {
      title: 'Fleet Astrogation Instructor',
      tier: 'established',
      bioClause: 'drilled officer cadets on hyperlane jump calculations',
    },
    {
      title: 'Orbital Drydock Chief Engineer',
      tier: 'established',
      bioClause: 'supervised capital warship reactor retrofits',
    },
    {
      title: 'Sector Defense Tactics Analyst',
      tier: 'elite',
      bioClause: 'mapped sector patrol grids from orbital command',
    },
    {
      title: 'Med-Bay Trauma Surgeon',
      tier: 'established',
      bioClause: 'tended wounded starfighter crews along contested lanes',
    },
  ],
  outer_rim_scrapper: [
    {
      title: 'Shipbreaker & Hull Salvager',
      tier: 'modest',
      bioClause: 'cut hyperdrive cores from derelict hulls in dusty scrapyards',
    },
    {
      title: 'Moisture & Vaporator Mechanic',
      tier: 'modest',
      bioClause: 'kept perimeter settlement condensers running through sandstorms',
    },
    {
      title: 'Independent Tramp Freighter Pilot',
      tier: 'established',
      bioClause: 'hauled spare parts and ore across unpatrolled Rim lanes',
    },
    {
      title: 'Cantina Quartermaster',
      tier: 'modest',
      bioClause: 'traded ration packs and starship fuel to passing spacers',
    },
  ],
  syndicate_urchin: [
    {
      title: 'Underlevel Slicer & Data Broker',
      tier: 'established',
      bioClause: 'forged dockside manifests in the neon sub-levels',
    },
    {
      title: 'Shadowport Courier',
      tier: 'modest',
      bioClause: 'slipped unmarked spice and tech crates past customs sweeps',
    },
    {
      title: 'Dockside Repulsorlift Mechanic',
      tier: 'modest',
      bioClause: 'rebuilt stolen speeders behind Syndicate chop-shops',
    },
    {
      title: 'Bazaar Information Fence',
      tier: 'established',
      bioClause: 'bartered favors and safe-house keys out of cramped stalls',
    },
  ],
  mandalorian_foundling: [
    {
      title: 'Clan Beskar Armorer',
      tier: 'established',
      bioClause: 'forged pauldrons and taught the Creed beside covert smelters',
    },
    {
      title: 'Covert Recon Scout',
      tier: 'established',
      bioClause: 'guarded clan transit routes and tracked bounty marks',
    },
    {
      title: 'Clan Rally Veteran',
      tier: 'elite',
      bioClause: 'held the line in Outer Rim skirmishes before raising foundlings',
    },
    {
      title: 'Starship Munitions Technician',
      tier: 'modest',
      bioClause: 'maintained Kom’rk gauntlets, jetpacks, and boarding shuttles',
    },
  ],
  temple_pilgrim: [
    {
      title: 'Kyber Shrine Caretaker',
      tier: 'modest',
      bioClause: 'tended ancient stone lanterns and pilgrim archives',
    },
    {
      title: 'Holocron Calligrapher',
      tier: 'established',
      bioClause: 'copied Dai Bendu meditations and star-temple histories',
    },
    {
      title: 'Hidden Path Escort',
      tier: 'established',
      bioClause: 'guided Force-attuned travelers safely beyond garrison patrols',
    },
    {
      title: 'Sanctuary Herbalist & Healer',
      tier: 'modest',
      bioClause: 'brewed restorative salves for weary wayfarers',
    },
  ],
};

const ORPHAN_CAUSES: readonly string[] = [
  'Lost during an Outer Rim hyperlane raid',
  'Perished defending the district during an orbital blockade',
  'Vanished on a deep-sector cargo haul',
  'Succumbed to border skirmish crossfire',
];

function pickWeightedStructure(
  originId: CharacterOriginId,
  rng: () => number
): FamilyStructureType {
  const table = ORIGIN_STRUCTURE_WEIGHTS[originId] ?? ORIGIN_STRUCTURE_WEIGHTS.outer_rim_scrapper;
  const total = table.reduce((sum, item) => sum + item.weight, 0);
  let roll = rng() * total;
  for (const item of table) {
    roll -= item.weight;
    if (roll <= 0) return item.structure;
  }
  return table[0].structure;
}

function extractSurnameToken(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return parts[parts.length - 1];
  return parts[0] || 'Vey';
}

function formatEraCareerFlavor(eraId: string, baseTitle: string): string {
  if (eraId === 'reign_of_empire' && baseTitle.includes('Diplomatic')) {
    return 'Imperial Sector Liaison';
  }
  if (eraId === 'age_of_rebellion' && baseTitle.includes('Sector Defense')) {
    return 'Alliance Corridor Tactician';
  }
  if (eraId === 'old_republic' && baseTitle.includes('Diplomatic')) {
    return 'Old Republic Senate Envoy';
  }
  return baseTitle;
}

export function getFamilyStructureLabel(structure: FamilyStructureType): string {
  return STRUCTURE_LABELS[structure];
}

export function rebuildFamilyPrologue(
  seed: Pick<FamilyBackgroundSeed, 'structure' | 'parents'>,
  opts: {
    characterName: string;
    homeworld: string;
    eraName: string;
    factionName: string;
    originName: string;
  }
): string {
  const charFirst = opts.characterName.trim().split(/\s+/)[0] || 'You';
  const p1 = seed.parents[0];
  const p2 = seed.parents[1];

  if (seed.structure === 'orphan') {
    const names = [p1?.name, p2?.name].filter(Boolean).join(' and ');
    const roles = [p1?.occupation, p2?.occupation].filter(Boolean).join(' and ');
    return `${charFirst} grew up on ${opts.homeworld} after losing ${
      names || 'both parents'
    }${roles ? ` (${roles})` : ''} before the ${opts.eraName} chronicle began. Shaped by life as a ${opts.originName}, ${charFirst} now steps forward beneath the banner of ${opts.factionName}.`;
  }

  if (seed.structure === 'adoptive_guardians') {
    const guardians = [p1, p2].filter((p): p is PreGameParentDraft => Boolean(p));
    const guardianLine = guardians
      .map((g) => `${g.name} (${g.occupation})`)
      .join(' and ');
    return `Taken in on ${opts.homeworld} by ${guardianLine || 'clan elders'}, ${charFirst} was raised under the ${opts.originName} tradition during ${opts.eraName}. Bound by loyalty to those who sheltered them, ${charFirst} enters galactic service aligned with ${opts.factionName}.`;
  }

  if (seed.structure === 'single_parent' && p1) {
    const deceasedNote =
      p2 && !p2.alive
        ? ` after ${p2.name} (${p2.occupation}) ${p2.causeOfDeath?.toLowerCase() ?? 'passed away'}`
        : '';
    return `Raised on ${opts.homeworld} by ${p1.roleLabel.toLowerCase()} ${p1.name}, a ${p1.occupation}${deceasedNote}, ${charFirst} came of age shaped by the ${opts.originName} path. Now as ${opts.eraName} unfolds, ${charFirst} charts an independent course alongside ${opts.factionName}.`;
  }

  if (p1 && p2) {
    return `Born on ${opts.homeworld} to ${p1.name} (${p1.occupation}) and ${p2.name} (${p2.occupation}), ${charFirst} grew up immersed in the ${opts.originName} way of life. With ${opts.eraName} reshaping the galaxy, ${charFirst} steps onto the stage aligned with ${opts.factionName}.`;
  }

  if (p1) {
    return `Raised on ${opts.homeworld} by ${p1.name} (${p1.occupation}), ${charFirst} enters ${opts.eraName} as a ${opts.originName} aligned with ${opts.factionName}.`;
  }

  return `${charFirst} begins life on ${opts.homeworld} during ${opts.eraName} as a ${opts.originName} aligned with ${opts.factionName}.`;
}

export interface GenerateFamilySeedOptions {
  characterName: string;
  eraId: string;
  speciesId: string;
  homeworld: string;
  factionId: string;
  originId?: CharacterOriginId;
  startingAge?: number;
  forceSensitive?: boolean;
  forcedStructure?: FamilyStructureType;
}

export function generateFamilyBackgroundSeed(
  catalog: GameCatalog,
  options: GenerateFamilySeedOptions,
  rng: () => number = Math.random
): FamilyBackgroundSeed {
  const era: EraData | undefined =
    catalog.eras.find((e) => e.id === options.eraId) ?? catalog.eras[0];
  const species =
    era?.speciesPool.find((s) => s.id === options.speciesId) ?? era?.speciesPool[0];
  const speciesName = species?.name ?? 'Human';
  const faction =
    catalog.factions.find((f) => f.id === options.factionId) ?? catalog.factions[0];
  const originId: CharacterOriginId = options.originId ?? 'core_aristocrat';

  const originLabelMap: Record<CharacterOriginId, string> = {
    core_aristocrat: 'Core World Aristocrat',
    outer_rim_scrapper: 'Outer Rim Scrapper',
    academy_prodigy: 'Sector Academy Prodigy',
    syndicate_urchin: 'Lower-Level Urchin',
    mandalorian_foundling: 'Clan Foundling',
    temple_pilgrim: 'Kyber Temple Pilgrim',
  };

  const structure: FamilyStructureType =
    options.forcedStructure ?? pickWeightedStructure(originId, rng);

  const surname = extractSurnameToken(options.characterName || 'Kaelen Vey');
  const oppPool = OCCUPATIONS_BY_ORIGIN[originId] ?? OCCUPATIONS_BY_ORIGIN.core_aristocrat;
  const occ1 = oppPool[Math.floor(rng() * oppPool.length)] ?? oppPool[0];
  const occ2 =
    oppPool[(Math.floor(rng() * oppPool.length) + 1) % oppPool.length] ?? oppPool[0];

  const charAge = Math.max(0, options.startingAge ?? 0);
  const lifespanCap = Math.max(70, species?.lifespanMax ?? 90);
  const ageSpanBase = Math.min(Math.floor(lifespanCap * 0.34), 24 + Math.floor(rng() * 14));
  const p1Age = Math.min(lifespanCap - 6, charAge + ageSpanBase);
  const p2Age = Math.min(lifespanCap - 6, charAge + ageSpanBase + Math.floor(rng() * 6) - 2);

  const shareFamilySurname = structure !== 'adoptive_guardians';
  const firstParentName = generateRandomCitizenName(options.characterName, rng, {
    speciesId: options.speciesId,
    factionId: options.factionId,
    eraId: options.eraId,
    style: 'species_era',
    surnameOverride: shareFamilySurname ? surname : undefined,
  });
  const secondParentName = generateRandomCitizenName(firstParentName, rng, {
    speciesId: options.speciesId,
    factionId: options.factionId,
    eraId: options.eraId,
    style: 'species_era',
    surnameOverride: shareFamilySurname ? surname : undefined,
  });

  const occ1Title = formatEraCareerFlavor(options.eraId, occ1.title);
  const occ2Title = formatEraCareerFlavor(options.eraId, occ2.title);

  const parents: PreGameParentDraft[] = [];

  if (structure === 'two_parents') {
    parents.push({
      id: `parent_1_${Math.floor(rng() * 100000)}`,
      name: firstParentName,
      roleLabel: 'Mother',
      relationshipRole: 'Parent',
      speciesId: options.speciesId,
      speciesName,
      occupation: occ1Title,
      careerTier: occ1.tier,
      age: p1Age,
      alive: true,
      startingAffinity: 76 + Math.floor(rng() * 18),
      loreBio: `${firstParentName} ${occ1.bioClause} on ${options.homeworld}.`,
    });
    parents.push({
      id: `parent_2_${Math.floor(rng() * 100000)}`,
      name: secondParentName,
      roleLabel: 'Father',
      relationshipRole: 'Parent',
      speciesId: options.speciesId,
      speciesName,
      occupation: occ2Title,
      careerTier: occ2.tier,
      age: p2Age,
      alive: true,
      startingAffinity: 74 + Math.floor(rng() * 18),
      loreBio: `${secondParentName} ${occ2.bioClause} across ${options.homeworld} sectors.`,
    });
  } else if (structure === 'single_parent') {
    const motherLeads = rng() < 0.55;
    parents.push({
      id: `parent_1_${Math.floor(rng() * 100000)}`,
      name: firstParentName,
      roleLabel: motherLeads ? 'Mother' : 'Father',
      relationshipRole: 'Parent',
      speciesId: options.speciesId,
      speciesName,
      occupation: occ1Title,
      careerTier: occ1.tier,
      age: p1Age,
      alive: true,
      startingAffinity: 82 + Math.floor(rng() * 14),
      loreBio: `Single-handedly raised the household on ${options.homeworld} and ${occ1.bioClause}.`,
    });
    if (rng() < 0.6) {
      const cause = ORPHAN_CAUSES[Math.floor(rng() * ORPHAN_CAUSES.length)];
      parents.push({
        id: `parent_2_${Math.floor(rng() * 100000)}`,
        name: secondParentName,
        roleLabel: motherLeads ? 'Father' : 'Mother',
        relationshipRole: 'Parent',
        speciesId: options.speciesId,
        speciesName,
        occupation: occ2Title,
        careerTier: occ2.tier,
        age: Math.max(24, p2Age - 4),
        alive: false,
        startingAffinity: 72,
        causeOfDeath: cause,
        loreBio: `${occ2Title} who ${occ2.bioClause} prior to their untimely passing.`,
      });
    }
  } else if (structure === 'adoptive_guardians') {
    const primaryRole = originId === 'mandalorian_foundling' ? 'Adoptive Parent' : 'Guardian';
    parents.push({
      id: `guardian_1_${Math.floor(rng() * 100000)}`,
      name: firstParentName,
      roleLabel: primaryRole,
      relationshipRole: 'Guardian',
      speciesId: options.speciesId,
      speciesName,
      occupation: occ1Title,
      careerTier: occ1.tier,
      age: p1Age,
      alive: true,
      startingAffinity: 78 + Math.floor(rng() * 15),
      loreBio: `Sworn mentor and ${occ1Title.toLowerCase()} who sheltered the foundling on ${options.homeworld}.`,
    });
    if (rng() < 0.5) {
      parents.push({
        id: `guardian_2_${Math.floor(rng() * 100000)}`,
        name: secondParentName,
        roleLabel: primaryRole,
        relationshipRole: 'Guardian',
        speciesId: options.speciesId,
        speciesName,
        occupation: occ2Title,
        careerTier: occ2.tier,
        age: p2Age,
        alive: true,
        startingAffinity: 72 + Math.floor(rng() * 15),
        loreBio: `${occ2Title} who ${occ2.bioClause} alongside the clan enclave.`,
      });
    }
  } else {
    // Orphan background: retains memorial parents for rich lore & genealogy
    const cause1 = ORPHAN_CAUSES[Math.floor(rng() * ORPHAN_CAUSES.length)];
    parents.push({
      id: `parent_mem_1_${Math.floor(rng() * 100000)}`,
      name: firstParentName,
      roleLabel: 'Mother',
      relationshipRole: 'Parent',
      speciesId: options.speciesId,
      speciesName,
      occupation: occ1Title,
      careerTier: occ1.tier,
      age: Math.max(24, p1Age - 5),
      alive: false,
      startingAffinity: 75,
      causeOfDeath: cause1,
      loreBio: `Remembered on ${options.homeworld} as a resilient ${occ1Title.toLowerCase()}.`,
    });
    parents.push({
      id: `parent_mem_2_${Math.floor(rng() * 100000)}`,
      name: secondParentName,
      roleLabel: 'Father',
      relationshipRole: 'Parent',
      speciesId: options.speciesId,
      speciesName,
      occupation: occ2Title,
      careerTier: occ2.tier,
      age: Math.max(24, p2Age - 5),
      alive: false,
      startingAffinity: 75,
      causeOfDeath: cause1,
      loreBio: `Left behind hard-earned spacer instincts before ${cause1.toLowerCase()}.`,
    });
  }

  const familyPrologue = rebuildFamilyPrologue(
    { structure, parents },
    {
      characterName: options.characterName || 'Kaelen Vey',
      homeworld: options.homeworld,
      eraName: era?.name ?? 'Galactic Era',
      factionName: faction?.name ?? 'Galactic Citizens',
      originName: originLabelMap[originId],
    }
  );

  return {
    structure,
    structureLabel: STRUCTURE_LABELS[structure],
    parents,
    familyPrologue,
  };
}
