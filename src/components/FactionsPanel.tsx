import { actionCostLabel } from '../engine/actionCostLabel';
import { getActionRepeatPreview, isOutOfActions } from '../engine/actionPoints';
import { Farshore, TradeWinds } from './LazyConsoles';
import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Crown,
  Flame,
  GitBranch,
  Handshake,
  History,
  Landmark,
  Lock,
  Shield,
  Ship,
} from 'lucide-react';
import type {
  CharacterState,
  DiplomaticPosture,
  FactionDiplomacyActionId,
  GalacticCrisisStanceId,
  GameCatalog,
  SenateLobbyActionId,
} from '../engine/types';
import {
  ADULT_AGE,
  canDefectToFaction,
  checkSenateFloorDutyAccess,
  computeActiveSenateLawEffects,
  ensureGalacticTimelineState,
  ensureSenateChamberState,
  evaluateLifeRibbons,
  executeFactionDiplomacy,
  executeSenateLobbyAction,
  formatGalacticYear,
  getActiveFactionsForEra,
  getCanonFlashpointsForCharacter,
  getEffectiveEraData,
  getFactionById,
  getFactionDiplomacyOptions,
  getLoreForEra,
  getLoreForFaction,
  getReputationStanding,
  getWarAndDiplomacyEconomyModifiers,
  resolveFactionDossier,
} from '../engine/engine';
import { CINEMATIC_SCENES } from '../engine/visualAtmosphere';
import { participateInSectorSiege } from '../engine/sandboxFeatures';
import {
  GALACTIC_CRISIS_STANCES,
  ensureGalacticCrisesState,
  interveneInGalacticCrisis,
} from '../engine/galacticCrises';
import { checkDiplomaticSummitAccess } from '../engine/ageAndRoleGates';
import {
  ensureDiplomaticSummitState,
  getAnnualTreatyDividendTotal,
  getDiplomaticSummitRankTitle,
} from '../engine/diplomaticSummit';
import { type ExpansionCommitFn } from './ExpansionPanels';
import { UnifiedConsoleTabs, type UnifiedConsoleTabItem } from './UnifiedConsoleTabs';
import {
  executeSenatePolicyWarTactic,
  getSenatePolicyWarBrief,
} from '../engine/districtAndSenateOps';
import { TabActionGrid, type TabActionTile } from './TabActionGrid';
import type { GameActionId } from './ActionLauncherGrid';
import { CollapsibleSection } from './CollapsibleSection';
import { FactionCrestSvg } from './FactionAndRankSvg';
import { ProgressiveGateCard } from './ProgressiveGateCard';
import { evaluateStrategicGate } from '../engine/progressiveGates';
import {
  getVisibleGalaxySubTabs,
  isGalaxySenateUnlocked,
  resolveGalaxySubTab,
  type GalaxySubTab,
} from '../engine/subTabNavigation';
import { UnifiedCommandDesk } from './UnifiedCommandDesk';
import { buildGalaxyCommandDesk } from '../engine/commandDesk';

const Dispatches = lazy(() =>
  import('./CommandAndKin').then((m) => ({ default: m.Dispatches }))
);
const Odyssey = lazy(() => import('./Odyssey').then((m) => ({ default: m.Odyssey })));
const GalaxyMapPanel = lazy(() =>
  import('./GalaxyMapPanel').then((m) => ({ default: m.GalaxyMapPanel }))
);
const CanonDivergenceView = lazy(() =>
  import('./CanonDivergenceModal').then((m) => ({ default: m.CanonDivergenceView }))
);
const FactionDossierView = lazy(() =>
  import('./FactionDossierView').then((m) => ({ default: m.FactionDossierView }))
);
const SenateCoalitionDesk = lazy(() =>
  import('./SenateCoalitionDesk').then((m) => ({ default: m.SenateCoalitionDesk }))
);
const FleetSupplyChainMatrix = lazy(() =>
  import('./FleetSupplyChainMatrix').then((m) => ({ default: m.FleetSupplyChainMatrix }))
);

const GalaxyModuleFallback = (
  <div className="rounded-xl border border-white/[0.08] bg-[#10151E] p-4 text-xs font-mono-tabular text-[#94A3B8]">
    Loading galactic module...
  </div>
);

export type GalaxyTileId =
  | 'holomap'
  | 'wars'
  | 'factions'
  | 'senate'
  | 'timeline'
  | 'era_intel'
  | 'news'
  | 'codex';

export type FactionsSubTabId =
  | 'galaxy_sieges'
  | 'senate_factions'
  | 'timeline'
  | GalaxyTileId;

interface FactionsPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  newsDesk?: React.ReactNode;
  codexDesk?: React.ReactNode;
  simpleMode?: boolean;
  showAllUnlocked?: boolean;
  onToggleShowAllUnlocked?: () => void;
  requestedSubTab?: { tab: FactionsSubTabId; nonce: number } | null;
  activeSubTab?: FactionsSubTabId;
  visibleSubTabs?: FactionsSubTabId[];
  onSubTabChange?: (tab: FactionsSubTabId) => void;
  onDefect: (targetFactionId: string) => void;
  onTravelPlanet?: (planetId: string) => void;
  onCommitState?: ExpansionCommitFn;
  onSelectAction?: (actionId: GameActionId) => void;
  onLaunchHyperlaneConvoy?: (hyperlaneId: string) => void;
  onLaunchFrontLineOp?: (
    action: 'blockade_run' | 'proxy_coup' | 'combat_clash',
    planetId: string
  ) => void;
  onLaunchPlanetaryConquest?: (planetId: string) => void;
  onOpenRunForOffice?: () => void;
}

const POSTURE_LABELS: Record<DiplomaticPosture, string> = {
  neutral: 'Neutral',
  trade_pact: 'Trade Pact',
  ceasefire: 'Ceasefire',
  allied: 'Coalition',
  war: 'At War',
};

function resolveGalaxyTileId(
  tab: FactionsSubTabId | undefined,
  senateUnlocked: boolean
): GalaxySubTab {
  return resolveGalaxySubTab(tab, senateUnlocked);
}

export const FactionsPanel: React.FC<FactionsPanelProps> = React.memo(
  ({
    state,
    catalog,
    newsDesk,
    codexDesk,
    simpleMode = false,
    showAllUnlocked = false,
    onToggleShowAllUnlocked,
    requestedSubTab,
    activeSubTab: controlledSubTab,
    onSubTabChange,
    onDefect,
    onTravelPlanet,
    onCommitState,
    onLaunchHyperlaneConvoy,
    onLaunchFrontLineOp,
    onLaunchPlanetaryConquest,
    onSelectAction,
    onOpenRunForOffice,
  }) => {
    const senateUnlocked = useMemo(
      () => isGalaxySenateUnlocked(state, catalog, showAllUnlocked),
      [state, catalog, showAllUnlocked]
    );
    const visibleGalaxyIds = useMemo(
      () => getVisibleGalaxySubTabs(state, catalog, showAllUnlocked),
      [state, catalog, showAllUnlocked]
    );

    const [localTile, setLocalTile] = useState<GalaxySubTab>(() =>
      resolveGalaxyTileId(controlledSubTab, senateUnlocked)
    );
    const [expandedFactionId, setExpandedFactionId] = useState<string | null>(null);
    const [expandedFactionLore, setExpandedFactionLore] = useState<Record<string, boolean>>({});

    const rawTile = controlledSubTab
      ? resolveGalaxyTileId(controlledSubTab, senateUnlocked)
      : localTile;
    const activeTile: GalaxySubTab = visibleGalaxyIds.includes(rawTile)
      ? rawTile
      : visibleGalaxyIds[0];

    const handleSelectTile = (tile: GalaxySubTab) => {
      setLocalTile(tile);
      onSubTabChange?.(tile);
    };

    const lastHandledReqNonceRef = useRef<number>(requestedSubTab?.nonce ?? 0);
    useEffect(() => {
      if (requestedSubTab?.tab && requestedSubTab.nonce !== lastHandledReqNonceRef.current) {
        lastHandledReqNonceRef.current = requestedSubTab.nonce;
        const mapped = resolveGalaxyTileId(requestedSubTab.tab, senateUnlocked);
        setLocalTile(mapped);
        onSubTabChange?.(mapped);
      }
    }, [requestedSubTab, onSubTabChange, senateUnlocked]);

    const senateChamber = ensureSenateChamberState(state, catalog);
    const activeBill = senateChamber.activeBill!;
    const handleSenateAction = (actionId: SenateLobbyActionId) => {
      if (!onCommitState) return;
      const res = executeSenateLobbyAction(state, actionId, catalog);
      onCommitState(res.state, res.message, res.success ? 'promote' : 'alert');
    };

    const era = getEffectiveEraData(state, catalog);
    const galacticState = ensureGalacticTimelineState(state, catalog);
    const activeFactions = getActiveFactionsForEra(catalog, state.eraId);
    const currentFaction = activeFactions.find((f) => f.id === state.factionId);
    const eraLore = era ? getLoreForEra(state.eraId, catalog) : [];
    const activeSieges = state.activeSieges ?? [];
    const { activeCrises, crisisHistory } = ensureGalacticCrisesState(galacticState);
    const isChild = state.age < ADULT_AGE;
    const warsAlertCount = isChild ? 0 : activeCrises.length + activeSieges.length;
    const yearsUntilConflictAge = Math.max(0, ADULT_AGE - state.age);
    const siegeActionsLocked =
      isChild ||
      !state.alive ||
      Boolean(state.prison) ||
      isOutOfActions(state) ||
      Boolean(state.pendingEventId) ||
      Boolean(state.pendingTransitionId) ||
      Boolean(state.pendingCareerMilestoneId);
    const siegeLockTitle = isChild
      ? `Requires Age ${ADULT_AGE}+ to participate in sector conflicts (Current Age: ${state.age})`
      : undefined;
    const progressiveSenateGate = evaluateStrategicGate(state, catalog, 'senate', showAllUnlocked);
    const senateGate = checkSenateFloorDutyAccess(state, catalog);
    const senateBaseLocked =
      !progressiveSenateGate.unlocked ||
      !senateGate.allowed ||
      !state.alive ||
      Boolean(state.prison) ||
      Boolean(state.pendingEventId) ||
      Boolean(state.pendingTransitionId) ||
      Boolean(state.pendingCareerMilestoneId);
    const senateActionsLocked = senateBaseLocked || isOutOfActions(state);
    const senateLockTitle = senateGate.reason ?? siegeLockTitle;
    const summitGate = checkDiplomaticSummitAccess(state, catalog);
    const summitState = ensureDiplomaticSummitState(state);
    const summitDividend = getAnnualTreatyDividendTotal(state);
    const summitRankTitle = getDiplomaticSummitRankTitle(summitState);

    const handleSiegeAction = (
      siegeId: string,
      action: 'rally_defense' | 'spearhead_assault' | 'run_blockade'
    ) => {
      if (!onCommitState) return;
      const res = participateInSectorSiege(state, siegeId, action, catalog);
      const synced = res.success
        ? { ...res.state, unlockedRibbonIds: evaluateLifeRibbons(res.state, catalog).unlockedRibbonIds }
        : res.state;
      onCommitState(synced, res.message, res.success ? 'victory' : 'alert');
    };

    const handleCrisisStance = (crisisId: string, stanceId: GalacticCrisisStanceId) => {
      if (!onCommitState) return;
      const res = interveneInGalacticCrisis(state, crisisId, stanceId, catalog);
      const synced = res.success
        ? { ...res.state, unlockedRibbonIds: evaluateLifeRibbons(res.state, catalog).unlockedRibbonIds }
        : res.state;
      onCommitState(synced, res.message, res.success ? 'promote' : 'alert');
    };

    const handleDiplomacyAction = (targetFactionId: string, actionId: FactionDiplomacyActionId) => {
      if (!onCommitState) return;
      const res = executeFactionDiplomacy(state, targetFactionId, actionId, catalog);
      onCommitState(res.state, res.message, res.success ? 'promote' : 'alert');
    };

    const warEconomy = getWarAndDiplomacyEconomyModifiers(state);
    const reachedMilestones = era
      ? era.galacticMilestones.filter((m) => state.currentYear >= m.year).length
      : 0;
    const openFlashpointsCount = useMemo(
      () => getCanonFlashpointsForCharacter(state, catalog).filter((fp) => fp.eligible && !fp.enacted).length,
      [state, catalog]
    );

    const allGalaxyTiles: Array<TabActionTile<GalaxySubTab>> = [
      {
        id: 'holomap',
        label: 'Map',
        icon: Compass,
        badge: catalog.planets.length,
      },
      {
        id: 'factions',
        label: 'Factions',
        icon: Shield,
        badge: warsAlertCount > 0 ? warsAlertCount : activeFactions.length,
        alert: warsAlertCount > 0,
      },
      {
        id: 'timeline',
        label: 'Timeline',
        icon: History,
        badge:
          openFlashpointsCount > 0
            ? openFlashpointsCount
            : era
              ? `${reachedMilestones}/${era.galacticMilestones.length}`
              : undefined,
        alert: openFlashpointsCount > 0,
      },
      { id: 'news', label: 'News', icon: Compass },
      { id: 'codex', label: 'Lore', icon: BookOpen },
      {
        id: 'senate',
        label: 'Senate',
        icon: Landmark,
        badge: `${activeBill.supportPct}%`,
      },
    ];

    const galaxyTiles = allGalaxyTiles.filter((t) => visibleGalaxyIds.includes(t.id));

    const galaxyDesk = useMemo(
      () => (!simpleMode ? buildGalaxyCommandDesk(state, catalog) : null),
      [simpleMode, state, catalog]
    );
    const handleGalaxyDeskAction = (actionId: string) => {
      if (actionId.startsWith('galaxy_travel:')) {
        const pid = actionId.slice('galaxy_travel:'.length);
        onTravelPlanet?.(pid);
        return;
      }
      if (actionId === 'galaxy_factions') {
        handleSelectTile('factions');
        return;
      }
      if (actionId === 'galaxy_map') {
        handleSelectTile('holomap');
      }
    };

    return (
      <div className="datapad-stack">
        {/* Single-Row Segmented Bar — Tier-locked Senate hidden until unlocked */}
        <TabActionGrid
          ariaLabel="Galaxy sections"
          related={
            simpleMode
              ? undefined
              : activeTile === 'holomap'
                ? [['ships','Shipyard'], ['winds','Trade Winds'], ['wars','Front lines']]
                : activeTile === 'factions'
                  ? [['wars','Front lines'], ['beacon','Rescue'], ['atlas','Atlas']]
                  : [['factions','Factions'], ['dispatch','News'], ['codex','Lore']]
          }
          testIdPrefix="factions-subtab"
          items={galaxyTiles}
          activeId={activeTile}
          onChange={handleSelectTile}
          summary={
            <>
              <span
                className={
                  galacticState.timelineMode === 'divergent'
                    ? 'text-[#6BA8D9] font-semibold'
                    : 'text-[#D98A2B]'
                }
              >
                {galacticState.timelineMode === 'divergent' ? 'Divergent' : 'Canon'}
              </span>{' '}
              · <span title={isChild ? 'Trade pacts active' : warEconomy.summaryLabel}>
                {isChild
                  ? `${warEconomy.activeTradePacts} trade pacts`
                  : `${warEconomy.activeSieges} ${warEconomy.activeSieges === 1 ? 'siege' : 'sieges'} · ${warEconomy.activeTradePacts} trade pacts`}
              </span>
            </>
          }
        />

        {activeTile === 'news' && newsDesk}
        {activeTile === 'codex' && codexDesk}
        {activeTile !== 'news' && activeTile !== 'codex' && galaxyDesk && <UnifiedCommandDesk model={galaxyDesk} onAction={handleGalaxyDeskAction} />}

        {/* ============================================================
            1. HOLOMAP — Star Chart & Travel Hub first, expeditions below
           ============================================================ */}
        {activeTile === 'holomap' && (
          <CollapsibleSection
            id="factions-holomap"
            sectionKey="galaxy_holomap"
            defaultOpen
            testId="factions-holomap-section"
            title="Galactic Holomap & Hyperlanes"
            subtitle="Chart sectors, jump between worlds, launch convoys, and inspect planetary control"
            meta={era?.shortName ?? state.eraId}
            metaAccentClass="text-[#D98A2B]"
            icon={<Compass className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
            borderClass="border-white/[0.11]"
            bgClass="bg-[#11151B]"
          >
            <div className="p-2.5 sm:p-3">
              <Suspense fallback={GalaxyModuleFallback}>
                <GalaxyMapPanel
                  state={state}
                  catalog={catalog}
                  onTravelPlanet={onTravelPlanet}
                  onLaunchHyperlaneConvoy={onLaunchHyperlaneConvoy}
                  onLaunchFrontLineOp={onLaunchFrontLineOp}
                  onLaunchPlanetaryConquest={onLaunchPlanetaryConquest}
                />
              </Suspense>
            </div>
          </CollapsibleSection>
        )}
        {activeTile === 'holomap' && !simpleMode && onCommitState && (() => {
          const frontierTabs: UnifiedConsoleTabItem[] = [];
          if (onTravelPlanet) {
            frontierTabs.push({
              id: 'odyssey',
              label: 'Odyssey',
              content: (
                <Suspense fallback={GalaxyModuleFallback}>
                  <Odyssey
                    state={state}
                    catalog={catalog}
                    commit={onCommitState}
                    travel={onTravelPlanet}
                  />
                </Suspense>
              ),
            });
          }
          frontierTabs.push({
            id: 'farshore',
            label: 'Farshore',
            content: <Farshore state={state} commit={onCommitState} />,
          });
          return (
            <UnifiedConsoleTabs
              sectionId="galaxy_frontier"
              testIdPrefix="galaxy-frontier-consoles"
              title="Frontier Expedition Consoles"
              subtitle="Odyssey travel journal and Farshore deep-space expeditions"
              defaultOpen={false}
              tabs={frontierTabs}
            />
          );
        })()}

        {/* ============================================================
            2. FACTIONS — Multi-Year Galactic Crises + Sector Sieges
           ============================================================ */}
        {activeTile === 'factions' && (
          <div className="space-y-3">
            {onCommitState && (
              <Suspense fallback={null}>
                <Dispatches key={state.id} s={state} c={catalog} factions={activeFactions} commit={onCommitState} />
              </Suspense>
            )}
            <CollapsibleSection
              id="factions-crises"
              sectionKey="galaxy_crises"
              defaultOpen
              testId="galactic-crises-section"
              title="Multi-Year Galactic Crises"
              subtitle="Border-shifting wars & insurrections that redraw the Holomap across years"
              meta={
                activeCrises.length > 0
                  ? `${activeCrises.length} Active`
                  : `${crisisHistory.length} Resolved`
              }
              metaAccentClass={activeCrises.length > 0 && !isChild ? 'text-[#E0A43E]' : 'text-[#96A3B3]'}
              icon={<Flame className={`w-4 h-4 ${isChild ? 'text-[#96A3B3]' : 'text-[#E0A43E]'}`} aria-hidden="true" />}
              borderClass="border-white/[0.11]"
              bgClass="bg-[#11151B]"
            >
              {activeCrises.length === 0 ? (
                <p className="px-3.5 py-4 text-xs text-[#96A3B3] leading-relaxed">
                  {state.sandboxRules?.history === 'fixed'
                    ? 'Canon Lock is set to Fixed History — border-shifting galactic crises are suspended.'
                    : 'No multi-year galactic border crisis is currently erupting. Crises flare across eras as factions vie for frontier sectors.'}
                </p>
              ) : (
                <div className="divide-y divide-white/[0.08]">
                  {activeCrises.map((crisis) => {
                    const chFac = getFactionById(catalog, crisis.challengerFactionId);
                    const defFac = getFactionById(catalog, crisis.defenderFactionId);
                    const chName = chFac?.shortName ?? crisis.challengerFactionId;
                    const defName = defFac?.shortName ?? crisis.defenderFactionId;
                    const actedThisYear = crisis.playerStanceTakenThisYear === state.currentYear;
                    const crisisLocked =
                      actedThisYear ||
                      (isChild && !state.sandboxRules?.unlimitedActions) ||
                      !state.alive ||
                      Boolean(state.prison) ||
                      (!state.sandboxRules?.unlimitedActions && state.actionsRemaining <= 0) ||
                      Boolean(state.pendingEventId) ||
                      Boolean(state.pendingTransitionId) ||
                      Boolean(state.pendingCareerMilestoneId);

                    return (
                      <div
                        key={crisis.id}
                        data-testid={`galactic-crisis-card-${crisis.id}`}
                        className="px-3.5 py-3 space-y-2.5"
                      >
                        {crisis.templateId==='hyperlane_blockade' && onCommitState &&
                          <TradeWinds state={state} catalog={catalog} commit={onCommitState} crisisId={crisis.id}/>}
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="flex items-center -space-x-2 shrink-0 pt-0.5">
                              <FactionCrestSvg
                                factionId={crisis.challengerFactionId}
                                factionName={chName}
                                size={28}
                              />
                              <FactionCrestSvg
                                factionId={crisis.defenderFactionId}
                                factionName={defName}
                                size={28}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <h3 className="text-sm font-bold text-[#ECEFF4]">{crisis.title}</h3>
                                <span className="rounded border border-[#D98A2B]/40 bg-[#1B150E] px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#F4D18C]">
                                  Yr {crisis.yearsElapsed + 1}/{crisis.totalYears}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#96A3B3] mt-0.5 leading-snug">
                                {crisis.summary}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`font-mono-tabular text-xs font-bold shrink-0 ${
                              crisis.escalation >= 58
                                ? 'text-[#F5A3A3]'
                                : crisis.escalation <= 42
                                  ? 'text-[#6EE7B7]'
                                  : 'text-[#F4D18C]'
                            }`}
                          >
                            {crisis.escalation}% {crisis.escalation >= 58 ? chName : crisis.escalation <= 42 ? defName : 'Contested'}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between font-mono-tabular text-[10px] text-[#96A3B3]">
                            <span style={{ color: defFac?.accentColor ?? '#6BA8D9' }}>
                              {defName} Holds (&lt;42%)
                            </span>
                            <span style={{ color: chFac?.accentColor ?? '#F5A3A3' }}>
                              {chName} Annexes (58%+)
                            </span>
                          </div>
                          <div className="relative h-2 w-full rounded bg-white/[0.08] overflow-hidden">
                            <div
                              className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-white/30 z-10"
                              aria-hidden="true"
                            />
                            <div
                              className="h-full transition-all duration-300"
                              style={{
                                width: `${crisis.escalation}%`,
                                backgroundColor:
                                  crisis.escalation >= 58
                                    ? chFac?.accentColor ?? '#DC4C4C'
                                    : crisis.escalation <= 42
                                      ? defFac?.accentColor ?? '#3FA372'
                                      : '#D98A2B',
                              }}
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono-tabular text-[10px] uppercase tracking-wide text-[#7D8B9D]">
                            Worlds at Stake:
                          </span>
                          {crisis.worldsAtStake.map((w) => (
                            <button
                              key={w.planetId}
                              type="button"
                              onClick={() => onTravelPlanet?.(w.planetId)}
                              className="rounded border border-white/[0.12] bg-[#0D1117] px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-[#D6E0EC] hover:border-[#D98A2B]/60 hover:text-white"
                            >
                              {w.planetName}
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-0.5">
                          {GALACTIC_CRISIS_STANCES.map((stance) => {
                            const cost = stance.creditCost;
                            const unaffordable = cost > 0 && state.credits < cost;
                            const btnStyle =
                              stance.id === 'reinforce_defender'
                                ? 'border-[#6BA8D9]/45 bg-[#0F1B26] text-[#BAE6FD] hover:border-[#6BA8D9]'
                                : stance.id === 'back_challenger'
                                  ? 'border-[#DC4C4C]/45 bg-[#211115] text-[#F5A3A3] hover:border-[#DC4C4C]'
                                  : stance.id === 'broker_ceasefire'
                                    ? 'border-[#3FA372]/45 bg-[#0E1C16] text-[#9BEBC5] hover:border-[#3FA372]'
                                    : 'border-[#D98A2B]/45 bg-[#1B150E] text-[#F4D18C] hover:border-[#D98A2B]';
                            return (
                              <button
                                key={stance.id}
                                type="button"
                                data-testid={`crisis-stance-${crisis.id}-${stance.id}`}
                                disabled={crisisLocked || unaffordable || !onCommitState}
                                title={
                                  actedThisYear
                                    ? 'Already intervened in this crisis this year'
                                    : siegeLockTitle
                                }
                                onClick={() => handleCrisisStance(crisis.id, stance.id)}
                                className={`min-h-[44px] px-2.5 py-1.5 rounded border text-left transition-colors disabled:opacity-40 ${btnStyle}`}
                              >
                                <div className="text-[11px] font-bold leading-tight">
                                  {stance.label}
                                </div>
                                <div className="font-mono-tabular text-[10px] opacity-80">
                                  {stance.shortTag}
                                  {cost > 0 ? ` · ${cost} cr` : ''}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                        {actedThisYear && (
                          <div className="font-mono-tabular text-[10px] text-[#3FA372]">
                            Directive executed this year. Advance year to see border escalation shift.
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {crisisHistory.length > 0 && (
                <div className="border-t border-white/[0.08] bg-[#0B0F14] px-3.5 py-2.5 space-y-1.5">
                  <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#8B9BB0]">
                    Reshaped Borders Archive ({crisisHistory.length})
                  </div>
                  <div className="space-y-1">
                    {crisisHistory.slice(0, 4).map((h) => {
                      const winFac = getFactionById(catalog, h.winnerFactionId);
                      return (
                        <div
                          key={h.id}
                          className="rounded border border-white/[0.07] bg-[#11161D] px-2.5 py-1.5 text-[11px]"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="font-semibold text-[#E2E8F0]">{h.title}</span>
                            <span
                              className="font-mono-tabular text-[10px] font-bold"
                              style={{ color: winFac?.accentColor ?? '#D98A2B' }}
                            >
                              {h.outcomeType.toUpperCase()} · {formatGalacticYear(h.resolvedYear)}
                            </span>
                          </div>
                          {h.flippedWorlds.length > 0 && (
                            <div className="font-mono-tabular text-[10px] text-[#96A3B3] mt-0.5">
                              Shifted:{' '}
                              {h.flippedWorlds
                                .map(
                                  (fw) =>
                                    `${fw.planetName} -> ${getFactionById(catalog, fw.toFactionId)?.shortName ?? fw.toFactionId}`
                                )
                                .join(', ')}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </CollapsibleSection>

            <CollapsibleSection
              id="factions-sieges"
              sectionKey="galaxy_wars"
              defaultOpen
              testId="factions-sieges-section"
              title="Sector Sieges & Warfronts"
              subtitle="Active orbital blockades, planetary assaults, and sector frontlines"
              meta={isChild ? 'Read-Only' : activeSieges.length > 0 ? `${activeSieges.length} Active` : 'Sectors Quiet'}
              metaAccentClass={activeSieges.length > 0 && !isChild ? 'text-[#F5A3A3]' : 'text-[#96A3B3]'}
              icon={<Crosshair className={`w-4 h-4 ${isChild ? 'text-[#96A3B3]' : 'text-[#F5A3A3]'}`} aria-hidden="true" />}
              borderClass="border-white/[0.11]"
              bgClass="bg-[#11151B]"
            >

            {isChild && (
              <div
                data-testid="siege-child-restriction-notice"
                role="note"
                className="px-3.5 py-2.5 border-b border-white/[0.08] bg-[#19150E] flex items-center gap-2 text-xs text-[#F4D18C]"
              >
                <Lock className="w-3.5 h-3.5 text-[#D98A2B] shrink-0" aria-hidden="true" />
                <span>
                  Conflict intervention unlocks at Age {ADULT_AGE} ({yearsUntilConflictAge} yr
                  remaining). Read-only view active.
                </span>
              </div>
            )}

            {activeSieges.length === 0 ? (
              <p className="px-3.5 py-5 text-xs text-[#96A3B3] leading-relaxed">
                No active orbital sieges this year. Rival powers launch sector sieges as galactic
                years advance, shifting world control and trade demand.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.08]">
                {activeSieges.map((siege) => {
                  const atk = getFactionById(catalog, siege.attackerFactionId);
                  const def = getFactionById(catalog, siege.defenderFactionId);
                  const atkName = atk?.shortName ?? siege.attackerFactionId;
                  const defName = def?.shortName ?? siege.defenderFactionId;
                  return (
                    <div
                      key={siege.id}
                      data-testid={`siege-card-${siege.planetId}`}
                      className="px-3.5 py-3 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="flex items-center -space-x-2 shrink-0 pt-0.5">
                            <FactionCrestSvg factionId={siege.attackerFactionId} factionName={atkName} size={26} />
                            <FactionCrestSvg factionId={siege.defenderFactionId} factionName={defName} size={26} />
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-[#ECEFF4]">
                              Siege of {siege.planetName}
                            </h3>
                            <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                              <span style={{ color: atk?.accentColor ?? '#F5A3A3' }}>{atkName}</span>{' '}
                              vs{' '}
                              <span style={{ color: def?.accentColor ?? '#6BA8D9' }}>{defName}</span>{' '}
                              · Intensity {siege.intensity}/5
                              {siege.blockadeActive && (
                                <span className="text-[#F5A3A3]"> · Blockade</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono-tabular text-xs font-semibold text-[#D98A2B]">
                          {siege.warfrontProgress}% Attacker
                        </span>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#DC4C4C] transition-all"
                          style={{ width: `${siege.warfrontProgress}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          data-testid={`siege-defend-${siege.planetId}`}
                          disabled={siegeActionsLocked || !onCommitState}
                          title={siegeLockTitle}
                          onClick={() => handleSiegeAction(siege.id, 'rally_defense')}
                          className="min-h-[38px] px-3 rounded border border-[#6BA8D9]/45 bg-[#0F1B26] text-xs font-semibold text-[#BAE6FD] hover:border-[#6BA8D9] disabled:opacity-40"
                        >
                          Defend {defName} (-28%)
                        </button>
                        <button
                          type="button"
                          data-testid={`siege-attack-${siege.planetId}`}
                          disabled={siegeActionsLocked || !onCommitState}
                          title={siegeLockTitle}
                          onClick={() => handleSiegeAction(siege.id, 'spearhead_assault')}
                          className="min-h-[38px] px-3 rounded border border-[#DC4C4C]/45 bg-[#211115] text-xs font-semibold text-[#F5A3A3] hover:border-[#DC4C4C] disabled:opacity-40"
                        >
                          Assault {atkName} (+28%)
                        </button>
                        <button
                          type="button"
                          data-testid={`siege-blockade-${siege.planetId}`}
                          disabled={siegeActionsLocked || !onCommitState}
                          title={siegeLockTitle}
                          onClick={() => handleSiegeAction(siege.id, 'run_blockade')}
                          className="min-h-[38px] px-3 rounded bg-[#D98A2B] text-xs font-bold text-[#090B0E] hover:bg-[#E89D40] disabled:bg-[#192330] disabled:text-[#5B6B7F]"
                        >
                          Run Blockade
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            </CollapsibleSection>
          </div>
        )}

        {/* ============================================================
            2B. FLEET SUPPLY CHAIN MANAGEMENT MATRIX
           ============================================================ */}
        {activeTile === 'factions' && (
          <CollapsibleSection
            id="factions-supply-chain"
            sectionKey="galaxy_supply_chain"
            defaultOpen={!simpleMode}
            testId="factions-supply-chain-section"
            title="Fleet Supply Chain Matrix"
            subtitle="Track hyperlane convoy routes, faction trade standings, and regional escort readiness"
            meta={`${warEconomy.activeTradePacts} Pacts · ×${warEconomy.legalCargoMultiplier.toFixed(2)} Cargo`}
            metaAccentClass="text-[#3FA372]"
            icon={<Ship className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
            borderClass="border-white/[0.11]"
            bgClass="bg-[#11151B]"
          >
            <Suspense fallback={GalaxyModuleFallback}>
              <FleetSupplyChainMatrix
                state={state}
                catalog={catalog}
                onCommitState={onCommitState}
                onLaunchHyperlaneConvoy={onLaunchHyperlaneConvoy}
              />
            </Suspense>
          </CollapsibleSection>
        )}

        {/* ============================================================
            3. FACTIONS — Scannable Compact Rows with Inline Expand
           ============================================================ */}
        {activeTile === 'factions' && (
          <CollapsibleSection
            id="factions-directory"
            sectionKey="galaxy_factions"
            defaultOpen
            testId="factions-list-section"
            title="Galactic Factions"
            subtitle="Leaders, intelligence dossiers, hegemony, diplomacy & defection"
            meta={`${activeFactions.length} Powers`}
            metaAccentClass="text-[#D98A2B]"
            icon={<Shield className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
            borderClass="border-white/[0.11]"
            bgClass="bg-[#11151B]"
          >

            <div className="divide-y divide-white/[0.08]">
              {activeFactions.map((fac) => {
                const rep = state.factionRep[fac.id] ?? 0;
                const standing = getReputationStanding(rep);
                const hegemony = galacticState.factionPowerBalance[fac.id] ?? 50;
                const isAligned = state.factionId === fac.id;
                const defectCheck = canDefectToFaction(state, fac.id, catalog);
                const barPercent = Math.round(((rep + 100) / 200) * 100);
                const posture: DiplomaticPosture =
                  galacticState.diplomaticPacts?.[fac.id] ?? 'neutral';
                const isExpanded = expandedFactionId === fac.id;
                const facLore = getLoreForFaction(fac.id, catalog);
                const loreOpen = Boolean(expandedFactionLore[fac.id]);
                const dossier = resolveFactionDossier(fac, state.eraId, catalog, state);
                const diplomacyOptions = !isAligned
                  ? getFactionDiplomacyOptions(state, fac.id, catalog)
                  : [];
                const postureColor =
                  posture === 'war'
                    ? 'text-[#F5A3A3]'
                    : posture === 'allied' || posture === 'trade_pact'
                      ? 'text-[#3FA372]'
                      : posture === 'ceasefire'
                        ? 'text-[#6BA8D9]'
                        : 'text-[#7D8B9D]';

                return (
                  <article key={fac.id} className="px-3.5 py-3 space-y-2">
                    {/* Scannable Primary Row */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <FactionCrestSvg factionId={fac.id} factionName={fac.name} size={40} className="mt-0.5" />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <h3 className="text-sm font-bold text-[#ECEFF4] truncate">{fac.name}</h3>
                            {isAligned && (
                              <span className="font-mono-tabular text-[10px] font-bold uppercase text-[#D98A2B]">
                                Aligned
                              </span>
                            )}
                          </div>
                        <div
                          className={`text-[11px] truncate flex items-center gap-1 ${
                            dossier.playerIsLeader
                              ? 'text-[#D98A2B] font-semibold'
                              : 'text-[#B8C4D4]'
                          }`}
                        >
                          {dossier.playerIsLeader && (
                            <Crown className="w-3 h-3 shrink-0 text-[#D98A2B]" aria-hidden="true" />
                          )}
                          <span className="truncate">
                            {dossier.playerIsLeader
                              ? `Led by You · ${dossier.activeLeader.title}`
                              : `Led by ${dossier.activeLeader.name} · ${dossier.activeLeader.title}`}
                          </span>
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#96A3B3] flex flex-wrap items-center gap-x-2">
                          <span>
                            Rep{' '}
                            <strong className="text-[#ECEFF4]">
                              {rep > 0 ? `+${rep}` : rep}
                            </strong>{' '}
                            ({standing})
                          </span>
                          <span>· Hegemony {hegemony}%</span>
                          {!isAligned && (
                            <span className={postureColor}>· {POSTURE_LABELS[posture]}</span>
                          )}
                        </div>
                          <div className="relative h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                            <div
                              className="absolute top-0 bottom-0 left-1/2 w-px bg-white/25"
                              aria-hidden="true"
                            />
                            <div
                              className="h-full rounded-full transition-[width] duration-200"
                              style={{ width: `${barPercent}%`, backgroundColor: fac.accentColor }}
                            />
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        data-testid={`faction-manage-${fac.id}`}
                        onClick={() =>
                          setExpandedFactionId((curr) => (curr === fac.id ? null : fac.id))
                        }
                        className={`min-h-[44px] px-3 rounded border text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                          isExpanded
                            ? 'border-[#D98A2B] bg-[#1A150E] text-[#ECEFF4]'
                            : 'border-white/[0.12] bg-[#0D1117] text-[#CBD5E1] hover:border-white/25'
                        }`}
                      >
                        <span>{isExpanded ? 'Close' : 'Dossier'}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    {/* Expanded Intelligence Dossier + Diplomacy / Defection / Codex */}
                    {isExpanded && (
                      <Suspense fallback={GalaxyModuleFallback}>
                        <FactionDossierView
                        faction={fac}
                        dossier={dossier}
                        eraName={era?.name}
                        mode="full"
                        pactSlot={
                          <>
                            {!isAligned && (
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <button
                                  type="button"
                                  disabled={!defectCheck.eligible}
                                  onClick={() => onDefect(fac.id)}
                                  aria-label={`Defect to ${fac.name}`}
                                  className={`min-h-[42px] px-3.5 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                                    defectCheck.eligible
                                      ? 'bg-[#D98A2B] text-[#090B0E] hover:bg-[#E89D40]'
                                      : 'border border-white/[0.1] text-[#64748B] cursor-not-allowed'
                                  }`}
                                >
                                  Pledge / Defect
                                </button>
                                {!defectCheck.eligible && (
                                  <span className="text-[11px] text-[#F5A3A3]">
                                    {defectCheck.reasons[0]}
                                  </span>
                                )}
                              </div>
                            )}

                            {!isAligned && onCommitState && diplomacyOptions.length > 0 && (
                              <div
                                data-testid={`faction-diplomacy-${fac.id}`}
                                className="space-y-1.5"
                              >
                                <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#96A3B3]">
                                  Diplomatic Channels
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                  {diplomacyOptions.map((opt) => {
                                    const disabled =
                                      !opt.unlocked ||
                                      siegeActionsLocked ||
                                      state.credits < opt.costCredits;
                                    const shortLabel =
                                      opt.id === 'trade_pact'
                                        ? 'Trade Pact'
                                        : opt.id === 'ceasefire'
                                          ? 'Ceasefire'
                                          : opt.id === 'coalition'
                                            ? 'Coalition'
                                            : 'Declare War';
                                    return (
                                      <button
                                        key={opt.id}
                                        type="button"
                                        disabled={disabled}
                                        title={opt.lockReason ?? opt.description}
                                        onClick={() => handleDiplomacyAction(fac.id, opt.id)}
                                        className={`min-h-[40px] rounded border px-2 text-[11px] font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                                          opt.id === 'declare_war'
                                            ? 'border-[#DC4C4C]/45 bg-[#211115] text-[#F5A3A3] hover:border-[#DC4C4C]'
                                            : 'border-white/[0.12] bg-[#0D1117] text-[#ECEFF4] hover:border-[#6BA8D9]'
                                        }`}
                                      >
                                        {shortLabel} ({opt.costCredits.toLocaleString()} cr)
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {facLore.length > 0 && (
                              <div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedFactionLore((prev) => ({
                                      ...prev,
                                      [fac.id]: !prev[fac.id],
                                    }))
                                  }
                                  aria-expanded={loreOpen}
                                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6BA8D9] hover:text-white"
                                >
                                  <BookOpen className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  <span>
                                    {loreOpen
                                      ? 'Hide Doctrine Codex'
                                      : `Doctrine & Historical Codex (${facLore.length})`}
                                  </span>
                                </button>
                                {loreOpen && (
                                  <div className="mt-2 border-l-2 border-[#6BA8D9]/45 pl-3 space-y-2">
                                    {facLore.map((entry) => (
                                      <div key={entry.id} className="space-y-0.5">
                                        <div className="font-semibold text-[#ECEFF4]">
                                          {entry.title}
                                        </div>
                                        <p className="text-[#96A3B3] leading-relaxed">
                                          {entry.body}
                                        </p>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </>
                        }
                      />
                      </Suspense>
                    )}
                  </article>
                );
              })}
            </div>
          </CollapsibleSection>
        )}

        {/* ============================================================
            4. SENATE — Active Floor Legislation & Live Galactic Statutes
           ============================================================ */}
        {activeTile === 'senate' && !progressiveSenateGate.unlocked && (
          <ProgressiveGateCard
            gate={progressiveSenateGate}
            onEnableSandbox={onToggleShowAllUnlocked}
          />
        )}

        {activeTile === 'senate' && progressiveSenateGate.unlocked && (() => {
          const policySummary = computeActiveSenateLawEffects(state, catalog);
          return (
          <CollapsibleSection
            id="factions-senate-floor"
            sectionKey="galaxy_senate"
            defaultOpen
            testId="factions-senate-floor-section"
            title={activeBill.chamberName}
            subtitle={`Floor bill: ${activeBill.title} · Support ${activeBill.supportPct}%`}
            meta={`+${(senateChamber.annualSenateStipendBonus + policySummary.annualStipendDelta).toLocaleString()} cr/yr · ${policySummary.activeLaws.length} Live Laws`}
            metaAccentClass="text-[#E2A138]"
            icon={<Landmark className="w-4 h-4 text-[#E2A138]" aria-hidden="true" />}
            borderClass="border-white/[0.14]"
            bgClass="bg-[#10151D]"
          >
            {/* AAA Cinematic Rotunda Banner Plate */}
            <div className="relative h-28 sm:h-32 w-full overflow-hidden border-b border-white/[0.1]">
              <img
                src={CINEMATIC_SCENES.senateRotunda}
                alt="Galactic Senate Rotunda Chamber"
                className="h-full w-full object-cover object-center opacity-70"
              />
              <div className="pointer-events-none absolute inset-0 aaa-plate-scrim-vertical" aria-hidden="true" />
              <div className="absolute inset-x-0 bottom-0 px-4 pb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <div className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#E2A138]">
                    CHAMBER FLOOR · {activeBill.category.replace('_', ' ')} · PASS ≥ 51%
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#F4F7FB] leading-tight">
                    {activeBill.title}
                  </h3>
                </div>
                <div className="font-mono-tabular text-[11px] text-[#CBD5E1]">
                  {senateChamber.billsPassedCount} Passed · {senateChamber.billsDefeatedCount} Defeated
                </div>
              </div>
            </div>

            <div className="p-4 space-y-3.5">
              {!senateGate.allowed && senateGate.reason && (
                <div
                  data-testid="senate-duty-gate-banner"
                  className="rounded-lg border border-[#E2A138]/35 bg-[#19150E] px-3 py-2.5 text-xs text-[#F4D18C] flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Lock className="w-3.5 h-3.5 text-[#E2A138] shrink-0" aria-hidden="true" />
                    <span>{senateGate.reason}</span>
                  </div>
                  {onOpenRunForOffice && (
                    <button
                      type="button"
                      data-testid="senate-run-for-office-btn"
                      onClick={onOpenRunForOffice}
                      className="min-h-[44px] rounded-md border border-[#E2A138]/60 bg-[#261D10] px-3 text-xs font-semibold text-[#FDE68A] hover:bg-[#332716] whitespace-nowrap"
                    >
                      Run for Office →
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-xs text-[#BAC7D6] leading-relaxed flex-1 min-w-[220px]">
                  {activeBill.summary}
                </p>
                <button
                  type="button"
                  data-testid="senate-toggle-stance-btn"
                  disabled={senateBaseLocked}
                  title={senateLockTitle}
                  onClick={() => handleSenateAction('toggle_stance')}
                  className={`min-h-[44px] rounded-md border px-3 text-xs font-bold transition-colors disabled:opacity-40 shrink-0 ${
                    activeBill.playerStance === 'aye'
                      ? 'border-[#3FA372] bg-[#0F1E18] text-[#9BEBC5]'
                      : 'border-[#DC4C4C] bg-[#211115] text-[#F5A3A3]'
                  }`}
                >
                  Stance: {activeBill.playerStance === 'aye' ? 'AYE' : 'NAY'} · Switch
                </button>
              </div>

              {/* Roll Call Projection Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between font-mono-tabular text-[11px]">
                  <span className="text-[#4EBA87] font-semibold">Aye {activeBill.supportPct}%</span>
                  <span className="text-[#96A3B3]">51% Majority Threshold</span>
                  <span className="text-[#F5A3A3] font-semibold">
                    Nay {100 - activeBill.supportPct}%
                  </span>
                </div>
                <div className="relative h-2.5 w-full rounded-full bg-[#2B151A] ring-1 ring-inset ring-white/[0.08] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#2D8B60] to-[#4EBA87] transition-all"
                    style={{ width: `${activeBill.supportPct}%` }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-white/85"
                    style={{ left: '51%' }}
                    aria-hidden="true"
                  />
                </div>
              </div>

              {/* Immediate + Multi-Year Enacted Law Outcome Comparison */}
              <div className="border-t border-white/[0.08] pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg border border-[#3FA372]/25 bg-[#0B1412] p-2.5 space-y-1">
                  <div className="font-mono-tabular text-[11px] font-semibold text-[#4EBA87]">
                    If Passed (Aye ≥ 51%)
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#CBD5E1]">
                    {activeBill.ayeEffectSummary}
                  </div>
                  {activeBill.ayeLawSummary && (
                    <div className="pt-1 border-t border-white/[0.07] text-[11px] text-[#9BEBC5]">
                      <span className="font-mono-tabular uppercase text-[10px] text-[#4EBA87]">Live Law · </span>
                      {activeBill.ayeLawSummary}
                    </div>
                  )}
                </div>
                <div className="rounded-lg border border-[#DC4C4C]/25 bg-[#160E12] p-2.5 space-y-1">
                  <div className="font-mono-tabular text-[11px] font-semibold text-[#F5A3A3]">
                    If Defeated (Nay &gt; 49%)
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#CBD5E1]">
                    {activeBill.nayEffectSummary}
                  </div>
                  {activeBill.nayLawSummary && (
                    <div className="pt-1 border-t border-white/[0.07] text-[11px] text-[#F4D18C]">
                      <span className="font-mono-tabular uppercase text-[10px] text-[#E2A138]">Live Law · </span>
                      {activeBill.nayLawSummary}
                    </div>
                  )}
                </div>
              </div>

              {(() => {
                const persuadeP = getActionRepeatPreview(state, 'senate:persuade_delegation');
                const bribeP = getActionRepeatPreview(state, 'senate:bribe_bloc');
                const coerceP = getActionRepeatPreview(state, 'senate:coerce_rivals');
                const voteP = getActionRepeatPreview(state, 'senate:call_roll_vote');
                const renderPct = (p: ReturnType<typeof getActionRepeatPreview>) =>
                  p.multiplier < 1 ? (
                    <span
                      className={`ml-1 font-mono-tabular text-[10px] font-semibold ${
                        p.pct <= 35 ? 'text-[#F5A3A3]' : 'text-[#F4D18C]'
                      }`}
                    >
                      {p.pct}%
                    </span>
                  ) : null;
                return (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5">
                    <button
                      type="button"
                      data-testid="senate-persuade-btn"
                      disabled={senateActionsLocked}
                      title={senateLockTitle}
                      onClick={() => handleSenateAction('persuade_delegation')}
                      className="min-h-[46px] rounded-md border border-white/[0.14] bg-[#0B1018] px-3 py-1.5 text-left text-xs font-semibold text-[#5EC2F2] hover:border-[#5EC2F2] disabled:opacity-40"
                    >
                      <div>
                        Persuade
                        {renderPct(persuadeP)}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#96A3B3]">+12–22%</div>
                    </button>
                    <button
                      type="button"
                      data-testid="senate-bribe-btn"
                      disabled={senateActionsLocked || state.credits < 3500}
                      title={senateLockTitle}
                      onClick={() => handleSenateAction('bribe_bloc')}
                      className="min-h-[46px] rounded-md border border-white/[0.14] bg-[#0B1018] px-3 py-1.5 text-left text-xs font-semibold text-[#F4D18C] hover:border-[#E2A138] disabled:opacity-40"
                    >
                      <div>
                        Bribe Bloc
                        {renderPct(bribeP)}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#96A3B3]">3,500 cr</div>
                    </button>
                    <button
                      type="button"
                      data-testid="senate-coerce-btn"
                      disabled={senateActionsLocked}
                      title={senateLockTitle}
                      onClick={() => handleSenateAction('coerce_rivals')}
                      className="min-h-[46px] rounded-md border border-[#DC4C4C]/40 bg-[#211115] px-3 py-1.5 text-left text-xs font-semibold text-[#F5A3A3] hover:border-[#DC4C4C] disabled:opacity-40"
                    >
                      <div>
                        {state.forceSensitive ? 'Mind-Trick' : 'Blackmail'}
                        {renderPct(coerceP)}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#E29595]">+6 Heat</div>
                    </button>
                    <button
                      type="button"
                      data-testid="senate-call-vote-btn"
                      disabled={senateActionsLocked}
                      title={senateLockTitle}
                      onClick={() => handleSenateAction('call_roll_vote')}
                      className="aaa-cta-primary min-h-[46px] rounded-md px-3 py-1.5 text-left text-xs font-bold disabled:opacity-40"
                    >
                      <div>
                        Call Vote
                        {voteP.multiplier < 1 && (
                          <span className="ml-1 font-mono-tabular text-[10px] opacity-80">
                            {voteP.pct}%
                          </span>
                        )}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#1E2937]">Enact Law</div>
                    </button>
                  </div>
                );
              })()}

              {/* Senate Policy War Room (House Marriage Pact Coalition Votes & Backchannel Lobbying) */}
              {(() => {
                const warBrief = getSenatePolicyWarBrief(state, catalog);
                return (
                  <div
                    data-testid="senate-policy-war-room"
                    className="border-t border-white/[0.1] pt-3 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#7DD3FC]">
                        Senate Policy War Room · Coalition Leverage
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#FDE68A]">
                        {warBrief.housePactLabel
                          ? `${warBrief.housePactLabel} (+${warBrief.housePactVotesBonus} Votes)`
                          : 'No House Pact (+0 Votes)'}
                        {' · '}Faction +{warBrief.factionCoalitionBonus}
                      </div>
                    </div>
                    <p className="text-[11px] text-[#94A3B8] leading-snug">
                      {warBrief.ripplePreview}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {warBrief.tactics.map((tactic) => (
                        <button
                          key={tactic.id}
                          type="button"
                          data-testid={`senate-war-tactic-${tactic.id}`}
                          disabled={senateActionsLocked || !tactic.canAfford || !onCommitState}
                          title={senateLockTitle}
                          onClick={() => {
                            if (!onCommitState) return;
                            const res = executeSenatePolicyWarTactic(state, catalog, tactic.id);
                            onCommitState(res.state, res.message, res.success ? 'promote' : 'alert');
                          }}
                          className="min-h-[54px] rounded-lg border border-white/[0.12] bg-[#0B111A] hover:border-[#7DD3FC] p-2.5 text-left space-y-1 transition-colors disabled:opacity-45"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-semibold text-white leading-tight">
                              {tactic.label}
                            </span>
                            <span className="font-mono-tabular text-[10px] text-[#86EFAC] shrink-0">
                              +{tactic.projectedSwingPct}%
                            </span>
                          </div>
                          <div className="text-[10px] text-[#94A3B8] leading-snug">
                            {tactic.detail}
                          </div>
                          <div className="font-mono-tabular text-[10px] text-[#E0A43E]">
                            {actionCostLabel(state,1,tactic.costCredits)}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Active Galactic Statutes Live Player-Impact Ledger */}
              <div
                data-testid="senate-active-laws-panel"
                className="border-t border-white/[0.1] pt-3 space-y-2"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#E2A138]">
                    Active Galactic Statutes ({policySummary.activeLaws.length})
                  </div>
                  {policySummary.highlights.length > 0 && (
                    <div className="font-mono-tabular text-[11px] text-[#9BEBC5]">
                      Your Net Impact: {policySummary.highlights.join(' · ')}
                    </div>
                  )}
                </div>

                {policySummary.activeLaws.length === 0 ? (
                  <p className="text-xs text-[#8FA0B5]">
                    No enacted statutes are currently in effect. Call a Senate floor roll vote or pass Draft Legislation to enact multi-year laws modifying taxes, salaries, hyperlane fares, heat, and Force oversight.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {policySummary.activeLaws.map(({ law, yearsRemaining, appliesToPlayer, applicabilityNote }) => (
                      <div
                        key={law.id}
                        data-testid={`active-senate-law-${law.lawKey}`}
                        className={`rounded-lg border p-2.5 space-y-1 ${
                          appliesToPlayer
                            ? 'border-[#4EBA87]/40 bg-[#0D1A18]'
                            : 'border-white/[0.1] bg-[#0B1018]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-[#EFF3F8] leading-snug">
                            {law.title}
                          </span>
                          <span className="font-mono-tabular text-[10px] text-[#E2A138] shrink-0">
                            {yearsRemaining} yr{yearsRemaining === 1 ? '' : 's'} left
                          </span>
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#CBD5E1]">
                          {law.effectSummary}
                        </div>
                        <div
                          className={`font-mono-tabular text-[10px] ${
                            appliesToPlayer ? 'text-[#6EE7B7]' : 'text-[#8FA0B5]'
                          }`}
                        >
                          {applicabilityNote}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {senateChamber.history.length > 0 && (
                <div className="border-t border-white/[0.08] pt-2.5 space-y-1">
                  <div className="font-mono-tabular text-[10px] uppercase text-[#96A3B3]">
                    Recent Votes
                  </div>
                  {senateChamber.history.slice(0, 3).map((h) => (
                    <div
                      key={`${h.billId}_${h.year}`}
                      className="flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-[#CBD5E1] truncate">
                        {formatGalacticYear(h.year)} · {h.title}
                      </span>
                      <span
                        className={`font-mono-tabular text-[11px] font-semibold ${
                          h.playerWonVote ? 'text-[#4EBA87]' : 'text-[#F5A3A3]'
                        }`}
                      >
                        {h.passed ? 'PASSED' : 'DEFEATED'} ({h.finalSupportPct}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {onCommitState && (
                <Suspense fallback={GalaxyModuleFallback}>
                  <SenateCoalitionDesk
                    state={state}
                    catalog={catalog}
                    onCommitState={(next, msg, tone) =>
                      onCommitState(
                        next,
                        msg ?? 'Coalition floor updated.',
                        tone === 'alert' ? 'hazard' : tone === 'nav' ? 'nav' : 'confirm'
                      )
                    }
                  />
                </Suspense>
              )}
            </div>
          </CollapsibleSection>
          );
        })()}

        {activeTile === 'senate' && progressiveSenateGate.unlocked && onSelectAction && (
          <CollapsibleSection
            sectionKey="factions_diplomatic_summit"
            defaultOpen
            compact
            testId="senate-diplomatic-summit-card"
            title="Diplomatic Summits & Interstellar Treaties"
            subtitle={`${summitRankTitle} · ${summitState.activeTreaties.length} Active Treaties · +${summitDividend.toLocaleString()} cr/yr`}
            icon={<Handshake className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />}
            borderClass="border-[#2A3B52]"
            bgClass="bg-[#11151B]"
          >
            <div className="p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <p className="text-xs text-[#9FB0C3] leading-relaxed flex-1 min-w-[200px]">
                  Convene 4-round treaty summits with rival powers, customize modular trade,
                  defense, or armistice clauses, and lock in permanent Historic Accords.
                </p>
                <button
                  type="button"
                  data-testid="senate-open-diplomatic-summit-btn"
                  onClick={() => onSelectAction('diplomatic_summit')}
                  className="min-h-[44px] px-4 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#090D12] hover:bg-[#EEB854] whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                >
                  <Handshake className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {summitGate.allowed ? 'Convene Summit' : 'Preview Summit Chamber'}
                  </span>
                </button>
              </div>

              {!summitGate.allowed && summitGate.reason && (
                <div className="rounded-lg border border-[#D98A2B]/30 bg-[#19150E] px-3 py-2 text-[11px] text-[#F4D18C] flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-[#D98A2B] shrink-0" aria-hidden="true" />
                  <span>{summitGate.reason}</span>
                </div>
              )}

              {summitState.activeTreaties.length > 0 && (
                <div className="border-t border-white/[0.08] pt-2.5 space-y-1">
                  {summitState.activeTreaties.slice(0, 3).map((tr) => (
                    <div
                      key={tr.id}
                      className="flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-[#CBD5E1] truncate">
                        {tr.shortLabel} · {tr.targetFactionName}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#6EE7B7]">
                        +{tr.annualDividend.toLocaleString()} cr/yr ·{' '}
                        {tr.remainingYears === null ? 'Permanent' : `${tr.remainingYears} yr`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CollapsibleSection>
        )}

        {/* ============================================================
            5. TIMELINE — Canon Divergence & Historical Turning Points
           ============================================================ */}
        {activeTile === 'timeline' && (
          <div id="galaxy-canon-divergence" className="space-y-3">
            <Suspense fallback={GalaxyModuleFallback}>
              <CanonDivergenceView inline state={state} catalog={catalog} />
            </Suspense>
            {era && (
              <CollapsibleSection
                id="factions-era-timeline"
                sectionKey="galaxy_timeline"
                defaultOpen
                testId="factions-timeline-section"
                title="Era Historical Timeline"
                subtitle={`Canon turning points for ${era.name}`}
                meta={`${reachedMilestones}/${era.galacticMilestones.length} Reached`}
                metaAccentClass="text-[#D98A2B]"
                icon={<History className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
                borderClass="border-white/[0.11]"
                bgClass="bg-[#11151B]"
              >
                <div className="divide-y divide-white/[0.07]">
                  {era.galacticMilestones.map((ms, idx) => {
                    const reached = state.currentYear >= ms.year;
                    return (
                      <div key={`${era.id}_${ms.year}_${ms.title}_${idx}`} className="px-3.5 py-3 space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span
                            className={`text-sm font-semibold ${
                              reached ? 'text-[#ECEFF4]' : 'text-[#64748B]'
                            }`}
                          >
                            {ms.title}
                          </span>
                          <span
                            className={`font-mono-tabular text-[11px] whitespace-nowrap ${
                              reached ? 'text-[#D98A2B]' : 'text-[#64748B]'
                            }`}
                          >
                            {formatGalacticYear(ms.year)}
                          </span>
                        </div>
                        <p
                          className={`text-xs leading-relaxed ${
                            reached ? 'text-[#96A3B3]' : 'text-[#526074]'
                          }`}
                        >
                          {reached
                            ? ms.description
                            : 'Galactic intelligence has not yet witnessed this turning point.'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </CollapsibleSection>
            )}
          </div>
        )}

        {/* ============================================================
            4. ERA OVERVIEW — Consolidated inside Timeline
           ============================================================ */}
        {activeTile === 'timeline' && era && (
          <CollapsibleSection
            id="factions-era-overview"
            sectionKey="galaxy_era_intel"
            defaultOpen={false}
            testId="factions-era-overview"
            title={`${era.name} · Era Intel`}
            subtitle={`${formatGalacticYear(era.startYear)} – ${formatGalacticYear(era.endYear)} · ${era.currencyName}`}
            meta={formatGalacticYear(state.currentYear)}
            metaAccentClass="text-[#D98A2B]"
            icon={<BookOpen className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
            borderClass="border-white/[0.11]"
            bgClass="bg-[#11151B]"
          >
            <div className="p-3.5 space-y-3">

            {galacticState.activeAlternateEra && (
              <div
                data-testid="factions-alternate-timeline-banner"
                className="rounded-lg border border-[#6BA8D9]/35 bg-[#0D1623] p-3 space-y-1"
              >
                <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold text-[#6BA8D9]">
                  <GitBranch className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Divergent Era · {formatGalacticYear(galacticState.activeAlternateEra.divergedYear)} ·{' '}
                    {galacticState.activeAlternateEra.founderTitle}{' '}
                    {galacticState.activeAlternateEra.founderName}
                  </span>
                </div>
                <p className="text-xs text-[#B8C4D4] leading-relaxed">
                  {galacticState.activeAlternateEra.loreTradition}
                </p>
              </div>
            )}

            <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">{era.summary}</p>

            {eraLore[0] && (
              <div className="border-t border-white/[0.08] pt-3 space-y-1">
                <div className="text-xs font-semibold text-[#6BA8D9]">{eraLore[0].title}</div>
                <p className="text-xs text-[#96A3B3] leading-relaxed">{eraLore[0].body}</p>
              </div>
            )}

            {currentFaction && (
              <div className="border-t border-white/[0.08] pt-2.5 text-xs text-[#96A3B3]">
                <span className="font-semibold text-[#ECEFF4]">
                  {currentFaction.shortName} Protocol:
                </span>{' '}
                {currentFaction.defectionRules.loreNote}
              </div>
            )}
            </div>
          </CollapsibleSection>
        )}
      </div>
    );
  }
);
