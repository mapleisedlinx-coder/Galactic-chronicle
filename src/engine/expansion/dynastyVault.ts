import {estateLiabilities} from '../dynasty/estate';
import {successorReplay,isReplayLife,uniqueReplayOwner} from '../replay/model';
import { inheritCareerArcs } from '../careerArcs';
import { captureMilestoneArchive } from '../chronicle/milestoneArchive';
import { clampRange as clamp } from '../limits';
import { getPlayableChildren } from '../enginePrimitives';
import {getPlanetById} from '../catalogIndex';
import { inheritHorizons } from '../horizonAtlas';
import { inheritSettlements } from '../settlements';
import { inheritLine } from '../infiniteLives';
import { ensureGalacticExpansionState } from '../travelLog';
import { inheritedWinds } from '../regions';
import { inheritMail } from '../letters';
import { inheritWorld } from '../livingWorld';
import { makeUniqueChronicleId } from '../chronicleIds';
import { inheritSagaExpansionForHeir } from '../saga/chapters';
import { inheritDivergenceEngineForHeir } from '../divergenceEngine';
import { inheritLegacyInstitutionForHeir } from '../legacyInstitutionEngine';
import { inheritAncestralEchoesForHeir } from '../ancestralEchoes';
import { checkDynastyHeirAccess } from '../ageAndRoleGates';
import type { CharacterState, DynastyAncestorSummary, ForgedGearItem, GameCatalog } from '../types';
import { resolveCurrentJobTitle } from './state';
import type { DynastyInheritancePreview } from './state';

// ============================================================================
// PILLAR 4: DYNASTY INHERITANCE VAULT & HOLO-BIOGRAPHY CHRONICLE EXPORT
// ============================================================================
export function getDynastyInheritancePreview(
  state: CharacterState,
  catalog: GameCatalog
): DynastyInheritancePreview {
  const exp = ensureGalacticExpansionState(state);
  const lawVaultBonus =
    state.dynasticSuccessionLaw === 'syndicate_bloodline_pact'
      ? 35
      : state.dynasticSuccessionLaw === 'force_crucible_trial'
        ? 25
        : state.dynasticSuccessionLaw === 'hereditary_primogeniture'
          ? 20
          : state.dynasticSuccessionLaw === 'meritocratic_council'
            ? 15
            : 0;
  const inheritedCreditPct = Math.min(95, 60 + lawVaultBonus);
  const inheritedRepPct = 50;
  const liability=estateLiabilities(state);
  const rawInheritedCredits = Math.round(liability.netCash * (inheritedCreditPct / 100));
  const inheritedCredits = Math.min(liability.netCash,rawInheritedCredits);

  const inheritedItems = exp.forgedArsenal.filter((item) => item.vaultedAsHeirloom);
  const flagshipId = (exp.dynastyVault.vaultedFlagshipId&&state.ownedStarshipIds.includes(exp.dynastyVault.vaultedFlagshipId)?exp.dynastyVault.vaultedFlagshipId:state.ownedStarshipIds?.[0])??null;
  const flagshipDef = flagshipId
    ? catalog.starships.find((s) => s.id === flagshipId)
    : null;
  const carriedFactionCount = Object.values(state.factionRep ?? {}).filter(
    (v) => v !== 0
  ).length;

  return {
    dynastyName: exp.dynastyVault.dynastyName,
    nextGeneration: (state.generation ?? exp.dynastyVault.generationNumber) + 1,
    inheritedCredits,
    reservedLiabilities:liability.total,
    publicRestitution:liability.publicRestitution,
    inheritedCreditPct,
    inheritedRepPct,
    carriedFactionCount,
    inheritedItems,
    inheritedFlagshipId: flagshipId,
    inheritedFlagshipName: flagshipDef?.name ?? null,
  };
}

export function createHeirFromDynastyVault(
  parentState: CharacterState,
  catalog: GameCatalog,
  heirFirstName: string,
  targetEraId?: string,
  childId?: string
): CharacterState {
  const heirGate = checkDynastyHeirAccess(parentState);
  if (!heirGate.allowed) {
    throw new Error(heirGate.reason ?? 'Character is not yet eligible to pass the torch to an heir.');
  }
  const parentExp = ensureGalacticExpansionState(parentState, catalog);
  const preview = getDynastyInheritancePreview(parentState, catalog);
  const currentEraIdx = catalog.eras.findIndex((e) => e.id === parentState.eraId);
  const nextEra =
    (targetEraId ? catalog.eras.find((e) => e.id === targetEraId) : null) ??
    catalog.eras[currentEraIdx] ??
    catalog.eras[0];

  // A named new successor starts at 18. A selected child keeps their own age,
  // even when a sibling shares their first name or the player renames them.
  const selected = childId ? getPlayableChildren(parentState).find(child=>child.id===childId) : undefined;
  if (childId && !selected) throw new Error('Selected child is no longer available.');
  const age = selected ? Math.max(0,selected.age ?? 0) : 18;
  // The Vault opens a hypothetical life, not a copy of the predecessor's
  // biography. A selected actual child can supply their recorded birthplace.
  const selectedBirth = selected?.birthPlanetId?getPlanetById(catalog,selected.birthPlanetId):selected?.birthHomeworld?catalog.planets.find(p=>p.name.toLowerCase()===selected.birthHomeworld!.trim().toLowerCase()):undefined;
  const openingPlanet = (selected?.currentPlanetId?getPlanetById(catalog,selected.currentPlanetId):undefined)??getPlanetById(catalog,parentState.currentPlanetId)??catalog.planets[0];
  const openingPlanetId = openingPlanet?.id??parentState.currentPlanetId;
  const species = selected && catalog.eras.flatMap(e=>e.speciesPool).find(v=>v.id===selected.speciesId);
  const cleanFirst = heirFirstName.trim() || 'Kaelen';
  const fullName = cleanFirst.includes(' ')
    ? cleanFirst
    : `${cleanFirst} ${preview.dynastyName}`;

  const inheritedRep: Record<string, number> = {};
  for (const [fid, val] of Object.entries(parentState.factionRep ?? {})) {
    inheritedRep[fid] = Math.round(val * 0.5);
  }

  const inheritedArsenal: ForgedGearItem[] = preview.inheritedItems.map((it) => ({
    ...it,
    equipped: true,
    vaultedAsHeirloom: true,
  }));

  const currentEra = catalog.eras.find((e) => e.id === parentState.eraId);
  const flippedCount = Object.keys(
    parentState.galacticState?.planetControlOverrides ?? {}
  ).length;
  const parentTitle = resolveCurrentJobTitle(parentState, catalog);

  const ancestorEntry: DynastyAncestorSummary = {
    generation: parentState.generation ?? parentExp.dynastyVault.generationNumber,
    name: parentState.name,
    eraName: currentEra?.name ?? parentState.eraId,
    yearsLived: `${parentState.age} yrs`,
    careerTitle: parentTitle,
    notableHeirloom: inheritedArsenal[0]?.customName ?? null,
    battlesWon: parentState.militaryCombat?.battlesWon ?? 0,
    duelsWon: parentExp.duelStats.duelsWon,
    bountiesCompleted: parentExp.bountyStats.huntsCompleted,
    worldsFlipped: flippedCount,
  };

  const inheritedShips = preview.inheritedFlagshipId ? [preview.inheritedFlagshipId] : [];
  const sameEra = nextEra.id === parentState.eraId;
  const startYear = sameEra ? parentState.currentYear + (selected ? 0 : 1) : nextEra.startYear;

  const parentFactionStillActive = nextEra.activeFactions.includes(parentState.factionId);
  const mappedEraFaction = currentEra?.factionTransitions?.[parentState.factionId];
  const heirFactionId = parentFactionStillActive
    ? parentState.factionId
    : mappedEraFaction && nextEra.activeFactions.includes(mappedEraFaction)
      ? mappedEraFaction
      : nextEra.defaultFactionId;

  const willPlan = parentState.everydayExpanded?.estateWillPlan;
  const eldestBonus =
    willPlan === 'eldest_heir_vault' ? Math.round(preview.inheritedCredits * 0.15) : 0;
  const finalCredits = Math.min(estateLiabilities(parentState).netCash,preview.inheritedCredits + eldestBonus);
  const inheritedInst = (() => {
    const base = inheritLegacyInstitutionForHeir(parentState);
    if (!base) return undefined;
    // The hypothetical branch may carry an existing private institution, not
    // fabricate a public/private endowment from an unallocated balance.
    return base;
  })();

  const heirState: CharacterState = {
    ...parentState,
    winds: inheritedWinds(parentState),
    lastBudget: undefined,
    fieldHistory: undefined,
    npcMemoryLedger: [],
    apprenticeship: undefined,
    designatedHeirId: undefined,
    mail: inheritMail(parentState),
    serviceRecord: undefined,
    id: isReplayLife(parentState)?uniqueReplayOwner():`char_gen${preview.nextGeneration}_${Date.now()}`,
    name: fullName,
    homeworld: selectedBirth?.name??'Unknown',
    birthPlanetId: selectedBirth?.id,
    currentPlanetId: openingPlanetId,
    familyStructure: undefined,
    familyPrologue: undefined,
    originId: undefined,
    originName: undefined,
    localChapters: undefined,
    youthJourney: undefined,
    lifePath: undefined,
    formative: undefined,
    interwoven: undefined,
    worldStory: undefined,
    dynastyName: preview.dynastyName,
    generation: preview.nextGeneration,
    parentEntryId: parentState.id,
    eraId: nextEra.id,
    currentYear: startYear,
    age,
    ...(selected && {gender:selected.gender??parentState.gender, forceSensitive:selected.forceSensitive??parentState.forceSensitive}),
    ...(species && {speciesId:species.id,speciesName:species.name,lifespanMin:species.lifespanMin,lifespanMax:species.lifespanMax}),
    alive: true,
    causeOfDeath: null,
    factionId: heirFactionId,
    allegianceReview: undefined,
    lastAllegianceChange: undefined,
    serviceObligation: undefined,
    activeTempEvent: null,
    pendingPromotionOffer: null,
    credits: finalCredits,
    peakCredits: finalCredits,
    stats: {
      health: 95,
      morale: 84,
      intellect: clamp(
        Math.round(45 + parentState.stats.intellect * 0.25) +
          (willPlan === 'charitable_relief' ? 5 : 0),
        40,
        willPlan === 'charitable_relief' ? 85 : 80
      ),
      combat: clamp(Math.round(42 + parentState.stats.combat * 0.25), 38, 80),
      charisma: clamp(
        Math.round(45 + parentState.stats.charisma * 0.25) +
          (willPlan === 'charitable_relief' ? 5 : 0),
        40,
        willPlan === 'charitable_relief' ? 85 : 80
      ),
    },
    statProgress: {},
    forceLevel: selected?.forceSensitive===false ? 0 : (selected?.forceSensitive??parentState.forceSensitive)
      ? clamp(Math.round(25 + parentState.forceLevel * 0.35), 20, 75)
      : parentState.forceLevel,
    forceAlignment: clamp(
      Math.round(parentState.forceAlignment * 0.35) +
        (willPlan === 'charitable_relief' ? 6 : 0),
      -100,
      100
    ),
    learnedForcePowerIds: [],
    currentJobId: null,
    yearsInCurrentJob: 0,
    highestRankTier: 1,
    retirement: null,
    careerHistory: [],
    swornBandCharters: undefined,
    activeEducation: null,
    completedEducationIds: [],
    youthTrackId: null,
    factionRep: inheritedRep,
    ownedAssetIds: [],
    ownedStarshipIds: inheritedShips,
    ownedEndgameProjectIds: [],
    unlockedRibbonIds: [],
    stronghold: null,
    ownedPets: [],
    customDroids: [],
    tamedCreatures: [],
    ownedVenues: [],
    portfolio: undefined,
    rivals: [],
    shipCrew: [],
    activeStoryArcs: [],
    completedStoryArcIds: [],
    dailyLife: undefined,
    frontier: undefined,
    bountyGuild: undefined,
    fleetCommand: undefined,
    espionage: undefined,
    archaeology: undefined,
    racingState: undefined,
    celebrity: undefined,
    senateChamberState: undefined,
    forcePathState: undefined,
    commandState: undefined,
    mentorship: undefined,
    tradeManifest: undefined,
    loadout: undefined,
    spouseCareer: null,
    activeSieges: [],
    mythicActionsUsedThisYear: [],
    sovereigntyActionsUsedThisYear: [],
    sovereigntyActionCooldowns: {},
    heirAppointedTier: undefined,
    dynasticSuccessionLaw:undefined,
    sovereignScenario:undefined,
    sovereignTreasury:undefined,
    sovereignCouncil:undefined,
    sovereignAgenda:undefined,
    crimeNotoriety: 0,
    criminalRecord: 0,
    politicalCorruption: 0,
    politicalPromotionBoost: 0,
    prisonGang: null,
    memoirsPublished: false,
    galactic_heat: Math.round((parentState.galactic_heat ?? 0) * 0.25),
    activeInjury: null,
    prison: null,
    pendingEventId: null,
    pendingTransitionId: null,
    pendingCareerMilestoneId: null,
    triggeredUniqueEvents: [],
    triggeredMilestones: sameEra ? [...parentState.triggeredMilestones] : [],
    triggeredTransitions: sameEra ? [...parentState.triggeredTransitions] : [],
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
    activities_this_year: {},
    relationships: [],
    militaryCombat: undefined,
    divergenceEngine: inheritDivergenceEngineForHeir(parentState),
    localLoreMaster: parentState.localLoreMaster,
    legacyInstitution: inheritedInst,
    ancestralEchoes: inheritAncestralEchoesForHeir(parentState, catalog),
    shipInterior: parentState.shipInterior
      ? { ...parentState.shipInterior, lastRoomActionYear: {} }
      : undefined,
    everydayExpanded: parentState.everydayExpanded
      ? {
          ...parentState.everydayExpanded,
          legalCasePending: null,
          lastSportOrArtYear: null,
        }
      : undefined,
    parentSummary: {
      name: parentState.name,
      eraId: parentState.eraId,
      diedYear: parentState.alive ? null : parentState.currentYear,
      highestTitle: parentTitle,
      inheritedCredits: finalCredits,
      inheritedStarshipsCount: inheritedShips.length,
    },
    expansionState: {
      crew: [],
      strongholdSafeHouseActive: false,
      sabaccHandsWon: 0,
      sabaccHandsPlayed: 0,
      sabaccNetCredits: 0,
      activeRumors: [],
      forgedArsenal: inheritedArsenal,
      duelStats: {
        duelsFought: 0,
        duelsWon: 0,
        duelsLost: 0,
        masteredFormIds: [],
        criticalClashes: 0,
      },
      bountyStats: {
        huntsCompleted: 0,
        capturedAliveCount: 0,
        eliminatedCount: 0,
        rivalHuntersDefeated: 0,
        totalBountyCredits: 0,
      },
      convoyHistory: [],
      proxyEspionage: {
        covertIntel: 25,
        plantedMoles: [],
        coupsExecuted: 0,
        bribedEnclaves: [],
      },
      dynastyVault: {
        dynastyName: preview.dynastyName,
        generationNumber: preview.nextGeneration,
        vaultedItemIds: inheritedArsenal.map((i) => i.id),
        vaultedFlagshipId: preview.inheritedFlagshipId,
        ancestors: [ancestorEntry, ...parentExp.dynastyVault.ancestors],
      },
      visitedPlanetIds: [...new Set([openingPlanetId,...(selectedBirth?[selectedBirth.id]:[])])],
      travelHistory: [
        {
          planetId: openingPlanetId,
          fromPlanetId: null,
          year: startYear,
          age,
          eraId: nextEra.id,
          mode: 'stationed',
          controllerId: heirFactionId,
        },
      ],
      factionsServed: heirFactionId ? [heirFactionId] : [],
      factionsBetrayed: [],
    },
    chronicle: [
      {
        id: makeUniqueChronicleId('heir_birth', startYear, [], age),
        year: startYear,
        age,
        type: 'milestone',
        title: `Generation ${preview.nextGeneration} of House ${preview.dynastyName}`,
        body: `${fullName} inherited ${finalCredits.toLocaleString()} cr${
          inheritedArsenal.length > 0
            ? `, ${inheritedArsenal.map((i) => i.customName).join(', ')}`
            : ''
        }${preview.inheritedFlagshipName ? `, flagship ${preview.inheritedFlagshipName}` : ''}, and half of the family's galactic standing from ${parentState.name}.`,
      },
    ],
  };

  if(isReplayLife(parentState)){
    heirState.timeline=undefined;
    heirState.sandboxRules={...heirState.sandboxRules,startingCreditsOverride:undefined};
    heirState.replay=successorReplay(parentState,heirState);
  }
  const next = inheritWorld(parentState, inheritSagaExpansionForHeir(parentState, heirState, catalog));
  const inherited=captureMilestoneArchive(inheritCareerArcs(parentState,inheritSettlements(parentState,inheritLine(parentState, inheritHorizons(parentState, { ...next, horizons: undefined, odyssey: undefined })),catalog)));
  return {...inherited,handoffReceipt:undefined,vaultScenario:{
    version:1,mode:'vault_scenario',parentId:parentState.id,heirId:inherited.id,
    sourceYear:parentState.currentYear,sourceEraId:parentState.eraId,targetYear:inherited.currentYear,targetEraId:inherited.eraId,
    ...(selected&&selectedBirth?{birthplace:{childId:selected.id,planetId:selectedBirth.id}}:{}),
  }};
}
