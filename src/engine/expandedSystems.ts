export {
  MAX_TOTAL_CREW,
  STARSHIP_CREW_CATALOG,
  getMaxCrewCapacity,
  getCrewPassiveBonuses,
  checkCrewRecruitEligibility,
  recruitShipCrew,
  dismissShipCrew,
} from './expansion/crew';
export type { RngFn } from './expansion/crew';
export {
  HALL_OF_FAME_STORAGE_KEY,
  LEGACY_HEIRLOOMS,
  getHeirloomById,
  getUnlockedHeirlooms,
  buildHallOfFameEntry,
  loadHallOfFame,
  saveHallOfFameEntry,
  clearHallOfFame,
} from './expansion/hallOfFame';
export {
  MAX_ACTIVE_STORY_ARCS,
  STORY_ARCS_CATALOG,
  checkStoryArcStartEligibility,
  startStoryArc,
  advanceStoryArcStage,
} from './expansion/storyArcs';
export {
  MAX_ACTIVE_RIVALS,
  getEraAccurateRivalTemplates,
  getEffectiveStatForExpanded,
  maybeSpawnAnnualRival,
  resolveAnnualRivalPressure,
  scanForRivalLead,
  resolveRivalEncounter,
} from './expansion/rivals';
