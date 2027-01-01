import {validChildMortality} from '../childMortality';
import {canonicalReplayOptions,finishReplayStart} from '../replay/setup';
import {replaySeeded,uniqueReplayOwner} from '../replay/model';
import {tickReplayProgress} from '../replay/progress';
import { captureMilestoneArchive } from '../chronicle/milestoneArchive';
import { createEmptyAnnualApLedger, syncYearlyApCapacity } from '../actionPoints';
import { opening } from '../regions';
import { activateWorld } from '../livingWorld';
import { ensureLivingGalaxy5 } from '../livingGalaxy/initialState';
import { createInitialStoryEngineState } from '../storyEngine';
import { ensureElectionState } from '../elections';
import {
  ensureWorldStoryState,
  formatWorldLandmarkProse,
  getHomeworldRootTrait,
} from '../worldStoryEngine';
import {
  createInitialDeepLifeState,
  createScenarioInitialProgress,
  getScenarioById,
  syncDeepLifeMilestones,
} from '../deepLifeEngine';
import { getWeeklyChallengeByScenarioId } from '../weeklyChallenge';
import { ensureDebtState } from '../creditSinks';
import type {
  CharacterGender,
  CharacterState,
  ChronicleEntry,
  CreateCharacterOptions,
  GameCatalog,
  RelationshipRecord,
} from '../types';
import { generateFamilyBackgroundSeed } from '../familyLore';
import { createInitialGalacticTimelineState } from '../governance/timeline';
import { getHeirloomById } from '../expandedSystems';
import {
  ATTRIBUTE_HARD_MAX,
  enforceAttributeHardCaps,
  formatStatProfileSummary,
  rollStatGrowthProfile,
} from '../statGrowth';
import { getOriginTraitById, resolveOriginEraFlavor } from '../origins';
import { pickSiegeCandidatePlanet } from '../sandbox/sieges';
import { seedInitialHoloNetNews } from '../holoNetNews';
import {
  ADULT_AGE,
  SAVE_SCHEMA_VERSION,
  clamp,
  clampStartYearForEra,
  emptyMinigameStats,
  extractDynastySurname,
  formatGalacticYear,
  getGenderLabel,
  makeLogId,
  normalizeCharacterGender,
} from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import { getActiveFactionsForEra, getEraById, resolveHomeworldPlanet } from '../catalogIndex';
import { getRequiredPlanetsForJob } from './employment';
import { startingServiceFaction, syncServicePosting } from '../serviceObligations';
import { applyActiveLegacyPerksToNewLife } from './legacyScorecard';

// Primitives, catalog indices, and validation live in ./enginePrimitives and ./catalogIndex.
export function createCharacter(
  catalog: GameCatalog,
  options: CreateCharacterOptions,
  rng: RngFn = Math.random
): CharacterState {
  const replay=canonicalReplayOptions(options);
  if(replay){options=replay.options;rng=replaySeeded(replay.launch.seed);}
  if(options.sandboxRules?.childMortality!==undefined&&!validChildMortality(options.sandboxRules.childMortality))throw Error('Choose a valid child mortality setting.');
  const launchScenario=options.scenarioId?getScenarioById(options.scenarioId):null;
  if(launchScenario&&!options.sandboxRules?.difficulty)options={...options,sandboxRules:{...options.sandboxRules,difficulty:launchScenario.difficulty==='Hard'?'hard':'standard'}};
  const era = getEraById(catalog, options.eraId) ?? catalog.eras[0];
  if (!era) {
    throw new Error('Catalog must define at least one era.');
  }

  const origin = options.originId ? getOriginTraitById(options.originId) : null;
  const heirloom = options.heirloomId ? getHeirloomById(options.heirloomId) : null;

  const species =
    era.speciesPool.find((s) => s.id === options.speciesId) ??
    era.speciesPool[Math.floor(rng() * era.speciesPool.length)] ??
    era.speciesPool[0];

  const validFactions = getActiveFactionsForEra(catalog, era.id);
  const startingFaction =
    validFactions.find((f) => f.id === startingServiceFaction(era.id,species.id,options.factionId??era.defaultFactionId)) ??
    validFactions.find((f) => f.id === era.defaultFactionId) ??
    validFactions[0];

  const requestedHomeworld = options.homeworld?.trim();
  const matchedPoolHomeworld = requestedHomeworld
    ? species.homeworlds.find((w) => w.toLowerCase() === requestedHomeworld.toLowerCase())
    : undefined;

  let factionHubHomeworld: string | undefined;
  if (!requestedHomeworld && startingFaction.id !== 'independent_civilian') {
    const facEntryJobs = (catalog.jobs ?? [])
      .filter(
        (j) =>
          j.era.includes(era.id) &&
          j.faction === startingFaction.id &&
          j.rankTier <= 2
      )
      .sort((a, b) => a.rankTier - b.rankTier);
    if (facEntryJobs.length > 0) {
      const hasAnyPlanetFreeEntry = facEntryJobs.some(
        (j) => getRequiredPlanetsForJob(j, catalog).length === 0
      );
      if (!hasAnyPlanetFreeEntry) {
        const hubPlanets = getRequiredPlanetsForJob(facEntryJobs[0], catalog);
        if (hubPlanets.length > 0) {
          factionHubHomeworld = hubPlanets[0].name;
        }
      }
    }
  }

  const homeworld =
    matchedPoolHomeworld ??
    (requestedHomeworld && resolveHomeworldPlanet(catalog, requestedHomeworld)
      ? resolveHomeworldPlanet(catalog, requestedHomeworld)!.name
      : undefined) ??
    factionHubHomeworld ??
    species.homeworlds[Math.floor(rng() * species.homeworlds.length)] ??
    species.homeworlds[0];

  const forceSensitive =
    typeof options.forceSensitive === 'boolean'
      ? options.forceSensitive
      : rng() < 0.22 + species.forceAffinityBonus + (origin?.forceAffinityBonus ?? 0);

  // Only a verified canonical replay definition can use its authored adult age.
  const startingAge = replay ? replay.template.startingAge : clamp(options.startingAge ?? 0, 0, 30);
  const isChild = startingAge < ADULT_AGE;
  // Optional legacy scenarios may supply their final opening age after base
  // construction. Keep prose and household dates truthful to that age.
  const openingAge = launchScenario&&options.startingAge===undefined&&!replay?launchScenario.startingAge:startingAge;
  const naturalBirth = openingAge===0;

  const rollStat = (base: number, mod = 0) =>
    clamp(base + Math.floor(rng() * 14) - 4 + mod, 6, 95);

  const stats = {
    health: clamp(
      86 +
        Math.floor(rng() * 12) +
        (species.statModifiers.health ?? 0) +
        (origin?.statBonuses.health ?? 0) +
        (heirloom?.statBonuses.health ?? 0),
      60,
      ATTRIBUTE_HARD_MAX
    ),
    morale: clamp(
      76 + Math.floor(rng() * 16) + (origin?.statBonuses.morale ?? 0),
      50,
      ATTRIBUTE_HARD_MAX
    ),
    intellect: rollStat(
      isChild ? 12 : 26,
      (species.statModifiers.intellect ?? 0) +
        (origin?.statBonuses.intellect ?? 0) +
        (heirloom?.statBonuses.intellect ?? 0)
    ),
    combat: rollStat(
      isChild ? 10 : 24,
      (species.statModifiers.combat ?? 0) +
        (origin?.statBonuses.combat ?? 0) +
        (heirloom?.statBonuses.combat ?? 0)
    ),
    charisma: rollStat(
      isChild ? 14 : 26,
      (species.statModifiers.charisma ?? 0) +
        (origin?.statBonuses.charisma ?? 0) +
        (heirloom?.statBonuses.charisma ?? 0)
    ),
  };

  const activeFactionIdSet = new Set(validFactions.map((f) => f.id));
  const factionRep: Record<string, number> = {};
  for (const fac of catalog.factions) {
    let baseRep = fac.startingRep;
    if (fac.id === startingFaction.id) {
      baseRep = Math.max(baseRep, 25) + (heirloom?.startingRepBonus ?? 0);
    } else if (startingFaction.rivals.includes(fac.id)) {
      baseRep = Math.min(baseRep, -25);
    }
    // Apply data-driven origin starting reputation deltas strictly for factions active in the selected era
    if (origin && activeFactionIdSet.has(fac.id)) {
      const originRepDelta = origin.startingRepDeltas?.[fac.id] ?? 0;
      if (originRepDelta !== 0) {
        baseRep += originRepDelta;
      }
    }
    factionRep[fac.id] = clamp(baseRep, -100, 100);
  }

  const startCredits =
    (isChild ? 0 : 1600 + Math.floor(rng() * 800)) +
    (origin?.startingCreditsBonus ?? 0) +
    (heirloom?.startingCreditsBonus ?? 0);
  const starterAsset = catalog.life.assets.find((a) => a.price === 0);
  const charName = options.name.trim() || 'Kaelen Vey';
  const charGender: CharacterGender = normalizeCharacterGender(options.gender ?? 'male');
  const genderLabel = getGenderLabel(charGender);
  const startYear = clampStartYearForEra(era, options.startingYear);

  const originEraFlavor = origin ? resolveOriginEraFlavor(origin, era.id) : '';
  const originClause = origin
    ? ` Background: ${origin.name} — ${originEraFlavor} (${origin.summary}).`
    : '';
  const heirloomClause = heirloom ? ` Dynasty Heirloom: ${heirloom.name} (${heirloom.summary}).` : '';

  const matchedHomePlanet = resolveHomeworldPlanet(catalog, homeworld);
  const birthPlanetId = matchedHomePlanet?.id ?? catalog.planets[0]?.id ?? 'coruscant';
  const currentPlanetId = birthPlanetId;

  const familySeed =
    options.familySeed ??
    generateFamilyBackgroundSeed(
      catalog,
      {
        characterName: charName,
        eraId: era.id,
        speciesId: species.id,
        homeworld,
        factionId: startingFaction.id,
        originId: origin?.id,
        startingAge:openingAge,
        forceSensitive,
      },
      rng
    );

  const initialParentRelationships: RelationshipRecord[] = familySeed.parents.map((p) => ({
    id: p.id,
    name: p.name,
    role: p.relationshipRole,
    relationTitle: p.roleLabel,
    gender:
      p.roleLabel === 'Mother'
        ? 'female'
        : p.roleLabel === 'Father'
          ? 'male'
          : 'non-binary',
    species: p.speciesName || species.name,
    speciesId: p.speciesId || species.id,
    affinity: clamp(p.startingAffinity, 0, 100),
    age: p.age,
    occupation: p.occupation,
    careerTier: p.careerTier,
    loreBio: p.loreBio,
    alive: p.alive,
    deceasedYear: p.alive ? undefined : startYear - Math.min(2,openingAge),
    causeOfDeath: p.causeOfDeath,
    birthPlanetId,
    birthHomeworld: homeworld,
    ...(isChild&&p.alive?{currentPlanetId:birthPlanetId,currentHomeworld:homeworld}:{}),
  }));

  const initialChronicle: ChronicleEntry[] = [
    {
      id: makeLogId('birth', startYear, openingAge, 1),
      year: startYear,
      age: openingAge,
      type: 'milestone',
      title: naturalBirth ? `Born on ${homeworld}` : `Chronicle Opened — ${era.name}`,
      body: naturalBirth
        ? `${familySeed.familyPrologue} ${charName}, a newborn ${genderLabel.toLowerCase()} ${species.name}, enters the galaxy on ${homeworld} during ${era.name} (${formatGalacticYear(startYear)}).${originClause}${heirloomClause}${
            forceSensitive
              ? ' Even in infancy, a quiet resonance in the Force lingers around your crib.'
              : ''
          }`
        : `${familySeed.familyPrologue} ${charName}, a ${genderLabel.toLowerCase()} ${species.name} from ${homeworld}, opens the chronicle at age ${openingAge} in ${formatGalacticYear(startYear)}.${openingAge>=ADULT_AGE?` Initial affiliation: ${startingFaction.name}.`:''}${originClause}${heirloomClause}${
            forceSensitive
              ? ' An unmistakable resonance in the Force hums quietly beneath your instincts.'
              : ''
          }`,
    },
  ];

  const triggeredMilestones: string[] = [];
  for (const ms of era.galacticMilestones) {
    if (ms.year < startYear) {
      triggeredMilestones.push(`${era.id}:${ms.year}`);
    } else if (ms.year === startYear) {
      triggeredMilestones.push(`${era.id}:${ms.year}`);
      initialChronicle.unshift({
        id: makeLogId('ms', startYear, openingAge, 2),
        year: startYear,
        age: openingAge,
        type: 'milestone',
        title: ms.title,
        body: ms.description,
      });
    }
  }

  // Mark transitions that already happened on or before the starting year as already passed
  const triggeredTransitions = catalog.transitions
    .filter((t) => t.trigger_year <= startYear)
    .map((t) => t.id);

  const initialAlignment =
    startingFaction.alignment === 'dark'
      ? -15
      : startingFaction.alignment === 'light' || startingFaction.alignment === 'rebellion'
        ? 15
        : 0;

  const identityRoll=Math.floor(rng()*10000);
  const charId = replay?uniqueReplayOwner():`char_${Date.now()}_${identityRoll}`;
  const initialForceLevel = forceSensitive
    ? clamp(
        (isChild ? 12 + Math.floor(rng() * 10) : 24 + Math.floor(rng() * 12)) +
          (heirloom?.statBonuses.forceLevel ?? 0),
        0,
        100
      )
    : 0;

  const statProfile = rollStatGrowthProfile({
    species,
    origin,
    homePlanet: matchedHomePlanet ?? null,
    heirloom: heirloom ?? null,
    forceSensitive,
    rng,
  });

  const cappedStats = {
    ...stats,
    intellect: Math.min(stats.intellect, statProfile.caps.intellect),
    combat: Math.min(stats.combat, statProfile.caps.combat),
    charisma: Math.min(stats.charisma, statProfile.caps.charisma),
  };
  const cappedForceLevel = forceSensitive
    ? Math.min(initialForceLevel, statProfile.caps.forceLevel)
    : 0;

  const birthIndex = initialChronicle.findIndex((entry) => entry.id.startsWith('birth_'));
  const targetChronicleIdx = birthIndex >= 0 ? birthIndex : initialChronicle.length - 1;
  if (targetChronicleIdx >= 0) {
    initialChronicle[targetChronicleIdx] = {
      ...initialChronicle[targetChronicleIdx],
      body: `${initialChronicle[targetChronicleIdx].body} Innate Aptitude: ${formatStatProfileSummary(statProfile, forceSensitive)}.`,
    };
  }

  const baseCharacter: CharacterState = {
    version: SAVE_SCHEMA_VERSION,
    id: charId,
    name: charName,
    gender: charGender,
    speciesId: species.id,
    speciesName: species.name,
    homeworld,
    birthPlanetId,
    currentPlanetId,
    eraId: era.id,
    currentYear: startYear,
    age: startingAge,
    activeTempEvent: null,
    pendingPromotionOffer: null,
    lifespanMin: species.lifespanMin,
    lifespanMax: species.lifespanMax,
    alive: true,
    causeOfDeath: null,
    factionId: startingFaction.id,
    factionRep,
    stats: cappedStats,
    statProfile,
    statProgress: {},
    annualStatGains: {},
    credits: startCredits,
    peakCredits: Math.max(startCredits, 0),
    forceSensitive,
    forceLevel: cappedForceLevel,
    forceAlignment: forceSensitive ? initialAlignment : 0,
    learnedForcePowerIds: [],
    currentJobId: null,
    yearsInCurrentJob: 0,
    highestRankTier: 1,
    retirement: null,
    careerHistory: [],
    ownedAssetIds: starterAsset ? [starterAsset.id] : [],
    ownedStarshipIds: [],
    completedEducationIds: [],
    activeEducation: null,
    ownedPets: [],
    portfolio: {},
    marketPrices: {},
    ownedEndgameProjectIds: [],
    unlockedRibbonIds: [],
    crimeNotoriety: 0,
    prisonGang: null,
    memoirsPublished: false,
    originId: origin?.id,
    originName: origin?.name,
    minigameStats: emptyMinigameStats(),
    promotionMerit: heirloom?.startingMeritBonus ?? 0,
    unlockedMilestoneIds: [],
    ownedUniqueGear: [],
    relationships: initialParentRelationships,
    actionsRemaining: 3,
    maxActionsPerYear: 3,
    annualApLedger: createEmptyAnnualApLedger(),
    triggeredUniqueEvents: [],
    triggeredMilestones,
    triggeredTransitions,
    pendingTransitionId: null,
    pendingCareerMilestoneId: null,
    pendingEventId: null,
    prison: null,
    criminalRecord: 0,
    politicalCorruption: 0,
    politicalPromotionBoost: 0,
    galactic_heat: 0,
    activities_this_year: {},
    generation: 1,
    dynastyName: extractDynastySurname(charName),
    parentSummary: null,
    familyPrologue: familySeed.familyPrologue,
    familyStructure: familySeed.structure,
    galacticState: createInitialGalacticTimelineState(era.id, catalog),
    rivals: [],
    shipCrew: [],
    activeStoryArcs: [],
    completedStoryArcIds: [],
    heirloomId: heirloom?.id ?? null,
    mentorship: {
      activeMaster: null,
      completedMasterIds: [],
      apprentice: null,
      capBreakthroughs: {},
    },
    tradeManifest: {
      cargo: {},
      avgCost: {},
      totalProfitEarned: 0,
      smugglingRunsCompleted: 0,
    },
    stronghold: null,
    loadout: {
      ownedItemIds: [],
      equippedBySlot: {},
    },
    shipUpgradesByShipId: {},
    activeSieges: (() => {
      const seedState = {
        eraId: era.id,
        currentYear: startYear,
        factionId: startingFaction.id,
        activeSieges: [],
        galacticState: { planetControlOverrides: {} },
      } as unknown as CharacterState;
      const initialSiege = pickSiegeCandidatePlanet(seedState, catalog, rng);
      return initialSiege ? [initialSiege] : [];
    })(),
    parentEntryId: null,
    electionState: ensureElectionState({}),
    debtState: ensureDebtState({}),
    holoNetNews: seedInitialHoloNetNews(era.id, startYear, catalog, rng),
    chronicle: initialChronicle,
  };

  const hydratedWorldStory = ensureWorldStoryState(baseCharacter, catalog);
  const homeRoot = getHomeworldRootTrait({ ...baseCharacter, worldStory: hydratedWorldStory }, catalog);
  const rootBonuses = homeRoot.trait.bonuses;
  const birthWorldLine = formatWorldLandmarkProse(
    { ...baseCharacter, worldStory: hydratedWorldStory },
    catalog,
    naturalBirth?'birth':'living'
  );
  const enrichedChronicle = baseCharacter.chronicle.map((entry, idx) =>
    idx === targetChronicleIdx
      ? { ...entry, body: `${entry.body} ${birthWorldLine}` }
      : entry
  );

  const scenarioDef = options.scenarioId ? getScenarioById(options.scenarioId) : null;
  const scenarioBonuses = scenarioDef?.statBonuses ?? {};
  const sandboxForceLocked = options.sandboxRules?.forceLock;
  const resolvedForceSensitive =
    sandboxForceLocked === 'always'
      ? true
      : sandboxForceLocked === 'never'
        ? false
        : baseCharacter.forceSensitive;
  const resolvedCredits =
    options.sandboxRules?.startingCreditsOverride !== undefined &&
    options.sandboxRules.startingCreditsOverride > 0
      ? options.sandboxRules.startingCreditsOverride
      : scenarioDef
        ? Math.max(baseCharacter.credits, scenarioDef.startingCredits)
        : baseCharacter.credits;

  const weeklyMeta = options.scenarioId
    ? getWeeklyChallengeByScenarioId(options.scenarioId, catalog)
    : null;
  const weeklyRepBonus = weeklyMeta
    ? weeklyMeta.mutators.reduce((sum, m) => sum + (m.startingRepBonus ?? 0), 0)
    : 0;
  const weeklyHeatBonus = weeklyMeta
    ? weeklyMeta.mutators.reduce((sum, m) => sum + (m.startingHeatDelta ?? 0), 0)
    : 0;
  const resolvedFactionRep =
    weeklyRepBonus !== 0
      ? {
          ...baseCharacter.factionRep,
          [baseCharacter.factionId]: clamp(
            (baseCharacter.factionRep[baseCharacter.factionId] ?? 0) + weeklyRepBonus,
            -100,
            100
          ),
        }
      : baseCharacter.factionRep;

  const createdCharacter: CharacterState = {
    ...baseCharacter,
    age: scenarioDef && options.startingAge === undefined ? scenarioDef.startingAge : baseCharacter.age,
    credits: resolvedCredits,
    peakCredits: Math.max(baseCharacter.peakCredits, resolvedCredits),
    factionRep: resolvedFactionRep,
    galactic_heat: clamp(baseCharacter.galactic_heat + weeklyHeatBonus, 0, 100),
    forceSensitive: resolvedForceSensitive,
    stats: {
      ...baseCharacter.stats,
      health: clamp(baseCharacter.stats.health + (scenarioBonuses.health ?? 0), 0, 100),
      intellect: clamp(baseCharacter.stats.intellect + (rootBonuses.intellect ?? 0) + (scenarioBonuses.intellect ?? 0), 0, 100),
      combat: clamp(baseCharacter.stats.combat + (rootBonuses.combat ?? 0) + (scenarioBonuses.combat ?? 0), 0, 100),
      charisma: clamp(baseCharacter.stats.charisma + (rootBonuses.charisma ?? 0) + (scenarioBonuses.charisma ?? 0), 0, 100),
      morale: clamp(baseCharacter.stats.morale + (rootBonuses.morale ?? 0) + (scenarioBonuses.morale ?? 0), 0, 100),
    },
    forceLevel: resolvedForceSensitive
      ? clamp(Math.max(12, baseCharacter.forceLevel) + (rootBonuses.forceLevel ?? 0), 0, 100)
      : 0,
    worldStory: hydratedWorldStory,
    deepLife: createInitialDeepLifeState(species.id),
    sandboxRules: options.sandboxRules,
    replay: replay?{...replay.launch,owner:baseCharacter.id,route:baseCharacter.id,version:2,launchSeed:replay.launch.seed,mode:'active',startedAge:baseCharacter.age,startedYear:baseCharacter.currentYear,completedGoalIds:[]}:undefined,
    activeScenario: options.scenarioId ? createScenarioInitialProgress(options.scenarioId) : null,
    chronicle: enrichedChronicle,
    storyEngine: createInitialStoryEngineState(baseCharacter),
  };

  const fresh = syncYearlyApCapacity(
    syncDeepLifeMilestones(enforceAttributeHardCaps(syncServicePosting(createdCharacter,catalog,true))), catalog, { refillOnIncrease: true }
  );
  const player = options.livingGalaxy ? activateWorld(fresh) : fresh;
  const withWinds = catalog.planets.length ? { ...player, winds: opening(player, catalog, true) } : player;
  const withLg5 = { ...withWinds, livingGalaxy5: ensureLivingGalaxy5(withWinds, catalog, rng) };
  const ready = replay?finishReplayStart(withLg5,catalog,replay.template,rng):applyActiveLegacyPerksToNewLife(withLg5);
  return captureMilestoneArchive(tickReplayProgress(ready));
}
