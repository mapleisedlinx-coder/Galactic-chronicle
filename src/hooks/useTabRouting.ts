import { checkSoloTravelAccess } from '../engine/ageAndRoleGates';
import type { InventoryTarget } from '../engine/inventory';
import { revealSection } from '../components/wayfinding';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useGameState } from '../context/GameStateContext';
import { playDatapadTone } from '../engine/sound';
import type { ChronicleSubTabId } from '../components/ChroniclePanel';
import type { CareerSubTabId } from '../components/CareerPanel';
import type { ActivitiesSubTabId } from '../components/ActivitiesPanel';
import type { FactionsSubTabId } from '../components/FactionsPanel';
import type { LifeSubTabId } from '../components/LifePanel';
import {
  loadNavigationPrefs,
  migrateLegacyTabId,
  routedTab,
  saveLastSubTab,
  saveNavigationPrefs,
  toggleBookmarkedPlanet,
  toggleSimpleMode,
} from '../engine/navigation';
import type { LegacyTabId, NavFrame, NavigationPrefs, PrimaryTabId } from '../engine/navigation';
import type { PathHubMode } from '../components/PathHubPanel';

export function useTabRouting() {
  const { state, setUnreadEventNotice, showFeedback } = useGameState();

  const [activeTab, setActiveTab] = useState<PrimaryTabId>('chronicle');
  const [navPrefs, setNavPrefs] = useState<NavigationPrefs>(() => loadNavigationPrefs());
  const [navStack, setNavStack] = useState<NavFrame[]>([]);
  const [inlineJumpLabel, setInlineJumpLabel] = useState<string | null>(null);
  const [chronicleSubTabRequest, setChronicleSubTabRequest] = useState<{
    tab: ChronicleSubTabId;
    nonce: number;
  } | null>(null);
  const [careerSubTabRequest, setCareerSubTabRequest] = useState<{
    tab: CareerSubTabId;
    nonce: number;
  } | null>(null);
  const [factionsSubTabRequest, setFactionsSubTabRequest] = useState<{
    tab: FactionsSubTabId;
    nonce: number;
  } | null>(null);
  const [lifeSubTabRequest, setLifeSubTabRequest] = useState<{
    tab: LifeSubTabId;
    inventory?: InventoryTarget;
    nonce: number;
  } | null>(null);
  const [activitiesSubTabRequest, setActivitiesSubTabRequest] = useState<{
    tab: ActivitiesSubTabId;
    nonce: number;
  } | null>(null);
  const [pathModeRequest, setPathModeRequest] = useState<{
    mode: PathHubMode;
    subTab?: string;
    nonce: number;
  } | null>(null);
  const [lastCareerSubTab, setLastCareerSubTab] = useState<CareerSubTabId | undefined>(undefined);
  const [lastActivitiesSubTab, setLastActivitiesSubTab] = useState<ActivitiesSubTabId | undefined>(
    undefined
  );
  const [focusCodexSignal, setFocusCodexSignal] = useState(0);
  const [focusedLoreId, setFocusedLoreId] = useState<string | null>(null);

  const scrollCacheRef = useRef<Record<string, number>>({});

  const restoreScrollForPosition = useCallback((targetY: number) => {
    if (typeof window === 'undefined') return;
    const applyScroll = () => {
      try {
        window.scrollTo({ top: targetY, left: 0, behavior: 'auto' });
      } catch {
        window.scrollTo(0, targetY);
      }
      if (document.scrollingElement) {
        document.scrollingElement.scrollTop = targetY;
      }
      if (document.documentElement) {
        document.documentElement.scrollTop = targetY;
      }
      if (document.body) {
        document.body.scrollTop = targetY;
      }
    };
    applyScroll();
    window.requestAnimationFrame(() => {
      applyScroll();
      window.requestAnimationFrame(applyScroll);
    });
  }, []);

  const handleToggleShowAllUnlocked = useCallback(() => {
    playDatapadTone('nav');
    setNavPrefs((prev) => {
      const next: NavigationPrefs = { ...prev, showAllUnlocked: !prev.showAllUnlocked };
      saveNavigationPrefs(next);
      return next;
    });
  }, []);

  const handleToggleSimpleMode = useCallback(() => {
    playDatapadTone('nav');
    setNavPrefs((prev) => toggleSimpleMode(prev));
  }, []);

  const handleToggleDisableTabSwipe = useCallback(() => {
    playDatapadTone('nav');
    setNavPrefs((prev) => {
      const next: NavigationPrefs = { ...prev, disableTabSwipe: !prev.disableTabSwipe };
      saveNavigationPrefs(next);
      return next;
    });
  }, []);

  const handleToggleBookmarkPlanet = useCallback((planetId: string) => {
    playDatapadTone('tap');
    setNavPrefs((prev) => toggleBookmarkedPlanet(prev, planetId));
  }, []);

  const cancelSeek = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => cancelSeek.current?.(), []);
  const seek = useCallback((id: string) => {
    cancelSeek.current?.();
    cancelSeek.current = revealSection(id, !!state?.world, () => {
      showFeedback('This feature is unavailable in your current situation.');
    });
  }, [state?.world, showFeedback]);

  const handleSwitchTab = useCallback(
    (
      tabInput: PrimaryTabId | LegacyTabId,
      options?: {
        preserveNavStack?: boolean;
        targetSubTab?: string;
        scrollY?: number;
        scrollTargetId?: string;
        inventory?: InventoryTarget;
      }
    ) => {
      cancelSeek.current?.();
      let requestedTab = migrateLegacyTabId(tabInput);
      const target = options?.targetSubTab;
      if (requestedTab === 'chronicle') {
        if (target === 'play' || target === 'adventures') {
          requestedTab = 'self'; options = { ...options, targetSubTab: 'adventures' };
        } else if (target === 'dispatch' || target === 'news' || target === 'lore_codex' || target === 'codex') {
          requestedTab = 'galaxy'; options = { ...options, targetSubTab: target === 'dispatch' || target === 'news' ? 'news' : 'codex' };
        }
      }
      if (requestedTab === 'galaxy' && ['news', 'codex'].includes(options?.targetSubTab ?? '') &&
          state && !navPrefs.showAllUnlocked && (state.age < 13 || state.prison)) requestedTab = 'self';
      const tab = routedTab(requestedTab, options?.targetSubTab);
      playDatapadTone('nav');
      if (
        document.activeElement instanceof HTMLElement &&
        document.activeElement !== document.body
      ) {
        document.activeElement.blur();
      }
      if (typeof window !== 'undefined') {
        const curSub = navPrefs.lastSubTabs[activeTab] ?? 'default';
        scrollCacheRef.current[`${activeTab}:${curSub}`] = window.scrollY;
      }
      if (!options?.preserveNavStack) {
        setNavStack([]);
        setInlineJumpLabel(null);
      }
      if (tabInput === 'career') {
        const mapped = options?.targetSubTab ?? 'duty';
        setPathModeRequest({ mode: 'career', subTab: mapped, nonce: Date.now() });
        if (!options?.targetSubTab) {
          setNavPrefs((prev) => saveLastSubTab(prev, 'path', mapped));
        }
      } else if (tabInput === 'activities') {
        const mapped = options?.targetSubTab ?? 'planet';
        setPathModeRequest({ mode: 'ops', subTab: mapped, nonce: Date.now() });
        if (!options?.targetSubTab) {
          setNavPrefs((prev) => saveLastSubTab(prev, 'path', mapped));
        }
      }
      if (options?.targetSubTab) {
        if (tab === 'chronicle') {
          setNavPrefs((prev) => saveLastSubTab(prev, tab, options.targetSubTab!));
          setChronicleSubTabRequest({ tab: options.targetSubTab as ChronicleSubTabId, nonce: Date.now() });
        } else if (
          tabInput === 'career' ||
          (tab === 'path' &&
            (options.targetSubTab === 'duty' ||
              options.targetSubTab === 'company' ||
              options.targetSubTab === 'jobs' ||
              options.targetSubTab === 'ops' ||
              options.targetSubTab === 'sovereignty' ||
              options.targetSubTab === 'supremacy' ||
              options.targetSubTab === 'syndicate' ||
              options.targetSubTab === 'fleet_covert' ||
              options.targetSubTab === 'active' ||
              options.targetSubTab === 'market'))
        ) {
          const mappedCareerTab: CareerSubTabId =
            options.targetSubTab === 'active'
              ? 'duty'
              : options.targetSubTab === 'market'
                ? 'jobs'
                : (options.targetSubTab as CareerSubTabId);
          setNavPrefs((prev) => saveLastSubTab(prev, 'path', mappedCareerTab));
          setPathModeRequest({ mode: 'career', subTab: mappedCareerTab, nonce: Date.now() });
          setCareerSubTabRequest({ tab: mappedCareerTab, nonce: Date.now() });
          setLastCareerSubTab(mappedCareerTab);
        } else if (tabInput === 'activities' || tab === 'path') {
          setNavPrefs((prev) => saveLastSubTab(prev, 'path', options.targetSubTab!));
          setPathModeRequest({ mode: 'ops', subTab: options.targetSubTab, nonce: Date.now() });
          setActivitiesSubTabRequest({ tab: options.targetSubTab as ActivitiesSubTabId, nonce: Date.now() });
          setLastActivitiesSubTab(options.targetSubTab as ActivitiesSubTabId);
        } else if (tab === 'galaxy') {
          setNavPrefs((prev) => saveLastSubTab(prev, tab, options.targetSubTab!));
          setFactionsSubTabRequest({ tab: options.targetSubTab as FactionsSubTabId, nonce: Date.now() });
        } else if (tab === 'self' || tab === 'assets') {
          setNavPrefs((prev) => saveLastSubTab(prev, tab, options.targetSubTab!));
          setLifeSubTabRequest({ tab: options.targetSubTab as LifeSubTabId, inventory: options.inventory, nonce: Date.now() });
        }
      }
      setActiveTab(tab);
      if (tab === 'chronicle') {
        setUnreadEventNotice(null);
      }
      if (options?.scrollTargetId) {
        restoreScrollForPosition(0);
        seek(options.scrollTargetId);
      } else {
        const targetY = options?.scrollY ?? 0;
        restoreScrollForPosition(targetY);
      }
    },
    [activeTab, navPrefs.lastSubTabs, navPrefs.showAllUnlocked, state, restoreScrollForPosition, seek]
  );

  const handleSubTabChange = useCallback(
    (tab: PrimaryTabId, nextSubTab: string) => {
      const prevSubTab = navPrefs.lastSubTabs[tab] ?? 'default';
      if (prevSubTab === nextSubTab) return;
      if (tab === 'self' || tab === 'assets') setLifeSubTabRequest(null);
      if (inlineJumpLabel) {
        setInlineJumpLabel(null);
        setNavStack([]);
      }
      if (typeof window !== 'undefined') {
        scrollCacheRef.current[`${tab}:${prevSubTab}`] = window.scrollY;
      }
      setNavPrefs((prev) => saveLastSubTab(prev, tab, nextSubTab));
      restoreScrollForPosition(0);
    },
    [navPrefs.lastSubTabs, restoreScrollForPosition, inlineJumpLabel]
  );

  const handleChronicleSubTabChange = useCallback(
    (sub: ChronicleSubTabId) => handleSubTabChange('chronicle', sub),
    [handleSubTabChange]
  );

  const handleLifeSubTabChange = useCallback(
    (sub: LifeSubTabId) => handleSubTabChange('self', sub),
    [handleSubTabChange]
  );

  const handleAssetsSubTabChange = useCallback(
    (sub: LifeSubTabId) => handleSubTabChange('assets', sub),
    [handleSubTabChange]
  );

  const handleFactionsSubTabChange = useCallback(
    (sub: FactionsSubTabId) => handleSubTabChange('galaxy', sub),
    [handleSubTabChange]
  );

  const handleOpenLoreInCodex = useCallback(
    (loreId: string) => {
      playDatapadTone('tap');
      setFocusedLoreId(loreId);
      setFocusCodexSignal((n) => n + 1);
      handleSwitchTab('galaxy', { targetSubTab: 'codex' });
    },
    [handleSwitchTab]
  );

  const handleOpenTravel = useCallback(() => {
    const gate=state?checkSoloTravelAccess(state.age):null;
    if (gate && !gate.allowed) {
      playDatapadTone('alert');
      showFeedback(gate.reason ?? 'Solo travel is not available yet.');
      return;
    }
    handleSwitchTab('self', { targetSubTab: 'travel' });
  }, [state, navPrefs.showAllUnlocked, handleSwitchTab, showFeedback]);

  const handleOpenVenues = useCallback(() => {
    handleSwitchTab('life', { targetSubTab: 'shop', scrollTargetId: 'life-venues' });
  }, [handleSwitchTab]);

  const handleJumpToLifeSection = useCallback(
    (
      subTab: LifeSubTabId,
      elementId?: string,
      preserveNavStack = false
    ) => {
      handleSwitchTab('life', {
        preserveNavStack,
        targetSubTab: subTab,
        scrollTargetId: elementId,
      });
    },
    [handleSwitchTab]
  );

  const currentView = useCallback(() =>
    document.querySelector<HTMLElement>('main .wf-views')?.dataset.currentView ??
    navPrefs.lastSubTabs[activeTab], [activeTab, navPrefs.lastSubTabs]);

  return {
    activeTab,
    setActiveTab,
    navPrefs,
    setNavPrefs,
    navStack,
    setNavStack,
    inlineJumpLabel,
    setInlineJumpLabel,
    chronicleSubTabRequest,
    careerSubTabRequest,
    factionsSubTabRequest,
    lifeSubTabRequest,
    activitiesSubTabRequest,
    pathModeRequest,
    lastCareerSubTab,
    setLastCareerSubTab,
    lastActivitiesSubTab,
    setLastActivitiesSubTab,
    focusCodexSignal,
    focusedLoreId,
    scrollCacheRef,
    restoreScrollForPosition,
    handleToggleShowAllUnlocked,
    handleToggleSimpleMode,
    handleToggleDisableTabSwipe,
    handleToggleBookmarkPlanet,
    seek,
    handleSwitchTab,
    handleSubTabChange,
    handleChronicleSubTabChange,
    handleLifeSubTabChange,
    handleAssetsSubTabChange,
    handleFactionsSubTabChange,
    handleOpenLoreInCodex,
    handleOpenTravel,
    handleOpenVenues,
    handleJumpToLifeSection,
    currentView,
  };
}
