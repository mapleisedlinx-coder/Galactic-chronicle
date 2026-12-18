import type { InventoryTarget } from '../engine/inventory';
import { Letters, TradeWinds } from './LazyConsoles';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Baby,
  BookOpen,
  Coins,
  Compass,
  Crown,
  Dumbbell,
  Gamepad2,
  GraduationCap,
  House,
  Heart,
  Lock,
  Rocket,
  Scale,
  ShieldAlert,
  ShoppingBag,
  Skull,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  CharacterState,
  LifeAssetType,
  CrimeSidegig,
  ForceAlignmentTag,
  FunMinigameDef,
  GameCatalog,
  RelationshipInteractionType,
} from '../engine/types';
import { FamilyOverhaulBar } from './LivingLifeOverhaulCards';
import { MedalRibbonSvg } from './FactionAndRankSvg';
import { ShipModuleAndGearSvg, StarshipBlueprintSvg } from './StarshipBlueprintSvg';
import { SceneBackdropBanner, ActivitySceneThumb } from './SceneBackdropBanner';
import { CINEMATIC_SCENES, resolveActivitySceneVisual } from '../engine/visualAtmosphere';
import {
  ADOPTION_COST,
  ADULT_AGE,
  bribePrisonGuard,
  buyMarketAsset,
  calculateChildInheritance,
  canCourtRelationship,
  checkActivityEligibility,
  checkCrimeEligibility,
  checkForcePowerEligibility,
  checkFunMinigameEligibility,
  checkStarshipEligibility,
  donateGalacticCharity,
  enrollEducation,
  evaluateLifeRibbons,
  formatGalacticYear,
  fundEndgameProject,
  getAvailableStarshipsForEra,
  getCharacterCareerTier,
  getCrimeRankLabel,
  getCurrentPlanet,
  getEducationSalaryMultiplier,
  getFactionById,
  getGenderLabel,
  getLegacyScore,
  getMarketPrice,
  getPlayableChildren,
  getVisibleActivitiesForCharacter,
  hirePrisonLawyer,
  interactWithRelationship,
  isChildRelationship,
  joinPrisonGang,
  launderCredits,
  MAX_CHILDREN,
  MIN_PARENT_AGE,
  prisonYardWorkout,
  publishHoloMemoirs,
  sellMarketAsset,
  startPrisonRiot,
  STARSHIP_CREW_CATALOG,
  getMaxCrewCapacity,
  getCrewPassiveBonuses,
  checkCrewRecruitEligibility,
  recruitShipCrew,
  dismissShipCrew,
  HOUSING_TIERS,
  YOUTH_TRACKS,
  applyMedicalTreatment,
  getHousingTierById,
  getMedicalTreatmentOptions,
  getSpouseCareerInfo,
  getWarAndDiplomacyEconomyModifiers,
  selectHousingTier,
  selectYouthTrack,
  ensureHolocronLegacyState,
  executeHolocronLegacyAction,
  explorePlanetDistrict,
  getPlanetDistrictExpeditions,
  mentorDynastyChild,
  relocateChildToParentPlanet,
  AGE_GATES,
  MEET_NEIGHBOR_COST,
  WEDDING_STYLE_OPTIONS,
  ensureDailyLifeState,
  ensureDeepLifeState,
  getActiveLivingSpouse,
  getActiveRoommate,
  getEffectiveAnnualHousingCost,
  getPlanetaryLivingAlmanac,
  goOnPlanetaryDate,
  hostCulturalWedding,
  isKinIneligibleForRomance,
  isLivingSpouseRelationship,
  meetLocalNeighbor,
  proposeWithVows,
  divorceSpouse,
  toggleRoommate,
  ensureDebtState,
  executeCreditSinkAction,
  getCreditSinkActionsForCharacter,
  getLoanOffersForCharacter,
  repayLoan,
  takeLoan,
} from '../engine/engine';
import {
  computeCombatReadinessSummary,
  computeRelationshipMilestoneInfo,
  performFamilyCheckIn,
} from '../engine/tacticalFeedback';
import { type DatapadToneKind } from '../engine/sound';
import { CollapsibleSection } from './CollapsibleSection';
import { getCollapsiblePref, setCollapsiblePref } from '../engine/collapsiblePrefs';
import { type ExpansionCommitFn } from './ExpansionPanels';
import { QuickTravelPanel } from './QuickTravelPanel';
import { SandboxSystemsPanel, type SandboxSectionId } from './SandboxSystemsPanel';
import { LifeCelebrityAndHeirloomSection } from './GalacticSystems2To7Panels';
import { EverydayLifeHubSection } from './EverydayLifeHubSection';
import { StarshipQuartersSection } from './StarshipQuartersAndTransitPanel';
import { AcePerksAndSalvagePanel } from './AcePerksAndSalvagePanel';
import { SmugglingAndAuctionSection } from './SmugglingAndAuctionSection';
import { PersonalStoryArcsSection } from './PersonalStoryArcsSection';
import { TabActionGrid, type TabActionTile } from './TabActionGrid';
import type { GameActionId } from './ActionLauncherGrid';
import { LivingCompanionsView } from './LivingCompanionsModal';
import { GalacticExchangeView } from './GalacticExchangeModal';
import { RealEstateAndHouseholdSection } from './RealEstateAndHouseholdSection';
import { RacketsAndCantinaSection } from './RacketsAndCantinaSection';
import { DeepLifeHubSection } from './DeepLifeHubSection';
import { ChallengesAndFeatsModal } from './ChallengesAndFeatsModal';
import { ProgressiveGateCard } from './ProgressiveGateCard';
import { evaluateStrategicGate } from '../engine/progressiveGates';
import { LifePetsAndDroidsSection } from './LifePetsAndDroidsSection';
import { LifePossessionsAndVenuesSection } from './LifePossessionsAndVenuesSection';
import { RecoveryAndAliasPanel } from './RecoveryAndAliasPanel';
import { MarriagePactAndForceChildCard } from './MarriagePactAndForceChildCard';

export type SelfTileId =
  | 'family'
  | 'home'
  | 'health'
  | 'daily'
  | 'travel'
  | 'ships'
  | 'shop'
  | 'pets'
  | 'gear'
  | 'crime'
  | 'legacy';

export type LifeSubTabId =
  | 'family_daily'
  | 'travel_fleet'
  | 'trade_market'
  | 'gear_force_crime'
  | 'fame_legacy'
  | SelfTileId;

interface LifePanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  showAllUnlocked?: boolean;
  onToggleShowAllUnlocked?: () => void;
  onBrowseItems?: (category: LifeAssetType, name: string) => void;
  requestedSubTab?: { tab: LifeSubTabId; nonce: number; inventory?: InventoryTarget } | null;
  activeSubTab?: LifeSubTabId;
  visibleSubTabs?: LifeSubTabId[];
  onSubTabChange?: (tab: LifeSubTabId) => void;
  onOpenGalaxyMap?: () => void;
  recentPlanetIds?: string[];
  bookmarkedPlanetIds?: string[];
  onToggleBookmarkPlanet?: (planetId: string) => void;
  onMedbayTreat?: () => void;
  onPerformActivity: (activityId: string) => void;
  onBondRelationship: (relationshipId: string) => void;
  onCourtCompanion: (relationshipId: string) => void;
  onHaveChild: (partnerId: string) => void;
  onAdoptFoundling: () => void;
  onContinueAsChild: (childId: string) => void;
  onPurchaseAsset: (assetId: string) => void;
  onTravelPlanet: (planetId: string) => void;
  onPurchaseStarship: (shipId: string) => void;
  onTrainForcePower: (powerId: string) => void;
  onLaunchFunMinigame: (mg: FunMinigameDef) => void;
  onCommitCrimeQuick: (crimeId: string) => void;
  onLaunchCrimeMinigame: (crime: CrimeSidegig) => void;
  onServePrisonLabor: () => void;
  onAttemptEscape: (method: 'bribe' | 'riot') => void;
  onLaunchEscapeSlice: () => void;
  onSelectAction?: (actionId: GameActionId) => void;
  onCommitExpansionState?: ExpansionCommitFn;
  onOpenSuccessionPreview?: () => void;
}

type LifeSectionId =
  | 'youth'
  | 'prison'
  | 'travel'
  | 'lineage'
  | 'trade'
  | 'stronghold'
  | 'loadout'
  | 'education'
  | 'exchange'
  | 'pets'
  | 'social'
  | 'daily'
  | 'minigames'
  | 'force'
  | 'shipyard'
  | 'shop'
  | 'crime'
  | 'celebrity_fame'
  | 'endgame';

const SELF_TILE_SECTIONS: Record<SelfTileId, LifeSectionId[]> = {
  home: [],
  health: [],
  family: ['social','pets'],
  daily: ['daily', 'education', 'minigames'],
  travel: ['travel', 'shipyard', 'stronghold'],
  ships: ['travel', 'shipyard', 'stronghold'],
  shop: ['exchange', 'shop', 'trade'],
  pets: ['social', 'pets'],
  gear: ['loadout', 'force', 'lineage'],
  crime: ['prison', 'crime'],
  legacy: ['endgame', 'celebrity_fame'],
};

const SELF_TILE_TO_BUCKET: Record<
  SelfTileId,
  'family_daily' | 'travel_fleet' | 'trade_market' | 'gear_force_crime' | 'fame_legacy'
> = {
  home: 'family_daily',
  health: 'family_daily',
  family: 'family_daily',
  daily: 'family_daily',
  pets: 'family_daily',
  travel: 'travel_fleet',
  ships: 'travel_fleet',
  shop: 'trade_market',
  gear: 'gear_force_crime',
  crime: 'trade_market',
  legacy: 'fame_legacy',
};

function resolveSelfTileId(tab: LifeSubTabId | undefined, isPrison: boolean): SelfTileId {
  if (isPrison) return 'crime';
  switch (tab) {
    case 'family':
    case 'pets':
    case 'family_daily':
      return 'family';
    case 'home':
    case 'health':
    case 'crime':
    case 'daily':
      return tab;
    case 'travel':
    case 'ships':
    case 'travel_fleet':
      return 'ships';
    case 'shop':
    case 'trade_market':
      return 'shop';
    case 'gear':
    case 'gear_force_crime':
      return 'gear';
    case 'legacy':
    case 'fame_legacy':
      return 'legacy';
    default:
      return 'family';
  }
}

export const LifePanel: React.FC<LifePanelProps> = React.memo(({
  state,
  catalog,
  showAllUnlocked = false,
  onToggleShowAllUnlocked,
  onBrowseItems,
  requestedSubTab,
  activeSubTab: controlledSubTab,
  visibleSubTabs,
  onSubTabChange,
  onOpenGalaxyMap,
  recentPlanetIds,
  bookmarkedPlanetIds,
  onToggleBookmarkPlanet,
  onMedbayTreat,
  onPerformActivity,
  onBondRelationship,
  onCourtCompanion,
  onHaveChild,
  onAdoptFoundling,
  onContinueAsChild,
  onPurchaseAsset,
  onTravelPlanet,
  onPurchaseStarship,
  onTrainForcePower,
  onLaunchFunMinigame,
  onCommitCrimeQuick,
  onLaunchCrimeMinigame,
  onServePrisonLabor,
  onAttemptEscape,
  onLaunchEscapeSlice,
  onSelectAction,
  onCommitExpansionState,
  onOpenSuccessionPreview,
}) => {
  const [localTile, setLocalTile] = useState<SelfTileId>(() =>
    resolveSelfTileId(controlledSubTab, Boolean(state.prison))
  );

  const visibleTileIds = useMemo<SelfTileId[]>(() => {
    if (state.prison) return ['crime'];
    const all: SelfTileId[] = ['daily', 'health', 'family', 'home', 'shop', 'ships', 'gear', 'crime', 'legacy'];
    if (!visibleSubTabs || visibleSubTabs.length === 0) return all;
    const allowedBuckets = new Set<string>(visibleSubTabs);
    return all.filter((tile) => {
      return allowedBuckets.has(SELF_TILE_TO_BUCKET[tile]) || allowedBuckets.has(tile);
    });
  }, [visibleSubTabs, state.prison]);

  const rawTile: SelfTileId = state.prison
    ? 'crime'
    : controlledSubTab
      ? resolveSelfTileId(controlledSubTab, false)
      : localTile;

  const activeTile: SelfTileId =
    visibleTileIds.length > 0 && !visibleTileIds.includes(rawTile) ? visibleTileIds[0] : rawTile;

  const [openMap, setOpenMap] = useState<Record<LifeSectionId, boolean>>(() => ({
    youth: getCollapsiblePref('self_sec_youth', true),
    prison: getCollapsiblePref('self_sec_prison', true),
    travel: getCollapsiblePref('self_sec_travel', true),
    lineage: getCollapsiblePref('self_sec_lineage', false),
    trade: getCollapsiblePref('self_sec_trade', false),
    stronghold: getCollapsiblePref('self_sec_stronghold', false),
    loadout: getCollapsiblePref('self_sec_loadout', true),
    education: getCollapsiblePref('self_sec_education', false),
    exchange: getCollapsiblePref('self_sec_exchange', false),
    pets: getCollapsiblePref('self_sec_pets', false),
    social: getCollapsiblePref('self_sec_social', false),
    daily: getCollapsiblePref('self_sec_daily', false),
    minigames: getCollapsiblePref('self_sec_minigames', false),
    force: getCollapsiblePref('self_sec_force', true),
    shipyard: getCollapsiblePref('self_sec_shipyard', false),
    shop: getCollapsiblePref('self_sec_shop', false),
    crime: getCollapsiblePref('self_sec_crime', false),
    celebrity_fame: getCollapsiblePref('self_sec_celebrity_fame', false),
    endgame: getCollapsiblePref('self_sec_endgame', false),
  }));

  const [crimeTierFilter, setCrimeTierFilter] = useState<'all' | 'petty' | 'mid' | 'major' | 'legendary'>('all');
  const [endgameCatFilter, setEndgameCatFilter] = useState<string>('all');
  const [forceFilter, setForceFilter] = useState<'all' | ForceAlignmentTag>('all');
  const [confirmSwitchChildId, setConfirmSwitchChildId] = useState<string | null>(null);
  const [openWeddingRelId, setOpenWeddingRelId] = useState<string | null>(null);
  const [friendPrenupChecked, setFriendPrenupChecked] = useState(true);
  const [featsModalOpen, setFeatsModalOpen] = useState(false);

  const activeLivingSpouse = useMemo(() => getActiveLivingSpouse(state), [state]);
  const deepLifeState = useMemo(() => ensureDeepLifeState(state), [state]);

  const handleSelectTile = (tile: SelfTileId) => {
    setLocalTile(tile);
    onSubTabChange?.(tile);
  };

  const lastHandledReqNonceRef = React.useRef<number>(requestedSubTab?.nonce ?? 0);
  useEffect(() => {
    if (requestedSubTab && requestedSubTab.nonce !== lastHandledReqNonceRef.current) {
      lastHandledReqNonceRef.current = requestedSubTab.nonce;
      const mapped = resolveSelfTileId(requestedSubTab.tab, Boolean(state.prison));
      handleSelectTile(mapped);
    }
  }, [requestedSubTab, state.prison]);

  const isIncarcerated = Boolean(state.prison);
  useEffect(() => {
    if (isIncarcerated) {
      setLocalTile('crime');
      setOpenMap((prev) => ({ ...prev, prison: true }));
      setCollapsiblePref('self_sec_prison', true);
    }
  }, [isIncarcerated]);

  const toggleSection = (id: LifeSectionId) => {
    setOpenMap((prev) => {
      const nextVal = !prev[id];
      setCollapsiblePref(`self_sec_${id}`, nextVal);
      return { ...prev, [id]: nextVal };
    });
  };

  const isSectionVisible = (id: LifeSectionId) => {
    if (id === 'prison' && !state.prison) return false;
    if (id === 'youth' && (!state.alive || state.age > 16)) return false;
    return SELF_TILE_SECTIONS[activeTile].includes(id);
  };

  const isSectionOpen = (id: LifeSectionId) => {
    if (id === 'prison' && state.prison) return openMap.prison;
    return openMap[id];
  };

  const runExpansion = (
    res: { state: CharacterState; success: boolean; message: string },
    winTone: DatapadToneKind = 'confirm',
    failTone: DatapadToneKind = 'alert'
  ) => {
    if (!onCommitExpansionState) return;
    const synced = res.success
      ? { ...res.state, unlockedRibbonIds: evaluateLifeRibbons(res.state, catalog).unlockedRibbonIds }
      : res.state;
    onCommitExpansionState(synced, res.message, res.success ? winTone : failTone);
  };

  const availableActivities = useMemo(() => getVisibleActivitiesForCharacter(state, catalog), [state, catalog]);
  const clinic = availableActivities.find(a => a.id === 'bacta_treatment');
  const visibleActivities = availableActivities.filter(a => a !== clinic);
  const clinicCheck = clinic && checkActivityEligibility(state, clinic);
  const children = useMemo(() => getPlayableChildren(state), [state]);
  const liveInheritance = useMemo(() => calculateChildInheritance(state, false), [state]);
  const dailyLifeState = useMemo(() => ensureDailyLifeState(state), [state]);
  const livingAlmanac = useMemo(() => getPlanetaryLivingAlmanac(state, catalog), [state, catalog]);
  const activeRoommate = useMemo(() => getActiveRoommate(state), [state]);
  const housingRentInfo = useMemo(() => getEffectiveAnnualHousingCost(state), [state]);
  const combatReadiness = useMemo(
    () => computeCombatReadinessSummary(state, catalog),
    [state, catalog]
  );
  const livingRelationshipsCount = useMemo(
    () => state.relationships.filter((r) => r.alive !== false).length,
    [state.relationships]
  );
  const actionsLocked =
    !state.alive ||
    Boolean(state.prison) ||
    state.actionsRemaining <= 0 ||
    Boolean(state.pendingEventId) ||
    Boolean(state.pendingTransitionId) ||
    Boolean(state.pendingCareerMilestoneId);
  const canAdopt =
    !actionsLocked &&
    state.age >= MIN_PARENT_AGE &&
    state.credits >= ADOPTION_COST &&
    children.length < MAX_CHILDREN;
  const isYouth = state.age < ADULT_AGE;
  const visibleFunMinigames = useMemo(
    () =>
      catalog.minigames.funMinigames.filter(
        (m) => !m.requiresForceSensitive || state.forceSensitive
      ),
    [catalog.minigames.funMinigames, state.forceSensitive]
  );
  const prisonActionDisabled =
    !state.alive || state.actionsRemaining <= 0 || Boolean(state.pendingTransitionId);

  const currentPlanet = getCurrentPlanet(state, catalog);
  const eraStarships = useMemo(
    () => getAvailableStarshipsForEra(catalog, state.eraId),
    [catalog, state.eraId]
  );
  const filteredForcePowers = useMemo(
    () =>
      (catalog.forcePowers ?? []).filter((p) =>
        forceFilter === 'all' ? true : p.alignment === forceFilter
      ),
    [catalog.forcePowers, forceFilter]
  );

  // Unified Empire metrics
  const legacyScore = useMemo(() => getLegacyScore(state, catalog), [state, catalog]);
  const ribbons = catalog.life.ribbons ?? [];
  const unlockedRibbons = useMemo(
    () => new Set(state.unlockedRibbonIds ?? []),
    [state.unlockedRibbonIds]
  );
  const notoriety = state.crimeNotoriety ?? 0;
  const crimeRank = getCrimeRankLabel(notoriety);
  const eduMult = useMemo(() => getEducationSalaryMultiplier(state, catalog), [state, catalog]);
  const playerTier = useMemo(() => getCharacterCareerTier(state, catalog), [state, catalog]);
  const totalSharesOwned = useMemo(
    () => Object.values(state.portfolio ?? {}).reduce((sum, h) => sum + (h?.shares ?? 0), 0),
    [state.portfolio]
  );

  const handleOpenShipyard = () => {
    handleSelectTile('ships');
    setOpenMap((prev) => ({ ...prev, shipyard: true }));
    window.setTimeout(() => {
      document.getElementById('era-shipyard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const petCompanionCount =
    (state.ownedPets?.length ?? 0) +
    (state.customDroids?.length ?? 0) +
    (state.tamedCreatures?.length ?? 0);
  const eduPct = Math.round((eduMult - 1) * 100);
  const housingTier = useMemo(
    () => getHousingTierById(state.housingTierId),
    [state.housingTierId]
  );

  const propertyCount = state.realEstate?.properties?.length ?? 0;
  const racketCount = state.underworldCantina?.rackets?.length ?? 0;

  const allSelfTiles: Array<TabActionTile<SelfTileId>> = [
    { id: 'daily', label: isYouth ? 'School & life' : 'Daily life', icon: GraduationCap, badge: eduPct > 0 ? `+${eduPct}%` : undefined },
    { id: 'health', label: 'Health', icon: Heart, alert: Boolean(state.activeInjury || state.stats.health < 75), badge: state.activeInjury ? '!' : state.stats.health + '%' },
    { id: 'family', label: 'Family', icon: Users, badge: (state.relationships.length + petCompanionCount) || undefined },
    { id: 'home', label: 'Home & style', icon: House, badge: propertyCount || undefined },
    { id: 'shop', label: 'Money', icon: ShoppingBag, badge: (state.ownedAssetIds.length + totalSharesOwned) || undefined },
    { id: 'ships', label: 'Travel', icon: Rocket, badge: state.ownedStarshipIds.length || undefined },
    {
      id: 'gear',
      label: state.forceSensitive ? 'Force & Gear' : 'Gear',
      icon: Sparkles,
      badge:
        (state.learnedForcePowerIds?.length ?? 0) > 0
          ? state.learnedForcePowerIds.length
          : undefined,
    },
    { id: 'crime', label: state.prison ? 'Cell' : 'Crime', icon: state.prison ? ShieldAlert : Skull,
      badge: state.prison ? state.prison.yearsRemaining + 'y' : racketCount || undefined, alert: Boolean(state.prison) },
    {
      id: 'legacy',
      label: 'Legacy',
      icon: Crown,
      badge: `${unlockedRibbons.size}/${ribbons.length}`,
    },
  ];

  const clinicCard = clinic && clinicCheck && (
    <button
      type="button"
      data-testid="clinic-treatment"
      disabled={!clinicCheck.eligible}
      onClick={() => onPerformActivity(clinic.id)}
      className="min-h-[44px] sm:col-span-2 rounded-lg border border-[#336666] bg-[#0f2227] p-2.5 text-left disabled:opacity-60"
    >
      <span className="flex flex-wrap items-baseline justify-between gap-2 text-xs font-semibold text-white">
        {clinic.name}
        <span className="text-[#88ecd9]">{clinic.cost.toLocaleString()} cr · 1 action</span>
      </span>
      <span className="block text-xs text-[#b4cdd3] mt-1">{clinicCheck.reasons[0] || clinic.description}</span>
    </button>
  );

  const selfTiles = allSelfTiles.filter((t) => visibleTileIds.includes(t.id));

  return (
    <div className="datapad-stack" data-testid="life-hub">
      <TabActionGrid
        ariaLabel="Self sections"
        testIdPrefix="life-subtab"
        items={selfTiles}
        activeId={activeTile}
        onChange={handleSelectTile}
        columns={3}
        summary={
          activeTile === 'health' ? (state.activeInjury?.name ?? `${state.stats.health}/100 HP · ${state.stats.morale}% morale`)
          : activeTile === 'family' ? `${livingRelationshipsCount} relationships · ${petCompanionCount} companions`
          : activeTile === 'home' ? housingTier.name
          : activeTile === 'daily' ? `${state.actionsRemaining} actions · ${currentPlanet?.name ?? state.homeworld}`
          : activeTile === 'shop' ? `${state.credits.toLocaleString()} cr · ${totalSharesOwned} shares`
          : activeTile === 'crime' ? (state.prison?.facilityName ?? `${crimeRank} · ${state.galactic_heat ?? 0}% heat`)
          : activeTile === 'gear' ? combatReadiness.readinessLabel
          : activeTile === 'legacy' ? `${legacyScore.toLocaleString()} legacy points`
          : `${currentPlanet?.name ?? state.homeworld} · ${state.ownedStarshipIds.length} ships`
        }
      />

      {activeTile === 'shop' && onCommitExpansionState && !state.prison && (
        <>
          <TradeWinds state={state} catalog={catalog} commit={onCommitExpansionState} />
          {(state.pendingAssetBuybacks?.length ?? 0) > 0 && (
            <RecoveryAndAliasPanel
              state={state}
              catalog={catalog}
              onCommitState={(next, msg, tone) =>
                onCommitExpansionState(
                  next,
                  msg ?? 'Updated estate recovery.',
                  tone === 'alert' ? 'hazard' : tone === 'nav' ? 'nav' : 'confirm'
                )
              }
            />
          )}
        </>
      )}

      {activeTile === 'crime' && onCommitExpansionState && !state.prison && (
        <RecoveryAndAliasPanel
          state={state}
          catalog={catalog}
          onCommitState={(next, msg, tone) =>
            onCommitExpansionState(
              next,
              msg ?? 'Updated identity ledger.',
              tone === 'alert' ? 'hazard' : tone === 'nav' ? 'nav' : 'confirm'
            )
          }
        />
      )}

      {activeTile === 'health' && onCommitExpansionState && (
        <>
          {/* Med-Bay Recovery: Bacta Tank Therapy vs. Cybernetic Prosthetic */}
          {(state.activeInjury || state.stats.health < 75) ? (
            <div
              data-testid="medbay-recovery-panel" data-wf-section="Med-bay & recovery"
              className="rounded-xl border border-[#5A2D35] bg-[#1A1014] p-3.5 space-y-2.5"
            >
              <SceneBackdropBanner
                src={CINEMATIC_SCENES.medbaySanctum}
                alt="Orbital med-bay bacta tank recovery chamber"
                title={
                  state.activeInjury
                    ? `Med-Bay Care · ${state.activeInjury.name}`
                    : `Med-Bay Recovery · Health ${state.stats.health}/100`
                }
                subtitle="Organic Bacta Tank Immersion or Precision Cybernetic Replacement"
                accentHex="#5EEAD4"
                heightClass="h-24"
              />
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-bold text-[#FCA5A5]">
                  Med-Bay Care: {state.activeInjury ? state.activeInjury.name : `Low Health (${state.stats.health}/100)`}
                </span>
                <span className="font-mono-tabular text-[11px] text-[#CBD5E1]">
                  Choose a treatment
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {clinicCard}
                {getMedicalTreatmentOptions(state).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!opt.available || Boolean(state.prison) || state.credits < opt.costCredits}
                    onClick={() => runExpansion(applyMedicalTreatment(state, opt.id), 'heal')}
                    className="min-h-[44px] rounded-lg border border-[#3B4B61] bg-[#121A24] p-2.5 text-left hover:border-[#4EBA87] disabled:opacity-40"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-white">{opt.title}</span>
                      <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                        {opt.costCredits.toLocaleString()} cr
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9FB0C3] mt-0.5 leading-snug">{opt.summary}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div data-testid="medbay-recovery-panel" data-wf-section="Med-bay & recovery" className="grid gap-2">
              <h3 className="font-semibold text-sm">Med-bay & recovery</h3>
              {clinicCard || <p className="text-xs text-slate-300">Specialized care appears here when injured or below 75 health.</p>}
            </div>
          )}
          <RecoveryAndAliasPanel
            state={state}
            catalog={catalog}
            onCommitState={(next, msg, tone) =>
              onCommitExpansionState(
                next,
                msg ?? 'Updated recovery status.',
                tone === 'alert' ? 'hazard' : tone === 'nav' ? 'nav' : 'confirm'
              )
            }
          />
        </>
      )}

      {activeTile === 'home' && onCommitExpansionState && (
        <>
          <RealEstateAndHouseholdSection
            state={state}
            onRunExpansion={runExpansion}
            onCommitState={onCommitExpansionState}
          />
          {state.age >= ADULT_AGE && (
            <CollapsibleSection id="life-residence" title="Residence & household income"
              meta={housingTier.name} defaultOpen={false}>
              <div data-testid="everyday-life-household-block" className="p-3 space-y-3">
              {/* Spouse Career & Shared Household Income */}
              {(() => {
                const spouseInfo = getSpouseCareerInfo(state);
                if (!spouseInfo) return null;
                return (
                  <div className="rounded-xl border border-[#243B35] bg-[#0D1716] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs">
                      <span className="font-semibold text-white">Household Partner: {spouseInfo.spouseName}</span>
                      <span className="text-[#94A3B8]"> · {spouseInfo.occupation} ({spouseInfo.sector})</span>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-[#4EBA87]">
                      +{spouseInfo.annualIncome.toLocaleString()} cr/yr Shared Income
                    </span>
                  </div>
                );
              })()}

              {/* Adult Housing & Residence Tiers */}
              {state.age >= ADULT_AGE && (
                <div className="rounded-xl border border-[#243449] bg-[#0D131B] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-white">Planetary Housing Tier</span>
                    <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                      Current: {getHousingTierById(state.housingTierId).name} (
                      {housingRentInfo.effectiveCost.toLocaleString()} cr/yr
                      {housingRentInfo.hasRoommateSplit && activeRoommate
                        ? ` · Roommate Split -${housingRentInfo.rentSavings.toLocaleString()} cr/yr with ${activeRoommate.name}`
                        : ''}
                      )
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {HOUSING_TIERS.map((tier) => {
                      const active = (state.housingTierId ?? 'spacer_berth') === tier.id;
                      const shortfall = Math.max(0, tier.minCreditsToLease - state.credits);
                      const disabled = active || Boolean(state.prison) || shortfall > 0;
                      const rentDelta = tier.annualCost - housingRentInfo.effectiveCost;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => runExpansion(selectHousingTier(state, tier.id, catalog), 'credits')}
                          className={`min-h-[44px] rounded-lg border p-2.5 text-left transition-colors ${
                            active
                              ? 'border-[#E0A43E] bg-[#1D180F] text-white'
                              : 'border-[#253142] bg-[#111720] text-[#CBD5E1] hover:border-[#38BDF8] disabled:opacity-45'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold truncate">{tier.name}</span>
                            {active && (
                              <span className="font-mono-tabular text-[10px] text-[#E0A43E] shrink-0">Active</span>
                            )}
                          </div>
                          <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                            {tier.annualCost === 0 ? 'Included' : `${tier.annualCost.toLocaleString()} cr/yr`} · {tier.annualMoraleDelta >= 0 ? `+${tier.annualMoraleDelta}` : tier.annualMoraleDelta} Morale
                          </div>
                          {!active && (
                            <div className={`font-mono-tabular text-[10px] mt-0.5 ${shortfall > 0 ? 'text-[#FCA5A5]' : rentDelta <= 0 ? 'text-[#86EFAC]' : 'text-[#F4D18C]'}`}>
                              {shortfall > 0
                                ? `Need +${shortfall.toLocaleString()} cr to lease`
                                : rentDelta === 0
                                  ? 'Same annual upkeep'
                                  : `${rentDelta > 0 ? '+' : ''}${rentDelta.toLocaleString()} cr/yr upkeep`}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              </div>
            </CollapsibleSection>
          )}
        </>
      )}

      {activeTile === 'family' && onCommitExpansionState && (
        <Letters state={state} commit={onCommitExpansionState} />
      )}
      {activeTile === 'daily' && state.age < ADULT_AGE && (
        <CollapsibleSection id="life-youth-study" title="Study focus & allowance" defaultOpen={false}>
          <div className="p-3 space-y-3">
              {/* Youth Study & Academy Focus (Ages 6-17) */}
              {state.age < 18 && (
                <div className="rounded-xl border border-[#243449] bg-[#0D131B] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-white">Youth & Academy Path (Ages 6–17)</span>
                    <span className="font-mono-tabular text-[11px] text-[#38BDF8]">
                      Active: {YOUTH_TRACKS.find((t) => t.id === state.youthTrackId)?.name ?? 'None Selected'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {YOUTH_TRACKS.map((track) => {
                      const active = state.youthTrackId === track.id;
                      const locked = Boolean(track.requiresForceSensitive && !state.forceSensitive);
                      return (
                        <button
                          key={track.id}
                          type="button"
                          disabled={locked || active}
                          onClick={() => runExpansion(selectYouthTrack(state, track.id), 'promote')}
                          className={`min-h-[44px] rounded-lg border p-2.5 text-left transition-colors ${
                            active
                              ? 'border-[#38BDF8] bg-[#102436] text-white'
                              : 'border-[#253142] bg-[#111720] text-[#CBD5E1] hover:border-[#E0A43E] disabled:opacity-40'
                          }`}
                        >
                          <div className="text-xs font-semibold">{track.name}</div>
                          <div className="text-[11px] text-[#94A3B8]">{track.subtitle}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Youth Allowance & Pocket-Money Spending (Ages 5-17) */}
              {state.age >= 5 && state.age < ADULT_AGE && onCommitExpansionState && (
                <div
                  data-testid="youth-credit-sinks-panel"
                  className="rounded-xl border border-[#2A394D] bg-[#0D131B] p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-white">
                      Youth Allowance &amp; Pocket-Money Spending (Ages 5–17)
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                      Cash: {state.credits.toLocaleString()} cr
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {getCreditSinkActionsForCharacter(state).map(
                      ({ action, eligible, reasons, usedThisYear }) => (
                        <button
                          key={action.id}
                          type="button"
                          data-testid={`credit-sink-btn-${action.id}`}
                          disabled={!eligible}
                          onClick={() =>
                            runExpansion(executeCreditSinkAction(state, action.id), 'credits')
                          }
                          className="min-h-[44px] rounded-lg border border-[#253142] bg-[#111720] p-2.5 text-left hover:border-[#E0A43E] disabled:opacity-40 transition-colors space-y-1"
                        >
                          <div className="flex items-baseline justify-between gap-1.5">
                            <span className="text-xs font-semibold text-white">{action.title}</span>
                            <span className="font-mono-tabular text-[11px] text-[#F07171] shrink-0">
                              -{action.cost} cr
                            </span>
                          </div>
                          <p className="text-[11px] text-[#94A3B8] leading-snug">{action.description}</p>
                          <div className="font-mono-tabular text-[10px] text-[#E0A43E]">
                            {usedThisYear
                              ? 'Done this year'
                              : eligible
                                ? `${action.riskChance}% risk of extra -${action.extraLossMin}–${action.extraLossMax} cr`
                                : reasons[0] ?? 'Unavailable'}
                          </div>
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}

          </div>
        </CollapsibleSection>
      )}

      {/* 1. Detention Lockdown & Prison Operations (Auto-shown when Incarcerated) */}
      {state.prison && isSectionVisible('prison') && (
        <CollapsibleSection
          id="life-prison"
          testId="prison-panel"
          title={state.prison.facilityName}
          subtitle={`Incarcerated for ${state.prison.crimeReason} · Security ${state.prison.securityLevel}/100`}
          meta={`${state.prison.yearsRemaining} yr${state.prison.yearsRemaining === 1 ? '' : 's'} left`}
          metaAccentClass="text-[#FF8A8A]"
          icon={<ShieldAlert className="w-5 h-5 text-[#FF6B6B]" aria-hidden="true" />}
          open={isSectionOpen('prison')}
          onToggle={() => toggleSection('prison')}
          borderClass="border-[#A8383B]"
          bgClass="bg-gradient-to-b from-[#241015] to-[#130D12]"
        >
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#D8C5C7]">
              <span>
                Serve shifts, train in the detention yard, bribe guards, hire a Holo-Attorney, or spark a breakout.
              </span>
              {state.prisonGang && (
                <span className="font-mono-tabular font-semibold text-[#E0A43E]">
                  Gang: {state.prisonGang}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={prisonActionDisabled}
                onClick={onServePrisonLabor}
                className="min-h-[50px] rounded-xl border border-[#3B4B62] bg-[#16202C] px-4 py-2.5 text-left hover:border-[#4EBA87] disabled:opacity-45"
              >
                <div className="text-xs font-bold text-white">Work Prison Shift (-1 Year)</div>
                <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  Safe · +2 Combat/Intellect · Earns parole credit
                </div>
              </button>

              <button
                type="button"
                disabled={prisonActionDisabled}
                onClick={onLaunchEscapeSlice}
                className="min-h-[50px] rounded-xl border border-[#4EA8DE]/60 bg-[#122232] px-4 py-2.5 text-left hover:border-[#4EA8DE] disabled:opacity-45"
              >
                <div className="text-xs font-bold text-[#93D5FF]">
                  Escape: Slice Cell Security Grid (Minigame)
                </div>
                <div className="font-mono-tabular text-[11px] text-[#B8D4E8]">
                  Win cipher sequence for 92% breakout odds
                </div>
              </button>

              <button
                type="button"
                disabled={prisonActionDisabled || state.credits < 1500}
                onClick={() => onAttemptEscape('bribe')}
                className="min-h-[50px] rounded-xl border border-[#E0A43E]/50 bg-[#231B11] px-4 py-2.5 text-left hover:border-[#E0A43E] disabled:opacity-45"
              >
                <div className="text-xs font-bold text-[#F4D18C]">
                  Escape: Bribe Detention Officer (1,500 cr)
                </div>
                <div className="font-mono-tabular text-[11px] text-[#C9B38F]">
                  Charisma check · Low fatality risk
                </div>
              </button>

              <button
                type="button"
                disabled={prisonActionDisabled}
                onClick={() => onAttemptEscape('riot')}
                className="min-h-[50px] rounded-xl border border-[#B23B3B] bg-[#2B1215] px-4 py-2.5 text-left hover:border-[#FF6B6B] disabled:opacity-45"
              >
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF9B9B]">
                  <Skull className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Escape: Spark Cellblock Riot (&quot;One Way Out!&quot;)
                </div>
                <div className="font-mono-tabular text-[11px] text-[#D8A5A5]">
                  Combat check · High risk of lethal guard fire
                </div>
              </button>
            </div>

            {onCommitExpansionState && (
              <div className="border-t border-[#4D2226] pt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  disabled={state.actionsRemaining <= 0}
                  onClick={() => runExpansion(prisonYardWorkout(state), 'train')}
                  className="min-h-[42px] rounded-lg border border-[#2C3A4F] bg-[#15202D] px-2 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  <Dumbbell className="w-3.5 h-3.5 text-[#4EBA87]" aria-hidden="true" />
                  Yard Workout
                </button>
                <button
                  type="button"
                  disabled={state.actionsRemaining <= 0 || state.credits < 3500}
                  onClick={() => runExpansion(bribePrisonGuard(state), 'credits')}
                  className="min-h-[42px] rounded-lg border border-[#3C3222] bg-[#241C11] px-2 text-xs font-semibold text-[#F4D18C] inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                  Guard (3.5k)
                </button>
                <button
                  type="button"
                  disabled={state.actionsRemaining <= 0 || state.credits < 6000}
                  onClick={() => runExpansion(hirePrisonLawyer(state), 'confirm')}
                  className="min-h-[42px] rounded-lg border border-[#233447] bg-[#102030] px-2 text-xs font-semibold text-[#7DD3FC] inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                  Lawyer (6k)
                </button>
                <button
                  type="button"
                  disabled={state.actionsRemaining <= 0 || Boolean(state.prisonGang)}
                  onClick={() => runExpansion(joinPrisonGang(state, 'Black Sun Cellblock'), 'crime')}
                  className="min-h-[42px] rounded-lg border border-[#4A2535] bg-[#24121B] px-2 text-xs font-semibold text-[#F4A6A6] inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  {state.prisonGang ? 'In Gang' : 'Join Gang'}
                </button>
                <button
                  type="button"
                  disabled={state.actionsRemaining <= 0}
                  onClick={() => runExpansion(startPrisonRiot(state), 'victory', 'hazard')}
                  className="col-span-2 sm:col-span-4 min-h-[42px] rounded-lg bg-[#991B1B] text-xs font-bold text-white hover:bg-[#B91C1C] disabled:opacity-40"
                >
                  Lead Coordinated Cellblock Uprising
                </button>
              </div>
            )}
          </div>
        </CollapsibleSection>
      )}

      {/* 2. Quick-Travel Astrogation & Holomap */}
      {isSectionVisible('travel') && (
        <CollapsibleSection
          id="life-travel"
          testId="life-travel-section"
          title="Quick-Travel Astrogation"
          subtitle="Tap charted worlds on the holomap or sector list and read planetary lore"
          meta={`Home Base: ${currentPlanet?.name ?? state.homeworld}`}
          metaAccentClass="text-[#4EA8DE]"
          icon={<Compass className="w-5 h-5 text-[#4EA8DE]" aria-hidden="true" />}
          open={isSectionOpen('travel')}
          onToggle={() => toggleSection('travel')}
          borderClass="border-[#26384E]"
        >
          <QuickTravelPanel
            embedded
            state={state}
            catalog={catalog}
            onTravelPlanet={onTravelPlanet}
            onScrollToShipyard={eraStarships.length > 0 ? handleOpenShipyard : undefined}
            onOpenGalaxyMap={onOpenGalaxyMap}
            recentPlanetIds={recentPlanetIds}
            bookmarkedPlanetIds={bookmarkedPlanetIds}
            onToggleBookmarkPlanet={onToggleBookmarkPlanet}
          />
          {onCommitExpansionState && currentPlanet && (
            <div
              data-testid="planet-districts-section"
              className="border-t border-[#1E2C3E] bg-[#0B121C] px-4 sm:px-5 py-4 space-y-3"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                    {currentPlanet.name} Surface Districts (1 Action)
                  </h4>
                  <p className="text-[11px] text-[#94A3B8]">
                    Explore local sectors tailored to {currentPlanet.name}&apos;s starports, politics, and Force anomalies.
                  </p>
                </div>
                <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                  {state.actionsRemaining}/{state.maxActionsPerYear} actions left
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {getPlanetDistrictExpeditions(state, catalog).map((dist) => (
                  <div
                    key={dist.id}
                    data-testid={`district-card-${dist.districtType}`}
                    className="rounded-xl border border-[#223348] bg-[#101824] p-3 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1">
                      <div className="font-mono-tabular text-[10px] text-[#7DD3FC]">
                        {dist.loreTag}
                      </div>
                      <div className="text-xs font-bold text-white leading-snug">
                        {dist.title}
                      </div>
                      <p className="text-[11px] text-[#9FB0C3] leading-snug">
                        {dist.subtitle}
                      </p>
                    </div>
                    <div className="space-y-2 pt-1 border-t border-[#1C2A3B]">
                      <div className="font-mono-tabular text-[10px] text-[#4EBA87]">
                        {dist.rewardSummary}
                      </div>
                      <button
                        type="button"
                        data-testid={`explore-district-${dist.districtType}`}
                        disabled={actionsLocked || state.age < 16}
                        onClick={() =>
                          runExpansion(
                            explorePlanetDistrict(state, dist.id, catalog),
                            dist.districtType === 'nexus_frontier' ? 'train' : 'credits'
                          )
                        }
                        className="w-full min-h-[44px] rounded-lg border border-[#38BDF8]/50 bg-[#0F2233] px-3 text-xs font-semibold text-[#93D5FF] hover:bg-[#17334D] disabled:opacity-40 transition-colors"
                      >
                        {state.age < 16 ? 'Requires Age 16+' : 'Explore District'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CollapsibleSection>
      )}

      {/* 1.9 Starship Home Quarters, Crew Banter & Hyperlane Routes */}
      {isSectionVisible('shipyard') && onCommitExpansionState && (
        <>
          <StarshipQuartersSection
            state={state}
            catalog={catalog}
            onRunExpansion={runExpansion}
          />
          <AcePerksAndSalvagePanel
            state={state}
            onRunExpansion={runExpansion}
          />
        </>
      )}

      {/* 7. Daily & Annual Life Activities */}
      {isSectionVisible('daily') && (
        <CollapsibleSection
          id="life-daily"
          testId="life-daily-section"
          title={isYouth ? 'Childhood & Youth Activities' : 'Daily activities'}
          subtitle={
            isYouth
              ? 'Age-appropriate activities unlock as you grow through childhood, adolescence, and adulthood'
              : 'Train skills, meditate or earn extra credits between cycles'
          }
          meta={`${state.actionsRemaining}/${state.maxActionsPerYear} actions`}
          icon={<Heart className="w-5 h-5 text-[#4EBA87]" aria-hidden="true" />}
          open={isSectionOpen('daily')}
          onToggle={() => toggleSection('daily')}
        >
          <div className="divide-y divide-[#1E2937]">
            {visibleActivities.map((act) => {
              const check = checkActivityEligibility(state, act);
              const minAge = act.minAge ?? 0;
              const ageLocked = state.age < minAge;
              const canAfford = act.cost <= 0 || state.credits >= act.cost;
              const disabled = !check.eligible;

              const effectSummary = Object.entries(act.effects)
                .map(([k, v]) => {
                  if (typeof v !== 'number') return null;
                  const label =
                    k === 'forceLevel'
                      ? 'Force'
                      : k === 'forceAlignment'
                        ? v > 0
                          ? 'Light'
                          : 'Dark'
                        : k[0].toUpperCase() + k.slice(1);
                  return `${v > 0 ? '+' : ''}${v} ${label}`;
                })
                .filter(Boolean)
                .join(' · ');

              const actVisual = resolveActivitySceneVisual({
                id: act.id,
                name: act.name,
                category: act.category,
                description: act.description,
              });

              return (
                <div
                  key={act.id}
                  className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    ageLocked ? 'bg-[#0E141C]/70' : ''
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <ActivitySceneThumb
                      src={actVisual.imageUrl}
                      alt={actVisual.altText}
                      accentHex={actVisual.accentHex}
                      lightboxTitle={act.name}
                      lightboxSubtitle={act.cost > 0 ? `${act.cost.toLocaleString()} cr` : 'Free'}
                      className="w-20 h-12 sm:w-24 sm:h-14 mt-0.5"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span
                          className={`text-sm font-semibold ${
                            ageLocked ? 'text-[#94A3B8]' : 'text-white'
                          }`}
                        >
                          {act.name}
                        </span>
                        <span className="font-mono-tabular text-xs text-[#94A3B8]">
                          {act.cost > 0 ? `${act.cost.toLocaleString()} cr` : 'Free'}
                        </span>
                        {minAge > 0 && (
                          <span
                            className={`font-mono-tabular text-[11px] ${
                              ageLocked ? 'text-[#D68989]' : 'text-[#64748B]'
                            }`}
                          >
                            Age {minAge}+
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#A5B4C6] leading-relaxed">{act.description}</p>
                      <div className="font-mono-tabular text-[11px] text-[#7B8BA0]">{effectSummary}</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onPerformActivity(act.id)}
                    aria-label={ageLocked ? `${act.name} unlocks at Age ${minAge}` : `Do ${act.name}`}
                    className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                      ageLocked
                        ? 'bg-[#141C26] border border-[#253142] text-[#8FA0B5] cursor-not-allowed'
                        : 'bg-[#192331] border border-[#2C3A4F] text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-40 disabled:cursor-not-allowed'
                    }`}
                  >
                    {ageLocked ? (
                      <>
                        <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Unlocks Age {minAge}</span>
                      </>
                    ) : !canAfford ? (
                      'Need Credits'
                    ) : (
                      'Do Action'
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </CollapsibleSection>
      )}

      {/* 3. Academies & Galactic Education */}
      {isSectionVisible('education') && (
        <CollapsibleSection
          id="life-academies"
          testId="life-education-section"
          title="Academies & Galactic Education"
          subtitle="Earn permanent degrees for stat mastery and lifetime career salary multipliers"
          meta={`${(state.completedEducationIds ?? []).length}/${(catalog.life.educationPrograms ?? []).length} Degrees · +${Math.round((eduMult - 1) * 100)}% Pay`}
          metaAccentClass="text-[#4EBA87]"
          icon={<GraduationCap className="w-5 h-5 text-[#4EBA87]" aria-hidden="true" />}
          open={isSectionOpen('education')}
          onToggle={() => toggleSection('education')}
        >
          <div className="p-4 sm:p-5 space-y-3">
            {state.activeEducation && (
              <div className="rounded-xl border border-[#4EA8DE]/40 bg-[#0F2030] p-3 text-xs flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-white">
                    Currently Studying: {state.activeEducation.programName}
                  </div>
                  <div className="text-[#93D5FF] font-mono-tabular mt-0.5">
                    {state.activeEducation.yearsRemaining} year(s) until graduation (progresses on Age Up)
                  </div>
                </div>
                <BookOpen className="w-5 h-5 text-[#4EA8DE] shrink-0" aria-hidden="true" />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {(catalog.life.educationPrograms ?? []).map((prog) => {
                const done = (state.completedEducationIds ?? []).includes(prog.id);
                const studying = state.activeEducation?.programId === prog.id;
                const canAfford = state.credits >= prog.cost;
                const ageOk = state.age >= prog.minAge;
                const forceOk = !prog.requiresForceSensitive || state.forceSensitive;
                const disabled =
                  done ||
                  Boolean(state.activeEducation) ||
                  !canAfford ||
                  !ageOk ||
                  !forceOk ||
                  Boolean(state.prison) ||
                  !state.alive;

                return (
                  <div
                    key={prog.id}
                    className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-semibold text-white">{prog.name}</div>
                        <span className="font-mono-tabular text-[11px] text-[#4EBA87] shrink-0">
                          +{prog.salaryBonusPct}% Pay
                        </span>
                      </div>
                      <p className="text-xs text-[#94A3B8] mt-1">{prog.description}</p>
                      <div className="font-mono-tabular text-[11px] text-[#7B8BA0] mt-1.5">
                        {prog.years} yrs · Age {prog.minAge}+ · Tuition {prog.cost.toLocaleString()} cr
                        {prog.requiresForceSensitive ? ' · Force-Sensitive' : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => runExpansion(enrollEducation(state, prog.id, catalog), 'promote')}
                      className={`min-h-[40px] rounded-lg text-xs font-bold ${
                        done
                          ? 'bg-[#122B22] text-[#4EBA87] border border-[#275442]'
                          : studying
                            ? 'bg-[#12263A] text-[#7DD3FC] border border-[#2A4C6E]'
                            : disabled
                              ? 'bg-[#151D27] text-[#5B6B7F] cursor-not-allowed'
                              : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                      }`}
                    >
                      {done
                        ? 'Degree Earned'
                        : studying
                          ? 'Enrolled'
                          : !forceOk
                            ? 'Requires Force Sensitivity'
                            : !ageOk
                              ? `Age ${prog.minAge}+`
                              : `Enroll (${prog.cost.toLocaleString()} cr)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </CollapsibleSection>
      )}

      {onCommitExpansionState && (activeTile === 'health' || activeTile === 'family' || activeTile === 'home' || (activeTile === 'daily' && !isYouth)) && (
          <DeepLifeHubSection key={activeTile} view={activeTile}
            state={state}
            catalog={catalog}
            onCommitState={(next, msg) => onCommitExpansionState(next, msg ?? 'Updated.')}
            onOpenFeatsModal={() => setFeatsModalOpen(true)}
          />
      )}

      {/* 11. Quarters, Possessions & Asset Resale (Unified Shop + Portfolio Resale) */}
      {isSectionVisible('shop') && (
        <LifePossessionsAndVenuesSection
          key={requestedSubTab?.nonce}
          target={requestedSubTab?.tab === 'shop' ? requestedSubTab.inventory : undefined}
          state={state}
          catalog={catalog}
          currentPlanet={currentPlanet}
          open={isSectionOpen('shop')}
          onToggle={() => toggleSection('shop')}
          onPurchaseAsset={onPurchaseAsset}
          onRunExpansion={runExpansion}
          onCommitExpansionState={onCommitExpansionState}
        />
      )}

      {/* 12. Underworld Operations, Notoriety & Crime Sidegigs (Unified) */}
      {isSectionVisible('crime') && !state.prison && (
        <CollapsibleSection
          id="life-crime"
          testId="life-crime-section"
          title="Underworld Operations & Crime"
          subtitle="Pull illegal heists, track syndicate notoriety, or launder credits to clear galactic heat"
          meta={`${crimeRank} · Record ${state.criminalRecord}`}
          metaAccentClass="text-[#F07171]"
          icon={<Skull className="w-5 h-5 text-[#F07171]" aria-hidden="true" />}
          open={isSectionOpen('crime')}
          onToggle={() => toggleSection('crime')}
          borderClass="border-[#3B262B]"
          bgClass="bg-[#141218]"
        >
          <div className="divide-y divide-[#241A1D]">
            {/* Underworld Notoriety & Laundering Header */}
            <div className="p-4 sm:px-5 space-y-3 bg-[#161116]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono-tabular uppercase text-[#F07171]">Underworld Standing</div>
                  <div className="text-base font-display font-bold text-white">{crimeRank}</div>
                </div>
                <span className="font-mono-tabular text-xs font-bold text-[#E0A43E]">
                  Notoriety {notoriety}/100
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#24181E] overflow-hidden">
                <div className="h-full bg-gradient-to-r from-[#E0A43E] to-[#F07171]" style={{ width: `${notoriety}%` }} />
              </div>
              {onCommitExpansionState && (
                <div>
                  <button
                    type="button"
                    disabled={state.age < 18 || state.credits < 2500 || Boolean(state.prison) || !state.alive}
                    onClick={() => runExpansion(launderCredits(state), 'crime')}
                    className="min-h-[38px] rounded-lg border border-[#3C3222] bg-[#241D12] px-3 text-xs font-bold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40"
                  >
                    {state.age < 18
                      ? 'Launder Credits & Scrub Heat (Requires Age 18+)'
                      : 'Launder Credits & Scrub Heat (-35 Heat · 2,500 cr)'}
                  </button>
                </div>
              )}
            </div>

            {/* Crime Tier Filters */}
            <div className="flex flex-wrap gap-1.5 px-4 sm:px-5 py-3 bg-[#100D12]">
              {(['all', 'petty', 'mid', 'major', 'legendary'] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setCrimeTierFilter(tier)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-mono-tabular uppercase ${
                    crimeTierFilter === tier
                      ? 'bg-[#E0A43E] text-[#0B0F14] font-bold'
                      : 'bg-[#0D131B] border border-[#3B262B] text-[#D68989]'
                  }`}
                >
                  {tier}
                </button>
              ))}
            </div>

            {catalog.crimes
              .filter((crime) => crimeTierFilter === 'all' || (crime.tier ?? 'mid') === crimeTierFilter)
              .map((crime) => {
                const check = checkCrimeEligibility(state, crime);
                const ageLocked = state.age < crime.minAge;
                return (
                  <div
                    key={crime.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-sm font-semibold text-white">{crime.name}</span>
                        <span className="font-mono-tabular text-xs text-[#E0A43E]">
                          {crime.payoutMin.toLocaleString()}–{crime.payoutMax.toLocaleString()} cr
                        </span>
                        <span
                          className={`font-mono-tabular text-[11px] ${
                            ageLocked ? 'text-[#D68989]' : 'text-[#8FA0B5]'
                          }`}
                        >
                          Age {crime.minAge}+
                        </span>
                      </div>
                      <p className="text-xs text-[#B2A8AD] leading-relaxed">{crime.description}</p>
                      <div className="font-mono-tabular text-[11px] text-[#9E8B90] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {(() => {
                          const curStat = Math.round(state.stats[crime.stat as keyof typeof state.stats] ?? 0);
                          const statGap = Math.max(0, crime.threshold - curStat);
                          return (
                            <span className={statGap === 0 ? 'text-[#86EFAC]' : 'text-[#F4D18C]'}>
                              {crime.stat[0].toUpperCase() + crime.stat.slice(1)} {curStat}/{crime.threshold}
                              {statGap > 0 ? ` (-${statGap})` : ' (Met)'}
                            </span>
                          );
                        })()}
                        <span>· Sentence {crime.sentenceYears} yr{crime.sentenceYears === 1 ? '' : 's'}</span>
                        <span>· Lethality {Math.round(crime.deathChanceOnFail * 100)}%</span>
                        {!check.eligible && !ageLocked && check.reasons.length > 0 && (
                          <span className="text-[#FCA5A5]">· {check.reasons[0]}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {ageLocked ? (
                        <span className="min-h-[44px] px-3 rounded-lg bg-[#1A1519] border border-[#302227] text-xs font-medium text-[#9A8489] inline-flex items-center gap-1.5 whitespace-nowrap">
                          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Age {crime.minAge}+
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={!check.eligible}
                            onClick={() => onLaunchCrimeMinigame(crime)}
                            className="min-h-[44px] px-3.5 rounded-lg bg-[#8E2B2F] text-xs font-semibold text-white hover:bg-[#AA3439] disabled:opacity-40 whitespace-nowrap"
                          >
                            Heist Game
                          </button>
                          <button
                            type="button"
                            disabled={!check.eligible}
                            onClick={() => onCommitCrimeQuick(crime.id)}
                            className="min-h-[44px] px-3 rounded-lg border border-[#4A2B30] bg-[#1F1518] text-xs font-medium text-[#E5B8BC] hover:border-[#D65A5A] disabled:opacity-40 whitespace-nowrap"
                          >
                            Quick Run
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </CollapsibleSection>
      )}

      {/* Cantina and underworld rackets */}
      {isSectionVisible('crime') && !state.prison && onCommitExpansionState && (
        <RacketsAndCantinaSection
          state={state}
          onRunExpansion={runExpansion}
          onSelectAction={onSelectAction}
        />
      )}

      {/* 3.9 Smuggling Contracts & Shadow Relic Auctions */}
      {isSectionVisible('crime') && !state.prison && onCommitExpansionState && (
        <SmugglingAndAuctionSection
          state={state}
          catalog={catalog}
          onRunExpansion={runExpansion}
        />
      )}

      {/* 3.95 IGBC Credit, Debt & High-Stakes Spending (Age 18+) */}
      {isSectionVisible('exchange') && state.age >= ADULT_AGE && onCommitExpansionState && (() => {
        const debtState = ensureDebtState(state);
        const activeLoans = debtState.activeLoans;
        const loanOffers = getLoanOffersForCharacter(state);
        const adultSinks = getCreditSinkActionsForCharacter(state);
        return (
          <CollapsibleSection
            id="life-credit-sinks"
            sectionKey="self_igbc_credit_sinks"
            defaultOpen={activeLoans.length > 0}
            testId="adult-credit-sinks-panel"
            title="Credit, debt & spending"
            subtitle="Borrow capital from Banking Clan or Hutt syndicates, service existing notes, or risk liquid credits on volatile ventures."
            meta={`Loans: ${activeLoans.length}/3`}
            metaAccentClass="text-[#D98A2B]"
            icon={<Coins className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
            borderClass="border-[#2A394D]"
            bgClass="bg-[#0B111A]"
          >
            <div className="p-4 sm:p-5 space-y-4">
              {debtState.totalCreditsLostToSinks > 0 && (
                <div className="font-mono-tabular text-[11px] text-[#F07171]">
                  Lifetime Tax &amp; Sinks: -{debtState.totalCreditsLostToSinks.toLocaleString()} cr
                </div>
              )}

              {activeLoans.length > 0 && (
                  <div className="space-y-2" data-testid="active-loans-list">
                    <div className="text-xs font-semibold text-[#FCA5A5]">Active Credit Notes</div>
                    <div className="grid grid-cols-1 gap-2.5">
                      {activeLoans.map((loan) => {
                        const quarterAmt = Math.min(
                          loan.principalRemaining,
                          Math.max(250, Math.ceil(loan.principalRemaining * 0.25))
                        );
                        const disabled = !state.alive || Boolean(state.prison);
                        return (
                          <div
                            key={loan.loanId}
                            data-testid={`active-loan-${loan.offerId}`}
                            className={`rounded-xl border p-3 space-y-2 ${
                              loan.isSyndicate
                                ? 'border-[#6E2D35] bg-[#1A1014]'
                                : 'border-[#33445B] bg-[#0F1622]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">{loan.title}</div>
                                <div className="text-[11px] text-[#94A3B8]">
                                  {loan.lenderName} · {Math.round(loan.annualInterestRate * 100)}% APR
                                </div>
                              </div>
                              <div className="text-right font-mono-tabular shrink-0">
                                <div className="text-xs font-bold text-[#F07171]">
                                  {loan.principalRemaining.toLocaleString()} cr left
                                </div>
                                <div className="text-[10px] text-[#E0A43E]">
                                  {loan.yearsElapsed}/3 yrs before collection
                                </div>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                data-testid={`repay-quarter-${loan.offerId}`}
                                disabled={disabled || state.credits < quarterAmt}
                                onClick={() => runExpansion(repayLoan(state, loan.loanId, 'quarter'), 'credits')}
                                className="min-h-[44px] rounded-lg border border-[#38BDF8]/40 bg-[#0F2233] px-2 text-[11px] font-semibold text-[#93D5FF] disabled:opacity-35"
                              >
                                Pay {quarterAmt.toLocaleString()} cr
                              </button>
                              <button
                                type="button"
                                data-testid={`repay-full-${loan.offerId}`}
                                disabled={disabled || state.credits < loan.principalRemaining}
                                onClick={() => runExpansion(repayLoan(state, loan.loanId, 'full'), 'credits')}
                                className="min-h-[44px] rounded-lg border border-[#4EBA87]/50 bg-[#122B22] px-2 text-[11px] font-semibold text-[#7BE3B5] disabled:opacity-35"
                              >
                                Clear Full ({loan.principalRemaining.toLocaleString()} cr)
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#CBD5E1]">Borrow Galactic Capital</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {loanOffers.map(({ offer, eligible, reasons, alreadyActive }) => (
                      <div
                        key={offer.id}
                        className="rounded-xl border border-[#223042] bg-[#0D131B] p-3 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-white">{offer.title}</span>
                            <span className="font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
                              {Math.round(offer.annualInterestRate * 100)}% APR
                            </span>
                          </div>
                          <div className="font-mono-tabular text-xs font-semibold text-[#4EBA87]">
                            +{offer.principal.toLocaleString()} cr principal
                          </div>
                          <p className="text-[11px] text-[#94A3B8] leading-snug">{offer.description}</p>
                        </div>
                        <button
                          type="button"
                          data-testid={`take-loan-${offer.id}`}
                          disabled={!eligible}
                          onClick={() => runExpansion(takeLoan(state, offer.id), offer.isSyndicate ? 'crime' : 'credits')}
                          className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-bold transition-colors ${
                            eligible
                              ? offer.isSyndicate
                                ? 'bg-[#3A1920] border border-[#8A3642] text-[#FCA5A5] hover:bg-[#4D2029]'
                                : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                              : 'bg-[#151D27] text-[#64748B] cursor-not-allowed'
                          }`}
                        >
                          {alreadyActive
                            ? 'Note Active'
                            : eligible
                              ? `Borrow ${offer.principal.toLocaleString()} cr`
                              : reasons[0] ?? 'Unavailable'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#CBD5E1]">High-Stakes Speculation &amp; Splurges</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {adultSinks.map(({ action, eligible, reasons, usedThisYear }) => (
                      <div
                        key={action.id}
                        className="rounded-xl border border-[#223042] bg-[#0D131B] p-3 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-white">{action.title}</span>
                            <span className="font-mono-tabular text-[11px] text-[#F07171] shrink-0">
                              -{action.cost.toLocaleString()} cr
                            </span>
                          </div>
                          <p className="text-[11px] text-[#94A3B8] leading-snug">{action.description}</p>
                          <div className="font-mono-tabular text-[10px] text-[#E0A43E]">
                            {action.riskChance > 0
                              ? `${action.riskChance}% Risk of extra -${action.extraLossMin.toLocaleString()}–${action.extraLossMax.toLocaleString()} cr`
                              : `+${action.moraleDelta ?? 0} Morale · +${action.factionRepDelta ?? 0} Rep`}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`credit-sink-btn-${action.id}`}
                          disabled={!eligible}
                          onClick={() => runExpansion(executeCreditSinkAction(state, action.id), 'credits')}
                          className="min-h-[44px] w-full rounded-lg border border-[#3B4B61] bg-[#121A24] px-3 text-xs font-semibold text-white hover:border-[#E0A43E] disabled:opacity-40"
                        >
                          {usedThisYear
                            ? 'Done This Year'
                            : eligible
                              ? `Spend ${action.cost.toLocaleString()} cr`
                              : reasons[0] ?? 'Unavailable'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
            </div>
          </CollapsibleSection>
        );
      })()}

      {/* 4. Galactic Exchange (Stocks & Commodities) */}
      {isSectionVisible('exchange') && (
        <CollapsibleSection
          id="life-exchange"
          testId="life-exchange-section"
          title="Galactic Exchange"
          subtitle="Trade Core shipyards, Beskar bullion, and Coaxium futures for dividends on Age Up"
          meta={`${(catalog.life.galacticMarket ?? []).length} Tickers · ${totalSharesOwned} Shares`}
          metaAccentClass="text-[#4EA8DE]"
          icon={<TrendingUp className="w-5 h-5 text-[#4EA8DE]" aria-hidden="true" />}
          open={isSectionOpen('exchange')}
          onToggle={() => toggleSection('exchange')}
        >
          <div className="px-4 sm:px-5 pt-4 space-y-2">
            <div className="rounded-lg border border-[#1E2B3D] bg-[#0D131B] px-3 py-2 text-xs text-[#CBD5E1] flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-[#7DD3FC]">Galactic Market Pulse</span>
              <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                {getWarAndDiplomacyEconomyModifiers(state).summaryLabel}
              </span>
            </div>
            {state.age < 16 && (
              <div className="rounded-lg border border-[#3B2E1E] bg-[#18130C] px-3 py-2 text-xs text-[#F4D18C]">
                Requires Age 16+ to hold a Galactic Exchange brokerage account.
              </div>
            )}
          </div>
          <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {(catalog.life.galacticMarket ?? []).map((sec) => {
              const price = getMarketPrice(state, sec);
              const diffPct = Math.round(((price - sec.basePrice) / sec.basePrice) * 100);
              const holding = state.portfolio?.[sec.id];
              const shares = holding?.shares ?? 0;
              const exchangeLocked = state.age < 16 || !state.alive || Boolean(state.prison);
              return (
                <div key={sec.id} className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-white">
                        <span className="font-mono-tabular text-[#E0A43E] mr-1.5">{sec.ticker}</span>
                        {sec.name}
                      </div>
                      <div className="text-[11px] text-[#94A3B8]">
                        {sec.sector} · Div {(sec.dividendYield * 100).toFixed(1)}%/yr
                      </div>
                    </div>
                    <div className="text-right font-mono-tabular">
                      <div className="text-sm font-bold text-white">{price.toLocaleString()} cr</div>
                      <div className={`text-[11px] ${diffPct >= 0 ? 'text-[#4EBA87]' : 'text-[#F07171]'}`}>
                        {diffPct >= 0 ? `+${diffPct}%` : `${diffPct}%`}
                      </div>
                    </div>
                  </div>
                  {shares > 0 && (
                    <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                      Owned: {shares} shares (Val {(shares * price).toLocaleString()} cr · Avg {holding?.avgCost.toLocaleString()} cr)
                    </div>
                  )}
                  <div className="grid grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      disabled={exchangeLocked || state.credits < price}
                      onClick={() => runExpansion(buyMarketAsset(state, sec.id, 1, catalog), 'credits')}
                      className="min-h-[36px] rounded-lg bg-[#163129] border border-[#2B5D4A] text-[11px] font-bold text-[#7BE3B5] disabled:opacity-35"
                    >
                      Buy 1
                    </button>
                    <button
                      type="button"
                      disabled={exchangeLocked || state.credits < price * 5}
                      onClick={() => runExpansion(buyMarketAsset(state, sec.id, 5, catalog), 'credits')}
                      className="min-h-[36px] rounded-lg bg-[#163129] border border-[#2B5D4A] text-[11px] font-bold text-[#7BE3B5] disabled:opacity-35"
                    >
                      Buy 5
                    </button>
                    <button
                      type="button"
                      disabled={exchangeLocked || shares < 1}
                      onClick={() => runExpansion(sellMarketAsset(state, sec.id, 1, catalog), 'credits')}
                      className="min-h-[36px] rounded-lg bg-[#2D1A1E] border border-[#5A2D35] text-[11px] font-bold text-[#F4A6A6] disabled:opacity-35"
                    >
                      Sell 1
                    </button>
                    <button
                      type="button"
                      disabled={exchangeLocked || shares < 1}
                      onClick={() => runExpansion(sellMarketAsset(state, sec.id, shares, catalog), 'credits')}
                      className="min-h-[36px] rounded-lg bg-[#2D1A1E] border border-[#5A2D35] text-[11px] font-bold text-[#F4A6A6] disabled:opacity-35"
                    >
                      Sell All
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </CollapsibleSection>
      )}

      {/* 6. Family, Companions & Deep Social (Unified) */}
      {isSectionVisible('social') && (
        <CollapsibleSection
          id="life-social"
          testId="family-companions-panel"
          title="Relationships & family activities"
          subtitle={
            children.length > 0
              ? `${children.length} heir${children.length === 1 ? '' : 's'} · Pass the torch anytime or continue as your child`
              : 'Court companions, adopt foundlings, mentor children, and manage deep social ties'
          }
          meta={`${livingRelationshipsCount} contacts`}
          icon={<Users className="w-5 h-5 text-[#F0C6E8]" aria-hidden="true" />}
          open={isSectionOpen('social')}
          onToggle={() => toggleSection('social')}
        >
          <div className="p-4 sm:p-5 space-y-4">
            {onOpenSuccessionPreview && (state.age >= 50 || children.length > 0) && (
              <div className="rounded-xl border border-[#8A6525] bg-[#1C160C] p-3 flex flex-wrap items-center justify-between gap-2.5">
                <div className="text-xs text-[#E2E8F0]">
                  <strong className="text-[#FDE68A]">
                    {state.age >= 50 ? 'Age 50+ Succession Readiness:' : 'Dynasty Succession & Will:'}
                  </strong>{' '}
                  Review net liquid estate after debt, collateral backup heir, and unified will rules.
                </div>
                <button
                  type="button"
                  data-testid="life-open-succession-preview-btn"
                  onClick={onOpenSuccessionPreview}
                  className="min-h-[44px] px-3.5 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold hover:bg-[#EBBA61] shrink-0"
                >
                  Open Full Succession Preview
                </button>
              </div>
            )}
            {state.age>=50 && children.length>0 && onCommitExpansionState && (
              <details className="rounded-xl border border-slate-700 bg-[#0b1827] p-3 text-sm text-slate-200" data-testid="estate-preview">
                <summary className="min-h-10 font-semibold text-amber-200">Succession · Preview your estate</summary>
                <p>Choose a custodian for ships, property and your stronghold. The eldest living child steps in if your choice dies. A living handoff still divides half the net cash equally.</p>
                <p className="py-2">Will · {liveInheritance.directive.replaceAll('_',' ')} · Debt {liveInheritance.debt.toLocaleString()} cr · Institution gift {calculateChildInheritance(state,true).gift.toLocaleString()} cr</p>
                {children.map((child,i)=>{
                  const share=calculateChildInheritance(state,true,child.id);
                  return <button key={child.id} data-testid={'heir-pick-'+child.id} aria-pressed={child.id===state.designatedHeirId}
                    onClick={()=>onCommitExpansionState({...state,designatedHeirId:child.id},child.name+' selected as heir.','confirm')}
                    className="block w-full rounded-xl border border-slate-600 p-3 mt-2 text-left">
                    <strong>{i+1} · {child.name} · Age {child.age??0}{share.beneficiaryId===child.id?' · Heir':''}</strong>
                    <span className="block">After death · {share.creditsShare.toLocaleString()} cr · {share.starshipIds.length} ships · {share.assetIds.length} properties{share.custodian && state.stronghold?' · Stronghold':''}</span>
                    <span>Mentorship {child.mentorshipPoints??0} · Train below</span>
                  </button>
                })}
              </details>
            )}
            <FamilyOverhaulBar state={state} onCommitExpansionState={onCommitExpansionState} />
            {onCommitExpansionState && (
              <MarriagePactAndForceChildCard
                state={state}
                catalog={catalog}
                onCommitState={(next, msg, tone) =>
                  onCommitExpansionState(
                    next,
                    msg ?? 'Family chronicle updated.',
                    tone === 'alert' ? 'hazard' : tone === 'nav' ? 'nav' : 'confirm'
                  )
                }
              />
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[#94A3B8]">
                Meet residents via Cantina Networking, Local Promenade, or Coruscant Opera Galas.
              </span>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onCommitExpansionState && livingRelationshipsCount > 0 && (
                  <button
                    type="button"
                    data-testid="family-checkin-btn"
                    disabled={actionsLocked}
                    onClick={() => runExpansion(performFamilyCheckIn(state), 'confirm')}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E0A43E]/55 bg-[#20190F] px-3.5 text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                  >
                    <Heart className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                    <span>Family Check-In (+4 All · 1 Act)</span>
                  </button>
                )}
                {onCommitExpansionState && (() => {
                  const neighborCost = MEET_NEIGHBOR_COST;
                  return (
                    <button
                      type="button"
                      data-testid="meet-local-neighbor-btn"
                      disabled={
                        !state.alive ||
                        Boolean(state.prison) ||
                        state.age < 6 ||
                        dailyLifeState.lastNeighborYear === state.currentYear ||
                        state.credits < neighborCost
                      }
                      onClick={() => runExpansion(meetLocalNeighbor(state, catalog), 'confirm')}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#284863] bg-[#0F1D2C] px-3.5 text-xs font-semibold text-[#9ED8FF] hover:border-[#4EA8DE] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                    >
                      <Users className="w-3.5 h-3.5 text-[#4EA8DE] shrink-0" aria-hidden="true" />
                      <span>
                        {state.age < 6
                          ? 'Meet Friends (Age 6+)'
                          : dailyLifeState.lastNeighborYear === state.currentYear
                            ? `Met Neighbor (-${neighborCost} cr)`
                            : state.age < AGE_GATES.ADULT_ROUTINES
                              ? `Make Friend on ${livingAlmanac.planetName} (${neighborCost} cr)`
                              : `Meet Local on ${livingAlmanac.planetName} (${neighborCost} cr)`}
                      </span>
                    </button>
                  );
                })()}

                <button
                  type="button"
                  data-testid="adopt-foundling-btn"
                  disabled={!canAdopt}
                  onClick={onAdoptFoundling}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2E3D52] bg-[#16202C] px-3.5 text-xs font-semibold text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                  <span>
                    {state.age < MIN_PARENT_AGE
                      ? `Adopt (Age ${MIN_PARENT_AGE}+)`
                      : children.length >= MAX_CHILDREN
                        ? 'Household Full'
                        : `Adopt Foundling (${ADOPTION_COST.toLocaleString()} cr)`}
                  </span>
                </button>
              </div>
            </div>


            {state.familyPrologue && (
              <p
                data-testid="life-family-prologue"
                className="text-xs text-[#B2C0D0] leading-relaxed border-b border-[#1E2937] pb-3 mb-2"
              >
                <span className="font-semibold text-[#E0A43E] mr-1.5">Family Roots:</span>
                {state.familyPrologue}
              </p>
            )}

            {state.relationships.length === 0 ? (
              <p className="text-sm text-[#94A3B8]">
                {state.age < 8
                  ? 'Companionships open at Age 8 when you can visit the local market and promenade.'
                  : 'You have no close companions yet. Perform social activities to meet residents, court a partner, or adopt a foundling above.'}
              </p>
            ) : (
              <div className="divide-y divide-[#1E2937]">
                {state.relationships.map((rel) => {
                  const isChild = isChildRelationship(rel);
                  const isParent = rel.role === 'Parent' || rel.role === 'Guardian';
                  const isRomanceKin = isKinIneligibleForRomance(rel);
                  const isThisSpouse = isLivingSpouseRelationship(rel);
                  const isMarriedToSomeoneElse = Boolean(
                    activeLivingSpouse && activeLivingSpouse.id !== rel.id
                  );
                  const isDeceased = rel.alive === false;
                  const canCourt = canCourtRelationship(state, rel);
                  const isPartnerOrSpouse = rel.role === 'Partner' || isThisSpouse;
                  const canHaveChild =
                    !actionsLocked &&
                    isPartnerOrSpouse &&
                    state.age >= MIN_PARENT_AGE &&
                    rel.affinity >= 60 &&
                    children.length < MAX_CHILDREN;
                  const confirmingSwitch = confirmSwitchChildId === rel.id;
                  const advisedThisYear = rel.lastAdvisedYear === state.currentYear;
                  const deepActions: Array<{ id: RelationshipInteractionType; label: string }> = isDeceased
                    ? []
                    : [
                        { id: 'compliment', label: 'Compliment' },
                        { id: 'deep_talk', label: 'Deep Talk' },
                        { id: 'gift', label: 'Gift (350)' },
                        ...(isChild
                          ? [{ id: 'mentor_child' as const, label: 'Mentor Child' }]
                          : [{ id: 'ask_loan' as const, label: isParent ? 'Ask Support' : 'Ask Loan' }]),
                        { id: 'argue', label: 'Argue' },
                        ...(!isChild && !isParent && !isRomanceKin
                          ? [{ id: 'breakup' as const, label: isThisSpouse ? 'Divorce' : 'Break Up' }]
                          : []),
                      ];

                  const childLocationId = rel.currentPlanetId ?? rel.birthPlanetId ?? state.birthPlanetId;
                  const childLocationName =
                    rel.currentHomeworld ?? rel.birthHomeworld ?? currentPlanet?.name ?? state.homeworld;
                  const isRelocated = Boolean(
                    rel.currentPlanetId && rel.birthPlanetId && rel.currentPlanetId !== rel.birthPlanetId
                  );
                  const mentoredThisYear = rel.lastMentoredYear === state.currentYear;
                  const canRelocateHere =
                    Boolean(currentPlanet) &&
                    !Boolean(state.prison) &&
                    state.alive &&
                    childLocationId !== currentPlanet?.id;

                  return (
                    <div key={rel.id} className="py-3.5 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-sm font-semibold text-white truncate">{rel.name}</div>
                          <div className="font-mono-tabular text-xs text-[#94A3B8]">
                            {rel.relationTitle ? `${rel.relationTitle} (${rel.role})` : rel.role} · {rel.species}
                            {rel.gender ? ` · ${getGenderLabel(rel.gender)}` : ''}
                            {isDeceased
                              ? ` · Deceased${rel.deceasedYear ? ` (${formatGalacticYear(rel.deceasedYear)})` : ''}`
                              : typeof rel.age === 'number'
                                ? ` · Age ${rel.age}`
                                : ''}
                            {rel.occupation ? ` · ${rel.occupation}` : ''}
                            {isChild && rel.birthHomeworld ? ` · Born on ${rel.birthHomeworld}` : ''}
                            {isChild && childLocationName
                              ? ` · Residing: ${childLocationName}${isRelocated ? ' (Relocated)' : ' (Birthplace Lock)'}`
                              : ''}
                            {!isDeceased ? ` · Affinity ${rel.affinity}/100` : ''}
                            {isChild && (rel.mentorshipPoints ?? 0) > 0
                              ? ` · Mentored ×${rel.mentorshipPoints}`
                              : ''}
                            {rel.forceSensitive ? (
                              <span className="text-[#4EA8DE]"> · Force-Attuned</span>
                            ) : null}
                            {isThisSpouse ? (
                              <span className="text-[#F6C86E]">
                                {' '}
                                · {deepLifeState.prenupSigned ? 'Prenup (10%)' : 'Joint Assets (35%)'}
                              </span>
                            ) : null}
                            {activeRoommate?.id === rel.id ? (
                              <span className="text-[#4EBA87]"> · Roommate</span>
                            ) : null}
                          </div>
                          {rel.loreBio && (
                            <p className="text-xs text-[#8FA0B5] leading-snug pt-0.5">
                              {rel.loreBio}
                              {isDeceased && rel.causeOfDeath ? ` · ${rel.causeOfDeath}` : ''}
                            </p>
                          )}
                          {!isDeceased && (() => {
                            const milestone = computeRelationshipMilestoneInfo(rel);
                            return (
                              <div className="pt-1 max-w-md space-y-1">
                                <div className="flex items-center justify-between gap-2 font-mono-tabular text-[10px] text-[#94A3B8]">
                                  <span className="text-[#CBD5E1] font-semibold">
                                    Bond: {milestone.stageLabel} ({milestone.currentAffinity}/100)
                                  </span>
                                  {milestone.milestoneHint && (
                                    <span className="truncate text-[#8FA0B5]">{milestone.milestoneHint}</span>
                                  )}
                                </div>
                                <div className="h-1.5 rounded-full bg-[#182230] overflow-hidden">
                                  <div
                                    className="h-full bg-[#4EA8DE] transition-all"
                                    style={{ width: `${milestone.progressPct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })()}
                        </div>

                        {!isDeceased && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={actionsLocked}
                            onClick={() => onBondRelationship(rel.id)}
                            className="min-h-[44px] px-3 rounded-lg border border-[#2C3A4F] bg-[#161F2B] text-xs font-medium text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                          >
                            Spend Time
                          </button>

                          {isParent && onCommitExpansionState && (
                            <button
                              type="button"
                              data-testid={`parent-seek-advice-${rel.id}`}
                              disabled={actionsLocked || advisedThisYear}
                              onClick={() =>
                                runExpansion(
                                  interactWithRelationship(state, rel.id, 'seek_advice'),
                                  'train'
                                )
                              }
                              className="min-h-[44px] px-3 rounded-lg border border-[#284863] bg-[#0E1B28] text-xs font-semibold text-[#9ED8FF] hover:border-[#4EA8DE] disabled:opacity-40 whitespace-nowrap"
                            >
                              {advisedThisYear ? 'Advised This Year' : 'Seek Advice'}
                            </button>
                          )}

                          {canCourt && (
                            <button
                              type="button"
                              disabled={actionsLocked}
                              onClick={() => onCourtCompanion(rel.id)}
                              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-[#3B2E42] bg-[#1D1624] text-xs font-semibold text-[#F0C6E8] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                            >
                              <Heart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Date</span>
                            </button>
                          )}

                          {isPartnerOrSpouse && state.age >= MIN_PARENT_AGE && (
                            <button
                              type="button"
                              data-testid={`have-child-btn-${rel.id}`}
                              disabled={!canHaveChild}
                              onClick={() => onHaveChild(rel.id)}
                              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-[#2D4539] bg-[#13221C] text-xs font-semibold text-[#7CE0B0] hover:border-[#4EBA87] disabled:opacity-40 whitespace-nowrap"
                            >
                              <Baby className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Have Child</span>
                            </button>
                          )}

                          {isChild && !isDeceased && !confirmingSwitch && (
                            <button
                              type="button"
                              data-testid={`play-child-life-${rel.id}`}
                              disabled={
                                Boolean(state.pendingEventId) ||
                                Boolean(state.pendingTransitionId) ||
                                Boolean(state.pendingCareerMilestoneId)
                              }
                              onClick={() => setConfirmSwitchChildId(rel.id)}
                              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-40 whitespace-nowrap"
                            >
                              <span>Play as Child</span>
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                        )}
                      </div>

                      {/* Dynasty Heir Focused Mentorship & Explicit Relocation Controls */}
                      {isChild && !isDeceased && onCommitExpansionState && (
                        <div
                          data-testid={`heir-controls-${rel.id}`}
                          className="rounded-lg border border-[#223042] bg-[#0D131B] p-2.5 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              data-testid={`mentor-heir-combat-${rel.id}`}
                              disabled={actionsLocked || mentoredThisYear}
                              onClick={() =>
                                runExpansion(
                                  mentorDynastyChild(state, rel.id, 'combat', catalog),
                                  'train'
                                )
                              }
                              className="min-h-[40px] px-2.5 rounded-md border border-[#2C3A4F] bg-[#131C28] text-[11px] font-semibold text-[#E2E8F0] hover:border-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                            >
                              {mentoredThisYear ? 'Mentored This Year' : 'Combat Drills (+4 CMB)'}
                            </button>
                            <button
                              type="button"
                              data-testid={`mentor-heir-diplomacy-${rel.id}`}
                              disabled={actionsLocked || mentoredThisYear}
                              onClick={() =>
                                runExpansion(
                                  mentorDynastyChild(state, rel.id, 'diplomacy', catalog),
                                  'train'
                                )
                              }
                              className="min-h-[40px] px-2.5 rounded-md border border-[#2C3A4F] bg-[#131C28] text-[11px] font-semibold text-[#E2E8F0] hover:border-[#4EA8DE] disabled:opacity-40 whitespace-nowrap"
                            >
                              Diplomatic Tutoring (+4 CHA)
                            </button>
                            {(rel.forceSensitive || state.forceSensitive) && (
                              <button
                                type="button"
                                data-testid={`mentor-heir-force-${rel.id}`}
                                disabled={actionsLocked || mentoredThisYear}
                                onClick={() =>
                                  runExpansion(
                                    mentorDynastyChild(state, rel.id, 'force', catalog),
                                    'train'
                                  )
                                }
                                className="min-h-[40px] px-2.5 rounded-md border border-[#38BDF8]/45 bg-[#0F2233] text-[11px] font-semibold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40 whitespace-nowrap"
                              >
                                Force Attunement (+5 Force)
                              </button>
                            )}
                          </div>

                          {canRelocateHere && currentPlanet && (
                            <button
                              type="button"
                              data-testid={`relocate-child-${rel.id}`}
                              onClick={() =>
                                runExpansion(
                                  relocateChildToParentPlanet(state, rel.id, catalog),
                                  'confirm'
                                )
                              }
                              className="min-h-[40px] px-3 rounded-md border border-[#4EBA87]/50 bg-[#10241C] text-[11px] font-semibold text-[#86EFAC] hover:border-[#4EBA87] whitespace-nowrap"
                            >
                              Bring to {currentPlanet.name}
                            </button>
                          )}
                        </div>
                      )}

                      {onCommitExpansionState && (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-1.5">
                            {deepActions.map((act) => {
                              const isFormalDivorce = act.id === 'breakup' && isThisSpouse;
                              return (
                                <button
                                  key={act.id}
                                  type="button"
                                  data-testid={
                                    isFormalDivorce
                                      ? `friend-divorce-${rel.id}`
                                      : `rel-action-${act.id}-${rel.id}`
                                  }
                                  disabled={
                                    isFormalDivorce
                                      ? !state.alive
                                      : state.actionsRemaining <= 0 || !state.alive
                                  }
                                  onClick={() => {
                                    if (isFormalDivorce) {
                                      const res = divorceSpouse(state, rel.id);
                                      runExpansion(
                                        { state: res.state, success: res.ok, message: res.message },
                                        'defect'
                                      );
                                      setOpenWeddingRelId(null);
                                      return;
                                    }
                                    runExpansion(
                                      interactWithRelationship(state, rel.id, act.id),
                                      act.id === 'argue' || act.id === 'breakup'
                                        ? 'defect'
                                        : act.id === 'ask_loan' || act.id === 'gift'
                                          ? 'credits'
                                          : 'heal'
                                    );
                                  }}
                                  className={`min-h-[36px] rounded-lg px-2.5 text-[11px] font-semibold border disabled:opacity-40 ${
                                    act.id === 'argue' || act.id === 'breakup'
                                      ? 'border-[#5A2D35] bg-[#221316] text-[#F4A6A6]'
                                      : 'border-[#253142] bg-[#0D131B] text-[#CBD5E1] hover:border-[#E0A43E]'
                                  }`}
                                >
                                  {act.label}
                                </button>
                              );
                            })}

                            {/* Roommate, Planetary Date & Unified Marriage / Wedding Actions (Adult 18+) */}
                            {state.age >= 18 && !isDeceased && !isChild && !isParent && (
                              <>
                                <button
                                  type="button"
                                  data-testid={`toggle-roommate-${rel.id}`}
                                  disabled={!state.alive || Boolean(state.prison)}
                                  onClick={() =>
                                    runExpansion(toggleRoommate(state, rel.id, catalog), 'confirm')
                                  }
                                  className={`min-h-[36px] rounded-lg px-2.5 text-[11px] font-semibold border disabled:opacity-40 whitespace-nowrap ${
                                    activeRoommate?.id === rel.id
                                      ? 'border-[#4EBA87]/60 bg-[#10241C] text-[#86EFAC]'
                                      : 'border-[#284863] bg-[#0E1B28] text-[#9ED8FF] hover:border-[#4EA8DE]'
                                  }`}
                                >
                                  {activeRoommate?.id === rel.id
                                    ? 'End Roommate'
                                    : 'Invite Roommate'}
                                </button>

                                {!isRomanceKin && (
                                  <button
                                    type="button"
                                    data-testid={`planet-date-${rel.id}`}
                                    disabled={
                                      !state.alive ||
                                      Boolean(state.prison) ||
                                      dailyLifeState.lastDateYear === state.currentYear ||
                                      state.credits < livingAlmanac.dateSpot.cost
                                    }
                                    onClick={() =>
                                      runExpansion(goOnPlanetaryDate(state, rel.id, catalog), 'heal')
                                    }
                                    className="min-h-[36px] rounded-lg px-2.5 text-[11px] font-semibold border border-[#3B2E42] bg-[#1B1422] text-[#F0C6E8] hover:border-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                                  >
                                    {dailyLifeState.lastDateYear === state.currentYear
                                      ? 'Date Done This Year'
                                      : `Date: ${livingAlmanac.dateSpot.title} (${livingAlmanac.dateSpot.cost} cr)`}
                                  </button>
                                )}

                                {!isRomanceKin && (isThisSpouse || !isMarriedToSomeoneElse) && (
                                  <button
                                    type="button"
                                    data-testid={`open-wedding-planner-${rel.id}`}
                                    disabled={!state.alive || Boolean(state.prison)}
                                    onClick={() =>
                                      setOpenWeddingRelId((prev) => (prev === rel.id ? null : rel.id))
                                    }
                                    className="min-h-[36px] rounded-lg px-2.5 text-[11px] font-semibold border border-[#E0A43E]/55 bg-[#1F180D] text-[#F6C86E] hover:border-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                                  >
                                    {openWeddingRelId === rel.id
                                      ? 'Close Marriage Options'
                                      : isThisSpouse
                                        ? 'Renew Vows'
                                        : 'Propose / Marry'}
                                  </button>
                                )}
                              </>
                            )}
                          </div>

                          {/* Expandable Unified Marriage Proposal & Cultural Wedding Planner */}
                          {state.age >= 18 &&
                            !isDeceased &&
                            !isRomanceKin &&
                            (isThisSpouse || !isMarriedToSomeoneElse) &&
                            openWeddingRelId === rel.id && (
                              <div
                                data-testid={`wedding-planner-${rel.id}`}
                                className="rounded-xl border border-[#E0A43E]/40 bg-[#15130E] p-3 space-y-3"
                              >
                                {!isThisSpouse && (
                                  <div className="space-y-2 pb-2.5 border-b border-[#E0A43E]/20">
                                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                                      <div className="text-xs font-bold text-white">
                                        Formal Proposal &amp; Vows (55+ Bond)
                                      </div>
                                      <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                                        Bond {rel.affinity}/100
                                      </span>
                                    </div>
                                    <label className="inline-flex items-center gap-2 text-[11px] text-[#CBD5E1] cursor-pointer">
                                      <input
                                        type="checkbox"
                                        data-testid={`friend-prenup-checkbox-${rel.id}`}
                                        checked={friendPrenupChecked}
                                        onChange={(e) => setFriendPrenupChecked(e.target.checked)}
                                        className="w-4 h-4 accent-[#D98A2B]"
                                      />
                                      <span>
                                        Register Galactic Asset Prenup (+250 cr, caps divorce settlement at 10%)
                                      </span>
                                    </label>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <button
                                        type="button"
                                        data-testid={`friend-propose-vows-${rel.id}`}
                                        disabled={
                                          !state.alive ||
                                          Boolean(state.prison) ||
                                          rel.affinity < 55 ||
                                          state.credits < (friendPrenupChecked ? 650 : 400)
                                        }
                                        onClick={() => {
                                          const res = proposeWithVows(
                                            state,
                                            rel.id,
                                            friendPrenupChecked
                                          );
                                          runExpansion(
                                            { state: res.state, success: res.ok, message: res.message },
                                            'victory'
                                          );
                                          if (res.ok) setOpenWeddingRelId(null);
                                        }}
                                        className="min-h-[44px] px-3.5 rounded-lg bg-[#D98A2B] text-[#090B0E] text-xs font-bold disabled:opacity-40 whitespace-nowrap"
                                      >
                                        {rel.affinity < 55
                                          ? `Need 55+ Bond (${rel.affinity}%)`
                                          : `Propose & Marry (${friendPrenupChecked ? '650' : '400'} cr)`}
                                      </button>
                                    </div>
                                  </div>
                                )}

                                <div className="space-y-2">
                                  <div>
                                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                                      <div className="text-xs font-bold text-[#F6C86E]">
                                        {livingAlmanac.weddingTradition.name} on {livingAlmanac.planetName}
                                      </div>
                                      {!isThisSpouse && rel.affinity < 75 && (
                                        <span className="font-mono-tabular text-[10px] text-[#94A3B8]">
                                          Requires 75+ Bond ({rel.affinity}%)
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-[#D5E0EC] italic mt-0.5">
                                      &ldquo;{livingAlmanac.weddingTradition.vowSnippet}&rdquo;
                                    </p>
                                    <p className="text-[11px] text-[#94A3B8] mt-0.5">
                                      {livingAlmanac.weddingTradition.description}
                                    </p>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    {WEDDING_STYLE_OPTIONS.map((style) => (
                                      <button
                                        key={style.id}
                                        type="button"
                                        data-testid={`host-wedding-${style.id}`}
                                        disabled={
                                          !state.alive ||
                                          Boolean(state.prison) ||
                                          (!isThisSpouse && rel.affinity < 75) ||
                                          state.credits < style.cost
                                        }
                                        onClick={() => {
                                          const res = hostCulturalWedding(
                                            state,
                                            rel.id,
                                            style.id,
                                            catalog
                                          );
                                          runExpansion(res, 'victory');
                                          if (res.success) setOpenWeddingRelId(null);
                                        }}
                                        className="min-h-[44px] rounded-lg border border-[#3B3322] bg-[#1C1810] p-2.5 text-left hover:border-[#E0A43E] disabled:opacity-40 transition-colors"
                                      >
                                        <div className="flex items-baseline justify-between gap-2">
                                          <span className="text-xs font-semibold text-white">
                                            {style.name}
                                          </span>
                                          <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                                            {style.cost.toLocaleString()} cr
                                          </span>
                                        </div>
                                        <p className="text-[10px] text-[#9FB0C3] mt-0.5 leading-snug">
                                          +{style.moraleDelta} Morale · +{style.repDelta} Rep
                                        </p>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            )}
                        </div>
                      )}

                      {isChild && confirmingSwitch && (
                        <div
                          data-testid={`confirm-switch-panel-${rel.id}`}
                          className="rounded-xl border border-[#E0A43E]/45 bg-[#171E28] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <p className="text-xs text-[#D5E0EC] leading-relaxed">
                            Pass the datapad to <strong className="text-white">{rel.name}</strong> (Age{' '}
                            {rel.age ?? 0}{rel.birthHomeworld ? `, Born on ${rel.birthHomeworld}` : ''}) now with a{' '}
                            <span className="font-mono-tabular text-[#E0A43E]">
                              {liveInheritance.creditsShare.toLocaleString()} cr
                            </span>{' '}
                            family endowment? You will keep {state.name} as a living Parent.
                          </p>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setConfirmSwitchChildId(null)}
                              className="min-h-[38px] px-3 rounded-lg border border-[#2C3A4F] bg-[#111720] text-xs font-medium text-[#CBD5E1] hover:text-white whitespace-nowrap"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              data-testid={`confirm-play-child-${rel.id}`}
                              onClick={() => {
                                setConfirmSwitchChildId(null);
                                onContinueAsChild(rel.id);
                              }}
                              className="min-h-[38px] px-3.5 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] whitespace-nowrap"
                            >
                              Confirm Switch
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </CollapsibleSection>
      )}

      {/* 3.85 Live Planetary Commodities & Cargo Exchange */}
      {isSectionVisible('exchange') && (() => {
        const exchangeGate = evaluateStrategicGate(state, catalog, 'galactic_exchange', showAllUnlocked);
        return (
          <CollapsibleSection id="life-galactic-exchange" title="Galactic commodities exchange" defaultOpen={false}>
            {exchangeGate.unlocked ? (
              <GalacticExchangeView
                inline
                state={state}
                catalog={catalog}
                onCommitState={(next, msg) => {
                  onCommitExpansionState?.(next, msg ?? 'Commodities transaction completed.', 'credits');
                }}
                onTravelPlanet={onTravelPlanet}
                onOpenGalaxyMap={onOpenGalaxyMap}
              />
            ) : (
              <ProgressiveGateCard
                gate={exchangeGate}
                onEnableSandbox={onToggleShowAllUnlocked}
              />
            )}
          </CollapsibleSection>
        );
      })()}

      {/* 6.6 Multi-Year Personal & Family Story Arcs */}
      {isSectionVisible('social') && onCommitExpansionState && (
        <PersonalStoryArcsSection
          state={state}
          catalog={catalog}
          onRunExpansion={runExpansion}
        />
      )}

      {/* 5. Pets & Companion Droids */}
      {isSectionVisible('pets') && (
        <LifePetsAndDroidsSection
          state={state}
          catalog={catalog}
          open={isSectionOpen('pets')}
          onToggle={() => toggleSection('pets')}
          onRunExpansion={runExpansion}
          onCommitExpansionState={onCommitExpansionState}
        />
      )}

      {/* 5.8 Shipboard Living Companions & Droids */}
      {isSectionVisible('social') && (
        <CollapsibleSection id="life-living-companions" title="Shipboard companions" defaultOpen={false}>
          <LivingCompanionsView
            inline
            state={state}
            onCommitState={(next, msg) => {
              onCommitExpansionState?.(next, msg ?? 'Companion roster updated.', 'confirm');
            }}
          />
        </CollapsibleSection>
      )}

      {/* 6.5 Everyday Rhythm, Local Table/Festivals & Hobbies Hub */}
      {isSectionVisible('daily') && onCommitExpansionState && (
        <EverydayLifeHubSection
          state={state}
          catalog={catalog}
          onRunExpansion={runExpansion}
        />
      )}

      {/* 8. Recreation & Holo-Minigames */}
      {isSectionVisible('minigames') && (
        <CollapsibleSection
          id="life-minigames"
          testId="life-minigames-section"
          title="Recreation & Holo-Minigames"
          subtitle="Play Sabacc, Pazaak, Turret Defense, Quickdraw Duels, Beskar Forging & Force trials (+2 Mastery at 90+)"
          meta={`${visibleFunMinigames.length} Games · ${state.minigameStats?.masteries ?? 0} Mastered · ${state.actionsRemaining} actions`}
          icon={<Gamepad2 className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
          open={isSectionOpen('minigames')}
          onToggle={() => toggleSection('minigames')}
        >
          <div className="divide-y divide-[#1E2937]">
            {visibleFunMinigames.map((mg) => {
              const check = checkFunMinigameEligibility(state, mg);
              const ageLocked = state.age < mg.minAge;
              const bestScore = state.minigameStats?.bestScoreByType?.[mg.type];
              const isMastered = typeof bestScore === 'number' && bestScore >= 90;
              return (
                <div
                  key={mg.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-sm font-semibold text-white">{mg.name}</span>
                      <span className="font-mono-tabular text-xs text-[#94A3B8]">
                        {mg.cost > 0 ? `Buy-in ${mg.cost} cr` : 'Free'}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#4EBA87]">
                        {mg.rewardCredits > 0 ? `Win +${mg.rewardCredits} cr` : 'Stat & Force Mastery'}
                      </span>
                      {typeof bestScore === 'number' && (
                        <span
                          className={`font-mono-tabular text-[11px] font-semibold ${
                            isMastered ? 'text-[#E0A43E]' : 'text-[#7DD3FC]'
                          }`}
                        >
                          {isMastered ? `Mastered ${bestScore}` : `Best ${bestScore}/100`}
                        </span>
                      )}
                      <span
                        className={`font-mono-tabular text-[11px] ${
                          ageLocked ? 'text-[#D68989]' : 'text-[#64748B]'
                        }`}
                      >
                        Age {mg.minAge}+
                      </span>
                    </div>
                    <p className="text-xs text-[#A5B4C6] leading-relaxed">{mg.description}</p>
                  </div>

                  <button
                    type="button"
                    disabled={!check.eligible}
                    onClick={() => onLaunchFunMinigame(mg)}
                    data-testid={`launch-minigame-${mg.id}`}
                    className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                      ageLocked
                        ? 'bg-[#141C26] border border-[#253142] text-[#8FA0B5] cursor-not-allowed'
                        : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-40 disabled:cursor-not-allowed'
                    }`}
                  >
                    {ageLocked ? (
                      <>
                        <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Age {mg.minAge}+</span>
                      </>
                    ) : (
                      'Play Minigame'
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </CollapsibleSection>
      )}

      {/* 8.9 Combat & Force Readiness Strip (Gear Tile) */}
      {activeTile === 'gear' && (
        <CollapsibleSection
          sectionKey="life_combat_readiness"
          defaultOpen
          compact
          testId="combat-readiness-strip"
          title="Tactical Loadout & Readiness"
          subtitle={combatReadiness.readinessLabel}
          meta={`CMB ${combatReadiness.effectiveCombat} · HP ${combatReadiness.health}`}
          metaAccentClass={
            combatReadiness.readinessTier === 'critical'
              ? 'text-[#FCA5A5]'
              : combatReadiness.readinessTier === 'caution'
                ? 'text-[#F4D18C]'
                : 'text-[#86EFAC]'
          }
          borderClass="border-white/[0.11]"
          bgClass="bg-[#11151B]"
        >
          <div className="p-3.5 space-y-3">
            {combatReadiness.needsMedbay && onMedbayTreat && (
              <div className="flex justify-end">
                <button
                  type="button"
                  data-testid="gear-quick-medbay-btn"
                  disabled={!combatReadiness.canAffordMedbay}
                  onClick={onMedbayTreat}
                  className="min-h-[44px] px-3 rounded-lg border border-[#4EBA87]/60 bg-[#12261F] text-xs font-semibold text-[#86EFAC] hover:bg-[#19352B] disabled:opacity-45"
                >
                  Emergency Bacta ({combatReadiness.medbayPatchCost} cr)
                </button>
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-tabular text-xs">
              <div className="rounded-lg border border-white/[0.08] bg-[#0B0F14] px-2.5 py-2">
                <div className="text-[10px] text-[#8FA0B5] uppercase">Combat</div>
                <div className="text-sm font-bold text-white">{combatReadiness.effectiveCombat}</div>
              </div>
              <div className="rounded-lg border border-white/[0.08] bg-[#0B0F14] px-2.5 py-2">
                <div className="text-[10px] text-[#8FA0B5] uppercase">Vitals</div>
                <div className="text-sm font-bold text-white">{combatReadiness.health}/100</div>
              </div>
              <div className="rounded-lg border border-white/[0.08] bg-[#0B0F14] px-2.5 py-2">
                <div className="text-[10px] text-[#8FA0B5] uppercase">Weapon</div>
                <div className="text-[11px] font-semibold text-[#F4D18C] truncate">{combatReadiness.weaponLabel}</div>
              </div>
              <div className="rounded-lg border border-white/[0.08] bg-[#0B0F14] px-2.5 py-2">
                <div className="text-[10px] text-[#8FA0B5] uppercase">
                  {state.forceSensitive ? 'Force' : 'Armor'}
                </div>
                <div className="text-[11px] font-semibold text-[#8CD1FF] truncate">
                  {state.forceSensitive
                    ? `Lv.${combatReadiness.effectiveForce} · ${combatReadiness.forceAlignmentLabel}`
                    : combatReadiness.armorLabel}
                </div>
              </div>
            </div>
          </div>
        </CollapsibleSection>
      )}

      {/* 9. Force Powers Grimoire (Force-Sensitive Characters Only) */}
      {state.forceSensitive && catalog.forcePowers.length > 0 && isSectionVisible('force') && (
        <CollapsibleSection
          id="life-force"
          testId="force-powers-panel"
          title="Force Powers Grimoire"
          subtitle={
            currentPlanet?.force_nexus
              ? `${currentPlanet.name} Force Nexus halves training risk!`
              : 'Train Light, Neutral, or Dark powers for permanent passive bonuses'
          }
          meta={`${(state.learnedForcePowerIds ?? []).length}/${catalog.forcePowers.length} · Force ${state.forceLevel}/100`}
          metaAccentClass="text-[#4EA8DE]"
          icon={<Sparkles className="w-5 h-5 text-[#4EA8DE]" aria-hidden="true" />}
          open={isSectionOpen('force')}
          onToggle={() => toggleSection('force')}
          borderClass="border-[#26384E]"
          bgClass="bg-[#0F1724]"
        >
          <div className="divide-y divide-[#1B2838]">
            <div className="px-4 sm:px-5 py-3 bg-[#0B111A]">
              <div className="flex items-center gap-1 rounded-lg bg-[#0D131B] p-1 border border-[#1E2D40]">
                {(['all', 'light', 'neutral', 'dark'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setForceFilter(tab)}
                    className={`flex-1 min-h-[36px] rounded-md text-xs font-semibold capitalize transition-colors ${
                      forceFilter === tab
                        ? 'bg-[#213247] text-white'
                        : 'text-[#8FA0B5] hover:text-white'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* Force Ghost & Holocron Legacy System (Multi-Generation Dynasty) */}
            {onCommitExpansionState && (() => {
              const holocronLegacy = ensureHolocronLegacyState(state);
              const personal = holocronLegacy.personalHolocron;
              const inheritedList = holocronLegacy.inheritedHolocrons;
              const ghost = holocronLegacy.ancestorGhost;
              return (
                <div
                  data-testid="holocron-legacy-section"
                  className="p-4 sm:px-5 bg-[#0B131E] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-[#7DD3FC]">
                        Force Ghost &amp; Holocron Dynasty Legacy
                      </div>
                      <p className="text-[11px] text-[#94A3B8]">
                        Inscribe your mastered Force techniques into a crystalline Holocron or attune to immortal Force Ghost consciousness so your heirs inherit your wisdom.
                      </p>
                    </div>
                    {holocronLegacy.attunedForceGhost && (
                      <span className="rounded-lg border border-[#38BDF8]/50 bg-[#13283C] px-2.5 py-1 font-mono-tabular text-[11px] font-bold text-[#7DD3FC]">
                        {holocronLegacy.ghostTradition === 'sith'
                          ? 'Sith Essence Wraith Attuned'
                          : 'Luminous Force Ghost Attuned'}
                      </span>
                    )}
                  </div>

                  {(personal || inheritedList.length > 0 || ghost) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {personal && (
                        <div className="rounded-xl border border-[#294866] bg-[#101C2B] p-3 space-y-1">
                          <div className="text-xs font-bold text-white">{personal.title}</div>
                          <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                            Chapter {personal.chaptersRecorded}/3 · {personal.recordedPowerIds.length} Force Techniques Encoded
                          </div>
                        </div>
                      )}
                      {ghost && (
                        <div className="rounded-xl border border-[#3A2E54] bg-[#151324] p-3 space-y-1">
                          <div className="text-xs font-bold text-[#C4B5FD]">
                            Guiding Spirit: {ghost.ancestorName} (Gen {ghost.ancestorGeneration})
                          </div>
                          <div className="text-[11px] italic text-[#A5B4C6]">
                            &ldquo;{ghost.epitaph}&rdquo;
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="holocron-record-btn"
                      disabled={
                        state.actionsRemaining <= 0 ||
                        state.forceLevel < 30 ||
                        (personal?.chaptersRecorded ?? 0) >= 3 ||
                        Boolean(state.prison)
                      }
                      onClick={() => {
                        const res = executeHolocronLegacyAction(state, 'record_personal_holocron', catalog);
                        runExpansion(
                          { state: res.state, success: res.state !== state, message: res.summary },
                          'force'
                        );
                      }}
                      className="min-h-[38px] rounded-lg border border-[#2C4766] bg-[#142233] px-3 py-1.5 text-left text-xs font-semibold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40"
                    >
                      <div>
                        {personal
                          ? personal.chaptersRecorded >= 3
                            ? 'Personal Holocron Complete (Ch. III)'
                            : `Inscribe Holocron Chapter ${personal.chaptersRecorded + 1}/3`
                          : 'Inscribe Personal Force Holocron (Req: Force 30+)'}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                        Pass Mastered Powers to Heirs · +5 Force · +4 Intellect
                      </div>
                    </button>

                    <button
                      type="button"
                      data-testid="holocron-ghost-attune-btn"
                      disabled={
                        state.actionsRemaining <= 0 ||
                        state.forceLevel < 65 ||
                        holocronLegacy.attunedForceGhost ||
                        Boolean(state.prison)
                      }
                      onClick={() => {
                        const res = executeHolocronLegacyAction(state, 'attune_force_ghost', catalog);
                        runExpansion(
                          { state: res.state, success: res.state !== state, message: res.summary },
                          'force'
                        );
                      }}
                      className="min-h-[38px] rounded-lg border border-[#3B2E58] bg-[#191429] px-3 py-1.5 text-left text-xs font-semibold text-[#C4B5FD] hover:border-[#A78BFA] disabled:opacity-40"
                    >
                      <div>
                        {holocronLegacy.attunedForceGhost
                          ? 'Immortal Force Consciousness Attuned'
                          : 'Attune to Force Ghost Immortality (Req: Force 65+)'}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                        Guide Future Generations After Passing · +8 Force
                      </div>
                    </button>

                    <button
                      type="button"
                      data-testid="holocron-study-btn"
                      disabled={state.actionsRemaining <= 0 || Boolean(state.prison)}
                      onClick={() => {
                        const res = executeHolocronLegacyAction(state, 'study_holocron', catalog);
                        runExpansion(
                          { state: res.state, success: res.state !== state, message: res.summary },
                          'force'
                        );
                      }}
                      className="min-h-[38px] rounded-lg border border-[#27463E] bg-[#11221F] px-3 py-1.5 text-left text-xs font-semibold text-[#86EFAC] hover:border-[#4EBA87] disabled:opacity-40"
                    >
                      <div>
                        {inheritedList.length > 0
                          ? `Study ${inheritedList[0].title}`
                          : 'Unearth & Study Ancient Vault Holocron'}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                        Learn Recorded Force Technique · +7 Force · +5 Intellect
                      </div>
                    </button>

                    <button
                      type="button"
                      data-testid="holocron-commune-ghost-btn"
                      disabled={
                        state.actionsRemaining <= 0 ||
                        holocronLegacy.lastCommuneYear === state.currentYear ||
                        Boolean(state.prison)
                      }
                      onClick={() => {
                        const res = executeHolocronLegacyAction(state, 'commune_ancestor_ghost', catalog);
                        runExpansion(
                          { state: res.state, success: res.state !== state, message: res.summary },
                          'force'
                        );
                      }}
                      className="min-h-[38px] rounded-lg border border-[#3C3222] bg-[#221C12] px-3 py-1.5 text-left text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40"
                    >
                      <div>
                        {ghost
                          ? `Commune with ${ghost.ancestorName}'s Spirit`
                          : 'Commune with Luminous Force Ghost'}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                        Inherit Mastered Force Technique · +9 Force · +9 Morale
                      </div>
                    </button>
                  </div>
                </div>
              );
            })()}

            {filteredForcePowers.map((power) => {
              const learned = (state.learnedForcePowerIds ?? []).includes(power.id);
              const check = checkForcePowerEligibility(state, power);
              const effRisk = currentPlanet?.force_nexus
                ? Math.max(2, Math.round(power.training_risk * 0.5))
                : power.training_risk;
              const alignColor =
                power.alignment === 'light'
                  ? 'text-[#4EA8DE]'
                  : power.alignment === 'dark'
                    ? 'text-[#E06C6C]'
                    : 'text-[#E0A43E]';

              return (
                <div
                  key={power.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-sm font-semibold text-white">{power.name}</span>
                      <span className={`font-mono-tabular text-xs font-semibold uppercase ${alignColor}`}>
                        T{power.tier} {power.alignment}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        Force {power.min_force_stat}+ · Risk {effRisk}%
                      </span>
                    </div>
                    <p className="text-xs text-[#A5B4C6] leading-relaxed">{power.description}</p>
                    <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
                      Passive: {power.passive_bonus.summary}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={learned || !check.eligible}
                    onClick={() => onTrainForcePower(power.id)}
                    className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                      learned
                        ? 'bg-[#1A2823] text-[#4EBA87] cursor-default'
                        : check.eligible
                          ? 'bg-[#4EA8DE] text-[#0B0F14] hover:bg-[#71BDF0]'
                          : 'bg-[#17202C] text-[#64748B] cursor-not-allowed'
                    }`}
                  >
                    {learned ? 'Mastered' : check.eligible ? 'Train Power' : check.reasons[0]}
                  </button>
                </div>
              );
            })}
          </div>
        </CollapsibleSection>
      )}

      {/* 10. Era Shipyard & Personal Starships */}
      {eraStarships.length > 0 && isSectionVisible('shipyard') && (
        <CollapsibleSection
          id="era-shipyard"
          testId="starships-panel"
          title="Era Shipyard & Starships"
          subtitle="Hyperdrive hulls cut travel fares to 150 cr, earn cargo income, and boost duty survival"
          meta={`${(state.ownedStarshipIds ?? []).length} Owned · ${eraStarships.length} Models`}
          icon={<Rocket className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
          open={isSectionOpen('shipyard')}
          onToggle={() => toggleSection('shipyard')}
        >
          <div className="divide-y divide-[#1E2937]">
            {eraStarships.map((ship, shipIdx) => {
              const owned = (state.ownedStarshipIds ?? []).includes(ship.id);
              const check = checkStarshipEligibility(state, ship, catalog);
              const restrictedFac = ship.faction_restriction
                ? getFactionById(catalog, ship.faction_restriction)
                : undefined;
              const shipGallery = eraStarships.map((s) => ({
                kind: 'svg' as const,
                svgVariant: 'starship' as const,
                shipClass: s.class,
                shipName: s.name,
                weaponCount: Math.max(1, Math.min(4, Math.ceil(s.combat_rating / 28))),
                shieldRating: Math.min(100, Math.max(30, s.combat_rating)),
                title: s.name,
                subtitle: `${s.class} · ${s.price.toLocaleString()} cr · Combat ${s.combat_rating}/100`,
              }));

              return (
                <div
                  key={ship.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0 flex-1">
                    <StarshipBlueprintSvg
                      shipClass={ship.class}
                      shipName={ship.name}
                      weaponCount={Math.max(1, Math.min(4, Math.ceil(ship.combat_rating / 28)))}
                      shieldRating={Math.min(100, Math.max(30, ship.combat_rating))}
                      compact
                      lightboxTitle={ship.name}
                      lightboxSubtitle={`${ship.class} · ${ship.price.toLocaleString()} cr`}
                      lightboxGallery={shipGallery}
                      lightboxIndex={shipIdx}
                      className="w-full sm:w-40 shrink-0"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-sm font-semibold text-white">{ship.name}</span>
                        <span className="font-mono-tabular text-xs text-[#E0A43E]">
                          {ship.price.toLocaleString()} cr
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[#94A3B8]">{ship.class}</span>
                      </div>
                      <p className="text-xs text-[#A5B4C6] leading-relaxed">{ship.description}</p>
                      <div className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                        {ship.hyperdrive_rating !== null
                          ? `Class ${ship.hyperdrive_rating} Hyperdrive`
                          : 'No Hyperdrive'}{' '}
                        · Cargo {ship.cargo_capacity}t · Combat {ship.combat_rating}/100 · Upkeep{' '}
                        {ship.annual_upkeep.toLocaleString()} cr/yr
                        {restrictedFac ? ` · ${restrictedFac.shortName} Only` : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`buy-ship-btn-${ship.id}`}
                    disabled={owned || !check.eligible}
                    onClick={() => onPurchaseStarship(ship.id)}
                    className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                      owned
                        ? 'bg-[#1A2823] text-[#4EBA87] cursor-default'
                        : check.eligible
                          ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                          : 'bg-[#17202C] text-[#64748B] cursor-not-allowed'
                    }`}
                  >
                    {owned ? 'In Hangar' : check.eligible ? 'Buy Ship' : check.reasons[0]}
                  </button>
                </div>
              );
            })}

            {/* Starship Crew Roster & Berths */}
            {onCommitExpansionState && (
              <div
                data-testid="starship-crew-section"
                className="p-4 sm:px-5 bg-[#0B1018] space-y-3.5"
              >
                {(() => {
                  const shipCrew = state.shipCrew ?? [];
                  const maxBerths = getMaxCrewCapacity(state);
                  const crewBonus = getCrewPassiveBonuses(state);
                  const bonusParts: string[] = [];
                  if (crewBonus.allChecks > 0) bonusParts.push(`+${crewBonus.allChecks} All Checks`);
                  if (crewBonus.combatChecks > 0) bonusParts.push(`+${crewBonus.combatChecks} Combat`);
                  if (crewBonus.intellectChecks > 0) bonusParts.push(`+${crewBonus.intellectChecks} Intellect`);
                  if (crewBonus.charismaChecks > 0) bonusParts.push(`+${crewBonus.charismaChecks} Charisma`);
                  if (crewBonus.annualCargoIncome > 0) bonusParts.push(`+${crewBonus.annualCargoIncome.toLocaleString()} cr/yr`);
                  if (crewBonus.annualHeatMitigation > 0) bonusParts.push(`-${crewBonus.annualHeatMitigation} Heat/yr`);
                  if (crewBonus.healthRegen > 0) bonusParts.push(`+${crewBonus.healthRegen} Health/yr`);

                  return (
                    <>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div>
                          <h4 className="font-display text-lg font-bold tracking-wide text-white">
                            Starship Crew Roster
                          </h4>
                          <p className="text-xs text-[#94A3B8]">
                            Each owned starship opens 3 crew berths (up to 9 specialists) for passive checks, freight income, and heat scrubbing.
                          </p>
                        </div>
                        <span
                          data-testid="crew-berths-count"
                          className="font-mono-tabular text-xs font-semibold text-[#4EA8DE]"
                        >
                          {shipCrew.length}/{maxBerths} Berths Used
                          {crewBonus.annualUpkeep > 0 ? ` · ${crewBonus.annualUpkeep.toLocaleString()} cr/yr Stipends` : ''}
                        </span>
                      </div>

                      {bonusParts.length > 0 && (
                        <div className="font-mono-tabular text-xs text-[#4EBA87]">
                          Active Crew Bonuses: {bonusParts.join(' · ')}
                        </div>
                      )}

                      {shipCrew.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {shipCrew.map((member) => (
                            <div
                              key={member.id}
                              data-testid={`active-crew-${member.id}`}
                              className="rounded-xl border border-[#24433B] bg-[#0D1617] p-3 flex items-center justify-between gap-2.5"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="text-sm font-semibold text-white truncate">
                                  {member.name}
                                </div>
                                <div className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
                                  {member.role} · {member.species}
                                </div>
                                <div className="font-mono-tabular text-[11px] text-[#4EBA87] truncate">
                                  {member.summary}
                                </div>
                              </div>
                              <button
                                type="button"
                                data-testid={`dismiss-crew-${member.id}`}
                                disabled={Boolean(state.prison) || !state.alive}
                                onClick={() => runExpansion(dismissShipCrew(state, member.id), 'nav')}
                                className="min-h-[38px] px-3 rounded-lg border border-[#5A2D35] bg-[#241317] text-xs font-semibold text-[#F4A6A6] hover:bg-[#361C22] disabled:opacity-40 whitespace-nowrap shrink-0"
                              >
                                Dismiss
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {STARSHIP_CREW_CATALOG.filter(
                          (def) => !shipCrew.some((m) => m.id === def.id)
                        ).map((def) => {
                          const check = checkCrewRecruitEligibility(state, def);
                          return (
                            <div
                              key={def.id}
                              data-testid={`crew-catalog-${def.id}`}
                              className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-3 flex flex-col justify-between gap-2"
                            >
                              <div className="space-y-1">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="text-sm font-semibold text-white truncate">
                                      {def.name}
                                    </div>
                                    <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                                      {def.role} · {def.species}
                                    </div>
                                  </div>
                                  <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E] shrink-0">
                                    {def.hireCost.toLocaleString()} cr
                                  </span>
                                </div>
                                <p className="text-xs text-[#A5B4C6] leading-snug">{def.description}</p>
                                <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
                                  {def.summary} · {def.annualUpkeep} cr/yr
                                </div>
                              </div>
                              <button
                                type="button"
                                data-testid={`recruit-crew-${def.id}`}
                                disabled={!check.eligible}
                                onClick={() => runExpansion(recruitShipCrew(state, def.id), 'promote')}
                                className={`min-h-[38px] rounded-lg px-3 text-xs font-bold ${
                                  check.eligible
                                    ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                                    : 'bg-[#151D27] text-[#64748B] cursor-not-allowed'
                                }`}
                              >
                                {check.eligible
                                  ? `Recruit (${def.hireCost.toLocaleString()} cr)`
                                  : check.reasons[0] ?? 'Unavailable'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  );
                })()}
              </div>
            )}
          </div>
        </CollapsibleSection>
      )}

      {/* 13. Endgame Megastructures, Memoirs & Life Ribbons */}
      {isSectionVisible('endgame') && onCommitExpansionState && (
        <CollapsibleSection
          id="life-endgame"
          testId="life-endgame-section"
          title="Endgame Holdings, Memoirs & Ribbons"
          subtitle={`Build galactic megastructures, publish memoirs, donate relief, and collect all ${ribbons.length} Life Ribbons`}
          meta={`Legacy ${legacyScore.toLocaleString()} · ${(state.ownedEndgameProjectIds ?? []).length}/${(catalog.life.endgameProjects ?? []).length} Built · ${unlockedRibbons.size}/${ribbons.length} Ribbons`}
          icon={<Crown className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
          open={isSectionOpen('endgame')}
          onToggle={() => toggleSection('endgame')}
          borderClass="border-[#2C3A4F]"
        >
          <div className="p-4 sm:p-5 space-y-5">
            {/* Endgame Apex Actions */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={Boolean(state.memoirsPublished) || state.age < 35 || Boolean(state.prison) || !state.alive}
                onClick={() => runExpansion(publishHoloMemoirs(state), 'promote')}
                className="min-h-[40px] rounded-xl border border-[#3C3222] bg-[#241C11] px-3.5 text-xs font-bold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40"
              >
                {state.memoirsPublished ? 'Holo-Memoirs Published' : 'Publish Bestselling Holo-Memoirs (Age 35+)'}
              </button>
              <button
                type="button"
                disabled={state.age < 18 || state.credits < 10000 || Boolean(state.prison) || !state.alive}
                onClick={() => runExpansion(donateGalacticCharity(state, 10000), 'heal')}
                className="min-h-[40px] rounded-xl border border-[#243B35] bg-[#10241E] px-3.5 text-xs font-bold text-[#7BE3B5] hover:border-[#4EBA87] disabled:opacity-40"
              >
                {state.age < 18 ? 'Donate 10,000 cr (Age 18+)' : 'Donate 10,000 cr to Galactic Relief'}
              </button>
              <button
                type="button"
                disabled={state.age < 18 || state.credits < 100000 || Boolean(state.prison) || !state.alive}
                onClick={() => runExpansion(donateGalacticCharity(state, 100000), 'promote')}
                className="min-h-[40px] rounded-xl border border-[#243B35] bg-[#10241E] px-3.5 text-xs font-bold text-[#7BE3B5] hover:border-[#4EBA87] disabled:opacity-40"
              >
                {state.age < 18 ? 'Endow Relief Fund (Age 18+)' : 'Endow Sector Relief Fund (100,000 cr)'}
              </button>
            </div>

            {/* Endgame Megastructure Projects */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-tabular text-xs uppercase text-[#E0A43E]">
                  Endgame Megastructures &amp; Empire Holdings ({(state.ownedEndgameProjectIds ?? []).length}/{(catalog.life.endgameProjects ?? []).length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['all', 'Military', 'Political', 'Industry', 'Force', 'Underworld', 'Apex'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setEndgameCatFilter(cat)}
                      className={`rounded-lg px-2 py-1 text-[10px] font-mono-tabular uppercase ${
                        endgameCatFilter === cat
                          ? 'bg-[#E0A43E] text-[#0B0F14] font-bold'
                          : 'bg-[#0D131B] border border-[#253142] text-[#94A3B8]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {(catalog.life.endgameProjects ?? [])
                  .filter((proj) => endgameCatFilter === 'all' || proj.category === endgameCatFilter)
                  .map((proj) => {
                  const owned = (state.ownedEndgameProjectIds ?? []).includes(proj.id);
                  const ageLocked = state.age < 18;
                  const tierLocked = playerTier < proj.minRankTier;
                  const forceLocked = Boolean(proj.requiresForceSensitive && !state.forceSensitive);
                  const creditsLocked = state.credits < proj.cost;
                  const disabled = owned || ageLocked || tierLocked || forceLocked || creditsLocked || Boolean(state.prison) || !state.alive;
                  const lockLabel = owned
                    ? 'Constructed'
                    : ageLocked
                      ? 'Requires Age 18+'
                      : forceLocked
                        ? 'Requires Force Sensitivity'
                        : tierLocked
                          ? `Requires Tier ${proj.minRankTier}+ (Current: ${playerTier})`
                          : `Fund Project (${proj.cost.toLocaleString()} cr)`;
                  return (
                    <div key={proj.id} className="rounded-xl border border-[#2C3A4F] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-sm font-bold text-white">{proj.name}</div>
                          <span className="font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
                            +{proj.legacyPoints} Leg.
                          </span>
                        </div>
                        <p className="text-xs text-[#94A3B8] mt-1">{proj.description}</p>
                        <div className="font-mono-tabular text-[11px] text-[#4EBA87] mt-1.5">
                          +{proj.annualIncome.toLocaleString()} cr/yr · Tier {proj.minRankTier}+ · {proj.cost.toLocaleString()} cr
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => runExpansion(fundEndgameProject(state, proj.id, catalog), 'victory')}
                        className={`min-h-[38px] rounded-lg text-xs font-bold ${
                          owned
                            ? 'bg-[#122B22] text-[#4EBA87] border border-[#275442]'
                            : disabled
                              ? 'bg-[#151D27] text-[#5B6B7F] cursor-not-allowed'
                              : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                        }`}
                      >
                        {lockLabel}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 20 Life Ribbons */}
            <div className="space-y-2">
              <div className="font-mono-tabular text-xs uppercase text-[#7DD3FC]">
                Galactic Life Ribbons &amp; Achievements ({unlockedRibbons.size}/{ribbons.length})
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ribbons.map((r) => {
                  const got = unlockedRibbons.has(r.id);
                  return (
                    <div
                      key={r.id}
                      title={r.description}
                      className={`rounded-xl border p-2.5 text-xs ${
                        got
                          ? 'border-[#E0A43E]/60 bg-[#221B10] text-white'
                          : 'border-[#1E2937] bg-[#0B1017] text-[#64748B]'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <MedalRibbonSvg
                          idOrTitle={r.id}
                          category={r.name}
                          size={30}
                          className={`shrink-0 mt-0.5 ${got ? '' : 'opacity-40 grayscale'}`}
                        />
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{r.name}</div>
                          <div className="text-[10px] mt-0.5 leading-snug opacity-85">{r.description}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </CollapsibleSection>
      )}

      {/* #6 Galactic HoloNet Celebrity, Sports & Physical Dynasty Heirloom Vault */}
      {isSectionVisible('celebrity_fame') && (
        <LifeCelebrityAndHeirloomSection
          state={state}
          open={isSectionOpen('celebrity_fame')}
          onToggle={() => toggleSection('celebrity_fame')}
          onCommitState={onCommitExpansionState}
        />
      )}

      {/* Expanded Sandbox Systems: Master/Apprentice Lineage, Planetary Trade, Stronghold & Refits, Cybernetics Loadout */}
      <SandboxSystemsPanel
        state={state}
        catalog={catalog}
        actionsLocked={actionsLocked}
        isSectionVisible={(id: SandboxSectionId) => isSectionVisible(id)}
        isSectionOpen={(id: SandboxSectionId) => isSectionOpen(id)}
        toggleSection={(id: SandboxSectionId) => toggleSection(id)}
        runExpansion={runExpansion}
      />

      <ChallengesAndFeatsModal
        open={featsModalOpen}
        onClose={() => setFeatsModalOpen(false)}
        state={state}
        initialTab={state.activeScenario ? 'scenarios' : 'achievements'}
      />
    </div>
  );
});
