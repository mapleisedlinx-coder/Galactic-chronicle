export {
  ADOPTION_COST,
  MIN_PARENT_AGE,
  MAX_CHILDREN,
  CHILD_FIRST_NAMES,
  DEFAULT_SPECIES_BIRTH_PROFILE,
  SPECIES_BIRTH_PROFILES,
  getSpeciesBirthProfile,
  countBiologicalBirthsInYear,
  getAnnualBirthQuotaStatus,
  canCourtRelationship,
  courtCompanion,
  haveChildWithPartner,
  adoptFoundling,
  type SpeciesBirthProfile,
  type AnnualBirthQuotaStatus,
} from './dynasty/parenthood';
export {
  reconcileWillDirectives,
  setUnifiedEstateWill,
  designateDynastyHeir,
  calculateChildInheritance,
  getSuccessionReadinessPreview,
} from './dynasty/estate';
export { continueAsChild } from './dynasty/succession';
export { mentorDynastyChild, relocateChildToParentPlanet } from './dynasty/mentorship';
