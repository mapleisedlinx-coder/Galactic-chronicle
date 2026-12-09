import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Copy,
  Download,
  ExternalLink,
  FastForward,
  Film,
  Globe2,
  Home,
  Radio,
  ScrollText,
  Share2,
  Shield,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import type { CharacterState, ChronicleEntry, GameCatalog } from '../engine/types';
import { dedupeChronicleEntries } from '../engine/chronicleIds';
import type { EventImpactSignal } from '../engine/eventSignals';
import {
  ADULT_AGE,
  actOnCountdownClock,
  checkPromotionEligibility,
  compileSagaHolocron,
  ensureStoryEngineState,
  formatGalacticYear,
  formatTempEraEventEffectSummary,
  getCargoHoldCapacity,
  getCurrentPlanet,
  getEraById,
  getEraHorizonForecast,
  getFactionById,
  getHousingTierById,
  getJobById,
  getLoreForChronicleEntry,
  getLoreForEra,
  getLoreForPlanet,
  getLoreForSpecies,
  getPersonalityTrait,
  getStorytellerDirector,
  getStressStatusInfo,
  getTurnAdvisorHint,
  getYearlyGalacticOpportunity,
  getYouthTrackById,
  pickCompanionBanter,
} from '../engine/engine';
import { CollapsibleSection } from './CollapsibleSection';
import { HoloNetNewsFeed } from './HoloNetNewsFeed';
import { PlanetaryLivingAlmanacCard } from './PlanetaryLivingAlmanacCard';
import { YouthHubCard } from './YouthHubCard';
import { NetWorthSparklineCard } from './EconomySparklineAndLegacyModal';
import { VitalsSidebar } from './VitalsSidebar';
import type { ExpansionCommitFn } from './ExpansionPanels';
import type { GameActionId } from './ActionLauncherGrid';
import { SAGA_EXPANSION_CATALOG } from '../engine/sagaExpansionEngine';
import { TutorialCoachStrip } from './HolocronGuideModal';
import { SubTabBar, type SubTabItem } from './SubTabBar';
import { exportLifeStoryText } from '../engine/galacticExpansion';

const LoreCodexSection = lazy(() =>
  import('./LoreCodexSection').then((m) => ({ default: m.LoreCodexSection }))
);
const SagaHolocronView = lazy(() =>
  import('./SagaHolocronCrawlModal').then((m) => ({ default: m.SagaHolocronView }))
);
import {
  buildLifeStoryFilename,
  canShareTextFile,
  downloadTextFile,
  shareTextFile,
  type DownloadTextFileResult,
} from '../engine/fileDownload';
import { playDatapadTone } from '../engine/sound';

export type ChronicleSubTabId = 'feed' | 'saga_crawl' | 'lore_codex';

interface ChroniclePanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  requestedSubTab?: { tab: ChronicleSubTabId; nonce: number } | null;
  activeSubTab?: ChronicleSubTabId;
  onSubTabChange?: (tab: ChronicleSubTabId) => void;
  onAgeUp: () => void;
  onFastForward?: (years: number) => void;
  onResolveOpportunity?: (opportunityId: string, choiceId: string) => void;
  onMedbayTreat?: () => void;
  onSelectTab?: (tab: 'chronicle' | 'self' | 'path' | 'galaxy' | 'career' | 'activities' | 'factions' | 'life') => void;
  onSelectAction?: (actionId: GameActionId) => void;
  onCommitExpansionState?: ExpansionCommitFn;
  focusCodexSignal?: number;
  focusedLoreId?: string | null;
  onOpenLoreInCodex?: (loreId: string) => void;
  onOpenLegacyPoster?: () => void;
  onOpenGuideModal?: () => void;
  recentEventSignal?: EventImpactSignal | null;
  onTravelPlanet?: (planetId: string) => void;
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
  milestone: 'text-[#E0A43E]',
  career: 'text-[#4EA8DE]',
  event: 'text-[#C4B5FD]',
  faction: 'text-[#E07A3E]',
  life: 'text-[#94A3B8]',
  warning: 'text-[#D65A5A]',
  death: 'text-[#D65A5A]',
};

const ENTRY_KIND_LABEL: Record<ChronicleEntry['type'], string> = {
  milestone: 'Galactic Event',
  career: 'Career',
  event: 'Encounter',
  faction: 'Allegiance',
  life: 'Chronicle',
  warning: 'Hazard',
  death: 'Final Record',
};

const ADVISOR_TONE_STYLES = {
  red: 'border-[#A8383B] bg-[#241015] text-[#FFB4B4]',
  green: 'border-[#2B664E] bg-[#10241C] text-[#9BEBC5]',
  amber: 'border-[#E0A43E]/45 bg-[#1B1710] text-[#F4D18C]',
  blue: 'border-[#2A4C6E] bg-[#101D2B] text-[#A8D8FF]',
} as const;

export const ChroniclePanel: React.FC<ChroniclePanelProps> = React.memo(({
  state,
  catalog,
  requestedSubTab,
  activeSubTab: controlledSubTab,
  onSubTabChange,
  onAgeUp,
  onFastForward,
  onResolveOpportunity,
  onMedbayTreat,
  onSelectTab,
  onSelectAction,
  onCommitExpansionState,
  focusCodexSignal = 0,
  focusedLoreId = null,
  onOpenLoreInCodex,
  onOpenLegacyPoster,
  onOpenGuideModal,
  recentEventSignal = null,
  onTravelPlanet,
}) => {
  const [localSubTab, setLocalSubTab] = useState<ChronicleSubTabId>('feed');
  const activeSubTab = controlledSubTab ?? localSubTab;
  const handleSelectSubTab = (tab: ChronicleSubTabId) => {
    setLocalSubTab(tab);
    onSubTabChange?.(tab);
    if (tab === 'lore_codex') {
      setOpenCodex(true);
    }
  };

  const [openLog, setOpenLog] = useState(true);
  const [openYouthHub, setOpenYouthHub] = useState(true);
  const [openEraBriefing, setOpenEraBriefing] = useState(false);
  const [openCodex, setOpenCodex] = useState(true);
  const [openSagaPulse, setOpenSagaPulse] = useState(false);
  const [openStoryDirector, setOpenStoryDirector] = useState(false);
  const [openAlmanac, setOpenAlmanac] = useState(false);
  const [openNetWorth, setOpenNetWorth] = useState(false);
  const [openEraForecast, setOpenEraForecast] = useState(false);
  const [openQuickPulse, setOpenQuickPulse] = useState(false);
  const [openHoloNet, setOpenHoloNet] = useState(false);
  const [logFilter, setLogFilter] = useState<ChronicleFilter>('all');
  const [showAllChronicleEntries, setShowAllChronicleEntries] = useState(false);
  const [expandedArchiveNotes, setExpandedArchiveNotes] = useState<Record<string, boolean>>({});
  const [localFocusedLoreId, setLocalFocusedLoreId] = useState<string | null>(null);
  const [localFocusSignal, setLocalFocusSignal] = useState(0);
  const [storyDownloadResult, setStoryDownloadResult] = useState<DownloadTextFileResult | null>(null);
  const [copiedFeedTxt, setCopiedFeedTxt] = useState(false);

  const handleDownloadFeedStory = async () => {
    const storyTxt = exportLifeStoryText(state, catalog);
    const filename = buildLifeStoryFilename(state.name, Math.max(1, state.generation ?? 1));
    const result = await downloadTextFile(filename, storyTxt);
    playDatapadTone('victory');
    setStoryDownloadResult(result);
  };

  const handleCopyFeedStory = async () => {
    try {
      const storyTxt = exportLifeStoryText(state, catalog);
      await navigator.clipboard.writeText(storyTxt);
      setCopiedFeedTxt(true);
      playDatapadTone('confirm');
      window.setTimeout(() => setCopiedFeedTxt(false), 2200);
    } catch {
      setCopiedFeedTxt(false);
    }
  };

  const handleShareFeedStory = async () => {
    const storyTxt = exportLifeStoryText(state, catalog);
    const filename = buildLifeStoryFilename(state.name, Math.max(1, state.generation ?? 1));
    const shared = await shareTextFile(filename, storyTxt, `${state.name} — Galactic Chronicle`);
    if (shared) playDatapadTone('confirm');
  };

  const onSubTabChangeRef = React.useRef(onSubTabChange);
  onSubTabChangeRef.current = onSubTabChange;
  const lastHandledSubTabNonceRef = React.useRef<number>(requestedSubTab?.nonce ?? 0);
  const lastHandledFocusSignalRef = React.useRef<number>(focusCodexSignal);

  React.useEffect(() => {
    if (requestedSubTab?.tab && requestedSubTab.nonce !== lastHandledSubTabNonceRef.current) {
      lastHandledSubTabNonceRef.current = requestedSubTab.nonce;
      setLocalSubTab(requestedSubTab.tab);
      if (requestedSubTab.tab === 'lore_codex') {
        setOpenCodex(true);
      }
    }
  }, [requestedSubTab]);

  React.useEffect(() => {
    if (focusCodexSignal > 0 && focusCodexSignal !== lastHandledFocusSignalRef.current) {
      lastHandledFocusSignalRef.current = focusCodexSignal;
      setLocalSubTab('lore_codex');
      onSubTabChangeRef.current?.('lore_codex');
      setOpenCodex(true);
    }
  }, [focusCodexSignal]);

  const handleJumpToCodex = (loreId: string) => {
    setLocalSubTab('lore_codex');
    onSubTabChange?.('lore_codex');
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

  const era = getEraById(catalog, state.eraId);
  const planet = getCurrentPlanet(state, catalog);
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
  const activeFaction = useMemo(() => getFactionById(catalog, state.factionId), [catalog, state.factionId]);
  const promoEligible = useMemo(
    () => (state.currentJobId ? checkPromotionEligibility(state, catalog).eligible : false),
    [state, catalog]
  );
  const housing = useMemo(() => getHousingTierById(state.housingTierId), [state.housingTierId]);
  const youthTrack = useMemo(() => getYouthTrackById(state.youthTrackId), [state.youthTrackId]);
  const eraForecast = useMemo(() => getEraHorizonForecast(state, catalog), [state, catalog]);
  const storyEngine = useMemo(() => ensureStoryEngineState(state), [state]);
  const storyDirector = useMemo(
    () => getStorytellerDirector(storyEngine.directorId),
    [storyEngine.directorId]
  );
  const stressInfo = useMemo(
    () => getStressStatusInfo(storyEngine.stress),
    [storyEngine.stress]
  );
  const sagaHolocron = useMemo(() => compileSagaHolocron(state, catalog), [state, catalog]);
  const companionBanter = useMemo(() => pickCompanionBanter(state), [state]);
  const cargoHold = useMemo(() => getCargoHoldCapacity(state), [state]);
  const activeClocks = useMemo(
    () => storyEngine.clocks.filter((c) => c.status === 'active').slice(0, 3),
    [storyEngine.clocks]
  );
  const activeSchemeCount = useMemo(
    () => storyEngine.npcSchemes.filter((s) => s.status === 'active').length,
    [storyEngine.npcSchemes]
  );
  const canFastForward =
    state.alive &&
    !state.pendingEventId &&
    !state.pendingTransitionId &&
    !state.pendingCareerMilestoneId;

  const safeChronicle = useMemo(
    () => dedupeChronicleEntries(state.chronicle),
    [state.chronicle]
  );

  const filteredEntries = useMemo(() => {
    if (logFilter === 'all') return safeChronicle;
    return safeChronicle.filter((entry) => {
      if (logFilter === 'events') return entry.type === 'event' || entry.type === 'milestone';
      if (logFilter === 'warning') return entry.type === 'warning' || entry.type === 'death';
      return entry.type === logFilter;
    });
  }, [safeChronicle, logFilter]);

  const visibleEntries = useMemo(
    () => (showAllChronicleEntries ? filteredEntries : filteredEntries.slice(0, 35)),
    [filteredEntries, showAllChronicleEntries]
  );

  const entryLoreMatches = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getLoreForChronicleEntry>>();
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
  }, [visibleEntries, state, catalog]);

  const storySubTabs: SubTabItem<ChronicleSubTabId>[] = [
    {
      id: 'feed',
      label: 'Feed',
      icon: ScrollText,
      badge: safeChronicle.length,
    },
    {
      id: 'saga_crawl',
      label: 'Saga Crawl',
      icon: Film,
      badge: sagaHolocron.timelineNodes.length,
    },
    {
      id: 'lore_codex',
      label: 'Lore Codex',
      icon: BookOpen,
      badge: catalog.lore?.length ?? 0,
    },
  ];

  const allExpanded =
    openLog &&
    openSagaPulse &&
    openStoryDirector &&
    openAlmanac &&
    openNetWorth &&
    openQuickPulse &&
    openHoloNet;

  const setAll = (next: boolean) => {
    setOpenLog(true);
    setOpenSagaPulse(next);
    setOpenStoryDirector(next);
    setOpenAlmanac(next);
    setOpenNetWorth(next);
    setOpenEraForecast(next);
    setOpenQuickPulse(next);
    setOpenHoloNet(next);
    setOpenEraBriefing(next);
    setOpenCodex(true);
  };

  return (
    <div className="datapad-stack">
      <SubTabBar
        ariaLabel="Story sections"
        testIdPrefix="story-subtab"
        items={storySubTabs}
        activeId={activeSubTab}
        onChange={handleSelectSubTab}
        summary={
          <>
            {era?.name ?? state.eraId} · {formatGalacticYear(state.currentYear)} ·{' '}
            <span className="text-[#E0A43E] font-semibold">
              {state.actionsRemaining}/{state.maxActionsPerYear} actions left
            </span>
          </>
        }
      />

      {activeSubTab === 'feed' && (
      <>

      {/* Saga Episode & Shipboard Companion Pulse Strip (Collapsible, Starts Collapsed) */}
      {onSelectAction && (
        <CollapsibleSection
          testId="saga-companion-pulse-strip"
          title={sagaHolocron.currentEpisodeTitle}
          subtitle={`${sagaHolocron.sagaHeader} · Cargo ${cargoHold.used}/${cargoHold.capacity}`}
          meta={`${(state.livingCompanions?.roster ?? []).length}/4 Crew`}
          metaAccentClass="text-[#6EE7B7]"
          icon={<Film className="w-4 h-4 text-[var(--theme-accent,#E0A43E)]" aria-hidden="true" />}
          open={openSagaPulse}
          onToggle={() => setOpenSagaPulse((v) => !v)}
          compact
        >
          <div className="datapad-card-body space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSelectAction('living_companions')}
                className="min-h-[44px] px-3 rounded-lg border border-[#263850] bg-[#101A28] text-xs font-semibold text-[#6EE7B7] hover:border-[#6EE7B7] whitespace-nowrap"
              >
                Companions ({(state.livingCompanions?.roster ?? []).length}/4)
              </button>
              <button
                type="button"
                onClick={() => onSelectAction('galactic_exchange')}
                className="min-h-[44px] px-3 rounded-lg border border-[#263850] bg-[#101A28] text-xs font-semibold text-[#E0A43E] hover:border-[#E0A43E] whitespace-nowrap"
              >
                Exchange
              </button>
              <button
                type="button"
                onClick={() => onSelectAction('saga_crawl')}
                className="min-h-[44px] px-3 rounded-lg border border-[#263850] bg-[#101A28] text-xs font-semibold text-[#F4D18C] hover:border-[#F4D18C] whitespace-nowrap"
              >
                Opening Crawl
              </button>
            </div>
            {companionBanter && (
              <p className="text-xs text-[#CBD5E1] leading-relaxed italic border-t border-white/[0.07] pt-2">
                <span className="not-italic font-semibold text-[#E2E8F0]">{companionBanter.companionName}:</span>{' '}
                “{companionBanter.line}”
              </p>
            )}
          </div>
        </CollapsibleSection>
      )}

      {/* Compact Quick-Command & Turn Readiness Strip */}
      {state.alive && (
        <section
          data-testid="mobile-command-strip"
          aria-label="Annual turn command strip"
          className="rounded-xl border border-[#223042] bg-[#0D131B]/95 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="min-w-0 font-mono-tabular text-xs text-[#CBD5E1] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              Actions <strong className="text-[#E0A43E]">{state.actionsRemaining}/{state.maxActionsPerYear}</strong>
            </span>
            <span className="text-[#475569]" aria-hidden="true">·</span>
            <span>{formatGalacticYear(state.currentYear)}</span>
            {eraForecast && !eraForecast.isDivergentTimeline && (
              <>
                <span className="text-[#475569]" aria-hidden="true">·</span>
                <span className={eraForecast.withinWarningWindow ? 'text-[#F4D18C] font-semibold' : 'text-[#94A3B8]'}>
                  Era Shift in {eraForecast.yearsRemaining} yr{eraForecast.yearsRemaining === 1 ? '' : 's'}
                </span>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {(state.activeInjury || state.stats.health < 60) && onMedbayTreat && (
              <button
                type="button"
                disabled={state.actionsRemaining <= 0 || state.credits < 250 || Boolean(state.prison)}
                onClick={onMedbayTreat}
                className="min-h-[44px] flex-1 sm:flex-none px-3 rounded-lg border border-[#A8383B] bg-[#241015] text-xs font-semibold text-[#FFB4B4] hover:border-[#D65A5A] disabled:opacity-40 whitespace-nowrap"
              >
                Treat Injury
              </button>
            )}
            {onSelectTab && (
              <button
                type="button"
                onClick={() => onSelectTab(promoEligible || activeJob ? 'career' : 'life')}
                className={`min-h-[44px] flex-1 sm:flex-none px-3 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                  promoEligible
                    ? 'border-[#4EBA87]/70 bg-[#10241C] text-[#9BEBC5] hover:border-[#6EE7B7]'
                    : 'border-[#2B3B4E] bg-[#131B26] text-[#E2E8F0] hover:border-[#4EA8DE]'
                }`}
              >
                {promoEligible ? 'Check Promotion' : activeJob ? 'Open Jobs' : 'Open Life'}
              </button>
            )}
            <button
              type="button"
              disabled={!canFastForward}
              onClick={onAgeUp}
              data-testid="command-strip-age-up-btn"
              className="min-h-[44px] flex-1 sm:flex-none px-4 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-45 whitespace-nowrap"
            >
              Advance 1 Year
            </button>
          </div>
        </section>
      )}

      {/* Prominent Active Era & Faction Event Card */}
      {state.alive && state.activeTempEvent && (() => {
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
        const borderTone =
          riskDelta >= 2
            ? 'border-[#D65A5A]/55 bg-gradient-to-br from-[#1C1016]/95 via-[#101624]/95 to-[#0B121D]/95'
            : fastTrack || meritDelta > 0
              ? 'border-[#38BDF8]/55 bg-gradient-to-br from-[#0D1E30]/95 via-[#0F1826]/95 to-[#0B121D]/95'
              : 'border-[#E0A43E]/45 bg-gradient-to-br from-[#19160F]/95 via-[#101723]/95 to-[#0B121D]/95';

        return (
          <section
            data-testid="chronicle-era-faction-event-card"
            aria-label="Active era and faction event"
            className={`rounded-2xl border p-4 space-y-3 shadow-[0_6px_24px_rgba(0,0,0,0.28)] ${borderTone}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold text-[#7DD3FC]">
                  <Radio className="w-3.5 h-3.5 shrink-0 text-[#E0A43E]" aria-hidden="true" />
                  <span>
                    {isFactionEvent
                      ? `Faction Dispatch · ${activeFaction?.shortName ?? state.factionId}`
                      : `Era Event · ${era?.shortName ?? era?.name ?? state.eraId}`}
                  </span>
                  <span className="text-[#475569]" aria-hidden="true">·</span>
                  <span className="text-[#CBD5E1]">
                    {activeEvt.yearsRemaining} yr{activeEvt.yearsRemaining === 1 ? '' : 's'} left
                  </span>
                </div>
                <h3 className="font-display text-lg sm:text-xl font-bold tracking-wide text-white leading-snug">
                  {activeEvt.title}
                </h3>
              </div>
              {promoEligible && onSelectTab && (
                <button
                  type="button"
                  onClick={() => onSelectTab('career')}
                  data-testid="chronicle-event-promotion-btn"
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#4EBA87]/70 bg-[#10241C] px-3 text-xs font-semibold text-[#9BEBC5] hover:border-[#6EE7B7] whitespace-nowrap shrink-0"
                >
                  <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Review Promotion</span>
                </button>
              )}
            </div>

            <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
              {activeEvt.description}
            </p>

            <div
              data-testid="chronicle-era-faction-event-effects"
              className="border-t border-white/[0.08] pt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono-tabular text-[11px]"
            >
              {creditsDelta !== 0 && (
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    creditsDelta > 0 ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
                  }`}
                >
                  <Coins className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Credits {creditsDelta > 0 ? '+' : ''}
                    {creditsDelta.toLocaleString()} cr
                  </span>
                </span>
              )}
              {meritDelta !== 0 && (
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    meritDelta > 0 ? 'text-[#7DD3FC]' : 'text-[#FCA5A5]'
                  }`}
                >
                  <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Promotion Merit {meritDelta > 0 ? '+' : ''}
                    {meritDelta}
                  </span>
                </span>
              )}
              {fastTrack && (
                <span className="inline-flex items-center gap-1 font-semibold text-[#F4D18C]">
                  <FastForward className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Promotion Fast-Track Active</span>
                </span>
              )}
              {riskDelta !== 0 && (
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    riskDelta > 0 ? 'text-[#FCA5A5]' : 'text-[#6EE7B7]'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Risk {riskDelta > 0 ? `+${riskDelta} Elevated` : `${riskDelta} Reduced`}
                    {heatDelta !== 0 ? ` (Heat ${heatDelta > 0 ? `+${heatDelta}` : heatDelta})` : ''}
                  </span>
                </span>
              )}
              {salaryPct !== 0 && (
                <span className={salaryPct > 0 ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'}>
                  Salary {salaryPct > 0 ? `+${salaryPct}%` : `${salaryPct}%`}
                </span>
              )}
              {statEntries.length > 0 && (
                <span className="text-[#CBD5E1]">
                  {statEntries
                    .map(([k, v]) => `${(v as number) > 0 ? '+' : ''}${v} ${statLabels[k] ?? k.toUpperCase()}`)
                    .join(' · ')}
                </span>
              )}
              {creditsDelta === 0 &&
                meritDelta === 0 &&
                !fastTrack &&
                riskDelta === 0 &&
                salaryPct === 0 &&
                statEntries.length === 0 && (
                  <span className="text-[#9FB0C3]">
                    {formatTempEraEventEffectSummary(
                      activeEvt.appliedStatDeltas,
                      activeEvt.tempSalaryDeltaPct,
                      activeEvt.yearsRemaining
                    )}
                  </span>
                )}
            </div>
          </section>
        );
      })()}

      {/* Interactive 6-Step Holocron Tutorial Coach (docked when active) */}
      {state.alive && onOpenGuideModal && (
        <TutorialCoachStrip
          state={state}
          onSelectTab={onSelectTab}
          onAgeUp={onAgeUp}
          onOpenStoryEngine={onSelectAction ? () => onSelectAction('story_engine') : undefined}
          onOpenGuideModal={onOpenGuideModal}
        />
      )}

      {/* Smart Year-End Digest Strip */}
      {state.alive && state.sagaExpansion?.lastYearDigest && (
        <section
          data-testid="year-end-digest-strip"
          aria-label="Previous year digest"
          className="rounded-xl border border-[#243449] bg-[#0B121C]/95 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular"
        >
          <span className="font-semibold text-[#E0A43E] whitespace-nowrap">
            Year {formatGalacticYear(state.sagaExpansion.lastYearDigest.year)} Digest
          </span>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#CBD5E1]">
            <span
              className={
                state.sagaExpansion.lastYearDigest.creditDelta >= 0
                  ? 'text-[#67D69F]'
                  : 'text-[#FCA5A5]'
              }
            >
              {state.sagaExpansion.lastYearDigest.creditDelta >= 0 ? '+' : ''}
              {state.sagaExpansion.lastYearDigest.creditDelta.toLocaleString()} cr
            </span>
            {state.sagaExpansion.lastYearDigest.turfDividends > 0 && (
              <span className="text-[#FDE68A]">
                Turf +{state.sagaExpansion.lastYearDigest.turfDividends.toLocaleString()} cr
              </span>
            )}
            {state.sagaExpansion.lastYearDigest.healedTroopers > 0 && (
              <span className="text-[#7DD3FC]">
                Med-Bay Cleared: {state.sagaExpansion.lastYearDigest.healedTroopers} trooper
                {state.sagaExpansion.lastYearDigest.healedTroopers === 1 ? '' : 's'}
              </span>
            )}
            <span className="text-[#94A3B8]">
              {state.sagaExpansion.lastYearDigest.headline}
            </span>
          </div>
        </section>
      )}

      {/* Active Conquest, Heist & Multi-Year Saga Tracker */}
      {state.alive &&
        onSelectAction &&
        (state.sagaExpansion?.activeConquest ||
          state.sagaExpansion?.underworldEmpire?.activeHeist ||
          (state.sagaExpansion?.activeSagas?.length ?? 0) > 0) && (
          <section
            data-testid="active-operations-tracker"
            className="rounded-xl border border-[#38BDF8]/35 bg-gradient-to-r from-[#0E1B2B]/95 to-[#121626]/95 p-3.5 space-y-2"
          >
            <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#7DD3FC]">
              Active Operations &amp; Sagas
            </div>
            <div className="flex flex-col sm:flex-row flex-wrap gap-2">
              {state.sagaExpansion?.activeConquest && (
                <button
                  type="button"
                  onClick={() => onSelectAction('planetary_conquest')}
                  className="min-h-[44px] flex-1 rounded-lg border border-[#38BDF8]/45 bg-[#0A1420] hover:border-[#38BDF8] px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="min-w-0">
                    <span className="block text-[11px] font-bold text-white truncate">
                      Conquest: {state.sagaExpansion.activeConquest.planetName}
                    </span>
                    <span className="block font-mono-tabular text-[10px] text-[#7DD3FC]">
                      {state.sagaExpansion.activeConquest.stage === 'orbital_blockade'
                        ? 'Stage 1: Space RTS Blockade'
                        : 'Stage 2: XCOM 2 Ground Assault'}
                    </span>
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-[#7DD3FC] shrink-0" aria-hidden="true" />
                </button>
              )}
              {state.sagaExpansion?.underworldEmpire?.activeHeist && (
                <button
                  type="button"
                  onClick={() => onSelectAction('underworld_heists')}
                  className="min-h-[44px] flex-1 rounded-lg border border-[#F59E0B]/45 bg-[#19120A] hover:border-[#F59E0B] px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="min-w-0">
                    <span className="block text-[11px] font-bold text-white truncate">
                      Heist: {state.sagaExpansion.underworldEmpire.activeHeist.title}
                    </span>
                    <span className="block font-mono-tabular text-[10px] text-[#FDE68A]">
                      Phase {Math.max(1, state.sagaExpansion.underworldEmpire.activeHeist.currentPhase)}/3 ·{' '}
                      {state.sagaExpansion.underworldEmpire.activeHeist.alarmRaised
                        ? 'Alarm Tripped!'
                        : state.sagaExpansion.underworldEmpire.activeHeist.approach.toUpperCase()}
                    </span>
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-[#FDE68A] shrink-0" aria-hidden="true" />
                </button>
              )}
              {state.sagaExpansion?.activeSagas?.[0] && (
                <button
                  type="button"
                  onClick={() => onSelectAction('personal_stories')}
                  className="min-h-[44px] flex-1 rounded-lg border border-[#A78BFA]/45 bg-[#141024] hover:border-[#A78BFA] px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="min-w-0">
                    <span className="block text-[11px] font-bold text-white truncate">
                      Saga:{' '}
                      {SAGA_EXPANSION_CATALOG.multiYearSagas.find(
                        (s) => s.id === state.sagaExpansion?.activeSagas?.[0]?.sagaId
                      )?.title ?? state.sagaExpansion.activeSagas[0].title}
                    </span>
                    <span className="block font-mono-tabular text-[10px] text-[#C4B5FD]">
                      Chapter {state.sagaExpansion.activeSagas[0].currentChapter}/3
                    </span>
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-[#C4B5FD] shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>
          </section>
        )}

      {/* Ages 0-16 Interactive Childhood & Coming-of-Age Playground */}
      {state.alive && state.age <= 16 && (
        <YouthHubCard
          state={state}
          onCommitExpansionState={onCommitExpansionState}
          open={openYouthHub}
          onToggle={() => setOpenYouthHub((v) => !v)}
        />
      )}

      {/* Living Story Engine: Storyteller Director, Stress & Active Clocks Strip (Collapsible) */}
      {state.alive && (
        <CollapsibleSection
          testId="story-director-clocks-strip"
          title="Storyteller & Countdown Clocks"
          subtitle={`${storyDirector.name} · ${storyEngine.pacingPhase.toUpperCase()} · Tension ${storyEngine.dramaticTension}/100`}
          meta={`Stress ${storyEngine.stress}/100${activeClocks.length > 0 ? ` · ${activeClocks.length} Clocks` : ''}`}
          metaAccentClass={
            stressInfo.level === 'critical'
              ? 'text-[#FCA5A5]'
              : stressInfo.level === 'strained'
                ? 'text-[#FDE68A]'
                : 'text-[#CBD5E1]'
          }
          icon={<Zap className="w-4 h-4 text-[var(--theme-accent,#E0A43E)]" aria-hidden="true" />}
          open={openStoryDirector}
          onToggle={() => setOpenStoryDirector((v) => !v)}
          compact
        >
          <div className="datapad-card-body space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <div className="font-mono-tabular text-[11px] font-semibold text-[#E0A43E] truncate">
                  {storyDirector.name} · {storyEngine.pacingPhase.toUpperCase()} · Tension {storyEngine.dramaticTension}/100
                </div>
                <div className="font-mono-tabular text-[11px] text-[#94A3B8] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>
                    Traits:{' '}
                    <strong className="text-[#E6EDF5]">
                      {storyEngine.traits
                        .map((id) => getPersonalityTrait(id)?.name ?? id)
                        .join(' · ')}
                    </strong>
                  </span>
                  {activeSchemeCount > 0 && (
                    <>
                      <span className="text-[#475569]" aria-hidden="true">·</span>
                      <span className="text-[#7DD3FC]">
                        {activeSchemeCount} NPC Scheme{activeSchemeCount === 1 ? '' : 's'}
                      </span>
                    </>
                  )}
                </div>
              </div>
              {onSelectAction && (
                <button
                  type="button"
                  data-testid="open-story-engine-strip-btn"
                  onClick={() => onSelectAction('story_engine')}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#354962] bg-[#131F2E] px-3 text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] hover:text-white whitespace-nowrap shrink-0"
                >
                  <span>Open Story Engine</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Stress Meter */}
            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 font-mono-tabular text-[11px]">
                <span className="text-[#94A3B8]">Psychological Stress</span>
                <span
                  className={
                    stressInfo.level === 'critical'
                      ? 'text-[#FCA5A5] font-semibold'
                      : stressInfo.level === 'strained'
                        ? 'text-[#FDE68A] font-semibold'
                        : 'text-[#CBD5E1]'
                  }
                >
                  {storyEngine.stress}/100 · {stressInfo.label}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#192434] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(3, storyEngine.stress))}%`,
                    background:
                      storyEngine.stress >= 80
                        ? '#F87171'
                        : storyEngine.stress >= 55
                          ? '#E0A43E'
                          : '#4EBA87',
                  }}
                />
              </div>
            </div>

            {/* Up to 3 Active Countdown Clocks with 1-tap Act/Defuse */}
            {activeClocks.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                {activeClocks.map((clock) => {
                  const isThreat = clock.kind === 'threat';
                  const pct = Math.min(100, Math.round((clock.segments / Math.max(1, clock.maxSegments)) * 100));
                  return (
                    <div
                      key={clock.id}
                      className="rounded-lg border border-[#223144] bg-[#0A1018] p-2.5 flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex items-baseline justify-between gap-1 font-mono-tabular text-[10px]">
                          <span className={isThreat ? 'text-[#FCA5A5] font-semibold' : 'text-[#7DD3FC] font-semibold'}>
                            {isThreat ? 'Threat' : 'Opportunity'}
                          </span>
                          <span className="text-white font-bold">
                            {clock.segments}/{clock.maxSegments}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-white leading-tight line-clamp-1">
                          {clock.title}
                        </div>
                        <div className="h-1 w-full rounded-full bg-[#192434] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              background: isThreat ? '#F87171' : '#38BDF8',
                            }}
                          />
                        </div>
                      </div>
                      {onCommitExpansionState && (
                        <button
                          type="button"
                          disabled={Boolean(state.prison) || state.actionsRemaining <= 0}
                          onClick={() => {
                            const res = actOnCountdownClock(state, clock.id);
                            if (res.success) {
                              onCommitExpansionState(res.state, res.message, 'confirm');
                            }
                          }}
                          className="min-h-[36px] w-full rounded-md border border-[#2C3F57] bg-[#132030] px-2 text-[11px] font-semibold text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#F4D18C] disabled:opacity-40 whitespace-nowrap"
                        >
                          {isThreat ? 'Defuse (-1)' : 'Advance (+1)'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </CollapsibleSection>
      )}

      {/* Living in the Galaxy: Planetary Almanac & Interactive Annual Slice-of-Life Scene */}
      {state.alive && (
        <PlanetaryLivingAlmanacCard
          state={state}
          catalog={catalog}
          onCommitExpansionState={onCommitExpansionState}
          onOpenDailyLife={onSelectTab ? () => onSelectTab('life') : undefined}
          open={openAlmanac}
          onToggle={() => setOpenAlmanac((v) => !v)}
        />
      )}

      {/* Living Frontier: Net-Worth Sparkline & Holocron Legacy Poster Access */}
      {onOpenLegacyPoster && (
        <NetWorthSparklineCard
          state={state}
          onOpenLegacyPoster={onOpenLegacyPoster}
          open={openNetWorth}
          onToggle={() => setOpenNetWorth((v) => !v)}
        />
      )}

      {/* Galactic Horizon Forecast (when within 5 years of an era shift or divergent timeline active) */}
      {state.alive && eraForecast && (eraForecast.withinWarningWindow || eraForecast.isDivergentTimeline) && (
        <CollapsibleSection
          testId="era-horizon-forecast"
          title={eraForecast.isDivergentTimeline ? eraForecast.currentEraName : eraForecast.transitionTitle}
          subtitle={
            eraForecast.isDivergentTimeline
              ? `Divergent Timeline Active · ${eraForecast.currentEraName}`
              : `Approaching Era Shift · ${formatGalacticYear(eraForecast.triggerYear)}`
          }
          meta={
            eraForecast.isDivergentTimeline
              ? 'Divergent'
              : `${eraForecast.yearsRemaining} yr${eraForecast.yearsRemaining === 1 ? '' : 's'} left`
          }
          metaAccentClass={eraForecast.isDivergentTimeline ? 'text-[#38BDF8]' : 'text-[#E0A43E]'}
          icon={<Compass className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />}
          open={openEraForecast}
          onToggle={() => setOpenEraForecast((v) => !v)}
          compact
        >
          <div className="datapad-card-body space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-[#E2E8F0] flex-1 min-w-0">
                {eraForecast.factionTransitionSummary}
              </div>
              {onSelectTab && (
                <button
                  type="button"
                  onClick={() => onSelectTab('career')}
                  className="min-h-[44px] px-3 rounded-lg border border-[#38BDF8]/50 bg-[#0F2233] text-xs font-semibold text-[#7DD3FC] hover:bg-[#16314A] whitespace-nowrap shrink-0"
                >
                  Open Jobs
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono-tabular text-[11px]">
              <div className="rounded-lg border border-white/10 bg-black/25 px-3 py-2">
                <span className={eraForecast.canPreserveFaction ? 'text-[#4EBA87] font-semibold' : 'text-[#F4A6A6] font-semibold'}>
                  Faction Survival (Tier 6+):
                </span>{' '}
                <span className="text-[#CBD5E1]">{eraForecast.survivalReadinessLabel}</span>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/25 px-3 py-2">
                <span className={eraForecast.canClaimSupremeThrone ? 'text-[#38BDF8] font-semibold' : 'text-[#F4D18C] font-semibold'}>
                  Supreme Throne (Tier 12+):
                </span>{' '}
                <span className="text-[#CBD5E1]">{eraForecast.throneReadinessLabel}</span>
              </div>
            </div>
            <p className="text-xs text-[#9FB0C3] leading-snug">
              {eraForecast.recommendedStep}
            </p>
          </div>
        </CollapsibleSection>
      )}

      {/* Turn Advisor Tactical Recommendation */}
      {advisor && (
        <div
          data-testid="turn-advisor-banner"
          className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${ADVISOR_TONE_STYLES[advisor.tone]}`}
        >
          <div className="min-w-0 space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Tip: {advisor.title}</span>
            </div>
            <p className="text-xs opacity-90 leading-snug">{advisor.detail}</p>
          </div>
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
              className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded-lg border border-current/30 bg-black/25 px-3 text-xs font-semibold hover:bg-black/40 whitespace-nowrap shrink-0"
            >
              <span>
                {advisor.targetAction === 'story_engine'
                  ? 'Open Story Engine'
                  : advisor.targetAction === 'planetary_conquest'
                    ? 'Open War Room'
                    : advisor.targetAction === 'underworld_heists'
                      ? 'Open Heist Board'
                      : advisor.targetAction === 'personal_stories'
                        ? 'Continue Saga'
                        : advisor.targetAction === 'force_mando_paths'
                          ? 'Open Path'
                          : `Go to ${
                            advisor.targetTab === 'chronicle'
                              ? 'Story'
                              : advisor.targetTab === 'career'
                                ? 'Jobs'
                                : advisor.targetTab === 'activities'
                                  ? 'Actions'
                                  : advisor.targetTab === 'factions'
                                    ? 'Galaxy'
                                    : 'Life'
                          }`}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      )}

      {/* Year-at-a-Glance Quick Pulse Navigation Strip (Collapsible) */}
      {onSelectTab && state.alive && (
        <CollapsibleSection
          testId="chronicle-quick-pulse"
          title="Status Shortcuts"
          subtitle={`${activeJob ? activeJob.title : state.retirement ? 'Retired' : state.age < ADULT_AGE ? 'Youth' : 'No Job'} · ${planet?.name ?? state.homeworld} · ${activeFaction?.shortName ?? state.factionId}`}
          meta={promoEligible ? 'PROMO READY' : state.activeInjury ? 'INJURED' : housing.name}
          metaAccentClass={promoEligible ? 'text-[#6EE7B7]' : state.activeInjury ? 'text-[#F07171]' : 'text-[#9FB0C3]'}
          icon={<Compass className="w-4 h-4 text-[#56CCF2]" aria-hidden="true" />}
          open={openQuickPulse}
          onToggle={() => setOpenQuickPulse((v) => !v)}
          compact
        >
        <div className="datapad-card-body grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => onSelectTab('career')}
            className={`text-left rounded-xl border p-2.5 transition-all ${
              promoEligible
                ? 'border-[#4EBA87]/70 bg-gradient-to-br from-[#10281F]/90 to-[#0C1717]/90 hover:border-[#6EE7B7]'
                : 'holo-glass border-white/10 hover:border-[#56CCF2]/60'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-[10px] uppercase tracking-wider text-[#8A9BB0]">
              <span className="inline-flex items-center gap-1">
                <Briefcase className="w-3 h-3 text-[#56CCF2]" aria-hidden="true" />
                Job
              </span>
              {promoEligible && <span className="font-bold text-[#6EE7B7]">PROMO</span>}
            </div>
            <div className="mt-1 text-xs font-semibold text-white truncate">
              {activeJob ? activeJob.title : state.retirement ? 'Retired' : state.age < ADULT_AGE ? 'Youth' : 'No Job'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('activities')}
            className="text-left rounded-xl border holo-glass border-white/10 hover:border-[#E0A43E]/60 p-2.5 transition-all"
          >
            <div className="flex items-center justify-between gap-1 text-[10px] uppercase tracking-wider text-[#8A9BB0]">
              <span className="inline-flex items-center gap-1">
                <Compass className="w-3 h-3 text-[#E0A43E]" aria-hidden="true" />
                Planet
              </span>
              <span className="font-mono-tabular text-[#9FB0C3]">{planet?.region?.split(' ')[0] ?? 'Rim'}</span>
            </div>
            <div className="mt-1 text-xs font-semibold text-white truncate">
              {planet?.name ?? state.homeworld}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('factions')}
            className="text-left rounded-xl border holo-glass border-white/10 hover:border-[#E07A3E]/60 p-2.5 transition-all"
          >
            <div className="flex items-center justify-between gap-1 text-[10px] uppercase tracking-wider text-[#8A9BB0]">
              <span className="inline-flex items-center gap-1">
                <Shield className="w-3 h-3 text-[#E07A3E]" aria-hidden="true" />
                Faction
              </span>
              <span className="font-mono-tabular text-[#E0A43E]">
                {state.factionRep[state.factionId] ?? 0}
              </span>
            </div>
            <div className="mt-1 text-xs font-semibold text-white truncate">
              {activeFaction?.shortName ?? state.factionId}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('life')}
            className={`text-left rounded-xl border p-2.5 transition-all ${
              state.activeInjury
                ? 'border-[#D65A5A]/70 bg-gradient-to-br from-[#291217]/90 to-[#160D12]/90 hover:border-[#F07171]'
                : 'holo-glass border-white/10 hover:border-[#4EBA87]/60'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-[10px] uppercase tracking-wider text-[#8A9BB0]">
              <span className="inline-flex items-center gap-1">
                <Home className="w-3 h-3 text-[#4EBA87]" aria-hidden="true" />
                {state.activeInjury ? 'Health' : state.age < ADULT_AGE ? 'School' : 'Home'}
              </span>
              {state.activeInjury && <span className="font-bold text-[#F07171]">INJURED</span>}
            </div>
            <div className="mt-1 text-xs font-semibold text-white truncate">
              {state.activeInjury
                ? state.activeInjury.name
                : state.age < ADULT_AGE
                  ? youthTrack?.name ?? 'Pick Focus'
                  : housing.name}
            </div>
          </button>
        </div>
        </CollapsibleSection>
      )}

      {/* Yearly Galactic Opportunity Micro-Encounter */}
      {yearlyOpportunity && onResolveOpportunity && (
        <section
          data-testid="yearly-galactic-opportunity"
          className="relative overflow-hidden rounded-2xl border border-[#E0A43E]/40 holo-glass p-4 space-y-3"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-16 opacity-60"
            style={{
              background:
                'radial-gradient(ellipse 80% 100% at 15% 0%, rgba(224,164,62,0.18), transparent 72%)',
            }}
          />
          <div className="relative flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 min-w-0">
              <Zap className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#E0A43E]">
                  Local Sector Opportunity · {yearlyOpportunity.locationLabel}
                </div>
                <h3 className="text-sm font-bold text-white leading-snug">
                  {yearlyOpportunity.title}
                </h3>
              </div>
            </div>
            <span className="font-mono-tabular text-[10px] text-[#9FB0C3]">
              1 Action · {formatGalacticYear(state.currentYear)}
            </span>
          </div>
          <p className="relative text-xs text-[#CBD5E1] leading-relaxed">
            {yearlyOpportunity.prompt}
          </p>
          <div className="relative grid grid-cols-1 sm:grid-cols-2 gap-2">
            {yearlyOpportunity.choices.map((choice) => {
              const cantAfford = (choice.costCredits ?? 0) > state.credits;
              const disabled = state.actionsRemaining <= 0 || cantAfford;
              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onResolveOpportunity(yearlyOpportunity.id, choice.id)}
                  data-testid={`opportunity-choice-${choice.id}`}
                  className="text-left min-h-[48px] rounded-xl border border-white/10 bg-[#0B111A]/80 hover:border-[#E0A43E]/75 hover:bg-[#131D2B]/90 px-3 py-2.5 transition-all disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <div className="text-xs font-semibold text-white">{choice.label}</div>
                  <div className="mt-0.5 font-mono-tabular text-[10px] text-[#E0A43E]">
                    {choice.tag}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Holo-Net News Feed: Collapsible, starts collapsed */}
      <HoloNetNewsFeed
        state={state}
        catalog={catalog}
        onOpenLoreInCodex={handleJumpToCodex}
        open={openHoloNet}
        onToggle={() => setOpenHoloNet((v) => !v)}
      />

      {/* Category Controls Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="font-mono-tabular text-xs text-[#9FB0C3]">
          {era?.name ?? state.eraId} · {formatGalacticYear(state.currentYear)} · {state.actionsRemaining}/{state.maxActionsPerYear} actions left
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="chronicle-download-txt-btn"
            onClick={handleDownloadFeedStory}
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-[#E0A43E]/55 bg-[#1B1710]/90 px-3 text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] whitespace-nowrap transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download Story (.txt)</span>
          </button>
          {onFastForward && (
            <button
              type="button"
              disabled={!canFastForward}
              onClick={() => onFastForward(5)}
              data-testid="mobile-fast-forward-5-btn"
              className="lg:hidden min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-[#E0A43E]/45 bg-[#1B1710]/85 px-3 text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
            >
              <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Skip +5 Yrs</span>
            </button>
          )}
          <button
            type="button"
            data-testid="chronicle-toggle-all-btn"
            onClick={() => setAll(!allExpanded)}
            className="min-h-[36px] rounded-lg border border-white/10 bg-[#101722]/85 px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[var(--theme-accent,#E0A43E)] hover:text-white whitespace-nowrap transition-colors"
          >
            {allExpanded ? 'Collapse Others' : 'Expand All'}
          </button>
        </div>
      </div>
      {storyDownloadResult && (
        <div
          data-testid="chronicle-download-status"
          className="rounded-xl border border-[#2B435E] bg-[#0F1B2B] px-3.5 py-2.5 text-xs text-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
        >
          <span className="leading-relaxed break-words sm:flex-1">{storyDownloadResult.locationHint}</span>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyFeedStory}
              className="min-h-[36px] px-2.5 rounded-lg border border-[#2B435E] bg-[#101824] text-[11px] font-semibold text-[#E2E8F0] hover:border-[#E0A43E] inline-flex items-center gap-1"
            >
              {copiedFeedTxt ? <Check className="w-3 h-3 text-[#6EE7B7]" aria-hidden="true" /> : <Copy className="w-3 h-3 text-[#E0A43E]" aria-hidden="true" />}
              <span>{copiedFeedTxt ? 'Copied' : 'Copy (.txt)'}</span>
            </button>
            {canShareTextFile() && (
              <button
                type="button"
                onClick={handleShareFeedStory}
                className="min-h-[36px] px-2.5 rounded-lg border border-[#38BDF8]/50 bg-[#0F2030] text-[11px] font-semibold text-[#9ED8FF] inline-flex items-center gap-1"
              >
                <Share2 className="w-3 h-3" aria-hidden="true" />
                <span>Share / Save As</span>
              </button>
            )}
            <a
              href={storyDownloadResult.dataUrl}
              download={storyDownloadResult.filename}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] px-2.5 rounded-lg border border-[#E0A43E]/55 bg-[#1B1710] text-[11px] font-semibold text-[#F4D18C] hover:border-[#E0A43E] inline-flex items-center gap-1"
            >
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
              <span>Save in New Tab</span>
            </a>
            <button
              type="button"
              onClick={() => setStoryDownloadResult(null)}
              aria-label="Dismiss download notice"
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* 1. Life Chronicle Log Feed */}
      <CollapsibleSection
        id="chronicle-log"
        testId="chronicle-log-section"
        title="Life Chronicle"
        subtitle={`${era?.name ?? state.eraId} · ${formatGalacticYear(state.currentYear)}`}
        meta={`${filteredEntries.length}/${state.chronicle.length} Entries`}
        icon={<ScrollText className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
        open={openLog}
        onToggle={() => setOpenLog((v) => !v)}
      >
        {state.familyPrologue && (
          <div
            data-testid="chronicle-family-prologue"
            className="px-4 sm:px-5 py-2.5 border-b border-white/[0.07] bg-[#0B121C]/80 text-xs text-[#C5D1DF] leading-relaxed"
          >
            <span className="font-semibold text-[#E0A43E] mr-1.5">Family Roots:</span>
            {state.familyPrologue}
          </div>
        )}
        <div className="px-4 sm:px-5 py-2.5 border-b border-white/[0.07] bg-[#090E16]/75 flex flex-wrap gap-1.5">
          {CHRONICLE_FILTERS.map((f) => {
            const active = logFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setLogFilter(f.id)}
                data-testid={`chronicle-filter-${f.id}`}
                className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-b from-[#F0C468] to-[#D6942B] text-[#0B0F14] shadow-[0_2px_10px_rgba(224,164,62,0.28)]'
                    : 'border border-white/10 bg-[#101722]/80 text-[#9FB0C3] hover:text-white hover:border-white/20'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
        <div className="divide-y divide-white/[0.06]">
          {visibleEntries.length === 0 ? (
            <p className="px-4 sm:px-5 py-6 text-xs text-[#7B8BA0]">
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
                  className={`relative px-4 sm:px-5 py-3.5 transition-colors ${
                    isGalacticMilestone
                      ? 'bg-gradient-to-r from-[#2A1217]/75 via-[#18121B]/55 to-transparent'
                      : isCharacterEvent
                        ? 'bg-gradient-to-r from-[#131F33]/75 via-[#101826]/45 to-transparent'
                        : isLatest
                          ? 'bg-white/[0.025]'
                          : ''
                  }`}
                >
                  <div className="flex gap-3">
                    {/* Subtle editorial timeline spine */}
                    <div className="hidden sm:flex flex-col items-center pt-1 shrink-0" aria-hidden="true">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isGalacticMilestone
                            ? 'bg-[#F87171] shadow-[0_0_8px_rgba(248,113,113,0.65)]'
                            : isCharacterEvent
                              ? 'bg-[#C4B5FD] shadow-[0_0_8px_rgba(196,181,253,0.55)]'
                              : isLatest
                                ? 'bg-[#E0A43E] shadow-[0_0_8px_rgba(224,164,62,0.6)]'
                                : 'bg-[#3B4C63]'
                        }`}
                      />
                      <span className="mt-1.5 flex-1 w-px bg-white/[0.08]" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h4 className="text-sm font-semibold text-[#F5F8FC] inline-flex items-center gap-1.5">
                          {isGalacticMilestone && (
                            <Globe2 className="w-3.5 h-3.5 text-[#F87171] shrink-0" aria-hidden="true" />
                          )}
                          {isCharacterEvent && (
                            <Zap className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" aria-hidden="true" />
                          )}
                          <span>{entry.title}</span>
                        </h4>
                        <span className="font-mono-tabular text-[11px] text-[#8A9BB0] whitespace-nowrap">
                          {formatGalacticYear(entry.year)} · Age {entry.age} ·{' '}
                          <span className={`font-medium ${ENTRY_ACCENT[entry.type]}`}>
                            {ENTRY_KIND_LABEL[entry.type]}
                          </span>
                        </span>
                      </div>
                      <p className="text-sm text-[#BFD0E0] leading-relaxed">{entry.body}</p>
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
                            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#56CCF2] hover:text-[#93E2FB] transition-colors"
                          >
                            <BookOpen className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>Archive Note: {archiveMatch.title}</span>
                            {noteExpanded ? (
                              <ChevronUp className="w-3 h-3 shrink-0" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-3 h-3 shrink-0" aria-hidden="true" />
                            )}
                          </button>
                          {noteExpanded && (
                            <div className="mt-2 rounded-xl border border-white/10 bg-[#080E16]/90 p-3 space-y-1.5 text-xs">
                              <div className="font-mono-tabular text-[11px] text-[#56CCF2]">
                                {archiveMatch.subtitle}
                              </div>
                              <p className="text-[#CBD5E1] leading-relaxed">{archiveMatch.body}</p>
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                {archiveMatch.keyFigures.length > 0 ? (
                                  <span className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                                    Key Figures:{' '}
                                    <span className="text-[#E0A43E]">
                                      {archiveMatch.keyFigures.join(' · ')}
                                    </span>
                                  </span>
                                ) : (
                                  <span />
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleJumpToCodex(archiveMatch.id)}
                                  className="font-mono-tabular text-[11px] font-semibold text-[#56CCF2] hover:text-white underline underline-offset-2 whitespace-nowrap"
                                >
                                  View in Codex
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
          {filteredEntries.length > 35 && (
            <div className="px-4 sm:px-5 py-3 bg-[#090E16]/60 flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-[11px] text-[#8A9BB0]">
                Showing {visibleEntries.length} of {filteredEntries.length} entries
              </span>
              <button
                type="button"
                onClick={() => setShowAllChronicleEntries((v) => !v)}
                className="min-h-[32px] rounded-lg border border-white/10 bg-[#101722] px-3 text-xs font-semibold text-[#E0A43E] hover:border-[#E0A43E]/60"
              >
                {showAllChronicleEntries
                  ? 'Show Recent 35'
                  : `Show All (${filteredEntries.length})`}
              </button>
            </div>
          )}
        </div>
      </CollapsibleSection>
      </>
      )}

      {activeSubTab === 'saga_crawl' && (
        <div id="story-saga-holocron" className="space-y-4">
          <Suspense
            fallback={
              <div className="holo-glass rounded-xl border border-white/10 p-6 text-center text-xs text-[#94A3B8]">
                Loading Saga Holocron…
              </div>
            }
          >
            <SagaHolocronView inline state={state} catalog={catalog} />
          </Suspense>
        </div>
      )}

      {/* 2. Era, Sector & Species Heritage Lore Briefing */}
      {activeSubTab === 'lore_codex' && (
      <div className="space-y-4">
      <CollapsibleSection
        id="era-world-briefing"
        testId="era-briefing-section"
        title="Era & Sector Lore Briefing"
        subtitle={`${era?.name ?? state.eraId} · Stationed on ${planet?.name ?? state.homeworld}`}
        meta={era?.currencyName ?? 'Holocron'}
        metaAccentClass="text-[#4EBA87]"
        icon={<Compass className="w-5 h-5 text-[#4EBA87]" aria-hidden="true" />}
        open={openEraBriefing}
        onToggle={() => setOpenEraBriefing((v) => !v)}
      >
        <div className="p-4 sm:p-5 space-y-4">
          {era && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#E0A43E]">
                {era.name} ({formatGalacticYear(era.startYear)} – {formatGalacticYear(era.endYear)})
              </div>
              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">{era.summary}</p>
              {eraMainLore && (
                <p className="text-xs text-[#9FB0C3] leading-relaxed pt-1">{eraMainLore.body}</p>
              )}
            </div>
          )}

          {eraBattleLore.length > 0 && (
            <div className="border-t border-[#1E2937] pt-3.5 space-y-2.5">
              <div className="text-xs font-semibold text-[#F4D18C]">
                Defining Battles &amp; Crises of the Era
              </div>
              <div className="space-y-2.5">
                {eraBattleLore.map((battle) => (
                  <div key={battle.id} className="space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-white">{battle.title}</span>
                      <button
                        type="button"
                        onClick={() => handleJumpToCodex(battle.id)}
                        className="font-mono-tabular text-[11px] text-[#4EA8DE] hover:text-white underline underline-offset-2 whitespace-nowrap"
                      >
                        Full Dossier
                      </button>
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                      {battle.subtitle}
                    </div>
                    <p className="text-xs text-[#A5B4C6] leading-relaxed">{battle.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {planet && (
            <div className="border-t border-[#1E2937] pt-3.5 space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#4EA8DE]">
                  Current World: {planet.name} ({planet.region})
                </span>
                <span className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                  Living {planet.cost_of_living.toLocaleString()} cr/yr · Crime {planet.crime_rate}%
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">{planet.description}</p>
              {planetLore[0] && (
                <>
                  <p className="text-xs text-[#9FB0C3] leading-relaxed pt-1">{planetLore[0].body}</p>
                  {planetLore[0].keyFigures.length > 0 && (
                    <div className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                      Notable Figures &amp; Landmarks:{' '}
                      <span className="text-[#E0A43E]">{planetLore[0].keyFigures.join(' · ')}</span>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {speciesLore[0] && (
            <div
              data-testid="era-briefing-species-lore"
              className="border-t border-[#1E2937] pt-3.5 space-y-1.5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#4EBA87]">
                  Species Heritage: {speciesLore[0].title}
                </span>
                <button
                  type="button"
                  onClick={() => handleJumpToCodex(speciesLore[0].id)}
                  className="font-mono-tabular text-[11px] text-[#4EA8DE] hover:text-white underline underline-offset-2 whitespace-nowrap"
                >
                  Open in Codex
                </button>
              </div>
              <div className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                {speciesLore[0].subtitle}
              </div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">{speciesLore[0].body}</p>
            </div>
          )}
        </div>
      </CollapsibleSection>

      {/* 3. Full Galactic Codex Lore Archive */}
      <Suspense
        fallback={
          <div className="holo-glass rounded-xl border border-white/10 p-5 text-center text-xs text-[#94A3B8]">
            Loading Galactic Codex…
          </div>
        }
      >
        <LoreCodexSection
          state={state}
          catalog={catalog}
          open={openCodex}
          onToggle={() => setOpenCodex((v) => !v)}
          focusedLoreId={activeFocusedLoreId}
          focusSignal={activeFocusSignal}
          onTravelPlanet={onTravelPlanet}
        />
      </Suspense>
      </div>
      )}
    </div>
  );
});

