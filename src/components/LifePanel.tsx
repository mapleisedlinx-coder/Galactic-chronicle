import { Bloodlines } from './Bloodlines';
import { GhostSignal } from './GhostSignal';
import { LifeOverview } from './LifeOverview';
import { Letters, TradeWinds } from './LazyConsoles';
import { ConsortiumDesk } from './ConsortiumDesk';
import { FamilyAlbum } from './FamilyAlbum';
import React, { useMemo, useState } from 'react';
import { UnifiedCommandDesk } from './UnifiedCommandDesk';
import { buildEmpireCommandDesk } from '../engine/commandDesk';
import { PreYearLedgerModal } from './PreYearLedgerModal';
import { UnifiedConsoleTabs, type UnifiedConsoleTabItem } from './UnifiedConsoleTabs';
import { CollapsibleSection } from './CollapsibleSection';
import { SandboxSystemsPanel } from './SandboxSystemsPanel';
import type { SandboxSectionId } from './SandboxSystemsPanel';
import { LifeCelebrityAndHeirloomSection } from './GalacticSystems2To7Panels';
import { EverydayLifeHubSection } from './EverydayLifeHubSection';
import { StarshipQuartersSection } from './StarshipQuartersAndTransitPanel';
import { AcePerksAndSalvagePanel } from './AcePerksAndSalvagePanel';
import { SmugglingAndAuctionSection } from './SmugglingAndAuctionSection';
import { PersonalStoryArcsSection } from './PersonalStoryArcsSection';
import { TabActionGrid } from './TabActionGrid';
import { LivingCompanionsView } from './LivingCompanionsModal';
import { GalacticExchangeView } from './GalacticExchangeModal';
import { DeepLifeHubSection } from './DeepLifeHubSection';
import { ChallengesAndFeatsModal } from './ChallengesAndFeatsModal';
import { ProgressiveGateCard } from './ProgressiveGateCard';
import { evaluateStrategicGate } from '../engine/progressiveGates';
import { LifePetsAndDroidsSection } from './LifePetsAndDroidsSection';
import { LifePossessionsAndVenuesSection } from './LifePossessionsAndVenuesSection';
import { RecoveryAndAliasPanel } from './RecoveryAndAliasPanel';
import { useLifePanel } from './life/useLifePanel';
import type { LifePanelProps } from './life/useLifePanel';
import { HomeLifeView } from './life/HomeLifeView';
import { ChildhoodView } from './life/ChildhoodView';
import { DetentionView } from './life/DetentionView';
import { DistrictsView } from './life/DistrictsView';
import { ActivitiesView } from './life/ActivitiesView';
import { EducationView } from './life/EducationView';
import { CrimeView } from './life/CrimeView';
import { CreditView } from './life/CreditView';
import { ExchangeView } from './life/ExchangeView';
import { FamilyView } from './life/FamilyView';
import { RecreationView } from './life/RecreationView';
import { EquipmentView } from './life/EquipmentView';
import { ShipyardView } from './life/ShipyardView';
import { LegacyProjectsView } from './life/LegacyProjectsView';

export type { LifeSubTabId, SelfTileId } from './life/useLifePanel';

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
  const empireDesk = useMemo(
    () => (assets ? buildEmpireCommandDesk(state, catalog) : null),
    [assets, state, catalog],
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

  return (
    <div className="datapad-stack" data-testid="life-hub">
      {assets && !selfTiles.length && <p className="text-sm p-3">Your gear becomes available at age six.</p>}
      {selfTiles.length > 0 && <TabActionGrid
        ariaLabel={assets ? 'Assets sections' : 'My Life sections'}
        sectionKey={assets ? 'menu_subtabs_assets' : 'menu_subtabs_life-subtab'}
        related={state.prison || activeTile === 'overview' ? undefined :
          activeTile === 'family' ? [['signal','Ghost Signal'], ['workshop','Droids'], ['people','Relationships'], ['family','Parenting'], ['visits','Visits']] :
          activeTile === 'living' ? [['daily','Activities'], ['bacta','Med-bay'], ['school','Education']] :
          activeTile === 'wealth' ? [['market','Inventory'], ['debt','Credit'], ['ships','Shipyard']] :
          activeTile === 'gear' ? [['ships','Shipyard'], ['decks','Interior'], ['atlas','Atlas']] :
          [['visits','Visits'], ['album','Family tree'], ['recorder','Archive']]}
        testIdPrefix="life-subtab"
        items={selfTiles}
        activeId={activeTile}
        onChange={handleSelectTile}
      />}
      {assets && empireDesk && (
        <UnifiedCommandDesk model={empireDesk} onAction={handleEmpireDeskAction} />
      )}
      {!assets && activeTile === 'overview' && onCommitExpansionState &&
        <LifeOverview state={state} catalog={catalog} commit={onCommitExpansionState} travel={onTravelPlanet} />}

      {activeTile === 'wealth' && onCommitExpansionState && !state.prison && (
        <>
          <ConsortiumDesk state={state} catalog={catalog} commit={onCommitExpansionState} />
          <TradeWinds state={state} catalog={catalog} commit={onCommitExpansionState} />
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
        </>
      )}

      <ChildhoodView panel={panel} />

      <HomeLifeView panel={panel} />

      {activeTile === 'family' && (() => {
        const familyTabs: UnifiedConsoleTabItem[] = [];
        if (!state.prison && onCommitExpansionState) {
          familyTabs.push({
            id: 'bloodlines',
            label: 'Bloodlines',
            content: <Bloodlines key={state.id} state={state} commit={onCommitExpansionState} />,
          });
        }
        if (!state.prison && state.age >= 14 && onCommitExpansionState) {
          familyTabs.push({
            id: 'ghost_signal',
            label: 'Ghost Signal',
            content: <GhostSignal state={state} commit={onCommitExpansionState} />,
          });
        }
        if (!state.prison) {
          familyTabs.push({
            id: 'family_album',
            label: 'Family Tree',
            content: (
              <FamilyAlbum
                state={state}
                catalog={catalog}
                onVisit={(id) => {
                  selectRelative(id);
                  setOpenWeddingRelId(null);
                  setConfirmSwitchChildId(null);
                  if (!isSectionOpen('social')) toggleSection('social');
                  requestAnimationFrame(() =>
                    requestAnimationFrame(() =>
                      document.querySelector<HTMLElement>('[data-testid="relationship-picker"]')?.focus()
                    )
                  );
                }}
              />
            ),
          });
        }
        if (onCommitExpansionState) {
          familyTabs.push({
            id: 'letters',
            label: 'Letters',
            content: <Letters state={state} commit={onCommitExpansionState} />,
          });
        }

        return (
          <UnifiedConsoleTabs
            sectionId="life_family"
            testIdPrefix="life-family-consoles"
            title="Household & Correspondence Consoles"
            subtitle="Bloodlines, Ghost Signal, Family Tree, and Letters unified into one switcher"
            tabs={familyTabs}
          />
        );
      })()}

      {/* 1. Detention Lockdown & Prison Operations (Auto-shown when Incarcerated) */}
      <DetentionView panel={panel} />

      {/* 2. Local Surface Districts (Planetary Travel lives in Galaxy > Map) */}
      <DistrictsView panel={panel} />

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
      <ActivitiesView panel={panel} />

      {/* 3. Academies & Galactic Education */}
      <EducationView panel={panel} />

      {onCommitExpansionState && (activeTile === 'living' || activeTile === 'family') && (
          <DeepLifeHubSection key={activeTile} view={activeTile}
            state={state}
            catalog={catalog}
            onCommitState={(next, msg) => onCommitExpansionState(next, msg ?? 'Updated.')}
            onOpenFeatsModal={() => setFeatsModalOpen(true)}
          />
      )}

      {/* 11. Quarters, Possessions & Asset Resale (Unified Shop + Portfolio Resale) */}
      {isSectionVisible('shop') && !state.prison && (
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
          onRunExpansion={runExpansion}
          onCommitExpansionState={onCommitExpansionState}
        />
      )}

      {/* 12. Underworld Operations, Notoriety & Crime Sidegigs (Unified) */}
      <CrimeView panel={panel} />
      {isSectionVisible('crime') && !state.prison && onCommitExpansionState && (
        <SmugglingAndAuctionSection
          state={state}
          catalog={catalog}
          onRunExpansion={runExpansion}
        />
      )}

      {/* 3.95 IGBC Credit, Debt & High-Stakes Spending (Age 18+) */}
      <CreditView panel={panel} />

      {/* 4. Galactic Exchange (Stocks & Commodities) */}
      <ExchangeView panel={panel} />

      {/* 6. Family, Companions & Deep Social (Unified) */}
      <FamilyView panel={panel} />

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
      <RecreationView panel={panel} />

      {/* 8.9 Combat & Force Readiness Strip (Gear Tile) */}
      <EquipmentView panel={panel} />

      {/* 10. Era Shipyard & Personal Starships */}
      <ShipyardView panel={panel} />

      {/* 13. Endgame Megastructures, Memoirs & Life Ribbons */}
      <LegacyProjectsView panel={panel} />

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

      {empireLedgerOpen && onCommitExpansionState && (
        <PreYearLedgerModal
          state={state}
          catalog={catalog}
          commit={onCommitExpansionState}
          onClose={() => setEmpireLedgerOpen(false)}
        />
      )}
    </div>
  );
});
