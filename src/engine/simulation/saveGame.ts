import {sanitizeSovereignCouncil} from '../sovereignCouncilModel';
import {readHistoricalCrossroads} from '../historicalCrossroadsModel';
import {restoreCareerDisruptions} from '../careerDisruptionRecords';
import { readPromotionGoal } from '../promotionGoal';
import {readCreditDebt} from '../creditBook';
import {readGuardianReceipts,restoreGuardianRescue} from '../childMortality';
import {sovereignScenarioRecord} from '../sovereignScenario/model';
import {readSovereignTreasury} from '../sovereignScenario/treasury';
import {readApexProof} from '../governance/apexProof';
import {readAllegianceReview,readLastAllegianceChange} from '../allegianceReview';
import {knownPropertyPlanet,restoreRealEstateState} from '../propertyIntegrity';
import {sanitizePendingMobility} from '../mobilityTickets';
import { readRegionalLedger } from '../regionalLedger';
import { restoreFreightManifest } from '../freightManifest';
import { readReplayRun } from '../replay/model';
import { readCareerWork } from '../careerWork/model';
import {readCareerProjects} from '../careerWork/projectModel';
import { ensureYouthJourneyState } from '../youthEngine';
import { readFormativeBook,readChildInterest } from '../people/formativeModel';
import { readInterwovenBook } from '../people/interwovenModel';
import { readActiveEducation, validCompletedEducationIds } from './education';
import { BASE_CATALOG } from '../catalog';
import { sanitizeAnnualReceipt } from '../annualReceipt';
import { ordinaryHeirBirthplace,readHandoffReceipt, readVaultScenario } from '../dynasty/handoffReceipt';
import {readPredecessorDetention} from '../dynasty/predecessorDetention';
import { readCareerArcs } from '../careerArcs/state';
import { sanitizeAuthorityDismissals } from '../reappointment';
import { sanitizeAuthorityAccountability } from '../powerAccountability';
import { readUnwrittenBook } from '../unwritten/model';
import { readFamilyFinance, readChildCustody } from '../familyRealism';
import { readPersonIdentity,readPersonalBond,identityFor } from '../people/personality';
import { readSocialGalaxy } from '../people/network';
import { readDirector } from '../storyDirector';
import { readStorySaga } from '../lifeSaga/state';
import { readLifePath, schoolFocuses } from '../lifePath';
import { readContactLife } from '../contactLives';
import { readBook } from '../turningPoints/record';
import { readSharedLife } from '../sharedLife';
import { readDock } from '../dockside';
import { readUnifiedHorizon } from '../crossSystemRipples';
import { sanitizeCloseTieArchive, sanitizeCloseTieCallbacks } from '../closeTies';
import { sanitizeWorkplaceState } from '../workplaceStories';
import { readSovereignHorizon } from '../livingDrama';
import { readSovereignAgendaState } from '../sovereignAgenda';
import { readSwornBandCharters } from '../bandThresholdDilemmas';
import { restoreDispatches } from '../commandAndKin';
import { readLine } from '../infiniteLives';
import { readPersonalAmbition } from '../personalAmbition';
import { readCards } from '../immersion';
import { readHorizons } from '../horizonAtlas';
import { readLocalChapterBook } from '../daily/localChapters';
import { readSettlementBook } from '../settlements/model';
import { readFront } from '../frontlines';
import { readHouse } from '../bloodlines';
import { restoreOdyssey } from '../odyssey';
import { readHome } from '../homecoming';
import { sanitizeApStateForLoad } from '../actionPoints';
import {restoreFamilyReferral,FAMILY_REFERRAL_AP_KEY} from '../familyReferral';
import { restoreHistory, readApprenticeship } from '../fieldNotes';
import { restoreDestinies } from '../destinies';
import { restoreLegends } from '../legends';
import { restoreSector } from '../farshore';
import { readAffairs } from '../shadows';
import { readTimeline } from '../butterfly';
import { restoreWorld } from '../companies';
import { storedWinds } from '../regions';
import { loadMail } from '../letters';
import { restoreServiceRecord } from '../serviceRecord';
import { dedupeChronicleEntries } from '../chronicleIds';
import { alignArchiveAfterChronicleDedupe, captureMilestoneArchive, readMilestoneArchive } from '../chronicle/milestoneArchive';
import { ensureMilitaryCombatState } from '../military/rules';
import { ensureElectionState, registerElectedOfficeJobFromState } from '../elections';
import { sanitizeDecisionRipples, sanitizeLoreMasteryState } from '../livingHistory';
import { ensureDebtState } from '../creditSinks';
import type { CharacterState } from '../types';
import { ensureUnderworldSmugglingState } from '../underworldSmuggling';
import { ensureCommandHierarchyState } from '../commandHierarchy';
import { registerProceduralStateContent } from '../governance/registry';
import { inferDecreeKind, inferDecreePillar } from '../doctrineChamber';
import { getSpouseCareerInfo } from '../everydayLife';
import {
  deleteSaveSlot,
  deleteSaveSlotDurable,
  getActiveSaveSlotId,
  loadRawStateFromSlot,
  saveCharacterToSlot,
  saveCharacterToSlotDurable,
} from '../saves/slots';
import type { SaveSlotId, SlotWriteResult } from '../saves/slots';
import { FORBIDDEN_IMPORT_KEYS,invalidSaveShape, parseImportedSaveJson, repairLegacyStoryletSave } from '../saves/importSave';
import { enforceAttributeHardCaps } from '../statGrowth';
import { ensureDailyLifeState } from '../dailyLife';
import { ensureFrontierState } from '../frontier/state';
import { ensureGalacticCrisesState } from '../galacticCrises';
import {
  SAVE_SCHEMA_VERSION,
  emptyMinigameStats,
  extractDynastySurname,
  normalizeCharacterGender,
} from '../enginePrimitives';
import { HOMEWORLD_ALIASES, normalizeHomeworldSlug } from '../catalogIndex';
import { sanitizeBusinessEmpireState } from '../businessEmpire';
import { sanitizeDynastyLegacyState } from '../dynastyLegacy';
import { sanitizeDramaticPacingState, sanitizePendingTurningPoint } from '../dramaticPacing';

export function migrateCharacterState(parsed: Partial<CharacterState> | null | undefined, register = true): CharacterState | null {
  // A malformed nested legacy field must never throw past the save boundary.
  try {
    const repaired=repairLegacyStoryletSave(parsed);
    if (!repaired || invalidSaveShape(repaired) || !repaired.id || !repaired.speciesId ||
        !repaired.speciesName || !repaired.factionId || typeof repaired.alive !== 'boolean' ||
        !Number.isFinite(repaired.currentYear) || !Number.isFinite(repaired.lifespanMin) ||
        !Number.isFinite(repaired.lifespanMax) || !Number.isFinite(repaired.credits) ||
        !repaired.stats || !['health','morale','intellect','combat','charisma'].every(
          stat => Number.isFinite(repaired.stats![stat as keyof CharacterState['stats']])
        )) return null;
    return migrateValidatedCharacterState(repaired, register);
  } catch {
    return null;
  }
}

function migrateValidatedCharacterState(parsed: Partial<CharacterState>, register: boolean): CharacterState | null {
  if (!parsed.eraId || !parsed.stats) return null;
  if (parsed.version !== undefined && parsed.version !== SAVE_SCHEMA_VERSION && parsed.version !== 2) {
    return null;
  }

  // Auto-upgrade legacy Tier 10 alternate-timeline sovereign jobs, history, and decrees to Tier 15/14/13
  const upgradedCareerHistory = Array.isArray(parsed.careerHistory)
    ? parsed.careerHistory.map((entry) => {
        if (entry?.jobId?.startsWith('alt_sovereign_') && (entry.rankTier ?? 1) < 15) {
          return { ...entry, rankTier: 15 };
        }
        if (entry?.jobId?.startsWith('alt_warmaster_') && (entry.rankTier ?? 1) < 14) {
          return { ...entry, rankTier: 14 };
        }
        if (entry?.jobId?.startsWith('alt_archon_') && (entry.rankTier ?? 1) < 13) {
          return { ...entry, rankTier: 13 };
        }
        return entry;
      })
    : [];

  let upgradedGalacticState = parsed.galacticState;
  if (upgradedGalacticState?.activeAlternateEra) {
    const alt = upgradedGalacticState.activeAlternateEra;
    const upgradedJobs = (alt.proceduralJobs ?? []).map((j) => {
      if (j.id.startsWith('alt_sovereign_')) {
        return {
          ...j,
          rankTier: Math.max(j.rankTier, 15),
          rankLabel: j.rankLabel.replace(/^Tier X\b/, 'Tier XV'),
          salary: Math.max(j.salary, 85000),
        };
      }
      if (j.id.startsWith('alt_warmaster_')) {
        return {
          ...j,
          rankTier: Math.max(j.rankTier, 14),
          rankLabel: j.rankLabel.replace(/^Tier IX\b/, 'Tier XIV'),
          salary: Math.max(j.salary, 64000),
        };
      }
      if (j.id.startsWith('alt_archon_')) {
        return {
          ...j,
          rankTier: Math.max(j.rankTier, 13),
          rankLabel: j.rankLabel.replace(/^Tier VIII\b/, 'Tier XIII'),
          salary: Math.max(j.salary, 50000),
        };
      }
      return j;
    });
    const upgradedDecrees = (upgradedGalacticState.activeGalacticDecrees ?? []).map((d) => {
      const kind = inferDecreeKind(d);
      const base = {
        ...d,
        kind,
        pillar: d.pillar ?? (kind === 'doctrine' ? inferDecreePillar(d) : undefined),
      };
      return base.id.startsWith('decree_div_') || base.id.startsWith('dec_trans_')
        ? { ...base, rankTier: Math.max(base.rankTier, 15) }
        : base;
    });
    upgradedGalacticState = {
      ...upgradedGalacticState,
      activeGalacticDecrees: upgradedDecrees,
      activeAlternateEra: {
        ...alt,
        proceduralJobs: upgradedJobs,
        crisisCampaign: alt.crisisCampaign ?? {
          stage: 0,
          maxStages: 3,
          status: 'active',
          stageLog: [],
        },
      },
    };
  } else if (upgradedGalacticState?.activeGalacticDecrees) {
    upgradedGalacticState = {
      ...upgradedGalacticState,
      activeGalacticDecrees: upgradedGalacticState.activeGalacticDecrees.map((d) => {
        const kind = inferDecreeKind(d);
        return {
          ...d,
          kind,
          pillar: d.pillar ?? (kind === 'doctrine' ? inferDecreePillar(d) : undefined),
        };
      }),
    };
  }
  if (upgradedGalacticState) {
    const normalizedCrises = ensureGalacticCrisesState(upgradedGalacticState);
    upgradedGalacticState = {
      ...upgradedGalacticState,
      activeCrises: normalizedCrises.activeCrises,
      crisisHistory: normalizedCrises.crisisHistory,
      lastCrisisYear: normalizedCrises.lastCrisisYear,
    };
  }

  const holdsAltSovereign =
    typeof parsed.currentJobId === 'string' && parsed.currentJobId.startsWith('alt_sovereign_');

  const vault=readVaultScenario(parsed.vaultScenario,parsed.id!,parsed.currentYear!);
  const vaultBirth=vault?.birthplace&&vault.birthplace.planetId===parsed.birthPlanetId&&knownPropertyPlanet(vault.birthplace.planetId)?vault.birthplace.planetId:undefined;
  const handoff=readHandoffReceipt(parsed.handoffReceipt,parsed.id!,parsed.currentYear!);
  const ordinary=ordinaryHeirBirthplace(parsed);
  const ownerSettlement=parsed.settlements&&parsed.settlements.owner===parsed.id&&parsed.settlements.year<=(parsed.currentYear??0)?readSettlementBook(parsed.settlements):undefined;
  // Pre-11.2 successors may carry predecessor personal records under the new
  // owner. Dates strictly before that handoff are unambiguously not theirs.
  // Same-year records are ambiguous and public institutional history survives.
  const restoredSettlement=handoff&&ownerSettlement?{...ownerSettlement,reports:ownerSettlement.reports.filter(r=>r.year>=handoff.year||!['arrival','residence'].includes(r.kind)),worlds:Object.fromEntries(Object.entries(ownerSettlement.worlds).map(([id,r])=>[id,r.lastSeen<handoff.year?{...r,visits:0}:r]))}:ownerSettlement;
  const unknownHeir=!vault&&ordinary.successor&&!ordinary.planetId;
  const oldTravel=Array.isArray(parsed.expansionState?.travelHistory)?parsed.expansionState!.travelHistory!:undefined;
  const discardedBirths=new Set(unknownHeir?(oldTravel??[]).filter(r=>r?.mode==='birth').map(r=>r.planetId):[]);
  const retainedTravel=unknownHeir?oldTravel?.filter(r=>r?.mode!=='birth'):undefined;
  const inferredBirthPlanetId =
    parsed.birthPlanetId ??
    parsed.currentPlanetId ??
    (parsed.homeworld
      ? HOMEWORLD_ALIASES[parsed.homeworld.trim().toLowerCase()] ??
        normalizeHomeworldSlug(parsed.homeworld)
      : 'coruscant');

  const restored: CharacterState = {
    ...(parsed as CharacterState),
    completedEducationIds: validCompletedEducationIds(parsed.completedEducationIds, BASE_CATALOG),
    activeEducation: readActiveEducation(parsed.activeEducation, {
      id: parsed.id!, currentYear: parsed.currentYear!, age: parsed.age ?? 0, completedEducationIds: parsed.completedEducationIds,
    }, BASE_CATALOG),
    handoffReceipt: handoff,
    vaultScenario: vault,
    ...(!vault&&ordinary.successor?{homeworld:ordinary.planetId?(ordinary.homeworld??ordinary.planetId):'Unknown'}:{}),
    ...(unknownHeir&&oldTravel?{expansionState:{...parsed.expansionState!,travelHistory:retainedTravel!,visitedPlanetIds:(Array.isArray(parsed.expansionState?.visitedPlanetIds)?parsed.expansionState!.visitedPlanetIds:[]).filter(id=>!discardedBirths.has(id)||id===parsed.currentPlanetId||retainedTravel!.some(r=>r?.planetId===id))}}:{}),
    ...(vault?{familyStructure:undefined,familyPrologue:undefined,originId:undefined,originName:undefined,...(!vaultBirth?{homeworld:'Unknown'}:{})}:{}),
    ...(vault&&Array.isArray(parsed.expansionState?.travelHistory)?{expansionState:{...parsed.expansionState,travelHistory:parsed.expansionState!.travelHistory!.map(r=>r?.mode==='birth'&&r.year===vault.targetYear?{...r,mode:'stationed' as const}:r)}}:{}),
    odyssey: restoreOdyssey(parsed.odyssey),
    horizons: readHorizons(parsed.horizons),
    settlements: restoredSettlement,
    localChapters: readLocalChapterBook(parsed.localChapters,parsed.id??"",parsed.currentYear??0),
    dock: readDock(parsed.dock),
    unifiedHorizon: readUnifiedHorizon(parsed.unifiedHorizon),
    closeTieArchive: sanitizeCloseTieArchive(parsed.closeTieArchive),
    closeTieCallbacks: sanitizeCloseTieCallbacks(parsed.closeTieCallbacks),
    workplace: sanitizeWorkplaceState(parsed.workplace),
    sovereignHorizon: readSovereignHorizon(parsed.sovereignHorizon),
    sovereignAgenda: readSovereignAgendaState(parsed.sovereignAgenda),
    swornBandCharters: readSwornBandCharters(parsed.swornBandCharters),
    careerArcs: parsed.id ? readCareerArcs(parsed.careerArcs,parsed.id,parsed.currentYear??0,parsed.age??0) : undefined,
    storyDirector: parsed.id ? readDirector(parsed.storyDirector,parsed.id,parsed.currentYear??0,readTimeline(parsed.timeline)?.id??parsed.id) : undefined,
    unwrittenPaths: parsed.id ? readUnwrittenBook(parsed.unwrittenPaths,parsed.id,parsed.currentYear??0) : undefined,
    storySaga: parsed.id ? readStorySaga(parsed.storySaga,parsed.id,parsed.currentYear??0) : undefined,
    familyFinance: readFamilyFinance(parsed.familyFinance,parsed.currentYear??0),
    familyLastSettledYear: typeof parsed.familyLastSettledYear==="number"&&Number.isSafeInteger(parsed.familyLastSettledYear)&&parsed.familyLastSettledYear<=(parsed.currentYear??0)?parsed.familyLastSettledYear:undefined,
    lifePath: readLifePath(parsed.lifePath,parsed.age??0,parsed.currentYear??0),
    turningPoints: parsed.id && parsed.age != null ? readBook(parsed.turningPoints, parsed.id, parsed.age) : undefined,
    lifeLine: readLine(parsed.lifeLine, parsed.id, parsed.age),
    personalAmbition: readPersonalAmbition(parsed.personalAmbition, parsed.id!, parsed.currentYear??0, parsed.age??0),
    familyTrait: (parsed.generation ?? 1)>1 ?
      (parsed.familyTrait==='navigator' || parsed.familyTrait==='declined' ? parsed.familyTrait : 'offered') : undefined,
    commission:
      parsed.commission==='field' ||
      parsed.commission==='logistics' ||
      parsed.commission==='intelligence' ||
      parsed.commission==='engineering'
        ? parsed.commission
        : undefined,
    dispatches: restoreDispatches(parsed.dispatches),
    fleetCommand: parsed.fleetCommand && {
      ...parsed.fleetCommand,
      escortShips: Array.isArray(parsed.fleetCommand.escortShips)
        ? parsed.fleetCommand.escortShips.filter(v=>v && typeof v.id==='string') : [],
    },
    postcards: parsed.postcards ? readCards(parsed.postcards) : undefined,
    affairs: readAffairs(parsed.affairs,parsed.id),
    timeline: readTimeline(parsed.timeline),
    frontlines: readFront(parsed.frontlines),
    bloodlines: readHouse(parsed.bloodlines),
    version: SAVE_SCHEMA_VERSION,
    gender: normalizeCharacterGender(parsed.gender ?? 'male'),
    activeTempEvent: parsed.activeTempEvent ?? null,
    birthPlanetId: vault?vaultBirth:ordinary.successor?ordinary.planetId:inferredBirthPlanetId || 'coruscant',
    currentPlanetId: parsed.currentPlanetId ?? inferredBirthPlanetId ?? 'coruscant',
    ownedAssetIds: Array.isArray(parsed.ownedAssetIds) ? parsed.ownedAssetIds : [],
    triggeredUniqueEvents: Array.isArray(parsed.triggeredUniqueEvents) ? parsed.triggeredUniqueEvents : [],
    triggeredMilestones: Array.isArray(parsed.triggeredMilestones) ? parsed.triggeredMilestones : [],
    ownedStarshipIds: Array.isArray(parsed.ownedStarshipIds) ? parsed.ownedStarshipIds : [],
    unlockedMilestoneIds: Array.isArray(parsed.unlockedMilestoneIds)
      ? parsed.unlockedMilestoneIds
      : [],
    ownedUniqueGear: Array.isArray(parsed.ownedUniqueGear) ? parsed.ownedUniqueGear : [],
    learnedForcePowerIds: Array.isArray(parsed.learnedForcePowerIds)
      ? parsed.learnedForcePowerIds
      : [],
    triggeredTransitions: Array.isArray(parsed.triggeredTransitions)
      ? parsed.triggeredTransitions
      : [],
    pendingEventId: parsed.pendingEventId ?? null,
    pendingTransitionId: parsed.pendingTransitionId ?? null,
    pendingCareerMilestoneId: parsed.pendingCareerMilestoneId ?? null,
    pendingProceduralEvent: parsed.pendingProceduralEvent?.id === parsed.pendingEventId
      ? parsed.pendingProceduralEvent ?? null : null,
    pendingTurningPoint: sanitizePendingTurningPoint(parsed.pendingTurningPoint),
    dramaticPacing: sanitizeDramaticPacingState(parsed.dramaticPacing),
    powerAccountability: sanitizeAuthorityAccountability(parsed.powerAccountability, parsed.id!, parsed.currentYear!),
    authorityDismissals: sanitizeAuthorityDismissals(parsed.authorityDismissals, parsed.id!, parsed.currentYear!),
    pendingPromotionOffer: parsed.pendingPromotionOffer ?? null,
    prison: parsed.prison ?? null,
    criminalRecord: typeof parsed.criminalRecord === 'number' ? parsed.criminalRecord : 0,
    politicalCorruption:
      typeof parsed.politicalCorruption === 'number' ? parsed.politicalCorruption : 0,
    politicalPromotionBoost:
      typeof parsed.politicalPromotionBoost === 'number' ? parsed.politicalPromotionBoost : 0,
    // Keep valid continuous heat/reputation precision in both portable and raw
    // storage loads; bound only genuinely out-of-range legacy values.
    galactic_heat: typeof parsed.galactic_heat === 'number' && Number.isFinite(parsed.galactic_heat) ? Math.max(0,Math.min(100,parsed.galactic_heat)) : 0,
    factionRep:parsed.factionRep&&typeof parsed.factionRep==='object'&&!Array.isArray(parsed.factionRep)?Object.fromEntries(Object.entries(parsed.factionRep).filter(([key,value])=>!FORBIDDEN_IMPORT_KEYS.has(key)&&typeof value==='number'&&Number.isFinite(value)).map(([key,value])=>[key,Math.max(-100,Math.min(100,value))])):{},
    forceSensitive:parsed.forceSensitive===true,
    forceLevel:typeof parsed.forceLevel==='number'&&Number.isFinite(parsed.forceLevel)?parsed.forceLevel:0,
    forceAlignment:typeof parsed.forceAlignment==='number'&&Number.isFinite(parsed.forceAlignment)?parsed.forceAlignment:0,
    activities_this_year:
      parsed.activities_this_year &&
      typeof parsed.activities_this_year === 'object' &&
      !Array.isArray(parsed.activities_this_year)
        ? parsed.activities_this_year
        : {},
    generation: typeof parsed.generation === 'number' && parsed.generation >= 1 ? parsed.generation : 1,
    dynastyName:
      typeof parsed.dynastyName === 'string' && parsed.dynastyName.trim().length > 0
        ? parsed.dynastyName
        : extractDynastySurname(parsed.name ?? 'Citizen'),
    parentSummary: parsed.parentSummary ?? null,
    familyPrologue: parsed.familyPrologue,
    familyStructure: parsed.familyStructure,
    careerHistory: upgradedCareerHistory,
    highestRankTier: Math.max(
      1,
      holdsAltSovereign ? 15 : 1,
      typeof parsed.highestRankTier === 'number' ? parsed.highestRankTier : 1,
      ...upgradedCareerHistory.filter(e=>e.source!=='sovereign-scenario').map((e) => (typeof e?.rankTier === 'number' ? e.rankTier : 1))
    ),
    retirement: parsed.retirement ?? null,
    minigameStats: parsed.minigameStats ?? emptyMinigameStats(),
    galacticState: upgradedGalacticState,
    rivals: Array.isArray(parsed.rivals) ? parsed.rivals : [],
    shipCrew: Array.isArray(parsed.shipCrew) ? parsed.shipCrew : [],
    activeStoryArcs: Array.isArray(parsed.activeStoryArcs) ? parsed.activeStoryArcs : [],
    completedStoryArcIds: Array.isArray(parsed.completedStoryArcIds) ? parsed.completedStoryArcIds : [],
    heirloomId: parsed.heirloomId ?? null,
    statProfile: parsed.statProfile,
    statProgress:
      parsed.statProgress && typeof parsed.statProgress === 'object' ? parsed.statProgress : {},
    housingTierId: parsed.housingTierId ?? 'spacer_berth',
    realEstate:restoreRealEstateState(parsed.realEstate,parsed.currentYear!,parsed.housingTierId),
    dailyLife: parsed.dailyLife
      ? ensureDailyLifeState(parsed as CharacterState)
      : undefined,
    frontier: parsed.frontier
      ? ensureFrontierState(parsed as CharacterState)
      : undefined,
    youthTrackId: parsed.youthTrackId ?? null,
    activeInjury: parsed.activeInjury ?? null,
    mythicActionsUsedThisYear: Array.isArray(parsed.mythicActionsUsedThisYear)
      ? parsed.mythicActionsUsedThisYear
      : [],
    sovereigntyActionsUsedThisYear: Array.isArray(parsed.sovereigntyActionsUsedThisYear)
      ? parsed.sovereigntyActionsUsedThisYear
      : [],
    sovereigntyActionCooldowns:
      parsed.sovereigntyActionCooldowns &&
      typeof parsed.sovereigntyActionCooldowns === 'object' &&
      !Array.isArray(parsed.sovereigntyActionCooldowns)
        ? parsed.sovereigntyActionCooldowns
        : {},
    world: restoreWorld(parsed.world),
    destinies: restoreDestinies(parsed.destinies),
    legends: restoreLegends(parsed.legends, parsed.age),
    farshore: restoreSector(parsed.farshore),
    winds: storedWinds(parsed.winds),
    fieldHistory: restoreHistory(parsed.fieldHistory),
    apprenticeship: readApprenticeship(parsed.apprenticeship, {id:parsed.id!, age:parsed.age??0, currentYear:parsed.currentYear!}),
    lastBudget: parsed.lastBudget && [parsed.lastBudget.year,parsed.lastBudget.expected,parsed.lastBudget.actual,
      parsed.lastBudget.recurring,parsed.lastBudget.shipment,parsed.lastBudget.events].every(Number.isFinite) ? {...parsed.lastBudget,receipt:sanitizeAnnualReceipt(parsed.lastBudget.receipt,parsed.id??"",parsed.lastBudget.year,parsed.lastBudget.actual)} : undefined,
    homecoming: readHome(parsed.homecoming),
    mail: loadMail(parsed.mail),
    serviceRecord: restoreServiceRecord(parsed.serviceRecord),
    militaryCombat: ensureMilitaryCombatState(parsed.militaryCombat),
    commandState: parsed.commandState
      ? ensureCommandHierarchyState(parsed as CharacterState)
      : undefined,
    debtState: ensureDebtState({ debtState: parsed.debtState }),
    underworldNetwork: parsed.underworldNetwork
      ? ensureUnderworldSmugglingState(parsed as CharacterState)
      : undefined,
    loreMastery: sanitizeLoreMasteryState(parsed.loreMastery),
    decisionRipples: sanitizeDecisionRipples(parsed.decisionRipples),
    electionState: ensureElectionState({ electionState: parsed.electionState }),
    lastingScars: Array.isArray(parsed.lastingScars) ? parsed.lastingScars : undefined,
    pendingCourtMartial: parsed.pendingCourtMartial ?? null,
    pendingAssetBuybacks: Array.isArray(parsed.pendingAssetBuybacks)
      ? parsed.pendingAssetBuybacks
      : undefined,
    outerRimAlias: parsed.outerRimAlias ?? null,
    activeMarriagePact: parsed.activeMarriagePact ?? null,
    forceChildDecisions:
      parsed.forceChildDecisions && typeof parsed.forceChildDecisions === 'object'
        ? parsed.forceChildDecisions
        : undefined,
    senateCoalitionMeasures: Array.isArray(parsed.senateCoalitionMeasures)
      ? parsed.senateCoalitionMeasures
      : undefined,
    expansionPackState: parsed.expansionPackState,
    eraPrologueDecisions:
      parsed.eraPrologueDecisions && typeof parsed.eraPrologueDecisions === 'object'
        ? parsed.eraPrologueDecisions
        : undefined,
    pinnedTodayGoalId: parsed.pinnedTodayGoalId ?? null,
    businessEmpire: sanitizeBusinessEmpireState(parsed.businessEmpire,parsed.currentYear),
    dynastyLegacy: sanitizeDynastyLegacyState(parsed.dynastyLegacy),
    relationships: Array.isArray(parsed.relationships)
      ? parsed.relationships
          .filter((r): r is NonNullable<typeof r> => Boolean(r) && typeof r === 'object')
          .map((r, idx) => ({
            ...r,
            coParentId: typeof r.coParentId==="string"?r.coParentId:undefined,
            custody: readChildCustody(r.custody,parsed.currentYear??0),
            lifePathFocus: r.lifePathFocus && Object.hasOwn(schoolFocuses,r.lifePathFocus) ? r.lifePathFocus : undefined,
            ownYouthInterest:readChildInterest(r.ownYouthInterest,r,parsed.currentYear??0),
            youthPeerOrigin:r.youthPeerOrigin&&r.youthPeerOrigin.owner===parsed.id&&r.youthPeerOrigin.contactId===r.id&&Number.isSafeInteger(r.youthPeerOrigin.year)&&r.youthPeerOrigin.year<=(parsed.currentYear??0)&&Number.isInteger(r.youthPeerOrigin.age)&&r.youthPeerOrigin.age>=0&&r.youthPeerOrigin.age<=16&&typeof r.youthPeerOrigin.planetId==='string'?r.youthPeerOrigin:undefined,
            sharedLife: readSharedLife(r.sharedLife, parsed.id ?? "", parsed.age ?? 0),
            personality:readPersonIdentity(r.personality),
            personalBond:readPersonalBond(r.personalBond,parsed.id??"",parsed.currentYear??0,r.id,identityFor(r).key),
            autonomousLife: readContactLife(r.autonomousLife,r.id,parsed.id??"",parsed.currentYear??0),
            id: typeof r.id === 'string' && r.id ? r.id : `rel_migrated_${idx}`,
            name: typeof r.name === 'string' && r.name ? r.name : 'Galactic Contact',
            role: typeof r.role === 'string' && r.role ? r.role : 'Acquaintance',
            species: typeof r.species === 'string' && r.species ? r.species : 'Human',
            affinity: typeof r.affinity === 'number' && Number.isFinite(r.affinity) ? r.affinity : 50,
          }))
      : [],
    milestoneArchive: readMilestoneArchive(parsed.milestoneArchive, parsed.id!, parsed.currentYear, parsed.age),
    chronicle: Array.isArray(parsed.chronicle) ? parsed.chronicle : [],
  };
  restored.relationships=restored.relationships.map(r=>{
    const term=readPredecessorDetention(r,restored);
    return {...r,predecessorDetention:term,...(term&&restored.currentYear<term.releaseYear?{detained:true,autonomousLife:undefined,bailCost:undefined}:{})};
  });
  restored.promotionGoal=readPromotionGoal(parsed.promotionGoal,restored);
  restored.debtState=readCreditDebt(parsed.debtState,restored);
  restored.regionalCauses=readRegionalLedger(parsed.regionalCauses,restored);
  restored.winds=restoreFreightManifest(restored);
  restored.allegianceReview=readAllegianceReview(parsed.allegianceReview,restored);
  restored.lastAllegianceChange=readLastAllegianceChange(restored,parsed.lastAllegianceChange);
  restored.socialGalaxy = readSocialGalaxy(parsed.socialGalaxy,restored);
  restored.interwoven = readInterwovenBook(parsed.interwoven,restored);
  restored.careerWork = readCareerWork(parsed.careerWork,restored);
  restored.careerProject=readCareerProjects(parsed.careerProject,restored);
  restored.formative = readFormativeBook(parsed.formative,restored);
  if(parsed.replay!==undefined){const replay=readReplayRun(parsed.replay,restored);if(!replay)return null;restored.replay=replay;}
  if(parsed.sovereignScenario!==undefined){
    const record=sovereignScenarioRecord(restored);
    if(!record)return null;
    restored.sovereignScenario=record;
    restored.highestRankTier=Math.max(1,...restored.careerHistory.filter(h=>h.source!=='sovereign-scenario').map(h=>h.rankTier));
    const treasury=readSovereignTreasury(parsed.sovereignTreasury,restored);if(!treasury)return null;
    restored.sovereignTreasury=treasury;
  }else if(restored.careerHistory.some(h=>h.source==='sovereign-scenario')||(['sovereign_emperor','sovereign_chancellor'].includes(restored.replay?.templateId??'')&&restored.replay?.mode!=='free'))return null;
  else if(parsed.sovereignTreasury!==undefined){const treasury=readSovereignTreasury(parsed.sovereignTreasury,restored);if(!treasury||treasury.source!=='earned')return null;restored.sovereignTreasury=treasury;}
  if(parsed.youthJourney)restored.youthJourney=ensureYouthJourneyState(restored);
  restored.spouseCareer = getSpouseCareerInfo(restored);
  const sanitizedAp = sanitizeApStateForLoad(restored);
  restored.annualApLedger = sanitizedAp.annualApLedger;
  restored.maxActionsPerYear = sanitizedAp.maxActionsPerYear;
  restored.actionsRemaining = sanitizedAp.actionsRemaining;
  restored.careerNetwork=restoreFamilyReferral(restored,parsed.annualApLedger?.actionUsage?.[FAMILY_REFERRAL_AP_KEY]);
  restored.careerNetwork=restoreCareerDisruptions(restored);
  restored.apexPromotionProof=readApexProof(restored);
  // Do not decide whether an event is obsolete using an unloaded or unrelated
  // era registry. The hydrated-era recovery step will resolve or dismiss it.
  const aligned = alignArchiveAfterChronicleDedupe(restored,dedupeChronicleEntries(restored.chronicle));
  const safe = restoreGuardianRescue(sanitizePendingMobility(captureMilestoneArchive(enforceAttributeHardCaps({...aligned.state,guardianRescueReceipts:readGuardianReceipts(parsed.guardianRescueReceipts,aligned.state)}),undefined,aligned.discarded)));
  safe.historicalCrossroads=readHistoricalCrossroads(safe);
  safe.sovereignCouncil=sanitizeSovereignCouncil(safe);
  if (register) {
    registerProceduralStateContent(safe);
    registerElectedOfficeJobFromState(safe);
  }
  return safe;
}

const unavailableWrite=(error:string):SlotWriteResult=>({success:false,revision:null,durable:'none',error});
export function saveGameState(state: CharacterState, slotId?: SaveSlotId, activate = true, expectedRevision?:string|null): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return saveCharacterToSlot(state, slotId ?? getActiveSaveSlotId(), activate,expectedRevision).success;
  } catch {return false;}
}
/** For launch/import and other explicit handoffs, wait for verified storage. */
export async function saveGameStateDurable(state:CharacterState,slotId?:SaveSlotId,activate=true,expectedRevision?:string|null):Promise<SlotWriteResult>{
  try {
    if(typeof window==='undefined')return unavailableWrite('Save storage is unavailable.');
    return await saveCharacterToSlotDurable(state,slotId??getActiveSaveSlotId(),activate,expectedRevision);
  }catch{return unavailableWrite('Could not confirm durable save.');}
}

export function loadGameState(slotId?: SaveSlotId): CharacterState | null {
  try {
    if (typeof window === 'undefined') return null;
    const rawFromSlot = loadRawStateFromSlot(slotId ?? getActiveSaveSlotId());
    if (rawFromSlot) return migrateCharacterState(rawFromSlot);
    // An empty target must not silently load another timeline's mirror.
    return null;
  } catch {return null;}
}

type ImportResult={success:boolean;state:CharacterState|null;message:string};
function validateImport(rawJson:string):ImportResult{
 const parsed=parseImportedSaveJson(rawJson);
 if(!parsed.success||!parsed.state)return {success:false,state:null,message:parsed.error??'Import failed.'};
 const migrated=migrateCharacterState(parsed.state,false);
 return migrated?{success:true,state:migrated,message:`Validated ${migrated.name}.`}:{success:false,state:null,message:'Save file version or structure is incompatible.'};
}
function committedImport(state:CharacterState,slot:SaveSlotId,result:SlotWriteResult):ImportResult{
 if(!result.success)return {success:false,state:null,message:result.error??'Import was not saved.'};
 registerProceduralStateContent(state);registerElectedOfficeJobFromState(state);
 return {success:true,state,message:`Imported ${state.name} into ${slot.replace('_',' ').toUpperCase()}.`};
}
export function importGameStateFromJson(rawJson:string,targetSlotId?:SaveSlotId,expectedRevision?:string|null):ImportResult{
 const validated=validateImport(rawJson);if(!validated.success||!validated.state)return validated;
 // Retain the existing pure fixture/CLI path, never label it a durable import.
 if(typeof window==='undefined'&&!targetSlotId)return validated;
 if(typeof window==='undefined')return {success:false,state:null,message:'Save storage is unavailable.'};
 try{const slot=targetSlotId??getActiveSaveSlotId();return committedImport(validated.state,slot,saveCharacterToSlot(validated.state,slot,true,expectedRevision));}
 catch{return {success:false,state:null,message:'Could not confirm imported save.'};}
}
export async function importGameStateFromJsonDurable(rawJson:string,targetSlotId?:SaveSlotId,expectedRevision?:string|null):Promise<ImportResult>{
 const validated=validateImport(rawJson);if(!validated.success||!validated.state)return validated;
 try{const slot=targetSlotId??getActiveSaveSlotId();return committedImport(validated.state,slot,await saveGameStateDurable(validated.state,slot,true,expectedRevision));}
 catch{return {success:false,state:null,message:'Could not confirm imported save.'};}
}

export function clearGameState():boolean {
  try{return deleteSaveSlot(getActiveSaveSlotId()).success;}catch{return false;}
}
export async function clearGameStateDurable(expectedRevision?:string|null):Promise<SlotWriteResult>{
 try{return await deleteSaveSlotDurable(getActiveSaveSlotId(),expectedRevision);}catch{return unavailableWrite('Could not confirm save deletion.');}
}
