import { checkSoloTravelAccess } from '../engine/ageAndRoleGates';
import type { InventoryTarget } from '../engine/inventory';
import { cancelActiveReveal,revealSection,restoreWayfinderFocus,type WayfinderFocusTarget } from '../components/wayfinding';
import {directoryRouteScope} from '../engine/wayfinder';
import {resolveNavigationTarget,resolvePathSubTab,resolveSelfSubTab,resolveGalaxySubTab,resolveStorySubTab} from '../engine/subTabNavigation';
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
  saveLastSubTab,
  saveNavigationPrefs,
  toggleBookmarkedPlanet,
  toggleSimpleMode,
} from '../engine/navigation';
import type { LegacyTabId, NavFrame, NavigationPrefs, PrimaryTabId } from '../engine/navigation';
import type { PathHubMode } from '../components/PathHubPanel';

export function useTabRouting() {
  const { state, catalog, canUseCurrentNavigation, playingSlotId, latestStateRef, setUnreadEventNotice, showFeedback } = useGameState();

  const [activeTab, setActiveTabRaw] = useState<PrimaryTabId>('chronicle');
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
  const requestNonce=useRef(0);
  const scrollFrame=useRef(0),seekSeq=useRef(0),cancelSeek=useRef<(()=>void)|undefined>(undefined),pendingTarget=useRef<{tab:PrimaryTabId;view?:string}|undefined>(undefined);
  const slotRef=useRef(playingSlotId);slotRef.current=playingSlotId;
  const scope=directoryRouteScope(state,playingSlotId),previousScope=useRef(scope);
  const [routeStatus,setRouteStatus]=useState<{label:string;status:'loading'|'unavailable'}|null>(null);
  const cancelRoute=useCallback(()=>{
    seekSeq.current++;cancelSeek.current?.();cancelSeek.current=undefined;cancelActiveReveal();pendingTarget.current=undefined;
    if(scrollFrame.current){cancelAnimationFrame(scrollFrame.current);scrollFrame.current=0;}
    setRouteStatus(null);
  },[]);
  const setActiveTab=useCallback((tab:PrimaryTabId|((prev:PrimaryTabId)=>PrimaryTabId))=>{cancelRoute();setActiveTabRaw(tab);},[cancelRoute]);
  useEffect(()=>()=>{seekSeq.current++;cancelSeek.current?.();cancelActiveReveal();if(scrollFrame.current)cancelAnimationFrame(scrollFrame.current);},[]);
  useEffect(()=>{if(previousScope.current===scope)return;previousScope.current=scope;cancelRoute();setNavStack([]);setInlineJumpLabel(null);setChronicleSubTabRequest(null);setCareerSubTabRequest(null);setFactionsSubTabRequest(null);setLifeSubTabRequest(null);setActivitiesSubTabRequest(null);setPathModeRequest(null);scrollCacheRef.current={};},[scope,cancelRoute]);
  const latestScope=useCallback(()=>directoryRouteScope(latestStateRef.current,slotRef.current),[latestStateRef]);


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
    if(scrollFrame.current)cancelAnimationFrame(scrollFrame.current);
    const requestScope=latestScope();applyScroll();
    scrollFrame.current=window.requestAnimationFrame(()=>{if(latestScope()!==requestScope)return;applyScroll();scrollFrame.current=window.requestAnimationFrame(()=>{scrollFrame.current=0;if(latestScope()===requestScope)applyScroll();});});
  }, [latestScope]);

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

  const seek = useCallback((id:string,target?:{tab:PrimaryTabId;view?:string})=>{
    seekSeq.current++;cancelSeek.current?.();const seq=seekSeq.current,sourceScope=latestScope();pendingTarget.current=target;
    const isCurrent=()=>{const live=latestStateRef.current;return seq===seekSeq.current&&latestScope()===sourceScope&&!!live&&canUseCurrentNavigation(live,catalog);};
    cancelSeek.current=revealSection(id,!!latestStateRef.current?.world,()=>{
      if(!isCurrent())return;setRouteStatus({label:id,status:'unavailable'});showFeedback('This destination did not appear. It may still be loading or unavailable in this life.');
    },{isCurrent,onStatus:status=>{if(seq!==seekSeq.current)return;if(status==='cancelled'){pendingTarget.current=undefined;setRouteStatus(null);return;}if(!isCurrent())return;if(status==='loading')setRouteStatus({label:id,status:'loading'});else if(status==='arrived'){pendingTarget.current=undefined;setRouteStatus(null);}else if(status==='unavailable')setRouteStatus({label:id,status:'unavailable'});}});
  },[latestScope,latestStateRef,showFeedback,canUseCurrentNavigation,catalog]);

  const handleSwitchTab = useCallback(
    (
      tabInput: PrimaryTabId | LegacyTabId,
      options?: {
        preserveNavStack?: boolean;
        targetSubTab?: string;
        scrollY?: number;
        scrollTargetId?: string;
        inventory?: InventoryTarget;
        focusReturn?:WayfinderFocusTarget;
      }
    ) => {
      cancelRoute();
      const target=resolveNavigationTarget(tabInput,options?.targetSubTab,state,navPrefs.showAllUnlocked);
      const tab=target.tab;
      if(target.view!==options?.targetSubTab)options={...options,targetSubTab:target.view};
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
        setPathModeRequest({ mode: 'career', subTab: mapped, nonce: ++requestNonce.current });
        if (!options?.targetSubTab) {
          setNavPrefs((prev) => saveLastSubTab(prev, 'path', mapped));
        }
      } else if (tabInput === 'activities') {
        const mapped = options?.targetSubTab ?? 'planet';
        setPathModeRequest({ mode: 'ops', subTab: mapped, nonce: ++requestNonce.current });
        if (!options?.targetSubTab) {
          setNavPrefs((prev) => saveLastSubTab(prev, 'path', mapped));
        }
      }
      if (options?.targetSubTab) {
        if (tab === 'chronicle') {
          setNavPrefs((prev) => saveLastSubTab(prev, tab, options.targetSubTab!));
          setChronicleSubTabRequest({ tab: options.targetSubTab as ChronicleSubTabId, nonce: ++requestNonce.current });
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
          setPathModeRequest({ mode: 'career', subTab: mappedCareerTab, nonce: ++requestNonce.current });
          setCareerSubTabRequest({ tab: mappedCareerTab, nonce: ++requestNonce.current });
          setLastCareerSubTab(mappedCareerTab);
        } else if (tabInput === 'activities' || tab === 'path') {
          setNavPrefs((prev) => saveLastSubTab(prev, 'path', options.targetSubTab!));
          setPathModeRequest({ mode: 'ops', subTab: options.targetSubTab, nonce: ++requestNonce.current });
          setActivitiesSubTabRequest({ tab: options.targetSubTab as ActivitiesSubTabId, nonce: ++requestNonce.current });
          setLastActivitiesSubTab(options.targetSubTab as ActivitiesSubTabId);
        } else if (tab === 'galaxy') {
          setNavPrefs((prev) => saveLastSubTab(prev, tab, options.targetSubTab!));
          setFactionsSubTabRequest({ tab: options.targetSubTab as FactionsSubTabId, nonce: ++requestNonce.current });
        } else if (tab === 'self' || tab === 'assets') {
          setNavPrefs((prev) => saveLastSubTab(prev, tab, options.targetSubTab!));
          setLifeSubTabRequest({ tab: options.targetSubTab as LifeSubTabId, inventory: options.inventory, nonce: ++requestNonce.current });
        }
      }
      setActiveTabRaw(tab);
      if (tab === 'chronicle') {
        setUnreadEventNotice(null);
      }
      if (options?.scrollTargetId) {
        restoreScrollForPosition(0);
        seek(options.scrollTargetId,{tab,view:options.targetSubTab});
      } else {
        const targetY = options?.scrollY ?? 0;
        restoreScrollForPosition(targetY);
        if(options?.focusReturn){const seq=++seekSeq.current,requestScope=latestScope();cancelSeek.current=restoreWayfinderFocus(options.focusReturn,{isCurrent:()=>{const live=latestStateRef.current;return seq===seekSeq.current&&latestScope()===requestScope&&!!live&&canUseCurrentNavigation(live,catalog); }});}
      }
    },
    [activeTab, navPrefs.lastSubTabs, navPrefs.showAllUnlocked, state, restoreScrollForPosition, seek,cancelRoute,latestScope,latestStateRef,canUseCurrentNavigation,catalog,setUnreadEventNotice]
  );

  const handleSubTabChange = useCallback(
    (tab: PrimaryTabId, nextSubTab: string) => {
      const prevSubTab = navPrefs.lastSubTabs[tab] ?? 'default';
      if (prevSubTab === nextSubTab) return;
      const expected=pendingTarget.current;
      const canonical=(raw:string|undefined)=>tab==='path'?resolvePathSubTab(raw,true):tab==='galaxy'?resolveGalaxySubTab(raw,true):tab==='chronicle'?resolveStorySubTab(raw):resolveSelfSubTab(raw,!!state?.prison);
      const matching=expected?.tab===tab&&canonical(expected.view)===canonical(nextSubTab);
      if (tab === 'self' || tab === 'assets') setLifeSubTabRequest(null);
      if(!matching){cancelRoute();if(inlineJumpLabel){setInlineJumpLabel(null);setNavStack([]);}}
      if (typeof window !== 'undefined') scrollCacheRef.current[`${tab}:${prevSubTab}`]=window.scrollY;
      setNavPrefs((prev) => saveLastSubTab(prev, tab, nextSubTab));
      if(matching)return;
      restoreScrollForPosition(0);
    },
    [navPrefs.lastSubTabs, restoreScrollForPosition, inlineJumpLabel,cancelRoute,state?.prison]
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

  const currentView=useCallback(()=>{
    const current=document.querySelector<HTMLElement>('main .wf-views')?.dataset.currentView??navPrefs.lastSubTabs[activeTab];
    if(activeTab==='path'&&current==='ops'&&lastCareerSubTab&&['syndicate','fleet_covert','sovereignty','supremacy'].includes(lastCareerSubTab))return lastCareerSubTab;
    return current;
  },[activeTab,navPrefs.lastSubTabs,lastCareerSubTab]);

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
    seek,routeStatus,cancelRoute,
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
