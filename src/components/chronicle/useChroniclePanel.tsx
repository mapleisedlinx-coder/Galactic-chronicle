import { getBonusApStatus } from '../../engine/actionPoints';
import { unusedFavors } from '../../engine/legendStories';
import { due as hasDueLetter } from '../../engine/letters';
import React from 'react';
import { lazy, useMemo, useState } from 'react';
import { BookOpen, Compass, Radio, ScrollText } from 'lucide-react';
import type { CharacterState, ChronicleEntry, GameCatalog } from '../../engine/types';
import { dedupeChronicleEntries } from '../../engine/chronicleIds';
import type { EventImpactSignal } from '../../engine/eventSignals';
import {
  checkPromotionEligibility,
  compileSagaHolocron,
  computeLoreMasterySummary,
  formatGalacticYear,
  getAnnualEconomyBreakdown,
  getCargoHoldCapacity,
  getCharacterRankTier,
  getCurrentPlanet,
  getDecisionImpactScope,
  getEraById,
  getEraClimateProfile,
  getEraHorizonForecast,
  getFactionById,
  getHousingTierById,
  getJobById,
  getLoreForChronicleEntry,
  getLoreForEra,
  getLoreForPlanet,
  getLoreForSpecies,
  getTurnAdvisorHint,
  getYearlyGalacticOpportunity,
  getYouthTrackById,
  pickCompanionBanter,
} from '../../engine/engine';
import type { ExpansionCommitFn } from '../ExpansionPanels';
import type { GameActionId } from '../ActionLauncherGrid';
import type { TabActionTile } from '../TabActionGrid';
import { composeLifeStory } from '../../engine/narrativeEngine';
import type { AuthoredLifeStory } from '../../engine/narrativeEngine';
import { buildLifeStoryFilename } from '../../engine/fileDownload';
import { playDatapadTone } from '../../engine/sound';
import { useCollapsiblePreference } from '../../hooks/useCollapsiblePreference';
import { useFocusModePreference } from '../../hooks/useFocusModePreference';
import { resolveStorySubTab } from '../../engine/subTabNavigation';
import type { StorySubTab } from '../../engine/subTabNavigation';

export const StoryExportReaderModal = lazy(() =>
  import('../StoryExportReaderModal').then((m) => ({ default: m.StoryExportReaderModal }))
);

export const LoreCodexSection = lazy(() =>
  import('../LoreCodexSection').then((m) => ({ default: m.LoreCodexSection }))
);

export const SagaHolocronView = lazy(() =>
  import('../SagaHolocronCrawlModal').then((m) => ({ default: m.SagaHolocronView }))
);

export type ChronicleSubTabId =
  | StorySubTab
  | 'pulse'
  | 'lore_codex'
  | 'saga_crawl';

export interface ChroniclePanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  requestedSubTab?: { tab: ChronicleSubTabId; nonce: number } | null;
  activeSubTab?: ChronicleSubTabId;
  onSubTabChange?: (tab: ChronicleSubTabId) => void;
  onAgeUp: () => void;
  interruptWorld?: boolean;
  turnControls?: React.ReactNode;
  onFastForward?: (years: number) => void;
  onResolveOpportunity?: (opportunityId: string, choiceId: string) => void;
  onMedbayTreat?: () => void;
  onSelectTab?: (
    tab: 'chronicle' | 'self' | 'assets' | 'path' | 'galaxy' | 'career' | 'activities' | 'factions' | 'life',
    options?: { targetSubTab: string }
  ) => void;
  onSelectAction?: (actionId: GameActionId) => void;
  onCommitExpansionState?: ExpansionCommitFn;
  focusCodexSignal?: number;
  focusedLoreId?: string | null;
  onOpenLoreInCodex?: (loreId: string) => void;
  onOpenLegacyPoster?: () => void;
  onOpenGuideModal?: () => void;
  recentEventSignal?: EventImpactSignal | null;
  onTravelPlanet?: (planetId: string) => void;
  onStudyLore?: (loreId: string) => void;
  onRunRoutineAndAdvance?: () => void;
  onRunSmartYears?: (years: number) => void;
}

type ChronicleFilter = 'all' | 'events' | 'career' | 'faction' | 'life' | 'warning';

export const CHRONICLE_FILTERS: Array<{ id: ChronicleFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'events', label: 'Events' },
  { id: 'career', label: 'Career' },
  { id: 'faction', label: 'Factions' },
  { id: 'life', label: 'Life' },
  { id: 'warning', label: 'Hazards' },
];

export const ENTRY_ACCENT: Record<ChronicleEntry['type'], string> = {
  milestone: 'text-[#D98A2B]',
  career: 'text-[#6BA8D9]',
  event: 'text-[#C4B5FD]',
  faction: 'text-[#E07A3E]',
  life: 'text-[#96A3B3]',
  warning: 'text-[#DC4C4C]',
  death: 'text-[#DC4C4C]',
};

export const ENTRY_KIND_LABEL: Record<ChronicleEntry['type'], string> = {
  milestone: 'Galactic',
  career: 'Career',
  event: 'Event',
  faction: 'Faction',
  life: 'Log',
  warning: 'Hazard',
  death: 'Final',
};

export const ADVISOR_TONE_STYLES = {
  red: 'border-[#DC4C4C]/45 bg-[#1B1014] text-[#F5A3A3]',
  green: 'border-[#3FA372]/45 bg-[#0F1B16] text-[#9BEBC5]',
  amber: 'border-[#D98A2B]/45 bg-[#19150E] text-[#F4D18C]',
  blue: 'border-[#6BA8D9]/45 bg-[#101822] text-[#A8D8FF]',
} as const;

export function useChroniclePanel({
    state,
    catalog,
    requestedSubTab,
    activeSubTab: controlledSubTab,
    onSubTabChange,
    onAgeUp,
    interruptWorld,
    turnControls,
    onFastForward,
    onResolveOpportunity,
    onSelectTab,
    onSelectAction,
    onCommitExpansionState,
    focusCodexSignal = 0,
    focusedLoreId = null,
    onOpenLoreInCodex,
    onOpenLegacyPoster,
    onOpenGuideModal,
    onTravelPlanet,
    onStudyLore,
    onRunRoutineAndAdvance,
    onRunSmartYears,
  }: ChroniclePanelProps) {
    const [localSubTab, setLocalSubTab] = useState<StorySubTab>(() =>
      resolveStorySubTab(controlledSubTab)
    );
    const activeSubTab: StorySubTab = resolveStorySubTab(controlledSubTab ?? localSubTab);

    const handleSelectSubTab = (tab: StorySubTab) => {
      setLocalSubTab(tab);
      onSubTabChange?.(tab);
      if (tab === 'archive') {
        setOpenCodex(true);
      }
    };

    const [openCodex, toggleCodex, setOpenCodex] = useCollapsiblePreference('story_codex', true);
    const [openSagaCrawl, toggleSagaCrawl, setOpenSagaCrawl] = useCollapsiblePreference(
      'story_saga_crawl',
      false
    );
    const [openEraBriefing, toggleEraBriefing] = useCollapsiblePreference('story_era_briefing', false);
    const [openNextForecast, toggleNextForecast] = useCollapsiblePreference(
      'story_next_year_forecast',
      false
    );
    const [openYearRecap, toggleYearRecap] = useCollapsiblePreference('story_year_recap', false);
    const [openHoloNet, toggleHoloNet] = useCollapsiblePreference('story_holonet', true);
    const [logFilter, setLogFilter] = useState<ChronicleFilter>('all');
    const [entryLimit, setEntryLimit] = useState(20);
    const [query, setQuery] = useState('');
    const [logOpen, toggleLog, setLogOpen] = useCollapsiblePreference('story_chronicle_feed', true);
    const [focusMode, , setFocusMode] = useFocusModePreference();
    // Keep the same dialog mounted when a new project becomes a priority mid-conversation.
    const [consolesOpen, toggleConsoles] = useCollapsiblePreference('story_focus_consoles', false);
    const [lastLightBannerExpanded, toggleLastLightBanner] = useCollapsiblePreference(
      'story_last_light_expanded',
      false
    );
    const showContacts = !focusMode || consolesOpen || !!hasDueLetter(state) ||
      state.legends?.history[0]?.ended === state.age || !!state.legends?.active ||
      (!state.actionsRemaining &&
        !state.sandboxRules?.unlimitedActions &&
        !getBonusApStatus(state).capped &&
        unusedFavors(state).length > 0);
    const [expandedArchiveNotes, setExpandedArchiveNotes] = useState<Record<string, boolean>>({});
    const [localFocusedLoreId, setLocalFocusedLoreId] = useState<string | null>(null);
    const [localFocusSignal, setLocalFocusSignal] = useState(0);
    const [storyReaderState, setStoryReaderState] = useState<{
      open: boolean;
      story: AuthoredLifeStory | null;
      filename: string;
    }>({ open: false, story: null, filename: '' });

    const handleDownloadFeedStory = () => {
      const composed = composeLifeStory(state, catalog);
      const filename = buildLifeStoryFilename(state.name, Math.max(1, state.generation ?? 1));
      playDatapadTone('holonet');
      setStoryReaderState({
        open: true,
        story: composed,
        filename,
      });
    };

    // Guard against re-triggering on tab switches or re-renders (preserves Codex tab-switch fix)
    const onSubTabChangeRef = React.useRef(onSubTabChange);
    onSubTabChangeRef.current = onSubTabChange;
    const lastHandledSubTabNonceRef = React.useRef<number>(requestedSubTab?.nonce ?? 0);
    const lastHandledFocusSignalRef = React.useRef<number>(focusCodexSignal);

    React.useEffect(() => {
      if (requestedSubTab?.tab && requestedSubTab.nonce !== lastHandledSubTabNonceRef.current) {
        lastHandledSubTabNonceRef.current = requestedSubTab.nonce;
        const resolved = resolveStorySubTab(requestedSubTab.tab);
        setLocalSubTab(resolved);
        if (requestedSubTab.tab === 'lore_codex' || requestedSubTab.tab === 'archive') {
          setOpenCodex(true);
        }
        if (requestedSubTab.tab === 'saga_crawl') {
          setOpenSagaCrawl(true);
        }
      }
    }, [requestedSubTab]);

    React.useEffect(() => {
      if (focusCodexSignal > 0 && focusCodexSignal !== lastHandledFocusSignalRef.current) {
        lastHandledFocusSignalRef.current = focusCodexSignal;
        setLocalSubTab('archive');
        onSubTabChangeRef.current?.('archive');
        setOpenCodex(true);
      }
    }, [focusCodexSignal]);

    const handleJumpToCodex = (loreId: string) => {
      setLocalSubTab('archive');
      onSubTabChange?.('archive');
      setOpenCodex(true);
      if (onOpenLoreInCodex) {
        onOpenLoreInCodex(loreId);
      } else {
        setLocalFocusedLoreId(loreId);
        setLocalFocusSignal((n) => n + 1);
      }
    };

    const activeFocusedLoreId = onOpenLoreInCodex ? focusedLoreId : localFocusedLoreId;
    const activeFocusSignal = onOpenLoreInCodex ? focusCodexSignal : localFocusSignal;

    const era = useMemo(() => getEraById(catalog, state.eraId), [catalog, state.eraId]);
    const eraClimate = useMemo(() => getEraClimateProfile(state.eraId), [state.eraId]);
    const currentRankTier = useMemo(() => getCharacterRankTier(state, catalog), [state, catalog]);
    const impactScope = useMemo(() => getDecisionImpactScope(currentRankTier), [currentRankTier]);
    const loreMastery = useMemo(() => computeLoreMasterySummary(state, catalog), [state, catalog]);
    const activeRipples = useMemo(
      () => (state.decisionRipples ?? []).filter((r) => r.status === 'pending').slice(0, 4),
      [state.decisionRipples]
    );
    const resolvedRipples = useMemo(
      () => (state.decisionRipples ?? []).filter((r) => r.status === 'resolved').slice(0, 2),
      [state.decisionRipples]
    );
    const planet = useMemo(() => getCurrentPlanet(state, catalog), [state, catalog]);
    const eraLore = useMemo(() => getLoreForEra(state.eraId, catalog), [state.eraId, catalog]);
    const eraMainLore = useMemo(
      () => eraLore.find((entry) => entry.category === 'eras') ?? eraLore[0],
      [eraLore]
    );
    const eraBattleLore = useMemo(
      () => eraLore.filter((entry) => entry.category === 'battles_legends').slice(0, 2),
      [eraLore]
    );
    const planetLore = useMemo(
      () => (planet ? getLoreForPlanet(planet.id, catalog) : []),
      [planet, catalog]
    );
    const speciesLore = useMemo(
      () => getLoreForSpecies(state.speciesId, catalog),
      [state.speciesId, catalog]
    );
    const advisor = useMemo(() => getTurnAdvisorHint(state, catalog), [state, catalog]);
    const yearlyOpportunity = useMemo(
      () => getYearlyGalacticOpportunity(state, catalog),
      [state, catalog]
    );
    const activeJob = useMemo(() => getJobById(catalog, state.currentJobId), [catalog, state.currentJobId]);
    const activeFaction = useMemo(
      () => getFactionById(catalog, state.factionId),
      [catalog, state.factionId]
    );
    const promoEligible = useMemo(
      () => (state.currentJobId ? checkPromotionEligibility(state, catalog).eligible : false),
      [state, catalog]
    );
    const housing = useMemo(() => getHousingTierById(state.housingTierId), [state.housingTierId]);
    const youthTrack = useMemo(() => getYouthTrackById(state.youthTrackId), [state.youthTrackId]);
    const eraForecast = useMemo(() => getEraHorizonForecast(state, catalog), [state, catalog]);
    const sagaHolocron = useMemo(() => activeSubTab === 'dispatch' ? compileSagaHolocron(state, catalog) : null, [state, catalog, activeSubTab]);
    const companionBanter = useMemo(() => pickCompanionBanter(state), [state]);
    const cargoHold = useMemo(() => getCargoHoldCapacity(state), [state]);
    const activeOpsCount =
      (state.sagaExpansion?.activeConquest ? 1 : 0) +
      (state.sagaExpansion?.underworldEmpire?.activeHeist ? 1 : 0) +
      (state.sagaExpansion?.activeSagas?.length ?? 0);

    const canFastForward =
      state.alive &&
      !state.pendingEventId &&
      !state.pendingTransitionId &&
      !state.pendingCareerMilestoneId;

    const safeChronicle = useMemo(
      () => dedupeChronicleEntries(state.chronicle),
      [state.chronicle]
    );

    const yearRecap = useMemo(() => {
      const digest = state.sagaExpansion?.lastYearDigest ?? null;
      const targetYear = digest?.year ?? safeChronicle[0]?.year ?? state.currentYear;
      const entries = safeChronicle.filter((e) => e.year === targetYear);
      if (!digest && entries.length === 0) return null;
      const highlights: string[] = [];
      if (digest?.turfDividends) {
        highlights.push(`+${digest.turfDividends.toLocaleString()} cr turf dividends`);
      }
      if (digest?.healedTroopers) {
        highlights.push(`${digest.healedTroopers} troopers recovered`);
      }
      if (digest?.conquestNote) highlights.push(digest.conquestNote);
      if (digest?.sagaNote) highlights.push(digest.sagaNote);
      if (digest?.greyForceNote) highlights.push(digest.greyForceNote);
      return {
        year: targetYear,
        creditDelta: digest ? digest.creditDelta : null,
        headline: digest?.headline ?? entries[0]?.title ?? 'Cycle logged',
        highlights,
        entries: entries.slice(0, 3),
        totalCount: entries.length,
      };
    }, [state.sagaExpansion?.lastYearDigest, safeChronicle, state.currentYear]);

    const nextYearForecast = useMemo(() => {
      if (!state.alive) return null;
      const econ = getAnnualEconomyBreakdown(state, catalog, true);
      const alerts: string[] = [];
      if (state.activeTempEvent && state.activeTempEvent.yearsRemaining <= 1) {
        alerts.push(`"${state.activeTempEvent.title}" ends after this year`);
      }
      if (eraForecast && eraForecast.withinWarningWindow && !eraForecast.isDivergentTimeline) {
        alerts.push(
          `${eraForecast.transitionTitle} in ${eraForecast.yearsRemaining} yr${eraForecast.yearsRemaining === 1 ? '' : 's'}`
        );
      }
      if (state.stats.health < 35) alerts.push(`Low Health (${state.stats.health}/100) — consider Medbay`);
      if (state.stats.morale < 25) alerts.push(`Low Morale (${state.stats.morale}/100) — risk of burnout`);
      if (state.credits + econ.net < 0) alerts.push('Projected credit shortfall next year');
      const income =
        econ.salary +
        econ.pension +
        econ.milestoneStipend +
        (econ.decreeRevenue ?? 0) +
        econ.assetIncome +
        econ.starshipIncome +
        econ.endgameIncome +
        (econ.crewIncome ?? 0) +
        (econ.strongholdIncome ?? 0) +
        Math.max(0, econ.freight) +
        Math.max(0, econ.district) +
        Math.max(0, econ.policyAdjustment);
      const expenses =
        econ.livingCost +
        econ.assetUpkeep +
        econ.fleetCost +
        econ.insurance +
        (econ.decreeUpkeep ?? 0) +
        (econ.sectorTax ?? 0) +
        (econ.debtInterest ?? 0) +
        Math.max(0, -econ.freight) +
        Math.max(0, -econ.district) +
        Math.max(0, -econ.policyAdjustment);
      return {
        net: econ.net,
        income,
        expenses,
        alerts,
      };
    }, [state, catalog, eraForecast]);

    const filteredEntries = useMemo(() => {
      const term = query.trim().toLowerCase();
      if (!term && logFilter === 'all') return safeChronicle;
      return safeChronicle.filter((entry) => {
        if (term && !`${entry.title} ${entry.body} ${formatGalacticYear(entry.year)} age ${entry.age}`.toLowerCase().includes(term)) return false;
        if (logFilter === 'all') return true;
        if (logFilter === 'events') return entry.type === 'event' || entry.type === 'milestone';
        if (logFilter === 'warning') return entry.type === 'warning' || entry.type === 'death';
        return entry.type === logFilter;
      });
    }, [safeChronicle, logFilter, query]);

    const visibleEntries = useMemo(
      () => filteredEntries.slice(0, entryLimit),
      [filteredEntries, entryLimit]
    );

    const entryLoreMatches = useMemo(() => {
      const map = new Map<string, ReturnType<typeof getLoreForChronicleEntry>>();
      if (!logOpen || activeSubTab !== 'feed') return map;
      let prevLoreId: string | null = null;
      for (const entry of visibleEntries) {
        const matched = getLoreForChronicleEntry(entry, state, catalog);
        if (matched && matched.id !== prevLoreId) {
          map.set(entry.id, matched);
          prevLoreId = matched.id;
        } else {
          map.set(entry.id, null);
        }
      }
      return map;
    }, [visibleEntries, state, catalog, logOpen, activeSubTab]);

    const dispatchCount = activeOpsCount;
    const isYouth = state.age <= 16;

    const storyTiles: Array<TabActionTile<StorySubTab>> = [
      {
        id: 'feed',
        label: 'Today',
        icon: ScrollText,
      },
      {
        id: 'play',
        label: 'Adventures',
        icon: Compass,
      },
      {
        id: 'dispatch',
        label: 'News',
        icon: Radio,
        badge: dispatchCount > 0 ? dispatchCount : undefined,
        alert: Boolean(state.activeTempEvent),
      },
      {
        id: 'archive',
        label: 'Archive',
        icon: BookOpen,
        badge: catalog.lore?.length ?? 0,
      },
    ];

    return {
    state,
    catalog,
    onAgeUp,
    interruptWorld,
    turnControls,
    onResolveOpportunity,
    onSelectTab,
    onSelectAction,
    onCommitExpansionState,
    onOpenGuideModal,
    onTravelPlanet,
    onStudyLore,
    onRunRoutineAndAdvance,
    onRunSmartYears,
    activeSubTab,
    handleSelectSubTab,
    openCodex,
    toggleCodex,
    openSagaCrawl,
    toggleSagaCrawl,
    openEraBriefing,
    toggleEraBriefing,
    openNextForecast,
    toggleNextForecast,
    openYearRecap,
    toggleYearRecap,
    openHoloNet,
    toggleHoloNet,
    logFilter,
    setLogFilter,
    entryLimit,
    setEntryLimit,
    query,
    setQuery,
    logOpen,
    toggleLog,
    setLogOpen,
    focusMode,
    setFocusMode,
    consolesOpen,
    toggleConsoles,
    lastLightBannerExpanded,
    toggleLastLightBanner,
    showContacts,
    expandedArchiveNotes,
    setExpandedArchiveNotes,
    storyReaderState,
    setStoryReaderState,
    handleDownloadFeedStory,
    handleJumpToCodex,
    activeFocusedLoreId,
    activeFocusSignal,
    era,
    eraClimate,
    currentRankTier,
    impactScope,
    loreMastery,
    activeRipples,
    resolvedRipples,
    planet,
    eraMainLore,
    eraBattleLore,
    planetLore,
    speciesLore,
    advisor,
    yearlyOpportunity,
    activeFaction,
    promoEligible,
    eraForecast,
    sagaHolocron,
    companionBanter,
    cargoHold,
    activeOpsCount,
    safeChronicle,
    yearRecap,
    nextYearForecast,
    filteredEntries,
    visibleEntries,
    entryLoreMatches,
    storyTiles,
  };
}
