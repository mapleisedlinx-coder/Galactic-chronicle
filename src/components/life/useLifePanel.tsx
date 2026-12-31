import type { InventoryTarget } from '../../engine/inventory';
import React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Coins, Compass, Heart, ShieldAlert, Sparkles, Users } from 'lucide-react';
import type {
  CharacterState,
  CrimeSidegig,
  ForceAlignmentTag,
  FunMinigameDef,
  GameCatalog,
  LifeAssetType,
} from '../../engine/types';
import {
  ADOPTION_COST,
  ADULT_AGE,
  MAX_CHILDREN,
  MIN_PARENT_AGE,
  calculateChildInheritance,
  checkActivityEligibility,
  ensureDailyLifeState,
  ensureDeepLifeState,
  evaluateLifeRibbons,
  getActiveLivingSpouse,
  getActiveRoommate,
  getAvailableStarshipsForEra,
  getCharacterCareerTier,
  getCrimeRankLabel,
  getCurrentPlanet,
  getEducationSalaryMultiplier,
  getEffectiveAnnualHousingCost,
  getHousingTierById,
  getLegacyScore,
  getPlanetaryLivingAlmanac,
  getPlayableChildren,
  getVisibleActivitiesForCharacter,
} from '../../engine/engine';
import { computeCombatReadinessSummary } from '../../engine/tacticalFeedback';
import { isOutOfActions } from '../../engine/actionPoints';
import type { DatapadToneKind } from '../../engine/sound';
import {
  getCollapsiblePref,
  setCollapsiblePref,
  toggleCollapsiblePref,
} from '../../engine/collapsiblePrefs';
import { useCollapsiblePrefsSnapshot } from '../../hooks/useCollapsiblePreference';
import type { ExpansionCommitFn } from '../ExpansionPanels';
import type { TabActionTile } from '../TabActionGrid';
import type { GameActionId } from '../ActionLauncherGrid';
import { getVisibleSelfSubTabs, resolveSelfSubTab } from '../../engine/subTabNavigation';
import type { SelfSubTab } from '../../engine/subTabNavigation';

export type SelfTileId =
  | SelfSubTab
  | 'home'
  | 'health'
  | 'daily'
  | 'travel'
  | 'ships'
  | 'shop'
  | 'pets'
  | 'crime'
  | 'cell'
  | 'legacy';

export type LifeSubTabId =
  | 'family_daily'
  | 'travel_fleet'
  | 'trade_market'
  | 'gear_force_crime'
  | 'fame_legacy'
  | SelfTileId;

export interface LifePanelProps {
  assets?: boolean;
  yearDesk?: React.ReactNode;
  adventuresDesk?: React.ReactNode;
  successionDesk?: React.ReactNode;
  newsDesk?: React.ReactNode;
  codexDesk?: React.ReactNode;
  state: CharacterState;
  catalog: GameCatalog;
  simpleMode?: boolean;
  showAllUnlocked?: boolean;
  onToggleShowAllUnlocked?: () => void;
  onBrowseItems?: (category: LifeAssetType, name: string) => void;
  requestedSubTab?: { tab: LifeSubTabId; nonce: number; inventory?: InventoryTarget } | null;
  activeSubTab?: LifeSubTabId;
  visibleSubTabs?: LifeSubTabId[];
  onSubTabChange?: (tab: LifeSubTabId) => void;
  onOpenGalaxyMap?: () => void;
  onOpenCompanyHQ?: () => void;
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
  onRunRoutineAndAdvance?: () => void;
  onAgeUp?: () => void;
  onSwitchPrimaryTab?: (tab: 'self' | 'path' | 'galaxy' | 'assets' | 'chronicle', subTab?: string) => void;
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

const SELF_TILE_SECTIONS: Record<SelfSubTab, LifeSectionId[]> = {
  overview: [],
  year: [],
  adventures: [],
  news: [],
  codex: [],
  living: ['daily', 'education', 'minigames', 'travel'],
  family: ['social', 'pets', 'endgame', 'celebrity_fame'],
  wealth: ['exchange', 'shop', 'trade', 'prison', 'crime'],
  gear: ['loadout', 'force', 'lineage', 'shipyard', 'stronghold'],
};

function resolveSelfTileId(tab: LifeSubTabId | undefined, isPrison: boolean): SelfSubTab {
  return resolveSelfSubTab(tab, isPrison);
}

export function useLifePanel({
  state,
  catalog,
  assets = false,
  simpleMode = false,
  showAllUnlocked = false,
  onToggleShowAllUnlocked,
  requestedSubTab,
  activeSubTab: controlledSubTab,
  onSubTabChange,
  onOpenGalaxyMap,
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
}: LifePanelProps) {
  const [localTile, setLocalTile] = useState<SelfSubTab>(() =>
    resolveSelfTileId(controlledSubTab, Boolean(state.prison))
  );

  const visibleTileIds = useMemo<SelfSubTab[]>(() => {
    const base = getVisibleSelfSubTabs(state, showAllUnlocked);
    if (state.prison) return assets ? base : ['wealth', 'year', 'news', 'codex'];
    if (!assets) return ['overview', 'living', 'family', 'year', 'adventures', ...(state.age < 13 && !showAllUnlocked ? ['news', 'codex'] as const : [])];
    return base.filter(id => id === 'wealth' || id === 'gear');
  }, [assets, showAllUnlocked, state]);

  const rawTile: SelfSubTab = assets && !visibleTileIds.length ? 'overview' : controlledSubTab
      ? resolveSelfTileId(controlledSubTab, Boolean(state.prison))
      : localTile;

  const activeTile: SelfSubTab =
    visibleTileIds.length > 0 && !visibleTileIds.includes(rawTile) ? visibleTileIds[0] : rawTile;

  const collapsiblePrefs = useCollapsiblePrefsSnapshot();
  const sectionDefaults: Record<LifeSectionId, boolean> = {
    youth: true,
    prison: true,
    travel: false,
    lineage: false,
    trade: false,
    stronghold: false,
    loadout: true,
    education: false,
    exchange: false,
    pets: false,
    social: true,
    daily: true,
    minigames: false,
    force: true,
    shipyard: true,
    shop: true,
    crime: false,
    celebrity_fame: false,
    endgame: false,
  };

  const [crimeTierFilter, setCrimeTierFilter] = useState<'all' | 'petty' | 'mid' | 'major' | 'legendary'>('all');
  const [endgameCatFilter, setEndgameCatFilter] = useState<string>('all');
  const [forceFilter, setForceFilter] = useState<'all' | ForceAlignmentTag>('all');
  const [relativeId, selectRelative] = useState('');
  const currentRelative = state.relationships.find(r=>r.id===relativeId);
  const [confirmSwitchChildId, setConfirmSwitchChildId] = useState<string | null>(null);
  const [openWeddingRelId, setOpenWeddingRelId] = useState<string | null>(null);
  const [friendPrenupChecked, setFriendPrenupChecked] = useState(true);
  const [featsModalOpen, setFeatsModalOpen] = useState(false);

  const activeLivingSpouse = useMemo(() => getActiveLivingSpouse(state), [state]);
  const deepLifeState = useMemo(() => ensureDeepLifeState(state), [state]);

  const handleSelectTile = (tile: SelfSubTab) => {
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
      setLocalTile('wealth');
      setCollapsiblePref('self_sec_prison', true);
    }
  }, [isIncarcerated]);

  const toggleSection = (id: LifeSectionId) => {
    toggleCollapsiblePref(`self_sec_${id}`, sectionDefaults[id]);
  };

  const isSectionVisible = (id: LifeSectionId) => {
    if (state.prison) return id === 'prison';
    if (id === 'prison') return false;
    if (id === 'youth' && (!state.alive || state.age > 16)) return false;
    return SELF_TILE_SECTIONS[activeTile].includes(id);
  };

  const isSectionOpen = (id: LifeSectionId) => {
    const key = `self_sec_${id}`;
    if (Object.prototype.hasOwnProperty.call(collapsiblePrefs, key)) {
      return collapsiblePrefs[key];
    }
    return getCollapsiblePref(key, sectionDefaults[id]);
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
    isOutOfActions(state) ||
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
    !state.alive || isOutOfActions(state) || Boolean(state.pendingTransitionId);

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


  const petCompanionCount =
    (state.ownedPets?.length ?? 0) +
    (state.customDroids?.length ?? 0) +
    (state.tamedCreatures?.length ?? 0);
  const housingTier = useMemo(
    () => getHousingTierById(state.realEstate?.accommodationTier??state.housingTierId),
    [state.realEstate?.accommodationTier,state.housingTierId]
  );

  const gearBadgeCount =
    state.ownedStarshipIds.length + (state.learnedForcePowerIds?.length ?? 0);

  const allSelfTiles: Array<TabActionTile<SelfSubTab>> = [
    {id: 'overview', label: 'Overview', icon: Compass},
    {id: 'year', label: 'Year plans', icon: Compass},
    {id: 'adventures', label: 'Adventures', icon: Sparkles},
    {id: 'news', label: 'News', icon: Compass},
    {id: 'codex', label: 'Lore', icon: Sparkles},
    {
      id: 'living',
      label: 'Living & Health',
      icon: Heart,
      alert: Boolean(state.activeInjury || state.stats.health < 75),
      badge: state.activeInjury
        ? '!'
        : state.stats.health < 75
          ? `${state.stats.health}%`
          : undefined,
    },
    {
      id: 'family',
      label: 'People & Family',
      icon: Users,
      badge: (livingRelationshipsCount + petCompanionCount) || undefined,
    },
    {
      id: 'wealth',
      label: state.prison ? 'Cell' : 'Money & Shop',
      icon: state.prison ? ShieldAlert : Coins,
      alert: Boolean(state.prison),
      badge: state.prison ? `${state.prison.yearsRemaining}y` : undefined,
    },
    {
      id: 'gear',
      label: state.forceSensitive ? 'Ship & Force' : 'Ship & Gear',
      icon: Sparkles,
      badge: gearBadgeCount > 0 ? gearBadgeCount : undefined,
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

  return {
    state,
    catalog,
    onToggleShowAllUnlocked,
    requestedSubTab,
    onOpenGalaxyMap,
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
    assets,
    simpleMode,
    showAllUnlocked,
    activeTile,
    crimeTierFilter,
    setCrimeTierFilter,
    endgameCatFilter,
    setEndgameCatFilter,
    forceFilter,
    setForceFilter,
    selectRelative,
    currentRelative,
    confirmSwitchChildId,
    setConfirmSwitchChildId,
    openWeddingRelId,
    setOpenWeddingRelId,
    friendPrenupChecked,
    setFriendPrenupChecked,
    featsModalOpen,
    setFeatsModalOpen,
    activeLivingSpouse,
    deepLifeState,
    handleSelectTile,
    toggleSection,
    isSectionVisible,
    isSectionOpen,
    runExpansion,
    visibleActivities,
    children,
    liveInheritance,
    dailyLifeState,
    livingAlmanac,
    activeRoommate,
    housingRentInfo,
    combatReadiness,
    livingRelationshipsCount,
    actionsLocked,
    canAdopt,
    isYouth,
    visibleFunMinigames,
    prisonActionDisabled,
    currentPlanet,
    eraStarships,
    filteredForcePowers,
    legacyScore,
    ribbons,
    unlockedRibbons,
    notoriety,
    crimeRank,
    eduMult,
    playerTier,
    totalSharesOwned,
    housingTier,
    clinicCard,
    selfTiles,
  };
}
