import type { CharacterGender, StatModifiers } from './catalog';
import type { CharacterState } from './character';
import type { EstateWillPlanId } from './divergence';
import type { WillDirectiveId } from './world';

export interface RelationshipRecord {
  coParentId?: string;
  custody?: import("../familyRealism").ChildCustody;
  serviceIdentity?: {owner:string;slot:string;replacement:number;tours:number;trust?:number;status:import("./combat").MilitarySquadmateRecord["status"];lastPost:string;metYear?:number;factionId?:string};
  workplaceEmployer?: string;
  lifePathFocus?: import("../lifePath").SchoolFocus;
  ownYouthInterest?: import("../people/formativeModel").ChildInterest;
  youthPeerOrigin?: {owner:string;contactId:string;year:number;age:number;planetId:string};
  sharedLife?: import("../sharedLife").SharedLife;
  autonomousLife?: import("../contactLives").ContactLife;
  personality?: import("../people/model").PersonIdentity;
  personalBond?: import("../people/model").PersonalBond;
  closeTie?: import('../tieStories').CloseTie;
  friendsOnlyWith?: string;
  id: string;
  name: string;
  role: string;
  species: string;
  gender?: CharacterGender;
  affinity: number;
  married?: boolean;
  isChild?: boolean;
  age?: number;
  birthYear?: number;
  isTwin?: boolean;
  twinGroupId?: string;
  speciesId?: string;
  forceSensitive?: boolean;
  birthPlanetId?: string;
  birthHomeworld?: string;
  currentPlanetId?: string;
  currentHomeworld?: string;
  mentorshipPoints?: number;
  mentorStatBonuses?: {
    intellect?: number;
    combat?: number;
    charisma?: number;
    forceLevel?: number;
  };
  lastMentoredYear?: number;
  relationTitle?: string;
  occupation?: string;
  careerTier?: ParentCareerTier;
  loreBio?: string;
  alive?: boolean;
  deceasedYear?: number;
  causeOfDeath?: string;
  lastAdvisedYear?: number;
  detained?: boolean;
  detentionReason?: string;
  /** The living predecessor’s actual remaining sentence at the handoff. */
  predecessorDetention?: {parentId:string;handoffYear:number;releaseYear:number};
  bailCost?: number;
  addiction?: string | null;
  academyId?: string | null;
  isInLaw?: boolean;
}

export type FamilyStructureType =
  | 'two_parents'
  | 'single_parent'
  | 'adoptive_guardians'
  | 'orphan';

export type ParentCareerTier = 'modest' | 'established' | 'elite';

export interface PreGameParentDraft {
  id: string;
  name: string;
  roleLabel: 'Mother' | 'Father' | 'Guardian' | 'Adoptive Parent';
  relationshipRole: 'Parent' | 'Guardian';
  speciesId: string;
  speciesName: string;
  occupation: string;
  careerTier: ParentCareerTier;
  age: number;
  alive: boolean;
  startingAffinity: number;
  loreBio: string;
  causeOfDeath?: string;
}

export interface FamilyBackgroundSeed {
  structure: FamilyStructureType;
  structureLabel: string;
  parents: PreGameParentDraft[];
  familyPrologue: string;
}

export interface ParentLegacySummary {
  name: string;
  eraId: string;
  diedYear: number | null;
  highestTitle: string;
  inheritedCredits: number;
  inheritedStarshipsCount: number;
}

export interface ChildInheritancePreview {
  debt:number;
  custodian:boolean;
  gift:number;
  beneficiaryId?:string;
  directive:WillDirectiveId;
  creditsShare: number;
  starshipIds: string[];
  assetIds: string[];
  realEstatePropertyIds?: string[];
  venueIds?: string[];
  isPosthumous: boolean;
  childrenCount: number;
  trustBonus?: number;
}

/** A settlement prepared from the same estate calculation used by the successor.
 * No independent reward entitlement is created by this record. */
export interface VaultScenarioReceipt {
  version: 1;
  parentId: string;
  heirId: string;
  sourceYear: number;
  sourceEraId: string;
  targetYear: number;
  targetEraId: string;
  /** Known only when this scenario starts from an actual selected child record. */
  birthplace?: {childId:string;planetId:string};
  /** This is an alternate-life scenario, not a settlement of a documented estate. */
  mode: 'vault_scenario';
}

/** Snapshot of the parent only; separate from regulated loan principal. */
export interface EstateBalanceDisclosure {
  signedCredits: number;
  overdraftLiability: number;
}

export interface HandoffReceipt {
  version: 1;
  id: string;
  parentId: string;
  heirId: string;
  childRelationshipId: string;
  /** Optional on older receipts. An explicit unknown never becomes the opening station. */
  birthplace?: {status:'recorded';childRelationshipId:string;planetId:string;planetName?:string}|{status:'unknown';childRelationshipId:string};
  year: number;
  mode: 'early' | 'posthumous';
  willDirectiveId: UnifiedWillDirectiveId;
  eligibleChildIds: string[];
  inheritance: ChildInheritancePreview;
  company: { name?: string; beneficiary?: string; receives: boolean; transfers: boolean; stake: number };
  consortium: { name?: string; beneficiary?: string; receives: boolean; transfers: boolean; stake: number };
  grossCredits: number;
  /** Absent in older receipts; never infer an unrecorded signed balance. */
  parentBalance?: EstateBalanceDisclosure;
  transferredCredits: number;
  transferredStarshipIds: string[];
  transferredAssetIds: string[];
  transferredPropertyIds: string[];
  transferredVenueIds: string[];
}

export interface ContinueAsChildResult {
  state: CharacterState;
  success: boolean;
  message: string;
  inheritedCredits: number;
}

export type UnifiedWillDirectiveId =
  | 'equal_children'
  | 'primary_heir'
  | 'spouse_and_heirs'
  | 'institution_endowment'
  | 'galactic_charity';

export interface ReconciledWillState {
  unifiedId: UnifiedWillDirectiveId;
  directive: WillDirectiveId;
  estateWillPlan: EstateWillPlanId;
  label: string;
  summary: string;
  willFiled: boolean;
  grantsCharityBonus: boolean;
  grantsInstitutionEndowment: boolean;
  grantsEldestVaultBonus: boolean;
}

export interface SuccessionHeirPreviewEntry {
  childId: string;
  name: string;
  age: number;
  species: string;
  gender: CharacterGender | string | undefined;
  affinity: number;
  birthHomeworld: string;
  currentPlanetId: string;
  currentHomeworld: string;
  isOnParentPlanet: boolean;
  forceSensitive: boolean;
  mentorshipPoints: number;
  canMentorThisYear: boolean;
  isDesignatedHeir: boolean;
  isEffectiveBeneficiary: boolean;
  isBackupHeir: boolean;
  posthumousPreview: ChildInheritancePreview;
  earlyTransferPreview: ChildInheritancePreview;
  startingStatsEstimate: {
    intellect: number;
    combat: number;
    charisma: number;
    forceLevel: number;
  };
}

export interface SuccessionReadinessPreview {
  age: number;
  isAge50Plus: boolean;
  hasLivingChildren: boolean;
  reconciledWill: ReconciledWillState;
  grossCredits: number;
  parentBalance: EstateBalanceDisclosure;
  /** Outstanding recorded loan principal and verified public restitution, not the already-signed overdraft. */
  totalDebt: number;
  publicRestitution: number;
  netEstate: number;
  institutionEndowmentGift: number;
  institutionName: string | null;
  spouseReserve: number;
  livingSpouseName: string | null;
  charityAllocation: number;
  primaryHeirId: string | undefined;
  primaryHeirName: string | null;
  backupHeirId: string | undefined;
  backupHeirName: string | null;
  usingBackupFallback: boolean;
  starshipsCount: number;
  assetsCount: number;
  hasStronghold: boolean;
  testamentTrustCredits: number;
  testamentMotto: string | null;
  heirs: SuccessionHeirPreviewEntry[];
}

export interface StatCheck {
  stat: 'intelligence' | 'intellect' | 'combat' | 'charisma' | 'health' | 'forceLevel';
  threshold: number;
}

export interface BranchingEventOutcome {
  text: string;
  stat_changes: StatModifiers;
  credits_delta: number;
  reputation_delta: Record<string, number>;
  death_chance: number;
  force_alignment_delta?: number;
  grant_faction?: string;
  fire_from_job?: boolean;
  jail_years?: number;
  corruption_delta?: number;
  heat_delta?: number;
  stability_delta?: number;
  impeach_or_demote?: boolean;
  rival_seize_planets?: number;
  repeal_newest_decree?: boolean;
  rival_power_shift?: number;
  move_to_planet_id?: string;
  assign_job_id?: string;
  min_force_level?: number;
  parent_affinity_delta?: number;
}
