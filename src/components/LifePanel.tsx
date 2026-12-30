import { AGE_GATES } from '../engine/ageAndRoleGates';
import React, { Suspense, lazy, useMemo, useState } from 'react';
import { ArrowUpRight, Building2, Compass, Rocket } from 'lucide-react';
import { LifeOverview } from './LifeOverview';
import { Letters, TradeWinds } from './LazyConsoles';
import { UnifiedCommandDesk } from './UnifiedCommandDesk';
import { buildEmpireCommandDesk } from '../engine/commandDesk';
import { computeBusinessEmpireSnapshot } from '../engine/engine';
import { UnifiedConsoleTabs, type UnifiedConsoleTabItem } from './UnifiedConsoleTabs';
import { CollapsibleSection } from './CollapsibleSection';
import type { SandboxSectionId } from './SandboxSystemsPanel';
import { TabActionGrid } from './TabActionGrid';
import { ProgressiveGateCard } from './ProgressiveGateCard';
import { evaluateStrategicGate } from '../engine/progressiveGates';
import { useLifePanel } from './life/useLifePanel';
import type { LifePanelProps } from './life/useLifePanel';

const Bloodlines = lazy(() => import('./Bloodlines').then((m) => ({ default: m.Bloodlines })));
const FamilyAlbum = lazy(() => import('./FamilyAlbum').then((m) => ({ default: m.FamilyAlbum })));
const PreYearLedgerModal = lazy(() =>
  import('./PreYearLedgerModal').then((m) => ({ default: m.PreYearLedgerModal }))
);
const SandboxSystemsPanel = lazy(() =>
  import('./SandboxSystemsPanel').then((m) => ({ default: m.SandboxSystemsPanel }))
);
const LifeCelebrityAndHeirloomSection = lazy(() =>
  import('./GalacticSystems2To7Panels').then((m) => ({ default: m.LifeCelebrityAndHeirloomSection }))
);
const EverydayLifeHubSection = lazy(() =>
  import('./EverydayLifeHubSection').then((m) => ({ default: m.EverydayLifeHubSection }))
);
const StarshipQuartersSection = lazy(() =>
  import('./StarshipQuartersAndTransitPanel').then((m) => ({ default: m.StarshipQuartersSection }))
);
const AcePerksAndSalvagePanel = lazy(() =>
  import('./AcePerksAndSalvagePanel').then((m) => ({ default: m.AcePerksAndSalvagePanel }))
);
const SmugglingAndAuctionSection = lazy(() =>
  import('./SmugglingAndAuctionSection').then((m) => ({ default: m.SmugglingAndAuctionSection }))
);
const PersonalStoryArcsSection = lazy(() =>
  import('./PersonalStoryArcsSection').then((m) => ({ default: m.PersonalStoryArcsSection }))
);
const LivingCompanionsView = lazy(() =>
  import('./LivingCompanionsModal').then((m) => ({ default: m.LivingCompanionsView }))
);
const GalacticExchangeView = lazy(() =>
  import('./GalacticExchangeModal').then((m) => ({ default: m.GalacticExchangeView }))
);
const DeepLifeHubSection = lazy(() =>
  import('./DeepLifeHubSection').then((m) => ({ default: m.DeepLifeHubSection }))
);
const ChallengesAndFeatsModal = lazy(() =>
  import('./ChallengesAndFeatsModal').then((m) => ({ default: m.ChallengesAndFeatsModal }))
);
const LifePetsAndDroidsSection = lazy(() =>
  import('./LifePetsAndDroidsSection').then((m) => ({ default: m.LifePetsAndDroidsSection }))
);
const LifePossessionsAndVenuesSection = lazy(() =>
  import('./LifePossessionsAndVenuesSection').then((m) => ({
    default: m.LifePossessionsAndVenuesSection,
  }))
);
const RecoveryAndAliasPanel = lazy(() =>
  import('./RecoveryAndAliasPanel').then((m) => ({ default: m.RecoveryAndAliasPanel }))
);

const HomeLifeView = lazy(() =>
  import('./life/HomeLifeView').then((m) => ({ default: m.HomeLifeView }))
);
const ChildhoodView = lazy(() =>
  import('./life/ChildhoodView').then((m) => ({ default: m.ChildhoodView }))
);
const DetentionView = lazy(() =>
  import('./life/DetentionView').then((m) => ({ default: m.DetentionView }))
);
const DistrictsView = lazy(() =>
  import('./life/DistrictsView').then((m) => ({ default: m.DistrictsView }))
);
const ActivitiesView = lazy(() =>
  import('./life/ActivitiesView').then((m) => ({ default: m.ActivitiesView }))
);
const EducationView = lazy(() =>
  import('./life/EducationView').then((m) => ({ default: m.EducationView }))
);
const CrimeView = lazy(() => import('./life/CrimeView').then((m) => ({ default: m.CrimeView })));
const CreditView = lazy(() =>
  import('./life/CreditView').then((m) => ({ default: m.CreditView }))
);
const ExchangeView = lazy(() =>
  import('./life/ExchangeView').then((m) => ({ default: m.ExchangeView }))
);
const FamilyView = lazy(() =>
  import('./life/FamilyView').then((m) => ({ default: m.FamilyView }))
);
const RecreationView = lazy(() =>
  import('./life/RecreationView').then((m) => ({ default: m.RecreationView }))
);
const EquipmentView = lazy(() =>
  import('./life/EquipmentView').then((m) => ({ default: m.EquipmentView }))
);
const ShipyardView = lazy(() =>
  import('./life/ShipyardView').then((m) => ({ default: m.ShipyardView }))
);
const LegacyProjectsView = lazy(() =>
  import('./life/LegacyProjectsView').then((m) => ({ default: m.LegacyProjectsView }))
);

export type { LifeSubTabId, SelfTileId } from './life/useLifePanel';

const SectionFallback = (
  <div className="rounded-xl border border-white/[0.08] bg-[#10151E] p-4 text-xs font-mono-tabular text-[#94A3B8]">
    Loading section...
  </div>
);

export const LifePanel: React.FC<LifePanelProps> = React.memo((props) => {
  const panel = useLifePanel(props);
  const {
    state,
    catalog,
    onToggleShowAllUnlocked,
    requestedSubTab,
    onOpenGalaxyMap,
    onPurchaseAsset,
    onTravelPlanet,
    onCommitExpansionState,
    assets,
    simpleMode,
    showAllUnlocked,
    activeTile,
    selectRelative,
    setConfirmSwitchChildId,
    setOpenWeddingRelId,
    featsModalOpen,
    setFeatsModalOpen,
    handleSelectTile,
    toggleSection,
    isSectionVisible,
    isSectionOpen,
    runExpansion,
    actionsLocked,
    currentPlanet,
    selfTiles,
  } = panel;

  const [empireLedgerOpen, setEmpireLedgerOpen] = useState(false);
  const [drawerOverrides, setDrawerOverrides] = useState<Record<string, boolean>>({});
  const modePrefix = simpleMode ? 'simple' : 'full';
  const isAdvancedDrawerOpen = (id: string) => {
    const key = `${modePrefix}:${id}`;
    if (Object.prototype.hasOwnProperty.call(drawerOverrides, key)) {
      return drawerOverrides[key];
    }
    return !simpleMode;
  };
  const toggleAdvancedDrawer = (id: string) => {
    const key = `${modePrefix}:${id}`;
    setDrawerOverrides((prev) => ({
      ...prev,
      [key]: !(Object.prototype.hasOwnProperty.call(prev, key) ? prev[key] : !simpleMode),
    }));
  };

  const empireDesk = useMemo(
    () => (assets && !simpleMode ? buildEmpireCommandDesk(state, catalog) : null),
    [assets, simpleMode, state, catalog],
  );
  const handleEmpireDeskAction = (actionId: string) => {
    if (actionId === 'empire_ledger') {
      setEmpireLedgerOpen(true);
      return;
    }
    if (actionId === 'empire_wealth') {
      handleSelectTile('wealth');
      return;
    }
    if (actionId === 'empire_gear') {
      handleSelectTile('gear');
    }
  };

  const travelUnlocked = state.age >= AGE_GATES.SOLO_TRAVEL && !state.prison;

  return (
    <div className="datapad-stack" data-testid="life-hub">
      {assets && !selfTiles.length && (
        <p className="text-sm p-3 text-[#9FB0C3]">Your gear and assets open at age six.</p>
      )}
      {selfTiles.length > 0 && (
        <TabActionGrid
          ariaLabel={assets ? 'Assets sections' : 'My Life sections'}
          sectionKey={assets ? 'menu_subtabs_assets' : 'menu_subtabs_life-subtab'}
          related={
            simpleMode || state.prison || activeTile === 'overview'
              ? undefined
              : activeTile === 'gear'
                ? [['atlas', 'Galaxy Atlas']]
                : activeTile === 'wealth'
                  ? [['board', 'Company HQ']]
                  : undefined
          }
          testIdPrefix="life-subtab"
          items={selfTiles}
          activeId={activeTile}
          onChange={handleSelectTile}
        />
      )}

      {assets && empireDesk && (
        <UnifiedCommandDesk model={empireDesk} onAction={handleEmpireDeskAction} />
      )}

      {!assets && activeTile === 'year' && props.yearDesk}
      {!assets && activeTile === 'adventures' && props.adventuresDesk}
      {!assets && activeTile === 'family' && props.successionDesk}
      {!assets && activeTile === 'news' && props.newsDesk}
      {!assets && activeTile === 'codex' && props.codexDesk}

      {/* ── OVERVIEW (My Life) ── */}
      {!assets && activeTile === 'overview' && onCommitExpansionState && (
        <LifeOverview
          state={state}
          catalog={catalog}
          commit={onCommitExpansionState}
          travel={onTravelPlanet}
          simpleMode={simpleMode}
          onRunRoutineAndAdvance={props.onRunRoutineAndAdvance}
          onAgeUp={props.onAgeUp}
          onMedbayTreat={props.onMedbayTreat}
          onSwitchPrimaryTab={props.onSwitchPrimaryTab}
        />
      )}

      {/* ── DETENTION LOCKDOWN (Auto-shown when Incarcerated) ── */}
      {state.prison && activeTile === 'wealth' && (
        <Suspense fallback={SectionFallback}>
          <DetentionView panel={panel} />
        </Suspense>
      )}

      {/* ── LIVING & HEALTH (Daily Care, Med-Bay, Education, Home) ── */}
      {!state.prison && activeTile === 'living' && (
        <Suspense fallback={SectionFallback}>
          <ChildhoodView panel={panel} />
          <HomeLifeView panel={panel} />
          <ActivitiesView panel={panel} />
          <EducationView panel={panel} />

          <CollapsibleSection
            id="life-more-living"
            testId="life-more-living-drawer"
            title="Local Places, Hobbies & Holocade"
            subtitle="Planetary districts, daily rhythm, wellness, and mini-games in one console"
            open={isAdvancedDrawerOpen('living_more')}
            onToggle={() => toggleAdvancedDrawer('living_more')}
            compact
          >
            <Suspense fallback={SectionFallback}>
              <div className="p-3">
                {(() => {
                  const livingTabs: UnifiedConsoleTabItem[] = [
                    {
                      id: 'districts',
                      label: 'Districts',
                      content: <DistrictsView panel={panel} />,
                    },
                  ];
                  if (onCommitExpansionState) {
                    livingTabs.push({
                      id: 'everyday',
                      label: 'Everyday & Wellness',
                      content: (
                        <div className="datapad-stack">
                          <EverydayLifeHubSection
                            state={state}
                            catalog={catalog}
                            onRunExpansion={runExpansion}
                          />
                          <DeepLifeHubSection
                            key="living"
                            view="living"
                            state={state}
                            catalog={catalog}
                            onCommitState={(next, msg) => onCommitExpansionState(next, msg ?? 'Updated.')}
                            onOpenFeatsModal={() => setFeatsModalOpen(true)}
                          />
                        </div>
                      ),
                    });
                  }
                  livingTabs.push({
                    id: 'holocade',
                    label: 'Holocade',
                    content: <RecreationView panel={panel} />,
                  });
                  return (
                    <UnifiedConsoleTabs
                      embedded
                      sectionId="life_living"
                      testIdPrefix="life-living-consoles"
                      title="Local Places & Recreation"
                      tabs={livingTabs}
                    />
                  );
                })()}
              </div>
            </Suspense>
          </CollapsibleSection>
        </Suspense>
      )}

      {/* ── PEOPLE & FAMILY (Household, Relationships, Pets, Story Arcs) ── */}
      {!state.prison && activeTile === 'family' && (
        <Suspense fallback={SectionFallback}>
          <FamilyView panel={panel} />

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

          <CollapsibleSection
            id="life-more-family"
            testId="life-more-family-drawer"
            title="Family Consoles, Companions & Legacy"
            subtitle="Bloodlines, Family Tree, Letters, Story Arcs, Companions & Legacy in one deck"
            open={isAdvancedDrawerOpen('family_more')}
            onToggle={() => toggleAdvancedDrawer('family_more')}
            compact
          >
            <Suspense fallback={SectionFallback}>
              <div className="p-3">
                {(() => {
                  const familyTabs: UnifiedConsoleTabItem[] = [];
                  if (onCommitExpansionState) {
                    familyTabs.push({
                      id: 'bloodlines',
                      label: 'Bloodlines',
                      content: <Bloodlines key={state.id} state={state} commit={onCommitExpansionState} />,
                    });
                  }
                  familyTabs.push({
                    id: 'family_album',
                    label: 'Family Tree',
                    content: (
                      <FamilyAlbum
                        state={state}
                        catalog={catalog}
                        onTravel={onTravelPlanet}
                        onCommitState={
                          onCommitExpansionState
                            ? (next, msg) =>
                                onCommitExpansionState(next, msg ?? 'Dynasty chronicle updated.', 'confirm')
                            : undefined
                        }
                        onVisit={(id) => {
                          selectRelative(id);
                          setOpenWeddingRelId(null);
                          setConfirmSwitchChildId(null);
                          if (!isSectionOpen('social')) toggleSection('social');
                          requestAnimationFrame(() =>
                            requestAnimationFrame(() =>
                              document
                                .querySelector<HTMLElement>('[data-testid="relationship-picker"]')
                                ?.focus()
                            )
                          );
                        }}
                      />
                    ),
                  });
                  if (onCommitExpansionState) {
                    familyTabs.push({
                      id: 'letters',
                      label: 'Letters',
                      content: <Letters state={state} commit={onCommitExpansionState} />,
                    });
                    familyTabs.push({
                      id: 'story_arcs',
                      label: 'Story Arcs',
                      content: (
                        <div id="personal-story-arcs">
                          <PersonalStoryArcsSection
                            state={state}
                            catalog={catalog}
                            onRunExpansion={runExpansion}
                          />
                        </div>
                      ),
                    });
                  }
                  familyTabs.push({
                    id: 'companions',
                    label: 'Companions',
                    content: (
                      <div id="life-living-companions">
                        <LivingCompanionsView
                          inline
                          state={state}
                          onCommitState={(next, msg) => {
                            onCommitExpansionState?.(next, msg ?? 'Companion roster updated.', 'confirm');
                          }}
                        />
                      </div>
                    ),
                  });
                  familyTabs.push({
                    id: 'legacy',
                    label: 'Legacy & Fame',
                    content: (
                      <div className="datapad-stack">
                        {onCommitExpansionState && (
                          <DeepLifeHubSection
                            key="family"
                            view="family"
                            state={state}
                            catalog={catalog}
                            onCommitState={(next, msg) => onCommitExpansionState(next, msg ?? 'Updated.')}
                            onOpenFeatsModal={() => setFeatsModalOpen(true)}
                          />
                        )}
                        <LegacyProjectsView panel={panel} />
                        {isSectionVisible('celebrity_fame') && (
                          <LifeCelebrityAndHeirloomSection
                            state={state}
                            open={isSectionOpen('celebrity_fame')}
                            onToggle={() => toggleSection('celebrity_fame')}
                            onCommitState={onCommitExpansionState}
                          />
                        )}
                      </div>
                    ),
                  });

                  return (
                    <UnifiedConsoleTabs
                      embedded
                      sectionId="life_family"
                      testIdPrefix="life-family-consoles"
                      title="Household, Correspondence & Legacy Consoles"
                      tabs={familyTabs}
                    />
                  );
                })()}
              </div>
            </Suspense>
          </CollapsibleSection>
        </Suspense>
      )}

      {/* ── MONEY & SHOP (Everyday Shop, Homes & Venues first; Advanced Finance unified into 1 deck) ── */}
      {!state.prison && activeTile === 'wealth' && (
        <Suspense fallback={SectionFallback}>
          {props.onOpenCompanyHQ && state.age >= 16 && (() => {
            const hasFirm = Boolean(state.businessEmpire);
            const bizSnap = hasFirm ? computeBusinessEmpireSnapshot(state, catalog) : null;
            const houseClout = state.tycoonEmpire?.houseClout ?? 0;
            return (
              <section
                data-testid="wealth-company-hq-bridge"
                className="rounded-xl border border-[#3B3021] bg-[#111720] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#D98A2B] flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {hasFirm && bizSnap
                        ? `${state.businessEmpire?.companyName} · Tier ${bizSnap.tier}/20`
                        : 'Company HQ & House Politics'}
                    </span>
                  </div>
                  <p className="font-mono-tabular text-xs text-[#CBD5E1]">
                    {hasFirm && bizSnap
                      ? `Val ${bizSnap.valuation.toLocaleString()} cr · +${bizSnap.annualDividend.toLocaleString()} cr/yr${houseClout > 0 ? ` · ${houseClout} Clout` : ''}`
                      : `Charter a Tier 1–20 megacorporation, unlock 12 perks, or manage your Ancestral Seat${houseClout > 0 ? ` (${houseClout} Clout)` : ''}.`}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="wealth-open-company-hq-btn"
                  onClick={props.onOpenCompanyHQ}
                  className="min-h-[44px] px-4 rounded-lg bg-[#D98A2B] text-xs font-bold text-[#090B0E] hover:bg-[#EBBA61] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <span>Open Company HQ</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              </section>
            );
          })()}

          {isSectionVisible('shop') && (
            <LifePossessionsAndVenuesSection
              key={requestedSubTab?.nonce}
              target={
                requestedSubTab?.tab === 'shop' || requestedSubTab?.tab === 'wealth'
                  ? requestedSubTab.inventory
                  : undefined
              }
              state={state}
              catalog={catalog}
              currentPlanet={currentPlanet}
              open={isSectionOpen('shop')}
              onToggle={() => toggleSection('shop')}
              onPurchaseAsset={onPurchaseAsset}
              onOpenCompanyHQ={props.onOpenCompanyHQ}
              onRunExpansion={runExpansion}
              onCommitExpansionState={onCommitExpansionState}
            />
          )}

          <CollapsibleSection
            id="life-advanced-finance"
            testId="wealth-advanced-drawer"
            title="Finance, Trade & Underworld"
            subtitle="Trade Winds, Banking & Stocks, Commodities, and Underworld unified in one deck"
            open={isAdvancedDrawerOpen('wealth_advanced')}
            onToggle={() => toggleAdvancedDrawer('wealth_advanced')}
            compact
          >
            <Suspense fallback={SectionFallback}>
              <div className="p-3">
                {(() => {
                  const financeTabs: UnifiedConsoleTabItem[] = [];
                  if (onCommitExpansionState) {
                    financeTabs.push({
                      id: 'trade_winds',
                      label: 'Trade Winds',
                      content: <TradeWinds state={state} catalog={catalog} commit={onCommitExpansionState} />,
                    });
                  }
                  financeTabs.push({
                    id: 'banking',
                    label: 'Banking & Stocks',
                    content: (
                      <div className="datapad-stack">
                        <CreditView panel={panel} />
                        <ExchangeView panel={panel} />
                      </div>
                    ),
                  });
                  if (isSectionVisible('exchange')) {
                    const exchangeGate = evaluateStrategicGate(
                      state,
                      catalog,
                      'galactic_exchange',
                      showAllUnlocked
                    );
                    financeTabs.push({
                      id: 'commodities',
                      label: 'Commodities',
                      content: (
                        <div id="life-galactic-exchange">
                          {exchangeGate.unlocked ? (
                            <GalacticExchangeView
                              inline
                              state={state}
                              catalog={catalog}
                              onCommitState={(next, msg) => {
                                onCommitExpansionState?.(
                                  next,
                                  msg ?? 'Commodities transaction completed.',
                                  'credits'
                                );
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
                        </div>
                      ),
                    });
                  }
                  financeTabs.push({
                    id: 'underworld',
                    label: 'Underworld & Recovery',
                    content: (
                      <div className="datapad-stack">
                        {onCommitExpansionState && (
                          <RecoveryAndAliasPanel
                            state={state}
                            catalog={catalog}
                            onCommitState={(next, msg, tone) =>
                              onCommitExpansionState(
                                next,
                                msg ?? 'Updated estate and identity ledger.',
                                tone === 'alert' ? 'hazard' : tone === 'nav' ? 'nav' : 'confirm'
                              )
                            }
                          />
                        )}
                        <CrimeView panel={panel} />
                        {isSectionVisible('crime') && onCommitExpansionState && (
                          <SmugglingAndAuctionSection
                            state={state}
                            catalog={catalog}
                            onRunExpansion={runExpansion}
                          />
                        )}
                        <SandboxSystemsPanel
                          state={state}
                          catalog={catalog}
                          actionsLocked={actionsLocked}
                          isSectionVisible={(id: SandboxSectionId) => isSectionVisible(id)}
                          isSectionOpen={(id: SandboxSectionId) => isSectionOpen(id)}
                          toggleSection={(id: SandboxSectionId) => toggleSection(id)}
                          runExpansion={runExpansion}
                        />
                      </div>
                    ),
                  });

                  return (
                    <UnifiedConsoleTabs
                      embedded
                      sectionId="wealth_finance"
                      testIdPrefix="wealth-finance-consoles"
                      title="Finance, Trade & Underworld Consoles"
                      tabs={financeTabs}
                    />
                  );
                })()}
              </div>
            </Suspense>
          </CollapsibleSection>
        </Suspense>
      )}

      {/* ── SHIP & GEAR (Unified Fleet, Interior, Gear & 1-Tap Galaxy Map Bridge) ── */}
      {!state.prison && activeTile === 'gear' && (
        <Suspense fallback={SectionFallback}>
          {onOpenGalaxyMap && (
            <section
              data-testid="fleet-galaxy-bridge"
              className="rounded-xl border border-[#38BDF8]/30 bg-[#0F1622] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#7DD3FC]">
                  <Rocket className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Travel &amp; Fleet Bridge</span>
                </div>
                <p className="text-xs text-[#CBD5E1] font-mono-tabular">
                  {currentPlanet?.name ?? state.homeworld} · {state.ownedStarshipIds.length}{' '}
                  {state.ownedStarshipIds.length === 1 ? 'ship' : 'ships'} owned
                </p>
              </div>
              <button
                type="button"
                data-testid="fleet-open-galaxy-map-btn"
                disabled={!travelUnlocked}
                onClick={onOpenGalaxyMap}
                className="min-h-[44px] px-4 rounded-lg border border-[#38BDF8]/50 bg-[#15283C] text-xs font-bold text-[#E0F2FE] hover:bg-[#1C3650] inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-45"
              >
                <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{travelUnlocked ? 'Open Galaxy Map & Travel' : `Travel unlocks at Age ${AGE_GATES.SOLO_TRAVEL}`}</span>
              </button>
            </section>
          )}

          <EquipmentView panel={panel} />
          <ShipyardView panel={panel} />

          {isSectionVisible('shipyard') && onCommitExpansionState && (
            <StarshipQuartersSection
              state={state}
              catalog={catalog}
              onRunExpansion={runExpansion}
            />
          )}

          <CollapsibleSection
            id="life-more-gear"
            testId="gear-advanced-drawer"
            title="Ace Perks, Salvage, Stronghold & Cybernetics"
            subtitle="Pilot perks, salvage refits, planetary strongholds, and cybernetic implants"
            open={isAdvancedDrawerOpen('gear_more')}
            onToggle={() => toggleAdvancedDrawer('gear_more')}
            compact
          >
            <Suspense fallback={SectionFallback}>
              <div className="p-3">
                {(() => {
                  const gearTabs: UnifiedConsoleTabItem[] = [];
                  if (isSectionVisible('shipyard') && onCommitExpansionState) {
                    gearTabs.push({
                      id: 'ace_perks',
                      label: 'Ace Perks & Salvage',
                      content: (
                        <div id="ace-perks-salvage">
                          <AcePerksAndSalvagePanel state={state} onRunExpansion={runExpansion} />
                        </div>
                      ),
                    });
                  }
                  gearTabs.push({
                    id: 'stronghold',
                    label: 'Stronghold & Cybernetics',
                    content: (
                      <SandboxSystemsPanel
                        state={state}
                        catalog={catalog}
                        actionsLocked={actionsLocked}
                        isSectionVisible={(id: SandboxSectionId) => isSectionVisible(id)}
                        isSectionOpen={(id: SandboxSectionId) => isSectionOpen(id)}
                        toggleSection={(id: SandboxSectionId) => toggleSection(id)}
                        runExpansion={runExpansion}
                      />
                    ),
                  });
                  return (
                    <UnifiedConsoleTabs
                      embedded
                      sectionId="gear_advanced"
                      testIdPrefix="gear-advanced-consoles"
                      title="Fleet Perks, Stronghold & Cybernetics"
                      tabs={gearTabs}
                    />
                  );
                })()}
              </div>
            </Suspense>
          </CollapsibleSection>
        </Suspense>
      )}

      {featsModalOpen && (
        <Suspense fallback={null}>
          <ChallengesAndFeatsModal
            open={featsModalOpen}
            onClose={() => setFeatsModalOpen(false)}
            state={state}
            initialTab={state.activeScenario ? 'scenarios' : 'achievements'}
          />
        </Suspense>
      )}

      {empireLedgerOpen && onCommitExpansionState && (
        <Suspense fallback={null}>
          <PreYearLedgerModal
            state={state}
            catalog={catalog}
            commit={onCommitExpansionState}
            onClose={() => setEmpireLedgerOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
});
