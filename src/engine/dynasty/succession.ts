import {estateBalanceDisclosure} from './estateBalance';
import {knownPropertyPlanet,usablePropertyRecords,restoreRealEstateState} from '../propertyIntegrity';
import { inheritRegionalLedger } from '../regionalLedger';
import {successorReplay,isReplayLife,uniqueReplayOwner} from '../replay/model';
import { inheritCareerArcs } from '../careerArcs';
import { captureMilestoneArchive } from '../chronicle/milestoneArchive';
import { inheritUnwritten } from '../unwritten';
import { inheritSocialGalaxy } from '../people/network';
import { inheritDirector } from '../storyDirector';
import { inheritStorySaga } from '../lifeSaga/inherit';
import { inheritLifePath } from '../lifePath';
import { inheritLine } from '../infiniteLives';
import { inheritAncestralEchoesForHeir } from '../ancestralEchoes';
import { inheritCanonDivergencesForHeir } from '../canonDivergence';
import { getActiveFactionsForEra, getEraById, getPlanetById,normalizeHomeworldSlug } from '../catalogIndex';
import { buildInheritedChronicleSystemsForChild } from '../chronicleSystems';
import { archiveCloseTiesForHeir } from '../closeTies';
import { ensureDebtState } from '../creditSinks';
import { inheritDestinies } from '../destinies';
import { inheritDiplomaticSummitsForHeir } from '../diplomaticSummit';
import { inheritDivergenceEngineForHeir } from '../divergenceEngine';
import { buildInheritedHolocronAndDroidsForChild } from '../droidsVenuesHolocrons';
import { ensureElectionState } from '../elections';
import {
  ADULT_AGE,
  CHARACTER_GENDERS,
  clamp,
  emptyMinigameStats,
  extractDynastySurname,
  formatGalacticYear,
  getGenderPronouns,
  getPlayableChildren,
  makeLogId,
  normalizeCharacterGender,
  SAVE_SCHEMA_VERSION,
  type RngFn,
} from '../enginePrimitives';
import { getHeirloomById } from '../expandedSystems';
import { inheritSector } from '../farshore';
import { inheritForgeAssetsForHeir } from '../forgeAndShowdowns';
import { ensureFrontierState } from '../frontier/state';
import { getSupremacyThronePerks,getSupremacyTrackProfile } from '../governance/supremacy';
import {classifyCareerAuthorityTrack} from '../governance/authority';
import {findJobInStateOrCatalog} from '../governance/registry';
import { inheritHorizons } from '../horizonAtlas';
import { inheritSettlements } from '../settlements';
import { inheritHouse } from '../bloodlines';
import { inheritHome } from '../homecoming';
import { inheritTycoonEmpireForHeir } from '../simulation/tycoonEmpire';
import { inheritBusinessEmpireForHeir } from '../businessEmpire';
import { ensureGalacticCrisesState } from '../galacticCrises';
import { inheritGalacticMarketForHeir } from '../galacticMarket';
import { buildInheritedSystems2To7ForChild } from '../operations/annualOperations';
import { getHoloNetNewsHistory } from '../holoNetNews';
import { inheritLegacyInstitutionForHeir } from '../legacyInstitutionEngine';
import { inheritLegends } from '../legends';
import { inheritMail } from '../letters';
import { inheritLivingCompanionsForHeir } from '../livingCompanions';
import { inheritLivingGalaxy5ForHeir } from '../livingGalaxy/legacy';
import { inheritWorld } from '../livingWorld';
import { createDefaultMilitaryCombatState } from '../military/rules';
import { inheritedWinds } from '../regions';
import { inheritSagaExpansionForHeir } from '../saga/chapters';
import { syncDynastyFamilyTree } from '../saga/state';
import { inheritDynastyLegacyForHeir } from '../dynastyLegacy';
import { LOADOUT_CATALOG } from '../sandbox/loadouts';
import { inheritShadowRivalsForHeir } from '../shadowGalaxyRivals';
import { formatStatProfileSummary, rollStatGrowthProfile } from '../statGrowth';
import {
  createInitialStoryEngineState,
  recordLivingMemory,
} from '../storyEngine';
import type {
  CharacterGender,
  CharacterState,
  ChronicleEntry,
  ContinueAsChildResult,
  GameCatalog,
  HousingTierId,
  PortfolioHolding,
  RelationshipRecord,
} from '../types';
import { inheritUnderworldNetworkForHeir } from '../underworldSmuggling';
import { ensureWorldStoryState,inheritWorldStoryForHeir } from '../worldStoryEngine';
import {
  reconcileWillDirectives,
  getOrderedDistributionChildIds,
  distributeEstateItems,
  calculateChildInheritance,
  companySuccession, consortiumSuccession, successionChildSpecies,
} from './estate';

/**
 * Transitions active gameplay to one of the character's children, preserving galactic era,
 * exact current year, planetary home, triggered historical transitions, family tree links,
 * and dynasty inheritance.
 */
export function continueAsChild(
  parentState: CharacterState,
  childId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): ContinueAsChildResult {
  const children = getPlayableChildren(parentState);
  const child = children.find((c) => c.id === childId);
  if (!child) {
    return {
      state: parentState,
      success: false,
      message: 'Selected child was not found in this character’s family.',
      inheritedCredits: 0,
    };
  }

  const era = getEraById(catalog, parentState.eraId) ?? catalog.eras[0];
  const species = successionChildSpecies(parentState, child, catalog);

  const validFactions = getActiveFactionsForEra(catalog, era.id);
  const inheritedFaction =
    validFactions.find((f) => f.id === parentState.factionId) ??
    validFactions.find((f) => f.id === era.defaultFactionId) ??
    validFactions[0];

  const childAge = Math.max(0, child.age ?? 0);
  if (childAge >= species.lifespanMax) {
    return {state:parentState,success:false,message:'This child has already reached the end of their species’ lifespan.',inheritedCredits:0};
  }
  const isYouth = childAge < ADULT_AGE;
  const isPosthumous = !parentState.alive;
  const inheritance = calculateChildInheritance(parentState, isPosthumous, child.id);
  const reconciledWill = reconcileWillDirectives(parentState);

  const upbringingEcho = (parentVal: number) => Math.round((parentVal - 50) * 0.12);
  const ageMaturityBoost = Math.min(20, Math.floor(childAge * 1.1));
  const rollInheritedStat = (base: number, parentVal: number, speciesMod = 0) =>
    clamp(
      base + ageMaturityBoost + upbringingEcho(parentVal) + Math.floor(rng() * 12) - 4 + speciesMod,
      10,
      92
    );

  const stats = {
    health: clamp(86 + Math.floor(rng() * 12) + (species.statModifiers.health ?? 0), 65, 100),
    morale: clamp((isPosthumous ? 62 : 78) + Math.floor(rng() * 14), 45, 100),
    intellect: rollInheritedStat(
      isYouth ? 14 : 24,
      parentState.stats.intellect,
      species.statModifiers.intellect
    ),
    combat: rollInheritedStat(
      isYouth ? 10 : 22,
      parentState.stats.combat,
      species.statModifiers.combat
    ),
    charisma: rollInheritedStat(
      isYouth ? 16 : 24,
      parentState.stats.charisma,
      species.statModifiers.charisma
    ),
  };

  const factionRep: Record<string, number> = {};
  for (const fac of catalog.factions) {
    const parentStanding = parentState.factionRep[fac.id] ?? fac.startingRep;
    const echo = Math.round(parentStanding * 0.25);
    let baseRep = fac.startingRep + clamp(echo, -20, 25);
    if (fac.id === inheritedFaction.id) {
      baseRep = Math.max(baseRep, 20);
    } else if (inheritedFaction.rivals.includes(fac.id)) {
      baseRep = Math.min(baseRep, -15);
    }
    factionRep[fac.id] = clamp(baseRep, -100, 100);
  }

  const childForceSensitive =
    typeof child.forceSensitive === 'boolean'
      ? child.forceSensitive
      : rng() < (parentState.forceSensitive ? 0.55 : 0.22 + species.forceAffinityBonus);

  const childForceLevel = childForceSensitive
    ? clamp((isYouth ? 14 : 24) + Math.floor(rng() * 12), 10, 45)
    : 0;

  const childRelationships: RelationshipRecord[] = [];
  if (parentState.alive) {
    const parentPronouns = getGenderPronouns(parentState.gender);
    childRelationships.push({
      id: `parent_${parentState.id}`,
      name: parentState.name,
      role: 'Parent',
      relationTitle: parentPronouns.parentNoun,
      gender: parentState.gender,
      species: parentState.speciesName,
      speciesId: parentState.speciesId,
      affinity: clamp(Math.max(74, child.affinity), 0, 100),
      age: parentState.age,
      alive: true,
      ...(parentState.prison&&parentState.prison.yearsRemaining>0?{detained:true,detentionReason:parentState.prison.crimeReason,
        predecessorDetention:{parentId:parentState.id,handoffYear:parentState.currentYear,releaseYear:parentState.currentYear+parentState.prison.yearsRemaining}}:{}),
      currentPlanetId: parentState.currentPlanetId,
      currentHomeworld: getPlanetById(catalog,parentState.currentPlanetId)?.name,
      occupation: parentState.retirement?.formerJobTitle ?? parentState.careerHistory.findLast(r=>r.endYear===null)?.title,
      forceSensitive: parentState.forceSensitive,
    });
  }
  const coParent = child.coParentId!==undefined
    ? parentState.relationships.find(r=>r.id===child.coParentId)
    : parentState.relationships.find(r => r.role === 'Spouse' || r.role === 'Partner');
  if (coParent) {
    const coParentPronouns = getGenderPronouns(coParent.gender);
    childRelationships.push({
      id: `coparent_${coParent.id}`,
      name: coParent.name,
      role: 'Parent',
      relationTitle: coParentPronouns.parentNoun,
      gender: coParent.gender,
      species: coParent.species,
      speciesId: coParent.speciesId,
      affinity: clamp(Math.max(70, Math.round(coParent.affinity * 0.9)), 0, 100),
      age: coParent.age,
      alive: coParent.alive!==false,
      deceasedYear: coParent.deceasedYear,
      causeOfDeath: coParent.causeOfDeath,
      detained: coParent.detained,
      currentPlanetId: coParent.currentPlanetId,
      currentHomeworld: coParent.currentHomeworld,
      occupation: coParent.occupation,
      forceSensitive: coParent.forceSensitive,
      autonomousLife: coParent.autonomousLife ? {...coParent.autonomousLife, contactId:'coparent_'+coParent.id,invitation:undefined} : undefined,
    });
  }
  for (const sib of children) {
    if (sib.id === child.id) continue;
    childRelationships.push({
      id: `sibling_${sib.id}`,
      name: sib.name,
      role: 'Sibling',
      gender: sib.gender,
      species: sib.species,
      speciesId: sib.speciesId,
      affinity: clamp(68 + Math.floor(rng() * 16), 0, 100),
      age: sib.age,
      forceSensitive: sib.forceSensitive,
      alive: sib.alive!==false,
      detained: sib.detained,
      currentPlanetId: sib.currentPlanetId,
      currentHomeworld: sib.currentHomeworld,
      occupation: sib.occupation,
      autonomousLife: sib.autonomousLife ? {...sib.autonomousLife,contactId:'sibling_'+sib.id,invitation:undefined} : undefined,
    });
  }

  const orderedChildIds = getOrderedDistributionChildIds(children, inheritance.beneficiaryId);
  const splitEqually =
    isPosthumous &&
    (inheritance.directive === 'equal_children' || inheritance.directive === 'spouse_and_heirs');
  const childDistIndex = orderedChildIds.indexOf(child.id);
  const childDistCount = Math.max(1, orderedChildIds.length);
  const totalPropertiesCount =
    inheritance.assetIds.length +
    (inheritance.realEstatePropertyIds?.length ?? 0) +
    (inheritance.venueIds?.length ?? 0);

  const starterAsset = catalog.life.assets.find((a) => a.price === 0);
  const ownedAssetIds = isPosthumous
    ? Array.from(
        new Set([
          ...(starterAsset ? [starterAsset.id] : []),
          ...inheritance.assetIds,
        ])
      )
    : starterAsset
      ? [starterAsset.id]
      : [];

  const inheritedOwnedRealEstate = isPosthumous
    ? usablePropertyRecords(parentState)
        .filter(
          (p) =>
            p.ownership === 'owned' &&
            (inheritance.realEstatePropertyIds ?? []).includes(p.id)
        )
        .map((p) => ({
          ...p,
          installedFurnishings: [...(p.installedFurnishings ?? [])],
        }))
    : [];
  const inheritedQuarantine=isPosthumous&&inheritance.custodian?restoreRealEstateState(parentState.realEstate,parentState.currentYear,parentState.housingTierId)?.quarantinedProperties:undefined;
  const primaryInheritedResidence =
    inheritedOwnedRealEstate.find((p) => p.mode === 'residence') ??
    inheritedOwnedRealEstate[0] ??
    null;
  const inheritedHousingTierId: HousingTierId =
    primaryInheritedResidence?.tier === 4
      ? 'planetary_estate'
      : primaryInheritedResidence?.tier === 3
        ? 'core_spire'
        : primaryInheritedResidence?.tier === 2
          ? 'sector_apartment'
          : 'spacer_berth';

  const inheritedPortfolio: Record<string, PortfolioHolding> = (() => {
    if (!isPosthumous || inheritance.directive === 'galactic_charity') return {};
    const source = parentState.portfolio ?? {};
    if (!splitEqually) {
      return inheritance.custodian ? { ...source } : {};
    }
    const split: Record<string, PortfolioHolding> = {};
    for (const [ticker, holding] of Object.entries(source)) {
      const whole = Math.floor(holding.shares / childDistCount);
      const rem = holding.shares % childDistCount;
      const shareCount =
        whole + (childDistIndex >= 0 && childDistIndex < rem ? 1 : 0);
      if (shareCount > 0) {
        split[ticker] = { shares: shareCount, avgCost: holding.avgCost };
      }
    }
    return split;
  })();

  const highestRank = parentState.careerHistory.reduce(
    (best, cur) => (cur.rankTier > best.rankTier ? cur : best),
    { title: 'Independent Citizen', rankTier: 0 }
  );

  const nextGeneration = (parentState.generation ?? 1) + 1;
  const dynastyName = parentState.dynastyName || extractDynastySurname(parentState.name);

  const inheritanceNotes: string[] = [];
  if (inheritance.creditsShare > 0) {
    inheritanceNotes.push(`${inheritance.creditsShare.toLocaleString()} credits`);
  }
  if ((inheritance.trustBonus ?? 0) > 0) {
    inheritanceNotes.push(`${inheritance.trustBonus!.toLocaleString()} cr Living Testament trust`);
  }
  if (inheritance.starshipIds.length > 0) {
    inheritanceNotes.push(
      `${inheritance.starshipIds.length} family starship${inheritance.starshipIds.length === 1 ? '' : 's'}`
    );
  }
  if (totalPropertiesCount > 0) {
    inheritanceNotes.push(
      `${totalPropertiesCount} estate propert${totalPropertiesCount === 1 ? 'y' : 'ies'}`
    );
  }
  const testamentMotto = parentState.sovereignHorizon?.testament?.motto ?? null;
  const mottoClause = testamentMotto ? ` House Motto: “${testamentMotto}”` : '';
  const inheritanceClause =
    inheritanceNotes.length > 0
      ? ` You inherited ${inheritanceNotes.join(' and ')} from the ${dynastyName} estate.${mottoClause}`
      : mottoClause;

  // A known child birth record and the necessary opening placement are
  // distinct. Missing/conflicting legacy birth fields never become the
  // predecessor's birthplace, current station, or arbitrary first world.
  const namedBirth=child.birthHomeworld?catalog.planets.find(p=>p.name.toLowerCase()===child.birthHomeworld!.trim().toLowerCase()):undefined;
  const namedId=namedBirth?.id??(child.birthHomeworld?normalizeHomeworldSlug(child.birthHomeworld):undefined);
  const actualId=child.birthPlanetId;
  // Canonical static IDs also survive the catalog-less legacy utility path.
  const knownId=(id:string|undefined)=>id&&(getPlanetById(catalog,id)||knownPropertyPlanet(id))?id:undefined;
  const namedKnown=knownId(namedId);
  const childBirthPlanetId=actualId!==undefined?(knownId(actualId)&&(!namedKnown||namedKnown===actualId)?actualId:undefined):namedKnown;
  const childBirthPlanet=getPlanetById(catalog,childBirthPlanetId);
  const childHomeworld=childBirthPlanet?.name??(childBirthPlanetId?child.birthHomeworld??childBirthPlanetId:'Unknown');
  const childActivePlanetId=knownId(child.currentPlanetId)??childBirthPlanetId??knownId(parentState.currentPlanetId)??catalog.planets[0]?.id??parentState.currentPlanetId;
  const childActivePlanet=getPlanetById(catalog,childActivePlanetId);

  const heirloom = parentState.heirloomId ? getHeirloomById(parentState.heirloomId) ?? null : null;
  const rawProfile = rollStatGrowthProfile({
    species,
    origin: null,
    homePlanet: childBirthPlanet ?? null,
    heirloom,
    forceSensitive: childForceSensitive,
    parentProfile: parentState.statProfile ?? null,
    rng,
  });
  const mentorSessions = child.mentorshipPoints ?? 0;
  const mentorCapBonus = Math.min(8, mentorSessions * 2);
  const childStatProfile =
    mentorCapBonus > 0
      ? {
          ...rawProfile,
          caps: {
            intellect: clamp(rawProfile.caps.intellect + mentorCapBonus, 40, 100),
            combat: clamp(rawProfile.caps.combat + mentorCapBonus, 40, 100),
            charisma: clamp(rawProfile.caps.charisma + mentorCapBonus, 40, 100),
            forceLevel:
              rawProfile.caps.forceLevel > 0
                ? clamp(rawProfile.caps.forceLevel + mentorCapBonus, 40, 100)
                : 0,
          },
        }
      : rawProfile;

  const mentorBonus = child.mentorStatBonuses ?? {};
  const cappedChildStats = {
    ...stats,
    intellect: Math.min(stats.intellect + (mentorBonus.intellect ?? 0), childStatProfile.caps.intellect),
    combat: Math.min(stats.combat + (mentorBonus.combat ?? 0), childStatProfile.caps.combat),
    charisma: Math.min(stats.charisma + (mentorBonus.charisma ?? 0), childStatProfile.caps.charisma),
  };
  const cappedChildForceLevel = childForceSensitive
    ? Math.min(childForceLevel + (mentorBonus.forceLevel ?? 0), childStatProfile.caps.forceLevel)
    : 0;

  const parentBestTier = parentState.highestRankTier ?? 1;
  const parentSupremacyPerks = getSupremacyThronePerks(parentState, catalog);
  // Current command ceases at death. An already acknowledged, genuinely earned
  // appointment can still explain a historical heir title without restoring power.
  const earnedTitleSource=parentState.careerHistory.filter(h=>h.source!=='sovereign-scenario'&&h.rankTier>=15&&h.rankTier<=(parentState.acknowledgedSupremacyTier??0)).sort((a,b)=>b.rankTier-a.rankTier)[0];
  const earnedTitleJob=earnedTitleSource?findJobInStateOrCatalog(parentState,catalog,earnedTitleSource.jobId):undefined;
  const historicalTrack=earnedTitleJob&&earnedTitleJob.rankTier===earnedTitleSource?.rankTier&&earnedTitleJob.faction===earnedTitleSource.factionId
    ?getSupremacyTrackProfile(classifyCareerAuthorityTrack(earnedTitleJob).trackCategory,parentState.forceAlignment):undefined;
  const historicalTitle=historicalTrack?(earnedTitleSource!.rankTier>=18?historicalTrack.heirTitleApex:historicalTrack.heirTitleBase):null;
  const inheritedApexTier = Math.max(
    1,
    parentState.heirAppointedTier ?? 1,
    parentSupremacyPerks.heirStartingTier,
    parentBestTier >= 20 ? 12 : parentBestTier >= 18 ? 8 : parentBestTier >= 15 ? 5 : 1
  );
  const inheritedSupremacyTitle =
    parentSupremacyPerks.heirTitle ?? historicalTitle ?? parentState.inheritedSupremacyTitle ?? null;

  const openingEntry: ChronicleEntry = {
    id: makeLogId('heir', parentState.currentYear, childAge, 1),
    year: parentState.currentYear,
    age: childAge,
    type: 'milestone',
    title: `Generation ${nextGeneration} — ${child.name} Takes Up the Chronicle`,
    body: (isPosthumous
      ? `Following the passing of ${parentState.name} (${highestRank.title}) in ${formatGalacticYear(parentState.currentYear)}, ${child.name} (Age ${childAge}, ${species.name}) steps forward on ${childActivePlanet?.name ?? childHomeworld} to carry the ${dynastyName} legacy across ${era.name}.${inheritanceClause}${
          childForceSensitive ? ' The Force resonates clearly within your bloodline.' : ''
        }`
      : `${parentState.name} passed the family datapad to ${child.name} (Age ${childAge}, ${species.name}) on ${childActivePlanet?.name ?? childHomeworld} in ${formatGalacticYear(parentState.currentYear)} during ${era.name}.${inheritanceClause}${
          childForceSensitive ? ' A quiet resonance in the Force guides your path ahead.' : ''
        }`) +
      (inheritedSupremacyTitle
        ? ` Inherited Dynasty Title: ${inheritedSupremacyTitle}.`
        : '') +
      (inheritedApexTier >= 5
        ? ` Dynastic Prestige grants Tier ${inheritedApexTier} starting commission eligibility.`
        : '') +
      ` Innate Aptitude: ${formatStatProfileSummary(childStatProfile, childForceSensitive)}.`,
  };

  const inheritedChildGender: CharacterGender = normalizeCharacterGender(
    child.gender ?? CHARACTER_GENDERS[Math.floor(rng() * CHARACTER_GENDERS.length)]
  );

  const childState: CharacterState = {
    version: SAVE_SCHEMA_VERSION,
    id: isReplayLife(parentState)?uniqueReplayOwner():`char_${Date.now()}_${Math.floor(rng() * 10000)}`,
    name: child.name,
    gender: inheritedChildGender,
    speciesId: species.id,
    speciesName: species.name,
    homeworld: childHomeworld,
    birthPlanetId: childBirthPlanetId,
    currentPlanetId: childActivePlanetId,
    eraId: era.id,
    currentYear: parentState.currentYear,
    age: childAge,
    activeTempEvent: null,
    pendingPromotionOffer: null,
    lifespanMin: species.lifespanMin,
    lifespanMax: species.lifespanMax,
    alive: true,
    causeOfDeath: null,
    factionId: inheritedFaction.id,
    factionRep,
    stats: cappedChildStats,
    statProfile: childStatProfile,
    statProgress: {},
    credits: inheritance.creditsShare,
    peakCredits: inheritance.creditsShare,
    forceSensitive: childForceSensitive,
    forceLevel: cappedChildForceLevel,
    forceAlignment: 0,
    learnedForcePowerIds: [],
    currentJobId: null,
    yearsInCurrentJob: 0,
    highestRankTier: inheritedApexTier,
    inheritedSupremacyTitle,
    retirement: null,
    careerHistory: [],
    ownedAssetIds,
    ownedStarshipIds: inheritance.starshipIds,
    completedEducationIds: [],
    activeEducation: null,
    ownedPets: isPosthumous
      ? distributeEstateItems(
          (parentState.ownedPets ?? []).map((p) => ({ ...p })),
          orderedChildIds,
          child.id,
          splitEqually,
          inheritance.custodian
        )
      : [],
    tamedCreatures: isPosthumous
      ? distributeEstateItems(
          (parentState.tamedCreatures ?? []).map((c) => ({ ...c })),
          orderedChildIds,
          child.id,
          splitEqually,
          inheritance.custodian
        )
      : [],
    portfolio: inheritedPortfolio,
    marketPrices: { ...(parentState.marketPrices ?? {}) },
    ownedEndgameProjectIds: isPosthumous
      ? distributeEstateItems(
          [...(parentState.ownedEndgameProjectIds ?? [])],
          orderedChildIds,
          child.id,
          splitEqually,
          inheritance.custodian
        )
      : [],
    unlockedRibbonIds: [],
    crimeNotoriety: 0,
    prisonGang: null,
    memoirsPublished: false,
    minigameStats: emptyMinigameStats(),
    unlockedMilestoneIds: isPosthumous ? [...(parentState.unlockedMilestoneIds ?? [])] : [],
    ownedUniqueGear: isPosthumous
      ? distributeEstateItems(
          (parentState.ownedUniqueGear ?? []).map((g) => ({ ...g })),
          orderedChildIds,
          child.id,
          splitEqually,
          inheritance.custodian
        )
      : [],
    relationships: childRelationships,
    actionsRemaining: 3,
    maxActionsPerYear: 3,
    annualApLedger: {
      freeCheckInUsed: false,
      freeMealUsed: false,
      freeTravelUsed: false,
      overtimeUsed: 0,
      overtimeActiveAction: false,
      bonusApGranted: 0,
      actionUsage: {},
    },
    triggeredUniqueEvents: [],
    triggeredMilestones: [...parentState.triggeredMilestones],
    triggeredTransitions: [...parentState.triggeredTransitions],
    pendingTransitionId: null,
    pendingCareerMilestoneId: null,
    pendingEventId: null,
    prison: null,
    criminalRecord: 0,
    politicalCorruption: 0,
    politicalPromotionBoost: 0,
    galactic_heat: 0,
    activities_this_year: {},
    generation: nextGeneration,
    // Keep campaign settings without replaying the founder's starting bonuses or challenge.
    sandboxRules: parentState.sandboxRules && {
      difficulty: parentState.sandboxRules.difficulty,
      childMortality:parentState.sandboxRules.childMortality,
      history: parentState.sandboxRules.history,
      frequency: parentState.sandboxRules.frequency,
      instability: parentState.sandboxRules.instability,
      ironman: parentState.sandboxRules.ironman,
    },
    dynastyName,
    heirloomId: parentState.heirloomId ?? null,
    parentEntryId: parentState.id,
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
    stronghold: inheritance.custodian ? parentState.stronghold ?? null : null,
    loadout: (() => {
      if (!isPosthumous || !inheritance.custodian || !parentState.loadout) {
        return {
          ownedItemIds: [],
          equippedBySlot: {},
        };
      }
      const ownedItemIds = [...(parentState.loadout.ownedItemIds ?? [])];
      const equippedBySlot: NonNullable<CharacterState['loadout']>['equippedBySlot'] = {};
      for (const [slot, itemId] of Object.entries(parentState.loadout.equippedBySlot ?? {})) {
        if (!itemId) continue;
        const item = LOADOUT_CATALOG.find((i) => i.id === itemId);
        if (!item) continue;
        const minAge = item.minAge ?? 16;
        if (childAge < minAge) continue;
        if (item.requiresForceSensitive && !childForceSensitive) continue;
        equippedBySlot[slot as keyof typeof equippedBySlot] = itemId;
      }
      return {
        ownedItemIds,
        equippedBySlot,
      };
    })(),
    shipUpgradesByShipId: Object.fromEntries(
      Object.entries(parentState.shipUpgradesByShipId ?? {}).filter(([sid]) =>
        inheritance.starshipIds.includes(sid)
      )
    ),
    frontier: (() => {
      if (inheritance.starshipIds.length === 0 || !parentState.frontier) return undefined;
      const inheritedLoadouts: Record<
        string,
        { weaponSlots: [string | null, string | null]; shieldSlots: [string | null, string | null] }
      > = {};
      for (const sid of inheritance.starshipIds) {
        const lo = parentState.frontier.modularLoadoutsByShipId?.[sid];
        if (lo) {
          inheritedLoadouts[sid] = {
            weaponSlots: [lo.weaponSlots[0] ?? null, lo.weaponSlots[1] ?? null],
            shieldSlots: [lo.shieldSlots[0] ?? null, lo.shieldSlots[1] ?? null],
          };
        }
      }
      return {
        ...ensureFrontierState(parentState),
        activeContracts: [],
        pendingTransit: null,
        voyageAttempts: undefined,
        activePersonalArcs: [],
        modularLoadoutsByShipId: inheritedLoadouts,
      };
    })(),
    activeSieges: [...(parentState.activeSieges ?? [])],
    galacticState: parentState.galacticState
      ? {
          ...parentState.galacticState,
          planetControlOverrides: { ...parentState.galacticState.planetControlOverrides },
          factionPowerBalance: { ...parentState.galacticState.factionPowerBalance },
          activeGalacticDecrees: [...parentState.galacticState.activeGalacticDecrees],
          diplomaticPacts: parentState.galacticState.diplomaticPacts
            ? { ...parentState.galacticState.diplomaticPacts }
            : undefined,
          activeCrises: ensureGalacticCrisesState(parentState.galacticState).activeCrises,
          crisisHistory: ensureGalacticCrisesState(parentState.galacticState).crisisHistory,
          lastCrisisYear: parentState.galacticState.lastCrisisYear ?? null,
        }
      : undefined,
    underworldNetwork:
      isPosthumous && inheritance.custodian
        ? inheritUnderworldNetworkForHeir(parentState, catalog)
        : undefined,
    canonDivergences: inheritCanonDivergencesForHeir(parentState),
    divergenceEngine: inheritDivergenceEngineForHeir(parentState),
    diplomaticSummitState: inheritDiplomaticSummitsForHeir(parentState),
    localLoreMaster: parentState.localLoreMaster,
    legacyInstitution: (() => {
      const inherited = inheritLegacyInstitutionForHeir(parentState);
      if (!inherited) return undefined;
      return inheritance.gift
        ? { ...inherited, treasury: inherited.treasury + inheritance.gift }
        : inherited;
    })(),
    ancestralEchoes: inheritAncestralEchoesForHeir(parentState, catalog),
    shipInterior:
      inheritance.starshipIds.length > 0 && parentState.shipInterior
        ? { ...parentState.shipInterior, lastRoomActionYear: {} }
        : undefined,
    realEstate:
      inheritedOwnedRealEstate.length > 0||inheritedQuarantine?.length
        ? {
            properties: inheritedOwnedRealEstate,
            accommodationTier:'spacer_berth',
            ...(inheritedQuarantine?.length?{quarantinedProperties:inheritedQuarantine}:{}),
            primaryPropertyId: primaryInheritedResidence?.id ?? null,
            stewardAutoCollect: Boolean(parentState.realEstate?.stewardAutoCollect),
            lastHouseholdActivityYear: null,
            sharedDinnersHosted: 0,
            totalRentCollected: 0,
          }
        : undefined,
    everydayExpanded: parentState.everydayExpanded
      ? {
          ...parentState.everydayExpanded,
          legalCasePending: null,
          lastSportOrArtYear: null,
        }
      : undefined,
    shadowRivals: inheritShadowRivalsForHeir(parentState),
    ...inheritForgeAssetsForHeir(parentState),
    livingCompanions: inheritLivingCompanionsForHeir(parentState),
    galacticMarket: inheritGalacticMarketForHeir(parentState),
    housingTierId: inheritedHousingTierId,
    youthTrackId: null,
    activeInjury: null,
    mythicActionsUsedThisYear: [],
    sovereigntyActionsUsedThisYear: [],
    sovereigntyActionCooldowns: {},
    militaryCombat: createDefaultMilitaryCombatState(),
    sovereignHorizon: {
      resolvedDispatchKeys: [],
      showdownsWon: 0,
      showdownsFought: 0,
      inheritedMotto: testamentMotto,
      inheritedTrustCredits: inheritance.trustBonus ?? 0,
    },
    sovereignAgenda: undefined,
    swornBandCharters: undefined,
    parentSummary: {
      name: parentState.name,
      eraId: parentState.eraId,
      diedYear: isPosthumous ? parentState.currentYear : null,
      highestTitle: highestRank.title,
      inheritedCredits: inheritance.creditsShare,
      inheritedStarshipsCount: inheritance.starshipIds.length,
    },
    holoNetNews: getHoloNetNewsHistory(parentState, catalog),
    ...(() => {
      const inheritedDynasty = buildInheritedHolocronAndDroidsForChild(
        parentState,
        inheritance.venueIds
      );
      const inheritedSystems27 = buildInheritedSystems2To7ForChild(parentState);
      return {
        odyssey: parentState.odyssey,
        customDroids: inheritedDynasty.inheritedDroids,
        ownedVenues: inheritedDynasty.inheritedVenues,
        holocronLegacy: inheritedDynasty.inheritedHolocronLegacy,
        ...inheritedSystems27,
      };
    })(),
    debtState: ensureDebtState({}),
    electionState: ensureElectionState({}),
    chronicle: [openingEntry],
  };

  // Unified charitable estate perk — never double-stacked even if both legacy fields were set
  if (reconciledWill.grantsCharityBonus) {
    childState.stats = {
      ...childState.stats,
      intellect: clamp(childState.stats.intellect + 5, 0, 100),
      charisma: clamp(childState.stats.charisma + 5, 0, 100),
    };
    childState.forceAlignment = clamp(childState.forceAlignment + 6, -100, 100);
  }

  childState.replay=successorReplay(parentState,childState);
  childState.winds = inheritedWinds(parentState);
  childState.farshore = inheritSector(parentState, childState);
  childState.destinies = inheritDestinies(parentState);
  childState.legends = inheritLegends(parentState);
  childState.mail = inheritMail(parentState);
  let hydratedChildState = inheritWorld(
    parentState,
    inheritSagaExpansionForHeir(parentState, childState, catalog, child.id),
    childId
  );
  const inheritedWorldStory=inheritWorldStoryForHeir(parentState,hydratedChildState,catalog);
  const openingWorldStory=ensureWorldStoryState(hydratedChildState,catalog);
  // Family goodwill can carry; actual years living somewhere and personal
  // visits cannot. Known birth and present opening are the only facts here.
  const openedWorldRecords=Object.fromEntries(Object.entries(inheritedWorldStory.worldRecords).map(([id,r])=>{
    if(id!==childActivePlanetId&&id!==childBirthPlanetId)return [id,r];
    const initial=openingWorldStory.worldRecords[id];
    const year=id===childBirthPlanetId?hydratedChildState.currentYear-childAge:hydratedChildState.currentYear;
    return [id,{...r,yearsLived:0,visits:1,firstVisitYear:year,lastVisitYear:id===childActivePlanetId?hydratedChildState.currentYear:year,lastSeenControllerId:initial?.lastSeenControllerId??r.lastSeenControllerId}];
  }));
  hydratedChildState = {
    ...hydratedChildState,
    worldStory: {...inheritedWorldStory,worldRecords:openedWorldRecords},
    storyEngine: createInitialStoryEngineState(hydratedChildState),
    livingGalaxy5: inheritLivingGalaxy5ForHeir(parentState, hydratedChildState, catalog, rng),
    chronicleSystems: buildInheritedChronicleSystemsForChild(
      parentState,
      hydratedChildState,
      catalog,
      rng
    ),
  };
  hydratedChildState = recordLivingMemory(hydratedChildState, {
    kind: 'bond',
    title: `Heir of ${parentState.name}`,
    summary: `Carried forward the legacy of ${parentState.name} (${highestRank.title}).`,
    npcName: parentState.name,
    planetId: hydratedChildState.currentPlanetId,
    planetName: childActivePlanet?.name??childActivePlanetId,
    emotionalWeight: 9,
  });

  const company = companySuccession(parentState,child.id,isPosthumous);
  const consortium=consortiumSuccession(parentState,child.id,isPosthumous);
  const otherSiblings = children.filter((sib) => sib.id !== child.id);
  const dispute =
    isPosthumous && otherSiblings.length > 0
      ? (() => {
          const lowestSib = otherSiblings
            .map((sib) => ({
              sib,
              credits: calculateChildInheritance(parentState, true, sib.id).creditsShare + (companySuccession(parentState,sib.id,true).receives?company.stake:0) + (consortiumSuccession(parentState,sib.id,true).receives?consortium.stake:0),
            }))
            .sort((a, b) => a.credits - b.credits)[0];
          const share = Math.floor((inheritance.creditsShare + (company.receives?company.stake:0) + (consortium.receives?consortium.stake:0) - lowestSib.credits) / 2);
          return share > 0 ? { sibling: `sibling_${lowestSib.sib.id}`, share } : undefined;
        })()
      : undefined;
  hydratedChildState = inheritHome(parentState, hydratedChildState, dispute);
  hydratedChildState = inheritHorizons(parentState, hydratedChildState);
  hydratedChildState = inheritSettlements(parentState, hydratedChildState, catalog);
  hydratedChildState=inheritRegionalLedger(parentState,hydratedChildState);
  hydratedChildState = inheritHouse(parentState, hydratedChildState);
  hydratedChildState = inheritTycoonEmpireForHeir(parentState, hydratedChildState,consortium.receives);
  if(company.receives){
    hydratedChildState = inheritBusinessEmpireForHeir(parentState, hydratedChildState);
    hydratedChildState = {...hydratedChildState,chronicle:[{
      id:makeLogId('company_handover',hydratedChildState.currentYear,hydratedChildState.age,hydratedChildState.chronicle.length+1),
      year:hydratedChildState.currentYear,age:hydratedChildState.age,type:'career' as const,
      title:'Family company transferred: '+company.name,
      body:parentState.name+' transferred the founder stake and corporate venues as a single going concern. '+(isYouth?'A trustee holds the company until you reach management age.':'You inherit ownership, not your parent’s job or rank.'),
    },...hydratedChildState.chronicle].slice(0,120)};
  }
  hydratedChildState = inheritLine(parentState, hydratedChildState);
  hydratedChildState = inheritLifePath(parentState, hydratedChildState, child);
  hydratedChildState = inheritStorySaga(parentState, hydratedChildState, child);
  hydratedChildState = inheritDirector(parentState,hydratedChildState);
  hydratedChildState = inheritCareerArcs(parentState,hydratedChildState);
  hydratedChildState = inheritUnwritten(parentState,hydratedChildState,child.id);
  hydratedChildState = inheritSocialGalaxy(parentState,hydratedChildState);
  hydratedChildState = inheritDynastyLegacyForHeir(parentState, hydratedChildState, catalog);
  hydratedChildState = syncDynastyFamilyTree(hydratedChildState, catalog);
  const archivedTies = archiveCloseTiesForHeir(parentState);
  if (archivedTies) {
    hydratedChildState = { ...hydratedChildState, closeTieArchive: archivedTies };
  }

  hydratedChildState = {
    ...hydratedChildState,
    handoffReceipt: {
      version: 1,
      id: `handoff:${parentState.id}:${hydratedChildState.id}`,
      parentId: parentState.id,
      heirId: hydratedChildState.id,
      childRelationshipId: child.id,
      birthplace:childBirthPlanetId?{status:'recorded',childRelationshipId:child.id,planetId:childBirthPlanetId,planetName:childHomeworld}:{status:'unknown',childRelationshipId:child.id},
      year: parentState.currentYear,
      mode: isPosthumous ? 'posthumous' : 'early',
      willDirectiveId: reconciledWill.unifiedId,
      eligibleChildIds: children.map(c => c.id),
      inheritance,
      company,
      consortium,
      grossCredits: Math.max(0, parentState.credits),
      parentBalance:estateBalanceDisclosure(parentState),
      transferredCredits: hydratedChildState.credits,
      transferredStarshipIds: (hydratedChildState.ownedStarshipIds ?? []).filter(id => inheritance.starshipIds.includes(id)),
      transferredAssetIds: (hydratedChildState.ownedAssetIds ?? []).filter(id => inheritance.assetIds.includes(id)),
      transferredPropertyIds: (hydratedChildState.realEstate?.properties ?? []).filter(p => p.ownership === 'owned' && inheritance.realEstatePropertyIds?.includes(p.id)).map(p => p.id),
      transferredVenueIds: (hydratedChildState.ownedVenues ?? []).filter(v => inheritance.venueIds?.includes(v.id)).map(v => v.id),
    },
  };

  return {
    state: captureMilestoneArchive(hydratedChildState),
    success: true,
    inheritedCredits: childState.credits,
    message: `Now playing as ${child.name} (Generation ${nextGeneration}, Age ${childAge})${
      childState.credits > 0
        ? ` — inherited ${childState.credits.toLocaleString()} cr`
        : ''
    }.`,
  };
}
