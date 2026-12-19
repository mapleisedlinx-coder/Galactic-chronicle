import { Starhaven } from './Starhaven';
import { GalaxyPulse } from './GalaxyPulse';
import { getBonusApStatus, isOutOfActions } from '../engine/actionPoints';
import { FieldNotes } from './FieldNotes';
import { findBacta } from '../engine/freight';
import { Destinies } from './Destinies';
import { LastLight } from './LastLight';
import { unusedFavors } from '../engine/legendStories';
import { alertFarshore } from '../engine/farshore';
import { boardAlert } from '../engine/companies';
import { due as hasDueLetter } from '../engine/letters';
import {
  Afterlight,
  Boardroom,
  Farshore,
  Letters,
  LivingGalaxy,
  TradeWinds,
} from './LazyConsoles';
import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Download,
  FastForward,
  Film,
  Globe2,
  Radio,
  ScrollText,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { CharacterState, ChronicleEntry, GameCatalog } from '../engine/types';
import { dedupeChronicleEntries } from '../engine/chronicleIds';
import type { EventImpactSignal } from '../engine/eventSignals';
import {
  ADULT_AGE,
  checkPromotionEligibility,
  compileSagaHolocron,
  computeLoreMasterySummary,
  formatGalacticYear,
  formatTempEraEventEffectSummary,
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
} from '../engine/engine';
import { HoloNetNewsFeed } from './HoloNetNewsFeed';
import type { ExpansionCommitFn } from './ExpansionPanels';
import type { GameActionId } from './ActionLauncherGrid';
import { SAGA_EXPANSION_CATALOG } from '../engine/sagaExpansionEngine';
import { TutorialCoachStrip } from './HolocronTutorialCoach';
import { TabActionGrid, type TabActionTile } from './TabActionGrid';
import { composeLifeStory, type AuthoredLifeStory } from '../engine/narrativeEngine';
import { buildLifeStoryFilename } from '../engine/fileDownload';
import { playDatapadTone } from '../engine/sound';
import { CollapsibleSection } from './CollapsibleSection';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import { useFocusModePreference } from '../hooks/useFocusModePreference';
import { hasPendingRoutineDecision } from '../engine/training';
import { getNpcMemoryKindLabel, getUnresolvedNpcMemories } from '../engine/npcMemory';
import { getRelevantActiveCrises } from '../engine/galacticCrises';
import { AnnualRoutineStrip } from './AnnualRoutineStrip';
import { ExpansionPacksDesk } from './ExpansionPacksDesk';
import { TodayPriorityDeck } from './TodayPriorityDeck';
import { EraPrologueCard } from './EraPrologueCard';
import { LivingGalaxy5Card } from './LivingGalaxy5Card';
import type { TodayCardTarget } from '../engine/todayDeck';
import { resolveStorySubTab, type StorySubTab } from '../engine/subTabNavigation';

const StoryExportReaderModal = lazy(() =>
  import('./StoryExportReaderModal').then((m) => ({ default: m.StoryExportReaderModal }))
);
const LoreCodexSection = lazy(() =>
  import('./LoreCodexSection').then((m) => ({ default: m.LoreCodexSection }))
);
const SagaHolocronView = lazy(() =>
  import('./SagaHolocronCrawlModal').then((m) => ({ default: m.SagaHolocronView }))
);

export type ChronicleSubTabId =
  | StorySubTab
  | 'pulse'
  | 'lore_codex'
  | 'saga_crawl';

interface ChroniclePanelProps {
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

const CHRONICLE_FILTERS: Array<{ id: ChronicleFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'events', label: 'Events' },
  { id: 'career', label: 'Career' },
  { id: 'faction', label: 'Factions' },
  { id: 'life', label: 'Life' },
  { id: 'warning', label: 'Hazards' },
];

const ENTRY_ACCENT: Record<ChronicleEntry['type'], string> = {
  milestone: 'text-[#D98A2B]',
  career: 'text-[#6BA8D9]',
  event: 'text-[#C4B5FD]',
  faction: 'text-[#E07A3E]',
  life: 'text-[#96A3B3]',
  warning: 'text-[#DC4C4C]',
  death: 'text-[#DC4C4C]',
};

const ENTRY_KIND_LABEL: Record<ChronicleEntry['type'], string> = {
  milestone: 'Galactic',
  career: 'Career',
  event: 'Event',
  faction: 'Faction',
  life: 'Log',
  warning: 'Hazard',
  death: 'Final',
};

const ADVISOR_TONE_STYLES = {
  red: 'border-[#DC4C4C]/45 bg-[#1B1014] text-[#F5A3A3]',
  green: 'border-[#3FA372]/45 bg-[#0F1B16] text-[#9BEBC5]',
  amber: 'border-[#D98A2B]/45 bg-[#19150E] text-[#F4D18C]',
  blue: 'border-[#6BA8D9]/45 bg-[#101822] text-[#A8D8FF]',
} as const;

export const ChroniclePanel: React.FC<ChroniclePanelProps> = React.memo(
  ({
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
  }) => {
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

    return (
      <div className="datapad-stack">
        {/* Single-Row Segmented Bar (Top of Story Tab) */}
        <TabActionGrid
          ariaLabel="Chronicle sections"
          related={activeSubTab === 'dispatch' ? [['wars','Front lines'], ['winds','Trade Winds']] :
            activeSubTab === 'play' ? [['starhaven','Starhaven'], ['signal','Ghost Signal'], ['redline','Redline'], ['afterlight','Afterlight'], ['last-light','Last Light']] :
            [['recorder','Family archive'], ['letters','Letters'], ['legacy','Legacy']]}
          testIdPrefix="story-subtab"
          items={storyTiles}
          activeId={activeSubTab}
          onChange={handleSelectSubTab}
          rightSlot={activeSubTab === 'feed' ? <button data-testid="jump-log" className="rounded-md px-2.5 min-h-[36px] bg-[#172638] text-[#aad9ff] font-bold text-xs whitespace-nowrap" onClick={()=>{
            setLogOpen(true);
            requestAnimationFrame(()=>document.getElementById('chronicle-log')?.scrollIntoView({block:'start'}))
          }}>History</button> : undefined}
          summary={
            <>
              {era?.shortName ?? era?.name ?? state.eraId} · {formatGalacticYear(state.currentYear)}
              <span className="text-[#ffce80] font-semibold max-[479px]:hidden"> ·{' '}
                {state.sandboxRules?.unlimitedActions?'Unlimited actions':`${state.actionsRemaining}/${state.maxActionsPerYear} actions`}
              </span>
            </>
          }
        />

        {turnControls}

        {/* ============================================================
            1. FEED — Immediately above the fold, zero stacked clutter
           ============================================================ */}
        {activeSubTab === 'feed' && (
          <div className="space-y-3">
            {/* Interactive Today Priority Deck (Top 4–6 Priority Cards: Danger -> Decisions -> Story -> Pinned Goal) */}
            <TodayPriorityDeck
              state={state}
              catalog={catalog}
              onCommitState={onCommitExpansionState}
              onNavigate={(target: TodayCardTarget) => {
                if (target.tab === 'chronicle') {
                  if (target.subTab) {
                    const mappedStoryTab = resolveStorySubTab(target.subTab);
                    if (mappedStoryTab !== activeSubTab) {
                      handleSelectSubTab(mappedStoryTab);
                    }
                  }
                  if (target.scrollToId) {
                    if (target.scrollToId === 'chronicle-log') setLogOpen(true);
                    requestAnimationFrame(() =>
                      document
                        .getElementById(target.scrollToId!)
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    );
                  }
                  return;
                }
                onSelectTab?.(
                  target.tab,
                  target.subTab ? { targetSubTab: target.subTab } : undefined
                );
              }}
            />

            {/* The Living Galaxy 5.0 — World shifts, autonomous people & traceable blockade decisions */}
            {!interruptWorld && (
              <LivingGalaxy5Card
                state={state}
                catalog={catalog}
                onCommitState={onCommitExpansionState}
              />
            )}

            {/* Career-Specific Era Prologue (Order 66 / Endor / Yuuzhan Vong / Starkiller) */}
            {state.alive && !interruptWorld && onCommitExpansionState && (
              <EraPrologueCard
                state={state}
                catalog={catalog}
                onCommitState={onCommitExpansionState}
              />
            )}

            {/* Focus Mode Segmented Toggle: keeps priority alerts & chronicle front-and-center on mobile */}
            <div className="focus-mode-bar" data-testid="focus-mode-bar">
              {state.alive && !state.prison && !interruptWorld && onCommitExpansionState ? (
                <Destinies state={state} commit={onCommitExpansionState} />
              ) : <div className="focus-mode-copy">
                <strong>{focusMode ? 'Focus Mode' : 'Full Datapad'}</strong>
                <span>
                  {focusMode
                    ? 'Priority alerts & log only'
                    : 'All routines & consoles inline'}
                </span>
              </div>}
              <div className="focus-mode-switch" role="group" aria-label="Story feed view mode">
                <button
                  type="button"
                  title="Show all routines and consoles"
                  data-testid="focus-mode-full"
                  aria-pressed={!focusMode}
                  onClick={() => {
                    playDatapadTone('nav');
                    setFocusMode(false);
                  }}
                >
                  Full
                </button>
                <button
                  type="button"
                  title="Show priority alerts and the chronicle"
                  data-testid="focus-mode-focused"
                  aria-pressed={focusMode}
                  onClick={() => {
                    playDatapadTone('nav');
                    setFocusMode(true);
                  }}
                >
                  Focused
                </button>
              </div>
            </div>

            {state.alive && !interruptWorld && onCommitExpansionState && (
              <>
                {state.world && <GalaxyPulse state={state} catalog={catalog} commit={onCommitExpansionState}/>}
                {!state.prison && <FieldNotes state={state} catalog={catalog} commit={onCommitExpansionState}/>}
                {!state.prison && state.age >= 6 && (!focusMode || state.lastLight?.active) && (
                  <div className="ll-call-row">
                    <LastLight
                      state={state}
                      catalog={catalog}
                      commit={onCommitExpansionState}
                      compact={!state.lastLight?.active && !lastLightBannerExpanded}
                    />
                    {!state.lastLight?.active && (
                      <button
                        type="button"
                        className="ll-call-toggle"
                        data-testid="last-light-banner-toggle"
                        aria-expanded={lastLightBannerExpanded}
                        aria-label={
                          lastLightBannerExpanded
                            ? 'Collapse Last Light banner'
                            : 'Expand Last Light banner'
                        }
                        title={
                          lastLightBannerExpanded
                            ? 'Collapse Last Light banner'
                            : 'Expand Last Light banner'
                        }
                        onClick={() => {
                          playDatapadTone('nav');
                          toggleLastLightBanner();
                        }}
                      >
                        {lastLightBannerExpanded ? (
                          <ChevronUp className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </div>
                )}
                {(findBacta(state,catalog) || state.winds?.manifest || state.winds?.reports[0]?.year === state.currentYear) && (
                  <TradeWinds state={state} catalog={catalog} commit={onCommitExpansionState} />
                )}
                {alertFarshore(state) && <Farshore state={state} commit={onCommitExpansionState} />}
                {boardAlert(state) && <Boardroom state={state} catalog={catalog} commit={onCommitExpansionState} />}
                {showContacts && (
                  <Letters state={state} commit={onCommitExpansionState} />
                )}
              </>
            )}

            {/* In Focus Mode, opening the drawer also reveals non-urgent correspondence above it. */}
            {focusMode && state.alive && (
              <CollapsibleSection
                id="story-focus-consoles"
                open={consolesOpen}
                onToggle={toggleConsoles}
                compact
                testId="focus-mode-consoles-drawer"
                title="Routines & Activity Consoles"
                subtitle="Annual routine, era climate, letters & legends"
                meta="Focused"
                metaAccentClass="text-[#6BA8D9]"
                icon={<Compass className="w-4 h-4 text-[#6BA8D9]" aria-hidden="true" />}
                borderClass="border-[var(--theme-border,rgba(214,224,236,0.12))]"
                bgClass="holo-glass"
              >
                <div className="p-3 space-y-3">
                  {!state.prison && (onRunRoutineAndAdvance || onRunSmartYears) && (
                    <AnnualRoutineStrip
                      state={state}
                      catalog={catalog}
                      disabled={hasPendingRoutineDecision(state)}
                      onRunRoutineAndAdvance={onRunRoutineAndAdvance}
                      onRunSmartYears={onRunSmartYears}
                      onCommitExpansionState={onCommitExpansionState}
                    />
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-white/[0.08] bg-[#0D1117] px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#ECEFF4]">{eraClimate.activeConditionTitle}</div>
                      <div className="text-[11px] text-[#8FA0B5]">
                        {eraClimate.shortStatusLine} · {impactScope.label}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectSubTab('play')}
                      className="min-h-[36px] rounded border border-[#6BA8D9]/45 bg-[#101A26] px-2.5 text-[11px] font-semibold text-[#A8D8FF] hover:border-[#6BA8D9] whitespace-nowrap"
                    >
                      Open Adventures
                    </button>
                  </div>
                </div>
              </CollapsibleSection>
            )}

            {/* Configurable 1-Tap Annual Routine & Smart Multi-Year Bar */}
            {!focusMode && state.alive && !state.prison && (onRunRoutineAndAdvance || onRunSmartYears) && (
              <AnnualRoutineStrip
                state={state}
                catalog={catalog}
                disabled={hasPendingRoutineDecision(state)}
                onRunRoutineAndAdvance={onRunRoutineAndAdvance}
                onRunSmartYears={onRunSmartYears}
                onCommitExpansionState={onCommitExpansionState}
              />
            )}

            {/* Progressive Galactic Border Crisis Alert (inline detail in Full mode; surfaced via Today Priority Deck in Focused mode) */}
            {!focusMode && state.alive &&
              (() => {
                const relevantCrises = getRelevantActiveCrises(state);
                if (relevantCrises.length === 0) return null;
                const lead = relevantCrises[0];
                return (
                  <div
                    data-testid="chronicle-crisis-alert"
                    className="rounded-lg border border-[#D98A2B]/35 bg-[#18130B] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#F4D18C]">
                        <AlertTriangle className="w-3.5 h-3.5 text-[#D98A2B] shrink-0" aria-hidden="true" />
                        <span className="truncate">{lead.title}</span>
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#B8C4D4]">
                        Yr {lead.yearsElapsed + 1}/{lead.totalYears} · {lead.escalation}% escalation ·{' '}
                        {lead.worldsAtStake.map((w) => w.planetName).join(', ')}
                      </div>
                    </div>
                    {onSelectTab && (
                      <button
                        type="button"
                        onClick={() => onSelectTab('galaxy', { targetSubTab: 'wars' })}
                        className="min-h-[36px] rounded border border-[#D98A2B]/55 bg-[#231B0E] px-2.5 font-mono-tabular text-[11px] font-bold text-[#F4D18C] hover:border-[#D98A2B] whitespace-nowrap shrink-0"
                      >
                        Intervene
                      </button>
                    )}
                  </div>
                );
              })()}

            {/* Progressive Recurring NPC Ties Strip (inline detail in Full mode; surfaced via Today Priority Deck in Focused mode) */}
            {!focusMode && state.alive &&
              (() => {
                const unresolvedTies = getUnresolvedNpcMemories(state);
                if (unresolvedTies.length === 0) return null;
                const featuredTies = unresolvedTies.slice(0, 2);
                return (
                  <div
                    data-testid="story-recurring-ties-strip"
                    className="rounded-lg border border-white/[0.08] bg-[#0E141D] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#E2E8F0]">
                        <Sparkles className="w-3.5 h-3.5 text-[#D98A2B] shrink-0" aria-hidden="true" />
                        <span>
                          Active Personal Ties ({unresolvedTies.length})
                        </span>
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#96A3B3] truncate">
                        {featuredTies
                          .map((t) => {
                            const yrs = Math.max(0, state.age - t.originAge);
                            const ch = (t.arcStage ?? 1) >= 2 ? ' · Ch.II' : '';
                            return `${t.npcName} (${getNpcMemoryKindLabel(t.kind)}${ch}, ${yrs}y)`;
                          })
                          .join(' · ')}
                      </div>
                    </div>
                    {onSelectAction && (
                      <button
                        type="button"
                        data-testid="story-recurring-ties-inspect-btn"
                        onClick={() => onSelectAction('personal_stories')}
                        className="min-h-[44px] px-3 rounded-lg border border-[#D98A2B]/40 bg-[#17130C] text-[11px] font-semibold text-[#F4D18C] hover:border-[#D98A2B] whitespace-nowrap shrink-0 transition-colors"
                      >
                        Rivals & Ties
                      </button>
                    )}
                  </div>
                );
              })()}

            {/* Compact Era Climate, Decision Scope & Pending Consequence Ripples */}
            {!focusMode && state.alive && (
              <CollapsibleSection
                id="story-era-climate"
                sectionKey="story_era_climate"
                defaultOpen={false}
                compact
                testId="chronicle-era-climate-card"
                title={eraClimate.activeConditionTitle}
                subtitle={`${eraClimate.shortStatusLine} · ${impactScope.label}`}
                meta={
                  activeRipples.length > 0
                    ? `${activeRipples.length} Pending Ripple${activeRipples.length === 1 ? '' : 's'}`
                    : `${loreMastery.unlockedPerks.length}/5 Lore Perks`
                }
                metaAccentClass={
                  eraClimate.forcePressure === 'hunted' || eraClimate.policingHeatMultiplier >= 1.25
                    ? 'text-[#F5A3A3]'
                    : 'text-[#6BA8D9]'
                }
                icon={<Globe2 className="w-4 h-4 text-[var(--theme-secondary,#6BA8D9)]" aria-hidden="true" />}
                borderClass="border-[var(--theme-border,rgba(214,224,236,0.12))]"
                bgClass="holo-glass"
              >
                <div className="px-3.5 py-3 space-y-2.5 text-xs">
                  <p className="text-[#B8C4D4] leading-relaxed">{eraClimate.activeConditionSummary}</p>

                  <div className="font-mono-tabular text-[11px] text-[#96A3B3] flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-white/[0.08] pt-2">
                    <span>
                      Living{' '}
                      <strong className="text-[#ECEFF4]">
                        {Math.round(eraClimate.livingCostMultiplier * 100)}%
                      </strong>
                    </span>
                    <span>
                      · Travel{' '}
                      <strong className="text-[#ECEFF4]">
                        {Math.round(eraClimate.travelFareMultiplier * 100)}%
                      </strong>
                    </span>
                    <span>
                      · Policing Heat{' '}
                      <strong className="text-[#ECEFF4]">
                        {Math.round(eraClimate.policingHeatMultiplier * 100)}%
                      </strong>
                    </span>
                    <span>
                      · Force Policy{' '}
                      <strong
                        className={
                          eraClimate.forcePressure === 'hunted'
                            ? 'text-[#FCA5A5]'
                            : eraClimate.forcePressure === 'sanctuary'
                              ? 'text-[#7DD3FC]'
                              : 'text-[#ECEFF4]'
                        }
                      >
                        {eraClimate.forcePressure.toUpperCase()}
                      </strong>
                    </span>
                  </div>

                  {eraClimate.dailyLifeEffects.length > 0 && (
                    <ul className="space-y-1 text-[11px] text-[#96A3B3] list-disc pl-4">
                      {eraClimate.dailyLifeEffects.map((effect, idx) => (
                        <li key={idx}>{effect}</li>
                      ))}
                    </ul>
                  )}

                  <div className="border-t border-white/[0.08] pt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#D98A2B]">
                        Decision Reach · Tier {currentRankTier} ({impactScope.label})
                      </div>
                      <p className="text-[11px] text-[#96A3B3] leading-snug">{impactScope.hint}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectSubTab('archive')}
                      className="min-h-[34px] px-2.5 rounded border border-[#6BA8D9]/45 bg-[#0E1722] text-[11px] font-semibold text-[#9ED8FF] hover:border-[#6BA8D9] whitespace-nowrap shrink-0"
                    >
                      Lore Perks ({loreMastery.unlockedPerks.length}/5)
                    </button>
                  </div>

                  {(activeRipples.length > 0 || resolvedRipples.length > 0) && (
                    <div
                      data-testid="chronicle-decision-ripples"
                      className="border-t border-white/[0.08] pt-2 space-y-1.5"
                    >
                      <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#C4B5FD]">
                        Active Consequences From Your Decisions
                      </div>
                      {activeRipples.map((ripple) => {
                        const yrs = Math.max(1, ripple.triggerYear - state.currentYear);
                        return (
                          <div
                            key={ripple.id}
                            className="rounded border border-white/[0.08] bg-[#0D1117] px-2.5 py-2 flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#ECEFF4]">
                                {ripple.title}
                              </div>
                              <div className="text-[11px] text-[#96A3B3] leading-snug">
                                {ripple.summary}
                              </div>
                            </div>
                            <span className="font-mono-tabular text-[10px] text-[#F4D18C] whitespace-nowrap shrink-0">
                              In {yrs}y
                            </span>
                          </div>
                        );
                      })}
                      {resolvedRipples.map((ripple) => (
                        <div
                          key={ripple.id}
                          className="rounded border border-white/[0.06] bg-[#0D1117]/60 px-2.5 py-1.5 text-[11px] text-[#8A9BB0]"
                        >
                          <span className="font-semibold text-[#CBD5E1]">{ripple.title}:</span>{' '}
                          {ripple.summary}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CollapsibleSection>
            )}

            {/* Compact Active Era / Faction Condition Strip (only when active) */}
            {state.alive &&
              state.activeTempEvent &&
              (() => {
                const activeEvt = state.activeTempEvent;
                const isFactionEvent = Boolean(activeEvt.factionMatched);
                const creditsDelta = activeEvt.creditsDelta ?? 0;
                const meritDelta = activeEvt.promotionMeritDelta ?? 0;
                const fastTrack = Boolean(activeEvt.promotionFastTrack);
                const riskDelta = activeEvt.riskLevelDelta ?? 0;
                const heatDelta = activeEvt.heatDelta ?? 0;
                const salaryPct = activeEvt.tempSalaryDeltaPct ?? 0;
                const statEntries = Object.entries(activeEvt.appliedStatDeltas ?? {}).filter(
                  ([, v]) => typeof v === 'number' && v !== 0
                );
                const statLabels: Record<string, string> = {
                  intellect: 'INT',
                  combat: 'CMB',
                  charisma: 'CHR',
                  morale: 'MOR',
                  health: 'HP',
                };
                const accentBorder =
                  riskDelta >= 2
                    ? 'border-[#DC4C4C]/45'
                    : fastTrack || meritDelta > 0
                      ? 'border-[#6BA8D9]/45'
                      : 'border-[#D98A2B]/45';

                return (
                  <CollapsibleSection
                    sectionKey="story_era_event"
                    defaultOpen
                    compact
                    testId="chronicle-era-faction-event-card"
                    title={activeEvt.title}
                    subtitle={
                      isFactionEvent
                        ? `${activeFaction?.shortName ?? state.factionId} DISPATCH`
                        : `${era?.shortName ?? 'ERA'} CONDITION`
                    }
                    meta={`${activeEvt.yearsRemaining} yr${activeEvt.yearsRemaining === 1 ? '' : 's'} left`}
                    metaAccentClass="text-[#D98A2B]"
                    icon={<Radio className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
                    borderClass={accentBorder}
                    bgClass="bg-[#11151B]"
                  >
                    <div
                      aria-label="Active era and faction event"
                      className="px-3.5 py-3 space-y-2"
                    >
                      {promoEligible && onSelectTab && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => onSelectTab('career')}
                            data-testid="chronicle-event-promotion-btn"
                            className="min-h-[34px] inline-flex items-center gap-1 rounded border border-[#3FA372]/60 bg-[#0F1B16] px-2.5 text-[11px] font-semibold text-[#9BEBC5] hover:border-[#3FA372] whitespace-nowrap shrink-0"
                          >
                            <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Promotion</span>
                          </button>
                        </div>
                      )}
                      <p className="text-xs text-[#96A3B3] leading-relaxed">
                        {activeEvt.description}
                      </p>
                      <div
                        data-testid="chronicle-era-faction-event-effects"
                        className="border-t border-white/[0.08] pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-[11px]"
                      >
                        {creditsDelta !== 0 && (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              creditsDelta > 0 ? 'text-[#6EE7B7]' : 'text-[#F5A3A3]'
                            }`}
                          >
                            <Coins className="w-3 h-3 shrink-0" aria-hidden="true" />
                            {creditsDelta > 0 ? '+' : ''}
                            {creditsDelta.toLocaleString()} cr
                          </span>
                        )}
                        {meritDelta !== 0 && (
                          <span className={meritDelta > 0 ? 'text-[#6BA8D9]' : 'text-[#F5A3A3]'}>
                            Merit {meritDelta > 0 ? '+' : ''}
                            {meritDelta}
                          </span>
                        )}
                        {fastTrack && <span className="text-[#F4D18C]">Fast-Track Promotion</span>}
                        {riskDelta !== 0 && (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              riskDelta > 0 ? 'text-[#F5A3A3]' : 'text-[#6EE7B7]'
                            }`}
                          >
                            <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                            Risk {riskDelta > 0 ? `+${riskDelta}` : riskDelta}
                            {heatDelta !== 0 ? ` · Heat ${heatDelta > 0 ? '+' : ''}${heatDelta}` : ''}
                          </span>
                        )}
                        {salaryPct !== 0 && (
                          <span className={salaryPct > 0 ? 'text-[#6EE7B7]' : 'text-[#F5A3A3]'}>
                            Salary {salaryPct > 0 ? `+${salaryPct}%` : `${salaryPct}%`}
                          </span>
                        )}
                        {statEntries.length > 0 && (
                          <span className="text-[#CBD5E1]">
                            {statEntries
                              .map(
                                ([k, v]) =>
                                  `${(v as number) > 0 ? '+' : ''}${v} ${statLabels[k] ?? k.toUpperCase()}`
                              )
                              .join(' · ')}
                          </span>
                        )}
                        {creditsDelta === 0 &&
                          meritDelta === 0 &&
                          !fastTrack &&
                          riskDelta === 0 &&
                          salaryPct === 0 &&
                          statEntries.length === 0 && (
                            <span className="text-[#96A3B3]">
                              {formatTempEraEventEffectSummary(
                                activeEvt.appliedStatDeltas,
                                activeEvt.tempSalaryDeltaPct,
                                activeEvt.yearsRemaining
                              )}
                            </span>
                          )}
                      </div>
                    </div>
                  </CollapsibleSection>
                );
              })()}

            {/* Compact Yearly Local Opportunity (only when playable this year) */}
            {yearlyOpportunity && onResolveOpportunity && (
              <CollapsibleSection
                sectionKey="story_yearly_opportunity"
                defaultOpen
                compact
                testId="yearly-galactic-opportunity"
                title={yearlyOpportunity.title}
                subtitle={`OPPORTUNITY · ${yearlyOpportunity.locationLabel}`}
                meta="1 Action"
                metaAccentClass="text-[#D98A2B]"
                icon={<Compass className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
                borderClass="border-[#D98A2B]/40"
                bgClass="bg-[#11151B]"
              >
                <div className="px-3.5 py-3 space-y-2.5">
                  <p className="text-xs text-[#96A3B3] leading-relaxed">{yearlyOpportunity.prompt}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {yearlyOpportunity.choices.map((choice) => {
                      const cantAfford = (choice.costCredits ?? 0) > state.credits;
                      const disabled = isOutOfActions(state) || cantAfford;
                      return (
                        <button
                          key={choice.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => onResolveOpportunity(yearlyOpportunity.id, choice.id)}
                          data-testid={`opportunity-choice-${choice.id}`}
                          className="text-left min-h-[44px] rounded-md border border-white/[0.1] bg-[#0D1117] hover:border-[#D98A2B] px-3 py-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          <div className="text-xs font-semibold text-[#ECEFF4]">{choice.label}</div>
                          <div className="font-mono-tabular text-[10px] text-[#D98A2B]">
                            {choice.tag}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </CollapsibleSection>
            )}

            {/* Compact Collapsible Next Year Forecast */}
            {nextYearForecast && (
              <CollapsibleSection
                id="story-next-year-forecast"
                open={openNextForecast}
                onToggle={toggleNextForecast}
                compact
                testId="next-year-forecast-card"
                title={`Next Year Forecast · Age ${state.age + 1}`}
                subtitle={
                  nextYearForecast.alerts[0] ??
                  `Projected ${nextYearForecast.net >= 0 ? '+' : ''}${nextYearForecast.net.toLocaleString()} cr net`
                }
                meta={`${nextYearForecast.net >= 0 ? '+' : ''}${nextYearForecast.net.toLocaleString()} cr`}
                metaAccentClass={nextYearForecast.net >= 0 ? 'text-[#3FA372]' : 'text-[#F5A3A3]'}
                icon={<FastForward className="w-4 h-4 text-[#6BA8D9]" aria-hidden="true" />}
                borderClass="border-[var(--theme-border,rgba(214,224,236,0.12))]"
                bgClass="holo-glass"
              >
                <div className="divide-y divide-white/[0.07] text-xs">
                  <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px]">
                    <span className="text-[#96A3B3]">
                      Income <strong className="text-[#3FA372]">+{nextYearForecast.income.toLocaleString()} cr</strong>
                    </span>
                    <span className="text-[#96A3B3]">
                      Costs <strong className="text-[#F5A3A3]">{nextYearForecast.expenses > 0 ? '-' : ''}{nextYearForecast.expenses.toLocaleString()} cr</strong>
                    </span>
                    <span className="text-[#96A3B3]">
                      Est. End{' '}
                      <strong className={state.credits + nextYearForecast.net >= 0 ? 'text-[#ECEFF4]' : 'text-[#F5A3A3]'}>
                        {(state.credits + nextYearForecast.net).toLocaleString()} cr
                      </strong>
                    </span>
                  </div>
                  {nextYearForecast.alerts.length > 0 && (
                    <ul className="px-3.5 py-2 space-y-1 text-[11px] text-[#F4D18C]">
                      {nextYearForecast.alerts.map((alert, idx) => (
                        <li key={idx}>• {alert}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </CollapsibleSection>
            )}

            {/* Compact Collapsible Year-in-Review Recap */}
            {yearRecap && (
              <CollapsibleSection
                id="story-year-recap"
                open={openYearRecap}
                onToggle={toggleYearRecap}
                compact
                testId="year-in-review-recap"
                title={`Year in Review · ${formatGalacticYear(yearRecap.year)}`}
                subtitle={yearRecap.headline}
                meta={
                  yearRecap.creditDelta !== null
                    ? `${yearRecap.creditDelta >= 0 ? '+' : ''}${yearRecap.creditDelta.toLocaleString()} cr`
                    : `${yearRecap.totalCount} log${yearRecap.totalCount === 1 ? '' : 's'}`
                }
                metaAccentClass={
                  yearRecap.creditDelta !== null
                    ? yearRecap.creditDelta >= 0
                      ? 'text-[#3FA372]'
                      : 'text-[#F5A3A3]'
                    : 'text-[#D98A2B]'
                }
                icon={<ScrollText className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
                borderClass="border-[var(--theme-border,rgba(214,224,236,0.12))]"
                bgClass="holo-glass"
              >
                <div className="divide-y divide-white/[0.07] text-xs">
                  {yearRecap.highlights.length > 0 && (
                    <div className="px-3.5 py-2 space-y-1 bg-[#0D1117]/60 text-[11px] text-[#B8C4D4]">
                      {yearRecap.highlights.map((note, idx) => (
                        <div key={idx} className="leading-snug">
                          • {note}
                        </div>
                      ))}
                    </div>
                  )}
                  {yearRecap.entries.length > 0 ? (
                    yearRecap.entries.map((entry) => (
                      <div key={entry.id} className="px-3.5 py-2 flex items-baseline justify-between gap-2">
                        <span className="text-[#ECEFF4] font-medium min-w-0 truncate">
                          {entry.title}
                        </span>
                        <span
                          className={`font-mono-tabular text-[11px] whitespace-nowrap shrink-0 ${ENTRY_ACCENT[entry.type]}`}
                        >
                          {ENTRY_KIND_LABEL[entry.type]}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="px-3.5 py-2 text-[#B8C4D4]">{yearRecap.headline}</div>
                  )}
                  <div className="px-3.5 py-1.5 bg-[var(--theme-surface-alt,#0D1117)] flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[11px] text-[#7D8B9D]">
                      {yearRecap.totalCount} {yearRecap.totalCount === 1 ? 'record' : 'records'} from{' '}
                      {formatGalacticYear(yearRecap.year)}
                    </span>
                    <button
                      type="button"
                      data-testid="year-recap-jump-log"
                      onClick={() => {
                        setLogOpen(true);
                        requestAnimationFrame(() =>
                          document
                            .getElementById('chronicle-log')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                        );
                      }}
                      className="min-h-[44px] px-2.5 text-[11px] font-semibold text-[#6BA8D9] hover:text-white whitespace-nowrap shrink-0"
                    >
                      Open Chronicle ↓
                    </button>
                  </div>
                </div>
              </CollapsibleSection>
            )}

            {/* Life Chronicle Feed (Collapsible with Persistent State) */}
            <CollapsibleSection
              id="chronicle-log"
              open={logOpen}
              onToggle={toggleLog}
              testId="chronicle-log-section"
              title="Life Chronicle"
              subtitle="Full year-by-year galactic log, decisions, and archive cross-links"
              meta={`${filteredEntries.length} ${filteredEntries.length === 1 ? 'entry' : 'entries'}`}
              metaAccentClass="text-[var(--theme-accent,#D98A2B)]"
              icon={<ScrollText className="w-4 h-4 text-[var(--theme-accent,#D98A2B)]" aria-hidden="true" />}
              borderClass="border-[var(--theme-border,rgba(214,224,236,0.12))]"
              bgClass="holo-glass"
            >
              {/* Export Row */}
              <div className="px-3.5 py-2 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 bg-[var(--theme-surface-alt,#0D1117)]">
                <span className="font-mono-tabular text-[11px] text-[#7D8B9D] truncate">
                  Galactic Novelization · Read &amp; Export
                </span>
                <button
                  type="button"
                  data-testid="chronicle-download-txt-btn"
                  onClick={handleDownloadFeedStory}
                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded border border-[#D98A2B]/45 bg-[#19150E] px-3 text-[11px] font-semibold text-[#F4D18C] hover:border-[#D98A2B] hover:text-white whitespace-nowrap transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-[#D98A2B]" aria-hidden="true" />
                  <span>Read &amp; Export (.txt)</span>
                </button>
              </div>

              {/* Family Roots 1-line prologue */}
              {state.familyPrologue && (
                <div
                  data-testid="chronicle-family-prologue"
                  className="px-3.5 py-2 border-b border-white/[0.07] bg-[#0D1117]/60 text-xs text-[#96A3B3] leading-relaxed"
                >
                  <span className="font-semibold text-[#D98A2B] mr-1.5">Roots:</span>
                  {state.familyPrologue}
                </div>
              )}

              <div className="px-3 pt-3">
                <input type="search" aria-label="Search life chronicle" placeholder="Search memories, years or people" value={query}
                  data-testid="log-query" className="w-full min-h-[44px] px-3 rounded-lg border border-[#32475e] bg-[#091320] text-base text-white"
                  onChange={e => {setQuery(e.target.value);setEntryLimit(20)}}/>
              </div>
              {/* Slim Text Filter Bar (No Pill Sandwiches) */}
              <div className="px-3.5 py-2 border-b border-white/[0.08] bg-[var(--theme-surface-alt,#0D1117)] flex items-center gap-1 overflow-x-auto">
                {CHRONICLE_FILTERS.map((f) => {
                  const active = logFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {setLogFilter(f.id);setEntryLimit(20)}}
                      data-testid={`chronicle-filter-${f.id}`}
                      className={`min-h-[30px] rounded px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[var(--theme-accent,#D98A2B)] text-[#090B0E]'
                          : 'text-[#96A3B3] hover:text-[#ECEFF4] hover:bg-white/[0.04]'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              {/* Clean Hairline Chronicle Rows */}
              <div className="divide-y divide-white/[0.07]">
                {visibleEntries.length === 0 ? (
                  <p className="px-3.5 py-6 text-xs text-[#7B8BA0]">
                    No entries recorded under this filter yet.
                  </p>
                ) : (
                  visibleEntries.map((entry, idx) => {
                    const archiveMatch = entryLoreMatches.get(entry.id) ?? null;
                    const noteExpanded = Boolean(expandedArchiveNotes[entry.id]);
                    const isGalacticMilestone = entry.type === 'milestone';
                    const isCharacterEvent = entry.type === 'event';
                    const isLatest = idx === 0;
                    return (
                      <article
                        key={entry.id}
                        data-chronicle-type={entry.type}
                        className={`px-3.5 py-3 transition-colors ${
                          isGalacticMilestone
                            ? 'bg-[#1A1215]/70'
                            : isLatest
                              ? 'bg-white/[0.02]'
                              : ''
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h4 className="text-sm font-semibold text-[#ECEFF4] inline-flex items-center gap-1.5">
                              {isGalacticMilestone && (
                                <Globe2
                                  className="w-3.5 h-3.5 text-[#DC4C4C] shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              {isCharacterEvent && (
                                <Zap
                                  className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              <span>{entry.title}</span>
                            </h4>
                            <span className="font-mono-tabular text-[11px] text-[#7D8B9D] whitespace-nowrap">
                              {formatGalacticYear(entry.year)} · Age {entry.age} ·{' '}
                              <span className={ENTRY_ACCENT[entry.type]}>
                                {ENTRY_KIND_LABEL[entry.type]}
                              </span>
                            </span>
                          </div>
                          <p className="text-xs sm:text-[13px] text-[#B8C4D4] leading-relaxed">
                            {entry.body}
                          </p>
                          {archiveMatch && (
                            <div className="pt-0.5">
                              <button
                                type="button"
                                data-testid={`chronicle-archive-note-${entry.id}`}
                                aria-expanded={noteExpanded}
                                onClick={() =>
                                  setExpandedArchiveNotes((prev) => ({
                                    ...prev,
                                    [entry.id]: !prev[entry.id],
                                  }))
                                }
                                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6BA8D9] hover:text-[#ECEFF4] transition-colors"
                              >
                                <BookOpen className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>Archive: {archiveMatch.title}</span>
                                {noteExpanded ? (
                                  <ChevronUp className="w-3 h-3 shrink-0" aria-hidden="true" />
                                ) : (
                                  <ChevronDown className="w-3 h-3 shrink-0" aria-hidden="true" />
                                )}
                              </button>
                              {noteExpanded && (
                                <div className="mt-2 border-l-2 border-[#6BA8D9]/50 pl-3 py-1 space-y-1 text-xs">
                                  <div className="font-mono-tabular text-[11px] text-[#6BA8D9]">
                                    {archiveMatch.subtitle}
                                  </div>
                                  <p className="text-[#CBD5E1] leading-relaxed">
                                    {archiveMatch.body}
                                  </p>
                                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                                    {archiveMatch.keyFigures.length > 0 ? (
                                      <span className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                                        Figures:{' '}
                                        <span className="text-[#D98A2B]">
                                          {archiveMatch.keyFigures.join(' · ')}
                                        </span>
                                      </span>
                                    ) : (
                                      <span />
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleJumpToCodex(archiveMatch.id)}
                                      className="font-mono-tabular text-[11px] font-semibold text-[#6BA8D9] hover:text-white underline underline-offset-2 whitespace-nowrap"
                                    >
                                      Open in Codex
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
                {filteredEntries.length > 20 && (
                  <div className="px-3.5 py-2.5 bg-[#0D1117] flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[11px] text-[#8A9BB0]">
                      Showing {visibleEntries.length} of {filteredEntries.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEntryLimit(v => v >= filteredEntries.length ? 20 : v + 20)}
                      className="min-h-[32px] rounded border border-white/[0.12] bg-[#11151B] px-3 text-xs font-semibold text-[#D98A2B] hover:border-[#D98A2B]"
                    >
                      {entryLimit >= filteredEntries.length ? 'Show recent 20' : 'Load older entries'}
                    </button>
                  </div>
                )}
              </div>
            </CollapsibleSection>
          </div>
        )}

        {/* ============================================================
            2. DISPATCH — Storyteller Clocks, News, Active Ops, Forecast
           ============================================================ */}
        {activeSubTab === 'play' && (
          <div className="space-y-3">
            {state.alive && !interruptWorld && !state.prison && onCommitExpansionState ? (
              <>
                {state.age >= 16 && <Starhaven state={state} commit={onCommitExpansionState} />}
                {state.age >= 6 && <LastLight state={state} catalog={catalog} commit={onCommitExpansionState} />}
                <ExpansionPacksDesk
                  state={state}
                  catalog={catalog}
                  onCommitState={(next, msg, tone) =>
                    onCommitExpansionState(
                      next,
                      msg ?? 'Expansion dispatch resolved.',
                      tone === 'alert' ? 'hazard' : tone === 'nav' ? 'nav' : 'confirm'
                    )
                  }
                />
                <Afterlight state={state} commit={onCommitExpansionState} />
                <LivingGalaxy state={state} catalog={catalog} commit={onCommitExpansionState} advance={onAgeUp}/>
              </>
            ) : (
              <p className="p-4 text-sm text-slate-300">
                {state.prison ? 'Adventures resume after release.' : 'Finish the current decision to resume adventures.'}
              </p>
            )}
          </div>
        )}

        {activeSubTab === 'dispatch' && (
          <div className="space-y-3">
            {state.alive && !state.prison && !interruptWorld && state.age < 13 && onCommitExpansionState && (
              <TradeWinds state={state} catalog={catalog} commit={onCommitExpansionState} />
            )}
            {/* Tutorial Coach (if active) */}
            {state.alive && onOpenGuideModal && (
              <TutorialCoachStrip
                state={state}
                onSelectTab={onSelectTab}
                onAgeUp={onAgeUp}
                onOpenStoryEngine={onSelectAction ? () => onSelectAction('story_engine') : undefined}
                onOpenGuideModal={onOpenGuideModal}
              />
            )}

            {/* Turn Advisor Recommendation */}
            {advisor && (
              <CollapsibleSection
                sectionKey="story_turn_advisor"
                defaultOpen
                compact
                testId="turn-advisor-banner"
                title={advisor.title}
                meta="Advisor"
                icon={<Sparkles className="w-4 h-4 text-[#D98A2B] shrink-0" aria-hidden="true" />}
                bgClass={ADVISOR_TONE_STYLES[advisor.tone]}
              >
                <div className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <p className="text-xs opacity-90 leading-snug">{advisor.detail}</p>
                  {(advisor.targetAction && onSelectAction) || (onSelectTab && advisor.targetTab) ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (advisor.targetAction && onSelectAction) {
                          onSelectAction(advisor.targetAction as GameActionId);
                        } else if (onSelectTab && advisor.targetTab) {
                          onSelectTab(advisor.targetTab);
                        }
                      }}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded border border-current/30 bg-black/25 px-3 text-xs font-semibold hover:bg-black/40 whitespace-nowrap shrink-0"
                    >
                      <span>Open</span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              </CollapsibleSection>
            )}

            {/* Active Conquests, Heists & Sagas */}
            {state.alive &&
              onSelectAction &&
              activeOpsCount > 0 && (
                <CollapsibleSection
                  id="story-active-ops"
                  sectionKey="story_active_ops"
                  defaultOpen
                  testId="active-operations-tracker"
                  title="Active Operations & Sagas"
                  subtitle="Ongoing conquests, syndicate heists, and multi-year sagas"
                  meta={`${activeOpsCount} Active`}
                  metaAccentClass="text-[#6BA8D9]"
                  borderClass="border-white/[0.11]"
                  bgClass="bg-[#11151B]"
                  compact
                >
                  <div className="divide-y divide-white/[0.07]">
                    {state.sagaExpansion?.activeConquest && (
                      <button
                        type="button"
                        onClick={() => onSelectAction('planetary_conquest')}
                        className="w-full min-h-[48px] px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-white/[0.03]"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#ECEFF4] truncate">
                            Conquest: {state.sagaExpansion.activeConquest.planetName}
                          </div>
                          <div className="font-mono-tabular text-[11px] text-[#6BA8D9]">
                            {state.sagaExpansion.activeConquest.stage === 'orbital_blockade'
                              ? 'Stage 1: Orbital Blockade'
                              : 'Stage 2: Ground Assault'}
                          </div>
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-[#6BA8D9] shrink-0" aria-hidden="true" />
                      </button>
                    )}
                    {state.sagaExpansion?.underworldEmpire?.activeHeist && (
                      <button
                        type="button"
                        onClick={() => onSelectAction('underworld_heists')}
                        className="w-full min-h-[48px] px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-white/[0.03]"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#ECEFF4] truncate">
                            Heist: {state.sagaExpansion.underworldEmpire.activeHeist.title}
                          </div>
                          <div className="font-mono-tabular text-[11px] text-[#D98A2B]">
                            Phase {Math.max(1, state.sagaExpansion.underworldEmpire.activeHeist.currentPhase)}/3 ·{' '}
                            {state.sagaExpansion.underworldEmpire.activeHeist.alarmRaised
                              ? 'Alarm Tripped'
                              : state.sagaExpansion.underworldEmpire.activeHeist.approach.toUpperCase()}
                          </div>
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-[#D98A2B] shrink-0" aria-hidden="true" />
                      </button>
                    )}
                    {state.sagaExpansion?.activeSagas?.[0] && (
                      <button
                        type="button"
                        onClick={() => onSelectAction('personal_stories')}
                        className="w-full min-h-[48px] px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-white/[0.03]"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#ECEFF4] truncate">
                            Saga:{' '}
                            {SAGA_EXPANSION_CATALOG.multiYearSagas.find(
                              (s) => s.id === state.sagaExpansion?.activeSagas?.[0]?.sagaId
                            )?.title ?? state.sagaExpansion.activeSagas[0].title}
                          </div>
                          <div className="font-mono-tabular text-[11px] text-[#C4B5FD]">
                            Chapter {state.sagaExpansion.activeSagas[0].currentChapter}/3
                          </div>
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-[#C4B5FD] shrink-0" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </CollapsibleSection>
              )}

            {/* Era Horizon Forecast (when approaching shift or divergent) */}
            {state.alive &&
              eraForecast &&
              (eraForecast.withinWarningWindow || eraForecast.isDivergentTimeline) && (
                <CollapsibleSection
                  id="story-era-horizon"
                  sectionKey="story_era_horizon"
                  defaultOpen
                  testId="era-horizon-forecast"
                  title={
                    eraForecast.isDivergentTimeline
                      ? eraForecast.currentEraName
                      : eraForecast.transitionTitle
                  }
                  subtitle={eraForecast.factionTransitionSummary}
                  meta={
                    eraForecast.isDivergentTimeline
                      ? 'Divergent'
                      : `${eraForecast.yearsRemaining} yr left`
                  }
                  metaAccentClass="text-[#D98A2B]"
                  borderClass="border-[#D98A2B]/35"
                  bgClass="bg-[#11151B]"
                  compact
                >
                  <div className="px-3.5 py-3 space-y-2">
                    <div className="font-mono-tabular text-[11px] text-[#96A3B3] space-y-0.5">
                      <div>
                        Survival (Tier 6+):{' '}
                        <span
                          className={
                            eraForecast.canPreserveFaction ? 'text-[#3FA372]' : 'text-[#F5A3A3]'
                          }
                        >
                          {eraForecast.survivalReadinessLabel}
                        </span>
                      </div>
                      <div>
                        Supreme Throne (Tier 12+):{' '}
                        <span
                          className={
                            eraForecast.canClaimSupremeThrone ? 'text-[#6BA8D9]' : 'text-[#F4D18C]'
                          }
                        >
                          {eraForecast.throneReadinessLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                </CollapsibleSection>
              )}

            {/* Shipboard Companion Banter & Episode Quick Links */}
            {onSelectAction && (
              <CollapsibleSection
                id="story-companion-pulse"
                sectionKey="story_companion_pulse"
                defaultOpen
                testId="saga-companion-pulse-strip"
                title={sagaHolocron?.currentEpisodeTitle ?? 'Crew dispatch'}
                subtitle="Shipboard companion dispatch & episode quick links"
                meta={`${(state.livingCompanions?.roster ?? []).length}/4 Crew · Cargo ${cargoHold.used}/${cargoHold.capacity}`}
                metaAccentClass="text-[#96A3B3]"
                borderClass="border-white/[0.11]"
                bgClass="bg-[#11151B]"
                compact
              >
                <div className="px-3.5 py-3 space-y-2.5">
                  {companionBanter && (
                    <p className="text-xs text-[#B8C4D4] italic leading-relaxed">
                      <span className="not-italic font-semibold text-[#ECEFF4]">
                        {companionBanter.companionName}:
                      </span>{' '}
                      “{companionBanter.line}”
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onSelectAction('living_companions')}
                      className="min-h-[38px] px-3 rounded border border-white/[0.12] bg-[#0D1117] text-xs font-semibold text-[#6EE7B7] hover:border-[#6EE7B7]"
                    >
                      Companions
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectAction('galactic_exchange')}
                      className="min-h-[38px] px-3 rounded border border-white/[0.12] bg-[#0D1117] text-xs font-semibold text-[#D98A2B] hover:border-[#D98A2B]"
                    >
                      Exchange
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectAction('saga_crawl')}
                      className="min-h-[38px] px-3 rounded border border-white/[0.12] bg-[#0D1117] text-xs font-semibold text-[#ECEFF4] hover:border-white/30"
                    >
                      Opening Crawl
                    </button>
                  </div>
                </div>
              </CollapsibleSection>
            )}

            {/* Holo-Net News Feed */}
            <HoloNetNewsFeed
              state={state}
              catalog={catalog}
              onOpenLoreInCodex={handleJumpToCodex}
              open={openHoloNet}
              onToggle={toggleHoloNet}
            />
          </div>
        )}

        {/* ============================================================
            4. ARCHIVE — Saga Holocron Crawl, Era Briefing & Lore Codex
           ============================================================ */}
        {activeSubTab === 'archive' && (
          <div className="space-y-3">
            <CollapsibleSection
              id="story-saga-holocron"
              sectionKey="story_saga_crawl"
              open={openSagaCrawl}
              onToggle={toggleSagaCrawl}
              title="Saga Holocron Crawl"
              subtitle="Cinematic opening crawl and milestone chronicle of your life"
              meta={`${safeChronicle.length} entries`}
              metaAccentClass="text-[#D98A2B]"
              icon={<Film className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
              borderClass="border-white/[0.11]"
              bgClass="bg-[#11151B]"
            >
              <div className="p-3">
                <Suspense
                  fallback={
                    <div className="rounded-lg border border-white/[0.11] bg-[#11151B] p-6 text-center text-xs text-[#96A3B3]">
                      Loading Saga Holocron…
                    </div>
                  }
                >
                  <SagaHolocronView inline state={state} catalog={catalog} />
                </Suspense>
              </div>
            </CollapsibleSection>

            {/* Compact Toggleable Era & Sector Briefing */}
            <section
              id="era-world-briefing"
              data-testid="era-briefing-section"
              className="rounded-lg border border-white/[0.11] bg-[#11151B] overflow-hidden"
            >
              <button
                type="button"
                onClick={toggleEraBriefing}
                aria-expanded={openEraBriefing}
                className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-white/[0.03]"
              >
                <div className="min-w-0">
                  <span className="text-xs font-bold text-[#ECEFF4]">
                    Era &amp; World Briefing
                  </span>
                  <span className="ml-2 font-mono-tabular text-[11px] text-[#96A3B3]">
                    {era?.shortName ?? era?.name ?? state.eraId} ·{' '}
                    {planet?.name ?? state.homeworld}
                  </span>
                </div>
                {openEraBriefing ? (
                  <ChevronUp className="w-4 h-4 text-[#96A3B3] shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#96A3B3] shrink-0" aria-hidden="true" />
                )}
              </button>

              {openEraBriefing && (
                <div className="border-t border-white/[0.08] p-3.5 space-y-3.5 text-xs">
                  {era && (
                    <div className="space-y-1">
                      <div className="font-semibold text-[#D98A2B]">
                        {era.name} ({formatGalacticYear(era.startYear)} –{' '}
                        {formatGalacticYear(era.endYear)})
                      </div>
                      <p className="text-[#CBD5E1] leading-relaxed">{era.summary}</p>
                      {eraMainLore && (
                        <p className="text-[#96A3B3] leading-relaxed">{eraMainLore.body}</p>
                      )}
                    </div>
                  )}

                  {eraBattleLore.length > 0 && (
                    <div className="border-t border-white/[0.08] pt-3 space-y-2">
                      <div className="font-semibold text-[#F4D18C]">Defining Battles &amp; Crises</div>
                      {eraBattleLore.map((battle) => (
                        <div key={battle.id} className="space-y-0.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-semibold text-[#ECEFF4]">{battle.title}</span>
                            <button
                              type="button"
                              onClick={() => handleJumpToCodex(battle.id)}
                              className="font-mono-tabular text-[11px] text-[#6BA8D9] hover:text-white underline underline-offset-2 whitespace-nowrap"
                            >
                              Dossier
                            </button>
                          </div>
                          <p className="text-[#96A3B3] leading-relaxed">{battle.summary}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {planet && (
                    <div className="border-t border-white/[0.08] pt-3 space-y-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-semibold text-[#6BA8D9]">
                          {planet.name} ({planet.region})
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[#96A3B3]">
                          Living {planet.cost_of_living.toLocaleString()} cr/yr · Crime{' '}
                          {planet.crime_rate}%
                        </span>
                      </div>
                      <p className="text-[#CBD5E1] leading-relaxed">{planet.description}</p>
                      {planetLore[0] && (
                        <p className="text-[#96A3B3] leading-relaxed">{planetLore[0].body}</p>
                      )}
                    </div>
                  )}

                  {speciesLore[0] && (
                    <div
                      data-testid="era-briefing-species-lore"
                      className="border-t border-white/[0.08] pt-3 space-y-1"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold text-[#3FA372]">
                          Species: {speciesLore[0].title}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleJumpToCodex(speciesLore[0].id)}
                          className="font-mono-tabular text-[11px] text-[#6BA8D9] hover:text-white underline underline-offset-2 whitespace-nowrap"
                        >
                          Open
                        </button>
                      </div>
                      <p className="text-[#96A3B3] leading-relaxed">{speciesLore[0].body}</p>
                    </div>
                  )}
                </div>
              )}
            </section>

            <Suspense
              fallback={
                <div className="rounded-lg border border-white/[0.11] bg-[#11151B] p-5 text-center text-xs text-[#96A3B3]">
                  Loading Galactic Codex…
                </div>
              }
            >
              <LoreCodexSection
                state={state}
                catalog={catalog}
                open={openCodex}
                onToggle={toggleCodex}
                focusedLoreId={activeFocusedLoreId}
                focusSignal={activeFocusSignal}
                onTravelPlanet={onTravelPlanet}
                onStudyLore={onStudyLore}
              />
            </Suspense>
          </div>
        )}

        {storyReaderState.open && (
          <Suspense fallback={null}>
            <StoryExportReaderModal
              open={storyReaderState.open}
              story={storyReaderState.story}
              filename={storyReaderState.filename}
              characterName={state.name}
              autoDownload
              onClose={() => setStoryReaderState((prev) => ({ ...prev, open: false }))}
            />
          </Suspense>
        )}
      </div>
    );
  }
);
